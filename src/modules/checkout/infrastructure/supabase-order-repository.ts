import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database, Json, OrderStatus } from '@/shared/infra/supabase/types'
import type { CreateOrderDbParams, OrderRepository } from '../application/ports'
import type { BuyerOrderDto, OrderRecord } from '../domain/types'

type OrderRow = Database['public']['Tables']['orders']['Row']
type OrderItemRow = Database['public']['Tables']['order_items']['Row']
type PaymentRow = Database['public']['Tables']['payments']['Row']

function toOrderRecord(row: OrderRow): OrderRecord {
  return {
    id: row.id,
    orderNumber: row.order_number,
    status: row.status,
    buyerName: row.buyer_name,
    buyerPhone: row.buyer_phone,
    buyerEmail: row.buyer_email,
    addressLine: row.address_line,
    destinationId: row.destination_id,
    destinationLabel: row.destination_label,
    postalCode: row.postal_code,
    note: row.note,
    courier: row.courier,
    courierService: row.courier_service,
    shippingCost: row.shipping_cost,
    subtotal: row.subtotal,
    discount: row.discount,
    total: row.total,
    expiresAt: row.expires_at,
    paidAt: row.paid_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export class SupabaseOrderRepository implements OrderRepository {
  constructor(private readonly supabase: SupabaseClient<Database>) { }

  async createOrderWithStockReservation(params: CreateOrderDbParams): Promise<string> {
    const { data, error } = await this.supabase.rpc('create_order', {
      p_buyer: params.buyer as unknown as Json,
      p_items: params.items as unknown as Json,
      p_voucher_code: params.voucherCode ?? null,
      p_shipping: params.shipping as unknown as Json,
      p_idempotency_key: params.idempotencyKey ?? null,
    })

    if (error) {
      throw new Error(error.message)
    }

    if (!data) {
      throw new Error('create_order returned no order id')
    }

    return data
  }

  async findById(orderId: string): Promise<OrderRecord | null> {
    const { data, error } = await this.supabase
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .maybeSingle()

    if (error) {
      throw new Error(`Failed to find order by id ${orderId}: ${error.message}`)
    }

    return data ? toOrderRecord(data as OrderRow) : null
  }

  async findByOrderNumber(orderNumber: string): Promise<OrderRecord | null> {
    const trimmed = orderNumber.trim()
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)

    const { data, error } = isUuid
      ? await this.supabase.from('orders').select('*').eq('id', trimmed).maybeSingle()
      : await this.supabase.from('orders').select('*').eq('order_number', trimmed).maybeSingle()

    if (error) {
      throw new Error(`Failed to find order by identifier ${orderNumber}: ${error.message}`)
    }

    return data ? toOrderRecord(data as OrderRow) : null
  }

  async getBuyerOrder(orderNumber: string): Promise<BuyerOrderDto | null> {
    const trimmed = orderNumber.trim()
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)

    const { data: order, error: orderError } = isUuid
      ? await this.supabase.from('orders').select('*').eq('id', trimmed).maybeSingle()
      : await this.supabase.from('orders').select('*').eq('order_number', trimmed).maybeSingle()

    if (orderError) {
      throw new Error(`Failed to get order details for ${orderNumber}: ${orderError.message}`)
    }

    if (!order) {
      return null
    }

    const orderRow = order as OrderRow

    const { data: items, error: itemsError } = await this.supabase
      .from('order_items')
      .select('*')
      .eq('order_id', orderRow.id)

    if (itemsError) {
      throw new Error(`Failed to get items for order ${orderNumber}: ${itemsError.message}`)
    }

    const { data: latestPayment, error: paymentError } = await this.supabase
      .from('payments')
      .select('*')
      .eq('order_id', orderRow.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (paymentError) {
      throw new Error(`Failed to get payment for order ${orderNumber}: ${paymentError.message}`)
    }

    const itemsRows = (items ?? []) as OrderItemRow[]
    const paymentRow = latestPayment as PaymentRow | null

    const paymentNeedsAttention = Boolean(
      paymentRow?.needs_manual_refund ||
      (paymentRow?.status === 'paid' && ['expired', 'cancelled'].includes(orderRow.status)),
    )

    return {
      orderNumber: orderRow.order_number,
      status: orderRow.status,
      buyerName: orderRow.buyer_name,
      buyerEmail: orderRow.buyer_email,
      addressLine: orderRow.address_line,
      destinationLabel: orderRow.destination_label,
      postalCode: orderRow.postal_code,
      note: orderRow.note,
      courier: orderRow.courier,
      courierService: orderRow.courier_service,
      shippingCost: orderRow.shipping_cost,
      subtotal: orderRow.subtotal,
      discount: orderRow.discount,
      total: orderRow.total,
      expiresAt: orderRow.expires_at,
      createdAt: orderRow.created_at,
      serverNow: new Date().toISOString(),
      paymentNeedsAttention,
      trackingNumber: orderRow.tracking_number,
      items: itemsRows.map((it) => ({
        productName: it.product_name,
        size: it.size,
        color: it.color,
        unitPrice: it.unit_price,
        qty: it.qty,
        weightGram: it.weight_gram,
      })),
      payment: paymentRow
        ? {
          method: paymentRow.method,
          amount: paymentRow.amount,
          status: paymentRow.status,
          vaNumber: paymentRow.va_number,
          qrString: paymentRow.qr_string,
          paymentUrl: paymentRow.payment_url,
          expiresAt: paymentRow.expires_at,
          needsManualRefund: paymentRow.needs_manual_refund,
        }
        : null,
    }
  }

  async findStaleOrders(limit: number, beforeDate: Date): Promise<OrderRecord[]> {
    const { data, error } = await this.supabase
      .from('orders')
      .select('*')
      .eq('status', 'pending_payment')
      .lt('expires_at', beforeDate.toISOString())
      .order('expires_at', { ascending: true })
      .limit(limit)

    if (error) {
      throw new Error(`Failed to find stale orders: ${error.message}`)
    }

    return (data ?? []).map((row) => toOrderRecord(row as OrderRow))
  }

  async expireOrder(orderId: string, reason: 'expired' | 'cancelled' = 'expired'): Promise<boolean> {
    const { data, error } = await this.supabase.rpc('expire_order', {
      p_order_id: orderId,
      p_new_status: reason as OrderStatus,
    })

    if (error) {
      throw new Error(`expire_order failed for order ${orderId}: ${error.message}`)
    }

    return Boolean(data)
  }
}
