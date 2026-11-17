import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database, Json } from '@/shared/infra/supabase/types'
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
} from '../domain/types'
import { mapOrderStatusLabel } from '../domain/types'
import type { AdminRepository, AuditLogger } from '../application/ports'
import { zeroFillSalesDaily } from '../application/get-dashboard-stats'

export class SupabaseAdminRepository implements AdminRepository, AuditLogger {
  constructor(private readonly supabase: SupabaseClient<Database>) {}

  async verifyAdminRole(userId: string): Promise<boolean> {
    const { data: profile } = await this.supabase
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .maybeSingle()

    return profile?.role === 'admin'
  }

  async getDashboardMetrics(): Promise<DashboardStats> {
    // 1. Fetch 30-day sales from v_sales_daily
    const { data: salesData, error: salesError } = await this.supabase
      .from('v_sales_daily')
      .select('day, orders, revenue')
      .order('day', { ascending: false })
      .limit(30)

    if (salesError) {
      throw new Error(`Failed to load sales stats: ${salesError.message}`)
    }

    const rawPoints = (salesData ?? []).map((row) => ({
      day: row.day ?? '',
      orders: Number(row.orders ?? 0),
      revenue: Number(row.revenue ?? 0),
    }))

    const salesDaily = zeroFillSalesDaily(rawPoints, new Date())

    // 2. Net store revenue = sum of subtotal - discount across completed/paid orders
    const netRevenue = rawPoints.reduce((sum, p) => sum + p.revenue, 0)

    // 3. Count orders needing processing (status = 'paid')
    const { count: needsProcessingCount, error: countErr } = await this.supabase
      .from('orders')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'paid')

    if (countErr) {
      throw new Error(`Failed to count pending processing orders: ${countErr.message}`)
    }

    // 4. Count total orders
    const { count: totalOrdersCount } = await this.supabase
      .from('orders')
      .select('*', { count: 'exact', head: true })

    // 5. Count low stock variants (stock <= 3)
    const { count: lowStockCount } = await this.supabase
      .from('product_variants')
      .select('*', { count: 'exact', head: true })
      .lte('stock', 3)

    // 6. Recent 5 orders
    const { orders: recentOrders } = await this.listOrders({ limit: 5 })

    // 7. Top products (by best sellers or order item count)
    const { data: topProds } = await this.supabase
      .from('products')
      .select('id, name, price, category_id, is_best_seller, categories(name), product_images(url)')
      .eq('is_active', true)
      .limit(4)

    const topProducts = (topProds ?? []).map((p) => {
      const cat = p.categories as unknown as { name: string } | null
      const images = p.product_images as unknown as Array<{ url: string }> | null
      return {
        id: p.id,
        name: p.name,
        category: cat?.name ?? 'Kategori',
        price: p.price,
        soldCount: 0,
        image: images?.[0]?.url,
      }
    })

    return {
      netRevenue,
      totalOrders: totalOrdersCount ?? 0,
      needsProcessingCount: needsProcessingCount ?? 0,
      lowStockCount: lowStockCount ?? 0,
      salesDaily,
      topProducts,
      recentOrders,
    }
  }

  async listOrders(query: ListOrdersQuery): Promise<{ orders: AdminOrderSummary[]; total: number }> {
    let q = this.supabase
      .from('orders')
      .select('id, order_number, buyer_name, buyer_phone, total, status, tracking_number, created_at, order_items(id), payments(status)', { count: 'exact' })
      .order('created_at', { ascending: false })

    if (query.status && query.status !== 'Semua') {
      // Handle both Indonesian label and DB enum
      const statusMap: Record<string, OrderStatus> = {
        'Perlu diproses': 'paid',
        'Diproses': 'processing',
        'Dikirim': 'shipped',
        'Selesai': 'completed',
        'Dibatalkan': 'cancelled',
        'Menunggu pembayaran': 'pending_payment',
        'Kedaluwarsa': 'expired',
      }
      const dbStatus = statusMap[query.status] ?? (query.status as OrderStatus)
      q = q.eq('status', dbStatus)
    }

    if (query.search && query.search.trim()) {
      const s = `%${query.search.trim()}%`
      q = q.or(`order_number.ilike.${s},buyer_name.ilike.${s},buyer_phone.ilike.${s}`)
    }

    if (query.limit) {
      const offset = query.offset ?? 0
      q = q.range(offset, offset + query.limit - 1)
    }

    const { data, count, error } = await q

    if (error) {
      throw new Error(`Failed to list orders: ${error.message}`)
    }

    const orders: AdminOrderSummary[] = (data ?? []).map((row) => {
      const payments = row.payments as unknown as Array<{ status: PaymentStatus }> | null
      const latestPayment = payments?.[0]
      const paymentStatus =
        latestPayment?.status === 'paid'
          ? 'Lunas'
          : latestPayment?.status === 'pending'
            ? 'Menunggu pembayaran'
            : 'Gagal'

      const items = row.order_items as unknown as Array<{ id: string }> | null
      const orderStatus = row.status as OrderStatus

      return {
        id: row.id,
        orderNumber: row.order_number,
        buyerName: row.buyer_name,
        buyerPhone: row.buyer_phone,
        total: row.total,
        status: orderStatus,
        statusLabel: mapOrderStatusLabel(orderStatus),
        paymentStatus,
        trackingNumber: row.tracking_number,
        createdAt: row.created_at,
        itemCount: items?.length ?? 0,
      }
    })

    return { orders, total: count ?? orders.length }
  }

  async getOrderDetail(id: string): Promise<AdminOrderDetail | null> {
    const { data: order, error } = await this.supabase
      .from('orders')
      .select('*')
      .eq('id', id)
      .maybeSingle()

    if (error || !order) return null

    // Get order items
    const { data: items } = await this.supabase
      .from('order_items')
      .select('*')
      .eq('order_id', id)

    // Get payments
    const { data: payments } = await this.supabase
      .from('payments')
      .select('*')
      .eq('order_id', id)
      .order('created_at', { ascending: false })
      .limit(1)

    const latestPayment = payments?.[0]
    const orderStatus = order.status as OrderStatus

    return {
      id: order.id,
      orderNumber: order.order_number,
      status: orderStatus,
      statusLabel: mapOrderStatusLabel(orderStatus),
      createdAt: order.created_at,
      paidAt: order.paid_at,
      subtotal: order.subtotal,
      discount: order.discount,
      total: order.total,
      buyer: {
        name: order.buyer_name,
        phone: order.buyer_phone,
        email: order.buyer_email,
        addressLine: order.address_line,
        provinceName: order.province_name,
        cityName: order.city_name,
        districtName: order.district_name,
        subdistrictName: order.subdistrict_name,
        postalCode: order.postal_code,
        note: order.note,
      },
      shipping: {
        courier: order.courier,
        service: order.courier_service,
        etd: order.shipping_etd,
        cost: order.shipping_cost,
        trackingNumber: order.tracking_number,
      },
      payment: latestPayment
        ? {
            id: latestPayment.id,
            method: latestPayment.method,
            provider: latestPayment.provider,
            status: latestPayment.status as PaymentStatus,
            isPaid: latestPayment.status === 'paid',
            amount: latestPayment.amount,
            vaNumber: latestPayment.va_number,
            qrString: latestPayment.qr_string,
            paymentUrl: latestPayment.payment_url,
            providerRef: latestPayment.provider_ref,
            needsManualRefund: latestPayment.needs_manual_refund,
          }
        : null,
      items: (items ?? []).map((item) => ({
        id: item.id,
        variantId: item.variant_id,
        productName: item.product_name,
        size: item.size,
        color: item.color,
        unitPrice: item.unit_price,
        qty: item.qty,
        weightGram: item.weight_gram,
      })),
    }
  }

  async transitionOrderStatus(input: TransitionOrderInput): Promise<AdminOrderDetail> {
    const { data: updated, error } = await this.supabase.rpc('admin_transition_order', {
      p_order_id: input.orderId,
      p_expected_status: input.expectedStatus,
      p_new_status: input.newStatus,
      p_tracking_number: input.trackingNumber ?? null,
    })

    if (error) {
      const msg = error.message || ''
      if (msg.includes('ORDER_STATUS_CONFLICT')) {
        throw new ConflictError(
          'Order status was modified concurrently',
          'Status pesanan telah berubah di server. Silakan muat ulang halaman.'
        )
      }
      if (msg.includes('ORDER_PAID_CANNOT_CANCEL')) {
        throw new ConflictError(
          'Paid order cannot be cancelled directly',
          'Pesanan yang sudah dibayar tidak dapat dibatalkan langsung. Silakan proses pengembalian dana terlebih dahulu.'
        )
      }
      if (msg.includes('TRACKING_NUMBER_REQUIRED')) {
        throw new ValidationError(
          'Tracking number is required',
          'Nomor resi pengiriman wajib diisi.'
        )
      }
      if (msg.includes('ORDER_NOT_FOUND')) {
        throw new NotFoundError(
          'Order not found',
          'Pesanan tidak ditemukan.'
        )
      }
      throw new Error(`Database error transitioning order status: ${error.message}`)
    }

    const detail = await this.getOrderDetail(input.orderId)
    if (!detail) {
      throw new NotFoundError('Order not found after transition', 'Pesanan tidak ditemukan.')
    }
    return detail
  }

  async listManualRefunds(): Promise<ManualRefundItem[]> {
    const { data, error } = await this.supabase
      .from('payments')
      .select('id, order_id, method, amount, status, provider_ref, needs_manual_refund, refunded_at, refund_note, created_at, orders(id, order_number, buyer_name, buyer_phone, status)')
      .eq('needs_manual_refund', true)
      .is('refunded_at', null)
      .order('created_at', { ascending: false })

    if (error) {
      throw new Error(`Failed to list manual refunds: ${error.message}`)
    }

    return (data ?? []).map((row) => {
      const order = row.orders as unknown as {
        id: string
        order_number: string
        buyer_name: string
        buyer_phone: string
        status: OrderStatus
      } | null

      return {
        id: row.id,
        orderId: row.order_id,
        orderNumber: order?.order_number ?? 'UNKNOWN',
        buyerName: order?.buyer_name ?? 'Pelanggan',
        buyerPhone: order?.buyer_phone ?? '-',
        amount: row.amount,
        method: row.method,
        providerRef: row.provider_ref,
        orderStatus: order?.status ?? 'cancelled',
        paymentStatus: row.status as PaymentStatus,
        createdAt: row.created_at,
        needsManualRefund: row.needs_manual_refund,
        refundedAt: row.refunded_at,
        refundNote: row.refund_note,
      }
    })
  }

  async markPaymentRefunded(input: {
    paymentId: string
    note: string
    actorId: string
  }): Promise<void> {
    const { data, error } = await this.supabase
      .from('payments')
      .update({
        refunded_at: new Date().toISOString(),
        refund_note: input.note,
        refunded_by: input.actorId,
      })
      .eq('id', input.paymentId)
      .eq('needs_manual_refund', true)
      .is('refunded_at', null)
      .select('id')

    if (error) {
      throw new Error(`Failed to update refund record: ${error.message}`)
    }

    if (!data || data.length === 0) {
      throw new ConflictError(
        'Payment refund already processed or not eligible',
        'Pengembalian dana telah diproses sebelumnya atau data tidak valid.'
      )
    }
  }

  async log(event: {
    actorId: string
    action: string
    entity: string
    entityId?: string | null
    detail?: Record<string, unknown>
  }): Promise<void> {
    try {
      await this.supabase.from('audit_logs').insert({
        actor_id: event.actorId,
        action: event.action,
        entity: event.entity,
        entity_id: event.entityId ?? null,
        detail: (event.detail ?? {}) as unknown as Json,
      })
    } catch (err) {
      // Audit log failures must not block the main transaction, but log at error level
      console.error(
        JSON.stringify({
          timestamp: new Date().toISOString(),
          level: 'error',
          message: 'Failed to write audit log',
          event,
          error: String(err),
        })
      )
    }
  }
}
