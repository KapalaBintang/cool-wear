import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/shared/infra/supabase/types'
import type { OrderSettlement, OrderState } from '@/modules/payments'

type OrderRow = Database['public']['Tables']['orders']['Row']

export class SupabaseOrderSettlement implements OrderSettlement {
  constructor(private readonly supabase: SupabaseClient<Database>) {}

  async getOrderState(orderId: string): Promise<OrderState | null> {
    const { data, error } = await this.supabase
      .from('orders')
      .select('id, order_number, status, total, expires_at')
      .eq('id', orderId)
      .maybeSingle()

    if (error) {
      throw new Error(`Failed to get order state for ${orderId}: ${error.message}`)
    }

    if (!data) return null

    const row = data as Pick<OrderRow, 'id' | 'order_number' | 'status' | 'total' | 'expires_at'>

    return {
      id: row.id,
      orderNumber: row.order_number,
      status: row.status,
      total: row.total,
      expiresAt: row.expires_at,
    }
  }

  async markPaid(orderId: string, amount: number, paymentId: string): Promise<boolean> {
    const { data, error } = await this.supabase.rpc('mark_order_paid', {
      p_order_id: orderId,
      p_amount: amount,
      p_payment_id: paymentId,
    })

    if (error) {
      throw new Error(`mark_order_paid failed for order ${orderId}: ${error.message}`)
    }

    return Boolean(data)
  }
}
