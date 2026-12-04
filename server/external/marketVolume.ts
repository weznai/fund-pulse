import axios from 'axios'

/**
 * 市场量能（沪深两市成交额）—— 东方财富数据源
 *
 * 口径：上证指数(1.000001) + 深证综指(0.399106) 成交额之和 = 沪深两市全部股票成交额
 * 数据：5 分钟 K 线 kline(klt=5)，沪深各 1 次请求，约 7 个交易日、48 根/日
 *   - 历史完整交易日 → 近 N 日成交进度曲线、每日全天成交额
 *   - 最新交易日（含进行中的 K 线）→ 今日累计成交额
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

const SH_SECID = '1.000001'
const SZ_SECID = '0.399106'
const HISTORY_DAYS = 5
const KLINE_BARS = 336
const BARS_PER_DAY = 48
const FORECAST_START_SLOT = 5
const LAST_SLOT = 240

const HTTP_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
  Referer: 'https://quote.eastmoney.com/'
}
const KLINE_FIELDS = 'f51,f52,f53,f54,f55,f56,f57,f58'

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

const pad2 = (n: number) => String(n).padStart(2, '0')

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

async function fetchBars(secid: string): Promise<RawBar[]> {
  const url =
    `https://push2his.eastmoney.com/api/qt/stock/kline/get?secid=${secid}` +
    `&fields1=f1,f2,f3,f4,f5,f6&fields2=${KLINE_FIELDS}&klt=5&fqt=0&lmt=${KLINE_BARS}&end=20500101`
  let lastError: unknown
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt > 0) await new Promise(resolve => setTimeout(resolve, 500))
    try {
      // 东财 IPv6 链路不稳定（ECONNRESET），固定走 IPv4
      const res = await axios.get(url, { headers: HTTP_HEADERS, timeout: 6000, family: 4 })
      const lines: string[] | undefined = res.data?.data?.klines
      if (Array.isArray(lines) && lines.length > 0) {
        return lines.map(line => {
          const [stamp = '', , , , , , amount = '0'] = line.split(',')
          return { date: stamp.slice(0, 10), t: stamp.slice(11, 16), amount: Number(amount) || 0 }
        })
      }
      lastError = new Error('行情接口返回空数据')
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

export async function fetchMarketVolume(): Promise<MarketVolumeData> {
  const [sh, sz] = await Promise.all([fetchBars(SH_SECID), fetchBars(SZ_SECID)])
  const byDay = mergeByDay(sh, sz)
  const dates = [...byDay.keys()].sort()
  if (dates.length === 0) throw new Error('未取到成交额 K 线数据')

  const date = dates[dates.length - 1]
  const todayMinutes = byDay.get(date) as Map<string, number>
  const today = toDayCurve(date, todayMinutes)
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

  // 当日点位：5 分钟 K 线逐根累计；进行中的最后一根按当前北京时间定位
  const points = today.slots.map((slot, i) => ({ slot, cum: today.cums[i] })).slice(1)
  const lastBar = points[points.length - 1]
  const clock = beijingClock()
  let status: MarketVolumeData['status'] = 'closed'
  let liveSlot = lastBar.slot
  let time = lastBar.t
  if (date === clock.date && lastBar.slot < LAST_SLOT) {
    if (lastBar.t === '11:30' && clock.time > '11:30' && clock.time < '13:00') {
      status = 'break'
    } else if (clock.time < '15:00') {
      status = 'live'
      const clockSlot = tradingSlotOf(clock.time)
      if (clockSlot < 1) {
        liveSlot = 0
        time = clock.time
      } else {
        // 数据滞后或超前时钟时，最多只外推/回退一根 K 线
        liveSlot = Math.min(Math.max(clockSlot, lastBar.slot - 4), lastBar.slot + 5)
        time = slotLabel(liveSlot)
      }
    }
  }

  const curve = points.map(p => makePoint(p.slot, p.cum))
  if (liveSlot > lastBar.slot) {
    curve.push(makePoint(liveSlot, lastBar.cum))
  } else if (liveSlot < lastBar.slot) {
    curve[curve.length - 1] = makePoint(liveSlot, lastBar.cum)
  }
  const last = curve[curve.length - 1]

  const prevTotal = prev ? Math.round(prev.total / 1e8) : 0
  const prevSameTime = prev ? round2(cumulativeAt(prev, liveSlot) / 1e8) : null
  const avg =
    history.length > 0 ? Math.round(history.reduce((sum, day) => sum + day.total, 0) / history.length / 1e8) : null
  const pctDay = last.forecast === null || !prev ? null : round1(pctChange(last.forecast, prevTotal) ?? 0)
  const pctSameTime = prevSameTime === null ? null : round1(pctChange(last.cum, prevSameTime) ?? 0)

  return {
    status,
    date,
    time,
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
