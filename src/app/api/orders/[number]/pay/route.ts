import { z } from 'zod'
import { container } from '@/container'
import { TooManyRequestsError, ValidationError } from '@/shared/errors'
import { getClientIp, jsonOk, parseBody, withErrorHandling } from '@/shared/http'
import { MemoryRateLimiter } from '@/shared/infra/rate-limiter/memory-rate-limiter'

export const dynamic = 'force-dynamic'

// 10 pay regeneration requests per minute per IP + order number
const rateLimiter = new MemoryRateLimiter(10, 60_000)

const PayBodySchema = z.object({
  phone: z.string().min(8, 'Nomor HP wajib diisi'),
  paymentChoice: z.discriminatedUnion('type', [
    z.object({
      type: z.literal('qris'),
    }),
    z.object({
      type: z.literal('va'),
      channelCode: z.string().min(1, 'Bank VA wajib dipilih'),
    }),
  ]),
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
      'Terlalu banyak permintaan pembayaran untuk pesanan ini. Silakan tunggu beberapa saat.',
    )
  }

  const body = await parseBody(req, PayBodySchema)
  const payment = await container.checkout.regenerateOrderPayment({
    orderNumber,
    phone: body.phone,
    paymentChoice: body.paymentChoice,
  })

  return jsonOk(payment)
})
