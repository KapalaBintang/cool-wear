import { z } from 'zod'
import { container } from '@/container'
import { TooManyRequestsError, ValidationError } from '@/shared/errors'
import { getClientIp, jsonOk, parseBody, withErrorHandling } from '@/shared/http'
import { MemoryRateLimiter } from '@/shared/infra/rate-limiter/memory-rate-limiter'

export const dynamic = 'force-dynamic'

// 20 sync requests per minute per IP + order number
const rateLimiter = new MemoryRateLimiter(20, 60_000)

const SyncBodySchema = z.object({
  phone: z.string().min(8, 'Nomor HP wajib diisi'),
})

export const POST = withErrorHandling(async (req, context) => {
  const routeParams = await context.params
  const orderNumber = typeof routeParams?.number === 'string' ? routeParams.number : ''
  if (!orderNumber) {
    throw new ValidationError('Order number is required', 'Nomor pesanan tidak valid.')
  }

  const ip = getClientIp(req)
  const rateLimitKey = `${ip}:${orderNumber}`
  const limit = await rateLimiter.consume(rateLimitKey)
  if (!limit.success) {
    throw new TooManyRequestsError(
      `Rate limit exceeded for ${rateLimitKey}`,
      'Terlalu banyak permintaan sinkronisasi untuk pesanan ini. Silakan tunggu beberapa saat.',
    )
  }

  const body = await parseBody(req, SyncBodySchema)
  const result = await container.checkout.syncOrderPayments({
    orderNumber,
    phone: body.phone,
  })

  return jsonOk(result)
})
