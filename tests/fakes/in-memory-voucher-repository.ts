import type { VoucherRepository } from '@/modules/vouchers/application/ports'
import type { VoucherPreviewResult, VoucherRecord } from '@/modules/vouchers/domain/types'
import { calculateVoucherDiscount } from '@/modules/vouchers/domain/voucher-rules'

export class InMemoryVoucherRepository implements VoucherRepository {
  vouchers: VoucherRecord[] = []

  async calculateDiscount(code: string, subtotal: number): Promise<VoucherPreviewResult> {
    const cleanCode = code.trim().toUpperCase()
    const voucher = this.vouchers.find((v) => v.code === cleanCode)
    const result = calculateVoucherDiscount(voucher, subtotal)

    if (result.error) {
      throw new Error(result.error)
    }

    return {
      code: voucher!.code,
      discount: result.discount,
      subtotal,
      total: subtotal - result.discount,
      minPurchase: voucher!.minPurchase,
    }
  }

  async findByCode(code: string): Promise<VoucherRecord | null> {
    const cleanCode = code.trim().toUpperCase()
    return this.vouchers.find((v) => v.code === cleanCode) ?? null
  }
}
