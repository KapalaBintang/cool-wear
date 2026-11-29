import { z } from 'zod'
import { withErrorHandling, parseBody, jsonAdminOk } from '@/shared/http'
import { createServerSupabaseClient } from '@/shared/infra/supabase/server'
import { ValidationError } from '@/shared/errors'

export const dynamic = 'force-dynamic'

const patchReviewSchema = z.object({
  id: z.string().uuid('ID ulasan tidak valid.'),
  isApproved: z.boolean(),
})

export const GET = withErrorHandling(async () => {
  const supabase = await createServerSupabaseClient()
  const { data, error } = await supabase
    .from('product_reviews')
    .select('id, product_id, buyer_name, buyer_phone, rating, title, comment, is_verified_purchase, is_approved, created_at, products(name, slug)')
    .order('created_at', { ascending: false })
    .limit(100)

  if (error) {
    throw new ValidationError('Gagal memuat daftar ulasan.')
  }

  return jsonAdminOk({ reviews: data ?? [] })
})

export const PATCH = withErrorHandling(async (req: Request) => {
  const body = await parseBody(req, patchReviewSchema)
  const supabase = await createServerSupabaseClient()

  const { error } = await supabase
    .from('product_reviews')
    .update({ is_approved: body.isApproved })
    .eq('id', body.id)

  if (error) {
    throw new ValidationError('Gagal memperbarui status ulasan.')
  }

  return jsonAdminOk({ id: body.id, isApproved: body.isApproved })
})
