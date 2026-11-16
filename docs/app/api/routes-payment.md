# Payment-side route handlers (Next.js 15 App Router)

Save each block as the file named in its heading.

## app/api/payment/methods/route.ts

```ts
import { NextResponse } from 'next/server'
import { getMethods } from '@/lib/payment'

export async function GET() {
  try {
    const methods = await getMethods() // cached 1h
    return NextResponse.json({
      methods: methods.map((m) => ({
        type: m.payment_type, name: m.display_name, code: m.bank_code,
        logo: m.logo_url, min: m.min_amount, max: m.max_amount,
      })),
    })
  } catch {
    return NextResponse.json({ error: 'Metode pembayaran tidak tersedia' }, { status: 502 })
  }
}
```

## app/api/checkout/route.ts

```ts
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { supabaseAdmin, verifyShippingOption } from '@/lib/shipping'
import { ShippingError } from '@/lib/rajaongkir'
import { createPaymentForOrder, normPhone, PaymentError } from '@/lib/payment'

const Body = z.object({
  buyer: z.object({
    name: z.string().trim().min(2).max(100),
    phone: z.string().min(9).max(20),
    email: z.string().email().max(120),                  // required by the gateway
    address_line: z.string().trim().min(5).max(300),
    destination_id: z.string().regex(/^\d+$/),           // from /api/location/search
    destination_label: z.string().max(300),
    province_name: z.string().max(100),
    city_name: z.string().max(100),
    district_name: z.string().max(100),
    subdistrict_name: z.string().max(100),
    postal_code: z.string().max(10).optional(),
    note: z.string().max(300).optional(),
  }),
  items: z.array(z.object({
    variantId: z.string().uuid(), qty: z.number().int().min(1).max(50),
  })).min(1).max(50),
  voucherCode: z.string().trim().max(30).optional(),
  shipping: z.object({ courier: z.string().max(20), service: z.string().max(60) }),
  payment: z.discriminatedUnion('type', [
    z.object({ type: z.literal('qris') }),
    z.object({ type: z.literal('va'), channelCode: z.string().min(2).max(20) }),
  ]),
})

const RPC_ERRORS: Record<string, [number, string]> = {
  EMPTY_CART: [400, 'Keranjang kosong'],
  INVALID_QTY: [400, 'Jumlah tidak valid'],
  VARIANT_NOT_FOUND: [409, 'Produk tidak ditemukan'],
  PRODUCT_INACTIVE: [409, 'Produk sudah tidak tersedia'],
  OUT_OF_STOCK: [409, 'Stok tidak mencukupi, periksa keranjang'],
  VOUCHER_INVALID: [409, 'Voucher tidak valid atau sudah habis'],
  VOUCHER_MIN_PURCHASE: [409, 'Belanja belum memenuhi minimum voucher'],
}

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Data tidak valid' }, { status: 400 })
  const { buyer, items, voucherCode, shipping, payment } = parsed.data
  const db = supabaseAdmin()

  // 1. Re-price the shipping option the buyer picked. Never trust the browser.
  let option
  try {
    option = await verifyShippingOption({
      destinationId: Number(buyer.destination_id), items,
      courier: shipping.courier, service: shipping.service,
    })
  } catch (e) {
    if (e instanceof ShippingError && e.code !== 'UPSTREAM') {
      return NextResponse.json({ error: 'Opsi pengiriman tidak tersedia, pilih ulang' }, { status: 409 })
    }
    return NextResponse.json({ error: 'Ongkir sementara tidak tersedia, coba lagi' }, { status: 502 })
  }

  // 2. Create the order and reserve stock atomically.
  const { data: orderId, error } = await db.rpc('create_order', {
    p_buyer: { ...buyer, phone: normPhone(buyer.phone) },
    p_items: items.map((i) => ({ variant_id: i.variantId, qty: i.qty })),
    p_voucher_code: voucherCode || null,
    p_shipping: { courier: option.courier, service: option.service, cost: option.cost, etd: option.etd },
  })
  if (error || !orderId) {
    const key = Object.keys(RPC_ERRORS).find((k) => error?.message?.includes(k))
    if (key) return NextResponse.json({ error: RPC_ERRORS[key][1] }, { status: RPC_ERRORS[key][0] })
    console.error('create_order', error)
    return NextResponse.json({ error: 'Gagal membuat pesanan' }, { status: 500 })
  }

  // 3. Create the payment. If it fails, release the stock again.
  try {
    await createPaymentForOrder(orderId as string, payment)
  } catch (e) {
    await db.rpc('expire_order', { p_order_id: orderId, p_new_status: 'cancelled' })
    if (e instanceof PaymentError && e.code === 'MIN_AMOUNT') {
      return NextResponse.json({ error: e.message }, { status: 422 })
    }
    console.error('checkout payment', e)
    return NextResponse.json({ error: 'Pembayaran gagal dibuat, coba lagi' }, { status: 502 })
  }

  const { data: order } = await db.from('orders').select('order_number').eq('id', orderId).single()
  return NextResponse.json({ orderNumber: order!.order_number })
}
```

## app/api/webhooks/payment/route.ts

```ts
import crypto from 'node:crypto'
import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/shipping'
import { applyGatewayStatus, verifyCallbackSignature } from '@/lib/payment'

export const runtime = 'nodejs' // needs node:crypto

export async function POST(req: Request) {
  const raw = await req.text() // RAW body: the signature is over these exact bytes
  if (!verifyCallbackSignature(raw, req.headers.get('x-callback-api-key'))) {
    return NextResponse.json({ error: 'invalid signature' }, { status: 401 })
  }

  let payload: any
  try { payload = JSON.parse(raw) } catch { return NextResponse.json({ error: 'bad json' }, { status: 400 }) }

  const db = supabaseAdmin()
  const eventId = crypto.createHash('sha256').update(raw).digest('hex') // no event id documented

  const { error: insertErr } = await db
    .from('webhook_events').insert({ provider: 'komerce', event_id: eventId, payload })
  if (insertErr) {
    if (insertErr.code !== '23505') {
      console.error('webhook insert', insertErr)
      return NextResponse.json({ error: 'storage error' }, { status: 500 })
    }
    // Seen before. Skip only if it was fully processed; otherwise retry it.
    const { data: prev } = await db.from('webhook_events').select('processed_at')
      .eq('provider', 'komerce').eq('event_id', eventId).single()
    if (prev?.processed_at) return NextResponse.json({ ok: true, duplicate: true })
  }

  // The payload shape is undocumented. Only the payment id is read from it.
  const paymentId: string | undefined =
    payload?.payment_id ?? payload?.data?.payment_id ?? payload?.paymentId
  if (!paymentId) {
    console.error('webhook without payment_id', raw)
    await db.from('webhook_events').update({ error: 'NO_PAYMENT_ID' })
      .eq('provider', 'komerce').eq('event_id', eventId)
    return NextResponse.json({ ok: true }) // 200: retrying cannot fix it. The reconcile job covers it.
  }

  try {
    // The status API is the source of truth, not the callback body.
    await applyGatewayStatus(paymentId, { fresh: true })
    await db.from('webhook_events').update({ processed_at: new Date().toISOString(), error: null })
      .eq('provider', 'komerce').eq('event_id', eventId)
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    await db.from('webhook_events').update({ error: String(e?.message ?? e).slice(0, 500) })
      .eq('provider', 'komerce').eq('event_id', eventId)
    return NextResponse.json({ error: 'processing failed' }, { status: 500 }) // let the gateway retry
  }
}
```

## app/api/orders/[number]/route.ts  (order page / tracking)

```ts
import { NextResponse } from 'next/server'
import { getOrderForBuyer } from '@/lib/payment'

export async function GET(req: Request, { params }: { params: Promise<{ number: string }> }) {
  const { number } = await params
  const phone = new URL(req.url).searchParams.get('phone') ?? ''
  const order = phone ? await getOrderForBuyer(number, phone) : null
  if (!order) return NextResponse.json({ error: 'Pesanan tidak ditemukan' }, { status: 404 })
  return NextResponse.json({ order })
}
```

## app/api/orders/[number]/sync/route.ts  ("Cek status pembayaran" button)

```ts
import { NextResponse } from 'next/server'
import { applyGatewayStatus, getOrderForBuyer } from '@/lib/payment'

export async function POST(req: Request, { params }: { params: Promise<{ number: string }> }) {
  const { number } = await params
  const { phone } = (await req.json().catch(() => ({}))) as { phone?: string }
  // internal read: includes provider_ref, which the buyer never sees
  const internal = phone ? await getOrderForBuyer(number, phone, { internal: true }) : null
  if (!internal) return NextResponse.json({ error: 'Pesanan tidak ditemukan' }, { status: 404 })

  for (const p of internal.payments.filter((x: any) => x.status === 'pending' && x.provider_ref)) {
    try { await applyGatewayStatus(p.provider_ref) } catch (e) { console.error('sync', e) }
  }
  return NextResponse.json({ order: await getOrderForBuyer(number, phone!) })
}
```

## app/api/orders/[number]/pay/route.ts  (new QRIS after the 5-minute expiry, or switch method)

```ts
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createPaymentForOrder, getOrderForBuyer, PaymentError } from '@/lib/payment'
import { supabaseAdmin } from '@/lib/shipping'

const Body = z.object({
  phone: z.string().min(9).max(20),
  payment: z.discriminatedUnion('type', [
    z.object({ type: z.literal('qris') }),
    z.object({ type: z.literal('va'), channelCode: z.string().min(2).max(20) }),
  ]),
})

export async function POST(req: Request, { params }: { params: Promise<{ number: string }> }) {
  const { number } = await params
  const parsed = Body.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Data tidak valid' }, { status: 400 })

  const order = await getOrderForBuyer(number, parsed.data.phone)
  if (!order) return NextResponse.json({ error: 'Pesanan tidak ditemukan' }, { status: 404 })

  const { data: row } = await supabaseAdmin().from('orders').select('id').eq('order_number', number).single()
  try {
    await createPaymentForOrder(row!.id, parsed.data.payment)
    return NextResponse.json({ order: await getOrderForBuyer(number, parsed.data.phone) })
  } catch (e) {
    if (e instanceof PaymentError && e.code !== 'UPSTREAM') {
      return NextResponse.json({ error: e.message }, { status: 422 })
    }
    return NextResponse.json({ error: 'Pembayaran gagal dibuat, coba lagi' }, { status: 502 })
  }
}
```

## app/api/cron/reconcile/route.ts  (lost-callback safety net; Vercel Cron every 5 min)

```ts
import { NextResponse } from 'next/server'
import { reconcilePending } from '@/lib/payment'

export async function GET(req: Request) {
  if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }
  return NextResponse.json({ changed: await reconcilePending() })
}
```

## Env (complete list)

```
NEXT_PUBLIC_SITE_URL=https://your-domain.com     # https + public, or the gateway callback is skipped
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=                       # server only

RAJAONGKIR_SHIPPING_KEY=                         # "Shipping Cost" key
RAJAONGKIR_ORIGIN_ID=
SHIPPING_MODE=mock                               # remove for real calls

RAJAONGKIR_PAYMENT_KEY=                          # "Payment API" key (sandbox key while testing)
PAYMENT_ENV=sandbox                              # or production
PAYMENT_CALLBACK_API_KEY=                        # a long random string YOU generate (openssl rand -hex 32)
CRON_SECRET=
```
