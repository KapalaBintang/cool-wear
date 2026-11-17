import { z } from 'zod'

/**
 * Shared HTTP Contracts for the Shipping Module.
 * Used by both Route Handlers and Frontend Clients.
 */

export const LocationSearchQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(3, 'Kata kunci minimal 3 karakter.')
    .max(60, 'Kata kunci maksimal 60 karakter.'),
})

export type LocationSearchQuery = z.infer<typeof LocationSearchQuerySchema>

export const ShippingCostItemSchema = z.object({
  variantId: z.string().uuid('ID varian tidak valid.'),
  quantity: z.number().int().min(1, 'Jumlah minimal 1.').max(50, 'Jumlah maksimal 50 per item.'),
})

export const ShippingCostBodySchema = z.object({
  destinationId: z.number().int().positive('ID destinasi harus berupa angka positif.'),
  items: z.array(ShippingCostItemSchema).min(1, 'Keranjang belanja tidak boleh kosong.').max(50),
  couriers: z.array(z.string()).optional(),
})

export type ShippingCostBody = z.infer<typeof ShippingCostBodySchema>

export const ShippingOptionSchema = z.object({
  courier: z.string(),
  courierName: z.string(),
  service: z.string(),
  description: z.string(),
  cost: z.number().int().nonnegative(),
  etd: z.string(),
})

export const DestinationResultSchema = z.object({
  id: z.number().int(),
  label: z.string(),
  province: z.string(),
  city: z.string(),
  district: z.string(),
  subdistrict: z.string(),
  zipCode: z.string(),
})

export type DestinationResultDto = z.infer<typeof DestinationResultSchema>
export type ShippingOptionDto = z.infer<typeof ShippingOptionSchema>
