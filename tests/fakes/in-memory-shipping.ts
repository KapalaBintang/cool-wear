import type {
  DestinationSearch,
  ShippingRateProvider,
  CartWeightReader,
  Cache,
  Destination,
  ShippingOption,
} from '@/modules/shipping'
import { Weight } from '@/modules/shipping'
import { ValidationError, UpstreamError } from '@/shared/errors'

export class FakeCache implements Cache {
  public store = new Map<string, { expiresAt: number; value: unknown }>()

  async get<T>(key: string): Promise<T | null> {
    const entry = this.store.get(key)
    if (!entry) return null
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key)
      return null
    }
    return entry.value as T
  }

  async set<T>(key: string, value: T, ttlMs: number): Promise<void> {
    this.store.set(key, { expiresAt: Date.now() + ttlMs, value })
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key)
  }

  async clear(): Promise<void> {
    this.store.clear()
  }
}

export class FakeDestinationSearch implements DestinationSearch {
  constructor(public destinations: Destination[] = []) {}

  async search(query: string): Promise<Destination[]> {
    const q = query.toLowerCase()
    return this.destinations.filter((d) => d.label.toLowerCase().includes(q) || d.city.toLowerCase().includes(q))
  }
}

export class FakeShippingRateProvider implements ShippingRateProvider {
  public failCouriers = new Set<string>()
  public invalidCouriers = new Set<string>()
  public customResponses = new Map<string, ShippingOption[]>()

  async calculateCost(args: {
    destinationId: number
    weightGram: number
    courier: string
  }): Promise<ShippingOption[]> {
    if (this.failCouriers.has(args.courier)) {
      throw new UpstreamError(`Courier ${args.courier} server timeout`, 'Kurir gagal merespons.')
    }
    if (this.invalidCouriers.has(args.courier)) {
      throw new ValidationError(`Invalid courier: ${args.courier}`, 'Kurir tidak valid.')
    }

    if (this.customResponses.has(args.courier)) {
      return this.customResponses.get(args.courier)!
    }

    const kg = Math.max(1, Math.ceil(args.weightGram / 1000))
    return [
      {
        courier: args.courier,
        courierName: args.courier.toUpperCase(),
        service: 'REG',
        description: 'Layanan Reguler',
        cost: 10000 * kg,
        etd: '2-3 hari',
      },
    ]
  }
}

export class FakeCartWeightReader implements CartWeightReader {
  public variantWeights = new Map<string, { weightGram: number; isActive: boolean }>()
  public packagingWeight = 0

  constructor(variantWeights?: Record<string, { weightGram: number; isActive: boolean }>, packagingWeight = 0) {
    if (variantWeights) {
      Object.entries(variantWeights).forEach(([id, w]) => this.variantWeights.set(id, w))
    }
    this.packagingWeight = packagingWeight
  }

  async getCartWeight(items: Array<{ variantId: string; quantity: number }>): Promise<Weight> {
    let total = this.packagingWeight
    for (const item of items) {
      const entry = this.variantWeights.get(item.variantId)
      if (!entry) {
        throw new ValidationError(`Variant ${item.variantId} not found`, 'Varian produk tidak ditemukan.')
      }
      if (!entry.isActive) {
        throw new ValidationError(`Variant ${item.variantId} is inactive`, 'Produk tidak aktif.')
      }
      total += entry.weightGram * item.quantity
    }
    return Weight.fromGrams(total)
  }
}
