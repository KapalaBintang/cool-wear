import { NotFoundError } from '@/shared/errors'
import { normalizePhone } from '@/shared/lib/phone'
import type { BuyerOrderDto } from '../domain/types'
import type { OrderRepository } from './ports'

export interface GetOrderForBuyerDeps {
  orderRepo: OrderRepository
}

export function createGetOrderForBuyer({ orderRepo }: GetOrderForBuyerDeps) {
  return async function getOrderForBuyer(
    orderNumber: string,
    phone: string,
  ): Promise<BuyerOrderDto> {
    const normalizedInputPhone = normalizePhone(phone)

    const order = await orderRepo.findByOrderNumber(orderNumber.trim())
    if (!order) {
      throw new NotFoundError(
        `Order ${orderNumber} not found`,
        'Pesanan tidak ditemukan.',
      )
    }

    const normalizedOrderPhone = normalizePhone(order.buyerPhone)
    if (normalizedOrderPhone !== normalizedInputPhone) {
      // Return identical 404 error
      throw new NotFoundError(
        `Phone mismatch for order ${orderNumber}`,
        'Pesanan tidak ditemukan.',
      )
    }

    const buyerOrder = await orderRepo.getBuyerOrder(orderNumber.trim())
    if (!buyerOrder) {
      throw new NotFoundError(
        `Order ${orderNumber} details not found`,
        'Pesanan tidak ditemukan.',
      )
    }

    return buyerOrder
  }
}
