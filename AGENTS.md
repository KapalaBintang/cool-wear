# JPSCO storefront: engineering rules

## What this is
E-commerce site for JPSCO (kids' sportswear, jerseys, football/futsal kits), Indonesian UI.
Next.js (App Router) + TypeScript (strict) + Supabase (Postgres) + RajaOngkir/Komerce APIs.
The frontend components already exist. Do NOT change their visual design or markup unless a task
says so. Your job is the backend, the integrations, and wiring the frontend to real data.

## Architecture: modular monolith, ports and adapters (light)
Right-sized for a small store. Do not add CQRS, event sourcing, DDD aggregates, a DI framework,
an ORM, Redis, or microservices. If you think one is needed, stop and ask.

src/
  app/                     Next.js routes. THIN controllers only: parse -> call use case -> map result.
  modules/
    catalog/  shipping/  checkout/  payments/  vouchers/  admin/
      domain/              Pure TypeScript: types, value objects, business rules. No imports from
                           Next, Supabase, fetch, or env.
      application/         Use cases (one file per use case) + ports (interfaces) they depend on.
      infrastructure/      Adapters implementing ports: Supabase repositories, RajaOngkir client,
                           Komerce payment client. The ONLY place that touches the outside world.
      index.ts             Public API of the module. Other modules import only from here.
  shared/
    config/env.ts          Zod-validated env, server and public split. Fails fast at boot.
    errors/                AppError hierarchy + mapping to HTTP status and Indonesian user messages.
    http/                  Route helpers: parseBody, withErrorHandling, json responses.
    infra/supabase/        Admin client (server only), SSR client, generated DB types.
    lib/                   money, phone normalization, cache (behind a Cache port), logger.
  container.ts             Composition root: the only file that wires adapters into use cases.

Dependency rules (enforce with eslint `no-restricted-imports` or dependency-cruiser):
- domain imports nothing from the project except other domain files.
- application imports domain and its own ports only.
- infrastructure imports application ports + domain + shared.
- app/ imports use cases through container.ts. Never import Supabase or fetch third parties in app/.
- No cross-module imports of another module's internals (only its index.ts).
- Server-only code uses `import 'server-only'`.

## Code standards
- TypeScript strict. No `any` (use `unknown` + zod parse at boundaries). No non-null `!` without a comment.
- Validate every external input with zod: HTTP bodies, query strings, env, third-party API responses,
  webhook payloads. Parse third-party responses into domain types in the adapter (anti-corruption layer).
- Money is integer Rupiah. Never floats.
- Errors: throw typed AppError subclasses (NotFound, Validation, Conflict, Upstream, Unauthorized).
  Route handlers never leak internal messages. Log the cause, return a safe Indonesian message.
- Logging: structured, with a request id. Never log API keys, signatures, or full buyer PII
  (phone, email, address) at info level.
- Small functions, one responsibility, names that say what they do. No dead code, no TODO without an issue note.
- Comments explain WHY, never WHAT. Third-party quirks get a comment with the doc reference.
- Dependencies: no new package without a one-line justification in the PR description.
- Naming: files kebab-case, types PascalCase, use cases are verbs (`create-checkout.ts`).

## Security rules (non-negotiable)
- Secrets live only in server env. Nothing secret may start with NEXT_PUBLIC_.
- Supabase service_role key is used only in infrastructure code on the server.
- The browser may only read the public catalog. Orders, payments, vouchers are server-only (RLS on, no anon policies).
- Prices, weight, shipping cost and totals are ALWAYS recomputed on the server from the database and
  the provider. Never trust amounts sent by the client.
- Webhooks: verify signature over the RAW body, constant-time compare, idempotent processing.
- Order lookup by buyer requires order number + phone. Return the same 404 for both failures.

## Database
- `supabase/migrations/*.sql` is the source of truth. Business-critical writes (create order + reserve
  stock, mark paid, expire order) live in the Postgres functions already designed in the reference schema.
  Do not reimplement them in TypeScript.
- Generate types with `supabase gen types typescript` and use them in repositories.

## Testing
- Vitest. Use cases are tested with in-memory fakes of their ports (no network, no database).
- Adapters are tested against recorded fixtures of real API responses (store them in tests/fixtures).
- Critical paths must have tests: see Stage 7. Run `typecheck`, `lint`, `test` before saying a stage is done.

## How to work
1. Before coding a stage, write a short plan (files to create/change, decisions, open questions). Wait for approval.
2. One stage = one branch/commit series with clear messages.
3. If the third-party docs in this file do not cover something, DO NOT guess. List it under "Assumptions"
   and make it a single named constant or config so it can be fixed in one place.
4. After each stage report: what changed, how to run it, what is untested, assumptions made.

## Third-party API facts (ground truth. Do not invent endpoints or fields)

### RajaOngkir / Komerce Shipping Cost (auth header: `key: <RAJAONGKIR_SHIPPING_KEY>`)
Base: https://rajaongkir.komerce.id/api/v1
- GET  /destination/domestic-destination?search=<text>&limit=10&offset=0
  Searches city, district, subdistrict, village or zip code. Response:
  { meta:{message,code,status}, data:[{ id:number, label, province_name, city_name, district_name,
    subdistrict_name, zip_code }] }. 404 = no match, 422 = missing param.
- POST /calculate/domestic-cost, Content-Type application/x-www-form-urlencoded
  fields: origin (int id), destination (int id), weight (int, GRAMS), courier (string, ONE courier per request,
  e.g. jne, jnt, sicepat), price (optional). Response data:[{ name, code, service, description, cost, etd }].
  400 "not found" = courier cannot serve the route (normal). 400 "Missing Params". 422 "Invalid Courier".
- POST /track/waybill exists (resi tracking) but its schema is NOT documented here. Do not implement it yet.
- Docs contradict themselves on auth (header `key` in examples vs "Authorization: Bearer" in tips).
  Use `key`. Keep the header construction in ONE function so it can be switched.
- Debounce destination search on the client (300ms, min 3 chars); cache results server-side (1h).
  Cache cost results (10 min) keyed by origin+destination+weight+courier.

### Komerce Payment API (auth header: `x-api-key: <RAJAONGKIR_PAYMENT_KEY>`, JSON)
Sandbox base: https://api-sandbox.collaborator.komerce.id/user   Production: https://api.collaborator.komerce.id/user
- GET  /api/v1/user/methods -> data:[{ payment_type:'va'|'qris', display_name, bank_code, logo_url, min_amount, max_amount }]. Cache 1h.
- POST /api/v1/user/payment/create
  body: order_id (required, max 100 chars), payment_type ('bank_transfer' for VA | 'qris'), channel_code (VA only, from methods),
  amount (int, min 10000), customer{name,email(required, valid),phone}, items[{name,quantity,price}],
  expiry_duration (VA only, seconds, min 3600), callback_url (optional), callback_API_KEY (required if callback_url;
  the docs also spell it callback_api_key in one curl. Keep the field name in ONE constant).
  response data: { payment_id, payment_url, va_number?, bank_code?, bank_name?, qr_string? (QRIS), amount, status, expired_at, created_at }.
- GET  /api/v1/user/payment/status/{payment_id} -> data:{ payment_id, order_id, amount, merchant_receives, status, paid_at, ... }
  status: PENDING | PAID | EXPIRED | CANCELED. Rate limit: 1 request per 3 seconds per payment_id.
  Note: expired_at in this response is "YYYY-MM-DD HH:mm:ss" with no timezone. Do not parse it.
- POST /api/v1/user/payment/cancel { payment_id, reason }  (only PENDING; VA only has real effect)
- QRIS expires after a FIXED 5 minutes. VA expiry is configurable (min 1 hour). Fees are charged to the merchant:
  VA flat Rp4.440; QRIS 0.29% (<= Rp100.000) or ~0.99% (above).
- Callback (webhook): header `X-Callback-Api-Key` carries HMAC-SHA256 of the RAW request body, keyed with OUR callback key
  (the one we sent as callback_API_KEY). The docs do not say hex or base64: accept both in ONE function.
  The callback PAYLOAD SCHEMA IS NOT DOCUMENTED: only read the payment id from it, then call the status API and
  treat that response as the source of truth. Respond 200 on success, 401/403 on bad signature.
- Sandbox has a "Simulate Payment" button on payment_url. Callbacks cannot reach localhost.

## Known unknowns (keep each behind one constant/function and list them in the README)
- Auth header details for shipping, callback field casing, signature encoding, whether order_id must be unique
  per payment attempt, whether items must sum to amount, webhook payload shape, max VA expiry_duration.