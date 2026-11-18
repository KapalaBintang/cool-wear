import { z } from 'zod'
import { container } from '@/container'
import { TooManyRequestsError } from '@/shared/errors'
import { getClientIp, jsonOk, parseBody, withErrorHandling } from '@/shared/http'
import { MemoryRateLimiter } from '@/shared/infra/rate-limiter/memory-rate-limiter'

export const dynamic = 'force-dynamic'

// 30 requests per minute per IP
const rateLimiter = new MemoryRateLimiter(30, 60_000)

const AvailableVouchersSchema = z.object({
  items: z
    .array(
      z.object({
        variantId: z.string().min(1, 'Variant ID wajib diisi'),
        quantity: z.number().int().positive('Jumlah harus minimal 1'),
      }),
    )
    .optional(),
  subtotal: z.number().nonnegative().optional(),
})

export const POST = withErrorHandling(async (req) => {
  const ip = getClientIp(req)
  const limit = await rateLimiter.consume(ip)
  if (!limit.success) {
    throw new TooManyRequestsError(
      `Rate limit exceeded for available vouchers: ${ip}`,
      'Terlalu banyak permintaan daftar voucher. Silakan tunggu beberapa saat.',
    )
  }

  const body = await parseBody(req, AvailableVouchersSchema)
  const result = await container.vouchers.getAvailableVouchers({
    items: body.items,
    subtotal: body.subtotal,
  })

  return jsonOk(result)
})
