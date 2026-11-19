import type {
  CreateOrderDbParams,
  OrderRepository,
} from '@/modules/checkout/application/ports'
import type { BuyerOrderDto, OrderRecord } from '@/modules/checkout/domain/types'

export class InMemoryOrderRepository implements OrderRepository {
  orders: OrderRecord[] = []
  orderItems: Map<
    string,
    Array<{
      productName: string
      size: string
      color: string
      unitPrice: number
      qty: number
      weightGram: number
    }>
  > = new Map()

  idempotencyMap: Map<string, string> = new Map()
  cancelledOrders: string[] = []
  failExpireOrder = false
  customCreateOrderError: string | null = null

  async createOrderWithStockReservation(params: CreateOrderDbParams): Promise<string> {
    if (this.customCreateOrderError) {
      throw new Error(this.customCreateOrderError)
    }

    if (params.idempotencyKey && this.idempotencyMap.has(params.idempotencyKey)) {
      return this.idempotencyMap.get(params.idempotencyKey)!
    }

    const orderId = `ord-${this.orders.length + 1}`
    const orderNumber = `JPS-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${String(this.orders.length + 1).padStart(4, '0')}`

    const subtotal = params.items.reduce((sum, item) => sum + 100000 * item.qty, 0)
    const discount = params.voucherCode ? 10000 : 0
    const total = subtotal - discount + params.shipping.cost

    const orderRecord: OrderRecord = {
      id: orderId,
      orderNumber,
      status: 'pending_payment',
      buyerName: params.buyer.name,
      buyerPhone: params.buyer.phone,
      buyerEmail: params.buyer.email,
      addressLine: params.buyer.address_line,
      destinationId: params.buyer.destination_id,
      destinationLabel: params.buyer.destination_label ?? null,
      postalCode: params.buyer.postal_code ?? null,
      note: params.buyer.note ?? null,
      courier: params.shipping.courier,
      courierService: params.shipping.service,
      shippingCost: params.shipping.cost,
      subtotal,
      discount,
      total,
      expiresAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
      paidAt: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }

    this.orders.push(orderRecord)
    if (params.idempotencyKey) {
      this.idempotencyMap.set(params.idempotencyKey, orderId)
    }

    this.orderItems.set(
      orderId,
      params.items.map((it) => ({
        productName: 'Jersey JPSCO Kids',
        size: 'M',
        color: 'Merah',
        unitPrice: 100000,
        qty: it.qty,
        weightGram: 200,
      })),
    )

    return orderId
  }

  async findById(orderId: string): Promise<OrderRecord | null> {
    return this.orders.find((o) => o.id === orderId) ?? null
  }

  async findByOrderNumber(orderNumber: string): Promise<OrderRecord | null> {
    const trimmed = orderNumber.trim()
    return this.orders.find((o) => o.orderNumber === trimmed || o.id === trimmed) ?? null
  }

  async getBuyerOrder(orderNumber: string): Promise<BuyerOrderDto | null> {
    const order = await this.findByOrderNumber(orderNumber)
    if (!order) return null

    const items = this.orderItems.get(order.id) ?? []

    return {
      orderNumber: order.orderNumber,
      status: order.status,
      buyerName: order.buyerName,
      buyerEmail: order.buyerEmail,
      addressLine: order.addressLine,
      destinationLabel: order.destinationLabel,
      postalCode: order.postalCode,
      note: order.note,
      courier: order.courier,
      courierService: order.courierService,
      shippingCost: order.shippingCost,
      subtotal: order.subtotal,
      discount: order.discount,
      total: order.total,
      expiresAt: order.expiresAt,
      createdAt: order.createdAt,
      serverNow: new Date().toISOString(),
      items,
      payment: null,
    }
  }

  async findStaleOrders(limit: number, beforeDate: Date): Promise<OrderRecord[]> {
    return this.orders
      .filter((o) => o.status === 'pending_payment' && new Date(o.expiresAt) < beforeDate)
      .slice(0, limit)
  }

  async expireOrder(orderId: string, reason: 'expired' | 'cancelled' = 'expired'): Promise<boolean> {
    if (this.failExpireOrder) {
      throw new Error('Database transaction deadlocked while expiring order')
    }

    const order = await this.findById(orderId)
    if (order && order.status === 'pending_payment') {
      order.status = reason
      this.cancelledOrders.push(orderId)
      return true
    }
    return false
  }
}
