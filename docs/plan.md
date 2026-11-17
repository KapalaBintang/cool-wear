# JPSCO Backend Integration Plan

> [!NOTE]
> Produced in accordance with **AGENTS.md**, the reference materials in `docs/` (`docs/jpsco-schema.sql`, `docs/app/api/routes.md`, `docs/app/api/routes-payment.md`, `docs/lib/rajaongkir.ts`, `docs/lib/shipping.ts`, `docs/lib/payment.ts`), and the user's review decisions and corrections.
> No application code has been written. Awaiting final user confirmation before commencing Stage 0.

---

## 1. Inventory of the Existing Frontend

### 1.1 Pages & Routes (Next.js App Router)
The frontend currently resides in root-level directories (`app/`, `components/`, `lib/`).

| Route | File Path | Rendered Component & Data Flow |
|---|---|---|
| `/` | `app/page.tsx` | `<Storefront />` (`components/storefront.tsx`). Directly imports mock `products` from `@/lib/mock-data`. |
| `/produk` | `app/produk/page.tsx` | `<ProductCatalog />` (`components/product-catalog.tsx`). Filters and sorts in-memory `products` from `@/lib/mock-data`. |
| `/produk/[slug]` | `app/produk/[slug]/page.tsx` | Server component. Reads slug from params, searches mock `products`, renders `<ProductDetail product={product} />` (`components/product-detail.tsx`). Calls `notFound()` if slug does not exist in mock array. |
| `/keranjang` | `app/keranjang/page.tsx` | `<CartPage />` (`components/cart-surfaces.tsx`). Uses `useCart()` context. Hardcoded client voucher validation (`JPSCO10`, `HEMAT20K`). |
| `/checkout` | `app/checkout/page.tsx` | `<CheckoutFlow />` (`components/checkout-flow.tsx`). Multi-step checkout form with react-hook-form + zod, SWR fetching from `lib/services.ts`. |
| `/pembayaran/[orderId]` | `app/pembayaran/[orderId]/page.tsx` | `<PaymentPage />` (`components/order-pages.tsx`). Currently reads entire order blob from `sessionStorage`, renders fake VA or simulated QR grid, checks status via `lib/services.ts:getOrder()`. |
| `/pesanan/[orderId]` | `app/pesanan/[orderId]/page.tsx` | `<OrderSuccessPage />` (`components/order-pages.tsx`). Reads entire order blob from `sessionStorage`, fetches remote order status via `lib/services.ts:getOrder()`, renders order timeline. |
| `/lacak-pesanan` | `app/lacak-pesanan/page.tsx` | `<TrackOrderPage />` (`components/order-pages.tsx`). Validates order number + phone against `sessionStorage`. |
| `/admin` | `app/admin/page.tsx` | `<AdminDashboard />` (`components/admin/admin-pages.tsx`). Renders revenue chart from `lib/admin-data.ts:revenueDays` and metrics from in-memory store. |
| `/admin/produk` | `app/admin/produk/page.tsx` | `<AdminProducts />` (`components/admin/admin-pages.tsx`). In-memory CRUD on mock products. |
| `/admin/stok` | `app/admin/stok/page.tsx` | `<AdminStock />` (`components/admin/admin-pages.tsx`). In-memory stock adjustments. |
| `/admin/pesanan` | `app/admin/pesanan/page.tsx` | `<AdminOrders />` (`components/admin/admin-operations.tsx`). In-memory status & tracking updates on 6 mock orders. |
| `/admin/voucher` | `app/admin/voucher/page.tsx` | `<AdminVouchers />` (`components/admin/admin-operations.tsx`). In-memory CRUD on 3 mock vouchers. |

---

### 1.2 Components & Mock Usages

| Component File | Key Exports | Mock Data & Stub Usages |
|---|---|---|
| `components/storefront.tsx` | `Storefront`, `Header`, `Footer`, `ProductCard`, `Price`, `Badge`, `SizeSelector`, `QuantityStepper`, `SectionHeading`, `Button` | Imports `products` from `lib/mock-data.ts`. Filter categories, text search, and featured list are evaluated in-memory. Header banner displays unverified promo text. |
| `components/product-catalog.tsx` | `ProductCatalog` | Imports `products` and `ProductCategory` from `lib/mock-data.ts`. Filters by category, size, price, availability in memory. |
| `components/product-detail.tsx` | `ProductDetail` | Takes `Product` prop. Related products filtered in-memory from `lib/mock-data.ts`. Size chart is a static dialog. |
| `components/cart-context.tsx` | `CartProvider`, `useCart` | Persists to `localStorage` under `jpsco-cart-v1`. On mount, joins saved `{ productId, size, color, quantity }` against static `products` in `lib/mock-data.ts`. |
| `components/cart-surfaces.tsx` | `CartDrawer`, `CartPage` | Hardcoded voucher codes (`JPSCO10` for 10% off, `HEMAT20K` for Rp20.000 off). Displays subtotal, discount, total in Rupiah. |
| `components/checkout-flow.tsx` | `CheckoutFlow` | Calls `searchDestination()`, `getShippingCost()`, `createPayment()` from `lib/services.ts`. Hardcodes payment methods (`Virtual Account · BCA`, etc.). Saves created order blob into `sessionStorage`. |
| `components/order-pages.tsx` | `PaymentPage`, `OrderSuccessPage`, `TrackOrderPage` | Reads from `sessionStorage` (`jpsco-order-${orderId}`). Simulated QR grid algorithm (`PaymentQr`), synthetic VA generation (`8808...`), fake status check calling `getOrder()`. |
| `components/admin/admin-shell.tsx` | `AdminShell`, `useAdminStore` | React Context store initialized with `initialAdminProducts`, `initialOrders`, `initialVouchers` from `lib/admin-data.ts`. Stays in-memory until Stage 6 auth. |
| `components/admin/admin-pages.tsx` | `AdminDashboard`, `AdminProducts`, `AdminStock` | Uses `useAdminStore()` and `revenueDays` from `lib/admin-data.ts`. Recharts area chart for 30-day sales. |
| `components/admin/admin-operations.tsx` | `AdminOrders`, `AdminVouchers` | Uses `useAdminStore()` to update order status, tracking number, and voucher status/quota. |

---

### 1.3 Cart State Shape: Current (v1) vs. Target (v2)

#### Current (v1 - Flawed):
- **Stored in LocalStorage (`jpsco-cart-v1`)**:
  ```ts
  Array<{ productId: string; size: string; color: string; quantity: number }>
  ```
- **Issue**: Identifies items by `productId` + size + color strings and hydrates against local static arrays. Vulnerable to stale prices and disconnected from variant IDs needed for database stock locking.

#### Target (v2 - Authoritative):
- **Stored in LocalStorage (`jpsco-cart-v2`)**:
  ```ts
  Array<{ variantId: string; quantity: number }>
  ```
- **Hydration & Display**:
  - Key bumped to `jpsco-cart-v2`. Legacy `jpsco-cart-v1` entries are discarded on boot.
  - On mount / cart open, client sends `variantIds` to the catalog API / use case (`POST /api/catalog/cart-items` or SSR).
  - Server returns authoritative snapshot: `{ variantId, productId, name, slug, size, color, price, image, stock, isActive }`.
  - Stale or inactive items are pruned; quantities are clamped to active server stock; prices displayed in the cart and subtotal are always server-authoritative.

---

### 1.4 How Checkout Collects Data: Current vs. Target

#### Current Flow:
1. **Data penerima**: Name, phone, and optional email.
2. **Alamat**: Combobox with mock strings (`'dki-jakarta-selong'`), address, RT/RW, postal code, note.
3. **Pengiriman**: SWR query calling mock `getShippingCost()`. Radio value is just courier name (`'JNE'`).
4. **Pembayaran**: Radio value with hardcoded string (`'Virtual Account · BCA'`, `'QRIS'`).
5. **Submission**:
   - Calls stub `createPayment(total)`.
   - Saves entire order details into `sessionStorage.setItem('jpsco-order-' + id, JSON.stringify(order))`.
   - Redirects to `/pembayaran/${id}`.

#### Target Flow (Per Approved Corrections):
1. **Data penerima**:
   - `name`: string, min 2 chars.
   - `phone`: Indonesian phone normalized to `08...`.
   - `email`: **REQUIRED** valid email (no fake fallback aliases, enforced by gateway requirement).
2. **Alamat**:
   - `destinationId`: **Numeric** integer ID from RajaOngkir `/destination/domestic-destination`.
   - `destinationLabel`: Full location label (e.g. "Cilandak Barat, Cilandak, Kota Jakarta Selatan, DKI Jakarta").
   - `postal`: Auto-prefilled from the selected destination's `zip_code` (user can adjust if needed).
   - `address`: Combined address with RT/RW explicitly appended to `address_line` (`${address}, RT/RW ${rtRw}`).
   - `note`: Optional delivery notes.
3. **Pengiriman**:
   - Queries `POST /api/shipping/cost` with `destinationId` and cart items.
   - Courier selection value: `{ courierCode: string, service: string }` (e.g. `{ courierCode: 'jne', service: 'REG' }`).
   - UI displays friendly courier name, service description, estimated days, and calculated cost.
4. **Pembayaran**:
   - Fetches live methods from `GET /api/payment/methods` (cached 1h).
   - Selection payload:
     - QRIS: `{ type: 'qris' }`
     - Virtual Account: `{ type: 'va', channelCode: string }` (e.g. `'BCA'`, `'BNI'`, `'MANDIRI'`).
5. **Submission & Storage**:
   - Submits to `POST /api/checkout` with Zod contract validation.
   - Returns `{ orderNumber: string }`.
   - Clears cart.
   - Stores **ONLY** `{ orderNumber: string, phone: string }` in `sessionStorage` as the buyer lookup credential.
   - Redirects to `/pembayaran/${orderNumber}`.
   - Pages `/pembayaran/[orderId]`, `/pesanan/[orderId]`, and `/lacak-pesanan` all fetch order state from `GET /api/orders/[number]?phone=...`.

---

## 2. Target Folder Structure (Modular Monolith)

Mapping the repository onto the architecture defined in **AGENTS.md**, with all corrections applied:

```
d:\porto\jpsco/
├── supabase/
│   ├── migrations/
│   │   └── 20260518000000_jpsco_init.sql       <-- Schema, tables, triggers, RPCs, RLS
│   └── seed.sql                                 <-- Idempotent seed (12 products + variants)
├── scripts/
│   └── find-destination-id.ts                  <-- CLI utility to search RajaOngkir destination ID
├── src/
│   ├── app/                                     <-- THIN Next.js controllers only
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   ├── globals.css
│   │   ├── produk/
│   │   │   ├── page.tsx
│   │   │   └── [slug]/page.tsx
│   │   ├── keranjang/page.tsx
│   │   ├── checkout/page.tsx
│   │   ├── pembayaran/[orderId]/page.tsx
│   │   ├── pesanan/[orderId]/page.tsx
│   │   ├── lacak-pesanan/page.tsx
│   │   ├── admin/                               <-- Mock until Stage 6
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx
│   │   │   ├── produk/page.tsx
│   │   │   ├── stok/page.tsx
│   │   │   ├── pesanan/page.tsx
│   │   │   └── voucher/page.tsx
│   │   └── api/                                 <-- Thin HTTP route handlers
│   │       ├── location/search/route.ts         <-- GET (rate-limited)
│   │       ├── shipping/cost/route.ts           <-- POST (rate-limited)
│   │       ├── catalog/cart-items/route.ts      <-- POST cart hydration by variant IDs
│   │       ├── checkout/route.ts                <-- POST create order & payment
│   │       ├── payment/methods/route.ts         <-- GET payment methods (cached)
│   │       ├── webhooks/payment/route.ts        <-- POST raw body webhook
│   │       ├── orders/
│   │       │   └── [number]/
│   │       │       ├── route.ts                 <-- GET order lookup (order + phone, rate-limited)
│   │       │       ├── sync/route.ts            <-- POST status sync ("Cek status", rate-limited)
│   │       │       └── pay/route.ts             <-- POST retry/new QRIS
│   │       ├── vouchers/validate/route.ts       <-- POST validate voucher (rate-limited)
│   │       └── cron/
│   │           ├── reconcile/route.ts           <-- GET lost webhook reconciliation
│   │           └── expire/route.ts              <-- GET fallback expire runner
│   │
│   ├── components/                              <-- Visual UI only (NO direct fetch/supabase)
│   │   ├── storefront.tsx                       <-- Reworded banner (no unhonored free shipping)
│   │   ├── product-catalog.tsx
│   │   ├── product-detail.tsx
│   │   ├── cart-context.tsx                     <-- Cart v2 ({ variantId, quantity })
│   │   ├── cart-surfaces.tsx
│   │   ├── checkout-flow.tsx
│   │   ├── order-pages.tsx                      <-- Uses GET /api/orders/[number]?phone=
│   │   ├── theme-toggle.tsx
│   │   ├── admin/
│   │   └── ui/
│   │
│   ├── modules/                                 <-- Modular Monolith (domain, application, infra)
│   │   ├── catalog/
│   │   │   ├── domain/types.ts
│   │   │   ├── application/ports.ts
│   │   │   ├── application/get-products.ts
│   │   │   ├── application/get-product-by-slug.ts
│   │   │   ├── application/get-cart-items.ts
│   │   │   ├── infrastructure/supabase-catalog-repo.ts
│   │   │   ├── contracts.ts                     <-- Shared Zod schemas (client + server)
│   │   │   └── index.ts
│   │   ├── shipping/
│   │   │   ├── domain/types.ts
│   │   │   ├── application/ports.ts
│   │   │   ├── application/search-destinations.ts
│   │   │   ├── application/calculate-cost.ts
│   │   │   ├── application/verify-option.ts
│   │   │   ├── infrastructure/rajaongkir-client.ts
│   │   │   ├── contracts.ts                     <-- Shared Zod schemas
│   │   │   └── index.ts
│   │   ├── checkout/
│   │   │   ├── domain/types.ts
│   │   │   ├── application/ports.ts
│   │   │   ├── application/create-checkout.ts   <-- Atomic order + payment creation
│   │   │   ├── application/get-order.ts
│   │   │   ├── infrastructure/supabase-order-repo.ts
│   │   │   ├── contracts.ts                     <-- Shared Zod schemas (CheckoutBody)
│   │   │   └── index.ts
│   │   ├── payments/
│   │   │   ├── domain/types.ts
│   │   │   ├── application/ports.ts
│   │   │   ├── application/create-payment.ts    <-- Internal to checkout & pay routes
│   │   │   ├── application/handle-webhook.ts
│   │   │   ├── application/sync-status.ts
│   │   │   ├── application/reconcile-pending.ts
│   │   │   ├── infrastructure/komerce-client.ts
│   │   │   ├── infrastructure/webhook-signature.ts
│   │   │   ├── contracts.ts                     <-- Shared Zod schemas
│   │   │   └── index.ts
│   │   ├── vouchers/
│   │   │   ├── domain/types.ts
│   │   │   ├── application/ports.ts
│   │   │   ├── application/validate-voucher.ts
│   │   │   ├── infrastructure/supabase-voucher-repo.ts
│   │   │   ├── contracts.ts                     <-- Shared Zod schemas
│   │   │   └── index.ts
│   │   └── admin/                               <-- Real backend wiring in Stage 6
│   │       ├── contracts.ts
│   │       └── index.ts
│   │
│   ├── shared/
│   │   ├── config/env.ts                        <-- Zod-validated env
│   │   ├── errors/                              <-- AppError hierarchy & Indonesian messages
│   │   ├── http/                                <-- parseBody, withErrorHandling, jsonResponse
│   │   ├── ports/
│   │   │   └── rate-limiter.ts                  <-- RateLimiter port interface
│   │   ├── infra/
│   │   │   ├── supabase/                        <-- Admin client, SSR client, DB types
│   │   │   └── rate-limiter/                    <-- In-memory sliding window rate limiter
│   │   └── lib/                                 <-- money, phone, cache, logger, utils
│   │
│   └── container.ts                             <-- Composition root (wires adapters into use cases)
```

---

## 3. Gap List: Mock vs. Real Implementation

| # | Current Fake / Stub | File & Line Reference | Target Module & Real Implementation |
|---|---|---|---|
| **G1** | Static `products` array (12 items) | `lib/mock-data.ts:23-36` | `catalog`: Postgres `products`, `product_images`, `product_variants`. Seeded via `supabase/seed.sql`. |
| **G2** | Product detail lookup via `products.find()` | `app/produk/[slug]/page.tsx:10,17` | `catalog`: `getProductBySlug(slug)` use case reading from Supabase. |
| **G3** | Static variant stock array | `lib/mock-data.ts:21` | `catalog`: Real-time stock in `product_variants.stock`. |
| **G4** | Cart v1 hydration against static array | `components/cart-context.tsx:31-36` | `catalog`: Cart v2 (`{ variantId, quantity }`) hydrated via `POST /api/catalog/cart-items`. |
| **G5** | Static 24 destinations in `searchDestination()` | `lib/services.ts:6-40` | `shipping`: `GET /api/location/search?q=...` calling RajaOngkir `/destination/domestic-destination` (cached 1h, rate-limited). |
| **G6** | Hardcoded quotes in `getShippingCost()` | `lib/services.ts:42-49` | `shipping`: `POST /api/shipping/cost` calling RajaOngkir `/calculate/domestic-cost` for couriers in parallel (rate-limited). |
| **G7** | Dummy payment creation `createPayment()` | `lib/services.ts:51-54` | `checkout` + `payments`: Unified in `createCheckout` use case calling Postgres RPC `create_order` + Komerce gateway `/payment/create`. |
| **G8** | Order persistence in `sessionStorage` | `components/checkout-flow.tsx:81`, `components/order-pages.tsx:14-17` | `checkout`: Persisted in Postgres `orders`. SessionStorage holds **only** `{ orderNumber, phone }`. |
| **G9** | Hardcoded order status in `getOrder()` | `lib/services.ts:56-59` | `checkout`: `GET /api/orders/[number]?phone=...` querying Supabase `orders`, `order_items`, and sanitized payments. |
| **G10** | Synthetic Virtual Account number (`8808...`) | `components/order-pages.tsx:39` | `payments`: Real `va_number` returned from Komerce payment creation and stored in `payments.va_number`. |
| **G11** | Mock QR pattern generator (`PaymentQr`) | `components/order-pages.tsx:24-28` | `payments`: Real `qr_string` from Komerce QRIS rendered with SVG QR generator. |
| **G12** | Simulated status check marking order paid | `components/order-pages.tsx:44` | `payments`: `POST /api/orders/[number]/sync` calling Komerce `/status/{id}` and executing `mark_order_paid` RPC. |
| **G13** | Payment webhook missing | None | `payments`: `POST /api/webhooks/payment` with raw body HMAC verification, deduplication, status check, and order state transition. |
| **G14** | Hardcoded vouchers (`JPSCO10`, `HEMAT20K`) | `components/cart-surfaces.tsx:47-50` | `vouchers`: `POST /api/vouchers/validate` validating against Supabase `vouchers` table (dates, quota, min purchase). |
| **G15** | Order tracking reading local `sessionStorage` | `components/order-pages.tsx:83` | `checkout`: `GET /api/orders/[number]?phone=...` requiring matching phone number. |
| **G16** | Hardcoded payment method labels | `components/checkout-flow.tsx:23` | `payments`: `GET /api/payment/methods` calling Komerce `/api/v1/user/methods` (cached 1h). |
| **G17** | Admin products in-memory state | `lib/admin-data.ts:31`, `admin-shell.tsx` | `admin`: Remains mock until Stage 6 (Supabase Auth). |
| **G18** | Admin 6 dummy orders | `lib/admin-data.ts:33-40` | `admin`: Remains mock until Stage 6. |
| **G19** | Admin 3 dummy vouchers | `lib/admin-data.ts:42-46` | `admin`: Remains mock until Stage 6. |
| **G20** | Admin stock modification | `components/admin/admin-pages.tsx:102` | `admin`: Remains mock until Stage 6. |
| **G21** | Admin dashboard fake revenue chart (`revenueDays`) | `lib/admin-data.ts:48-52` | `admin`: Remains mock until Stage 6. |
| **G22** | Product weight missing from product catalog | None | `catalog`: Database column `products.weight_gram` (default 250g) used to calculate cart shipping weight. |
| **G23** | Misleading free shipping banner copy | `components/storefront.tsx:66` | UI: Reword banner copy to general announcement without unhonored free shipping claim. |

---

## 4. Rate Limiting Architecture & Serverless Trade-offs

To protect third-party quotas (RajaOngkir & Komerce) and database resources without prematurely adding Redis:
- **Port**: `RateLimiter` interface in `src/shared/ports/rate-limiter.ts`:
  ```ts
  export interface RateLimiter {
    consume(key: string, points?: number): Promise<{ success: boolean; remaining: number; resetAt: number }>
  }
  ```
- **Adapter**: `MemoryRateLimiter` using an in-memory sliding window / token bucket.
- **Enforced Routes (per client IP)**:
  - `/api/location/search`: 30 requests / minute
  - `/api/shipping/cost`: 20 requests / minute
  - `/api/vouchers/validate`: 15 requests / minute
  - `/api/orders/*`: 20 requests / minute
- **Serverless Limitation**:
  In-memory rate limiting is bound to the lifespan and memory of an individual serverless execution instance. Instances do not share memory, and state resets upon cold boot. This is an acceptable first-phase safeguard against aggressive browser loops and basic scraping while strictly adhering to the "light modular monolith" rule (no Redis). If distributed rate limiting is later required, the port allows drop-in replacement with Upstash Redis or Supabase RPC without touching application use cases.

---

## 5. Stale Order Expiration Strategy

### Comparison & Selection:
1. **Option A: PostgreSQL `pg_cron` + `expire_stale_orders()`**:
   - Executes inside Postgres every 5 minutes (`*/5 * * * *`).
   - Atomically iterates expired pending orders, returns stock to `product_variants`, decrements voucher `used_count`, and marks orders `expired`.
   - **Pros**: Zero HTTP latency, zero serverless runtime cost, transactional integrity.
   - **Limitation**: Requires `pg_cron` extension enabled in Supabase project (available on Pro or self-hosted; sometimes disabled on free tiers).
2. **Option B: Protected Cron Route (`GET /api/cron/expire`)**:
   - Triggered every 5 minutes by Vercel Cron or GitHub Actions with `Authorization: Bearer CRON_SECRET`.
   - Invokes `supabaseAdmin.rpc('expire_stale_orders')`.
   - Runs side-by-side with `/api/cron/reconcile` (which handles lost Komerce webhooks).

### Architecture Decision:
- **Primary Mechanism**: The Postgres migration defines `expire_stale_orders()` and includes the commented `cron.schedule` command for environments with `pg_cron`.
- **Active Operational Runner**: Deploy the protected HTTP handler at `GET /api/cron/expire` (paired with `GET /api/cron/reconcile`).
- **Why**: Ensures portability across any Supabase tier without dependency on Postgres extensions, while keeping the business logic inside the transactional Postgres function.

---

## 6. Shared Contracts (Zod)

Per Correction E, Zod contracts reside in `src/modules/<module>/contracts.ts` and are exported through `src/modules/<module>/index.ts`. Both Next.js route handlers and the frontend client import the identical schema:

- `src/modules/shipping/contracts.ts`:
  - `SearchDestinationQuerySchema` (`q`: string min 3 max 60).
  - `CalculateCostBodySchema` (`destinationId`: positive integer, `items`: array of `{ variantId, qty }`).
- `src/modules/checkout/contracts.ts`:
  - `CheckoutBodySchema`:
    - `buyer`: `{ name, phone, email (required), address_line, destination_id, destination_label, postal_code, note }`.
    - `items`: array of `{ variantId: uuid, qty: int min 1 max 50 }`.
    - `shipping`: `{ courierCode: string, service: string }`.
    - `payment`: `{ type: 'qris' } | { type: 'va', channelCode: string }`.
    - `voucherCode`: optional string.
- `src/modules/vouchers/contracts.ts`:
  - `ValidateVoucherBodySchema` (`code`: uppercase string, `subtotal`: positive integer).
- `src/modules/payments/contracts.ts`:
  - `PayOrderBodySchema` (`phone`: string, `payment`: payment choice union).

---

## 7. Sequence Diagrams

### 7.a Checkout Flow

```mermaid
sequenceDiagram
    autonumber
    actor Buyer as Buyer (Browser)
    participant Client as Next.js Client (CheckoutFlow)
    participant API as Next.js API Routes (/api/*)
    participant Container as Container / Use Cases
    participant DB as Supabase (Postgres)
    participant RO as RajaOngkir API
    participant KP as Komerce Payment API

    Buyer->>Client: Searches city/district
    Client->>API: GET /api/location/search?q=bandung
    API->>Container: searchDestinations("bandung")
    Container->>RO: GET /destination/domestic-destination?search=bandung
    RO-->>Container: destinations[] (with numeric IDs)
    Container-->>API: DestinationResult[]
    API-->>Client: 200 OK JSON destinations
    Note over Client: User selects destination;<br/>postal code prefilled from zip_code;<br/>RT/RW merged into address_line.

    Buyer->>Client: Selects shipping courier & service
    Client->>API: POST /api/shipping/cost {destinationId, items}
    API->>Container: calculateCost(destinationId, items)
    Container->>DB: Fetch product weights for items
    DB-->>Container: Total grams
    loop For each supported courier (jne, jnt, sicepat) in parallel
        Container->>RO: POST /calculate/domestic-cost
        RO-->>Container: Service options & costs
    end
    Container-->>API: ShippingOption[] (with courierCode, service, friendly name)
    API-->>Client: 200 OK JSON shipping options

    Buyer->>Client: Clicks "Bayar Sekarang" (email required)
    Client->>API: POST /api/checkout {buyer, items, shipping, payment, voucherCode}
    API->>Container: createCheckout(body)

    Container->>RO: verifyShippingOption(destinationId, items, courierCode, service)
    RO-->>Container: Verified shipping option & exact cost

    Container->>DB: rpc('create_order', {p_buyer, p_items, p_voucher_code, p_shipping})
    Note over DB: Atomically verifies stock,<br/>locks rows, decrements stock,<br/>validates voucher, inserts order & items
    DB-->>Container: Returns orderId (UUID)

    Container->>DB: SELECT order_number, total, expires_at FROM orders WHERE id = orderId
    DB-->>Container: Order record

    Container->>KP: POST /api/v1/user/payment/create
    alt Gateway payment creation fails
        KP-->>Container: Error (network or gateway rejection)
        Container->>DB: rpc('expire_order', {p_order_id: orderId, p_new_status: 'cancelled'})
        Note over DB: Atomically restores reserved stock<br/>and releases voucher quota
        Container-->>API: Throw AppError (502 / 422)
        API-->>Client: 502 "Pembayaran gagal dibuat, coba lagi"
    else Gateway payment creation succeeds
        KP-->>Container: {payment_id, va_number, qr_string, payment_url}
        Container->>DB: INSERT INTO payments (order_id, provider_ref, va_number, qr_string, ...)
        DB-->>Container: ok
        Container-->>API: { orderNumber }
        API-->>Client: 200 OK { orderNumber }
        Client->>Client: clearCart() & save {orderNumber, phone} to sessionStorage
        Client->>Client: Navigate to /pembayaran/[orderNumber]
    end
```

---

### 7.b Payment Webhook Flow

```mermaid
sequenceDiagram
    autonumber
    participant Gateway as Komerce Payment Gateway
    participant Route as Route: /api/webhooks/payment
    participant Module as Payment Module (handleWebhook)
    participant DB as Supabase (Postgres)
    participant GatewayAPI as Komerce Status API
    participant KPClient as Komerce Cancel API

    Gateway->>Route: POST /api/webhooks/payment (Raw text body, Header: X-Callback-Api-Key)
    Route->>Module: handleWebhook(rawBody, headerKey)

    Module->>Module: verifyCallbackSignature(rawBody, headerKey)
    alt Signature invalid
        Module-->>Route: Invalid signature
        Route-->>Gateway: 401 Unauthorized
    end

    Module->>DB: INSERT INTO webhook_events (event_id: sha256(rawBody), payload: rawBody)
    alt Event already exists in webhook_events
        DB-->>Module: Unique constraint violation (23505)
        Module->>DB: SELECT processed_at FROM webhook_events WHERE event_id = sha256(rawBody)
        DB-->>Module: { processed_at }
        alt processed_at IS NOT NULL (already completed)
            Module-->>Route: Duplicate ignored
            Route-->>Gateway: 200 OK { duplicate: true }
        else processed_at IS NULL (previous attempt failed)
            Note over Module: Proceed to reprocess event
        end
    end

    Module->>Module: Extract payment_id from payload
    alt payment_id missing from payload
        Module->>DB: UPDATE webhook_events SET error = 'NO_PAYMENT_ID'
        Module-->>Route: Missing ID (non-retryable)
        Route-->>Gateway: 200 OK (Acknowledge to stop retries)
    end

    Module->>DB: SELECT order_id, amount, status FROM payments WHERE provider_ref = payment_id
    DB-->>Module: Payment & associated Order record

    Module->>GatewayAPI: GET /api/v1/user/payment/status/{payment_id}
    Note over GatewayAPI,Module: Status API is ground truth (never trust webhook body)
    GatewayAPI-->>Module: {status, amount, order_id, paid_at}

    alt Validation check: order_id or amount mismatch
        Module->>DB: UPDATE webhook_events SET error = 'AMOUNT_OR_ORDER_MISMATCH'
        Module-->>Route: Validation failed
        Route-->>Gateway: 400 Bad Request
    end

    alt Status == PAID
        alt Order already in terminal paid status OR payment arrived after order expired
            Module->>DB: UPDATE payments SET status='paid', paid_at=now(), needs_manual_refund=true
            Note over DB: Flags for manual admin refund.<br/>Order status remains untouched.
        else Order status is 'pending_payment'
            Module->>DB: rpc('mark_order_paid', {p_order_id, p_amount, p_payment_id})
            Note over DB: Updates order status='paid',<br/>paid_at=now()
            Module->>DB: SELECT other pending VAs for this order
            DB-->>Module: other_vas[]
            loop For each open pending VA of this order
                Module->>KPClient: POST /api/v1/user/payment/cancel (Metode pembayaran diganti / order lunas)
                KPClient-->>Module: Cancelled at gateway
                Module->>DB: UPDATE payments SET status='canceled' WHERE id = other_va.id
            end
        end
        Module->>DB: UPDATE webhook_events SET processed_at=now(), error=null
        Route-->>Gateway: 200 OK
    else Status == EXPIRED or CANCELED
        Module->>DB: UPDATE payments SET status = lower(gateway_status)
        Module->>DB: UPDATE webhook_events SET processed_at=now(), error=null
        Route-->>Gateway: 200 OK
    else Unhandled Exception / Network Failure during processing
        Module->>DB: UPDATE webhook_events SET error = error_message
        Module-->>Route: Processing failed
        Route-->>Gateway: 500 Internal Server Error (Triggers gateway retry)
    end
```

---

### 7.c Status Sync Button Flow ("Cek Status Pembayaran")

```mermaid
sequenceDiagram
    autonumber
    actor Buyer as Buyer
    participant UI as PaymentPage (/pembayaran/[orderNumber])
    participant Route as Route: /api/orders/[number]/sync
    participant Module as Payment Module (syncOrderStatus)
    participant DB as Supabase (Postgres)
    participant GatewayAPI as Komerce Status API
    participant KPClient as Komerce Cancel API

    Buyer->>UI: Clicks "Cek status pembayaran"
    Note over UI: Reads {orderNumber, phone} from sessionStorage
    UI->>Route: POST /api/orders/[number]/sync { phone }
    
    Route->>DB: getOrderForBuyer(orderNumber, phone, internal=true)
    DB-->>Route: Order data + internal payments list (with provider_ref)

    alt Order Not Found or Phone Mismatch
        Route-->>UI: 404 Pesanan tidak ditemukan (generic error for both)
    end

    alt Order is already paid/processing/shipped/completed
        Route-->>UI: 200 OK { order } (No external call needed)
    else Order is pending_payment
        loop For each pending payment having provider_ref
            Route->>Module: applyGatewayStatus(payment.provider_ref)
            Module->>GatewayAPI: GET /api/v1/user/payment/status/{provider_ref}
            Note over GatewayAPI,Module: Rate-limited: cached 3s for buyer checks
            GatewayAPI-->>Module: Status response

            alt Status is PAID
                Module->>DB: rpc('mark_order_paid', {p_order_id, p_amount, p_payment_id})
                DB-->>Module: Order updated to 'paid'
                loop Cancel other open VAs
                    Module->>KPClient: POST /api/v1/user/payment/cancel
                    Module->>DB: UPDATE payments SET status='canceled'
                end
            else Status is EXPIRED or CANCELED
                Module->>DB: UPDATE payments SET status = lower(status)
            end
        end
    end

    Route->>DB: getOrderForBuyer(orderNumber, phone, internal=false)
    DB-->>Route: Sanitized order (internal provider_refs omitted)
    Route-->>UI: 200 OK { order }
    
    alt If Order status is now 'paid'
        UI->>UI: Redirects buyer to /pesanan/[orderNumber]
    else Still 'pending_payment'
        UI->>UI: Shows remaining countdown timer & payment details
    else Order is 'expired' or 'cancelled'
        UI->>UI: Shows expiration notice with option to restart checkout
    end
```

---

## 8. Implementation Stages Roadmap

- **Stage 0: Repository Migration to `src/`**:
  - Move `app/`, `components/`, `lib/` into `src/`.
  - Update `tsconfig.json` path alias (`@/*` -> `./src/*`).
  - Configure `next.config.mjs` with `remotePatterns` for `placehold.co` and Supabase Storage.
  - Verify `pnpm build` and `typecheck` are green.
  - **Commit & Stop for User Review**.
- **Stage 1: Database & Configuration**:
  - Create `supabase/migrations/20260518000000_jpsco_init.sql` from reference schema.
  - Create idempotent `supabase/seed.sql` with 12 catalog products, variants, and categories.
  - Implement `src/shared/config/env.ts` (Zod validation), `src/shared/errors/*`, `src/shared/infra/supabase/*`, and `src/shared/ports/rate-limiter.ts` + `MemoryRateLimiter`.
  - Create `scripts/find-destination-id.ts`.
- **Stage 2: Shipping Module (Ports and Adapters)**:
  - Implement `src/modules/shipping/*` (`ShippingOption`, `Destination`, `Weight` value object with min 100g floor).
  - Explicit mode via `SHIPPING_MODE` (`live` | `mock`); refine `env.ts` to require origin/key in `live` and disallow `mock` in production.
  - Implement ports: `DestinationSearch`, `ShippingRateProvider`, `CartWeightReader`, `Cache`.
  - Add `getVariantWeights(variantIds)` to `catalog` module public API; wire to `CartWeightReader` in `container.ts` (cross-module separation). Throws `ValidationError` if variant missing or inactive.
  - Configurable courier list (`['jne', 'jnt', 'sicepat']`), parallel querying via `Promise.allSettled`, skip 422 errors per courier without failing quote.
  - Infrastructure Zod schemas in `rajaongkir-schemas.ts` mapped to domain; separate from `contracts.ts`.
  - Cache: 10 min for cost, 1 hour for destination search (normalized lowercase key), 60s for legitimate empty results, never cache upstream failures.
  - Wire `checkout-flow.tsx`: SWR key includes `destinationId` and sorted cart signature (`variantId:quantity`), resets courier when invalid or missing, ignores stale responses.
  - Derive client IP for rate limiting strictly from hosting platform's trusted headers.
  - Comprehensive unit tests: env refinements, weight floor/packaging, partial 422 resilience, cache keys/negative caching, and adapter fixtures.
- **Stage 3: Catalog & Cart v2**:
  - Implement `src/modules/catalog/*` (`getProducts`, `getProductBySlug`, `getCartItems`).
  - Bump cart to `jpsco-cart-v2` (`{ variantId, quantity }`).
  - Wire `/produk` and `/produk/[slug]` to real database queries.
- **Stage 4: Checkout & Payments (Creation Side Only)**:
  - Migration `20260518000006_order_idempotency.sql`: add `orders.idempotency_key uuid UNIQUE (nullable)`, update `create_order` to accept `p_idempotency_key uuid default null`, return existing order id on conflict/unique_violation.
  - Payments domain: `PaymentMethod`, `PaymentStatus` (pending|paid|expired|canceled), `canPay(order, now)` pure business rules, minimum amount, QRIS 5-minute rule, VA $\ge 3600\text{s}$ order life rule.
  - Module boundaries: payments never reads order tables; checkout constructs `PaymentOrderDto` and passes it to payments. `payments` does not import `checkout`.
  - Stored compensation: gateway cancel + `expire_order('cancelled')` if payment record save fails; `expire_order` failure logged and surfaced; document gateway timeout risk in README.
  - Checkout use cases: `createCheckout(input)` with idempotency key, shipping re-pricing, atomic Postgres order creation, payment creation, compensation rollback. `regenerateOrderPayment` for re-paying an order (capped at max 5 attempts).
  - Rate limiting per IP on `/api/checkout`, `/api/orders/*`, `/api/orders/*/pay`, `/api/payment/methods` using platform-trusted IP.
  - Frontend: checkout email required, dynamic payment methods, `/pembayaran/[number]` with phone verification fallback for guests without sessionStorage credentials, server-synchronized countdown, local SVG QR via `qrcode` package, hide/disable sync button until Stage 5.
  - Security: phone normalization in `shared/lib/phone`, buyer DTO omits `provider_ref`, raw gateway response, and buyer phone.
  - Testing: idempotency double-submit, concurrent same-key, compensation rollback, VA near expiry, 5-attempt cap, phone normalization table test, buyer DTO sanitation, Komerce adapter fixtures.
- **Stage 5: Payments Confirmation, Webhooks & Status Sync (Approved with 9 Changes)**:
  1. **Webhook Race Handling**:
     - Signature-valid callback implies a status change.
     - If `applyPaymentStatus(fresh)` returns `PENDING`, sleep ~3.1s and re-check once.
     - If still `PENDING`, return 500 so gateway retries. Never answer 200 for "valid callback, nothing changed".
  2. **Order Expiry Application Use Case (`expireStaleOrders`)**:
     - Replaces bare SQL cron with `expireStaleOrders(limit, timeBudgetMs)`: for each stale order (`pending_payment` with `expires_at < now()`), first refresh pending payments via `applyPaymentStatus(fresh)`. Only if order remains `pending_payment` afterwards, call `expire_order('expired')`.
     - Postgres `expire_stale_orders()` SQL remains a documented fallback.
     - Cron execution order: reconcile first, then expire.
  3. **Throttling via Database**:
     - New migration `supabase/migrations/20260518000007_payment_last_checked.sql`: adds `payments.last_checked_at timestamptz`.
     - 3-second per-payment throttle is strictly enforced from `payments.last_checked_at`, not memory cache.
     - If throttled or if gateway rate-limits (HTTP 429), `syncOrderPayments` returns stored state + `retryAfterSeconds` with HTTP 200 (never 5xx).
     - Reconcile pending payments queries ordered by `last_checked_at ASC NULLS FIRST` so checks rotate evenly.
  4. **Cron Runner Hardening**:
     - Export `maxDuration = 60` on route. Add strict time budget (~8s stop starting new checks) and batch limit.
     - README documents runner options (External scheduler calling route with `CRON_SECRET`, Vercel Cron, Supabase `pg_cron`) and states the primary runner without claiming unachievable frequency.
  5. **Clean Module Boundaries**:
     - `payments` defines port `OrderSettlement { getOrderState(orderId), markPaid(orderId, amount, paymentId) }` in `application/ports.ts`.
     - Adapter `SupabaseOrderSettlement` implemented in `checkout/infrastructure`, exported through checkout `index.ts`, wired in `container.ts`.
     - `payments` never imports checkout and never joins order tables.
  6. **Buyer Visibility for Late Payments**:
     - If a payment is `paid` but order is `expired` or `cancelled`, order DTO exposes `paymentNeedsAttention: true`.
     - UI displays banner: *"Pembayaran diterima setelah pesanan kedaluwarsa, hubungi JPSCO via WhatsApp"* with direct WhatsApp link.
     - Structured error log emitted with `orderNumber` and `paymentId` whenever `needs_manual_refund` is set.
  7. **Hardening**:
     - Cap webhook body size to 64 KB before hashing/storing.
     - Store event in `webhook_events` ONLY after signature verifies.
     - Enforce `CRON_SECRET` minimum 32 chars in `env.ts`. Constant-time compare using `crypto.timingSafeEqual` and reject if unset/short.
     - Route config: `export const dynamic = 'force-dynamic'`.
     - Document in README that callbacks have no timestamp (replay possible) and why this is safe (status API is always consulted as source of truth).
  8. **Optional Polling in Frontend**:
     - While `/pembayaran/[orderId]` is open and order is `pending_payment`, poll sync endpoint every 10s (stops on terminal status, pauses when tab is hidden, respects DB throttle).
  9. **Critical Unit & Integration Tests**:
     - Valid callback + PENDING triggers re-check then 500.
     - Refresh-before-expire: order paid 1 minute before expiry is not expired by cron.
     - DB-backed throttle via `last_checked_at`.
     - Gateway rate-limit returns 200 with `retryAfterSeconds`.
     - Oversized webhook body (>64 KB) rejected.
     - Unset/short `CRON_SECRET` rejects all calls.
     - Reconcile respects batch limit, time budget, and rotates checks.
     - Buyer DTO flag `paymentNeedsAttention` and UI notification.
- **Stage 6: Split into 6a, 6b, and 6c**:

  ### Stage 6a: Voucher Preview & Cart Wiring (Current Target)
  1. **Single Source of Truth in SQL**:
     - New migration `supabase/migrations/20260518000008_voucher_discount_function.sql`.
     - Function `calculate_voucher_discount(p_voucher_code text, p_subtotal int, p_for_update boolean default false)` returns `table(voucher_id uuid, code text, discount int, subtotal int, total int, min_purchase int)`.
     - Shared by `create_order` and voucher preview via RPC.
     - `create_order` updated to use `calculate_voucher_discount`, retaining Stage 4 idempotency key `p_idempotency_key uuid default null` and re-applying `REVOKE ALL / GRANT EXECUTE TO service_role`.
     - Pure TypeScript domain calculation `calculateVoucherDiscount` retained for domain logic with a parity test guaranteeing identical results against SQL calculations.
  2. **Domain Enum**:
     - Domain voucher type strictly uses `'fixed'` (matching DB enum `discount_type ('percent', 'fixed')`), never `'nominal'`. Presentation labels ("Nominal") handled at UI boundary only.
  3. **Voucher Preview Use Case (`previewVoucher`)**:
     - Validates voucher code and cart items.
     - Authoritative subtotal calculated on server from Catalog repository database prices (never trusting client item prices).
     - Calls SQL RPC `calculate_voucher_discount(code, subtotal, false)` without consuming quota or locking rows.
     - Error mapping: returns identical generic error for unknown, inactive, expired, not-yet-started, or quota-exhausted codes (`'Kode voucher tidak valid atau sudah tidak berlaku.'`). Specific message only for minimum purchase constraint (`'Belanja minimum Rp... belum terpenuhi untuk voucher ini.'`).
  4. **HTTP Route & Rate Limiting**:
     - `POST /api/vouchers/preview`: rate limited via `MemoryRateLimiter(15, 60_000)` per client IP.
     - Validates payload with Zod `{ code: string, items: Array<{ variantId: string, quantity: number }> }`.
  5. **Cart Wiring**:
     - `src/components/cart-surfaces.tsx`: replaces hardcoded stubs (`JPSCO10`, `HEMAT20K`) with live calls to `/api/vouchers/preview`.
     - Invalidation & auto-re-preview: whenever cart items change (item added, removed, or quantity altered), the applied voucher is automatically re-previewed against the new cart; if minimum purchase is no longer met, the voucher is cleared with an appropriate notification message.

  ### Stage 6b: Admin Auth, Core Shell, Orders & Manual Refunds (Next)
  1. **Security & Authentication**:
     - `requireAdmin()` helper on server checking `auth.getUser()` (never `getSession()`) and `profiles.role === 'admin'`. Every `/api/admin/*` handler calls `requireAdmin()`.
     - Middleware covers `/admin` for UX redirects; admin layout and API handlers enforce checks independently.
     - Mutating handlers verify `Origin` header. Responses send `Cache-Control: no-store` and `dynamic = 'force-dynamic'`.
     - Login shows one generic error for wrong password or non-admin users. Expired sessions redirect to `/admin/login`.
     - Disable public sign-up. Script `scripts/create-admin.ts` using `supabase.auth.admin.createUser` prompting credentials in terminal.
     - Minimal audit log table (`audit_logs`: `actor_id`, `action`, `entity`, `entity_id`, `detail jsonb`, `created_at`).
  2. **Order Management & Concurrency**:
     - SQL function `admin_transition_order(order_id, expected_status, new_status, tracking_number)` with optimistic concurrency (`WHERE status = expected_status`). Race collision returns 409.
     - Allowed transitions: `paid -> processing`, `processing -> shipped` (requires non-empty trimmed tracking number), `shipped -> completed`, `pending_payment -> cancelled`.
     - `pending_payment -> cancelled` invokes `expire_order(id, 'cancelled')` and triggers best-effort gateway VA cancellation. `paid -> cancelled` removed/documented.
     - Tracking number correction permitted while order is in `shipped` status. Existing DB trigger logs to `order_status_history`.
  3. **Manual Refund List**:
     - Migration adding `payments.refunded_at` and `payments.refund_note`.
     - Use case `markRefunded(paymentId, note)`.
     - List filters `needs_manual_refund = true AND refunded_at IS NULL` with order number, amount, buyer contact.
  4. **Dashboard**:
     - Zero-fills missing days in 30-day series from `v_sales_daily`.
     - Revenue explicitly defined as `subtotal - discount` (shipping shown separately). "Needs processing" = status `paid`.

  ### Stage 6c: Catalog Admin & Voucher CRUD (Final)
  1. **Atomic Product Creation & 30-Product Limit**:
     - SQL transaction `admin_create_product(jsonb)` atomically creating product, variants, and images.
     - 30-product cap enforced with lock inside SQL function against non-archived products.
  2. **Soft Archive vs. Hard Delete**:
     - Products/variants referenced by `order_items` are archived (`is_active = false`, excluded from count), never hard-deleted.
     - Vouchers with `used_count > 0` are deactivated, never hard-deleted.
  3. **Stock Concurrency**:
     - Stock changes via `adjust_stock(variantId, delta)` or write-with-expected-value returning 409 on mismatch.
  4. **Image Uploads**:
     - Signed upload URLs to `product-images` bucket. UUID paths, MIME types restricted to JPEG/PNG/WebP (no SVG), file size limit, registered in DB only after storage upload confirmation.
  5. **Voucher Validation**:
     - Strict validation: `percent <= 100`, `ends_at > starts_at`, `max_discount` percent-only, `quota >= used_count`.

---

> [!IMPORTANT]
> **Status**: Stage 5 completed. Stage 6 split into 6a, 6b, and 6c per approved user directives.
> **Current Execution**: Implementing Stage 6a (Voucher preview + cart wiring) only.
