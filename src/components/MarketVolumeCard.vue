<template>
  <section class="mv-card">
    <header class="mv-header">
      <div class="mv-head-text">
        <p class="mv-kicker">盘中量能</p>
        <h2 class="mv-title">市场量能预估</h2>
        <p class="mv-sub">
          沪深两市股票今日累计成交额，按近 {{ data?.days.length || 5 }} 个交易日同一时刻的成交进度推算全天量能
        </p>
      </div>
      <div class="mv-head-right">
        <span v-if="data" class="mv-data-time">
          <i class="mv-live-dot" :class="{ on: data.status === 'live' && !isDelayed }"></i>
          数据时间 {{ data.date }} {{ data.time }}
          <em v-if="isDelayed">数据延迟</em>
          <em v-else-if="data.status === 'break'">午间休市</em>
          <em v-else-if="data.status === 'closed'">已收盘</em>
        </span>
        <button class="mv-toggle" type="button" @click="collapsed = !collapsed">
          {{ collapsed ? '展开' : '收起' }}<span>{{ collapsed ? '+' : '–' }}</span>
        </button>
      </div>
    </header>

    <div v-show="!collapsed" class="mv-body">
      <div v-if="loading && !data" class="mv-skeleton" aria-label="加载中">
        <div class="sk-cards">
          <div v-for="n in 3" :key="n" class="sk sk-metric"></div>
        </div>
        <div class="sk sk-chart"></div>
      </div>

      <div v-else-if="error && !data" class="mv-error">
        <span>{{ error }}</span>
        <button type="button" @click="load(true)">重试</button>
      </div>

      <template v-else-if="data">
        <div class="mv-cards">
          <div class="mv-metric">
            <p class="mv-metric-label"><span class="mv-tag tag-sh">沪深</span>实际量能</p>
            <p class="mv-metric-value">{{ fmt2(data.actual) }}<small>亿</small></p>
            <p class="mv-metric-sub">{{ data.date }} 截至 {{ data.time }}</p>
          </div>
          <div class="mv-metric">
            <p class="mv-metric-label"><span class="mv-tag tag-today">{{ data.status === 'closed' ? '收盘' : '今日' }}</span>{{
              data.status === 'closed' ? '全天量能' : '预测量能'
            }}</p>
            <p class="mv-metric-value" :class="tone(data.pctDay)">
              <template v-if="data.forecast != null">{{ fmtInt(data.forecast) }}<small>亿</small></template>
              <template v-else>—</template>
            </p>
            <p class="mv-metric-sub" :class="tone(data.pctDay)">
              <template v-if="data.pctDay != null && data.diffDay != null">
                {{ signedPct(data.pctDay) }}，{{ data.diffDay >= 0 ? '放量' : '缩量' }} {{ fmtInt(Math.abs(data.diffDay)) }} 亿
              </template>
              <template v-else>{{ data.status === 'closed' ? '暂无历史数据可比' : '开盘 5 分钟后开始预估' }}</template>
            </p>
          </div>
          <div class="mv-metric">
            <p class="mv-metric-label">
              <span class="mv-tag tag-prev">{{ data.status === 'closed' ? '前一交易日' : '昨日' }}</span>总量能{{
                data.prevDate ? ` · ${shortDate(data.prevDate)}` : ''
              }}
            </p>
            <p class="mv-metric-value">
              <template v-if="data.prevTotal">{{ fmtInt(data.prevTotal) }}<small>亿</small></template>
              <template v-else>—</template>
            </p>
            <p class="mv-metric-sub">
              <template v-if="data.avg != null">
                近 {{ data.days.length }} 日日均 {{ fmtInt(data.avg) }} 亿
                <template v-if="data.pctAvg != null"> · {{ data.status === 'closed' ? '全天' : '今日预估' }} {{ signedPct(data.pctAvg) }}</template>
              </template>
              <template v-else>—</template>
            </p>
          </div>
        </div>

        <div class="mv-stat-row">
          <p>今日实时成交额 <strong>{{ fmtInt(data.actual) }}<small>亿</small></strong></p>
          <p :class="tone(data.pctSameTime)">
            <template v-if="data.diffSameTime != null">
              较上一日此时 <strong>{{ signed(data.diffSameTime) }}亿</strong>
              <span class="mv-paren">({{ signedPct(data.pctSameTime) }} · 上一日此时的 {{ fmtInt(data.prevSameTime ?? 0) }}亿)</span>
            </template>
            <template v-else>较上一日此时 —</template>
          </p>
        </div>

        <div class="mv-chart-wrap">
          <p class="mv-legend">
            <i></i>{{ data.status === 'closed' ? '全天量能' : '预测量能' }}较 {{ shortDate(data.prevDate) }} 总量能 {{ fmtInt(data.prevTotal) }} 亿
          </p>
          <div ref="chartEl" class="mv-chart">
            <p v-if="!hasCurve" class="mv-chart-empty">{{ data.status === 'closed' ? '暂无历史数据，无法生成预估曲线' : '开盘 5 分钟后开始预估' }}</p>
          </div>
        </div>

        <p class="mv-summary">
          <span>{{ data.date }} {{ data.time }}</span>
          <i>·</i>
          <span>实际 <strong>{{ fmt2(data.actual) }} 亿</strong></span>
          <template v-if="data.diffSameTime != null">
            <i>·</i>
            <span>较上一日此时 <strong :class="tone(data.pctSameTime)">{{ signed(data.diffSameTime) }} 亿 {{ signedPct(data.pctSameTime) }}</strong></span>
          </template>
          <i>·</i>
          <span>成交进度 <strong>{{ data.progress != null ? `${data.progress.toFixed(1)}%` : '—' }}</strong></span>
          <template v-if="data.forecast != null">
            <i>·</i>
            <span>{{ data.status === 'closed' ? '全天' : '预测全天' }} <strong :class="tone(data.pctDay)">{{ fmtInt(data.forecast) }} 亿</strong></span>
            <template v-if="data.diffDay != null">
              <i>·</i>
              <span>较上一交易日 <strong :class="tone(data.pctDay)">{{ signed(data.diffDay) }} 亿 {{ signedPct(data.pctDay) }}</strong></span>
            </template>
          </template>
        </p>

        <div class="mv-pills">
          <span v-for="d in data.days" :key="d.date" class="mv-pill">{{ shortDate(d.date) }} <strong>{{ fmtInt(d.total) }} 亿</strong></span>
          <span v-if="data.forecast != null" class="mv-pill forecast">
            {{ shortDate(data.date) }} {{ data.status === 'closed' ? '实际' : '预测' }} <strong>{{ fmtInt(data.forecast) }} 亿</strong>
          </span>
        </div>
      </template>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref, computed, nextTick, onMounted, onBeforeUnmount, watch } from 'vue'
import * as echarts from 'echarts'

interface VolumeDay {
  date: string
  total: number
}

interface VolumePoint {
  t: string
  cum: number
  progress: number
  forecast: number | null
  ratio: number | null
}

interface VolumeData {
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
  days: VolumeDay[]
  curve: VolumePoint[]
}

// 交易日分钟轴：09:30..11:30（下标 0..120）、13:01..15:00（下标 121..240）
const AXIS_LABELS: string[] = []
for (let slot = 0; slot <= 240; slot++) {
  const minutes = slot <= 120 ? 9 * 60 + 30 + slot : 13 * 60 + (slot - 120)
  AXIS_LABELS.push(`${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`)
}
const AXIS_INDEX = new Map(AXIS_LABELS.map((label, index) => [label, index]))
const AXIS_TICKS = new Set([0, 60, 120, 180, 240])

const UP_COLOR = '#d64541'

const data = ref<VolumeData | null>(null)
const loading = ref(false)
const error = ref('')
const collapsed = ref(false)
const chartEl = ref<HTMLDivElement | null>(null)

const hasCurve = computed(() => !!data.value && data.value.curve.some(p => p.ratio != null))
const isDelayed = computed(() => !!data.value && (!!data.value.stale || !!data.value.lagging))

const fmtInt = (v: number) => Math.round(v).toLocaleString('en-US')
const fmt2 = (v: number) => v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const signed = (v: number) => (v < 0 ? '-' : '+') + fmtInt(Math.abs(v))
const signedPct = (v: number | null) => (v == null ? '—' : `${v > 0 ? '+' : ''}${v.toFixed(1)}%`)
const shortDate = (d: string) => (d || '').slice(5)
const tone = (v: number | null | undefined) => (v == null || v === 0 ? '' : v > 0 ? 'is-up' : 'is-down')

let chart: echarts.ECharts | null = null
let resizeObserver: ResizeObserver | null = null
let timer: number | undefined
let lastLoadedAt = 0

function yBounds(values: number[]) {
  const step = 10
  const loRaw = Math.min(0, ...values)
  const hiRaw = Math.max(0, ...values)
  let min = loRaw < 0 ? Math.floor((loRaw - 1) / step) * step : 0
  let max = hiRaw > 0 ? Math.ceil((hiRaw + 1) / step) * step : 0
  if (max - min < 20) max = min + 20
  return { min, max, interval: step }
}

function buildOption(d: VolumeData): echarts.EChartsOption {
  const byLabel = new Map(d.curve.map(p => [p.t, p]))
  const ratioData = AXIS_LABELS.map(label => {
    const p = byLabel.get(label)
    return p && p.ratio != null ? { value: p.ratio, cum: p.cum, progress: p.progress, forecast: p.forecast } : null
  })
  const lastIdx = AXIS_INDEX.get(d.time) ?? 0
  const lastPoint = byLabel.get(d.time)
  const values = d.curve.filter(p => p.ratio != null).map(p => p.ratio as number)
  const bounds = yBounds(values)

  return {
    animation: false,
    grid: { left: 16, right: 60, top: 14, bottom: 30 },
    tooltip: {
      trigger: 'axis',
      confine: true,
      backgroundColor: 'rgba(26,42,58,0.92)',
      borderWidth: 0,
      padding: [8, 12],
      textStyle: { color: '#fff', fontSize: 12 },
      formatter: (params: unknown) => {
        const list = Array.isArray(params) ? params : [params]
        const hit = list.find(item => item && item.data && typeof item.data === 'object' && 'cum' in item.data)
        const p = hit ? byLabel.get(String(hit.axisValue)) : null
        if (!p) return ''
        const ratioTone = (p.ratio ?? 0) >= 0 ? '#ff8a80' : '#7bd8a5'
        return [
          `<div style="font-weight:600;margin-bottom:4px">${d.date} ${p.t}</div>`,
          `<div>累计成交额 <b>${fmt2(p.cum)}</b> 亿</div>`,
          `<div>成交进度 <b>${p.progress.toFixed(1)}%</b></div>`,
          p.forecast != null
            ? `<div>预估全天 <b>${fmtInt(p.forecast)}</b> 亿 <span style="color:${ratioTone}">${signedPct(p.ratio)}</span></div>`
            : ''
        ]
          .filter(Boolean)
          .join('')
      }
    },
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
    series: [
      {
        type: 'line',
        data: ratioData,
        symbol: 'none',
        smooth: 0.3,
        connectNulls: false,
        lineStyle: { width: 1.8, color: UP_COLOR },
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
          data: [
            { xAxis: lastIdx, lineStyle: { type: 'dashed', color: '#cbd5e1', width: 1 } },
            { yAxis: 0, lineStyle: { type: 'solid', color: '#cbd5e1', width: 1 } }
          ]
        }
      },
      {
        type: 'scatter',
        data: lastPoint && lastPoint.ratio != null ? [[lastIdx, lastPoint.ratio]] : [],
        symbolSize: 7,
        itemStyle: { color: UP_COLOR, borderColor: '#fff', borderWidth: 1.5 },
        z: 5,
        tooltip: { show: false }
      }
    ]
  }
}

function renderChart() {
  if (!data.value || !chartEl.value || collapsed.value) return
  if (chart && echarts.getInstanceByDom(chartEl.value) !== chart) {
    chart.dispose()
    chart = null
  }
  if (!chart) chart = echarts.init(chartEl.value)
  chart.setOption(buildOption(data.value), true)
}

function nextDelay(): number {
  if (!data.value || error.value || isDelayed.value) return 60_000
  if (data.value.status === 'live') return 60_000
  if (data.value.status === 'break') return 5 * 60_000
  return 10 * 60_000
}

function schedule() {
  window.clearTimeout(timer)
  timer = window.setTimeout(() => load(), nextDelay())
}

async function load(force = false) {
  if (loading.value) return
  if (!force && Date.now() - lastLoadedAt < 30_000) {
    schedule()
    return
  }
  loading.value = true
  try {
    const res = await fetch('/api/market/volume', { cache: 'no-store' })
    if (!res.ok) throw new Error(res.status >= 500 ? '行情数据暂不可用' : `行情请求失败（${res.status}）`)
    data.value = (await res.json()) as VolumeData
    error.value = ''
  } catch (e) {
    error.value = e instanceof Error ? e.message : '行情数据暂不可用'
  } finally {
    loading.value = false
    lastLoadedAt = Date.now()
    await nextTick()
    renderChart()
    schedule()
  }
}

function onVisible() {
  if (document.visibilityState === 'visible') load()
}

watch(collapsed, async value => {
  if (value) return
  await nextTick()
  renderChart()
  chart?.resize()
})

onMounted(() => {
  if (chartEl.value) {
    resizeObserver = new ResizeObserver(() => chart?.resize())
    resizeObserver.observe(chartEl.value)
  }
  document.addEventListener('visibilitychange', onVisible)
  load(true)
})

onBeforeUnmount(() => {
  window.clearTimeout(timer)
  resizeObserver?.disconnect()
  document.removeEventListener('visibilitychange', onVisible)
  chart?.dispose()
  chart = null
})
</script>

<style scoped>
.mv-card {
  position: relative;
  background: #fff;
  border: 1px solid #eef1f5;
  border-radius: 16px;
  padding: 22px 24px 18px;
  margin-bottom: 16px;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
  animation: mv-in 0.4s ease-out both;
}
@keyframes mv-in {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}

/* ---------- 头部 ---------- */
.mv-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
}
.mv-head-text { min-width: 0; }
.mv-kicker {
  margin: 0 0 6px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 1px;
  color: #1a9c5b;
}
.mv-title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  line-height: 1.3;
  color: #1a2a3a;
}
.mv-sub {
  margin: 6px 0 0;
  font-size: 13px;
  line-height: 1.6;
  color: #64707d;
}
.mv-head-right {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-shrink: 0;
  padding-top: 14px;
}
.mv-data-time {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  color: #64707d;
  white-space: nowrap;
}
.mv-data-time em {
  font-style: normal;
  font-size: 11.5px;
  padding: 1px 7px;
  border-radius: 999px;
  background: #f1f5f9;
  color: #475569;
}
.mv-live-dot { width: 7px; height: 7px; border-radius: 50%; background: #cbd5e1; flex-shrink: 0; }
.mv-live-dot.on { background: #ef4444; animation: mv-pulse 1.6s ease-out infinite; }
@keyframes mv-pulse {
  0% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.45); }
  100% { box-shadow: 0 0 0 7px rgba(239, 68, 68, 0); }
}
.mv-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border: 1px solid #d6dce4;
  border-radius: 10px;
  background: #fff;
  color: #475569;
  font-size: 13px;
  cursor: pointer;
  transition: background 0.2s;
}
.mv-toggle:hover { background: #f1f5f9; }
.mv-toggle span { font-size: 15px; line-height: 1; }

/* ---------- 主体 ---------- */
.mv-body { margin-top: 18px; }

.mv-cards {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
}
.mv-metric {
  background: #f7f8fa;
  border: 1px solid #eef1f5;
  border-radius: 14px;
  padding: 16px 18px 14px;
  min-width: 0;
}
.mv-metric-label {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 10px;
  font-size: 13px;
  color: #475569;
}
.mv-tag {
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1.5;
  padding: 1px 8px;
  border-radius: 6px;
  flex-shrink: 0;
}
.tag-sh { background: #1f2933; color: #fff; }
.tag-today { background: #dff3e6; color: #15803d; }
.tag-prev { background: #e6eefb; color: #2f5fd0; }
.mv-metric-value {
  margin: 0;
  font-size: 28px;
  font-weight: 700;
  line-height: 1.15;
  color: #1a2a3a;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.3px;
}
.mv-metric-value small { margin-left: 5px; font-size: 15px; font-weight: 600; letter-spacing: 0; color: #64707d; }
.mv-metric-sub { margin: 8px 0 0; font-size: 12.5px; line-height: 1.5; color: #64707d; }

.mv-metric-value.is-up, .mv-metric-sub.is-up, .mv-stat-row p.is-up, .mv-summary strong.is-up { color: #d64541; }
.mv-metric-value.is-down, .mv-metric-sub.is-down, .mv-stat-row p.is-down, .mv-summary strong.is-down { color: #1a9c5b; }
.mv-metric-value.is-up small, .mv-metric-value.is-down small { color: inherit; opacity: 0.75; }

.mv-stat-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 12px;
  margin: 14px 0 0;
  padding: 0 4px;
  font-size: 13.5px;
  color: #475569;
}
.mv-stat-row p { margin: 0; }
.mv-stat-row strong { font-size: 18px; font-weight: 700; color: inherit; font-variant-numeric: tabular-nums; }
.mv-stat-row strong small { margin-left: 3px; font-size: 12.5px; font-weight: 600; color: #64707d; }
.mv-paren { color: #64707d; }

/* ---------- 图表 ---------- */
.mv-chart-wrap { margin-top: 4px; }
.mv-legend {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 12px;
  color: #475569;
}
.mv-legend i { width: 10px; height: 10px; border-radius: 2px; background: #3b6fe0; flex-shrink: 0; }
.mv-chart {
  position: relative;
  height: 260px;
  width: 100%;
}
.mv-chart-empty {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0;
  font-size: 13px;
  color: #94a3b8;
}

/* ---------- 摘要 & 近几日 ---------- */
.mv-summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin: 8px 0 0;
  padding: 12px 16px;
  border-radius: 12px;
  background: #f7f8fa;
  font-size: 13px;
  color: #475569;
}
.mv-summary strong { font-weight: 600; color: #1a2a3a; }
.mv-summary i { font-style: normal; color: #cbd5e1; }

.mv-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 14px;
}
.mv-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 14px;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  background: #fff;
  font-size: 12.5px;
  color: #64707d;
  font-variant-numeric: tabular-nums;
}
.mv-pill strong { font-weight: 600; color: #1a2a3a; }
.mv-pill.forecast { background: #edf7f1; border-color: #cfe9db; color: #15803d; }
.mv-pill.forecast strong { color: #15803d; }

/* ---------- 骨架屏 & 错误 ---------- */
.mv-skeleton { display: flex; flex-direction: column; gap: 12px; }
.sk {
  background: linear-gradient(90deg, #eef1f5 25%, #e2e7ee 50%, #eef1f5 75%);
  background-size: 200% 100%;
  animation: mv-shimmer 1.3s ease-in-out infinite;
  border-radius: 14px;
}
.sk-cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
.sk-metric { height: 118px; }
.sk-chart { height: 260px; }
@keyframes mv-shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}
.mv-error {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 48px 16px;
  border-radius: 14px;
  background: #f7f8fa;
  font-size: 13.5px;
  color: #64707d;
}
.mv-error button {
  padding: 5px 16px;
  border: 1px solid #d6dce4;
  border-radius: 999px;
  background: #fff;
  color: #1e5490;
  font-size: 13px;
  cursor: pointer;
}
.mv-error button:hover { background: #f1f5f9; }

/* ---------- 响应式 & 无障碍 ---------- */
@media (max-width: 760px) {
  .mv-card { padding: 18px 16px 14px; }
  .mv-header { flex-direction: column; gap: 10px; }
  .mv-head-right { padding-top: 0; width: 100%; justify-content: space-between; }
  .mv-title { font-size: 18px; }
  .mv-cards, .sk-cards { grid-template-columns: 1fr; }
  .mv-metric { padding: 14px 16px 12px; }
  .mv-stat-row { flex-direction: column; align-items: flex-start; }
  .mv-chart { height: 220px; }
  .mv-summary { padding: 10px 12px; font-size: 12.5px; }
}

@media (prefers-reduced-motion: reduce) {
  .mv-card, .sk, .mv-live-dot.on { animation: none; }
  .mv-toggle { transition: none; }
}
</style>
