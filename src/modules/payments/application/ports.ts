import type { PaymentMethod, PaymentRecord, PaymentStatus } from '../domain/types'

export interface GatewayCreatePaymentResult {
  providerPaymentId: string
  paymentUrl?: string | null
  vaNumber?: string | null
  bankCode?: string | null
  qrString?: string | null
  amount: number
  status: PaymentStatus
  expiredAt?: string | null
  rawResponse?: unknown
}

export interface GatewayPaymentStatus {
  providerPaymentId: string
  orderId?: string | null
  amount: number
  status: PaymentStatus
  paidAt?: string | null
  rawResponse?: unknown
}

export interface PaymentGateway {
  listMethods(): Promise<PaymentMethod[]>
  createPayment(params: {
    orderId: string
    paymentType: 'bank_transfer' | 'qris'
    channelCode?: string
    amount: number
    customer: {
      name: string
      email: string
      phone: string
    }
    items: Array<{
      name: string
      quantity: number
      price: number
    }>
    expiryDuration?: number
    callbackUrl?: string
    callbackApiKey?: string
  }): Promise<GatewayCreatePaymentResult>
  getStatus(providerPaymentId: string): Promise<GatewayPaymentStatus>
  cancelPayment(providerPaymentId: string, reason: string): Promise<void>
}

export interface PaymentRepository {
  findByOrderId(orderId: string): Promise<PaymentRecord[]>
  findLatestByOrderId(orderId: string): Promise<PaymentRecord | null>
  findById(id: string): Promise<PaymentRecord | null>
  findByProviderRef(providerRef: string): Promise<PaymentRecord | null>
  findPending(limit: number): Promise<PaymentRecord[]>
  create(params: {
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
  }): Promise<PaymentRecord>
  updateStatus(
    id: string,
    status: PaymentStatus,
    meta?: {
      paidAt?: string | null
      rawResponse?: unknown
      needsManualRefund?: boolean
      lastCheckedAt?: string | null
    },
  ): Promise<void>
  touchLastChecked(id: string, at?: Date): Promise<void>
}

export interface OrderState {
  id: string
  orderNumber: string
  status: string
  total: number
  expiresAt: string
}

export interface OrderSettlement {
  getOrderState(orderId: string): Promise<OrderState | null>
  markPaid(orderId: string, amount: number, paymentId: string): Promise<boolean>
}

export interface WebhookEventRecord {
  id: number
  provider: string
  eventId: string
  payload: unknown
  receivedAt: string
  processedAt: string | null
  error: string | null
}

export interface WebhookEventRepository {
  recordEvent(
    eventId: string,
    provider: string,
    payload: unknown,
  ): Promise<{ isDuplicate: boolean; event: WebhookEventRecord }>
  markProcessed(eventId: string): Promise<void>
  markError(eventId: string, error: string): Promise<void>
}

export type { Cache } from '@/shared/ports/cache'
