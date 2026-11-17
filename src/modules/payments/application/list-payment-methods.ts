import type { PaymentMethod } from '../domain/types'
import type { Cache, PaymentGateway } from './ports'

export interface ListPaymentMethodsDeps {
  gateway: PaymentGateway
  cache?: Cache
}

const CACHE_KEY = 'pay:methods'
const CACHE_TTL_MS = 60 * 60 * 1000 // 1 hour

export function createListPaymentMethods({ gateway, cache }: ListPaymentMethodsDeps) {
  return async function listPaymentMethods(): Promise<PaymentMethod[]> {
    if (cache) {
      const cached = await cache.get<PaymentMethod[]>(CACHE_KEY)
      if (cached) {
        return cached
      }
    }

    const methods = await gateway.listMethods()

    if (cache && methods.length > 0) {
      await cache.set(CACHE_KEY, methods, CACHE_TTL_MS)
    }

    return methods
  }
}
