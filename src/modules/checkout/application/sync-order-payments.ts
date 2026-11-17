import { NotFoundError } from '@/shared/errors'
import { normalizePhone } from '@/shared/lib/phone'
import type { OrderRepository } from './ports'
import type { BuyerOrderDto } from '../domain/types'

export interface SyncOrderPaymentsDeps {
  orderRepo: OrderRepository
  syncPaymentsForOrder: (
    orderId: string,
    opts?: { now?: Date },
  ) => Promise<{ throttled?: boolean; retryAfterSeconds?: number }>
}

export interface SyncOrderPaymentsInput {
  orderNumber: string
  phone: string
  now?: Date
}

export interface SyncOrderPaymentsResult {
  order: BuyerOrderDto
  throttled?: boolean
  retryAfterSeconds?: number
}

export function createSyncOrderPayments({
  orderRepo,
  syncPaymentsForOrder,
}: SyncOrderPaymentsDeps) {
  return async function syncOrderPayments(
    input: SyncOrderPaymentsInput,
  ): Promise<SyncOrderPaymentsResult> {
    const order = await orderRepo.findByOrderNumber(input.orderNumber)
    if (!order) {
      throw new NotFoundError('Pesanan tidak ditemukan', 'Pesanan tidak ditemukan.')
    }

    if (normalizePhone(order.buyerPhone) !== normalizePhone(input.phone)) {
      throw new NotFoundError('Pesanan tidak ditemukan', 'Pesanan tidak ditemukan.')
    }

    let throttled = false
    let retryAfterSeconds: number | undefined

    if (order.status === 'pending_payment') {
      const syncRes = await syncPaymentsForOrder(order.id, { now: input.now })
      throttled = Boolean(syncRes.throttled)
      retryAfterSeconds = syncRes.retryAfterSeconds
    }

    const buyerOrder = await orderRepo.getBuyerOrder(input.orderNumber)
    if (!buyerOrder) {
      throw new NotFoundError('Pesanan tidak ditemukan', 'Pesanan tidak ditemukan.')
    }

    return {
      order: buyerOrder,
      throttled,
      retryAfterSeconds,
    }
  }
}
