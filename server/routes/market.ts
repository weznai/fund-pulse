/**
 * 市场行情路由（用户端）
 *
 * GET /api/market/volume  沪深两市量能预估
 *   - 服务端缓存 + 并发合并：交易时段 30s 刷新；收盘后 10 分钟
 *   - 缓存为上一交易日且处于交易时段（可能刚开盘）时缩短为 60s，保证及时切到盘中数据
 *   - 上游失败按 30s→60s→…→10min 指数退避，期间回退最后一次成功数据并带 stale=true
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

const LIVE_TTL = 30 * 1000
const ROLLOVER_TTL = 60 * 1000
const CLOSED_TTL = 10 * 60 * 1000
const MAX_BACKOFF = 10 * 60 * 1000

function cacheTtl(data: MarketVolumeData): number {
  if (data.status !== 'closed') return LIVE_TTL
  // 收盘态但缓存的不是今天：交易时段内随时可能开盘，需更快探测
  if (data.date !== beijingClock().date && isInBeijingTradingWindow()) return ROLLOVER_TTL
  return CLOSED_TTL
}

export function setupMarketRoutes(): Router {
  const router = Router()
  let cache: { data: MarketVolumeData; at: number } | null = null
  let inflight: Promise<MarketVolumeData> | null = null
  let failures = 0
  let retryAfter = 0

  function fetchFresh(): Promise<MarketVolumeData> {
    if (!inflight) {
      inflight = fetchMarketVolume()
        .then(data => {
          failures = 0
          return data
        })
        .catch(error => {
          failures++
          retryAfter = Date.now() + Math.min(30_000 * 2 ** (failures - 1), MAX_BACKOFF)
          logger.error('获取市场量能失败:', error instanceof Error ? error.message : error)
          throw error
        })
        .finally(() => {
          inflight = null
        })
    }
    return inflight
  }

  router.get('/volume', async (_req: Request, res: Response) => {
    res.set('Cache-Control', 'no-store')
    const now = Date.now()
    if (cache && (now - cache.at < cacheTtl(cache.data) || now < retryAfter)) {
      res.json(now - cache.at < cacheTtl(cache.data) ? cache.data : { ...cache.data, stale: true })
      return
    }

    try {
      const data = await fetchFresh()
      cache = { data, at: Date.now() }
      res.json(data)
    } catch {
      if (cache) {
        res.json({ ...cache.data, stale: true })
      } else {
        res.status(502).json({ error: '行情数据暂不可用' })
      }
    }
  })

  return router
}
