import axios from 'axios'

/**
 * 市场量能（沪深两市成交额）—— 行情数据源与预估算法
 *
 * 口径：上证指数 + 深证综指 成交额之和 = 沪深两市全部股票成交额
 * 数据：5 分钟 K 线（48 根/日，约 7 个交易日），沪、深各 1 次请求
 *   - 历史完整交易日 → 近 N 日成交进度曲线、每日全天成交额
 *   - 最新交易日（含进行中的 K 线）→ 今日累计成交额
 *
 * 数据源（两家返回的 K 线时间标注与成交额一致，互为备份）：
 *   1. 新浪  quotes.sina.cn          CN_MarketDataService.getKLineData(scale=5)
 *   2. 东财  push2his.eastmoney.com  kline/get(klt=5)，盘中高峰存在限流 / 间歇性连接重置，
 *      故备有编号镜像主机；请求时粘住上次成功的源，失败后轮转重试
 *
 * 预估算法：
 *   成交进度 P(t) = 近 N 个交易日「同一时刻累计成交额 / 当日全天成交额」的均值
 *   预估全天量能 = 今日 t 时刻累计成交额 / P(t)
 *   开盘初段分母极小（09:31 进度仅约 2%），预估失真，故 09:35 起才出预估值
 *
 * 交易日分钟轴：共 241 个点位
 *   slot 0..120   → 09:30..11:30
 *   slot 121..240 → 13:01..15:00
 * 5 分钟 K 线以「结束时刻」标注（09:35 即 09:30–09:35），进行中的 K 线也包含在内
 */

const HISTORY_DAYS = 5
const KLINE_BARS = 336
const BARS_PER_DAY = 48
const FORECAST_START_SLOT = 5
const LAST_SLOT = 240
/** 交易中数据落后时钟超过该分钟数视为滞后（进行中的 K 线以其结束时刻标注，正常最多落后 5 分钟） */
const LAG_TOLERANCE = 6
const RETRY_DELAYS = [0, 400, 1000, 1600, 2400, 3200]

const INDICES = [
  { sina: 'sh000001', em: '1.000001' },
  { sina: 'sz399106', em: '0.399106' }
]

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
const SINA_HEADERS = { 'User-Agent': BROWSER_UA, Referer: 'https://finance.sina.com.cn/' }
const EM_HEADERS = { 'User-Agent': BROWSER_UA, Referer: 'https://quote.eastmoney.com/' }
const EM_HOSTS = ['push2his.eastmoney.com', '48.push2his.eastmoney.com', '96.push2his.eastmoney.com']

export interface MarketVolumeDay {
  date: string
  total: number
}

export interface MarketVolumePoint {
  t: string
  cum: number
  progress: number
  forecast: number | null
  ratio: number | null
}

export interface MarketVolumeData {
  /** live 交易中 | break 午间休市 | closed 已收盘（含非交易日的上一交易日数据） */
  status: 'live' | 'break' | 'closed'
  /** 行情数据落后于当前时刻（上游返回了滞后的数据） */
  lagging: boolean
  date: string
  time: string
  actual: number
  progress: number | null
  forecast: number | null
  prevDate: string
  prevTotal: number
  prevSameTime: number | null
  diffSameTime: number | null
  pctSameTime: number | null
  diffDay: number | null
  pctDay: number | null
  avg: number | null
  pctAvg: number | null
  days: MarketVolumeDay[]
  curve: MarketVolumePoint[]
  updatedAt: string
}

interface DayCurve {
  date: string
  slots: number[]
  cums: number[]
  total: number
}

interface RawBar {
  date: string
  t: string
  amount: number
}

type IndexSpec = (typeof INDICES)[number]

const pad2 = (n: number) => String(n).padStart(2, '0')
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

/** 交易分钟轴下标 */
export function tradingSlotOf(hm: string): number {
  const [h, m] = hm.split(':').map(Number)
  const minutes = h * 60 + m
  return minutes <= 11 * 60 + 30 ? minutes - 570 : 120 + (minutes - 780)
}

function slotLabel(slot: number): string {
  const minutes = slot <= 120 ? 570 + slot : 780 + (slot - 120)
  return `${pad2(Math.floor(minutes / 60))}:${pad2(minutes % 60)}`
}

const BEIJING_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23'
})

/** 北京时间时钟 */
export function beijingClock(now = new Date()): { date: string; time: string; weekday: number } {
  const parts = BEIJING_FORMATTER.formatToParts(now)
  const get = (type: string) => parts.find(p => p.type === type)?.value || ''
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    time: `${get('hour')}:${get('minute')}`,
    weekday: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'))
  }
}

/** 北京时间是否处于交易时段（周一至周五 09:00–15:30） */
export function isInBeijingTradingWindow(now = new Date()): boolean {
  const { weekday, time } = beijingClock(now)
  return weekday >= 1 && weekday <= 5 && time >= '09:00' && time <= '15:30'
}

function assertBars(bars: RawBar[]): RawBar[] {
  if (bars.length === 0 || bars.every(bar => bar.amount <= 0)) throw new Error('行情接口返回空数据')
  return bars
}

async function fetchFromSina(index: IndexSpec): Promise<RawBar[]> {
  const url =
    `https://quotes.sina.cn/cn/api/json_v2.php/CN_MarketDataService.getKLineData` +
    `?symbol=${index.sina}&scale=5&ma=no&datalen=${KLINE_BARS}`
  const res = await axios.get(url, { headers: SINA_HEADERS, timeout: 6000, family: 4 })
  const items: unknown = res.data
  if (!Array.isArray(items)) throw new Error('新浪行情接口返回格式异常')
  return assertBars(
    items.map((item: any) => {
      const day = String(item?.day || '')
      return { date: day.slice(0, 10), t: day.slice(11, 16), amount: Number(item?.amount) || 0 }
    })
  )
}

async function fetchFromEastmoney(index: IndexSpec): Promise<RawBar[]> {
  const path =
    `/api/qt/stock/kline/get?secid=${index.em}` +
    `&fields1=f1,f2,f3,f4,f5,f6&fields2=f51,f52,f53,f54,f55,f56,f57,f58&klt=5&fqt=0&lmt=${KLINE_BARS}&end=20500101`
  let lastError: unknown
  for (let i = 0; i < EM_HOSTS.length; i++) {
    const host = EM_HOSTS[i]
    try {
      // 东财 IPv6 链路不稳定（ECONNRESET），固定走 IPv4
      const res = await axios.get(`https://${host}${path}`, { headers: EM_HEADERS, timeout: 6000, family: 4 })
      const lines: string[] | undefined = res.data?.data?.klines
      if (!Array.isArray(lines)) throw new Error('东财行情接口返回格式异常')
      return assertBars(
        lines.map(line => {
          const [stamp = '', , , , , , amount = '0'] = line.split(',')
          return { date: stamp.slice(0, 10), t: stamp.slice(11, 16), amount: Number(amount) || 0 }
        })
      )
    } catch (error) {
      lastError = error
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError))
}

const FETCHERS: Array<(index: IndexSpec) => Promise<RawBar[]>> = [fetchFromSina, fetchFromEastmoney]
let preferredFetcher = 0

/** 单个指数的 5 分钟成交额：两个数据源交替重试，成功后粘住该源 */
async function fetchBars(index: IndexSpec): Promise<RawBar[]> {
  let lastError: unknown
  for (let attempt = 0; attempt < RETRY_DELAYS.length; attempt++) {
    if (attempt > 0) await sleep(RETRY_DELAYS[attempt] + Math.random() * 200)
    const index2 = (preferredFetcher + attempt) % FETCHERS.length
    try {
      const bars = await FETCHERS[index2](index)
      preferredFetcher = index2
      return bars
    } catch (error) {
      lastError = error
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError))
}

/** 沪深相加后按「日期 → 分钟标签 → 成交额（元）」归并 */
function mergeByDay(sh: RawBar[], sz: RawBar[]): Map<string, Map<string, number>> {
  const byDay = new Map<string, Map<string, number>>()
  for (const bar of [...sh, ...sz]) {
    let minutes = byDay.get(bar.date)
    if (!minutes) {
      minutes = new Map<string, number>()
      byDay.set(bar.date, minutes)
    }
    minutes.set(bar.t, (minutes.get(bar.t) || 0) + bar.amount)
  }
  return byDay
}

/** 单日累计成交额曲线（首点为开盘前 0 值） */
function toDayCurve(date: string, minutes: Map<string, number>): DayCurve {
  const points: Array<[number, number]> = [[0, 0]]
  for (const [t, amount] of minutes) points.push([tradingSlotOf(t), amount])
  points.sort((a, b) => a[0] - b[0])

  let cumulative = 0
  return {
    date,
    slots: points.map(p => p[0]),
    cums: points.map(p => (cumulative += p[1])),
    total: cumulative
  }
}

/** 某日 slot 时刻的累计成交额（5 分钟粒度，段内线性插值） */
function cumulativeAt(day: DayCurve, slot: number): number {
  const { slots, cums } = day
  if (slot <= 0) return 0
  const last = slots.length - 1
  if (slot >= slots[last]) return day.total
  let i = 0
  while (slots[i + 1] < slot) i++
  if (slots[i + 1] === slot) return cums[i + 1]
  const weight = (slot - slots[i]) / (slots[i + 1] - slots[i])
  return cums[i] + (cums[i + 1] - cums[i]) * weight
}

const round1 = (v: number) => Math.round(v * 10) / 10
const round2 = (v: number) => Math.round(v * 100) / 100
const pctChange = (v: number, base: number) => (base > 0 ? (v / base - 1) * 100 : null)

/**
 * 按北京时间时钟确定当前状态与「当前时刻」在分钟轴上的位置
 *   - 进行中的 K 线以其结束时刻标注，故把最后一根 K 线的累计值定位到时钟所在的分钟
 *   - 最后一根 K 线明显落后于时钟 → 上游返回了滞后数据，标记 lagging，时间以数据为准
 */
function resolveClock(date: string, lastBar: { slot: number }, clock: { date: string; time: string }) {
  let status: MarketVolumeData['status'] = 'closed'
  let slot = lastBar.slot
  let time = slotLabel(lastBar.slot)
  let lagging = false
  if (date !== clock.date) return { status, slot, time, lagging }

  const clockSlot = tradingSlotOf(clock.time)
  const inBreak = clock.time > '11:30' && clock.time < '13:00'
  if (clock.time < '15:00') {
    status = inBreak ? 'break' : 'live'
    // 午休时数据应已收齐至 11:30；交易中时数据应落后时钟不超过一根 K 线
    lagging = inBreak ? lastBar.slot < 120 : clockSlot - lastBar.slot > LAG_TOLERANCE
    if (!lagging && !inBreak) {
      slot = Math.min(Math.max(clockSlot, 0), lastBar.slot + 5)
      time = clockSlot < 0 ? clock.time : slotLabel(slot)
    }
  } else {
    lagging = lastBar.slot < LAST_SLOT
  }
  return { status, slot, time, lagging }
}

export async function fetchMarketVolume(): Promise<MarketVolumeData> {
  const [sh, sz] = await Promise.all(INDICES.map(index => fetchBars(index)))
  const byDay = mergeByDay(sh, sz)
  const dates = [...byDay.keys()].sort()
  if (dates.length === 0) throw new Error('未取到成交额 K 线数据')

  const date = dates[dates.length - 1]
  const today = toDayCurve(date, byDay.get(date) as Map<string, number>)
  const history = dates
    .filter(d => d < date && (byDay.get(d) as Map<string, number>).size === BARS_PER_DAY)
    .slice(-HISTORY_DAYS)
    .map(d => toDayCurve(d, byDay.get(d) as Map<string, number>))
  const prev = history[history.length - 1] || null

  // 成交进度：近 N 个交易日同一时刻累计成交占比的均值
  const progressAt = (slot: number): number => {
    if (history.length === 0) return 0
    return history.reduce((sum, day) => sum + cumulativeAt(day, slot) / day.total, 0) / history.length
  }
  const makePoint = (slot: number, cumYuan: number): MarketVolumePoint => {
    const progress = progressAt(slot)
    const forecast = slot >= FORECAST_START_SLOT && progress > 0 ? cumYuan / progress : null
    return {
      t: slotLabel(slot),
      cum: round2(cumYuan / 1e8),
      progress: round1(progress * 100),
      forecast: forecast === null ? null : Math.round(forecast / 1e8),
      ratio: forecast === null || !prev ? null : round1((forecast / prev.total - 1) * 100)
    }
  }

  // 当日点位：5 分钟 K 线逐根累计，最后一根（进行中）按当前时钟定位
  const points = today.slots.map((slot, i) => ({ slot, cum: today.cums[i] })).slice(1)
  const lastBar = points[points.length - 1]
  const clockState = resolveClock(date, lastBar, beijingClock())

  const curve = points.map(p => makePoint(p.slot, p.cum))
  if (clockState.slot > lastBar.slot) {
    curve.push(makePoint(clockState.slot, lastBar.cum))
  } else if (clockState.slot < lastBar.slot) {
    curve[curve.length - 1] = makePoint(clockState.slot, lastBar.cum)
  }
  const last = curve[curve.length - 1]

  const prevTotal = prev ? Math.round(prev.total / 1e8) : 0
  const prevSameTime = prev ? round2(cumulativeAt(prev, clockState.slot) / 1e8) : null
  const avg =
    history.length > 0 ? Math.round(history.reduce((sum, day) => sum + day.total, 0) / history.length / 1e8) : null
  const pctDay = last.forecast === null || !prev ? null : round1(pctChange(last.forecast, prevTotal) ?? 0)
  const pctSameTime = prevSameTime === null ? null : round1(pctChange(last.cum, prevSameTime) ?? 0)

  return {
    status: clockState.status,
    lagging: clockState.lagging,
    date,
    time: clockState.time,
    actual: last.cum,
    progress: last.progress,
    forecast: last.forecast,
    prevDate: prev ? prev.date : '',
    prevTotal,
    prevSameTime,
    diffSameTime: prevSameTime === null ? null : Math.round(last.cum - prevSameTime),
    pctSameTime,
    diffDay: last.forecast === null || !prev ? null : Math.round(last.forecast - prevTotal),
    pctDay,
    avg,
    pctAvg: last.forecast === null || avg === null ? null : round1(pctChange(last.forecast, avg) ?? 0),
    days: history.map(day => ({ date: day.date, total: Math.round(day.total / 1e8) })),
    curve,
    updatedAt: new Date().toISOString()
  }
}
