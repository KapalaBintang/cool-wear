import type { CartVariantItem, CatalogRepository } from './ports'

/**
 * Use case: Retrieve authoritative cart variant details for a list of variant IDs.
 */
export async function getCartItems(
  repository: CatalogRepository,
  variantIds: string[]
): Promise<CartVariantItem[]> {
  const uniqueIds = Array.from(new Set(variantIds.filter(Boolean)))
  if (uniqueIds.length === 0) return []
  return repository.getVariantsByIds(uniqueIds)
}
