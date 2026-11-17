import 'server-only'
import { z } from 'zod'

/**
 * Public client-accessible environment variables.
 * Must start with NEXT_PUBLIC_.
 */
export const publicEnvSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.string().url('NEXT_PUBLIC_SITE_URL must be a valid URL'),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url('NEXT_PUBLIC_SUPABASE_URL must be a valid URL'),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1, 'NEXT_PUBLIC_SUPABASE_ANON_KEY is required'),
})

/**
 * Server-only environment variables.
 * Never exposed to client bundles.
 */
export const serverEnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(1, 'SUPABASE_SERVICE_ROLE_KEY is required'),
    RAJAONGKIR_SHIPPING_KEY: z.string().optional().default(''),
    RAJAONGKIR_ORIGIN_ID: z.string().optional().default(''),
    SHIPPING_MODE: z.enum(['live', 'mock']).default('mock'),
    PACKAGING_WEIGHT_GRAM: z.coerce.number().int().min(0).default(0),
    RAJAONGKIR_PAYMENT_KEY: z.string().min(1, 'RAJAONGKIR_PAYMENT_KEY is required'),
    PAYMENT_ENV: z.enum(['sandbox', 'production']).default('sandbox'),
    PAYMENT_CALLBACK_API_KEY: z.string().min(1, 'PAYMENT_CALLBACK_API_KEY is required'),
    CRON_SECRET: z.string().min(32, 'CRON_SECRET must be at least 32 characters long for security.'),
  })
  .superRefine((data, ctx) => {
    if (data.SHIPPING_MODE === 'live') {
      if (!data.RAJAONGKIR_SHIPPING_KEY || data.RAJAONGKIR_SHIPPING_KEY.trim() === '') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['RAJAONGKIR_SHIPPING_KEY'],
          message: 'RAJAONGKIR_SHIPPING_KEY is required when SHIPPING_MODE is "live".',
        })
      }
      if (!data.RAJAONGKIR_ORIGIN_ID || data.RAJAONGKIR_ORIGIN_ID.trim() === '') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['RAJAONGKIR_ORIGIN_ID'],
          message: 'RAJAONGKIR_ORIGIN_ID is required when SHIPPING_MODE is "live".',
        })
      }
    }

    if (data.NODE_ENV === 'production' && data.SHIPPING_MODE === 'mock') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['SHIPPING_MODE'],
        message: 'SHIPPING_MODE cannot be "mock" in production environment.',
      })
    }
  })

function formatZodErrors(issues: z.ZodIssue[]): string {
  return issues
    .map((issue) => `  - [${issue.path.join('.') || 'root'}]: ${issue.message}`)
    .join('\n')
}

export function parseEnv<T>(schema: z.ZodSchema<T>, raw: Record<string, unknown>, label: string): T {
  const result = schema.safeParse(raw)
  if (!result.success) {
    const formatted = formatZodErrors(result.error.issues)
    throw new Error(
      `\n❌ [Environment Config Error] Missing or invalid ${label} environment variables:\n${formatted}\n\nCheck your .env or .env.local file against .env.example.\n`
    )
  }
  return result.data
}

const isTest = process.env.NODE_ENV === 'test'

export const publicEnv = isTest
  ? {
      NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
      NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://127.0.0.1:54321',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'test-anon-key',
    }
  : parseEnv(
      publicEnvSchema,
      {
        NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
        NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      },
      'public'
    )

export const serverEnv = isTest
  ? {
      NODE_ENV: 'test' as const,
      SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-service-key',
      RAJAONGKIR_SHIPPING_KEY: process.env.RAJAONGKIR_SHIPPING_KEY || '',
      RAJAONGKIR_ORIGIN_ID: process.env.RAJAONGKIR_ORIGIN_ID || '',
      SHIPPING_MODE: (process.env.SHIPPING_MODE as 'live' | 'mock') || 'mock',
      PACKAGING_WEIGHT_GRAM: Number(process.env.PACKAGING_WEIGHT_GRAM || 0),
      RAJAONGKIR_PAYMENT_KEY: process.env.RAJAONGKIR_PAYMENT_KEY || 'test-payment-key',
      PAYMENT_ENV: (process.env.PAYMENT_ENV as 'sandbox' | 'production') || 'sandbox',
      PAYMENT_CALLBACK_API_KEY: process.env.PAYMENT_CALLBACK_API_KEY || 'test-callback-key',
      CRON_SECRET: process.env.CRON_SECRET || 'a-very-secure-test-cron-secret-with-at-least-32-chars',
    }
  : parseEnv(
      serverEnvSchema,
      {
        NODE_ENV: process.env.NODE_ENV,
        SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
        RAJAONGKIR_SHIPPING_KEY: process.env.RAJAONGKIR_SHIPPING_KEY,
        RAJAONGKIR_ORIGIN_ID: process.env.RAJAONGKIR_ORIGIN_ID,
        SHIPPING_MODE: process.env.SHIPPING_MODE,
        PACKAGING_WEIGHT_GRAM: process.env.PACKAGING_WEIGHT_GRAM,
        RAJAONGKIR_PAYMENT_KEY: process.env.RAJAONGKIR_PAYMENT_KEY,
        PAYMENT_ENV: process.env.PAYMENT_ENV,
        PAYMENT_CALLBACK_API_KEY: process.env.PAYMENT_CALLBACK_API_KEY,
        CRON_SECRET: process.env.CRON_SECRET,
      },
      'server'
    )
