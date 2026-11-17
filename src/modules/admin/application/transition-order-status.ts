import { ConflictError, ValidationError } from '@/shared/errors'
import type { AdminOrderDetail, TransitionOrderInput } from '../domain/types'
import { validateStatusTransition } from '../domain/types'
import type { AdminRepository, AuditLogger, OrderPaymentCanceller } from './ports'

export type TransitionOrderUseCaseInput = TransitionOrderInput & {
  actorId: string
}

export function createTransitionOrderStatus(
  repo: AdminRepository,
  auditLogger: AuditLogger,
  paymentGateway?: OrderPaymentCanceller
) {
  return async (input: TransitionOrderUseCaseInput): Promise<AdminOrderDetail> => {
    // 1. Business domain validation
    const validation = validateStatusTransition(
      input.expectedStatus,
      input.newStatus,
      input.trackingNumber
    )

    if (!validation.allowed) {
      if (validation.errorCode === 'ORDER_PAID_CANNOT_CANCEL') {
        throw new ConflictError(
          'Cannot cancel a paid order directly',
          validation.message!
        )
      }
      throw new ValidationError(
        `Invalid status transition: ${validation.errorCode}`,
        validation.message!
      )
    }

    // 2. Perform transition in repository (calls admin_transition_order SQL function)
    const updatedOrder = await repo.transitionOrderStatus({
      orderId: input.orderId,
      expectedStatus: input.expectedStatus,
      newStatus: input.newStatus,
      trackingNumber: input.trackingNumber,
    })

    // 3. Compensation: if cancelling a pending_payment order, best-effort cancel open VA payment
    if (input.expectedStatus === 'pending_payment' && input.newStatus === 'cancelled' && paymentGateway) {
      try {
        if (updatedOrder.payment?.providerRef && updatedOrder.payment.status === 'pending') {
          await paymentGateway.cancelPayment(
            updatedOrder.payment.providerRef,
            'Pesanan dibatalkan oleh admin toko'
          )
        }
      } catch (err) {
        // Non-blocking best-effort cancel; log for investigation
        console.warn(
          JSON.stringify({
            timestamp: new Date().toISOString(),
            level: 'warn',
            message: 'Failed to cancel gateway payment during admin order cancellation',
            orderId: input.orderId,
            error: String(err),
          })
        )
      }
    }

    // 4. Record audit log
    await auditLogger.log({
      actorId: input.actorId,
      action: 'transition_order',
      entity: 'order',
      entityId: input.orderId,
      detail: {
        expectedStatus: input.expectedStatus,
        newStatus: input.newStatus,
        trackingNumber: input.trackingNumber ?? null,
      },
    })

    return updatedOrder
  }
}
