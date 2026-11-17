import { z } from 'zod'
import { container } from '@/container'
import { TooManyRequestsError } from '@/shared/errors'
import { getClientIp, jsonOk, parseBody, withErrorHandling } from '@/shared/http'
import { MemoryRateLimiter } from '@/shared/infra/rate-limiter/memory-rate-limiter'

export const dynamic = 'force-dynamic'

// 10 checkout submissions per minute per IP
const rateLimiter = new MemoryRateLimiter(10, 60_000)

const CheckoutBodySchema = z.object({
  buyer: z.object({
    name: z.string().min(1, 'Nama wajib diisi'),
    phone: z.string().min(8, 'Nomor HP tidak valid'),
    email: z.string().email('Format email tidak valid'),
    addressLine: z.string().min(5, 'Alamat wajib diisi'),
    provinceName: z.string().optional().nullable(),
    cityName: z.string().optional().nullable(),
    districtName: z.string().optional().nullable(),
    subdistrictName: z.string().optional().nullable(),
    destinationId: z.coerce.number().int().positive('Pilih destinasi pengiriman'),
    destinationLabel: z.string().optional().nullable(),
    postalCode: z.string().optional().nullable(),
    note: z.string().optional().nullable(),
  }),
  items: z
    .array(
      z.object({
        variantId: z.string().uuid('ID varian tidak valid'),
        quantity: z.number().int().positive('Jumlah minimal 1'),
      }),
    )
    .min(1, 'Keranjang belanja kosong'),
  shipping: z.object({
    courier: z.string().min(1, 'Kurir wajib dipilih'),
    service: z.string().min(1, 'Layanan kurir wajib dipilih'),
  }),
  voucherCode: z.string().optional().nullable(),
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

export const POST = withErrorHandling(async (req) => {
  const ip = getClientIp(req)
  const limit = await rateLimiter.consume(ip)
  if (!limit.success) {
    throw new TooManyRequestsError(
      `Rate limit exceeded for IP ${ip}`,
      'Terlalu banyak permintaan checkout. Silakan tunggu beberapa saat.',
    )
  }

  const rawKey = req.headers.get('idempotency-key') || req.headers.get('x-idempotency-key')
  const idempotencyKey = rawKey?.trim() || undefined

  const body = await parseBody(req, CheckoutBodySchema)
  const result = await container.checkout.createCheckout({
    ...body,
    idempotencyKey,
  })

  return jsonOk(result)
})
