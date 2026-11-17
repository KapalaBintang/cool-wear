import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/shared/infra/supabase/types'
import type { PaymentRepository } from '../application/ports'
import type { PaymentRecord, PaymentStatus } from '../domain/types'

type PaymentRow = Database['public']['Tables']['payments']['Row']

function toRecord(row: PaymentRow): PaymentRecord {
  return {
    id: row.id,
    orderId: row.order_id,
    provider: row.provider,
    method: row.method,
    providerRef: row.provider_ref ?? '',
    amount: row.amount,
    status: row.status as PaymentStatus,
    vaNumber: row.va_number,
    qrString: row.qr_string,
    paymentUrl: row.payment_url,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
    paidAt: row.paid_at,
    lastCheckedAt: row.last_checked_at,
    needsManualRefund: row.needs_manual_refund,
  }
}

export class SupabasePaymentRepository implements PaymentRepository {
  constructor(private readonly supabase: SupabaseClient<Database>) {}

  async findByOrderId(orderId: string): Promise<PaymentRecord[]> {
    const { data, error } = await this.supabase
      .from('payments')
      .select('*')
      .eq('order_id', orderId)
      .order('created_at', { ascending: true })

    if (error) {
      throw new Error(`Failed to fetch payments for order ${orderId}: ${error.message}`)
    }

    return (data ?? []).map((row) => toRecord(row as PaymentRow))
  }

  async findLatestByOrderId(orderId: string): Promise<PaymentRecord | null> {
    const { data, error } = await this.supabase
      .from('payments')
      .select('*')
      .eq('order_id', orderId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (error) {
      throw new Error(`Failed to fetch latest payment for order ${orderId}: ${error.message}`)
    }

    return data ? toRecord(data as PaymentRow) : null
  }

  async findById(id: string): Promise<PaymentRecord | null> {
    const { data, error } = await this.supabase
      .from('payments')
      .select('*')
      .eq('id', id)
      .maybeSingle()

    if (error) {
      throw new Error(`Failed to fetch payment by id ${id}: ${error.message}`)
    }

    return data ? toRecord(data as PaymentRow) : null
  }

  async findByProviderRef(providerRef: string): Promise<PaymentRecord | null> {
    const { data, error } = await this.supabase
      .from('payments')
      .select('*')
      .eq('provider_ref', providerRef)
      .maybeSingle()

    if (error) {
      throw new Error(`Failed to fetch payment by providerRef ${providerRef}: ${error.message}`)
    }

    return data ? toRecord(data as PaymentRow) : null
  }

  async findPending(limit: number): Promise<PaymentRecord[]> {
    const { data, error } = await this.supabase
      .from('payments')
      .select('*')
      .eq('status', 'pending')
      .order('last_checked_at', { ascending: true, nullsFirst: true })
      .limit(limit)

    if (error) {
      throw new Error(`Failed to find pending payments: ${error.message}`)
    }

    return (data ?? []).map((row) => toRecord(row as PaymentRow))
  }

  async create(params: {
    orderId: string
    provider: string
    method: string
    providerRef: string
    amount: number
    status: PaymentStatus
    vaNumber?: string | null
    qrString?: string | null
    paymentUrl?: string | null
    expiresAt?: string | null
    rawResponse?: unknown
  }): Promise<PaymentRecord> {
    const insertPayload: Database['public']['Tables']['payments']['Insert'] = {
      order_id: params.orderId,
      provider: params.provider,
      method: params.method,
      provider_ref: params.providerRef,
      amount: params.amount,
      status: params.status,
      va_number: params.vaNumber ?? null,
      qr_string: params.qrString ?? null,
      payment_url: params.paymentUrl ?? null,
      expires_at: params.expiresAt ?? null,
      raw_response: (params.rawResponse ?? null) as Database['public']['Tables']['payments']['Insert']['raw_response'],
    }

    const { data, error } = await this.supabase
      .from('payments')
      .insert(insertPayload)
      .select('*')
      .single()

    if (error) {
      throw new Error(`Failed to insert payment record: ${error.message}`)
    }

    return toRecord(data as PaymentRow)
  }

  async updateStatus(
    id: string,
    status: PaymentStatus,
    meta?: {
      paidAt?: string | null
      rawResponse?: unknown
      needsManualRefund?: boolean
      lastCheckedAt?: string | null
    },
  ): Promise<void> {
    const updates: Database['public']['Tables']['payments']['Update'] = {
      status,
    }

    if (meta?.paidAt !== undefined) {
      updates.paid_at = meta.paidAt
    }
    if (meta?.rawResponse !== undefined) {
      updates.raw_response = meta.rawResponse as Database['public']['Tables']['payments']['Update']['raw_response']
    }
    if (meta?.needsManualRefund !== undefined) {
      updates.needs_manual_refund = meta.needsManualRefund
    }
    if (meta?.lastCheckedAt !== undefined) {
      updates.last_checked_at = meta.lastCheckedAt
    }

    const { error } = await this.supabase
      .from('payments')
      .update(updates)
      .eq('id', id)

    if (error) {
      throw new Error(`Failed to update payment status for ${id}: ${error.message}`)
    }
  }

  async touchLastChecked(id: string, at: Date = new Date()): Promise<void> {
    const { error } = await this.supabase
      .from('payments')
      .update({ last_checked_at: at.toISOString() })
      .eq('id', id)

    if (error) {
      throw new Error(`Failed to touch last_checked_at on payment ${id}: ${error.message}`)
    }
  }
}
