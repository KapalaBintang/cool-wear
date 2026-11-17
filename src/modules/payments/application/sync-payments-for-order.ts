import type { PaymentRepository } from './ports'
import type { ApplyPaymentStatusOpts, ApplyPaymentStatusResult } from './apply-payment-status'

export interface SyncPaymentsForOrderDeps {
  paymentRepo: PaymentRepository
  applyPaymentStatus: (
    paymentRef: string,
    opts?: ApplyPaymentStatusOpts,
  ) => Promise<ApplyPaymentStatusResult>
}

export interface SyncPaymentsForOrderResult {
  throttled?: boolean
  retryAfterSeconds?: number
}

export function createSyncPaymentsForOrder({
  paymentRepo,
  applyPaymentStatus,
}: SyncPaymentsForOrderDeps) {
  return async function syncPaymentsForOrder(
    orderId: string,
    opts?: { now?: Date },
  ): Promise<SyncPaymentsForOrderResult> {
    const payments = await paymentRepo.findByOrderId(orderId)
    let throttled = false
    let maxRetryAfter = 0

    for (const p of payments) {
      if (p.status === 'pending' && p.providerRef) {
        const res = await applyPaymentStatus(p.providerRef, { fresh: false, now: opts?.now })
        if (res.throttled) {
          throttled = true
          maxRetryAfter = Math.max(maxRetryAfter, res.retryAfterSeconds ?? 3)
        }
      }
    }

    return {
      throttled,
      retryAfterSeconds: throttled ? maxRetryAfter : undefined,
    }
  }
}
