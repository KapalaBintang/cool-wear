import crypto from 'node:crypto'
import { UnauthorizedError, ValidationError } from '@/shared/errors'
import { logger } from '@/shared/lib/logger'
import type { WebhookEventRepository } from './ports'
import type { ApplyPaymentStatusOpts, ApplyPaymentStatusResult } from './apply-payment-status'

export const MAX_WEBHOOK_BODY_BYTES = 64 * 1024 // 64 KB limit

export interface HandleWebhookDeps {
  webhookRepo: WebhookEventRepository
  applyPaymentStatus: (
    paymentRef: string,
    opts?: ApplyPaymentStatusOpts,
  ) => Promise<ApplyPaymentStatusResult>
  callbackApiKey: string
  sleepMs?: (ms: number) => Promise<void>
}

export interface WebhookHandlerResult {
  statusCode: number
  message: string
  duplicate?: boolean
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export function verifyCallbackSignature(
  rawBody: string,
  signatureHeader: string | null | undefined,
  secret: string,
): boolean {
  if (!secret || !signatureHeader) return false

  const cleaned = signatureHeader.trim().replace(/^sha256=/i, '')
  const mac = crypto.createHmac('sha256', secret).update(rawBody, 'utf8').digest()

  const safeEqual = (expected: string, given: string): boolean => {
    if (expected.length !== given.length) return false
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(given))
  }

  const hexMatch = safeEqual(mac.toString('hex').toLowerCase(), cleaned.toLowerCase())
  const base64Match = safeEqual(mac.toString('base64'), cleaned)

  return hexMatch || base64Match
}

export function createHandleWebhook({
  webhookRepo,
  applyPaymentStatus,
  callbackApiKey,
  sleepMs = defaultSleep,
}: HandleWebhookDeps) {
  return async function handleWebhook(
    rawBody: string,
    signatureHeader: string | null | undefined,
  ): Promise<WebhookHandlerResult> {
    // 1. Cap body size before hashing or processing
    const bodySize = Buffer.byteLength(rawBody, 'utf8')
    if (bodySize > MAX_WEBHOOK_BODY_BYTES) {
      throw new ValidationError(
        `Webhook payload exceeds size limit (${bodySize} > ${MAX_WEBHOOK_BODY_BYTES})`,
        'Ukuran body webhook melebihi batas 64 KB.',
      )
    }

    // 2. Verify signature before storing event
    const isValidSignature = verifyCallbackSignature(rawBody, signatureHeader, callbackApiKey)
    if (!isValidSignature) {
      throw new UnauthorizedError(
        'Invalid webhook signature',
        'Signature callback tidak valid atau tidak cocok.',
      )
    }

    // 3. Store event in webhook_events
    const eventId = crypto.createHash('sha256').update(rawBody, 'utf8').digest('hex')

    let parsedPayload: Record<string, unknown> = {}
    try {
      parsedPayload = JSON.parse(rawBody) as Record<string, unknown>
    } catch {
      parsedPayload = { raw: rawBody }
    }

    const { isDuplicate, event } = await webhookRepo.recordEvent(
      eventId,
      'komerce',
      parsedPayload,
    )

    if (isDuplicate && event.processedAt !== null) {
      return { statusCode: 200, message: 'Duplicate webhook already processed', duplicate: true }
    }

    // 4. Extract ONLY payment_id from payload
    const paymentId =
      (parsedPayload.payment_id as string) ||
      ((parsedPayload.data as Record<string, unknown>)?.payment_id as string) ||
      (parsedPayload.id as string)

    if (!paymentId || typeof paymentId !== 'string') {
      await webhookRepo.markError(eventId, 'NO_PAYMENT_ID')
      return { statusCode: 200, message: 'Ignored: No payment id in webhook payload' }
    }

    // 5. Apply payment status with race condition handling
    try {
      let result = await applyPaymentStatus(paymentId, { fresh: true })

      // Race condition check: callback implies status changed. If still pending, sleep ~3.1s and re-check once
      if (result.status === 'pending') {
        logger.info('Webhook received but status still pending. Waiting 3.1s for race resolution...', {
          paymentId,
        })
        await sleepMs(3100)
        result = await applyPaymentStatus(paymentId, { fresh: true })

        if (result.status === 'pending') {
          await webhookRepo.markError(eventId, 'GATEWAY_STILL_PENDING')
          return {
            statusCode: 500,
            message: 'Gateway still reporting pending after webhook delivery',
          }
        }
      }

      await webhookRepo.markProcessed(eventId)
      return { statusCode: 200, message: `Payment status applied: ${result.status}` }
    } catch (processError) {
      const errMsg = processError instanceof Error ? processError.message : String(processError)
      await webhookRepo.markError(eventId, errMsg)
      logger.error('Failed to process payment webhook', {
        paymentId,
        eventId,
        error: errMsg,
      })

      return {
        statusCode: 500,
        message: `Failed to process webhook: ${errMsg}`,
      }
    }
  }
}
