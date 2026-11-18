import type { VoucherRepository } from '@/modules/vouchers/application/ports'
import type { VoucherPreviewResult, VoucherRecord } from '@/modules/vouchers/domain/types'

export interface CannedDiscountResponse {
  discount: number
  minPurchase: number
}

export class InMemoryVoucherRepository implements VoucherRepository {
  vouchers: VoucherRecord[] = []
  cannedDiscounts = new Map<string, CannedDiscountResponse>()
  cannedErrors = new Map<string, string>()
  calculateDiscountCalls: Array<{ code: string; subtotal: number }> = []

  setCannedDiscount(code: string, response: CannedDiscountResponse): void {
    this.cannedDiscounts.set(code.trim().toUpperCase(), response)
  }

  setCannedError(code: string, error: string): void {
    this.cannedErrors.set(code.trim().toUpperCase(), error)
  }

  async calculateDiscount(code: string, subtotal: number): Promise<VoucherPreviewResult> {
    const cleanCode = code.trim().toUpperCase()
    this.calculateDiscountCalls.push({ code: cleanCode, subtotal })

    if (this.cannedErrors.has(cleanCode)) {
      throw new Error(this.cannedErrors.get(cleanCode)!)
    }

    const canned = this.cannedDiscounts.get(cleanCode)
    if (!canned) {
      throw new Error('VOUCHER_INVALID')
    }

    return {
      code: cleanCode,
      discount: canned.discount,
      subtotal,
      total: Math.max(0, subtotal - canned.discount),
      minPurchase: canned.minPurchase,
    }
  }

  async findByCode(code: string): Promise<VoucherRecord | null> {
    const cleanCode = code.trim().toUpperCase()
    return this.vouchers.find((v) => v.code === cleanCode) ?? null
  }

  async findActiveVouchers(now: Date = new Date()): Promise<VoucherRecord[]> {
    const nowTime = now.getTime()
    return this.vouchers.filter((v) => {
      if (!v.isActive) return false
      if (v.startsAt && new Date(v.startsAt).getTime() > nowTime) return false
      if (v.endsAt && new Date(v.endsAt).getTime() < nowTime) return false
      if (v.quota !== null && v.usedCount >= v.quota) return false
      return true
    })
  }
}
