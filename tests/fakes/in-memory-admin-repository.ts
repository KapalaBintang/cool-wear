import { ConflictError, NotFoundError, ValidationError } from '@/shared/errors'
import type {
  AdminOrderDetail,
  AdminOrderSummary,
  DashboardStats,
  ListOrdersQuery,
  ManualRefundItem,
  OrderStatus,
  PaymentStatus,
  TransitionOrderInput,
} from '@/modules/admin'
import { mapOrderStatusLabel, validateStatusTransition } from '@/modules/admin'
import type { AdminRepository, AuditLogger, OrderPaymentCanceller } from '@/modules/admin/application/ports'
import { zeroFillSalesDaily } from '@/modules/admin/application/get-dashboard-stats'

export class InMemoryAdminRepository
  implements AdminRepository, AuditLogger, OrderPaymentCanceller
{
  public orders: Map<string, AdminOrderDetail> = new Map()
  public refunds: Map<string, ManualRefundItem> = new Map()
  public auditLogs: Array<{
    actorId: string
    action: string
    entity: string
    entityId?: string | null
    detail?: Record<string, unknown>
  }> = []
  public cancelledPayments: Array<{ providerRef: string; reason: string }> = []
  public simulateConflictOnTransition = false

  async verifyAdminRole(userId: string): Promise<boolean> {
    return userId.startsWith('admin-')
  }

  async getDashboardMetrics(): Promise<DashboardStats> {
    const rawPoints: Array<{ day: string; revenue: number; orders: number }> = []
    let netRevenue = 0

    for (const order of this.orders.values()) {
      if (['paid', 'processing', 'shipped', 'completed'].includes(order.status)) {
        const net = order.subtotal - order.discount
        netRevenue += net
        const dateStr = order.createdAt.split('T')[0]
        const existing = rawPoints.find((p) => p.day === dateStr)
        if (existing) {
          existing.revenue += net
          existing.orders += 1
        } else {
          rawPoints.push({ day: dateStr, revenue: net, orders: 1 })
        }
      }
    }

    const salesDaily = zeroFillSalesDaily(rawPoints, new Date())

    const needsProcessingCount = Array.from(this.orders.values()).filter(
      (o) => o.status === 'paid'
    ).length

    const recentOrders = Array.from(this.orders.values())
      .slice(0, 5)
      .map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        buyerName: o.buyer.name,
        buyerPhone: o.buyer.phone,
        total: o.total,
        status: o.status,
        statusLabel: o.statusLabel,
        paymentStatus: (o.payment?.isPaid ? 'Lunas' : 'Menunggu pembayaran') as 'Lunas' | 'Menunggu pembayaran',
        trackingNumber: o.shipping.trackingNumber,
        createdAt: o.createdAt,
        itemCount: o.items.length,
      }))

    return {
      netRevenue,
      totalOrders: this.orders.size,
      needsProcessingCount,
      lowStockCount: 2,
      salesDaily,
      topProducts: [],
      recentOrders,
    }
  }

  async listOrders(
    query: ListOrdersQuery
  ): Promise<{ orders: AdminOrderSummary[]; total: number }> {
    let list = Array.from(this.orders.values())

    if (query.status && query.status !== 'Semua') {
      list = list.filter((o) => o.status === query.status || o.statusLabel === query.status)
    }

    if (query.search && query.search.trim()) {
      const s = query.search.toLowerCase()
      list = list.filter(
        (o) =>
          o.orderNumber.toLowerCase().includes(s) ||
          o.buyer.name.toLowerCase().includes(s) ||
          o.buyer.phone.includes(s)
      )
    }

    const summaries: AdminOrderSummary[] = list.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      buyerName: o.buyer.name,
      buyerPhone: o.buyer.phone,
      total: o.total,
      status: o.status,
      statusLabel: o.statusLabel,
      paymentStatus: o.payment?.isPaid ? 'Lunas' : 'Menunggu pembayaran',
      trackingNumber: o.shipping.trackingNumber,
      createdAt: o.createdAt,
      itemCount: o.items.length,
    }))

    return { orders: summaries, total: summaries.length }
  }

  async getOrderDetail(id: string): Promise<AdminOrderDetail | null> {
    return this.orders.get(id) ?? null
  }

  async transitionOrderStatus(input: TransitionOrderInput): Promise<AdminOrderDetail> {
    if (this.simulateConflictOnTransition) {
      throw new ConflictError(
        'ORDER_STATUS_CONFLICT: expected pending_payment, got paid',
        'Status pesanan telah berubah di server. Silakan muat ulang halaman.'
      )
    }

    const order = this.orders.get(input.orderId)
    if (!order) {
      throw new NotFoundError('Order not found', 'Pesanan tidak ditemukan.')
    }

    if (order.status !== input.expectedStatus) {
      throw new ConflictError(
        'ORDER_STATUS_CONFLICT',
        'Status pesanan telah berubah di server. Silakan muat ulang halaman.'
      )
    }

    const validation = validateStatusTransition(
      input.expectedStatus,
      input.newStatus,
      input.trackingNumber
    )

    if (!validation.allowed) {
      if (validation.errorCode === 'ORDER_PAID_CANNOT_CANCEL') {
        throw new ConflictError('Cannot cancel paid order', validation.message!)
      }
      throw new ValidationError('Invalid transition', validation.message!)
    }

    if (input.newStatus === 'shipped') {
      order.shipping.trackingNumber = input.trackingNumber!.trim()
    }

    order.status = input.newStatus
    order.statusLabel = mapOrderStatusLabel(input.newStatus)

    return order
  }

  async listManualRefunds(): Promise<ManualRefundItem[]> {
    return Array.from(this.refunds.values()).filter(
      (r) => r.needsManualRefund && !r.refundedAt
    )
  }

  async markPaymentRefunded(input: {
    paymentId: string
    note: string
    actorId: string
  }): Promise<void> {
    const item = this.refunds.get(input.paymentId)
    if (!item || !item.needsManualRefund || item.refundedAt) {
      throw new ConflictError(
        'Refund already processed or not eligible',
        'Pengembalian dana telah diproses atau tidak valid.'
      )
    }

    item.refundedAt = new Date().toISOString()
    item.refundNote = input.note
  }

  async cancelPayment(providerRef: string, reason: string): Promise<unknown> {
    this.cancelledPayments.push({ providerRef, reason })
    return { success: true }
  }

  async log(event: {
    actorId: string
    action: string
    entity: string
    entityId?: string | null
    detail?: Record<string, unknown>
  }): Promise<void> {
    this.auditLogs.push(event)
  }
}
