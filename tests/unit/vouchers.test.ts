import { describe, expect, it, vi } from 'vitest'
import { createPreviewVoucher, GENERIC_VOUCHER_ERROR } from '@/modules/vouchers/application/preview-voucher'
import { InMemoryVoucherRepository } from '../fakes/in-memory-voucher-repository'
import type { VoucherRecord } from '@/modules/vouchers/domain/types'

describe('Stage 6a: Voucher Application Layer (previewVoucher)', () => {
  function setup() {
    const voucherRepo = new InMemoryVoucherRepository()

    const activeVoucher: VoucherRecord = {
      id: 'v-1',
      code: 'DISKON15',
      type: 'percent',
      value: 15,
      minPurchase: 100000,
      maxDiscount: 50000,
      quota: 100,
      usedCount: 25,
      startsAt: null,
      endsAt: null,
      isActive: true,
    }

    const minPurchaseVoucher: VoucherRecord = {
      id: 'v-2',
      code: 'MIN150K',
      type: 'fixed',
      value: 30000,
      minPurchase: 150000,
      maxDiscount: null,
      quota: 10,
      usedCount: 0,
      startsAt: null,
      endsAt: null,
      isActive: true,
    }

    voucherRepo.vouchers = [activeVoucher, minPurchaseVoucher]

    // Set canned discount response for DISKON15
    voucherRepo.setCannedDiscount('DISKON15', {
      discount: 18000,
      minPurchase: 100000,
    })

    // Mock catalog subtotal calculator that prices items at 60,000 each
    const calculateSubtotal = vi.fn().mockImplementation(
      async (items: Array<{ variantId: string; quantity: number }>) => {
        return items.reduce((sum, item) => sum + 60000 * item.quantity, 0)
      },
    )

    const previewVoucher = createPreviewVoucher({
      voucherRepo,
      calculateSubtotal,
    })

    return { voucherRepo, calculateSubtotal, previewVoucher, activeVoucher }
  }

  it('computes subtotal authoritative from catalog prices and passes to repository', async () => {
    const { previewVoucher, calculateSubtotal, voucherRepo } = setup()

    const items = [
      { variantId: 'var-1', quantity: 2 },
      { variantId: 'var-2', quantity: 1 },
    ]

    const result = await previewVoucher({
      code: 'diskon15', // lowercase should be normalized
      items,
    })

    // 1. Verifies catalog calculator was called with the exact items
    expect(calculateSubtotal).toHaveBeenCalledWith(items)

    // 2. Verifies subtotal was calculated from catalog: (2 + 1) * 60,000 = 180,000
    expect(voucherRepo.calculateDiscountCalls).toHaveLength(1)
    expect(voucherRepo.calculateDiscountCalls[0]).toEqual({
      code: 'DISKON15',
      subtotal: 180000,
    })

    // 3. Verifies canned discount result is correctly mapped
    expect(result.code).toBe('DISKON15')
    expect(result.subtotal).toBe(180000)
    expect(result.discount).toBe(18000)
    expect(result.total).toBe(162000)
  })

  it('preview never consumes voucher quota', async () => {
    const { previewVoucher, activeVoucher } = setup()

    const initialUsedCount = activeVoucher.usedCount
    expect(initialUsedCount).toBe(25)

    await previewVoucher({
      code: 'DISKON15',
      items: [{ variantId: 'var-1', quantity: 2 }],
    })

    // Quota used count must remain strictly unchanged
    expect(activeVoucher.usedCount).toBe(25)
  })

  describe('Uniform error messages for invalid/inactive/expired/exhausted vouchers', () => {
    it('returns generic error for unknown voucher code', async () => {
      const { previewVoucher } = setup()

      await expect(
        previewVoucher({
          code: 'DOESNOTEXIST',
          items: [{ variantId: 'var-1', quantity: 2 }],
        }),
      ).rejects.toThrow(GENERIC_VOUCHER_ERROR)
    })

    it('returns generic error when repository rejects code as inactive', async () => {
      const { previewVoucher, voucherRepo } = setup()
      voucherRepo.setCannedError('INACTIVE_CODE', 'VOUCHER_INVALID')

      await expect(
        previewVoucher({
          code: 'INACTIVE_CODE',
          items: [{ variantId: 'var-1', quantity: 2 }],
        }),
      ).rejects.toThrow(GENERIC_VOUCHER_ERROR)
    })

    it('returns generic error when repository rejects code as expired', async () => {
      const { previewVoucher, voucherRepo } = setup()
      voucherRepo.setCannedError('EXPIRED_CODE', 'VOUCHER_EXPIRED')

      await expect(
        previewVoucher({
          code: 'EXPIRED_CODE',
          items: [{ variantId: 'var-1', quantity: 2 }],
        }),
      ).rejects.toThrow(GENERIC_VOUCHER_ERROR)
    })

    it('returns generic error when repository rejects code as quota exhausted', async () => {
      const { previewVoucher, voucherRepo } = setup()
      voucherRepo.setCannedError('EXHAUSTED_CODE', 'VOUCHER_QUOTA_EXCEEDED')

      await expect(
        previewVoucher({
          code: 'EXHAUSTED_CODE',
          items: [{ variantId: 'var-1', quantity: 2 }],
        }),
      ).rejects.toThrow(GENERIC_VOUCHER_ERROR)
    })
  })

  it('returns specific error message only for minimum purchase not met', async () => {
    const { previewVoucher, voucherRepo } = setup()
    // Simulate repository throwing VOUCHER_MIN_PURCHASE
    voucherRepo.setCannedError('MIN150K', 'VOUCHER_MIN_PURCHASE')

    await expect(
      previewVoucher({
        code: 'MIN150K',
        items: [{ variantId: 'var-1', quantity: 1 }], // 60,000 < 150,000
      }),
    ).rejects.toThrow(/Belanja minimum.*Rp150\.000.*belum terpenuhi/)
  })

  it('rejects empty input or missing cart items with clear validation error', async () => {
    const { previewVoucher } = setup()

    await expect(
      previewVoucher({
        code: '',
        items: [{ variantId: 'var-1', quantity: 1 }],
      }),
    ).rejects.toThrow('Masukkan kode voucher terlebih dahulu.')

    await expect(
      previewVoucher({
        code: '   ',
        items: [{ variantId: 'var-1', quantity: 1 }],
      }),
    ).rejects.toThrow('Masukkan kode voucher terlebih dahulu.')

    await expect(
      previewVoucher({
        code: 'DISKON15',
        items: [],
      }),
    ).rejects.toThrow('Keranjang belanja masih kosong.')
  })
})
