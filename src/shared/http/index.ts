import { NextResponse } from 'next/server'
import { z, type ZodSchema } from 'zod'
import { ValidationError, ForbiddenError, mapErrorToHttp } from '@/shared/errors'

export interface RequestContext {
  requestId: string
  startTime: number
}

/**
 * Parse and validate incoming JSON body with Zod schema.
 */
export async function parseBody<T>(req: Request, schema: ZodSchema<T>): Promise<T> {
  let json: unknown
  try {
    json = await req.json()
  } catch {
    throw new ValidationError('Invalid JSON body', 'Format data JSON tidak valid.')
  }

  const result = schema.safeParse(json)
  if (!result.success) {
    const errorDetails = result.error.issues.map((i) => ({
      field: i.path.join('.'),
      message: i.message,
    }))
    throw new ValidationError(
      'Validation failed for request body',
      'Data yang dikirim tidak sesuai dengan format yang dibutuhkan.',
      errorDetails
    )
  }

  return result.data
}

/**
 * Parse and validate URL query parameters with Zod schema.
 */
export function parseQuery<T>(req: Request, schema: ZodSchema<T>): T {
  const url = new URL(req.url)
  const queryObj: Record<string, string> = {}
  url.searchParams.forEach((value, key) => {
    queryObj[key] = value
  })

  const result = schema.safeParse(queryObj)
  if (!result.success) {
    const errorDetails = result.error.issues.map((i) => ({
      field: i.path.join('.'),
      message: i.message,
    }))
    throw new ValidationError(
      'Validation failed for query parameters',
      'Parameter pencarian tidak sesuai.',
      errorDetails
    )
  }

  return result.data
}

/**
 * Derives client IP address strictly from hosting platform's trusted edge headers.
 * Never trusts raw, spoofable x-forwarded-for directly.
 * Priority:
 * 1. cf-connecting-ip (Cloudflare edge)
 * 2. x-real-ip (Nginx / Vercel edge)
 * 3. x-vercel-forwarded-for
 * 4. Fallback to '127.0.0.1'
 */
export function getClientIp(req: Request): string {
  const cfIp = req.headers.get('cf-connecting-ip')
  if (cfIp) return cfIp.trim()

  const realIp = req.headers.get('x-real-ip')
  if (realIp) return realIp.trim()

  const vercelIp = req.headers.get('x-vercel-forwarded-for')
  if (vercelIp) return vercelIp.split(',')[0].trim()

  return '127.0.0.1'
}

export type RouteHandler = (
  req: Request,
  context: { params?: Promise<Record<string, string | string[]>> } & RequestContext
) => Promise<Response>

/**
 * Structured request logger.
 * Never logs API keys, secret headers, or full buyer PII at info level.
 */
function logRequest(
  level: 'info' | 'warn' | 'error',
  message: string,
  meta: Record<string, unknown>
): void {
  const logData = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...meta,
  }
  if (level === 'error') {
    console.error(JSON.stringify(logData))
  } else if (level === 'warn') {
    console.warn(JSON.stringify(logData))
  } else {
    console.log(JSON.stringify(logData))
  }
}

/**
 * Higher-order function that wraps a Next.js route handler:
 * - Generates / propagates requestId
 * - Computes request duration
 * - Emits structured JSON logs
 * - Catches any thrown error and formats it via mapErrorToHttp
 */
export function withErrorHandling(handler: RouteHandler) {
  return async (
    req: Request,
    routeProps?: { params?: Promise<Record<string, string | string[]>> }
  ): Promise<Response> => {
    const requestId = req.headers.get('x-request-id') || crypto.randomUUID()
    const startTime = Date.now()
    const method = req.method
    const url = new URL(req.url).pathname

    try {
      const response = await handler(req, {
        params: routeProps?.params,
        requestId,
        startTime,
      })

      const durationMs = Date.now() - startTime
      logRequest('info', 'HTTP Request Completed', {
        requestId,
        method,
        url,
        statusCode: response.status,
        durationMs,
      })

      // Attach request ID header to response
      response.headers.set('x-request-id', requestId)
      return response
    } catch (error: unknown) {
      const durationMs = Date.now() - startTime
      const formatted = mapErrorToHttp(error)

      logRequest('error', 'HTTP Request Failed', {
        requestId,
        method,
        url,
        statusCode: formatted.statusCode,
        errorCode: formatted.body.error.code,
        errorMessage: error instanceof Error ? error.message : String(error),
        durationMs,
      })

      return NextResponse.json(
        {
          ...formatted.body,
          requestId,
        },
        {
          status: formatted.statusCode,
          headers: {
            'x-request-id': requestId,
          },
        }
      )
    }
  }
}

/**
 * Standard success JSON helper
 */
export function jsonOk<T>(data: T, status = 200, init?: ResponseInit): Response {
  return NextResponse.json(data, {
    status,
    ...init,
  })
}

/**
 * CSRF mitigation: Verifies that the request's Origin header matches the host header.
 * Required for mutating admin endpoints.
 */
export function verifyOrigin(req: Request): void {
  const origin = req.headers.get('origin')
  const host = req.headers.get('host')

  if (!origin || !host) {
    throw new ForbiddenError(
      'Missing Origin or Host header',
      'Permintaan tidak diizinkan: header Origin tidak valid.'
    )
  }

  try {
    const originHost = new URL(origin).host
    if (originHost !== host) {
      throw new ForbiddenError(
        `Origin mismatch: origin=${originHost}, host=${host}`,
        'Permintaan tidak diizinkan: Origin tidak cocok.'
      )
    }
  } catch {
    throw new ForbiddenError(
      'Invalid Origin URL format',
      'Permintaan tidak diizinkan: Format Origin tidak valid.'
    )
  }
}

/**
 * Standard admin success JSON helper with Cache-Control: no-store
 */
export function jsonAdminOk<T>(data: T, status = 200, init?: ResponseInit): Response {
  const headers = new Headers(init?.headers)
  headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate')
  headers.set('Pragma', 'no-cache')
  headers.set('Expires', '0')

  return NextResponse.json(data, {
    status,
    ...init,
    headers,
  })
}

