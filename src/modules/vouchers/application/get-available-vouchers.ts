import type { AvailableVoucherDto, VoucherRecord } from '../domain/types'
import type { CartSubtotalCalculator, VoucherRepository } from './ports'

export interface GetAvailableVouchersDeps {
  voucherRepo: VoucherRepository
  calculateSubtotal: CartSubtotalCalculator
}

export interface GetAvailableVouchersInput {
  items?: Array<{ variantId: string; quantity: number }>
  subtotal?: number
}

export interface GetAvailableVouchersResult {
  subtotal: number
  vouchers: AvailableVoucherDto[]
}

function calculateEstimatedDiscount(voucher: VoucherRecord, subtotal: number): number {
  if (subtotal < voucher.minPurchase) {
    return 0
  }

  if (voucher.type === 'percent') {
    const rawDiscount = Math.floor((subtotal * voucher.value) / 100)
    return voucher.maxDiscount !== null ? Math.min(rawDiscount, voucher.maxDiscount) : rawDiscount
  }

  return Math.min(voucher.value, subtotal)
}

export function createGetAvailableVouchers({
  voucherRepo,
  calculateSubtotal,
}: GetAvailableVouchersDeps) {
  return async function getAvailableVouchers(
    input: GetAvailableVouchersInput,
    now: Date = new Date(),
  ): Promise<GetAvailableVouchersResult> {
    let subtotal = 0

    if (input.items && input.items.length > 0) {
      try {
        subtotal = await calculateSubtotal(input.items)
      } catch {
        subtotal = 0
      }
    } else if (typeof input.subtotal === 'number' && Number.isFinite(input.subtotal) && input.subtotal > 0) {
      subtotal = Math.floor(input.subtotal)
    }

    const activeVouchers = await voucherRepo.findActiveVouchers(now)

    const vouchers: AvailableVoucherDto[] = activeVouchers.map((v) => {
      const isApplicable = subtotal >= v.minPurchase
      const estimatedDiscount = calculateEstimatedDiscount(v, subtotal)
      const shortfall = isApplicable ? 0 : Math.max(0, v.minPurchase - subtotal)

      return {
        code: v.code,
        type: v.type,
        value: v.value,
        minPurchase: v.minPurchase,
        maxDiscount: v.maxDiscount,
        estimatedDiscount,
        isApplicable,
        shortfall,
      }
    })

    // Sort: applicable vouchers first (highest discount descending), then non-applicable (lowest shortfall first)
    vouchers.sort((a, b) => {
      if (a.isApplicable && !b.isApplicable) return -1
      if (!a.isApplicable && b.isApplicable) return 1
      if (a.isApplicable && b.isApplicable) {
        return b.estimatedDiscount - a.estimatedDiscount
      }
      return a.shortfall - b.shortfall
    })

    return {
      subtotal,
      vouchers,
    }
  }
}
