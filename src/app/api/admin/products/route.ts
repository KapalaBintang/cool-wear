import { z } from 'zod'
import { withErrorHandling, parseBody, verifyOrigin, jsonAdminOk } from '@/shared/http'
import { createServerSupabaseClient } from '@/shared/infra/supabase/server'
import { container } from '@/container'

export const dynamic = 'force-dynamic'

const createProductSchema = z.object({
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

export const GET = withErrorHandling(async (req) => {
  const url = new URL(req.url)
  const search = url.searchParams.get('search') ?? undefined
  const category = url.searchParams.get('category') ?? undefined

  const supabase = await createServerSupabaseClient()
  const products = await container.admin.listProducts(supabase, { search, category })

  return jsonAdminOk({ products })
})

export const POST = withErrorHandling(async (req) => {
  verifyOrigin(req)
  const body = await parseBody(req, createProductSchema)

  const supabase = await createServerSupabaseClient()
  const result = await container.admin.createProduct(supabase, body)

  return jsonAdminOk(result, 201)
})
