import type { Destination, ShippingOption, Weight } from '../domain/types'

export interface DestinationSearch {
  search(query: string): Promise<Destination[]>
}

export interface ShippingRateProvider {
  calculateCost(args: {
    destinationId: number
    weightGram: number
    courier: string
  }): Promise<ShippingOption[]>
}

export interface CartWeightReader {
  getCartWeight(items: Array<{ variantId: string; quantity: number }>): Promise<Weight>
}

export type { Cache } from '@/shared/ports/cache'
