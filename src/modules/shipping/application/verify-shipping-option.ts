import type { ShippingRateProvider, CartWeightReader } from './ports'
import type { ShippingOption } from '../domain/types'
import { NotFoundError, ValidationError } from '@/shared/errors'

export interface VerifyShippingOptionDeps {
  rateProvider: ShippingRateProvider
  cartWeightReader: CartWeightReader
}

export interface VerifyShippingOptionInput {
  destinationId: number
  items: Array<{ variantId: string; quantity: number }>
  courier: string
  service: string
}

/**
 * Re-prices the selected courier service against the shipping rate provider.
 * NEVER trusts the cost submitted by the client.
 */
export async function verifyShippingOption(
  deps: VerifyShippingOptionDeps,
  input: VerifyShippingOptionInput
): Promise<ShippingOption> {
  const { destinationId, items, courier, service } = input

  if (!Number.isInteger(destinationId) || destinationId <= 0) {
    throw new ValidationError('Invalid destinationId', 'ID destinasi tidak valid.')
  }
  if (!courier || !service) {
    throw new ValidationError('Missing courier or service', 'Kurir dan layanan pengiriman wajib dipilih.')
  }

  // 1. Authoritative server-side weight from DB
  const weight = await deps.cartWeightReader.getCartWeight(items)

  // 2. Fetch real options directly from the provider for the specified courier
  const options = await deps.rateProvider.calculateCost({
    destinationId,
    weightGram: weight.grams,
    courier,
  })

  // 3. Find exact matching service (case-insensitive comparison)
  const normalizedService = service.trim().toLowerCase()
  const matched = options.find((opt) => opt.service.trim().toLowerCase() === normalizedService)

  if (!matched) {
    throw new NotFoundError(
      `Shipping service ${service} for courier ${courier} is no longer available`,
      'Layanan pengiriman yang dipilih sudah tidak tersedia untuk rute atau berat pesanan ini. Silakan pilih layanan lain.'
    )
  }

  return matched
}
