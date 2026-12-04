<template>
  <div class="market-page">
    <header class="market-hero">
      <div class="hero-inner">
        <button class="back-btn" @click="$router.push('/')" title="返回首页" aria-label="返回首页">
          <svg viewBox="0 0 24 24" fill="none">
            <path d="M19 12H5M12 19l-7-7 7-7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
        <div class="hero-text">
          <h1 class="hero-title">市场量能</h1>
          <p class="hero-sub">沪深两市成交额 · 盘中推算全天量能</p>
        </div>
        <svg class="hero-deco" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M3 21h18M7 21v-8M12 21V6M17 21v-5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
        </svg>
      </div>
    </header>

    <div class="market-container">
      <MarketVolumeCard :collapsible="false" />

      <section class="market-notes" aria-label="指标说明">
        <h2>指标说明</h2>
        <ul>
          <li><strong>实际量能</strong>：沪深两市全部股票今日累计成交额（上证指数与深证综指成交额之和）。</li>
          <li><strong>预测量能</strong>：按近 5 个交易日同一时刻的成交进度推算的全天成交额；开盘初段与临近收盘时波动较大，仅供参考。</li>
          <li><strong>成交进度</strong>：按近 5 个交易日的成交节奏，此刻全天成交已完成的比例。例如 52% 表示时间刚过半、成交额也已完成约一半。</li>
          <li><strong>更新频率</strong>：盘中每分钟刷新；午间休市（11:30–13:00）显示上午收盘数据，收盘后显示当日最终数据。</li>
        </ul>
        <p class="market-disclaimer">数据来自公开行情接口，可能存在延迟或口径差异，不构成任何投资建议。</p>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import MarketVolumeCard from '@/components/MarketVolumeCard.vue'

let originalTitle = ''

onMounted(() => {
  originalTitle = document.title
  document.title = '市场量能预估 - 沪深两市成交额盘中推算 - Fund Pulse'
})

onBeforeUnmount(() => {
  document.title = originalTitle
})
</script>

<style scoped>
.market-page {
  min-height: 100vh;
  background: #f4f6f9;
  padding-bottom: 64px;
}

/* ---------- Hero ---------- */
.market-hero {
  background: linear-gradient(180deg, #edf3fa 0%, #f4f6f9 100%);
  border-bottom: 1px solid #e2eaf3;
  padding: 18px 0 56px;
  position: relative;
  overflow: hidden;
}

.hero-inner {
  max-width: 1080px;
  margin: 0 auto;
  padding: 0 20px;
  display: flex;
  align-items: center;
  gap: 14px;
  position: relative;
  z-index: 1;
}

.back-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border: 1px solid #d6dce4;
  border-radius: 12px;
  background: #ffffff;
  color: #475569;
  cursor: pointer;
  transition: background 0.2s, transform 0.2s;
  flex-shrink: 0;
}
.back-btn:hover { background: #f1f5f9; }
.back-btn svg { width: 20px; height: 20px; }

.hero-text { min-width: 0; }

.hero-title {
  font-size: 22px;
  font-weight: 700;
  color: #1a2a3a;
  letter-spacing: 0.5px;
  margin: 0;
  line-height: 1.3;
}

.hero-sub {
  margin: 4px 0 0;
  font-size: 12.5px;
  color: #64707d;
  letter-spacing: 1px;
}

.hero-deco {
  width: 52px;
  height: 52px;
  color: #b7cde2;
  margin-left: auto;
  flex-shrink: 0;
}

/* ---------- 容器 ---------- */
.market-container {
  max-width: 1080px;
  margin: -36px auto 0;
  padding: 0 16px;
  position: relative;
  z-index: 2;
}

/* ---------- 指标说明 ---------- */
.market-notes {
  background: #fff;
  border: 1px solid #eef1f5;
  border-radius: 16px;
  padding: 20px 24px 16px;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
}
.market-notes h2 {
  margin: 0 0 10px;
  font-size: 15px;
  font-weight: 600;
  color: #1f2933;
}
.market-notes ul {
  margin: 0;
  padding-left: 18px;
  font-size: 13px;
  line-height: 1.8;
  color: #64707d;
}
.market-notes li + li { margin-top: 4px; }
.market-notes strong { font-weight: 600; color: #1f2933; }

.market-disclaimer {
  margin: 14px 0 0;
  padding-top: 12px;
  border-top: 1px solid #f1f5f9;
  font-size: 12px;
  line-height: 1.6;
  color: #94a3b8;
}

@media (max-width: 480px) {
  .hero-title { font-size: 19px; }
  .market-notes { padding: 16px 16px 12px; }
}
</style>
