export type VoucherDiscountType = 'percent' | 'fixed'

export interface VoucherRecord {
  id: string
  code: string
  type: VoucherDiscountType
  value: number
  minPurchase: number
  maxDiscount: number | null
  quota: number | null
  usedCount: number
  startsAt: string | null
  endsAt: string | null
  isActive: boolean
}

export interface VoucherPreviewResult {
  code: string
  discount: number
  subtotal: number
  total: number
  minPurchase: number
}

export interface AvailableVoucherDto {
  code: string
  type: VoucherDiscountType
  value: number
  minPurchase: number
  maxDiscount: number | null
  estimatedDiscount: number
  isApplicable: boolean
  shortfall: number
}
