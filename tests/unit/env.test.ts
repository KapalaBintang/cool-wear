import { describe, it, expect } from 'vitest'
import { serverEnvSchema } from '@/shared/config/env'

describe('Environment Refinement Tests', () => {
  const validBase = {
    NODE_ENV: 'development',
    SUPABASE_SERVICE_ROLE_KEY: 'service-key-test',
    RAJAONGKIR_PAYMENT_KEY: 'payment-key-test',
    PAYMENT_ENV: 'sandbox',
    PAYMENT_CALLBACK_API_KEY: 'callback-key-test',
    CRON_SECRET: 'cron-secret-must-be-at-least-32-chars-long',
  }

  it('allows mock mode in development without shipping keys', () => {
    const result = serverEnvSchema.safeParse({
      ...validBase,
      SHIPPING_MODE: 'mock',
    })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.SHIPPING_MODE).toBe('mock')
      expect(result.data.PACKAGING_WEIGHT_GRAM).toBe(0)
    }
  })

  it('rejects live mode when RAJAONGKIR_SHIPPING_KEY is missing or empty', () => {
    const result = serverEnvSchema.safeParse({
      ...validBase,
      SHIPPING_MODE: 'live',
      RAJAONGKIR_ORIGIN_ID: '17547',
      RAJAONGKIR_SHIPPING_KEY: '',
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      const issue = result.error.issues.find((i) => i.path.includes('RAJAONGKIR_SHIPPING_KEY'))
      expect(issue).toBeDefined()
      expect(issue?.message).toContain('RAJAONGKIR_SHIPPING_KEY is required when SHIPPING_MODE is "live"')
    }
  })

  it('rejects live mode when RAJAONGKIR_ORIGIN_ID is missing or empty', () => {
    const result = serverEnvSchema.safeParse({
      ...validBase,
      SHIPPING_MODE: 'live',
      RAJAONGKIR_SHIPPING_KEY: 'valid-shipping-key',
      RAJAONGKIR_ORIGIN_ID: '',
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      const issue = result.error.issues.find((i) => i.path.includes('RAJAONGKIR_ORIGIN_ID'))
      expect(issue).toBeDefined()
      expect(issue?.message).toContain('RAJAONGKIR_ORIGIN_ID is required when SHIPPING_MODE is "live"')
    }
  })

  it('accepts live mode when both origin and shipping key are provided', () => {
    const result = serverEnvSchema.safeParse({
      ...validBase,
      SHIPPING_MODE: 'live',
      RAJAONGKIR_SHIPPING_KEY: 'valid-shipping-key',
      RAJAONGKIR_ORIGIN_ID: '17547',
      PACKAGING_WEIGHT_GRAM: 50,
    })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.SHIPPING_MODE).toBe('live')
      expect(result.data.RAJAONGKIR_ORIGIN_ID).toBe('17547')
      expect(result.data.PACKAGING_WEIGHT_GRAM).toBe(50)
    }
  })

  it('rejects mock mode in production environment', () => {
    const result = serverEnvSchema.safeParse({
      ...validBase,
      NODE_ENV: 'production',
      SHIPPING_MODE: 'mock',
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      const issue = result.error.issues.find((i) => i.path.includes('SHIPPING_MODE'))
      expect(issue).toBeDefined()
      expect(issue?.message).toContain('cannot be "mock" in production environment')
    }
  })

  it('rejects CRON_SECRET shorter than 32 characters', () => {
    const result = serverEnvSchema.safeParse({
      ...validBase,
      CRON_SECRET: 'too-short',
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      const issue = result.error.issues.find((i) => i.path.includes('CRON_SECRET'))
      expect(issue).toBeDefined()
      expect(issue?.message).toContain('at least 32 characters')
    }
  })

  it('rejects missing CRON_SECRET', () => {
    const result = serverEnvSchema.safeParse({
      ...validBase,
      CRON_SECRET: '',
    })
    expect(result.success).toBe(false)
  })
})
