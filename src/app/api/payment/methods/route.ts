import { container } from '@/container'
import { TooManyRequestsError } from '@/shared/errors'
import { getClientIp, jsonOk, withErrorHandling } from '@/shared/http'
import { MemoryRateLimiter } from '@/shared/infra/rate-limiter/memory-rate-limiter'

export const dynamic = 'force-dynamic'

// 60 requests per minute per IP
const rateLimiter = new MemoryRateLimiter(60, 60_000)

export const GET = withErrorHandling(async (req) => {
  const ip = getClientIp(req)
  const limit = await rateLimiter.consume(ip)
  if (!limit.success) {
    throw new TooManyRequestsError(
      `Rate limit exceeded for IP ${ip}`,
      'Terlalu banyak permintaan metode pembayaran. Silakan tunggu sebentar.',
    )
  }

  const methods = await container.payments.listMethods()
  return jsonOk(methods)
})
