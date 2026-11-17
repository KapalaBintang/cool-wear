import { container } from '@/container'
import { withErrorHandling, parseBody, jsonOk, getClientIp } from '@/shared/http'
import { ShippingCostBodySchema } from '@/modules/shipping'
import { MemoryRateLimiter } from '@/shared/infra/rate-limiter/memory-rate-limiter'
import { TooManyRequestsError } from '@/shared/errors'

export const dynamic = 'force-dynamic'

// 30 cost quote requests per minute per IP
const rateLimiter = new MemoryRateLimiter(30, 60_000)

export const POST = withErrorHandling(async (req) => {
  const ip = getClientIp(req)
  const limit = await rateLimiter.consume(ip)
  if (!limit.success) {
    throw new TooManyRequestsError(
      `Rate limit exceeded for IP ${ip}`,
      'Terlalu banyak permintaan kalkulasi ongkir. Silakan tunggu sebentar.'
    )
  }

  const body = await parseBody(req, ShippingCostBodySchema)
  const quote = await container.shipping.quoteShipping(body)

  return jsonOk(quote)
})
