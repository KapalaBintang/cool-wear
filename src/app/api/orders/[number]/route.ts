import { z } from 'zod'
import { container } from '@/container'
import { TooManyRequestsError, ValidationError } from '@/shared/errors'
import { getClientIp, jsonOk, parseQuery, withErrorHandling } from '@/shared/http'
import { MemoryRateLimiter } from '@/shared/infra/rate-limiter/memory-rate-limiter'

export const dynamic = 'force-dynamic'

// 30 order lookup requests per minute per IP
const rateLimiter = new MemoryRateLimiter(30, 60_000)

const OrderQuerySchema = z.object({
  phone: z.string().min(8, 'Nomor HP wajib diisi untuk verifikasi pesanan'),
})

export const GET = withErrorHandling(async (req, context) => {
  const routeParams = await context.params
  const orderNumber = typeof routeParams?.number === 'string' ? routeParams.number : ''
  if (!orderNumber) {
    throw new ValidationError('Order number is required', 'Nomor pesanan tidak valid.')
  }

  const ip = getClientIp(req)
  const limit = await rateLimiter.consume(ip)
  if (!limit.success) {
    throw new TooManyRequestsError(
      `Rate limit exceeded for IP ${ip}`,
      'Terlalu banyak permintaan cek pesanan. Silakan tunggu beberapa saat.',
    )
  }

  const query = parseQuery(req, OrderQuerySchema)
  let order = await container.checkout.getOrderForBuyer(orderNumber, query.phone)

  if (order.status === 'pending_payment') {
    try {
      const syncResult = await container.checkout.syncOrderPayments({
        orderNumber,
        phone: query.phone,
      })
      order = syncResult.order
    } catch {
      // Fallback to local order if gateway is unreachable or throttled
    }
  }

  return jsonOk(order)
})
