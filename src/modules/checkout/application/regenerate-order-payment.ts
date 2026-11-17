import { ConflictError, NotFoundError } from '@/shared/errors'
import { normalizePhone } from '@/shared/lib/phone'
import type { PaymentChoice, PaymentRecord } from '@/modules/payments/contracts'
import type { OrderPaymentCreator, OrderRepository } from './ports'

export interface RegenerateOrderPaymentDeps {
  orderRepo: OrderRepository
  createPaymentForOrder: OrderPaymentCreator
}

export interface RegenerateOrderPaymentInput {
  orderNumber: string
  phone: string
  paymentChoice: PaymentChoice
}

export function createRegenerateOrderPayment({
  orderRepo,
  createPaymentForOrder,
}: RegenerateOrderPaymentDeps) {
  return async function regenerateOrderPayment(
    input: RegenerateOrderPaymentInput,
    now: Date = new Date(),
  ): Promise<PaymentRecord> {
    const normalizedInputPhone = normalizePhone(input.phone)

    const order = await orderRepo.findByOrderNumber(input.orderNumber.trim())
    if (!order) {
      throw new NotFoundError(
        `Order ${input.orderNumber} not found`,
        'Pesanan tidak ditemukan.',
      )
    }

    const normalizedOrderPhone = normalizePhone(order.buyerPhone)
    if (normalizedOrderPhone !== normalizedInputPhone) {
      // Must return identical 404 for security
      throw new NotFoundError(
        `Phone mismatch for order ${input.orderNumber}`,
        'Pesanan tidak ditemukan.',
      )
    }

    if (order.status !== 'pending_payment') {
      throw new ConflictError(
        `Order status is ${order.status}, not payable`,
        'Pesanan ini sudah tidak dalam status menunggu pembayaran.',
      )
    }

    if (new Date(order.expiresAt).getTime() <= now.getTime()) {
      throw new ConflictError(
        'Order has expired',
        'Batas waktu pembayaran pesanan ini telah habis.',
      )
    }

    const payment = await createPaymentForOrder(
      {
        orderId: order.id,
        orderNumber: order.orderNumber,
        total: order.total,
        expiresAt: order.expiresAt,
        buyer: {
          name: order.buyerName,
          phone: order.buyerPhone,
          email: order.buyerEmail || '',
        },
      },
      input.paymentChoice,
      now,
    )

    return payment
  }
}
