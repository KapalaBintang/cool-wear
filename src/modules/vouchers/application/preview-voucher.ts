import { ValidationError } from '@/shared/errors'
import { formatRupiah } from '@/shared/lib/money'
import type { CartSubtotalCalculator, VoucherRepository } from './ports'
import type { VoucherPreviewResult } from '../domain/types'

export interface PreviewVoucherDeps {
  voucherRepo: VoucherRepository
  calculateSubtotal: CartSubtotalCalculator
}

export interface PreviewVoucherInput {
  code: string
  items: Array<{ variantId: string; quantity: number }>
}

export const GENERIC_VOUCHER_ERROR = 'Kode voucher tidak valid atau sudah tidak berlaku.'

export function createPreviewVoucher({
  voucherRepo,
  calculateSubtotal,
}: PreviewVoucherDeps) {
  return async function previewVoucher(
    input: PreviewVoucherInput,
  ): Promise<VoucherPreviewResult> {
    const cleanCode = (input.code || '').trim().toUpperCase()
    if (!cleanCode) {
      throw new ValidationError(
        'Masukkan kode voucher terlebih dahulu.',
        'Masukkan kode voucher terlebih dahulu.',
      )
    }

    if (!input.items || input.items.length === 0) {
      throw new ValidationError('Keranjang belanja masih kosong.', 'Keranjang belanja masih kosong.')
    }

    // Authoritative subtotal calculated from server database
    const subtotal = await calculateSubtotal(input.items)
    if (subtotal <= 0) {
      throw new ValidationError('Keranjang belanja masih kosong.', 'Keranjang belanja masih kosong.')
    }

    try {
      return await voucherRepo.calculateDiscount(cleanCode, subtotal)
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err)

      if (errMsg.includes('VOUCHER_MIN_PURCHASE')) {
        // Extract minimum purchase amount if present, or provide descriptive message
        const voucher = await voucherRepo.findByCode(cleanCode)
        const minStr = voucher ? ` ${formatRupiah(voucher.minPurchase)}` : ''
        const userMsg = `Belanja minimum${minStr} belum terpenuhi untuk voucher ini.`
        throw new ValidationError(userMsg, userMsg)
      }

      // Requirement 8: Same generic error for unknown, inactive, expired, or quota-exhausted code
      throw new ValidationError(
        GENERIC_VOUCHER_ERROR,
        GENERIC_VOUCHER_ERROR,
      )
    }
  }
}
