import 'server-only'
import { z } from 'zod'

/**
 * Public client-accessible environment variables.
 * Must start with NEXT_PUBLIC_.
 */
const publicEnvSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.string().url('NEXT_PUBLIC_SITE_URL must be a valid URL'),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url('NEXT_PUBLIC_SUPABASE_URL must be a valid URL'),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1, 'NEXT_PUBLIC_SUPABASE_ANON_KEY is required'),
})

/**
 * Server-only environment variables.
 * Never exposed to client bundles.
 */
const serverEnvSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1, 'SUPABASE_SERVICE_ROLE_KEY is required'),
  RAJAONGKIR_SHIPPING_KEY: z.string().min(1, 'RAJAONGKIR_SHIPPING_KEY is required'),
  // Optional until provided by user, shipping defaults to mock mode if not present
  RAJAONGKIR_ORIGIN_ID: z.string().optional().default(''),
  SHIPPING_MODE: z.enum(['live', 'mock']).default('mock'),
  RAJAONGKIR_PAYMENT_KEY: z.string().min(1, 'RAJAONGKIR_PAYMENT_KEY is required'),
  PAYMENT_ENV: z.enum(['sandbox', 'production']).default('sandbox'),
  PAYMENT_CALLBACK_API_KEY: z.string().min(1, 'PAYMENT_CALLBACK_API_KEY is required'),
  CRON_SECRET: z.string().min(1, 'CRON_SECRET is required'),
})

function formatZodErrors(issues: z.ZodIssue[]): string {
  return issues
    .map((issue) => `  - [${issue.path.join('.') || 'root'}]: ${issue.message}`)
    .join('\n')
}

function parseEnv<T>(schema: z.ZodSchema<T>, raw: Record<string, unknown>, label: string): T {
  const result = schema.safeParse(raw)
  if (!result.success) {
    const formatted = formatZodErrors(result.error.issues)
    throw new Error(
      `\n❌ [Environment Config Error] Missing or invalid ${label} environment variables:\n${formatted}\n\nCheck your .env or .env.local file against .env.example.\n`
    )
  }
  return result.data
}

export const publicEnv = parseEnv(
  publicEnvSchema,
  {
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  },
  'public'
)

export const serverEnv = parseEnv(
  serverEnvSchema,
  {
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    RAJAONGKIR_SHIPPING_KEY: process.env.RAJAONGKIR_SHIPPING_KEY,
    RAJAONGKIR_ORIGIN_ID: process.env.RAJAONGKIR_ORIGIN_ID,
    SHIPPING_MODE: process.env.SHIPPING_MODE,
    RAJAONGKIR_PAYMENT_KEY: process.env.RAJAONGKIR_PAYMENT_KEY,
    PAYMENT_ENV: process.env.PAYMENT_ENV,
    PAYMENT_CALLBACK_API_KEY: process.env.PAYMENT_CALLBACK_API_KEY,
    CRON_SECRET: process.env.CRON_SECRET,
  },
  'server'
)
