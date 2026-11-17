import { container } from '@/container'
import { withErrorHandling, parseQuery, jsonOk, getClientIp } from '@/shared/http'
import { LocationSearchQuerySchema } from '@/modules/shipping'
import { MemoryRateLimiter } from '@/shared/infra/rate-limiter/memory-rate-limiter'
import { TooManyRequestsError } from '@/shared/errors'

export const dynamic = 'force-dynamic'

// 60 requests per minute per IP for location search
const rateLimiter = new MemoryRateLimiter(60, 60_000)

export const GET = withErrorHandling(async (req) => {
  const ip = getClientIp(req)
  const limit = await rateLimiter.consume(ip)
  if (!limit.success) {
    throw new TooManyRequestsError(
      `Rate limit exceeded for IP ${ip}`,
      'Terlalu banyak permintaan pencarian lokasi. Silakan tunggu sebentar.'
    )
  }

  const { q } = parseQuery(req, LocationSearchQuerySchema)
  const results = await container.shipping.searchDestinations(q)

  return jsonOk({ results })
})
