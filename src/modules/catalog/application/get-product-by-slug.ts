import type { Product } from '../domain/types'
import type { CatalogRepository } from './ports'

/**
 * Use case: Retrieve a product by its unique URL slug.
 */
export async function getProductBySlug(
  repository: CatalogRepository,
  slug: string
): Promise<Product | null> {
  const normalizedSlug = slug.trim().toLowerCase()
  if (!normalizedSlug) return null
  return repository.getProductBySlug(normalizedSlug)
}
