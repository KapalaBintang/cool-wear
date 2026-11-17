import 'server-only'
import { UpstreamError } from '@/shared/errors'
import type { PaymentGateway, GatewayCreatePaymentResult, GatewayPaymentStatus } from '../application/ports'
import type { PaymentMethod, PaymentStatus } from '../domain/types'
import {
  KomerceCancelResponseSchema,
  KomerceCreatePaymentResponseSchema,
  KomerceMethodsResponseSchema,
  KomerceStatusPaymentResponseSchema,
} from './komerce-schemas'

export const CALLBACK_KEY_FIELD = 'callback_API_KEY'

export interface KomercePaymentGatewayConfig {
  apiKey: string
  paymentEnv: 'sandbox' | 'production'
}

function normalizeStatus(raw: string): PaymentStatus {
  const upper = raw.toUpperCase()
  switch (upper) {
    case 'PAID':
      return 'paid'
    case 'EXPIRED':
      return 'expired'
    case 'CANCELED':
      return 'canceled'
    case 'PENDING':
    default:
      return 'pending'
  }
}

export class KomercePaymentGateway implements PaymentGateway {
  private readonly baseUrl: string
  private readonly apiKey: string

  constructor(config: KomercePaymentGatewayConfig) {
    this.baseUrl =
      config.paymentEnv === 'production'
        ? 'https://api.collaborator.komerce.id/user'
        : 'https://api-sandbox.collaborator.komerce.id/user'
    this.apiKey = config.apiKey
  }

  private async request<T>(
    path: string,
    init?: { method?: 'GET' | 'POST'; body?: unknown },
  ): Promise<unknown> {
    if (!this.apiKey) {
      throw new UpstreamError(
        'RAJAONGKIR_PAYMENT_KEY is not configured',
        'Konfigurasi gateway pembayaran belum lengkap.',
      )
    }

    let res: Response
    try {
      res = await fetch(`${this.baseUrl}${path}`, {
        method: init?.method ?? 'GET',
        headers: {
          'x-api-key': this.apiKey,
          'Content-Type': 'application/json',
          'User-Agent': 'jpsco-store/1.0',
        },
        body: init?.body ? JSON.stringify(init.body) : undefined,
        signal: AbortSignal.timeout(15_000), // Komerce create takes 2-5s per docs
        cache: 'no-store',
      })
    } catch (fetchError) {
      throw new UpstreamError(
        `Komerce gateway unreachable: ${String(fetchError)}`,
        'Layanan pembayaran sedang tidak dapat dihubungi. Silakan coba beberapa saat lagi.',
        fetchError,
      )
    }

    const json = await res.json().catch(() => null)

    if (!res.ok) {
      const errorMessage =
        (json as { meta?: { message?: string } })?.meta?.message ??
        `Payment gateway error (${res.status})`
      throw new UpstreamError(
        errorMessage,
        'Terjadi kendala saat memproses pembayaran ke penyedia layanan.',
        json,
      )
    }

    return json
  }

  async listMethods(): Promise<PaymentMethod[]> {
    const raw = await this.request('/api/v1/user/methods')
    const parsed = KomerceMethodsResponseSchema.safeParse(raw)

    if (!parsed.success) {
      throw new UpstreamError(
        'Invalid methods response schema from Komerce',
        'Gagal membaca daftar metode pembayaran.',
        parsed.error.issues,
      )
    }

    return parsed.data.data.map((item) => ({
      type: item.payment_type,
      displayName: item.display_name,
      bankCode: item.bank_code || undefined,
      logoUrl: item.logo_url || undefined,
      minAmount: item.min_amount,
      maxAmount: item.max_amount,
    }))
  }

  async createPayment(params: {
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
  }): Promise<GatewayCreatePaymentResult> {
    const payload: Record<string, unknown> = {
      order_id: params.orderId,
      payment_type: params.paymentType,
      amount: params.amount,
      customer: {
        name: params.customer.name,
        email: params.customer.email,
        phone: params.customer.phone,
      },
      items: params.items,
    }

    if (params.paymentType === 'bank_transfer' && params.channelCode) {
      payload.channel_code = params.channelCode
    }

    if (params.expiryDuration !== undefined) {
      payload.expiry_duration = params.expiryDuration
    }

    if (params.callbackUrl && params.callbackApiKey) {
      payload.callback_url = params.callbackUrl
      payload[CALLBACK_KEY_FIELD] = params.callbackApiKey
    }

    const raw = await this.request('/api/v1/user/payment/create', {
      method: 'POST',
      body: payload,
    })

    const parsed = KomerceCreatePaymentResponseSchema.safeParse(raw)
    if (!parsed.success) {
      throw new UpstreamError(
        'Invalid payment creation response schema from Komerce',
        'Gagal memproses pembuatan tagihan pembayaran.',
        parsed.error.issues,
      )
    }

    const data = parsed.data.data
    let expiredAtIso: string | null = null
    if (data.expired_at) {
      const parsedTime = Date.parse(data.expired_at)
      if (!Number.isNaN(parsedTime)) {
        expiredAtIso = new Date(parsedTime).toISOString()
      }
    }

    return {
      providerPaymentId: data.payment_id,
      paymentUrl: data.payment_url ?? null,
      vaNumber: data.va_number ?? null,
      bankCode: data.bank_code ?? null,
      qrString: data.qr_string ?? null,
      amount: data.amount,
      status: normalizeStatus(data.status),
      expiredAt: expiredAtIso,
      rawResponse: raw,
    }
  }

  async getStatus(providerPaymentId: string): Promise<GatewayPaymentStatus> {
    const raw = await this.request(
      `/api/v1/user/payment/status/${encodeURIComponent(providerPaymentId)}`,
    )
    const parsed = KomerceStatusPaymentResponseSchema.safeParse(raw)

    if (!parsed.success) {
      throw new UpstreamError(
        'Invalid status response schema from Komerce',
        'Gagal memeriksa status pembayaran.',
        parsed.error.issues,
      )
    }

    const data = parsed.data.data
    return {
      providerPaymentId: data.payment_id,
      orderId: data.order_id ?? null,
      amount: data.amount,
      status: normalizeStatus(data.status),
      paidAt: data.paid_at ?? null,
      rawResponse: raw,
    }
  }

  async cancelPayment(providerPaymentId: string, reason: string): Promise<void> {
    const raw = await this.request('/api/v1/user/payment/cancel', {
      method: 'POST',
      body: {
        payment_id: providerPaymentId,
        reason,
      },
    })
    KomerceCancelResponseSchema.parse(raw)
  }
}
