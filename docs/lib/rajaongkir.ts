// lib/rajaongkir.ts  (SERVER ONLY: never import from a client component)
import 'server-only'

const BASE = 'https://rajaongkir.komerce.id/api/v1'

// Couriers named in the docs. Confirm the full list in the "courier code guide".
export const COURIERS = ['jne', 'jnt', 'sicepat'] as const

export type ShippingOption = {
  courier: string      // code, e.g. 'jne'
  courierName: string
  service: string
  description: string
  cost: number         // Rupiah
  etd: string
}

export class ShippingError extends Error {
  constructor(message: string, public code: 'UNAVAILABLE' | 'INVALID' | 'UPSTREAM') {
    super(message)
  }
}

// ---- tiny in-memory cache (per server instance; good enough for a demo) ----
const cache = new Map<string, { at: number; value: unknown }>()
export async function cached<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T
  const value = await fn()
  cache.set(key, { at: Date.now(), value })
  return value
}

export function authHeaders(): Record<string, string> {
  const key = process.env.RAJAONGKIR_SHIPPING_KEY
  if (!key) throw new ShippingError('RAJAONGKIR_SHIPPING_KEY is not set', 'UPSTREAM')
  // The docs example uses header `key`, but the best-practice list says
  // "Authorization: Bearer". If you get 401, switch to the Bearer line below.
  return { key }
  // return { Authorization: `Bearer ${key}` }
}

export async function calculateDomesticCost(args: {
  destinationId: number
  weightGram: number
  courier: string
}): Promise<ShippingOption[]> {
  const { destinationId, weightGram, courier } = args
  if (!Number.isInteger(destinationId) || destinationId <= 0) throw new ShippingError('Invalid destination', 'INVALID')
  if (!Number.isInteger(weightGram) || weightGram <= 0) throw new ShippingError('Invalid weight', 'INVALID')

  if (process.env.SHIPPING_MODE === 'mock') return mockOptions(courier, weightGram)

  const origin = process.env.RAJAONGKIR_ORIGIN_ID
  if (!origin) throw new ShippingError('RAJAONGKIR_ORIGIN_ID is not set', 'UPSTREAM')

  // Same destination + weight + courier gives the same answer: cache 10 min.
  return cached(`cost:${origin}:${destinationId}:${weightGram}:${courier}`, 10 * 60_000, async () => {
    const body = new URLSearchParams({
      origin,
      destination: String(destinationId),
      weight: String(weightGram), // grams, per docs
      courier,
    })

    let res: Response
    try {
      res = await fetch(`${BASE}/calculate/domestic-cost`, {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
        signal: AbortSignal.timeout(8000),
        cache: 'no-store',
      })
    } catch {
      throw new ShippingError('Shipping provider unreachable', 'UPSTREAM')
    }

    const json = await res.json().catch(() => null)
    const code: number | undefined = json?.meta?.code ?? res.status

    if (code === 200 && Array.isArray(json?.data)) {
      return json.data.map((d: any): ShippingOption => ({
        courier: String(d.code ?? courier),
        courierName: String(d.name ?? courier),
        service: String(d.service),
        description: String(d.description ?? ''),
        cost: Number(d.cost),
        etd: String(d.etd ?? ''),
      })).filter((o: ShippingOption) => Number.isFinite(o.cost) && o.cost >= 0)
    }
    // Docs: 400 "not found" is normal (courier cannot serve this route).
    if (code === 400 && /not found/i.test(json?.meta?.message ?? '')) return []
    if (code === 422) throw new ShippingError(`Invalid courier: ${courier}`, 'INVALID')
    throw new ShippingError(json?.meta?.message ?? 'Shipping provider error', 'UPSTREAM')
  })
}

function mockOptions(courier: string, weightGram: number): ShippingOption[] {
  const kg = Math.max(1, Math.ceil(weightGram / 1000))
  const base = { jne: 9000, jnt: 8000, sicepat: 7500 }[courier] ?? 10000
  return [
    { courier, courierName: courier.toUpperCase(), service: 'REG', description: 'Layanan Reguler', cost: base * kg, etd: '2-3 hari' },
    { courier, courierName: courier.toUpperCase(), service: 'EXPRESS', description: 'Layanan Cepat', cost: Math.round(base * 1.6) * kg, etd: '1 hari' },
  ]
}
