import { ConflictError, OrphanPaymentError, ValidationError } from '@/shared/errors'
import { logger } from '@/shared/lib/logger'
import {
  canCreateVaPayment,
  canPay,
  getRemainingOrderSeconds,
  MAX_PAYMENT_ATTEMPTS,
  type PaymentChoice,
  type PaymentOrderDto,
  type PaymentRecord,
  VA_MIN_EXPIRY_SECONDS,
} from '../domain/types'
import type { PaymentGateway, PaymentRepository } from './ports'

export interface CreatePaymentForOrderDeps {
  gateway: PaymentGateway
  repository: PaymentRepository
  siteUrl: string
  callbackApiKey?: string
}

export function createCreatePaymentForOrder({
  gateway,
  repository,
  siteUrl,
  callbackApiKey,
}: CreatePaymentForOrderDeps) {
  return async function createPaymentForOrder(
    order: PaymentOrderDto,
    choice: PaymentChoice,
    now: Date = new Date(),
  ): Promise<PaymentRecord> {
    const prevPayments = await repository.findByOrderId(order.orderId)

    // Idempotency: If the order already has an active pending payment for the same choice, return it directly
    if (choice.type === 'qris') {
      const activeQris = prevPayments.find(
        (p) =>
          p.status === 'pending' &&
          p.method === 'qris' &&
          p.expiresAt &&
          new Date(p.expiresAt).getTime() > now.getTime(),
      )
      if (activeQris) {
        return activeQris
      }
    } else {
      const channel = choice.channelCode.toLowerCase()
      const activeVa = prevPayments.find(
        (p) =>
          p.status === 'pending' &&
          p.method === `va_${channel}` &&
          p.expiresAt &&
          new Date(p.expiresAt).getTime() > now.getTime(),
      )
      if (activeVa) {
        return activeVa
      }
    }

    if (!canPay(order, now)) {
      throw new ConflictError(
        'Order is not payable',
        'Batas waktu pembayaran pesanan ini telah habis.',
      )
    }

    if (!order.buyer.email || !order.buyer.email.includes('@')) {
      throw new ValidationError(
        'Valid buyer email is required',
        'Alamat email wajib diisi dengan format yang benar.',
      )
    }

    const methods = await gateway.listMethods()
    const method = methods.find((m) =>
      choice.type === 'qris'
        ? m.type === 'qris'
        : m.type === 'va' && m.bankCode?.toUpperCase() === choice.channelCode.toUpperCase(),
    )

    if (!method) {
      throw new ValidationError(
        'Selected payment method is unavailable',
        'Metode pembayaran yang dipilih tidak tersedia.',
      )
    }

    if (order.total < method.minAmount) {
      throw new ValidationError(
        `Order total is below minimum amount (${method.minAmount})`,
        `Minimal pembayaran Rp${method.minAmount.toLocaleString('id-ID')}.`,
      )
    }

    if (method.maxAmount && order.total > method.maxAmount) {
      throw new ValidationError(
        `Order total exceeds maximum amount (${method.maxAmount})`,
        'Nominal pesanan melebihi batas pembayaran untuk metode ini.',
      )
    }

    let secondsLeft: number | undefined
    if (choice.type === 'va') {
      if (!canCreateVaPayment(order, now)) {
        throw new ConflictError(
          'Order is close to expiry for VA payment',
          'Batas waktu pembayaran pesanan hampir habis. Silakan gunakan QRIS atau buat pesanan baru.',
        )
      }
      secondsLeft = getRemainingOrderSeconds(order, now)
    }

    const attempt = prevPayments.length + 1
    if (attempt > MAX_PAYMENT_ATTEMPTS) {
      throw new ConflictError(
        'Maximum payment attempts reached',
        'Batas percobaan pembayaran telah tercapai (maksimal 5 kali).',
      )
    }

    // Cancel older pending VA payments before issuing a new one
    for (const prev of prevPayments) {
      if (prev.status === 'pending' && prev.method.startsWith('va_') && prev.providerRef) {
        try {
          await gateway.cancelPayment(prev.providerRef, 'Metode pembayaran diganti')
        } catch (err) {
          logger.warn('Failed to cancel older VA payment at gateway', {
            providerPaymentId: prev.providerRef,
            orderId: order.orderId,
            error: String(err),
          })
        }
        try {
          await repository.updateStatus(prev.id, 'canceled')
        } catch (err) {
          logger.warn('Failed to update older payment status in database', {
            paymentId: prev.id,
            error: String(err),
          })
        }
      }
    }

    const gatewayOrderId = attempt === 1 ? order.orderNumber : `${order.orderNumber}-${attempt}`
    const useCallback = siteUrl.startsWith('https://') && !siteUrl.includes('localhost') && Boolean(callbackApiKey)

    const gatewayResult = await gateway.createPayment({
      orderId: gatewayOrderId,
      paymentType: choice.type === 'qris' ? 'qris' : 'bank_transfer',
      channelCode: choice.type === 'va' ? (method.bankCode ?? choice.channelCode) : undefined,
      amount: order.total,
      customer: {
        name: order.buyer.name,
        email: order.buyer.email,
        phone: order.buyer.phone,
      },
      items: [
        {
          name: `Pesanan ${order.orderNumber}`,
          quantity: 1,
          price: order.total,
        },
      ],
      expiryDuration: choice.type === 'va' ? secondsLeft : undefined,
      callbackUrl: useCallback ? `${siteUrl}/api/webhooks/payment` : undefined,
      callbackApiKey: useCallback ? callbackApiKey : undefined,
    })

    const methodIdentifier =
      choice.type === 'qris'
        ? 'qris'
        : `va_${(method.bankCode ?? choice.channelCode).toLowerCase()}`

    try {
      const savedRecord = await repository.create({
        orderId: order.orderId,
        provider: 'komerce',
        method: methodIdentifier,
        providerRef: gatewayResult.providerPaymentId,
        amount: order.total,
        status: 'pending',
        vaNumber: gatewayResult.vaNumber ?? null,
        qrString: gatewayResult.qrString ?? null,
        paymentUrl: gatewayResult.paymentUrl ?? null,
        expiresAt: gatewayResult.expiredAt ?? null,
        rawResponse: gatewayResult.rawResponse,
      })

      return savedRecord
    } catch (saveError) {
      logger.error('ORPHAN gateway payment (created at provider, not saved):', {
        providerPaymentId: gatewayResult.providerPaymentId,
        orderId: order.orderId,
        orderNumber: order.orderNumber,
        error: String(saveError),
      })

      // Best effort gateway cancel
      try {
        await gateway.cancelPayment(gatewayResult.providerPaymentId, 'Gagal menyimpan pembayaran')
      } catch (cancelErr) {
        logger.error('Failed to cancel orphan payment at gateway:', {
          providerPaymentId: gatewayResult.providerPaymentId,
          error: String(cancelErr),
        })
      }

      throw new OrphanPaymentError(
        `Gagal menyimpan pembayaran provider id ${gatewayResult.providerPaymentId}`,
        gatewayResult.providerPaymentId,
        'Terjadi kesalahan saat mencatat pembayaran. Silakan coba lagi.',
        saveError,
      )
    }
  }
}
