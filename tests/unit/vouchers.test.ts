import { describe, expect, it, vi } from 'vitest'
import { createPreviewVoucher, GENERIC_VOUCHER_ERROR } from '@/modules/vouchers/application/preview-voucher'
import { createGetAvailableVouchers } from '@/modules/vouchers/application/get-available-vouchers'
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

describe('getAvailableVouchers Use Case', () => {
  function setupAvailable() {
    const voucherRepo = new InMemoryVoucherRepository()

    const vPercent: VoucherRecord = {
      id: 'v-pct',
      code: 'HEMAT10',
      type: 'percent',
      value: 10,
      minPurchase: 50000,
      maxDiscount: 20000,
      quota: 100,
      usedCount: 10,
      startsAt: null,
      endsAt: null,
      isActive: true,
    }

    const vFixed: VoucherRecord = {
      id: 'v-fix',
      code: 'POTONG25K',
      type: 'fixed',
      value: 25000,
      minPurchase: 100000,
      maxDiscount: null,
      quota: null,
      usedCount: 5,
      startsAt: null,
      endsAt: null,
      isActive: true,
    }

    const vHighMin: VoucherRecord = {
      id: 'v-high',
      code: 'MEGA50K',
      type: 'fixed',
      value: 50000,
      minPurchase: 200000,
      maxDiscount: null,
      quota: 50,
      usedCount: 0,
      startsAt: null,
      endsAt: null,
      isActive: true,
    }

    const vInactive: VoucherRecord = {
      id: 'v-inact',
      code: 'OFFCODE',
      type: 'fixed',
      value: 10000,
      minPurchase: 0,
      maxDiscount: null,
      quota: 10,
      usedCount: 0,
      startsAt: null,
      endsAt: null,
      isActive: false,
    }

    const vExhausted: VoucherRecord = {
      id: 'v-exh',
      code: 'HABIS',
      type: 'fixed',
      value: 10000,
      minPurchase: 0,
      maxDiscount: null,
      quota: 10,
      usedCount: 10,
      startsAt: null,
      endsAt: null,
      isActive: true,
    }

    voucherRepo.vouchers = [vPercent, vFixed, vHighMin, vInactive, vExhausted]

    const calculateSubtotal = vi.fn().mockImplementation(
      async (items: Array<{ variantId: string; quantity: number }>) => {
        return items.reduce((sum, item) => sum + 60000 * item.quantity, 0)
      },
    )

    const getAvailableVouchers = createGetAvailableVouchers({
      voucherRepo,
      calculateSubtotal,
    })

    return { voucherRepo, calculateSubtotal, getAvailableVouchers }
  }

  it('filters out inactive and exhausted vouchers', async () => {
    const { getAvailableVouchers } = setupAvailable()
    const result = await getAvailableVouchers({ subtotal: 100000 })

    const codes = result.vouchers.map((v) => v.code)
    expect(codes).toContain('HEMAT10')
    expect(codes).toContain('POTONG25K')
    expect(codes).toContain('MEGA50K')
    expect(codes).not.toContain('OFFCODE')
    expect(codes).not.toContain('HABIS')
  })

  it('calculates eligibility, estimated discount, and shortfall based on subtotal', async () => {
    const { getAvailableVouchers } = setupAvailable()
    // Subtotal 120,000 (qualifies for HEMAT10 and POTONG25K, but 80k short of MEGA50K)
    const result = await getAvailableVouchers({ subtotal: 120000 })

    expect(result.subtotal).toBe(120000)

    const vPercent = result.vouchers.find((v) => v.code === 'HEMAT10')!
    expect(vPercent.isApplicable).toBe(true)
    expect(vPercent.estimatedDiscount).toBe(12000) // 10% of 120,000
    expect(vPercent.shortfall).toBe(0)

    const vFixed = result.vouchers.find((v) => v.code === 'POTONG25K')!
    expect(vFixed.isApplicable).toBe(true)
    expect(vFixed.estimatedDiscount).toBe(25000)
    expect(vFixed.shortfall).toBe(0)

    const vHigh = result.vouchers.find((v) => v.code === 'MEGA50K')!
    expect(vHigh.isApplicable).toBe(false)
    expect(vHigh.estimatedDiscount).toBe(0)
    expect(vHigh.shortfall).toBe(80000) // 200,000 - 120,000
  })

  it('calculates subtotal from items if provided', async () => {
    const { getAvailableVouchers, calculateSubtotal } = setupAvailable()
    // 2 items * 60,000 = 120,000
    const result = await getAvailableVouchers({
      items: [{ variantId: 'var-1', quantity: 2 }],
    })

    expect(calculateSubtotal).toHaveBeenCalled()
    expect(result.subtotal).toBe(120000)
  })

  it('sorts applicable vouchers first by highest discount descending', async () => {
    const { getAvailableVouchers } = setupAvailable()
    // Subtotal 120,000: POTONG25K (25,000) > HEMAT10 (12,000) > MEGA50K (not applicable)
    const result = await getAvailableVouchers({ subtotal: 120000 })

    expect(result.vouchers[0].code).toBe('POTONG25K')
    expect(result.vouchers[1].code).toBe('HEMAT10')
    expect(result.vouchers[2].code).toBe('MEGA50K')
  })
})
