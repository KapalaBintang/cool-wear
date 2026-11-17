import { describe, expect, it, vi } from 'vitest'
import { ConflictError, NotFoundError, OrphanPaymentError, ValidationError } from '@/shared/errors'
import { isValidIndonesianPhone, normalizePhone } from '@/shared/lib/phone'
import {
  canCreateVaPayment,
  canPay,
  getRemainingOrderSeconds,
  isSufficientAmount,
  MAX_PAYMENT_ATTEMPTS,
  MIN_PAYMENT_AMOUNT,
  QRIS_EXPIRY_SECONDS,
  VA_MIN_EXPIRY_SECONDS,
} from '@/modules/payments/contracts'
import { createCreatePaymentForOrder } from '@/modules/payments/application/create-payment-for-order'
import { createListPaymentMethods } from '@/modules/payments/application/list-payment-methods'
import { createCreateCheckout } from '@/modules/checkout/application/create-checkout'
import { createRegenerateOrderPayment } from '@/modules/checkout/application/regenerate-order-payment'
import { createGetOrderForBuyer } from '@/modules/checkout/application/get-order-for-buyer'
import { FakePaymentGateway } from '../fakes/in-memory-payment-gateway'
import { InMemoryPaymentRepository } from '../fakes/in-memory-payment-repository'
import { InMemoryOrderRepository } from '../fakes/in-memory-order-repository'
import { KomercePaymentGateway } from '@/modules/payments/infrastructure/komerce-payment-gateway'
import methodsFixture from '../fixtures/komerce/methods.json'
import createVaFixture from '../fixtures/komerce/create-va.json'
import createQrisFixture from '../fixtures/komerce/create-qris.json'
import statusPaidFixture from '../fixtures/komerce/status-paid.json'
import cancelFixture from '../fixtures/komerce/cancel.json'
import error400Fixture from '../fixtures/komerce/error-400.json'

describe('Stage 4: Checkout & Payments', () => {
  describe('Phone normalization & validation', () => {
    const table = [
      { input: '+6281234567890', expected: '081234567890', valid: true },
      { input: '6281234567890', expected: '081234567890', valid: true },
      { input: '081234567890', expected: '081234567890', valid: true },
      { input: '81234567890', expected: '081234567890', valid: true },
      { input: '0812-3456-7890', expected: '081234567890', valid: true },
      { input: '+62 812 3456 7890', expected: '081234567890', valid: true },
      { input: '021123456', expected: '021123456', valid: false }, // Landline
      { input: '080012345', expected: '080012345', valid: false }, // Toll free, not mobile
      { input: '', expected: '', valid: false },
    ]

    for (const { input, expected, valid } of table) {
      it(`normalizes "${input}" -> "${expected}" and validity is ${valid}`, () => {
        const normalized = normalizePhone(input)
        expect(normalized).toBe(expected)
        expect(isValidIndonesianPhone(input)).toBe(valid)
      })
    }
  })

  describe('Pure domain rules (payments)', () => {
    it('canPay checks payable window with explicit now: Date', () => {
      const order = { expiresAt: '2026-11-17T12:00:00.000Z' }

      const before = new Date('2026-11-17T11:59:59.000Z')
      const exactlyAt = new Date('2026-11-17T12:00:00.000Z')
      const after = new Date('2026-11-17T12:00:01.000Z')

      expect(canPay(order, before)).toBe(true)
      expect(canPay(order, exactlyAt)).toBe(false)
      expect(canPay(order, after)).toBe(false)
    })

    it('canCreateVaPayment enforces 3600s floor', () => {
      const order = { expiresAt: '2026-11-17T12:00:00.000Z' }

      // 3601 seconds left -> true
      const validNow = new Date('2026-11-17T10:59:59.000Z')
      expect(getRemainingOrderSeconds(order, validNow)).toBe(3601)
      expect(canCreateVaPayment(order, validNow)).toBe(true)

      // exactly 3600 seconds left -> true
      const exactNow = new Date('2026-11-17T11:00:00.000Z')
      expect(getRemainingOrderSeconds(order, exactNow)).toBe(3600)
      expect(canCreateVaPayment(order, exactNow)).toBe(true)

      // 3599 seconds left -> false
      const invalidNow = new Date('2026-11-17T11:00:01.000Z')
      expect(getRemainingOrderSeconds(order, invalidNow)).toBe(3599)
      expect(canCreateVaPayment(order, invalidNow)).toBe(false)
    })

    it('validates minimum amount 10000 IDR', () => {
      expect(isSufficientAmount(10000)).toBe(true)
      expect(isSufficientAmount(150000)).toBe(true)
      expect(isSufficientAmount(9999)).toBe(false)
      expect(isSufficientAmount(0)).toBe(false)
      expect(isSufficientAmount(10000.5)).toBe(false) // Floats rejected
    })
  })

  describe('createCheckout use case', () => {
    const defaultShippingVerifier = vi.fn().mockResolvedValue({
      courier: 'jne',
      courierName: 'JNE',
      service: 'REG',
      description: 'Layanan Reguler',
      cost: 18000,
      etd: '2-3',
    })

    function setup() {
      const orderRepo = new InMemoryOrderRepository()
      const paymentRepo = new InMemoryPaymentRepository()
      const gateway = new FakePaymentGateway()

      const createPaymentForOrder = createCreatePaymentForOrder({
        gateway,
        repository: paymentRepo,
        siteUrl: 'https://jpsco.id',
        callbackApiKey: 'test-callback-key',
      })

      const createCheckout = createCreateCheckout({
        orderRepo,
        verifyShippingOption: defaultShippingVerifier,
        createPaymentForOrder,
      })

      return { orderRepo, paymentRepo, gateway, createCheckout, createPaymentForOrder }
    }

    it('creates order and payment successfully', async () => {
      const { createCheckout, orderRepo, paymentRepo } = setup()

      const result = await createCheckout({
        idempotencyKey: 'a1b2c3d4-e5f6-7890-1234-567890abcdef',
        buyer: {
          name: 'Budi Santoso',
          phone: '+6281234567890',
          email: 'budi@example.com',
          addressLine: 'Jl. Melati No. 12, RT/RW 01/02',
          destinationId: 1234,
          destinationLabel: 'Kebayoran Baru, Jakarta Selatan',
          postalCode: '12110',
        },
        items: [{ variantId: '11111111-1111-1111-1111-111111111111', quantity: 2 }],
        shipping: { courier: 'jne', service: 'REG' },
        paymentChoice: { type: 'va', channelCode: 'BCA' },
      })

      expect(result.orderId).toBeDefined()
      expect(result.orderNumber).toMatch(/^JPS-/)
      expect(result.status).toBe('pending_payment')
      expect(result.payment.status).toBe('pending')
      expect(result.payment.vaNumber).toBeDefined()
      expect(orderRepo.orders.length).toBe(1)
      expect(paymentRepo.payments.length).toBe(1)
    })

    it('idempotency: double submit returns existing order and active payment without duplicate gateway call', async () => {
      const { createCheckout, gateway, paymentRepo } = setup()
      const idempotencyKey = 'unique-key-12345'

      const input = {
        idempotencyKey,
        buyer: {
          name: 'Budi Santoso',
          phone: '081234567890',
          email: 'budi@example.com',
          addressLine: 'Jl. Melati No. 12',
          destinationId: 1234,
          destinationLabel: 'Jakarta Selatan',
          postalCode: '12110',
        },
        items: [{ variantId: '11111111-1111-1111-1111-111111111111', quantity: 1 }],
        shipping: { courier: 'jne', service: 'REG' },
        paymentChoice: { type: 'va' as const, channelCode: 'BCA' },
      }

      // First submit
      const res1 = await createCheckout(input)
      expect(gateway.createdPayments.length).toBe(1)
      expect(paymentRepo.payments.length).toBe(1)

      // Second submit with exact same idempotencyKey and payment choice
      const res2 = await createCheckout(input)

      expect(res2.orderId).toBe(res1.orderId)
      expect(res2.orderNumber).toBe(res1.orderNumber)
      expect(res2.payment.id).toBe(res1.payment.id)
      // Gateway was NOT called a second time
      expect(gateway.createdPayments.length).toBe(1)
      expect(paymentRepo.payments.length).toBe(1)
    })

    it('compensation rollback: cancels reserved order when gateway payment fails', async () => {
      const { createCheckout, gateway, orderRepo } = setup()
      gateway.failCreate = true

      await expect(
        createCheckout({
          buyer: {
            name: 'Budi Santoso',
            phone: '081234567890',
            email: 'budi@example.com',
            addressLine: 'Jl. Melati No. 12',
            destinationId: 1234,
          },
          items: [{ variantId: '11111111-1111-1111-1111-111111111111', quantity: 1 }],
          shipping: { courier: 'jne', service: 'REG' },
          paymentChoice: { type: 'qris' },
        }),
      ).rejects.toThrow('Simulated gateway network timeout')

      // Verify compensation: order was cancelled to release stock!
      expect(orderRepo.cancelledOrders.length).toBe(1)
      expect(orderRepo.orders[0].status).toBe('cancelled')
    })

    it('compensation rollback: handles orphan payment if saving to db fails (cancels at gateway + rolls back order)', async () => {
      const { createCheckout, paymentRepo, gateway, orderRepo } = setup()
      paymentRepo.failCreate = true

      await expect(
        createCheckout({
          buyer: {
            name: 'Budi Santoso',
            phone: '081234567890',
            email: 'budi@example.com',
            addressLine: 'Jl. Melati No. 12',
            destinationId: 1234,
          },
          items: [{ variantId: '11111111-1111-1111-1111-111111111111', quantity: 1 }],
          shipping: { courier: 'jne', service: 'REG' },
          paymentChoice: { type: 'va', channelCode: 'BCA' },
        }),
      ).rejects.toThrow(OrphanPaymentError)

      // 1. Gateway cancel was called for orphan payment
      expect(gateway.cancelledPayments.length).toBe(1)
      // 2. Order was cancelled to release stock
      expect(orderRepo.cancelledOrders.length).toBe(1)
      expect(orderRepo.orders[0].status).toBe('cancelled')
    })

    it('compensation: rethrows safe error if expireOrder itself fails during rollback', async () => {
      const { createCheckout, gateway, orderRepo } = setup()
      gateway.failCreate = true
      orderRepo.failExpireOrder = true

      await expect(
        createCheckout({
          buyer: {
            name: 'Budi Santoso',
            phone: '081234567890',
            email: 'budi@example.com',
            addressLine: 'Jl. Melati No. 12',
            destinationId: 1234,
          },
          items: [{ variantId: '11111111-1111-1111-1111-111111111111', quantity: 1 }],
          shipping: { courier: 'jne', service: 'REG' },
          paymentChoice: { type: 'qris' },
        }),
      ).rejects.toThrow(ConflictError)
    })

    it('rejects VA if remaining order time is < 3600 seconds but allows QRIS', async () => {
      const { createCheckout } = setup()
      // Order expires in 30 minutes (1800s)
      const now = new Date('2026-11-17T10:00:00Z')

      const orderRepo = new InMemoryOrderRepository()
      const paymentRepo = new InMemoryPaymentRepository()
      const gateway = new FakePaymentGateway()

      const createPaymentForOrder = createCreatePaymentForOrder({
        gateway,
        repository: paymentRepo,
        siteUrl: 'https://jpsco.id',
      })

      // Mock createOrder to set expiresAt 1800s from now
      vi.spyOn(orderRepo, 'createOrderWithStockReservation').mockImplementation(async (params) => {
        const id = 'ord-stale'
        orderRepo.orders.push({
          id,
          orderNumber: 'JPS-20261117-0099',
          status: 'pending_payment',
          buyerName: params.buyer.name,
          buyerPhone: params.buyer.phone,
          buyerEmail: params.buyer.email,
          addressLine: params.buyer.address_line,
          destinationId: params.buyer.destination_id,
          destinationLabel: null,
          postalCode: null,
          note: null,
          courier: 'jne',
          courierService: 'REG',
          shippingCost: 18000,
          subtotal: 100000,
          discount: 0,
          total: 118000,
          expiresAt: new Date(now.getTime() + 1800 * 1000).toISOString(),
          paidAt: null,
          createdAt: now.toISOString(),
          updatedAt: now.toISOString(),
        })
        return id
      })

      const checkout = createCreateCheckout({
        orderRepo,
        verifyShippingOption: defaultShippingVerifier,
        createPaymentForOrder,
      })

      // VA should fail
      await expect(
        checkout(
          {
            buyer: {
              name: 'Budi',
              phone: '081234567890',
              email: 'budi@example.com',
              addressLine: 'Jl. Merdeka',
              destinationId: 10,
            },
            items: [{ variantId: 'v1', quantity: 1 }],
            shipping: { courier: 'jne', service: 'REG' },
            paymentChoice: { type: 'va', channelCode: 'BCA' },
          },
          now,
        ),
      ).rejects.toThrow(ConflictError)

      // QRIS should succeed
      const qrisResult = await checkout(
        {
          buyer: {
            name: 'Budi',
            phone: '081234567890',
            email: 'budi@example.com',
            addressLine: 'Jl. Merdeka',
            destinationId: 10,
          },
          items: [{ variantId: 'v1', quantity: 1 }],
          shipping: { courier: 'jne', service: 'REG' },
          paymentChoice: { type: 'qris' },
        },
        now,
      )

      expect(qrisResult.payment.method).toBe('qris')
    })
  })

  describe('regenerateOrderPayment and payment retry rules', () => {
    function setup() {
      const orderRepo = new InMemoryOrderRepository()
      const paymentRepo = new InMemoryPaymentRepository()
      const gateway = new FakePaymentGateway()

      const createPaymentForOrder = createCreatePaymentForOrder({
        gateway,
        repository: paymentRepo,
        siteUrl: 'https://jpsco.id',
      })

      const regenerateOrderPayment = createRegenerateOrderPayment({
        orderRepo,
        createPaymentForOrder,
      })

      return { orderRepo, paymentRepo, gateway, createPaymentForOrder, regenerateOrderPayment }
    }

    it('enforces max 5 attempts per order', async () => {
      const { orderRepo, regenerateOrderPayment, paymentRepo } = setup()

      const orderId = await orderRepo.createOrderWithStockReservation({
        buyer: {
          name: 'Ahmad',
          phone: '081234567890',
          email: 'ahmad@example.com',
          address_line: 'Jl. Mawar',
          destination_id: '123',
        },
        items: [{ variant_id: 'v1', qty: 1 }],
        shipping: { courier: 'jne', service: 'REG', cost: 10000 },
      })
      const order = (await orderRepo.findById(orderId))!

      // Perform 5 payment attempts (1 initial + 4 retries)
      for (let i = 1; i <= 5; i++) {
        const payment = await regenerateOrderPayment({
          orderNumber: order.orderNumber,
          phone: '081234567890',
          // alternate banks so it does not trigger the same-choice idempotency return
          paymentChoice: { type: 'va', channelCode: i % 2 === 0 ? 'BCA' : 'MANDIRI' },
        })
        expect(payment).toBeDefined()
      }

      expect(paymentRepo.payments.length).toBe(5)

      // 6th attempt must be rejected with ConflictError
      await expect(
        regenerateOrderPayment({
          orderNumber: order.orderNumber,
          phone: '081234567890',
          paymentChoice: { type: 'qris' },
        }),
      ).rejects.toThrow(ConflictError)
    })

    it('cancels older pending VA and assigns suffix orderNumber-attempt for retries', async () => {
      const { orderRepo, regenerateOrderPayment, gateway, paymentRepo } = setup()

      const orderId = await orderRepo.createOrderWithStockReservation({
        buyer: {
          name: 'Ahmad',
          phone: '081234567890',
          email: 'ahmad@example.com',
          address_line: 'Jl. Mawar',
          destination_id: '123',
        },
        items: [{ variant_id: 'v1', qty: 1 }],
        shipping: { courier: 'jne', service: 'REG', cost: 10000 },
      })
      const order = (await orderRepo.findById(orderId))!

      // Attempt 1: BCA VA
      await regenerateOrderPayment({
        orderNumber: order.orderNumber,
        phone: '081234567890',
        paymentChoice: { type: 'va', channelCode: 'BCA' },
      })
      expect(gateway.createdPayments[0].params.orderId).toBe(order.orderNumber)

      // Attempt 2: Mandiri VA
      await regenerateOrderPayment({
        orderNumber: order.orderNumber,
        phone: '081234567890',
        paymentChoice: { type: 'va', channelCode: 'MANDIRI' },
      })

      // Attempt 1 VA was cancelled at gateway and in repository
      expect(gateway.cancelledPayments.length).toBe(1)
      expect(paymentRepo.payments[0].status).toBe('canceled')
      // Suffix was added for second attempt
      expect(gateway.createdPayments[1].params.orderId).toBe(`${order.orderNumber}-2`)
    })
  })

  describe('getOrderForBuyer security & DTO sanitization', () => {
    function setup() {
      const orderRepo = new InMemoryOrderRepository()
      const getOrderForBuyer = createGetOrderForBuyer({ orderRepo })
      return { orderRepo, getOrderForBuyer }
    }

    it('returns exact same 404 for non-existent order or mismatched phone', async () => {
      const { orderRepo, getOrderForBuyer } = setup()

      await orderRepo.createOrderWithStockReservation({
        buyer: {
          name: 'Dewi',
          phone: '081298765432',
          email: 'dewi@example.com',
          address_line: 'Jl. Melati',
          destination_id: '500',
        },
        items: [{ variant_id: 'v1', qty: 1 }],
        shipping: { courier: 'jnt', service: 'EZ', cost: 12000 },
      })
      const order = orderRepo.orders[0]

      // Case 1: Wrong order number
      let error1: unknown
      try {
        await getOrderForBuyer('JPS-NON-EXISTENT', '081298765432')
      } catch (e) {
        error1 = e
      }

      // Case 2: Correct order number, wrong phone
      let error2: unknown
      try {
        await getOrderForBuyer(order.orderNumber, '089999999999')
      } catch (e) {
        error2 = e
      }

      expect(error1).toBeInstanceOf(NotFoundError)
      expect(error2).toBeInstanceOf(NotFoundError)
      expect((error1 as NotFoundError).statusCode).toBe(404)
      expect((error2 as NotFoundError).statusCode).toBe(404)
      expect((error1 as NotFoundError).userMessage).toBe((error2 as NotFoundError).userMessage)
    })

    it('sanitizes buyer order DTO (no provider_ref, no raw_response, no buyer phone)', async () => {
      const { orderRepo, getOrderForBuyer } = setup()

      await orderRepo.createOrderWithStockReservation({
        buyer: {
          name: 'Dewi',
          phone: '081298765432',
          email: 'dewi@example.com',
          address_line: 'Jl. Melati',
          destination_id: '500',
        },
        items: [{ variant_id: 'v1', qty: 1 }],
        shipping: { courier: 'jnt', service: 'EZ', cost: 12000 },
      })
      const order = orderRepo.orders[0]

      const dto = await getOrderForBuyer(order.orderNumber, '081298765432')

      expect(dto.orderNumber).toBe(order.orderNumber)
      expect(dto.buyerName).toBe('Dewi')
      // PII & internal gateway fields strictly omitted
      expect((dto as unknown as Record<string, unknown>).buyerPhone).toBeUndefined()
      expect((dto as unknown as Record<string, unknown>).provider_ref).toBeUndefined()
      expect((dto as unknown as Record<string, unknown>).raw_response).toBeUndefined()
      expect(dto.serverNow).toBeDefined()
    })
  })

  describe('KomercePaymentGateway adapter (fixtures)', () => {
    it('parses methods.json fixture', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => methodsFixture,
      })
      vi.stubGlobal('fetch', fetchMock)

      const gateway = new KomercePaymentGateway({
        apiKey: 'test-api-key',
        paymentEnv: 'sandbox',
      })

      const methods = await gateway.listMethods()
      expect(methods.length).toBe(5)
      expect(methods[0].type).toBe('qris')
      expect(methods[1].bankCode).toBe('BCA')

      vi.unstubAllGlobals()
    })

    it('parses create-va.json fixture', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => createVaFixture,
      })
      vi.stubGlobal('fetch', fetchMock)

      const gateway = new KomercePaymentGateway({
        apiKey: 'test-api-key',
        paymentEnv: 'sandbox',
      })

      const result = await gateway.createPayment({
        orderId: 'JPS-20260518-0001',
        paymentType: 'bank_transfer',
        channelCode: 'BCA',
        amount: 150000,
        customer: { name: 'Budi', email: 'budi@example.com', phone: '08123456789' },
        items: [{ name: 'Order JPS', quantity: 1, price: 150000 }],
        expiryDuration: 86400,
      })

      expect(result.providerPaymentId).toBe('KOM-PAY-VA-12345')
      expect(result.vaNumber).toBe('88081234567890')
      expect(result.status).toBe('pending')

      vi.unstubAllGlobals()
    })

    it('parses create-qris.json fixture', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => createQrisFixture,
      })
      vi.stubGlobal('fetch', fetchMock)

      const gateway = new KomercePaymentGateway({
        apiKey: 'test-api-key',
        paymentEnv: 'sandbox',
      })

      const result = await gateway.createPayment({
        orderId: 'JPS-20260518-0001',
        paymentType: 'qris',
        amount: 150000,
        customer: { name: 'Budi', email: 'budi@example.com', phone: '08123456789' },
        items: [{ name: 'Order JPS', quantity: 1, price: 150000 }],
      })

      expect(result.providerPaymentId).toBe('KOM-PAY-QRIS-67890')
      expect(result.qrString).toContain('00020101021226670016ID.CO.KOMERCE')
      expect(result.status).toBe('pending')

      vi.unstubAllGlobals()
    })

    it('parses status-paid.json fixture', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => statusPaidFixture,
      })
      vi.stubGlobal('fetch', fetchMock)

      const gateway = new KomercePaymentGateway({
        apiKey: 'test-api-key',
        paymentEnv: 'sandbox',
      })

      const status = await gateway.getStatus('KOM-PAY-VA-12345')
      expect(status.providerPaymentId).toBe('KOM-PAY-VA-12345')
      expect(status.status).toBe('paid')
      expect(status.amount).toBe(150000)

      vi.unstubAllGlobals()
    })

    it('parses cancel.json fixture', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => cancelFixture,
      })
      vi.stubGlobal('fetch', fetchMock)

      const gateway = new KomercePaymentGateway({
        apiKey: 'test-api-key',
        paymentEnv: 'sandbox',
      })

      await expect(gateway.cancelPayment('KOM-PAY-VA-12345', 'User cancelled')).resolves.toBeUndefined()

      vi.unstubAllGlobals()
    })

    it('handles 400 error fixture', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        json: async () => error400Fixture,
      })
      vi.stubGlobal('fetch', fetchMock)

      const gateway = new KomercePaymentGateway({
        apiKey: 'test-api-key',
        paymentEnv: 'sandbox',
      })

      await expect(
        gateway.createPayment({
          orderId: 'JPS-20260518-0001',
          paymentType: 'qris',
          amount: 5000,
          customer: { name: 'Budi', email: 'budi@example.com', phone: '08123456789' },
          items: [{ name: 'Order JPS', quantity: 1, price: 5000 }],
        }),
      ).rejects.toThrow('Amount must be at least 10000')

      vi.unstubAllGlobals()
    })
  })
})
