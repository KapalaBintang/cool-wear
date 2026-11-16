import { describe, it, expect } from 'vitest'
import { NotFoundError, ValidationError, mapErrorToHttp } from '@/shared/errors'
import { MemoryRateLimiter } from '@/shared/infra/rate-limiter/memory-rate-limiter'

describe('Stage 1 Smoke Tests', () => {
  it('correctly maps AppError subclasses to HTTP status and Indonesian user messages', () => {
    const notFound = new NotFoundError('User record 123 not found in DB', 'Data tidak ditemukan.')
    const mappedNotFound = mapErrorToHttp(notFound)

    expect(mappedNotFound.statusCode).toBe(404)
    expect(mappedNotFound.body.error.code).toBe('NOT_FOUND')
    expect(mappedNotFound.body.error.message).toBe('Data tidak ditemukan.')

    const validation = new ValidationError('Invalid input payload', 'Format data tidak valid.', [
      { field: 'email', message: 'Required' },
    ])
    const mappedValidation = mapErrorToHttp(validation)

    expect(mappedValidation.statusCode).toBe(400)
    expect(mappedValidation.body.error.code).toBe('VALIDATION_ERROR')
    expect(mappedValidation.body.error.details).toEqual([{ field: 'email', message: 'Required' }])
  })

  it('rate limiter consumes points and tracks remaining quota', async () => {
    const limiter = new MemoryRateLimiter(2, 60_000)

    const res1 = await limiter.consume('127.0.0.1')
    expect(res1.success).toBe(true)
    expect(res1.remaining).toBe(1)

    const res2 = await limiter.consume('127.0.0.1')
    expect(res2.success).toBe(true)
    expect(res2.remaining).toBe(0)

    const res3 = await limiter.consume('127.0.0.1')
    expect(res3.success).toBe(false)
    expect(res3.remaining).toBe(0)
  })
})
