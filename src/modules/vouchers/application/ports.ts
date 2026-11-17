import type { VoucherPreviewResult, VoucherRecord } from '../domain/types'

export interface VoucherRepository {
  calculateDiscount(code: string, subtotal: number): Promise<VoucherPreviewResult>
  findByCode(code: string): Promise<VoucherRecord | null>
}

export type CartSubtotalCalculator = (
  items: Array<{ variantId: string; quantity: number }>,
) => Promise<number>
