import type { CatalogRepository } from './ports'
import { ValidationError } from '@/shared/errors'

export interface VariantWeightInfo {
  variantId: string
  weightGram: number
  isActive: boolean
}

/**
 * Reads variant weights and verifies active status.
 * Throws ValidationError if any variant is missing or inactive.
 */
export async function getVariantWeights(
  repository: CatalogRepository,
  variantIds: string[]
): Promise<Map<string, VariantWeightInfo>> {
  if (variantIds.length === 0) {
    return new Map()
  }

  const items = await repository.getVariantsByIds(variantIds)
  const map = new Map<string, VariantWeightInfo>()

  for (const item of items) {
    map.set(item.variant.id, {
      variantId: item.variant.id,
      weightGram: item.product.weightGram,
      isActive: item.product.isActive,
    })
  }

  for (const id of variantIds) {
    const found = map.get(id)
    if (!found) {
      throw new ValidationError(
        `Variant ${id} not found in catalog`,
        'Salah satu varian produk tidak ditemukan atau sudah dihapus.'
      )
    }
    if (!found.isActive) {
      throw new ValidationError(
        `Product for variant ${id} is inactive`,
        'Salah satu produk yang dipilih saat ini tidak aktif.'
      )
    }
  }

  return map
}
