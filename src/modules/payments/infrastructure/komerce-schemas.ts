import { z } from 'zod'

export const KomerceMetaSchema = z.object({
  code: z.number().optional(),
  message: z.string().optional().default(''),
  status: z.string().optional(),
})

export const KomerceMethodItemSchema = z.object({
  payment_type: z.enum(['va', 'qris']),
  display_name: z.string(),
  bank_code: z.string().optional().default(''),
  logo_url: z.string().optional().default(''),
  min_amount: z.coerce.number().default(10000),
  max_amount: z.coerce.number().optional(),
})

export const KomerceMethodsResponseSchema = z.object({
  meta: KomerceMetaSchema.optional(),
  data: z.array(KomerceMethodItemSchema),
})

export const KomerceCreatePaymentDataSchema = z.object({
  payment_id: z.string(),
  payment_url: z.string().nullable().optional(),
  va_number: z.string().nullable().optional(),
  bank_code: z.string().nullable().optional(),
  bank_name: z.string().nullable().optional(),
  qr_string: z.string().nullable().optional(),
  amount: z.coerce.number(),
  status: z.string(),
  expired_at: z.string().nullable().optional(),
  created_at: z.string().nullable().optional(),
})

export const KomerceCreatePaymentResponseSchema = z.object({
  meta: KomerceMetaSchema.optional(),
  data: KomerceCreatePaymentDataSchema,
})

export const KomerceStatusPaymentDataSchema = z.object({
  payment_id: z.string(),
  order_id: z.string().nullable().optional(),
  amount: z.coerce.number(),
  merchant_receives: z.coerce.number().optional(),
  status: z.enum(['PENDING', 'PAID', 'EXPIRED', 'CANCELED', 'pending', 'paid', 'expired', 'canceled']),
  paid_at: z.string().nullable().optional(),
})

export const KomerceStatusPaymentResponseSchema = z.object({
  meta: KomerceMetaSchema.optional(),
  data: KomerceStatusPaymentDataSchema,
})

export const KomerceCancelResponseSchema = z.object({
  meta: KomerceMetaSchema.optional(),
  data: z.unknown().optional(),
})
