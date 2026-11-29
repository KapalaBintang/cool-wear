import { z } from 'zod'
import { container } from '@/container'
import { TooManyRequestsError, ValidationError } from '@/shared/errors'
import { getClientIp, jsonOk, parseBody, withErrorHandling } from '@/shared/http'
import { MemoryRateLimiter } from '@/shared/infra/rate-limiter/memory-rate-limiter'

export const dynamic = 'force-dynamic'

// 10 reviews submission per 5 minutes per IP
const rateLimiter = new MemoryRateLimiter(10, 300_000)

const SubmitReviewSchema = z.object({
  productId: z.string().uuid('ID produk tidak valid'),
  buyerName: z.string().trim().min(2, 'Nama minimal 2 karakter').max(80, 'Nama terlalu panjang'),
  buyerPhone: z.string().trim().optional(),
  rating: z.number().int().min(1, 'Rating minimal 1').max(5, 'Rating maksimal 5'),
  title: z.string().trim().max(100, 'Judul ulasan terlalu panjang').optional().nullable(),
  comment: z.string().trim().max(1000, 'Komentar terlalu panjang').optional().nullable(),
  orderId: z.string().uuid('ID order tidak valid').optional().nullable(),
})

export const GET = withErrorHandling(async (req) => {
  const { searchParams } = new URL(req.url)
  const productId = searchParams.get('productId')

  if (!productId) {
    throw new ValidationError('Parameter productId wajib diisi')
  }

  const [reviews, summary] = await Promise.all([
    container.reviews.listByProduct(productId),
    container.reviews.getRatingSummary(productId),
  ])

  return jsonOk({
    productId,
    summary,
    reviews,
  })
})

export const POST = withErrorHandling(async (req) => {
  const ip = getClientIp(req)
  const limit = await rateLimiter.consume(ip)
  if (!limit.success) {
    throw new TooManyRequestsError(
      `Rate limit exceeded for review submission: ${ip}`,
      'Terlalu banyak permintaan kirim ulasan. Silakan coba lagi nanti.',
    )
  }

  const body = await parseBody(req, SubmitReviewSchema)
  const reviewId = await container.reviews.submitReview({
    productId: body.productId,
    buyerName: body.buyerName,
    buyerPhone: body.buyerPhone,
    rating: body.rating,
    title: body.title,
    comment: body.comment,
    orderId: body.orderId,
  })

  return jsonOk({
    success: true,
    reviewId,
    message: 'Terima kasih! Ulasan Anda berhasil dikirim.',
  })
})
