import { NotFoundError, ValidationError } from '@/shared/errors'
import { logger } from '@/shared/lib/logger'
import type { OrderSettlement, PaymentGateway, PaymentRepository } from './ports'
import type { PaymentRecord, PaymentStatus } from '../domain/types'

export interface ApplyPaymentStatusDeps {
  gateway: PaymentGateway
  paymentRepo: PaymentRepository
  orderSettlement: OrderSettlement
}

export interface ApplyPaymentStatusOpts {
  fresh?: boolean
  now?: Date
}

export interface ApplyPaymentStatusResult {
  status: PaymentStatus
  payment: PaymentRecord
  throttled?: boolean
  retryAfterSeconds?: number
  needsManualRefund?: boolean
}

export const THROTTLE_MS = 3000

export function createApplyPaymentStatus({
  gateway,
  paymentRepo,
  orderSettlement,
}: ApplyPaymentStatusDeps) {
  return async function applyPaymentStatus(
    paymentRef: string,
    opts: ApplyPaymentStatusOpts = {},
  ): Promise<ApplyPaymentStatusResult> {
    const payment = await paymentRepo.findByProviderRef(paymentRef)
    if (!payment) {
      throw new NotFoundError(
        `Payment record with reference ${paymentRef} not found`,
        'Data pembayaran tidak ditemukan.',
      )
    }

    const orderState = await orderSettlement.getOrderState(payment.orderId)
    if (!orderState) {
      throw new NotFoundError(
        `Order ${payment.orderId} not found for payment ${paymentRef}`,
        'Data pesanan tidak ditemukan.',
      )
    }

    const now = opts.now ?? new Date()

    // Enforce 3s DB-backed throttle if not a fresh check
    if (!opts.fresh && payment.lastCheckedAt) {
      const elapsed = now.getTime() - new Date(payment.lastCheckedAt).getTime()
      if (elapsed < THROTTLE_MS) {
        const retryAfterSeconds = Math.max(1, Math.ceil((THROTTLE_MS - elapsed) / 1000))
        return {
          status: payment.status,
          payment,
          throttled: true,
          retryAfterSeconds,
          needsManualRefund: payment.needsManualRefund,
        }
      }
    }

    // Call status API (source of truth)
    let gatewayStatus: Awaited<ReturnType<PaymentGateway['getStatus']>>
    try {
      gatewayStatus = await gateway.getStatus(paymentRef)
    } catch (gatewayErr: unknown) {
      const errMsg = gatewayErr instanceof Error ? gatewayErr.message : String(gatewayErr)
      // If gateway returns rate limit (e.g. 429 / 1 req per 3s), handle gracefully
      if (errMsg.includes('429') || errMsg.toLowerCase().includes('rate limit')) {
        await paymentRepo.touchLastChecked(payment.id, now)
        return {
          status: payment.status,
          payment,
          throttled: true,
          retryAfterSeconds: 3,
          needsManualRefund: payment.needsManualRefund,
        }
      }
      throw gatewayErr
    }

    // Update last_checked_at in database
    await paymentRepo.touchLastChecked(payment.id, now)

    // Validate Order ID
    if (
      gatewayStatus.orderId &&
      gatewayStatus.orderId !== orderState.orderNumber &&
      !gatewayStatus.orderId.startsWith(`${orderState.orderNumber}-`)
    ) {
      throw new ValidationError(
        `Order ID mismatch: expected ${orderState.orderNumber}, got ${gatewayStatus.orderId}`,
        'Nomor pesanan pada gateway tidak sesuai.',
      )
    }

    // Status handling
    if (gatewayStatus.status === 'paid') {
      // Idempotent: already paid in database
      if (payment.status === 'paid') {
        return { status: 'paid', payment, needsManualRefund: payment.needsManualRefund }
      }

      // Validate amount
      if (gatewayStatus.amount !== payment.amount) {
        throw new ValidationError(
          `Amount mismatch: expected ${payment.amount}, got ${gatewayStatus.amount}`,
          'Nominal pembayaran tidak sesuai.',
        )
      }

      const alreadySettledOrder = ['paid', 'processing', 'shipped', 'completed'].includes(
        orderState.status,
      )
      const orderExpiredOrCancelled = ['expired', 'cancelled'].includes(orderState.status)

      // Handled as paid twice OR paid after expiry/cancellation -> needs_manual_refund
      if (alreadySettledOrder || orderExpiredOrCancelled) {
        logger.error('Payment needs manual refund (paid twice or paid after expiry/cancellation)', {
          orderNumber: orderState.orderNumber,
          paymentId: payment.id,
          providerRef: payment.providerRef,
          orderStatus: orderState.status,
        })

        await paymentRepo.updateStatus(payment.id, 'paid', {
          paidAt: gatewayStatus.paidAt ?? now.toISOString(),
          rawResponse: gatewayStatus.rawResponse,
          needsManualRefund: true,
          lastCheckedAt: now.toISOString(),
        })

        const updated = (await paymentRepo.findById(payment.id)) ?? payment
        return { status: 'paid', payment: updated, needsManualRefund: true }
      }

      // Normal path: order is pending_payment -> mark order paid
      const marked = await orderSettlement.markPaid(
        payment.orderId,
        gatewayStatus.amount,
        payment.id,
      )

      if (!marked) {
        // Order state changed concurrently to non-pending
        logger.error('Payment needs manual refund (markPaid returned false)', {
          orderNumber: orderState.orderNumber,
          paymentId: payment.id,
          providerRef: payment.providerRef,
        })

        await paymentRepo.updateStatus(payment.id, 'paid', {
          paidAt: gatewayStatus.paidAt ?? now.toISOString(),
          rawResponse: gatewayStatus.rawResponse,
          needsManualRefund: true,
          lastCheckedAt: now.toISOString(),
        })

        const updated = (await paymentRepo.findById(payment.id)) ?? payment
        return { status: 'paid', payment: updated, needsManualRefund: true }
      }

      // Order successfully marked paid
      await paymentRepo.updateStatus(payment.id, 'paid', {
        paidAt: gatewayStatus.paidAt ?? now.toISOString(),
        rawResponse: gatewayStatus.rawResponse,
        needsManualRefund: false,
        lastCheckedAt: now.toISOString(),
      })

      // Cancel other open VA payments of the order
      const allOrderPayments = await paymentRepo.findByOrderId(payment.orderId)
      for (const other of allOrderPayments) {
        if (
          other.id !== payment.id &&
          other.status === 'pending' &&
          other.method.startsWith('va_') &&
          other.providerRef
        ) {
          try {
            await gateway.cancelPayment(other.providerRef, 'Metode pembayaran lain telah dibayar')
          } catch (cancelErr) {
            logger.warn('Failed to cancel other open VA at gateway', {
              providerPaymentId: other.providerRef,
              error: String(cancelErr),
            })
          }
          await paymentRepo.updateStatus(other.id, 'canceled')
        }
      }

      const updated = (await paymentRepo.findById(payment.id)) ?? payment
      return { status: 'paid', payment: updated }
    }

    if (gatewayStatus.status === 'expired' || gatewayStatus.status === 'canceled') {
      await paymentRepo.updateStatus(payment.id, gatewayStatus.status, {
        rawResponse: gatewayStatus.rawResponse,
        lastCheckedAt: now.toISOString(),
      })
      const updated = (await paymentRepo.findById(payment.id)) ?? payment
      return { status: gatewayStatus.status, payment: updated }
    }

    // Still pending
    return { status: 'pending', payment }
  }
}
