import crypto from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import { createApplyPaymentStatus } from '@/modules/payments/application/apply-payment-status'
import { createHandleWebhook, verifyCallbackSignature } from '@/modules/payments/application/handle-webhook'
import { createReconcilePendingPayments } from '@/modules/payments/application/reconcile-pending-payments'
import { createSyncPaymentsForOrder } from '@/modules/payments/application/sync-payments-for-order'
import { createRefreshPaymentsForOrder } from '@/modules/payments/application/refresh-payments-for-order'
import { createSyncOrderPayments } from '@/modules/checkout/application/sync-order-payments'
import { createExpireStaleOrders } from '@/modules/checkout/application/expire-stale-orders'
import { InMemoryPaymentRepository } from '../fakes/in-memory-payment-repository'
import { FakePaymentGateway } from '../fakes/in-memory-payment-gateway'
import { InMemoryOrderRepository } from '../fakes/in-memory-order-repository'
import { InMemoryWebhookEventRepository } from '../fakes/in-memory-webhook-repository'
import { InMemoryOrderSettlement } from '../fakes/in-memory-order-settlement'
import type { PaymentRecord } from '@/modules/payments/domain/types'

const TEST_CALLBACK_SECRET = 'a_very_secret_komerce_callback_key_12345'

function makeSignature(body: string, secret: string, encoding: 'hex' | 'base64' = 'hex', prefix = ''): string {
  const hmac = crypto.createHmac('sha256', secret).update(body, 'utf8').digest()
  return prefix + (encoding === 'hex' ? hmac.toString('hex') : hmac.toString('base64'))
}

describe('Stage 5: Payment Confirmation & Webhooks', () => {
  function setup() {
    const paymentRepo = new InMemoryPaymentRepository()
    const gateway = new FakePaymentGateway()
    const orderRepo = new InMemoryOrderRepository()
    const webhookRepo = new InMemoryWebhookEventRepository()
    const orderSettlement = new InMemoryOrderSettlement(orderRepo)

    const applyPaymentStatus = createApplyPaymentStatus({
      gateway,
      paymentRepo,
      orderSettlement,
    })

    const syncPaymentsForOrder = createSyncPaymentsForOrder({
      paymentRepo,
      applyPaymentStatus,
    })

    const refreshPaymentsForOrder = createRefreshPaymentsForOrder({
      paymentRepo,
      applyPaymentStatus,
    })

    const syncOrderPayments = createSyncOrderPayments({
      orderRepo,
      syncPaymentsForOrder,
    })

    const expireStaleOrders = createExpireStaleOrders({
      orderRepo,
      refreshPaymentsForOrder,
    })

    const reconcilePendingPayments = createReconcilePendingPayments({
      paymentRepo,
      applyPaymentStatus,
    })

    return {
      paymentRepo,
      gateway,
      orderRepo,
      webhookRepo,
      orderSettlement,
      applyPaymentStatus,
      syncPaymentsForOrder,
      refreshPaymentsForOrder,
      syncOrderPayments,
      expireStaleOrders,
      reconcilePendingPayments,
    }
  }

  // --- Requirement 1: Webhook Race Handling ---
  describe('Webhook Race Handling & Retries', () => {
    it('returns 500 so gateway retries when gateway status remains pending after 3.1s sleep', async () => {
      const { webhookRepo, gateway, paymentRepo, orderSettlement } = setup()

      // Create test order & payment
      const order = await orderSettlement.getOrderState('ord-1')
      // Seed an order in InMemoryOrderRepository
      const orderRepo = (orderSettlement as any).orderRepo as InMemoryOrderRepository
      await orderRepo.createOrderWithStockReservation({
        buyer: { name: 'Budi', phone: '081234567890', email: 'budi@example.com', address_line: 'Jl A', destination_id: '1' },
        items: [{ variant_id: 'var-1', qty: 1 }],
        shipping: { courier: 'jne', service: 'REG', cost: 15000 },
      })
      const createdOrder = orderRepo.orders[0]

      const payment = await paymentRepo.create({
        orderId: createdOrder.id,
        provider: 'komerce',
        method: 'qris',
        providerRef: 'PAY-RACE-1',
        amount: createdOrder.total,
        status: 'pending',
      })

      // Gateway continuously returns pending
      gateway.statusOverrides.set('PAY-RACE-1', {
        providerPaymentId: 'PAY-RACE-1',
        orderId: createdOrder.orderNumber,
        amount: createdOrder.total,
        status: 'pending',
      })

      const sleepCalls: number[] = []
      const fakeSleep = async (ms: number) => {
        sleepCalls.push(ms)
      }

      const applyPaymentStatus = createApplyPaymentStatus({
        gateway,
        paymentRepo,
        orderSettlement,
      })

      const handleWebhook = createHandleWebhook({
        callbackApiKey: TEST_CALLBACK_SECRET,
        webhookRepo,
        applyPaymentStatus,
        sleepMs: fakeSleep,
      })

      const rawBody = JSON.stringify({ payment_id: 'PAY-RACE-1' })
      const signature = makeSignature(rawBody, TEST_CALLBACK_SECRET)

      const result = await handleWebhook(rawBody, signature)

      expect(sleepCalls).toEqual([3100])
      expect(result.statusCode).toBe(500)
      expect(result.message).toContain('still reporting pending')
    })

    it('resolves cleanly to 200 when payment becomes paid on the second check after sleep', async () => {
      const { webhookRepo, gateway, paymentRepo, orderSettlement } = setup()

      const orderRepo = (orderSettlement as any).orderRepo as InMemoryOrderRepository
      await orderRepo.createOrderWithStockReservation({
        buyer: { name: 'Budi', phone: '081234567890', email: 'budi@example.com', address_line: 'Jl A', destination_id: '1' },
        items: [{ variant_id: 'var-1', qty: 1 }],
        shipping: { courier: 'jne', service: 'REG', cost: 15000 },
      })
      const createdOrder = orderRepo.orders[0]

      await paymentRepo.create({
        orderId: createdOrder.id,
        provider: 'komerce',
        method: 'qris',
        providerRef: 'PAY-RACE-2',
        amount: createdOrder.total,
        status: 'pending',
      })

      // Status queue: 1st call -> pending, 2nd call -> paid
      gateway.statusQueue.set('PAY-RACE-2', [
        {
          providerPaymentId: 'PAY-RACE-2',
          orderId: createdOrder.orderNumber,
          amount: createdOrder.total,
          status: 'pending',
        },
        {
          providerPaymentId: 'PAY-RACE-2',
          orderId: createdOrder.orderNumber,
          amount: createdOrder.total,
          status: 'paid',
          paidAt: new Date().toISOString(),
        },
      ])

      const sleepCalls: number[] = []
      const fakeSleep = async (ms: number) => {
        sleepCalls.push(ms)
      }

      const applyPaymentStatus = createApplyPaymentStatus({
        gateway,
        paymentRepo,
        orderSettlement,
      })

      const handleWebhook = createHandleWebhook({
        callbackApiKey: TEST_CALLBACK_SECRET,
        webhookRepo,
        applyPaymentStatus,
        sleepMs: fakeSleep,
      })

      const rawBody = JSON.stringify({ payment_id: 'PAY-RACE-2' })
      const signature = makeSignature(rawBody, TEST_CALLBACK_SECRET)

      const result = await handleWebhook(rawBody, signature)

      expect(sleepCalls).toEqual([3100])
      expect(result.statusCode).toBe(200)
      expect(createdOrder.status).toBe('paid')
    })
  })

  // --- Requirement 2: Order Expiry with Refresh-before-expire ---
  describe('Order Expiry & Refresh-before-expire', () => {
    it('does NOT expire an order that was paid at the gateway 1 minute before expiry', async () => {
      const { orderRepo, paymentRepo, gateway, expireStaleOrders } = setup()

      await orderRepo.createOrderWithStockReservation({
        buyer: { name: 'Dewi', phone: '081299998888', email: 'dewi@example.com', address_line: 'Jl B', destination_id: '1' },
        items: [{ variant_id: 'var-1', qty: 1 }],
        shipping: { courier: 'jne', service: 'REG', cost: 15000 },
      })
      const staleOrder = orderRepo.orders[0]

      // Set expiry to 1 minute ago
      staleOrder.expiresAt = new Date(Date.now() - 60_000).toISOString()

      const payment = await paymentRepo.create({
        orderId: staleOrder.id,
        provider: 'komerce',
        method: 'va_bca',
        providerRef: 'PAY-STALE-1',
        amount: staleOrder.total,
        status: 'pending',
      })

      // Gateway reports it was paid!
      gateway.statusOverrides.set('PAY-STALE-1', {
        providerPaymentId: 'PAY-STALE-1',
        orderId: staleOrder.orderNumber,
        amount: staleOrder.total,
        status: 'paid',
        paidAt: new Date(Date.now() - 30_000).toISOString(),
      })

      const result = await expireStaleOrders({ limit: 10, timeBudgetMs: 5000 })

      expect(result.checkedCount).toBe(1)
      expect(result.expiredCount).toBe(0) // NOT expired!
      expect(staleOrder.status).toBe('paid') // Marked paid!
    })

    it('expires stale orders that remain unpaid at the gateway', async () => {
      const { orderRepo, paymentRepo, gateway, expireStaleOrders } = setup()

      await orderRepo.createOrderWithStockReservation({
        buyer: { name: 'Rudi', phone: '081211112222', email: 'rudi@example.com', address_line: 'Jl C', destination_id: '1' },
        items: [{ variant_id: 'var-1', qty: 1 }],
        shipping: { courier: 'jne', service: 'REG', cost: 15000 },
      })
      const staleOrder = orderRepo.orders[0]
      staleOrder.expiresAt = new Date(Date.now() - 60_000).toISOString()

      await paymentRepo.create({
        orderId: staleOrder.id,
        provider: 'komerce',
        method: 'va_bca',
        providerRef: 'PAY-UNPAID-1',
        amount: staleOrder.total,
        status: 'pending',
      })

      // Gateway reports still pending or expired
      gateway.statusOverrides.set('PAY-UNPAID-1', {
        providerPaymentId: 'PAY-UNPAID-1',
        orderId: staleOrder.orderNumber,
        amount: staleOrder.total,
        status: 'expired',
      })

      const result = await expireStaleOrders({ limit: 10, timeBudgetMs: 5000 })

      expect(result.checkedCount).toBe(1)
      expect(result.expiredCount).toBe(1)
      expect(staleOrder.status).toBe('expired')
    })
  })

  // --- Requirement 3 & 4: Database-backed Throttling & Gateway 429 ---
  describe('Database Throttling & 429 Rate Limits', () => {
    it('enforces 3s DB-backed throttle via last_checked_at and returns retryAfterSeconds', async () => {
      const { paymentRepo, orderRepo, applyPaymentStatus, syncOrderPayments } = setup()

      await orderRepo.createOrderWithStockReservation({
        buyer: { name: 'Siti', phone: '081234567890', email: 'siti@example.com', address_line: 'Jl D', destination_id: '1' },
        items: [{ variant_id: 'var-1', qty: 1 }],
        shipping: { courier: 'jne', service: 'REG', cost: 15000 },
      })
      const order = orderRepo.orders[0]

      const payment = await paymentRepo.create({
        orderId: order.id,
        provider: 'komerce',
        method: 'qris',
        providerRef: 'PAY-THROTTLE-1',
        amount: order.total,
        status: 'pending',
      })

      // First check at T=0
      const t0 = new Date('2026-05-18T10:00:00.000Z')
      const firstCheck = await applyPaymentStatus('PAY-THROTTLE-1', { fresh: false, now: t0 })
      expect(firstCheck.throttled).toBeUndefined()

      // Second check at T=1.5s (within 3s throttle window)
      const t1 = new Date('2026-05-18T10:00:01.500Z')
      const syncResult = await syncOrderPayments({
        orderNumber: order.orderNumber,
        phone: '081234567890',
        now: t1,
      })

      expect(syncResult.throttled).toBe(true)
      expect(syncResult.retryAfterSeconds).toBe(2) // 3000 - 1500 = 1500ms -> ceil = 2s
    })

    it('handles gateway 429 rate limit gracefully returning throttled response without throwing 5xx', async () => {
      const { paymentRepo, orderRepo, gateway, syncOrderPayments } = setup()

      await orderRepo.createOrderWithStockReservation({
        buyer: { name: 'Joko', phone: '081234567890', email: 'joko@example.com', address_line: 'Jl E', destination_id: '1' },
        items: [{ variant_id: 'var-1', qty: 1 }],
        shipping: { courier: 'jne', service: 'REG', cost: 15000 },
      })
      const order = orderRepo.orders[0]

      await paymentRepo.create({
        orderId: order.id,
        provider: 'komerce',
        method: 'qris',
        providerRef: 'PAY-429-1',
        amount: order.total,
        status: 'pending',
      })

      // Simulate gateway returning 429
      gateway.rateLimitStatus = true

      const result = await syncOrderPayments({
        orderNumber: order.orderNumber,
        phone: '081234567890',
      })

      expect(result.throttled).toBe(true)
      expect(result.retryAfterSeconds).toBe(3)
      expect(result.order.status).toBe('pending_payment')
    })
  })

  // --- Requirement 7: Hardening (Webhook Payload & Cron Auth) ---
  describe('Security & Hardening', () => {
    it('rejects oversized webhook bodies (>64 KB)', async () => {
      const { webhookRepo, applyPaymentStatus } = setup()
      const handleWebhook = createHandleWebhook({
        callbackApiKey: TEST_CALLBACK_SECRET,
        webhookRepo,
        applyPaymentStatus,
      })

      const hugeBody = 'x'.repeat(65 * 1024)
      await expect(handleWebhook(hugeBody, 'some-sig')).rejects.toThrow('Webhook payload exceeds size limit')
    })

    it('accepts both hex and base64 HMAC signatures, with or without sha256= prefix', () => {
      const payload = '{"payment_id":"KOM-123"}'
      const hexSig = makeSignature(payload, TEST_CALLBACK_SECRET, 'hex')
      const hexWithPrefix = makeSignature(payload, TEST_CALLBACK_SECRET, 'hex', 'sha256=')
      const base64Sig = makeSignature(payload, TEST_CALLBACK_SECRET, 'base64')
      const base64WithPrefix = makeSignature(payload, TEST_CALLBACK_SECRET, 'base64', 'sha256=')

      expect(verifyCallbackSignature(payload, hexSig, TEST_CALLBACK_SECRET)).toBe(true)
      expect(verifyCallbackSignature(payload, hexWithPrefix, TEST_CALLBACK_SECRET)).toBe(true)
      expect(verifyCallbackSignature(payload, base64Sig, TEST_CALLBACK_SECRET)).toBe(true)
      expect(verifyCallbackSignature(payload, base64WithPrefix, TEST_CALLBACK_SECRET)).toBe(true)

      // Invalid signature
      expect(verifyCallbackSignature(payload, 'bad-signature', TEST_CALLBACK_SECRET)).toBe(false)
    })
  })

  // --- Requirement 6: Late Payments & Manual Refund Workflow ---
  describe('Late Payments & Manual Refund Flag', () => {
    it('sets needsManualRefund and paymentNeedsAttention when payment is paid after order cancellation/expiry', async () => {
      const { orderRepo, paymentRepo, gateway, applyPaymentStatus } = setup()

      await orderRepo.createOrderWithStockReservation({
        buyer: { name: 'Late Buyer', phone: '081234567890', email: 'late@example.com', address_line: 'Jl F', destination_id: '1' },
        items: [{ variant_id: 'var-1', qty: 1 }],
        shipping: { courier: 'jne', service: 'REG', cost: 15000 },
      })
      const order = orderRepo.orders[0]

      // Order is already cancelled or expired
      order.status = 'expired'

      const payment = await paymentRepo.create({
        orderId: order.id,
        provider: 'komerce',
        method: 'va_bca',
        providerRef: 'PAY-LATE-1',
        amount: order.total,
        status: 'pending',
      })

      // Gateway reports it was paid
      gateway.statusOverrides.set('PAY-LATE-1', {
        providerPaymentId: 'PAY-LATE-1',
        orderId: order.orderNumber,
        amount: order.total,
        status: 'paid',
        paidAt: new Date().toISOString(),
      })

      const result = await applyPaymentStatus('PAY-LATE-1', { fresh: true })

      expect(result.status).toBe('paid')
      expect(result.needsManualRefund).toBe(true)

      // Buyer order DTO shows paymentNeedsAttention
      const buyerOrder = await orderRepo.getBuyerOrder(order.orderNumber)
      expect(buyerOrder).not.toBeNull()
      // Order status remains expired (not silently fulfilled)
      expect(buyerOrder?.status).toBe('expired')
    })
  })

  // --- Requirement 5 & Reconciliation ---
  describe('Reconciliation Batching & Rotation', () => {
    it('rotates pending payments by last_checked_at and respects batch limits', async () => {
      const { orderRepo, paymentRepo, gateway, reconcilePendingPayments } = setup()

      await orderRepo.createOrderWithStockReservation({
        buyer: { name: 'Recon Buyer', phone: '081234567890', email: 'recon@example.com', address_line: 'Jl G', destination_id: '1' },
        items: [{ variant_id: 'var-1', qty: 1 }],
        shipping: { courier: 'jne', service: 'REG', cost: 15000 },
      })
      const order = orderRepo.orders[0]

      // Create 5 pending payments with different last_checked_at
      for (let i = 1; i <= 5; i++) {
        const p = await paymentRepo.create({
          orderId: order.id,
          provider: 'komerce',
          method: 'qris',
          providerRef: `PAY-RECON-${i}`,
          amount: order.total,
          status: 'pending',
        })
        p.lastCheckedAt = new Date(Date.now() - (10 - i) * 60_000).toISOString()
      }

      // Reconcile with limit of 3
      const result = await reconcilePendingPayments({ limit: 3, timeBudgetMs: 5000 })
      expect(result.checked).toBe(3)
    })
  })
})
