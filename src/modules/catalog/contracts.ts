import { z } from 'zod'

export const GetCartItemsBodySchema = z.object({
  variantIds: z.array(z.string().min(1)).min(1).max(50),
})

export type GetCartItemsBody = z.infer<typeof GetCartItemsBodySchema>

export const ProductFilterQuerySchema = z.object({
  categories: z.string().optional(),
  sizes: z.string().optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  availableOnly: z.enum(['true', 'false']).optional(),
  sort: z.enum(['terbaru', 'termurah', 'termahal']).optional(),
  search: z.string().optional(),
  page: z.coerce.number().min(1).optional(),
  limit: z.coerce.number().min(1).max(100).optional(),
})

export type ProductFilterQuery = z.infer<typeof ProductFilterQuerySchema>
