import { z } from 'zod'
import { container } from '@/container'
import { TooManyRequestsError } from '@/shared/errors'
import { getClientIp, jsonOk, parseBody, withErrorHandling } from '@/shared/http'
import { MemoryRateLimiter } from '@/shared/infra/rate-limiter/memory-rate-limiter'

export const dynamic = 'force-dynamic'

// 15 preview requests per minute per IP
const rateLimiter = new MemoryRateLimiter(15, 60_000)

const PreviewVoucherSchema = z.object({
  code: z.string().trim().min(1, 'Kode voucher wajib diisi'),
  items: z
    .array(
      z.object({
        variantId: z.string().min(1, 'Variant ID wajib diisi'),
        quantity: z.number().int().positive('Jumlah harus minimal 1'),
      }),
    )
    .min(1, 'Keranjang belanja kosong'),
})

export const POST = withErrorHandling(async (req) => {
  const ip = getClientIp(req)
  const limit = await rateLimiter.consume(ip)
  if (!limit.success) {
    throw new TooManyRequestsError(
      `Rate limit exceeded for voucher preview: ${ip}`,
      'Terlalu banyak permintaan cek voucher. Silakan tunggu beberapa saat.',
    )
  }

  const body = await parseBody(req, PreviewVoucherSchema)
  const result = await container.vouchers.previewVoucher({
    code: body.code,
    items: body.items,
  })

  return jsonOk(result)
})
