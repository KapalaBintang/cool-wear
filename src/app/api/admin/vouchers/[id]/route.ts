import { z } from 'zod'
import { withErrorHandling, parseBody, verifyOrigin, jsonAdminOk } from '@/shared/http'
import { createServerSupabaseClient } from '@/shared/infra/supabase/server'
import { container } from '@/container'
import { NotFoundError } from '@/shared/errors'

export const dynamic = 'force-dynamic'

const updateVoucherSchema = z.object({
  code: z.string().min(1, 'Kode voucher wajib diisi'),
  type: z.enum(['percent', 'fixed']),
  value: z.number().int().min(1, 'Nilai diskon minimal 1'),
  minPurchase: z.number().int().min(0, 'Minimum belanja tidak boleh negatif').default(0),
  maxDiscount: z.number().int().min(0).optional().nullable(),
  quota: z.number().int().min(1).optional().nullable(),
  startsAt: z.string().optional().nullable(),
  endsAt: z.string().optional().nullable(),
  isActive: z.boolean().default(true),
})

export const GET = withErrorHandling(async (_req, context) => {
  const params = await context.params
  const id = String(params?.id ?? '')
  const supabase = await createServerSupabaseClient()
  const voucher = await container.admin.getVoucher(supabase, id)

  if (!voucher) {
    throw new NotFoundError('Voucher tidak ditemukan.')
  }

  return jsonAdminOk({ voucher })
})

export const PUT = withErrorHandling(async (req, context) => {
  verifyOrigin(req)
  const params = await context.params
  const id = String(params?.id ?? '')
  const body = await parseBody(req, updateVoucherSchema)

  const supabase = await createServerSupabaseClient()
  const result = await container.admin.updateVoucher(supabase, id, body)

  return jsonAdminOk(result)
})

export const DELETE = withErrorHandling(async (req, context) => {
  verifyOrigin(req)
  const params = await context.params
  const id = String(params?.id ?? '')

  const supabase = await createServerSupabaseClient()
  const result = await container.admin.deleteVoucher(supabase, id)

  return jsonAdminOk(result)
})
