export interface RateLimitResult {
  success: boolean
  remaining: number
  resetAt: number
}

export interface RateLimiter {
  /**
   * Consume quota points for a given key (e.g. client IP or identifier).
   * @param key Identifier for the rate-limit bucket
   * @param points Number of points to consume (default 1)
   */
  consume(key: string, points?: number): Promise<RateLimitResult>
}
