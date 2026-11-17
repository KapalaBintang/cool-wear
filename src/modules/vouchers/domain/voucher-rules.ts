import type { VoucherRecord } from './types'

export type VoucherDiscountError = 'VOUCHER_INVALID' | 'VOUCHER_MIN_PURCHASE'

export interface CalculateVoucherResult {
  discount: number
  error?: VoucherDiscountError
}

/**
 * Pure domain discount calculation rule.
 * Must produce 100% parity with the Postgres function calculate_voucher_discount.
 */
export function calculateVoucherDiscount(
  voucher: VoucherRecord | null | undefined,
  subtotal: number,
  now: Date = new Date(),
): CalculateVoucherResult {
  if (!voucher || !voucher.isActive) {
    return { discount: 0, error: 'VOUCHER_INVALID' }
  }

  const currentTime = now.getTime()

  if (voucher.startsAt && new Date(voucher.startsAt).getTime() > currentTime) {
    return { discount: 0, error: 'VOUCHER_INVALID' }
  }

  if (voucher.endsAt && new Date(voucher.endsAt).getTime() < currentTime) {
    return { discount: 0, error: 'VOUCHER_INVALID' }
  }

  if (voucher.quota !== null && voucher.usedCount >= voucher.quota) {
    return { discount: 0, error: 'VOUCHER_INVALID' }
  }

  if (subtotal < voucher.minPurchase) {
    return { discount: 0, error: 'VOUCHER_MIN_PURCHASE' }
  }

  let discount = 0
  if (voucher.type === 'percent') {
    discount = Math.floor((subtotal * voucher.value) / 100)
    if (voucher.maxDiscount !== null) {
      discount = Math.min(discount, voucher.maxDiscount)
    }
  } else {
    discount = Math.min(voucher.value, subtotal)
  }

  return { discount }
}
