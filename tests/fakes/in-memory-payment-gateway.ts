import type {
  PaymentGateway,
  GatewayCreatePaymentResult,
  GatewayPaymentStatus,
} from '@/modules/payments/application/ports'
import type { PaymentMethod } from '@/modules/payments/domain/types'

export class FakePaymentGateway implements PaymentGateway {
  methods: PaymentMethod[] = [
    { type: 'qris', displayName: 'QRIS', minAmount: 10000, maxAmount: 10000000 },
    { type: 'va', displayName: 'BCA Virtual Account', bankCode: 'BCA', minAmount: 10000, maxAmount: 50000000 },
    { type: 'va', displayName: 'Mandiri Virtual Account', bankCode: 'MANDIRI', minAmount: 10000, maxAmount: 50000000 },
  ]

  createdPayments: Array<{
    params: Parameters<PaymentGateway['createPayment']>[0]
    result: GatewayCreatePaymentResult
  }> = []

  cancelledPayments: Array<{ providerPaymentId: string; reason: string }> = []
  failCreate = false
  failCancel = false
  rateLimitStatus = false
  statusOverrides: Map<string, GatewayPaymentStatus> = new Map()
  statusQueue: Map<string, GatewayPaymentStatus[]> = new Map()

  async listMethods(): Promise<PaymentMethod[]> {
    return this.methods
  }

  async createPayment(
    params: Parameters<PaymentGateway['createPayment']>[0],
  ): Promise<GatewayCreatePaymentResult> {
    if (this.failCreate) {
      throw new Error('Simulated gateway network timeout')
    }

    const providerPaymentId = `KOM-GW-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`
    const isQris = params.paymentType === 'qris'

    const result: GatewayCreatePaymentResult = {
      providerPaymentId,
      amount: params.amount,
      status: 'pending',
      paymentUrl: `https://sandbox.komerce.id/pay/${providerPaymentId}`,
      vaNumber: isQris ? null : `8808${Math.floor(Math.random() * 1000000000)}`,
      qrString: isQris ? '00020101021226670016ID.CO.KOMERCE' : null,
      expiredAt: isQris
        ? new Date(Date.now() + 300 * 1000).toISOString()
        : new Date(Date.now() + (params.expiryDuration ?? 86400) * 1000).toISOString(),
    }

    this.createdPayments.push({ params, result })
    return result
  }

  async getStatus(providerPaymentId: string): Promise<GatewayPaymentStatus> {
    if (this.rateLimitStatus) {
      throw new Error('HTTP 429: Too Many Requests - 1 request per 3 seconds rate limit exceeded')
    }

    const queue = this.statusQueue.get(providerPaymentId)
    if (queue && queue.length > 0) {
      return queue.shift()!
    }

    const override = this.statusOverrides.get(providerPaymentId)
    if (override) {
      return override
    }

    const existing = this.createdPayments.find((p) => p.result.providerPaymentId === providerPaymentId)
    return {
      providerPaymentId,
      orderId: existing?.params.orderId ?? null,
      amount: existing?.result.amount ?? 150000,
      status: existing?.result.status ?? 'pending',
      paidAt: null,
    }
  }

  async cancelPayment(providerPaymentId: string, reason: string): Promise<void> {
    if (this.failCancel) {
      throw new Error('Simulated cancel failure at gateway')
    }
    this.cancelledPayments.push({ providerPaymentId, reason })
  }
}
