import { describe, expect, it } from 'vitest'
import { calculateVoucherDiscount } from '@/modules/vouchers/domain/voucher-rules'
import { createPreviewVoucher, GENERIC_VOUCHER_ERROR } from '@/modules/vouchers/application/preview-voucher'
import { InMemoryVoucherRepository } from '../fakes/in-memory-voucher-repository'
import type { VoucherRecord } from '@/modules/vouchers/domain/types'

describe('Stage 6a: Voucher Domain Rules & Parity', () => {
  const baseVoucher: VoucherRecord = {
    id: 'vouch-1',
    code: 'DISKON10',
    type: 'percent',
    value: 10,
    minPurchase: 50000,
    maxDiscount: null,
    quota: 100,
    usedCount: 10,
    startsAt: null,
    endsAt: null,
    isActive: true,
  }

  describe('calculateVoucherDiscount (Rule Parity)', () => {
    it('calculates uncapped percent discount correctly', () => {
      const result = calculateVoucherDiscount(baseVoucher, 100000)
      expect(result.error).toBeUndefined()
      expect(result.discount).toBe(10000) // 10% of 100k
    })

    it('enforces max_discount cap on percent vouchers', () => {
      const cappedVoucher: VoucherRecord = {
        ...baseVoucher,
        code: 'PERCENTCAP',
        type: 'percent',
        value: 20,
        maxDiscount: 30000,
      }

      // 20% of 200,000 = 40,000 -> capped at 30,000
      const result = calculateVoucherDiscount(cappedVoucher, 200000)
      expect(result.discount).toBe(30000)

      // 20% of 100,000 = 20,000 -> below cap of 30,000
      const resultBelowCap = calculateVoucherDiscount(cappedVoucher, 100000)
      expect(resultBelowCap.discount).toBe(20000)
    })

    it('calculates fixed discount correctly', () => {
      const fixedVoucher: VoucherRecord = {
        ...baseVoucher,
        code: 'HEMAT25K',
        type: 'fixed',
        value: 25000,
        minPurchase: 50000,
      }

      const result = calculateVoucherDiscount(fixedVoucher, 100000)
      expect(result.discount).toBe(25000)
    })

    it('caps fixed discount at subtotal (never negative total)', () => {
      const fixedVoucher: VoucherRecord = {
        ...baseVoucher,
        code: 'BIGDISCOUNT',
        type: 'fixed',
        value: 100000,
        minPurchase: 0,
      }

      // Subtotal 40,000 with 100,000 discount -> capped at 40,000
      const result = calculateVoucherDiscount(fixedVoucher, 40000)
      expect(result.discount).toBe(40000)
    })

    it('returns VOUCHER_MIN_PURCHASE when subtotal is below minimum purchase', () => {
      const result = calculateVoucherDiscount(baseVoucher, 49999) // min is 50,000
      expect(result.error).toBe('VOUCHER_MIN_PURCHASE')
      expect(result.discount).toBe(0)
    })

    it('returns VOUCHER_INVALID for inactive vouchers', () => {
      const inactive: VoucherRecord = { ...baseVoucher, isActive: false }
      const result = calculateVoucherDiscount(inactive, 100000)
      expect(result.error).toBe('VOUCHER_INVALID')
      expect(result.discount).toBe(0)
    })

    it('returns VOUCHER_INVALID when outside start or end date windows', () => {
      const now = new Date('2026-05-18T12:00:00.000Z')

      const futureVoucher: VoucherRecord = {
        ...baseVoucher,
        startsAt: '2026-05-19T00:00:00.000Z',
      }
      expect(calculateVoucherDiscount(futureVoucher, 100000, now).error).toBe('VOUCHER_INVALID')

      const expiredVoucher: VoucherRecord = {
        ...baseVoucher,
        endsAt: '2026-05-17T23:59:59.000Z',
      }
      expect(calculateVoucherDiscount(expiredVoucher, 100000, now).error).toBe('VOUCHER_INVALID')
    })

    it('returns VOUCHER_INVALID when quota is exhausted', () => {
      const exhausted: VoucherRecord = {
        ...baseVoucher,
        quota: 50,
        usedCount: 50,
      }
      expect(calculateVoucherDiscount(exhausted, 100000).error).toBe('VOUCHER_INVALID')

      const available: VoucherRecord = {
        ...baseVoucher,
        quota: 50,
        usedCount: 49,
      }
      expect(calculateVoucherDiscount(available, 100000).error).toBeUndefined()
    })
  })

  describe('previewVoucher Use Case', () => {
    function setupUseCase() {
      const voucherRepo = new InMemoryVoucherRepository()
      voucherRepo.vouchers.push(
        {
          id: 'v1',
          code: 'HEMAT15',
          type: 'percent',
          value: 15,
          minPurchase: 100000,
          maxDiscount: 50000,
          quota: 200,
          usedCount: 10,
          startsAt: null,
          endsAt: null,
          isActive: true,
        },
        {
          id: 'v2',
          code: 'INACTIVE50',
          type: 'fixed',
          value: 50000,
          minPurchase: 100000,
          maxDiscount: null,
          quota: 10,
          usedCount: 0,
          startsAt: null,
          endsAt: null,
          isActive: false, // Inactive
        },
      )

      // Mock catalog database subtotal calculator: item prices 60,000 each
      const calculateSubtotal = async (items: Array<{ variantId: string; quantity: number }>) => {
        return items.reduce((sum, it) => sum + 60000 * it.quantity, 0)
      }

      const previewVoucher = createPreviewVoucher({
        voucherRepo,
        calculateSubtotal,
      })

      return { voucherRepo, previewVoucher }
    }

    it('successfully previews voucher and computes correct discount without consuming quota', async () => {
      const { voucherRepo, previewVoucher } = setupUseCase()

      const result = await previewVoucher({
        code: 'hemat15', // lowercase should be normalized
        items: [{ variantId: 'var-1', quantity: 2 }], // 2 * 60,000 = 120,000
      })

      expect(result.code).toBe('HEMAT15')
      expect(result.subtotal).toBe(120000)
      expect(result.discount).toBe(18000) // 15% of 120,000
      expect(result.total).toBe(102000)

      // Verify quota is NOT consumed by preview
      const stored = await voucherRepo.findByCode('HEMAT15')
      expect(stored?.usedCount).toBe(10)
    })

    it('returns identical generic error for unknown vs inactive voucher codes (Requirement 8)', async () => {
      const { previewVoucher } = setupUseCase()

      // 1. Unknown voucher
      await expect(
        previewVoucher({
          code: 'DOESNOTEXIST',
          items: [{ variantId: 'var-1', quantity: 2 }],
        }),
      ).rejects.toThrow(GENERIC_VOUCHER_ERROR)

      // 2. Inactive voucher
      await expect(
        previewVoucher({
          code: 'INACTIVE50',
          items: [{ variantId: 'var-1', quantity: 2 }],
        }),
      ).rejects.toThrow(GENERIC_VOUCHER_ERROR)
    })

    it('returns specific error message for minimum purchase not met', async () => {
      const { previewVoucher } = setupUseCase()

      // HEMAT15 requires 100,000. Cart has 1 item = 60,000.
      await expect(
        previewVoucher({
          code: 'HEMAT15',
          items: [{ variantId: 'var-1', quantity: 1 }],
        }),
      ).rejects.toThrow(/Belanja minimum.*belum terpenuhi/)
    })

    it('rejects empty cart or missing code with validation error', async () => {
      const { previewVoucher } = setupUseCase()

      await expect(
        previewVoucher({
          code: '',
          items: [{ variantId: 'var-1', quantity: 1 }],
        }),
      ).rejects.toThrow('Masukkan kode voucher terlebih dahulu.')

      await expect(
        previewVoucher({
          code: 'HEMAT15',
          items: [],
        }),
      ).rejects.toThrow('Keranjang belanja masih kosong.')
    })
  })
})
