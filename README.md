# JPSCO Storefront

E-commerce storefront for JPSCO (kids' sportswear, jerseys, football/futsal kits), Indonesian UI. Built with Next.js (App Router), TypeScript (strict), Supabase (Postgres), RajaOngkir/Komerce shipping & payment integrations.

## Architecture

Modular monolith following Ports and Adapters (hexagonal architecture light):

```text
src/
  app/                     Next.js App Router. Thin controllers only: parse -> call use case -> map result.
  modules/
    catalog/               Product catalog, variants, inventory, and category management.
    shipping/              Domestic destination search, multi-courier calculation (JNE, J&T, SiCepat), re-pricing verification.
    checkout/              Order creation with atomic stock reservation via Postgres RPC, buyer lookups, payment compensation, order expiry.
    payments/              Komerce Payment Gateway (QRIS & Virtual Accounts), webhooks, status synchronization, reconciliation.
  shared/
    config/env.ts          Zod-validated environment split into serverEnv (server-only) and publicEnv.
    errors/                AppError hierarchy (NotFound, Validation, Conflict, Upstream, OrphanPayment) + safe Indonesian error mapper.
    http/                  HTTP route helpers: parseBody, parseQuery, jsonOk, withErrorHandling, getClientIp.
    infra/supabase/        Admin client (service_role, server-only) and browser/SSR clients with typed database schema.
    lib/                   Integer rupiah money formatting, Indonesian phone normalization, structured logger, memory cache.
  container.ts             Composition root: wires adapters into use cases.
```

## Payment Confirmation & Status Synchronization (Stage 5)

### 1. Webhook Callbacks & Replay Attack Immunity
- **Signature Verification**: Webhooks at `POST /api/webhooks/payment` require the `X-Callback-Api-Key` header carrying an HMAC-SHA256 digest of the raw payload, keyed with `PAYMENT_CALLBACK_API_KEY`. Verification uses constant-time comparison (`crypto.timingSafeEqual`) accepting both `hex` and `base64` formats and stripping optional `sha256=` prefixes.
- **Payload Size Limit**: Webhook request bodies are strictly capped at 64 KB (`MAX_WEBHOOK_BODY_BYTES`) before hashing or database persistence.
- **Replay Tolerance (Known Third-Party Quirks)**: Komerce webhook callbacks do NOT include a request timestamp or nonce header in their payload. While raw requests could theoretically be replayed over the wire:
  - Each incoming callback is hashed (`sha256`) and recorded in the `webhook_events` database table with a unique constraint on `event_id`. Duplicate deliveries return HTTP 200 immediately without reprocessing.
  - The application **never** trusts status fields in the webhook body. It only extracts `payment_id` and immediately consults the gateway's status API (`/api/v1/user/payment/status/{id}`) as the authoritative source of truth.
  - State transitions in the database are strictly idempotent. Replaying an old webhook will simply query the current gateway status and leave the settled database records untouched.
- **Webhook Race Handling**: A signature-valid callback implies a status change has occurred. If querying the gateway status API returns `pending`, the webhook handler sleeps ~3.1 seconds and re-queries once. If the gateway still returns `pending`, the handler responds with HTTP 500 so the gateway schedules a retry.

### 2. Status Throttling via Database
- The Komerce payment status API enforces a rate limit of 1 request per 3 seconds per `payment_id`.
- Throttling is strictly tracked and enforced via `payments.last_checked_at` (migration `20260518000007_payment_last_checked.sql`), **not** ephemeral in-memory cache.
- If a buyer clicks "Cek status pembayaran" within 3 seconds of a previous check or if the gateway responds with HTTP 429, the endpoint returns the stored payment state along with `{ throttled: true, retryAfterSeconds }` at HTTP 200 (never 5xx).

### 3. Background Reconciliation & Order Expiry
- **Cron Route**: `GET /api/cron/reconcile` (or `POST`) configured with `export const dynamic = 'force-dynamic'` and `export const maxDuration = 60`.
- **Authentication**: Protected by `Authorization: Bearer <CRON_SECRET>` using constant-time comparison (`crypto.timingSafeEqual`). `CRON_SECRET` must be at least 32 characters long.
- **Execution Order**:
  1. `reconcilePendingPayments`: Checks pending payments ordered by `last_checked_at ASC NULLS FIRST` (round-robin rotation) within a 4-second time budget and limit of 30 payments.
  2. `expireStaleOrders`: Inspects orders where `status = 'pending_payment'` and `expires_at < now()`. Before expiring any order, it first refreshes its pending payments against the gateway with `fresh: true`. If the gateway indicates the payment was paid (e.g. 1 minute before expiry), the order is marked `paid` and NOT expired. Only orders that remain `pending_payment` after the gateway refresh are marked `expired` via `expire_order('expired')`.
- **Runner Options**:
  - *External Scheduler (Recommended)*: Cloudflare Cron Triggers, GitHub Actions, cron-job.org, Zeabur/Render cron, or Vercel Cron invoking `GET https://store.jpsco.com/api/cron/reconcile` with the `CRON_SECRET` bearer token.
  - *Database Fallback*: Supabase `pg_cron` can invoke `SELECT expire_stale_orders();` directly inside PostgreSQL as a fail-safe fallback if the external cron runner is unreachable.

### 4. Late Payments & Manual Refund Workflow
- If a payment is successfully completed at the gateway but the order was already cancelled or expired, or if a payment was received twice:
  - The payment record is updated to `status = 'paid'` and flagged with `needs_manual_refund = true`.
  - The order remains in its terminal status (`expired` or `cancelled`), preventing accidental fulfillment or double-stock release.
  - A structured error log is emitted with `orderNumber` and `paymentId` for admin alerting.
  - The buyer order DTO exposes `paymentNeedsAttention: true`. The frontend displays a warning banner instructing the buyer to contact JPSCO customer service via WhatsApp for manual order fulfillment or refund processing.

### 5. Rate Limiting & Client IP Derivation
- **Client IP Derivation**: Derived strictly from platform-trusted edge reverse-proxy headers via `getClientIp(req)` in `src/shared/http/index.ts`:
  1. `cf-connecting-ip` (Cloudflare edge proxy)
  2. `x-real-ip` (Nginx / Vercel edge proxy)
  3. `x-vercel-forwarded-for` (Vercel edge proxy)
  4. Fallback: `127.0.0.1` (local development / testing)
  The application **never** trusts client-supplied, spoofable `x-forwarded-for` directly.
- **In-Memory Rate Limiter Limitation (`MemoryRateLimiter`)**:
  - `src/shared/infra/cache/rate-limiter.ts` uses an in-process, sliding-window `MemoryRateLimiter` map.
  - **Limitation**: In horizontally scaled or serverless deployments (such as Vercel Serverless Functions, AWS Lambda, or clustered container pods), memory state is **not** shared across separate process instances. Each instance maintains its own in-memory counters.
  - **Production Migration Path**: If strict cross-instance rate limiting is required across multi-region serverless clusters, the in-memory limiter should be swapped with a distributed store (such as Upstash Redis) behind the rate limiting port.

## Known Risks & Edge Cases

### Gateway Timeout After Payment Creation
In payment gateway integrations (including Komerce Payment API), network timeouts may occur during `POST /api/v1/user/payment/create`:
- **Risk**: The provider may have successfully received the request, reserved a VA number or QRIS string, and registered the transaction in their systems, but the HTTP connection dropped before the merchant server received the HTTP response (e.g. timeout after 15s).
- **Mitigation & Compensation**:
  - The client generates a unique `Idempotency-Key` UUID for each checkout submission. If a concurrent or retried request arrives with the same key, existing orders and pending payments are returned rather than creating duplicate orders.
  - When payment creation fails at the gateway boundary during checkout, the order's reserved stock is immediately rolled back using Postgres function `expire_order(orderId, 'cancelled')`.
  - When payment creation succeeds at the gateway but saving to our database fails, the system executes a best-effort cancellation at the gateway (`gateway.cancelPayment`), triggers `expire_order('cancelled')`, logs the orphan `payment_id` at `error` level for audit trail, and throws `OrphanPaymentError`.

## Known Unknowns & Constants

Per `AGENTS.md`, integration edge cases and third-party quirks are isolated in single constants and functions:
1. **Callback Key Header Casing**: Isolated in `CALLBACK_KEY_FIELD = 'callback_API_KEY'` (`src/modules/payments/infrastructure/komerce-payment-gateway.ts`).
2. **Signature Encoding**: Webhook signature verification accepts both `hex` and `base64` HMAC-SHA256 digests in a constant-time comparison (`crypto.timingSafeEqual`).
3. **VA Expiry Duration**: Configurable, min 3600 seconds (1 hour). VA creation is blocked if the remaining order lifetime is $< 3600$s (`canCreateVaPayment`), directing the buyer to QRIS.
4. **QRIS Expiry**: Fixed 5-minute expiry (`300` seconds).
5. **Shipping Cost Courier Header**: RajaOngkir shipping adapter uses auth header `key: <RAJAONGKIR_SHIPPING_KEY>`.
6. **User-Agent Identification**: RajaOngkir and Komerce clients send `User-Agent: jpsco-store/1.0` to prevent socket disconnects without browser spoofing.

## Development & Testing

```bash
# Run unit test suite
pnpm test

# Run strict TypeScript typecheck
pnpm typecheck

# Run linter
pnpm lint

# Create administrator account interactively in terminal
node --experimental-strip-types scripts/create-admin.ts
```

## Admin Setup & Security (Stage 6b)

### 1. Disable Public Sign-ups (Supabase Dashboard)
In the Supabase Management Dashboard:
1. Navigate to **Authentication** > **Providers** > **Email**.
2. Toggle OFF **Enable Signups** (Save changes).
3. Under **Authentication** > **URL Configuration**, confirm redirect URLs.
This ensures only administrators provisioned via service credentials can ever exist in `auth.users`.

### 2. Admin User Provisioning
Administrators must never be created by inserting raw SQL records into `auth.users`. Use the terminal script:
```bash
node --experimental-strip-types scripts/create-admin.ts
```
The script interactively prompts for email, full name, and password, creates the user through `supabase.auth.admin.createUser`, and provisions the `admin` role in `public.profiles`.

### 3. Admin Security & Guard Layer
- **Defense in Depth**: Every `/api/admin/*` route handler and use case executes `requireAdmin(supabaseClient)` using `auth.getUser()` (never `getSession()`), followed by checking `profiles.role === 'admin'`.
- **Fast UX Protection**: `src/proxy.ts` (Next.js 16 proxy convention) redirects unauthenticated requests on `/admin/*` to `/admin/login`, refreshing Supabase SSR cookies.
- **CSRF Defense**: All mutating admin route handlers (`POST`) verify that the `Origin` header matches the `Host` header via `verifyOrigin(req)`.
- **Cache Prevention**: All admin responses specify `Cache-Control: no-store` and `export const dynamic = 'force-dynamic'`.
- **Generic Auth Error**: Login failures for incorrect password or non-admin accounts return the identical generic error: `"Email atau kata sandi tidak valid."`.

### 4. Concurrency & Status Transitions
- Order status transitions are guarded in PostgreSQL via `admin_transition_order`:
  - Enforces row-level lock (`FOR UPDATE`) and checks `v_order.status = p_expected_status`. Concurrent edits return HTTP 409 Conflict.
  - Allowed transitions: `paid -> processing`, `processing -> shipped` (requires non-empty trimmed tracking number), `shipped -> completed`, `shipped -> shipped` (allowed typo fix for tracking number), and `pending_payment -> cancelled` (calls `expire_order` and best-effort cancels gateway VA).
  - Direct cancellation of paid orders (`paid -> cancelled`) is strictly forbidden and raises `ORDER_PAID_CANNOT_CANCEL`.


# Build production bundle
pnpm build
```

## Database Migrations

Apply migrations to your Supabase project using the Supabase CLI or Postgres client:
```bash
supabase db push
# or run files sequentially:
# supabase/migrations/20260518000001_extensions_and_enums.sql
# supabase/migrations/20260518000002_tables.sql
# supabase/migrations/20260518000003_functions.sql
# supabase/migrations/20260518000004_rls.sql
# supabase/migrations/20260518000005_storage.sql
# supabase/migrations/20260518000006_order_idempotency.sql
# supabase/migrations/20260518000007_payment_last_checked.sql
```
