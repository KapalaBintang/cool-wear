import { logger } from '@/shared/lib/logger'
import type { PaymentRepository } from './ports'
import type { ApplyPaymentStatusOpts, ApplyPaymentStatusResult } from './apply-payment-status'

export interface ReconcilePendingPaymentsDeps {
  paymentRepo: PaymentRepository
  applyPaymentStatus: (
    paymentRef: string,
    opts?: ApplyPaymentStatusOpts,
  ) => Promise<ApplyPaymentStatusResult>
}

export interface ReconcileParams {
  limit?: number
  timeBudgetMs?: number
  now?: Date
}

export interface ReconcileResult {
  checked: number
  updated: number
}

export function createReconcilePendingPayments({
  paymentRepo,
  applyPaymentStatus,
}: ReconcilePendingPaymentsDeps) {
  return async function reconcilePendingPayments(
    params: ReconcileParams = {},
  ): Promise<ReconcileResult> {
    const limit = params.limit ?? 30
    const timeBudgetMs = params.timeBudgetMs ?? 4000
    const now = params.now ?? new Date()
    const startTime = Date.now()

    const pending = await paymentRepo.findPending(limit)
    let checked = 0
    let updated = 0

    for (const payment of pending) {
      if (Date.now() - startTime >= timeBudgetMs) {
        break
      }

      if (!payment.providerRef) {
        continue
      }

      checked++
      try {
        const result = await applyPaymentStatus(payment.providerRef, { fresh: true, now })
        if (result.status !== 'pending') {
          updated++
        }
      } catch (err) {
        logger.error('Failed to reconcile pending payment', {
          paymentId: payment.id,
          providerRef: payment.providerRef,
          error: String(err),
        })
      }
    }

    return { checked, updated }
  }
}
