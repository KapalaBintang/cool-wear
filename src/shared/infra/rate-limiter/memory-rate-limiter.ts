import type { RateLimiter, RateLimitResult } from '@/shared/ports/rate-limiter'

interface Bucket {
  tokens: number
  lastRefill: number
}

/**
 * In-memory sliding window / token bucket rate limiter.
 *
 * NOTE ON SERVERLESS EXECUTION:
 * In-memory state is isolated to each serverless execution instance and is reset on cold starts.
 * It provides a lightweight, zero-dependency first line of defense against rapid loops and scraping
 * without violating the "light modular monolith" rule (no Redis).
 * When distributed rate limiting is needed across all serverless nodes, swap this adapter
 * for an Upstash Redis or Supabase RPC adapter via the RateLimiter port.
 */
export class MemoryRateLimiter implements RateLimiter {
  private buckets = new Map<string, Bucket>()
  private maxTokens: number
  private refillIntervalMs: number

  /**
   * @param limit Maximum allowed points per window
   * @param windowMs Window duration in milliseconds (e.g. 60_000 for 1 minute)
   */
  constructor(limit: number, windowMs = 60_000) {
    this.maxTokens = limit
    this.refillIntervalMs = windowMs
  }

  async consume(key: string, points = 1): Promise<RateLimitResult> {
    const now = Date.now()
    let bucket = this.buckets.get(key)

    if (!bucket || now - bucket.lastRefill >= this.refillIntervalMs) {
      bucket = {
        tokens: this.maxTokens,
        lastRefill: now,
      }
      this.buckets.set(key, bucket)
    }

    const resetAt = bucket.lastRefill + this.refillIntervalMs

    if (bucket.tokens >= points) {
      bucket.tokens -= points
      return {
        success: true,
        remaining: bucket.tokens,
        resetAt,
      }
    }

    return {
      success: false,
      remaining: 0,
      resetAt,
    }
  }
}
