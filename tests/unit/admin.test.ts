import { describe, it, expect, beforeEach } from 'vitest'
import {
  validateStatusTransition,
  mapOrderStatusLabel,
  createGetDashboardStats,
  zeroFillSalesDaily,
  createTransitionOrderStatus,
  createListManualRefunds,
  createMarkPaymentRefunded,
  requireAdmin,
  type AdminOrderDetail,
  type ManualRefundItem,
} from '@/modules/admin'
import { ConflictError, ForbiddenError, UnauthorizedError, ValidationError } from '@/shared/errors'
import { InMemoryAdminRepository } from '../fakes/in-memory-admin-repository'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/shared/infra/supabase/types'

describe('Stage 6b: Admin Backend & Operations', () => {
  describe('Domain Rules: Status Transitions & Labels', () => {
    it('allows valid forward lifecycle transitions', () => {
      expect(validateStatusTransition('paid', 'processing').allowed).toBe(true)
      expect(
        validateStatusTransition('processing', 'shipped', 'JNE-12345678').allowed
      ).toBe(true)
      expect(validateStatusTransition('shipped', 'completed').allowed).toBe(true)
      expect(validateStatusTransition('pending_payment', 'cancelled').allowed).toBe(true)
    })

    it('requires a non-empty trimmed tracking number when transitioning to shipped', () => {
      const missing = validateStatusTransition('processing', 'shipped')
      expect(missing.allowed).toBe(false)
      expect(missing.errorCode).toBe('TRACKING_NUMBER_REQUIRED')

      const whitespace = validateStatusTransition('processing', 'shipped', '   ')
      expect(whitespace.allowed).toBe(false)
      expect(whitespace.errorCode).toBe('TRACKING_NUMBER_REQUIRED')
    })

    it('allows typo fix on tracking number for shipped orders (shipped -> shipped)', () => {
      const typoFix = validateStatusTransition('shipped', 'shipped', 'JNE-CORRECTED-99')
      expect(typoFix.allowed).toBe(true)

      const emptyTypoFix = validateStatusTransition('shipped', 'shipped', '  ')
      expect(emptyTypoFix.allowed).toBe(false)
      expect(emptyTypoFix.errorCode).toBe('TRACKING_NUMBER_REQUIRED')
    })

    it('strictly forbids cancelling a paid order directly', () => {
      const result = validateStatusTransition('paid', 'cancelled')
      expect(result.allowed).toBe(false)
      expect(result.errorCode).toBe('ORDER_PAID_CANNOT_CANCEL')
    })

    it('rejects invalid or backward transitions', () => {
      expect(validateStatusTransition('completed', 'cancelled').allowed).toBe(false)
      expect(validateStatusTransition('completed', 'processing').allowed).toBe(false)
      expect(validateStatusTransition('pending_payment', 'completed').allowed).toBe(false)
      expect(validateStatusTransition('expired', 'paid').allowed).toBe(false)
    })

    it('maps order statuses to correct Indonesian display labels', () => {
      expect(mapOrderStatusLabel('pending_payment')).toBe('Menunggu pembayaran')
      expect(mapOrderStatusLabel('paid')).toBe('Perlu diproses')
      expect(mapOrderStatusLabel('processing')).toBe('Diproses')
      expect(mapOrderStatusLabel('shipped')).toBe('Dikirim')
      expect(mapOrderStatusLabel('completed')).toBe('Selesai')
      expect(mapOrderStatusLabel('cancelled')).toBe('Dibatalkan')
      expect(mapOrderStatusLabel('expired')).toBe('Kedaluwarsa')
    })
  })

  describe('Application Logic: 30-Day Zero-Filling & Revenue Calculation', () => {
    it('always generates exactly 30 consecutive calendar days, zero-filling missing dates', () => {
      const refDate = new Date('2026-05-30T10:00:00Z')
      const rawPoints = [
        { day: '2026-05-30', revenue: 500000, orders: 3 },
        { day: '2026-05-28', revenue: 250000, orders: 1 },
      ]

      const filled = zeroFillSalesDaily(rawPoints, refDate)

      expect(filled).toHaveLength(30)
      // Check last item is 2026-05-30
      expect(filled[29].rawDate).toBe('2026-05-30')
      expect(filled[29].amount).toBe(500000)
      expect(filled[29].orders).toBe(3)

      // Check 2026-05-29 was zero-filled
      expect(filled[28].rawDate).toBe('2026-05-29')
      expect(filled[28].amount).toBe(0)
      expect(filled[28].orders).toBe(0)

      // Check 2026-05-28 has raw data
      expect(filled[27].rawDate).toBe('2026-05-28')
      expect(filled[27].amount).toBe(250000)
      expect(filled[27].orders).toBe(1)

      // Check first item is 29 days before reference date (2026-05-01)
      expect(filled[0].rawDate).toBe('2026-05-01')
      expect(filled[0].amount).toBe(0)
    })
  })

  describe('Order Management & Concurrency Use Cases', () => {
    let repo: InMemoryAdminRepository

    beforeEach(() => {
      repo = new InMemoryAdminRepository()
    })

    const sampleOrder: AdminOrderDetail = {
      id: 'ord-1',
      orderNumber: 'JPS-20260518-0001',
      status: 'paid',
      statusLabel: 'Perlu diproses',
      createdAt: '2026-05-18T10:00:00Z',
      paidAt: '2026-05-18T10:05:00Z',
      subtotal: 300000,
      discount: 50000,
      total: 270000, // 300k - 50k + 20k shipping
      buyer: {
        name: 'Ahmad Pelanggan',
        phone: '081234567890',
        email: 'ahmad@example.com',
        addressLine: 'Jl. Merdeka No. 1',
        provinceName: 'DKI Jakarta',
        cityName: 'Jakarta Selatan',
        districtName: 'Tebet',
        subdistrictName: 'Tebet Barat',
        postalCode: '12810',
        note: null,
      },
      shipping: {
        courier: 'jne',
        service: 'reg',
        etd: '1-2 hari',
        cost: 20000,
        trackingNumber: null,
      },
      payment: {
        id: 'pay-1',
        method: 'va_bca',
        provider: 'komerce',
        status: 'paid',
        isPaid: true,
        amount: 270000,
        vaNumber: '123456789',
        qrString: null,
        paymentUrl: null,
        providerRef: 'KOM-PAY-1',
        needsManualRefund: false,
      },
      items: [
        {
          id: 'item-1',
          variantId: 'var-1',
          productName: 'Jersey Home Kids',
          size: 'M',
          color: 'Merah',
          unitPrice: 150000,
          qty: 2,
          weightGram: 250,
        },
      ],
    }

    it('transitions order from paid to processing and writes audit log', async () => {
      repo.orders.set(sampleOrder.id, { ...sampleOrder })
      const transitionUseCase = createTransitionOrderStatus(repo, repo, repo)

      const result = await transitionUseCase({
        orderId: 'ord-1',
        expectedStatus: 'paid',
        newStatus: 'processing',
        actorId: 'admin-uuid-1',
      })

      expect(result.status).toBe('processing')
      expect(result.statusLabel).toBe('Diproses')

      expect(repo.auditLogs).toHaveLength(1)
      expect(repo.auditLogs[0]).toMatchObject({
        actorId: 'admin-uuid-1',
        action: 'transition_order',
        entity: 'order',
        entityId: 'ord-1',
        detail: {
          expectedStatus: 'paid',
          newStatus: 'processing',
        },
      })
    })

    it('transitions order from processing to shipped with tracking number', async () => {
      const processingOrder = {
        ...sampleOrder,
        status: 'processing' as const,
        statusLabel: 'Diproses',
      }
      repo.orders.set(processingOrder.id, processingOrder)
      const transitionUseCase = createTransitionOrderStatus(repo, repo, repo)

      const result = await transitionUseCase({
        orderId: 'ord-1',
        expectedStatus: 'processing',
        newStatus: 'shipped',
        trackingNumber: '   JNE991827364   ',
        actorId: 'admin-uuid-1',
      })

      expect(result.status).toBe('shipped')
      expect(result.shipping.trackingNumber).toBe('JNE991827364')
    })

    it('throws ValidationError before DB call if tracking number is missing for shipped status', async () => {
      const processingOrder = {
        ...sampleOrder,
        status: 'processing' as const,
        statusLabel: 'Diproses',
      }
      repo.orders.set(processingOrder.id, processingOrder)
      const transitionUseCase = createTransitionOrderStatus(repo, repo, repo)

      await expect(
        transitionUseCase({
          orderId: 'ord-1',
          expectedStatus: 'processing',
          newStatus: 'shipped',
          trackingNumber: '',
          actorId: 'admin-uuid-1',
        })
      ).rejects.toThrow(ValidationError)

      expect(repo.auditLogs).toHaveLength(0)
    })

    it('throws ConflictError on optimistic concurrency mismatch (status race collision)', async () => {
      repo.orders.set(sampleOrder.id, { ...sampleOrder })
      repo.simulateConflictOnTransition = true
      const transitionUseCase = createTransitionOrderStatus(repo, repo, repo)

      await expect(
        transitionUseCase({
          orderId: 'ord-1',
          expectedStatus: 'paid',
          newStatus: 'processing',
          actorId: 'admin-uuid-1',
        })
      ).rejects.toThrow(ConflictError)
    })

    it('cancels pending gateway payment when admin cancels an unpaid order', async () => {
      const pendingOrder: AdminOrderDetail = {
        ...sampleOrder,
        status: 'pending_payment',
        statusLabel: 'Menunggu pembayaran',
        paidAt: null,
        payment: {
          ...sampleOrder.payment!,
          status: 'pending',
          isPaid: false,
          providerRef: 'KOM-GW-VA-99',
        },
      }
      repo.orders.set(pendingOrder.id, pendingOrder)
      const transitionUseCase = createTransitionOrderStatus(repo, repo, repo)

      const result = await transitionUseCase({
        orderId: 'ord-1',
        expectedStatus: 'pending_payment',
        newStatus: 'cancelled',
        actorId: 'admin-uuid-1',
      })

      expect(result.status).toBe('cancelled')
      expect(repo.cancelledPayments).toHaveLength(1)
      expect(repo.cancelledPayments[0].providerRef).toBe('KOM-GW-VA-99')
    })
  })

  describe('Security & Admin Auth Guards', () => {
    it('throws UnauthorizedError when auth.getUser() returns null or error', async () => {
      const mockSupabase = {
        auth: {
          getUser: async () => ({ data: { user: null }, error: new Error('Session expired') }),
        },
      } as unknown as SupabaseClient<Database>

      await expect(requireAdmin(mockSupabase)).rejects.toThrow(UnauthorizedError)
    })

    it('throws ForbiddenError when user role in profiles is not admin', async () => {
      const mockSupabase = {
        auth: {
          getUser: async () => ({
            data: { user: { id: 'buyer-user-id', email: 'buyer@example.com' } },
            error: null,
          }),
        },
        from: () => ({
          select: () => ({
            eq: () => ({
              single: async () => ({ data: { id: 'buyer-user-id', role: 'customer' }, error: null }),
            }),
          }),
        }),
      } as unknown as SupabaseClient<Database>

      await expect(requireAdmin(mockSupabase)).rejects.toThrow(ForbiddenError)
    })

    it('returns AdminUser when user has admin role in profiles', async () => {
      const mockSupabase = {
        auth: {
          getUser: async () => ({
            data: { user: { id: 'admin-user-id', email: 'admin@jpsco.id' } },
            error: null,
          }),
        },
        from: () => ({
          select: () => ({
            eq: () => ({
              single: async () => ({
                data: { id: 'admin-user-id', full_name: 'Budi Admin', role: 'admin' },
                error: null,
              }),
            }),
          }),
        }),
      } as unknown as SupabaseClient<Database>

      const admin = await requireAdmin(mockSupabase)
      expect(admin).toEqual({
        id: 'admin-user-id',
        email: 'admin@jpsco.id',
        fullName: 'Budi Admin',
        role: 'admin',
      })
    })
  })

  describe('Manual Refund Processing', () => {
    let repo: InMemoryAdminRepository

    beforeEach(() => {
      repo = new InMemoryAdminRepository()
    })

    const sampleRefund: ManualRefundItem = {
      id: 'pay-refund-1',
      orderId: 'ord-stale-1',
      orderNumber: 'JPS-20260515-0099',
      buyerName: 'Citra Kirana',
      buyerPhone: '081299998888',
      amount: 189000,
      method: 'va_bca',
      providerRef: 'KOM-GW-9912',
      orderStatus: 'cancelled',
      paymentStatus: 'paid',
      createdAt: '2026-05-15T14:00:00Z',
      needsManualRefund: true,
      refundedAt: null,
      refundNote: null,
    }

    it('lists only unrefunded payments needing manual attention', async () => {
      repo.refunds.set(sampleRefund.id, { ...sampleRefund })
      repo.refunds.set('pay-already-refunded', {
        ...sampleRefund,
        id: 'pay-already-refunded',
        refundedAt: '2026-05-16T10:00:00Z',
        refundNote: 'Transferred via BCA',
      })

      const listRefunds = createListManualRefunds(repo)
      const list = await listRefunds()

      expect(list).toHaveLength(1)
      expect(list[0].id).toBe('pay-refund-1')
    })

    it('validates refund note is required and non-empty', async () => {
      repo.refunds.set(sampleRefund.id, { ...sampleRefund })
      const markRefunded = createMarkPaymentRefunded(repo, repo)

      await expect(
        markRefunded({
          paymentId: 'pay-refund-1',
          note: '   ',
          actorId: 'admin-uuid-1',
        })
      ).rejects.toThrow(ValidationError)

      expect(repo.auditLogs).toHaveLength(0)
    })

    it('marks payment as refunded and writes audit log', async () => {
      repo.refunds.set(sampleRefund.id, { ...sampleRefund })
      const markRefunded = createMarkPaymentRefunded(repo, repo)

      await markRefunded({
        paymentId: 'pay-refund-1',
        note: 'Transfer pengembalian BCA Rek. 987654321 a.n. Citra',
        actorId: 'admin-uuid-1',
      })

      const item = repo.refunds.get('pay-refund-1')
      expect(item?.refundedAt).not.toBeNull()
      expect(item?.refundNote).toBe('Transfer pengembalian BCA Rek. 987654321 a.n. Citra')

      expect(repo.auditLogs).toHaveLength(1)
      expect(repo.auditLogs[0]).toMatchObject({
        actorId: 'admin-uuid-1',
        action: 'mark_refunded',
        entity: 'payment',
        entityId: 'pay-refund-1',
      })
    })
  })

  describe('Dashboard Metrics & Revenue Definition', () => {
    it('defines revenue strictly as subtotal - discount (excluding shipping costs)', async () => {
      const repo = new InMemoryAdminRepository()
      repo.orders.set('ord-1', {
        id: 'ord-1',
        orderNumber: 'JPS-01',
        status: 'paid',
        statusLabel: 'Perlu diproses',
        createdAt: new Date().toISOString(),
        paidAt: new Date().toISOString(),
        subtotal: 200000,
        discount: 20000,
        total: 215000, // 200k - 20k + 35k shipping
        buyer: { name: 'A', phone: '081', email: null, addressLine: '', provinceName: null, cityName: null, districtName: null, subdistrictName: null, postalCode: null, note: null },
        shipping: { courier: 'jne', service: 'reg', etd: null, cost: 35000, trackingNumber: null },
        payment: { id: 'p1', method: 'qris', provider: 'komerce', status: 'paid', isPaid: true, amount: 215000, vaNumber: null, qrString: null, paymentUrl: null, providerRef: null, needsManualRefund: false },
        items: [],
      })

      const getStats = createGetDashboardStats(repo)
      const stats = await getStats()

      // Net revenue should be subtotal (200k) - discount (20k) = 180,000, NOT 215,000!
      expect(stats.netRevenue).toBe(180000)
      expect(stats.needsProcessingCount).toBe(1)
    })
  })
})
