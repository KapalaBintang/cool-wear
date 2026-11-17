import { z } from 'zod'

/**
 * Infrastructure-level Zod Schemas for RajaOngkir / Komerce API responses.
 * Anti-Corruption Layer: Validates upstream external responses before domain mapping.
 */

export const RajaOngkirMetaSchema = z.object({
  message: z.string().optional(),
  code: z.number().int().optional(),
  status: z.string().optional(),
})

export const RajaOngkirDestinationItemSchema = z.object({
  id: z.number().int(),
  label: z.string(),
  province_name: z.string().nullable().optional(),
  city_name: z.string().nullable().optional(),
  district_name: z.string().nullable().optional(),
  subdistrict_name: z.string().nullable().optional(),
  zip_code: z.string().nullable().optional(),
})

export const RajaOngkirDestinationResponseSchema = z.object({
  meta: RajaOngkirMetaSchema.optional(),
  data: z.array(RajaOngkirDestinationItemSchema).nullable().optional(),
})

export const RajaOngkirCostItemSchema = z.object({
  name: z.string().optional(),
  code: z.string().optional(),
  service: z.string(),
  description: z.string().nullable().optional(),
  cost: z.number().nonnegative(),
  etd: z.string().nullable().optional(),
})

export const RajaOngkirCostResponseSchema = z.object({
  meta: RajaOngkirMetaSchema.optional(),
  data: z.array(RajaOngkirCostItemSchema).nullable().optional(),
})

export type RajaOngkirDestinationItem = z.infer<typeof RajaOngkirDestinationItemSchema>
export type RajaOngkirCostItem = z.infer<typeof RajaOngkirCostItemSchema>
