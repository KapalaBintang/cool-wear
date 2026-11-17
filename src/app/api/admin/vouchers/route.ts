import { z } from 'zod'
import { withErrorHandling, parseBody, verifyOrigin, jsonAdminOk } from '@/shared/http'
import { createServerSupabaseClient } from '@/shared/infra/supabase/server'
import { container } from '@/container'

export const dynamic = 'force-dynamic'

const createVoucherSchema = z.object({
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

export const GET = withErrorHandling(async () => {
  const supabase = await createServerSupabaseClient()
  const vouchers = await container.admin.listVouchers(supabase)

  return jsonAdminOk({ vouchers })
})

export const POST = withErrorHandling(async (req) => {
  verifyOrigin(req)
  const body = await parseBody(req, createVoucherSchema)

  const supabase = await createServerSupabaseClient()
  const result = await container.admin.createVoucher(supabase, body)

  return jsonAdminOk(result, 201)
})
