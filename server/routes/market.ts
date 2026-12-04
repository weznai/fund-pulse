/**
 * 市场行情路由（用户端）
 *
 * GET /api/market/volume  沪深两市量能预估
 *   - 服务端缓存 + 并发合并：盘中 60s 刷新；收盘后 10 分钟
 *   - 缓存为上一交易日且处于交易时段（可能刚开盘）时同样 60s，保证及时切到盘中数据
 *   - 上游（东财盘中高峰有间歇性连接重置）失败时：冷却 8s 内不再重试，
 *     期间回退最后一次成功数据并带 stale=true；服务刚启动尚无缓存时后台预热重试
 */

import { Router } from 'express'
import type { Request, Response } from 'express'
import { logger } from '../logger.js'
import {
  beijingClock,
  fetchMarketVolume,
  isInBeijingTradingWindow,
  type MarketVolumeData
} from '../external/marketVolume.js'

const LIVE_TTL = 60 * 1000
const CLOSED_TTL = 10 * 60 * 1000
const FAILURE_COOLDOWN = 8 * 1000
const WARMUP_DELAY = 10 * 1000
const WARMUP_MAX_FAILURES = 30

function cacheTtl(data: MarketVolumeData): number {
  if (data.status !== 'closed') return LIVE_TTL
  // 收盘态但缓存的不是今天：交易时段内随时可能开盘，需更快探测
  if (data.date !== beijingClock().date && isInBeijingTradingWindow()) return LIVE_TTL
  return CLOSED_TTL
}

export function setupMarketRoutes(): Router {
  const router = Router()
  let cache: { data: MarketVolumeData; at: number } | null = null
  let inflight: Promise<MarketVolumeData> | null = null
  let retryAfter = 0
  let warmupFailures = 0
  let warmupTimer: NodeJS.Timeout | null = null

  function fetchFresh(): Promise<MarketVolumeData> {
    if (!inflight) {
      inflight = fetchMarketVolume()
        .then(data => {
          cache = { data, at: Date.now() }
          retryAfter = 0
          return data
        })
        .catch(error => {
          retryAfter = Date.now() + FAILURE_COOLDOWN
          logger.warn('获取市场量能失败:', error instanceof Error ? error.message : error)
          throw error
        })
        .finally(() => {
          inflight = null
        })
    }
    return inflight
  }

  // 尚无任何缓存（服务刚启动）时后台预热重试，避免访客直接看到不可用
  function scheduleWarmup(): void {
    if (cache || warmupTimer || warmupFailures >= WARMUP_MAX_FAILURES) return
    warmupTimer = setTimeout(() => {
      warmupTimer = null
      fetchFresh().catch(() => {
        warmupFailures++
        scheduleWarmup()
      })
    }, WARMUP_DELAY)
    warmupTimer.unref()
  }

  router.get('/volume', async (_req: Request, res: Response) => {
    res.set('Cache-Control', 'no-store')
    const now = Date.now()
    if (cache) {
      const fresh = now - cache.at < cacheTtl(cache.data)
      if (fresh || now < retryAfter) {
        res.json(fresh ? cache.data : { ...cache.data, stale: true })
        return
      }
    }

    try {
      res.json(await fetchFresh())
    } catch {
      if (cache) {
        res.json({ ...cache.data, stale: true })
      } else {
        res.status(502).json({ error: '行情数据暂不可用' })
        scheduleWarmup()
      }
    }
  })

  return router
}
