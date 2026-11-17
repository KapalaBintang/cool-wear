import type { ShippingRateProvider, CartWeightReader, Cache } from './ports'
import type { ShippingOption } from '../domain/types'
import { UpstreamError, ValidationError } from '@/shared/errors'

export interface QuoteShippingDeps {
  rateProvider: ShippingRateProvider
  cartWeightReader: CartWeightReader
  cache: Cache
  originId: string
  couriers?: string[]
}

export interface QuoteShippingInput {
  destinationId: number
  items: Array<{ variantId: string; quantity: number }>
  couriers?: string[]
}

export interface ShippingQuoteResult {
  weightGram: number
  options: ShippingOption[]
}

const COST_CACHE_TTL_MS = 10 * 60 * 1000 // 10 minutes
const EMPTY_COST_TTL_MS = 60 * 1000 // 60 seconds

export async function quoteShipping(
  deps: QuoteShippingDeps,
  input: QuoteShippingInput
): Promise<ShippingQuoteResult> {
  const { destinationId, items } = input
  if (!Number.isInteger(destinationId) || destinationId <= 0) {
    throw new ValidationError('Invalid destinationId', 'ID destinasi tidak valid.')
  }
  if (!Array.isArray(items) || items.length === 0) {
    throw new ValidationError('Items cannot be empty', 'Keranjang belanja tidak boleh kosong.')
  }

  // 1. Calculate weight server-side from DB
  const weight = await deps.cartWeightReader.getCartWeight(items)
  const couriersToQuery = input.couriers || deps.couriers || ['jne', 'jnt', 'sicepat']
  const origin = deps.originId || 'default'

  // 2. Query couriers in parallel
  const results = await Promise.allSettled(
    couriersToQuery.map(async (courier) => {
      const cacheKey = `cost:${origin}:${destinationId}:${weight.grams}:${courier}`
      const cached = await deps.cache.get<ShippingOption[]>(cacheKey)
      if (cached !== null) {
        return cached
      }

      try {
        const options = await deps.rateProvider.calculateCost({
          destinationId,
          weightGram: weight.grams,
          courier,
        })

        if (options.length > 0) {
          await deps.cache.set(cacheKey, options, COST_CACHE_TTL_MS)
        } else {
          // Legitimate empty result (route not served by this courier)
          await deps.cache.set(cacheKey, [], EMPTY_COST_TTL_MS)
        }

        return options
      } catch (err: unknown) {
        // If 422 Invalid Courier: log at error level and skip (never fail whole quote)
        const is422 =
          err instanceof ValidationError ||
          (err instanceof Error && /422|invalid courier/i.test(err.message))

        if (is422) {
          console.error(`[Shipping] Courier ${courier} returned 422 invalid courier, skipping:`, err)
          return []
        }

        // Rethrow for allSettled so we can detect total upstream failure
        throw err
      }
    })
  )

  const fulfilledOptions: ShippingOption[] = []
  let rejectedCount = 0

  for (const r of results) {
    if (r.status === 'fulfilled') {
      fulfilledOptions.push(...r.value)
    } else {
      rejectedCount++
      console.warn('[Shipping] Courier calculation failed:', r.reason)
    }
  }

  // If ALL couriers threw an upstream failure and no options are available
  if (fulfilledOptions.length === 0 && rejectedCount === couriersToQuery.length) {
    throw new UpstreamError(
      'All shipping couriers failed to respond',
      'Layanan pengiriman sementara tidak dapat dihubungi. Silakan coba lagi.'
    )
  }

  // 3. Sort by cost ascending
  fulfilledOptions.sort((a, b) => a.cost - b.cost)

  return {
    weightGram: weight.grams,
    options: fulfilledOptions,
  }
}
