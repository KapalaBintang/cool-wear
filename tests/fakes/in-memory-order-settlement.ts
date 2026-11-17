import type { OrderSettlement, OrderState } from '@/modules/payments/application/ports'
import type { InMemoryOrderRepository } from './in-memory-order-repository'

export class InMemoryOrderSettlement implements OrderSettlement {
  constructor(private readonly orderRepo: InMemoryOrderRepository) {}

  async getOrderState(orderId: string): Promise<OrderState | null> {
    const order = await this.orderRepo.findById(orderId)
    if (!order) return null
    return {
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      total: order.total,
      expiresAt: order.expiresAt,
    }
  }

  async markPaid(orderId: string, amount: number, paymentId: string): Promise<boolean> {
    const order = await this.orderRepo.findById(orderId)
    if (!order) return false

    if (order.status !== 'pending_payment') {
      return false
    }

    order.status = 'paid'
    order.paidAt = new Date().toISOString()
    return true
  }
}
