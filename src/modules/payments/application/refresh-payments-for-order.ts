import type { PaymentRepository } from './ports'
import type { ApplyPaymentStatusOpts, ApplyPaymentStatusResult } from './apply-payment-status'

export interface RefreshPaymentsForOrderDeps {
  paymentRepo: PaymentRepository
  applyPaymentStatus: (
    paymentRef: string,
    opts?: ApplyPaymentStatusOpts,
  ) => Promise<ApplyPaymentStatusResult>
}

export function createRefreshPaymentsForOrder({
  paymentRepo,
  applyPaymentStatus,
}: RefreshPaymentsForOrderDeps) {
  return async function refreshPaymentsForOrder(
    orderId: string,
    opts?: { now?: Date },
  ): Promise<void> {
    const payments = await paymentRepo.findByOrderId(orderId)
    for (const p of payments) {
      if (p.status === 'pending' && p.providerRef) {
        await applyPaymentStatus(p.providerRef, { fresh: true, now: opts?.now })
      }
    }
  }
}
