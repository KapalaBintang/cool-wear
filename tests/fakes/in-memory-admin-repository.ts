import { ConflictError, NotFoundError, ValidationError } from '@/shared/errors'
import type {
  AdminOrderDetail,
  AdminOrderSummary,
  AdminProductInput,
  AdminProductItem,
  AdminVariantStockRow,
  AdminVoucherInput,
  AdminVoucherItem,
  CustomerSummary,
  DashboardStats,
  ListOrdersQuery,
  ManualRefundItem,
  OrderStatus,
  PaymentStatus,
  SignedUploadUrlResult,
  TransitionOrderInput,
  VariantStockUpdateItem,
} from '@/modules/admin'
import { mapOrderStatusLabel, validateStatusTransition } from '@/modules/admin'
import type { AdminRepository, AuditLogger, OrderPaymentCanceller } from '@/modules/admin/application/ports'
import { zeroFillSalesDaily } from '@/modules/admin/application/get-dashboard-stats'

export class InMemoryAdminRepository
  implements AdminRepository, AuditLogger, OrderPaymentCanceller
{
  public orders: Map<string, AdminOrderDetail> = new Map()
  public refunds: Map<string, ManualRefundItem> = new Map()
  public products: Map<string, AdminProductItem> = new Map()
  public vouchers: Map<string, AdminVoucherItem> = new Map()
  public orderedVariantIds: Set<string> = new Set()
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

  async listCustomers(query?: { search?: string }): Promise<CustomerSummary[]> {
    const customerMap = new Map<string, CustomerSummary>()

    for (const order of this.orders.values()) {
      const phone = order.buyer.phone
      const isPaid = ['paid', 'processing', 'shipped', 'completed'].includes(order.status)
      const existing = customerMap.get(phone)

      if (existing) {
        existing.totalOrders += 1
        if (isPaid) {
          existing.paidOrders += 1
          existing.totalSpend += order.total
        }
        if (order.createdAt > existing.lastOrderAt) {
          existing.lastOrderAt = order.createdAt
          existing.lastAddress = order.buyer.addressLine
        }
      } else {
        customerMap.set(phone, {
          buyerPhone: phone,
          buyerName: order.buyer.name,
          buyerEmail: order.buyer.email,
          lastAddress: order.buyer.addressLine,
          cityName: order.buyer.cityName ?? null,
          provinceName: order.buyer.provinceName ?? null,
          totalOrders: 1,
          paidOrders: isPaid ? 1 : 0,
          totalSpend: isPaid ? order.total : 0,
          firstOrderAt: order.createdAt,
          lastOrderAt: order.createdAt,
        })
      }
    }

    let result = Array.from(customerMap.values())
    if (query?.search && query.search.trim()) {
      const s = query.search.toLowerCase()
      result = result.filter(
        (c) =>
          c.buyerName.toLowerCase().includes(s) ||
          c.buyerPhone.includes(s) ||
          (c.buyerEmail && c.buyerEmail.toLowerCase().includes(s))
      )
    }

    return result.sort((a, b) => b.totalSpend - a.totalSpend)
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

  // -------------------------------------------------------------------------
  // Products & Stock in-memory implementation
  // -------------------------------------------------------------------------

  async countActiveProducts(): Promise<number> {
    return Array.from(this.products.values()).filter((p) => p.isActive).length
  }

  async listProducts(query?: { search?: string; category?: string }): Promise<AdminProductItem[]> {
    let list = Array.from(this.products.values())
    if (query?.search?.trim()) {
      const s = query.search.trim().toLowerCase()
      list = list.filter((p) => p.name.toLowerCase().includes(s))
    }
    if (query?.category?.trim() && query.category !== 'Semua kategori') {
      const c = query.category.trim().toLowerCase()
      list = list.filter((p) => p.categoryName?.toLowerCase() === c)
    }
    return list
  }

  async getProduct(id: string): Promise<AdminProductItem | null> {
    return this.products.get(id) ?? null
  }

  async createProduct(input: AdminProductInput): Promise<{ id: string }> {
    const id = input.id || `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    const slug = input.slug || input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')

    const variants = (input.variants || []).map((v, i) => ({
      id: v.id || `var-${id}-${i}`,
      size: v.size,
      color: v.color,
      stock: v.stock,
      sku: v.sku ?? null,
    }))

    const product: AdminProductItem = {
      id,
      name: input.name,
      slug,
      categoryId: input.categoryId ?? 1,
      categoryName: input.category || 'Jersey',
      description: input.description,
      material: input.material,
      price: input.price,
      comparePrice: input.comparePrice ?? null,
      weightGram: input.weightGram ?? 250,
      isActive: input.isActive ?? true,
      isNew: input.isNew ?? false,
      isBestSeller: input.isBestSeller ?? false,
      images: input.images || [],
      variants,
      totalStock: variants.reduce((sum, v) => sum + v.stock, 0),
      createdAt: new Date().toISOString(),
    }

    this.products.set(id, product)
    return { id }
  }

  async updateProduct(input: AdminProductInput & { id: string }): Promise<{ id: string }> {
    const existing = this.products.get(input.id)
    if (!existing) {
      throw new NotFoundError('Produk tidak ditemukan.')
    }

    const variants = (input.variants || []).map((v, i) => ({
      id: v.id || `var-${input.id}-${i}`,
      size: v.size,
      color: v.color,
      stock: v.stock,
      sku: v.sku ?? null,
    }))

    const updated: AdminProductItem = {
      ...existing,
      name: input.name,
      slug: input.slug || existing.slug,
      categoryId: input.categoryId ?? existing.categoryId,
      categoryName: input.category || existing.categoryName,
      description: input.description,
      material: input.material,
      price: input.price,
      comparePrice: input.comparePrice ?? null,
      weightGram: input.weightGram ?? existing.weightGram,
      isActive: input.isActive ?? existing.isActive,
      isNew: input.isNew ?? existing.isNew,
      isBestSeller: input.isBestSeller ?? existing.isBestSeller,
      images: input.images ?? existing.images,
      variants,
      totalStock: variants.reduce((sum, v) => sum + v.stock, 0),
    }

    this.products.set(input.id, updated)
    return { id: input.id }
  }

  async toggleProductActive(id: string, isActive: boolean): Promise<{ id: string; isActive: boolean }> {
    const existing = this.products.get(id)
    if (!existing) {
      throw new NotFoundError('Produk tidak ditemukan.')
    }
    existing.isActive = isActive
    return { id, isActive }
  }

  async deleteProduct(id: string): Promise<{ id: string; action: 'archived' | 'deleted' }> {
    const existing = this.products.get(id)
    if (!existing) {
      throw new NotFoundError('Produk tidak ditemukan.')
    }

    const hasOrder = existing.variants.some((v) => this.orderedVariantIds.has(v.id))
    if (hasOrder) {
      existing.isActive = false
      return { id, action: 'archived' }
    } else {
      this.products.delete(id)
      return { id, action: 'deleted' }
    }
  }

  async updateVariantStock(updates: VariantStockUpdateItem[]): Promise<void> {
    for (const update of updates) {
      let foundVariant: { id: string; stock: number } | null = null
      let parentProduct: AdminProductItem | null = null

      for (const prod of this.products.values()) {
        const v = prod.variants.find((item) => item.id === update.variantId)
        if (v) {
          foundVariant = v
          parentProduct = prod
          break
        }
      }

      if (!foundVariant || !parentProduct) {
        throw new NotFoundError(`Varian ${update.variantId} tidak ditemukan.`)
      }

      if (foundVariant.stock !== update.expectedStock) {
        throw new ConflictError(
          'Stok telah diperbarui oleh sesi lain. Silakan muat ulang halaman.'
        )
      }

      foundVariant.stock = update.newStock
      parentProduct.totalStock = parentProduct.variants.reduce((sum, v) => sum + v.stock, 0)
    }
  }

  async listStockRows(query?: { search?: string }): Promise<AdminVariantStockRow[]> {
    const rows: AdminVariantStockRow[] = []
    for (const prod of this.products.values()) {
      for (const v of prod.variants) {
        rows.push({
          variantId: v.id,
          productId: prod.id,
          productName: prod.name,
          productImage: prod.images[0] || '/placeholder.png',
          size: v.size,
          color: v.color,
          sku: v.sku,
          stock: v.stock,
        })
      }
    }

    if (query?.search?.trim()) {
      const s = query.search.trim().toLowerCase()
      return rows.filter(
        (r) =>
          r.productName.toLowerCase().includes(s) ||
          r.size.toLowerCase().includes(s) ||
          r.color.toLowerCase().includes(s)
      )
    }

    return rows
  }

  // -------------------------------------------------------------------------
  // Vouchers in-memory implementation
  // -------------------------------------------------------------------------

  async listVouchers(): Promise<AdminVoucherItem[]> {
    return Array.from(this.vouchers.values())
  }

  async getVoucher(id: string): Promise<AdminVoucherItem | null> {
    return this.vouchers.get(id) ?? null
  }

  async createVoucher(input: AdminVoucherInput): Promise<{ id: string }> {
    const code = input.code.trim().toUpperCase()
    for (const v of this.vouchers.values()) {
      if (v.code === code) {
        throw new ConflictError('Kode voucher sudah digunakan. Gunakan kode lain.')
      }
    }

    const id = `vouch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    const voucher: AdminVoucherItem = {
      id,
      code,
      type: input.type,
      typeLabel: input.type === 'percent' ? 'Persen' : 'Nominal',
      value: input.value,
      minPurchase: input.minPurchase,
      maxDiscount: input.maxDiscount ?? null,
      quota: input.quota ?? null,
      usedCount: 0,
      startsAt: input.startsAt ?? null,
      endsAt: input.endsAt ?? null,
      isActive: input.isActive ?? true,
    }

    this.vouchers.set(id, voucher)
    return { id }
  }

  async updateVoucher(id: string, input: Partial<AdminVoucherInput>): Promise<{ id: string }> {
    const existing = this.vouchers.get(id)
    if (!existing) {
      throw new NotFoundError('Voucher tidak ditemukan.')
    }

    if (input.code) {
      const code = input.code.trim().toUpperCase()
      for (const [vId, v] of this.vouchers.entries()) {
        if (vId !== id && v.code === code) {
          throw new ConflictError('Kode voucher sudah digunakan. Gunakan kode lain.')
        }
      }
      existing.code = code
    }

    if (input.type) {
      existing.type = input.type
      existing.typeLabel = input.type === 'percent' ? 'Persen' : 'Nominal'
    }
    if (input.value !== undefined) existing.value = input.value
    if (input.minPurchase !== undefined) existing.minPurchase = input.minPurchase
    if (input.maxDiscount !== undefined) existing.maxDiscount = input.maxDiscount ?? null
    if (input.quota !== undefined) existing.quota = input.quota ?? null
    if (input.startsAt !== undefined) existing.startsAt = input.startsAt ?? null
    if (input.endsAt !== undefined) existing.endsAt = input.endsAt ?? null
    if (input.isActive !== undefined) existing.isActive = input.isActive

    return { id }
  }

  async toggleVoucherActive(id: string, isActive: boolean): Promise<{ id: string; isActive: boolean }> {
    const existing = this.vouchers.get(id)
    if (!existing) {
      throw new NotFoundError('Voucher tidak ditemukan.')
    }
    existing.isActive = isActive
    return { id, isActive }
  }

  async deleteVoucher(id: string): Promise<{ id: string; action: 'deactivated' | 'deleted' }> {
    const existing = this.vouchers.get(id)
    if (!existing) {
      throw new NotFoundError('Voucher tidak ditemukan.')
    }

    if (existing.usedCount > 0) {
      existing.isActive = false
      return { id, action: 'deactivated' }
    } else {
      this.vouchers.delete(id)
      return { id, action: 'deleted' }
    }
  }

  async createProductImageUploadUrl(filename: string, _contentType: string): Promise<SignedUploadUrlResult> {
    const path = `products/${Date.now()}-${filename}`
    return {
      signedUrl: `https://storage.example.com/upload/${path}`,
      token: 'mock-upload-token',
      path,
      publicUrl: `https://storage.example.com/product-images/${path}`,
    }
  }
}
