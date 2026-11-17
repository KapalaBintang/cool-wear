import { z } from 'zod'
import { withErrorHandling, parseBody, verifyOrigin, jsonAdminOk } from '@/shared/http'
import { createServerSupabaseClient } from '@/shared/infra/supabase/server'
import { container } from '@/container'
import { NotFoundError } from '@/shared/errors'

export const dynamic = 'force-dynamic'

const updateProductSchema = z.object({
  name: z.string().min(1, 'Nama produk wajib diisi'),
  slug: z.string().optional(),
  categoryId: z.number().int().optional().nullable(),
  category: z.string().optional(),
  description: z.string().default(''),
  material: z.string().default(''),
  price: z.number().int().min(0, 'Harga produk tidak boleh negatif'),
  comparePrice: z.number().int().min(0).optional().nullable(),
  weightGram: z.number().int().min(1).default(250),
  isActive: z.boolean().default(true),
  isNew: z.boolean().default(false),
  isBestSeller: z.boolean().default(false),
  images: z.array(z.string()).default([]),
  variants: z
    .array(
      z.object({
        id: z.string().optional(),
        size: z.string().min(1, 'Ukuran varian wajib diisi'),
        color: z.string().default('Default'),
        stock: z.number().int().min(0, 'Stok tidak boleh negatif'),
        sku: z.string().optional().nullable(),
      })
    )
    .min(1, 'Minimal 1 varian produk wajib diisi'),
})

export const GET = withErrorHandling(async (_req, context) => {
  const params = await context.params
  const id = String(params?.id ?? '')
  const supabase = await createServerSupabaseClient()
  const product = await container.admin.getProduct(supabase, id)

  if (!product) {
    throw new NotFoundError('Produk tidak ditemukan.')
  }

  return jsonAdminOk({ product })
})

export const PUT = withErrorHandling(async (req, context) => {
  verifyOrigin(req)
  const params = await context.params
  const id = String(params?.id ?? '')
  const body = await parseBody(req, updateProductSchema)

  const supabase = await createServerSupabaseClient()
  const result = await container.admin.updateProduct(supabase, {
    ...body,
    id,
  })

  return jsonAdminOk(result)
})

export const DELETE = withErrorHandling(async (req, context) => {
  verifyOrigin(req)
  const params = await context.params
  const id = String(params?.id ?? '')

  const supabase = await createServerSupabaseClient()
  const result = await container.admin.deleteProduct(supabase, id)

  return jsonAdminOk(result)
})
