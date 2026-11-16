import type { Category } from '../domain/types'
import type { CatalogRepository } from './ports'

/**
 * Use case: Retrieve all available catalog categories.
 */
export async function listCategories(repository: CatalogRepository): Promise<Category[]> {
  return repository.listCategories()
}
