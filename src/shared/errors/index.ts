/**
 * Base Application Error
 */
export abstract class AppError extends Error {
  abstract readonly statusCode: number
  abstract readonly code: string
  readonly userMessage: string
  readonly details?: unknown

  constructor(message: string, userMessage: string, details?: unknown) {
    super(message)
    this.name = this.constructor.name
    this.userMessage = userMessage
    this.details = details
    Object.setPrototypeOf(this, new.target.prototype)
  }
}

/**
 * 404 Not Found
 */
export class NotFoundError extends AppError {
  readonly statusCode = 404
  readonly code = 'NOT_FOUND'

  constructor(message = 'Resource not found', userMessage = 'Data tidak ditemukan.', details?: unknown) {
    super(message, userMessage, details)
  }
}

/**
 * 400 Validation Error
 */
export class ValidationError extends AppError {
  readonly statusCode = 400
  readonly code = 'VALIDATION_ERROR'

  constructor(message = 'Validation failed', userMessage = 'Format data yang dimasukkan belum sesuai.', details?: unknown) {
    super(message, userMessage, details)
  }
}

/**
 * 409 Conflict Error (e.g. stock exhausted, voucher expired or fully redeemed)
 */
export class ConflictError extends AppError {
  readonly statusCode = 409
  readonly code = 'CONFLICT'

  constructor(message = 'Conflict occurred', userMessage = 'Permintaan tidak dapat diproses karena terjadi perubahan data terbaru.', details?: unknown) {
    super(message, userMessage, details)
  }
}

/**
 * 502 Upstream Error (third-party gateway or courier failure)
 */
export class UpstreamError extends AppError {
  readonly statusCode = 502
  readonly code = 'UPSTREAM_ERROR'

  constructor(message = 'Upstream service error', userMessage = 'Layanan eksternal sedang mengalami gangguan, silakan coba lagi sebentar.', details?: unknown) {
    super(message, userMessage, details)
  }
}

/**
 * 401 Unauthorized Error
 */
export class UnauthorizedError extends AppError {
  readonly statusCode = 401
  readonly code = 'UNAUTHORIZED'

  constructor(message = 'Unauthorized', userMessage = 'Autentikasi gagal atau sesi tidak valid.', details?: unknown) {
    super(message, userMessage, details)
  }
}

/**
 * 403 Forbidden Error
 */
export class ForbiddenError extends AppError {
  readonly statusCode = 403
  readonly code = 'FORBIDDEN'

  constructor(message = 'Forbidden', userMessage = 'Kamu tidak memiliki izin untuk mengakses tindakan ini.', details?: unknown) {
    super(message, userMessage, details)
  }
}

/**
 * 429 Too Many Requests
 */
export class TooManyRequestsError extends AppError {
  readonly statusCode = 429
  readonly code = 'TOO_MANY_REQUESTS'

  constructor(message = 'Too many requests', userMessage = 'Terlalu banyak permintaan. Silakan tunggu beberapa saat.', details?: unknown) {
    super(message, userMessage, details)
  }
}

/**
 * 502 Orphan Payment Error
 * Thrown when gateway created a payment but saving the record failed.
 */
export class OrphanPaymentError extends AppError {
  readonly statusCode = 502
  readonly code = 'ORPHAN_PAYMENT_ERROR'
  readonly providerPaymentId: string

  constructor(
    message: string,
    providerPaymentId: string,
    userMessage = 'Terjadi kesalahan sistem saat menyimpan pembayaran. Transaksi dibatalkan.',
    details?: unknown
  ) {
    super(message, userMessage, details)
    this.providerPaymentId = providerPaymentId
  }
}

export interface FormattedHttpError {
  statusCode: number
  body: {
    error: {
      code: string
      message: string
      details?: unknown
    }
  }
}

/**
 * Map any error to a safe HTTP status and Indonesian user-facing response.
 * Never leaks internal stacks, database queries, or third-party error traces to the client.
 */
export function mapErrorToHttp(error: unknown): FormattedHttpError {
  if (error instanceof AppError) {
    return {
      statusCode: error.statusCode,
      body: {
        error: {
          code: error.code,
          message: error.userMessage,
          details: error.details,
        },
      },
    }
  }

  // Fallback for unexpected errors
  return {
    statusCode: 500,
    body: {
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Terjadi kesalahan sistem internal. Silakan hubungi bantuan jika kendala berlanjut.',
      },
    },
  }
}
