// lib/payment.ts  (SERVER ONLY)
import 'server-only'
import crypto from 'node:crypto'
import { supabaseAdmin } from './shipping'
import { cached } from './rajaongkir'

export class PaymentError extends Error {
  constructor(
    message: string,
    public code: 'MIN_AMOUNT' | 'INVALID' | 'NOT_PAYABLE' | 'UPSTREAM',
  ) {
    super(message)
  }
}

const BASE = () =>
  process.env.PAYMENT_ENV === 'production'
    ? 'https://api.collaborator.komerce.id/user'
    : 'https://api-sandbox.collaborator.komerce.id/user'

// The docs spell this field two ways: "callback_api_key" (curl) and
// "callback_API_KEY" (JSON examples + validation rules). If create fails
// complaining about it, swap the casing here.
const CALLBACK_KEY_FIELD = 'callback_API_KEY'

type GatewayPayment = {
  payment_id: string
  order_id?: string
  payment_url?: string
  va_number?: string
  bank_code?: string
  qr_string?: string
  amount: number
  status: 'PENDING' | 'PAID' | 'EXPIRED' | 'CANCELED'
  expired_at?: string
}

export type Method = {
  payment_type: 'va' | 'qris'
  display_name: string
  bank_code: string
  logo_url: string
  min_amount: number
  max_amount: number
}

export type PayChoice = { type: 'qris' } | { type: 'va'; channelCode: string }

// ---------------------------------------------------------------- gateway
async function gateway<T>(path: string, init?: { method?: 'GET' | 'POST'; body?: unknown }): Promise<T> {
  // Use the key labelled "Payment API" in the dashboard. It is NOT the Shipping Cost key.
  const key = process.env.RAJAONGKIR_PAYMENT_KEY
  if (!key) throw new PaymentError('RAJAONGKIR_PAYMENT_KEY is not set', 'UPSTREAM')

  let res: Response
  try {
    res = await fetch(`${BASE()}${path}`, {
      method: init?.method ?? 'GET',
      headers: { 'x-api-key': key, 'Content-Type': 'application/json' },
      body: init?.body ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(15_000), // docs: create takes 2-5s
      cache: 'no-store',
    })
  } catch {
    throw new PaymentError('Payment provider unreachable', 'UPSTREAM')
  }
  const json = await res.json().catch(() => null)
  if (!res.ok || json?.meta?.code !== 200) {
    throw new PaymentError(json?.meta?.message ?? `Payment provider error (${res.status})`, 'UPSTREAM')
  }
  return json.data as T
}

export const getMethods = () =>
  cached('pay:methods', 60 * 60_000, () => gateway<Method[]>('/api/v1/user/methods'))

// Docs: status is rate limited to 1 request / 3s / payment_id.
// Buyer-triggered checks use a 3s cache; the webhook bypasses it.
const fetchStatus = (id: string, fresh: boolean) => {
  const run = () => gateway<GatewayPayment>(`/api/v1/user/payment/status/${encodeURIComponent(id)}`)
  return fresh ? run() : cached(`pay:status:${id}`, 3_000, run)
}

async function cancelAtGateway(paymentRef: string, rowId: string, reason: string) {
  try {
    await gateway('/api/v1/user/payment/cancel', {
      method: 'POST',
      body: { payment_id: paymentRef, reason },
    })
    await supabaseAdmin().from('payments').update({ status: 'canceled' }).eq('id', rowId).eq('status', 'pending')
  } catch (e) {
    // Best effort. If it fails and the buyer pays the old VA anyway,
    // applyGatewayStatus flags it for manual refund.
    console.error('cancelAtGateway failed', paymentRef, e)
  }
}

// ---------------------------------------------------------------- create
export async function createPaymentForOrder(orderId: string, choice: PayChoice) {
  const db = supabaseAdmin()
  const { data: order } = await db
    .from('orders')
    .select('id, order_number, status, total, expires_at, buyer_name, buyer_phone, buyer_email')
    .eq('id', orderId)
    .single()

  if (!order || order.status !== 'pending_payment' || new Date(order.expires_at) <= new Date()) {
    throw new PaymentError('Order tidak bisa dibayar lagi', 'NOT_PAYABLE')
  }
  // The gateway requires a valid email. Make email required in checkout.
  if (!order.buyer_email) throw new PaymentError('Email wajib diisi', 'INVALID')

  const methods = await getMethods()
  const method = methods.find((m) =>
    choice.type === 'qris'
      ? m.payment_type === 'qris'
      : m.payment_type === 'va' && m.bank_code === choice.channelCode.toUpperCase(),
  )
  if (!method) throw new PaymentError('Metode pembayaran tidak tersedia', 'INVALID')
  if (order.total < method.min_amount) {
    throw new PaymentError(`Minimal pembayaran Rp${method.min_amount.toLocaleString('id-ID')}`, 'MIN_AMOUNT')
  }
  if (order.total > method.max_amount) throw new PaymentError('Nominal melebihi batas metode ini', 'INVALID')

  // Earlier attempts: a VA must be cancelled before issuing another one.
  const { data: prev } = await db.from('payments').select('id, provider_ref, method, status').eq('order_id', orderId)
  const attempt = (prev?.length ?? 0) + 1
  for (const p of prev ?? []) {
    if (p.status === 'pending' && p.method.startsWith('va_') && p.provider_ref) {
      await cancelAtGateway(p.provider_ref, p.id, 'Metode pembayaran diganti')
    }
  }

  const secondsLeft = Math.floor((new Date(order.expires_at).getTime() - Date.now()) / 1000)
  if (choice.type === 'va' && secondsLeft < 3600) {
    // Docs: VA expiry is at least 1 hour, which would outlive the order.
    throw new PaymentError('Order hampir kedaluwarsa, gunakan QRIS atau buat pesanan baru', 'NOT_PAYABLE')
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? ''
  const callbackKey = process.env.PAYMENT_CALLBACK_API_KEY
  // The gateway cannot reach localhost. Without a public https URL we skip the
  // callback and rely on the status-sync button + reconcile job.
  const useCallback = siteUrl.startsWith('https://') && !siteUrl.includes('localhost') && !!callbackKey

  const body: Record<string, unknown> = {
    // Docs do not say whether order_id must be unique per payment. Retries get a suffix.
    order_id: attempt === 1 ? order.order_number : `${order.order_number}-${attempt}`,
    payment_type: choice.type === 'qris' ? 'qris' : 'bank_transfer',
    amount: order.total,
    customer: { name: order.buyer_name, email: order.buyer_email, phone: order.buyer_phone },
    // One line equal to the total, so items always sum to amount
    // (shipping and discount are inside the total).
    items: [{ name: `Pesanan ${order.order_number}`, quantity: 1, price: order.total }],
  }
  if (choice.type === 'va') {
    body.channel_code = method.bank_code
    body.expiry_duration = secondsLeft // aligns the VA with the order's expiry
  }
  if (useCallback) {
    body.callback_url = `${siteUrl}/api/webhooks/payment`
    body[CALLBACK_KEY_FIELD] = callbackKey
  }

  const g = await gateway<GatewayPayment>('/api/v1/user/payment/create', { method: 'POST', body })

  const expiresAt = g.expired_at && !Number.isNaN(Date.parse(g.expired_at)) ? new Date(g.expired_at).toISOString() : null
  const { data: row, error } = await db
    .from('payments')
    .insert({
      order_id: orderId,
      provider: 'komerce',
      method: choice.type === 'qris' ? 'qris' : `va_${method.bank_code.toLowerCase()}`,
      provider_ref: g.payment_id,
      amount: order.total,
      status: 'pending',
      va_number: g.va_number ?? null,
      qr_string: g.qr_string ?? null,
      payment_url: g.payment_url ?? null,
      expires_at: expiresAt,
      raw_response: g,
    })
    .select('*')
    .single()

  if (error) {
    console.error('ORPHAN gateway payment (created at provider, not saved):', g.payment_id, error)
    throw new PaymentError('Gagal menyimpan pembayaran', 'UPSTREAM')
  }
  return row
}

// ---------------------------------------------------------------- callback
// HMAC-SHA256 of the RAW body with our callback key, compared to header
// X-Callback-Api-Key. The docs do not say hex or base64, so both are accepted
// (same MAC, different encoding). Pin one after you see a real callback.
export function verifyCallbackSignature(rawBody: string, header: string | null): boolean {
  const secret = process.env.PAYMENT_CALLBACK_API_KEY
  if (!secret || !header) return false
  const mac = crypto.createHmac('sha256', secret).update(rawBody, 'utf8').digest()
  const given = header.trim().replace(/^sha256=/i, '')
  const eq = (a: string, b: string) =>
    a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b))
  return eq(mac.toString('hex'), given.toLowerCase()) || eq(mac.toString('base64'), given)
}

// ---------------------------------------------------------------- reconcile
// Single place where a payment can turn an order into "paid".
// The callback payload shape is NOT documented, so we never trust it:
// we only take the payment id from it and ask the status API.
export async function applyGatewayStatus(paymentRef: string, opts: { fresh?: boolean } = {}) {
  const db = supabaseAdmin()
  const { data: pay } = await db
    .from('payments')
    .select('id, order_id, amount, status, orders(order_number, status)')
    .eq('provider', 'komerce')
    .eq('provider_ref', paymentRef)
    .maybeSingle()
  if (!pay) throw new PaymentError('Unknown payment', 'INVALID')
  const order = pay.orders as unknown as { order_number: string; status: string }

  const g = await fetchStatus(paymentRef, !!opts.fresh)

  if (g.order_id && g.order_id !== order.order_number && !g.order_id.startsWith(`${order.order_number}-`)) {
    throw new PaymentError('Order id mismatch', 'INVALID')
  }

  const flagForRefund = () =>
    db.from('payments')
      .update({ status: 'paid', paid_at: new Date().toISOString(), needs_manual_refund: true, raw_response: g })
      .eq('id', pay.id)

  if (g.status === 'PAID') {
    if (pay.status === 'paid') return 'paid'
    if (g.amount !== pay.amount) throw new PaymentError('Amount mismatch', 'INVALID')

    const alreadyPaid = ['paid', 'processing', 'shipped', 'completed'].includes(order.status)
    if (alreadyPaid) {
      await flagForRefund() // buyer paid twice (e.g. old VA stayed active)
      return 'paid'
    }
    const { data: ok, error } = await db.rpc('mark_order_paid', {
      p_order_id: pay.order_id,
      p_amount: g.amount,
      p_payment_id: pay.id,
    })
    if (error) throw new PaymentError(error.message, 'INVALID')
    if (!ok) {
      await flagForRefund() // money arrived for an expired/cancelled order
      return 'paid'
    }
    await db.from('payments').update({ raw_response: g }).eq('id', pay.id)

    // Close any other open VA of this order so it cannot be paid twice.
    const { data: others } = await db
      .from('payments').select('id, provider_ref, method')
      .eq('order_id', pay.order_id).eq('status', 'pending').neq('id', pay.id)
    for (const o of others ?? []) {
      if (o.method.startsWith('va_') && o.provider_ref) await cancelAtGateway(o.provider_ref, o.id, 'Order sudah dibayar')
    }
    return 'paid'
  }

  if (g.status === 'EXPIRED' || g.status === 'CANCELED') {
    await db.from('payments')
      .update({ status: g.status === 'EXPIRED' ? 'expired' : 'canceled' })
      .eq('id', pay.id).eq('status', 'pending')
  }
  return g.status.toLowerCase()
}

// Safety net for lost callbacks. Call from a cron route every few minutes.
export async function reconcilePending(limit = 20) {
  const since = new Date(Date.now() - 25 * 3600_000).toISOString()
  const { data } = await supabaseAdmin()
    .from('payments').select('provider_ref')
    .eq('provider', 'komerce').eq('status', 'pending')
    .not('provider_ref', 'is', null).gte('created_at', since)
    .order('created_at').limit(limit)
  let changed = 0
  for (const p of data ?? []) {
    try {
      if ((await applyGatewayStatus(p.provider_ref!, { fresh: true })) !== 'pending') changed++
    } catch (e) {
      console.error('reconcile', p.provider_ref, e)
    }
  }
  return changed
}

// ---------------------------------------------------------------- orders (buyer view)
export const normPhone = (p: string) => {
  const d = p.replace(/\D/g, '')
  return d.startsWith('62') ? '0' + d.slice(2) : d.startsWith('8') ? '0' + d : d
}

// Order number + phone is the "password". Same null for both failures.
export async function getOrderForBuyer(orderNumber: string, phone: string, opts: { internal?: boolean } = {}) {
  const { data } = await supabaseAdmin()
    .from('orders')
    .select(`order_number, status, buyer_name, buyer_phone, destination_label, address_line,
             courier, courier_service, shipping_etd, shipping_cost, tracking_number,
             subtotal, discount, total, expires_at, paid_at, created_at,
             order_items(product_name, size, color, unit_price, qty),
             payments(id, provider_ref, method, status, va_number, qr_string, payment_url, expires_at, created_at),
             order_status_history(status, created_at)`)
    .eq('order_number', orderNumber)
    .maybeSingle()
  if (!data || normPhone(data.buyer_phone) !== normPhone(phone)) return null
  const { buyer_phone: _omit, ...safe } = data
  if (!opts.internal) {
    // provider_ref stays server-side; the buyer never needs it
    safe.payments = safe.payments.map(({ provider_ref: _ref, ...p }: any) => p)
  }
  return safe
}
