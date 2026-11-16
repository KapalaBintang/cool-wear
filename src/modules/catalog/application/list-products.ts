import type { Product, ProductFilterCriteria, PaginatedResult } from '../domain/types'
import type { CatalogRepository } from './ports'

/**
 * Use case: List catalog products with filtering, search, sorting, and pagination.
 */
export async function listProducts(
  repository: CatalogRepository,
  criteria?: ProductFilterCriteria
): Promise<PaginatedResult<Product>> {
  return repository.listProducts(criteria)
}
