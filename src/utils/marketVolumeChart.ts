import * as echarts from 'echarts'

/**
 * 市场量能预估图表（ECharts 配置构建）
 *
 * 与后端 /api/market/volume 的返回结构对应；图表只画「预估全天量能较上一交易日总量能的涨跌幅」
 * 随盘中时间的演变曲线，x 轴为完整的交易日分钟轴（午休折叠），当前时刻画竖向虚线并在曲线末端标点
 */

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
  status: 'live' | 'break' | 'closed'
  /** 服务端取不到最新数据，返回的是上一次成功的结果 */
  stale?: boolean
  /** 行情源返回的数据落后于当前时刻 */
  lagging?: boolean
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
}

// 交易日分钟轴：09:30..11:30（下标 0..120）、13:01..15:00（下标 121..240）
const AXIS_LABELS: string[] = []
for (let slot = 0; slot <= 240; slot++) {
  const minutes = slot <= 120 ? 9 * 60 + 30 + slot : 13 * 60 + (slot - 120)
  AXIS_LABELS.push(`${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`)
}
const AXIS_INDEX = new Map(AXIS_LABELS.map((label, index) => [label, index]))
const AXIS_TICKS = new Set([0, 60, 120, 180, 240])

const LINE_COLOR = '#d64541'

export const fmtInt = (v: number) => Math.round(v).toLocaleString('en-US')
export const fmt2 = (v: number) => v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const signedPct = (v: number | null) => (v == null ? '—' : `${v > 0 ? '+' : ''}${v.toFixed(1)}%`)

/** 纵轴范围：10% 一档，必含 0 线，跨度至少 20% */
function yBounds(values: number[]) {
  const step = 10
  const loRaw = Math.min(0, ...values)
  const hiRaw = Math.max(0, ...values)
  const min = loRaw < 0 ? Math.floor((loRaw - 1) / step) * step : 0
  const max = Math.max(hiRaw > 0 ? Math.ceil((hiRaw + 1) / step) * step : 0, min + 20)
  return { min, max, interval: step }
}

export function buildVolumeChartOption(d: MarketVolumeData): echarts.EChartsOption {
  const byLabel = new Map(d.curve.map(p => [p.t, p]))
  // 曲线每 5 分钟一个点，轴上其余位置为空值；connectNulls 仅桥接点与点之间的空值，首尾空值不影响起止位置
  const ratioData: Array<{ value: number } | null> = AXIS_LABELS.map(label => {
    const p = byLabel.get(label)
    return p && p.ratio != null ? { value: p.ratio } : null
  })
  const lastIdx = AXIS_INDEX.get(d.time) ?? 0
  const lastPoint = byLabel.get(d.time)
  const bounds = yBounds(d.curve.map(p => p.ratio).filter((v): v is number => v != null))

  /** 轴上某个位置对应的点：落在两个点之间时取前一个点 */
  const pointAt = (label: string): MarketVolumePoint | undefined => {
    let idx = AXIS_INDEX.get(label)
    for (; idx != null && idx >= 0; idx--) {
      const p = byLabel.get(AXIS_LABELS[idx])
      if (p && p.ratio != null) return p
    }
    return undefined
  }

  const tooltipLines = (p: MarketVolumePoint): string =>
    [
      `<div style="font-weight:600;margin-bottom:4px">${d.date} ${p.t}</div>`,
      `<div>累计成交额 <b>${fmt2(p.cum)}</b> 亿</div>`,
      `<div>成交进度 <b>${p.progress.toFixed(1)}%</b></div>`,
      p.forecast != null
        ? `<div>预估全天 <b>${fmtInt(p.forecast)}</b> 亿 <span style="color:${(p.ratio ?? 0) >= 0 ? '#ff8a80' : '#7bd8a5'}">${signedPct(p.ratio)}</span></div>`
        : ''
    ]
      .filter(Boolean)
      .join('')

  return {
    animation: false,
    grid: { left: 16, right: 60, top: 22, bottom: 30 },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: AXIS_LABELS,
      axisLine: { lineStyle: { color: '#e5e7eb' } },
      axisTick: { show: false },
      axisLabel: {
        color: '#9ca3af',
        fontSize: 11,
        interval: (index: number) => AXIS_TICKS.has(index),
        formatter: (_value: string, index: number) => (index === 120 ? '11:30/13:00' : AXIS_LABELS[index]),
        alignMinLabel: 'left',
        alignMaxLabel: 'right'
      }
    },
    yAxis: {
      type: 'value',
      position: 'right',
      min: bounds.min,
      max: bounds.max,
      interval: bounds.interval,
      axisLabel: { color: '#9ca3af', fontSize: 11, formatter: '{value}%' },
      splitLine: { lineStyle: { type: [4, 4], color: '#e5e7eb' } }
    },
    tooltip: {
      trigger: 'axis',
      confine: true,
      backgroundColor: 'rgba(26,42,58,0.92)',
      borderWidth: 0,
      padding: [8, 12],
      textStyle: { color: '#fff', fontSize: 12 },
      formatter: (params: unknown) => {
        const list = Array.isArray(params) ? params : [params]
        const axisValue = list.find(item => item?.axisValue != null)?.axisValue
        const p = axisValue != null ? pointAt(String(axisValue)) : undefined
        return p ? tooltipLines(p) : ''
      }
    },
    series: [
      {
        type: 'line',
        name: '预估量能较昨日总量',
        data: ratioData,
        showSymbol: false,
        connectNulls: true,
        lineStyle: { width: 1.8, color: LINE_COLOR },
        itemStyle: { color: LINE_COLOR },
        areaStyle: {
          origin: 0,
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(214,69,65,0.20)' },
            { offset: 1, color: 'rgba(214,69,65,0.02)' }
          ])
        },
        markLine: {
          silent: true,
          symbol: 'none',
          animation: false,
          label: { show: false },
          lineStyle: { type: 'solid', color: '#cbd5e1', width: 1 },
          data: [{ yAxis: 0 }]
        }
      },
      {
        type: 'line',
        name: '当前时刻',
        data: [],
        markLine: {
          silent: true,
          symbol: 'none',
          animation: false,
          label: { show: false },
          lineStyle: { type: 'dashed', color: '#cbd5e1', width: 1 },
          data: [{ xAxis: lastIdx }]
        },
        tooltip: { show: false }
      },
      {
        type: 'scatter',
        name: '当前预估',
        data: lastPoint && lastPoint.ratio != null ? [[lastIdx, lastPoint.ratio]] : [],
        symbolSize: 7,
        itemStyle: { color: LINE_COLOR, borderColor: '#fff', borderWidth: 1.5 },
        z: 5,
        tooltip: { show: false }
      }
    ]
  }
}
