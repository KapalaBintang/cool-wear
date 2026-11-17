import { z } from 'zod'
import { withErrorHandling, parseBody, verifyOrigin, jsonAdminOk } from '@/shared/http'
import { createServerSupabaseClient } from '@/shared/infra/supabase/server'
import { container } from '@/container'

export const dynamic = 'force-dynamic'

const updateStockSchema = z.object({
  updates: z
    .array(
      z.object({
        variantId: z.string().min(1, 'ID varian wajib diisi'),
        expectedStock: z.number().int().min(0, 'Ekspektasi stok tidak valid'),
        newStock: z.number().int().min(0, 'Stok baru tidak boleh negatif'),
      })
    )
    .min(1, 'Daftar pembaruan stok tidak boleh kosong'),
})

export const GET = withErrorHandling(async (req) => {
  const url = new URL(req.url)
  const search = url.searchParams.get('search') ?? undefined

  const supabase = await createServerSupabaseClient()
  const rows = await container.admin.listStockRows(supabase, { search })

  return jsonAdminOk({ rows })
})

export const PUT = withErrorHandling(async (req) => {
  verifyOrigin(req)
  const body = await parseBody(req, updateStockSchema)

  const supabase = await createServerSupabaseClient()
  await container.admin.updateVariantStock(supabase, body.updates)

  return jsonAdminOk({ success: true })
})
