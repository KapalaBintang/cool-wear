import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/shared/infra/supabase/types'
import type { VoucherRepository } from '../application/ports'
import type { VoucherPreviewResult, VoucherRecord } from '../domain/types'

type VoucherRow = Database['public']['Tables']['vouchers']['Row']

function toRecord(row: VoucherRow): VoucherRecord {
  return {
    id: row.id,
    code: row.code,
    type: row.type as 'percent' | 'fixed',
    value: row.value,
    minPurchase: row.min_purchase,
    maxDiscount: row.max_discount,
    quota: row.quota,
    usedCount: row.used_count,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    isActive: row.is_active,
  }
}

export class SupabaseVoucherRepository implements VoucherRepository {
  constructor(private readonly supabase: SupabaseClient<Database>) {}

  async calculateDiscount(code: string, subtotal: number): Promise<VoucherPreviewResult> {
    const { data, error } = await this.supabase.rpc('calculate_voucher_discount', {
      p_voucher_code: code,
      p_subtotal: subtotal,
      p_for_update: false,
    })

    if (error) {
      throw new Error(error.message)
    }

    if (!data || data.length === 0) {
      throw new Error('VOUCHER_INVALID')
    }

    const row = data[0]
    return {
      code: row.code,
      discount: row.discount,
      subtotal: row.subtotal,
      total: row.total,
      minPurchase: row.min_purchase,
    }
  }

  async findByCode(code: string): Promise<VoucherRecord | null> {
    const cleanCode = code.trim().toUpperCase()
    const { data, error } = await this.supabase
      .from('vouchers')
      .select('*')
      .eq('code', cleanCode)
      .maybeSingle()

    if (error) {
      throw new Error(`Failed to find voucher by code ${code}: ${error.message}`)
    }

    return data ? toRecord(data as VoucherRow) : null
  }

  async findActiveVouchers(now: Date = new Date()): Promise<VoucherRecord[]> {
    const currentDate = now.toISOString()
    const { data, error } = await this.supabase
      .from('vouchers')
      .select('*')
      .eq('is_active', true)
      .or(`starts_at.is.null,starts_at.lte.${currentDate}`)
      .or(`ends_at.is.null,ends_at.gte.${currentDate}`)
      .order('min_purchase', { ascending: true })

    if (error) {
      throw new Error(`Failed to list active vouchers: ${error.message}`)
    }

    const rows = (data || []) as VoucherRow[]
    return rows
      .filter((row) => row.quota === null || row.used_count < row.quota)
      .map(toRecord)
  }
}
