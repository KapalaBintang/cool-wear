import type { PaymentRepository } from '@/modules/payments/application/ports'
import type { PaymentRecord, PaymentStatus } from '@/modules/payments/domain/types'

export class InMemoryPaymentRepository implements PaymentRepository {
  payments: PaymentRecord[] = []
  failCreate = false

  async findByOrderId(orderId: string): Promise<PaymentRecord[]> {
    return this.payments.filter((p) => p.orderId === orderId)
  }

  async findLatestByOrderId(orderId: string): Promise<PaymentRecord | null> {
    const list = this.payments.filter((p) => p.orderId === orderId)
    if (list.length === 0) return null
    return list[list.length - 1]
  }

  async findById(id: string): Promise<PaymentRecord | null> {
    return this.payments.find((p) => p.id === id) ?? null
  }

  async findByProviderRef(providerRef: string): Promise<PaymentRecord | null> {
    return this.payments.find((p) => p.providerRef === providerRef) ?? null
  }

  async create(params: {
    orderId: string
    provider: string
    method: string
    providerRef: string
    amount: number
    status: PaymentStatus
    vaNumber?: string | null
    qrString?: string | null
    paymentUrl?: string | null
    expiresAt?: string | null
    rawResponse?: unknown
  }): Promise<PaymentRecord> {
    if (this.failCreate) {
      throw new Error('Database write error: connection reset')
    }

    const record: PaymentRecord = {
      id: `pay-${this.payments.length + 1}`,
      orderId: params.orderId,
      provider: params.provider,
      method: params.method,
      providerRef: params.providerRef,
      amount: params.amount,
      status: params.status,
      vaNumber: params.vaNumber ?? null,
      qrString: params.qrString ?? null,
      paymentUrl: params.paymentUrl ?? null,
      expiresAt: params.expiresAt ?? null,
      createdAt: new Date().toISOString(),
      paidAt: null,
    }

    this.payments.push(record)
    return record
  }

  async findPending(limit: number): Promise<PaymentRecord[]> {
    return this.payments
      .filter((p) => p.status === 'pending')
      .sort((a, b) => {
        const timeA = a.lastCheckedAt ? new Date(a.lastCheckedAt).getTime() : 0
        const timeB = b.lastCheckedAt ? new Date(b.lastCheckedAt).getTime() : 0
        return timeA - timeB
      })
      .slice(0, limit)
  }

  async touchLastChecked(id: string, at?: Date): Promise<void> {
    const found = this.payments.find((p) => p.id === id)
    if (found) {
      found.lastCheckedAt = (at ?? new Date()).toISOString()
    }
  }

  async updateStatus(
    id: string,
    status: PaymentStatus,
    meta?: {
      paidAt?: string | null
      rawResponse?: unknown
      needsManualRefund?: boolean
      lastCheckedAt?: string | null
    },
  ): Promise<void> {
    const found = this.payments.find((p) => p.id === id)
    if (found) {
      found.status = status
      if (meta?.paidAt !== undefined) found.paidAt = meta.paidAt
      if (meta?.needsManualRefund !== undefined) found.needsManualRefund = meta.needsManualRefund
      if (meta?.lastCheckedAt !== undefined) found.lastCheckedAt = meta.lastCheckedAt
    }
  }
}
