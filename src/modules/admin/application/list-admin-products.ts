import type { AdminProductItem } from '../domain/types'
import type { AdminRepository } from './ports'

export function createListAdminProducts(repo: AdminRepository) {
  return async function listAdminProducts(query?: {
    search?: string
    category?: string
  }): Promise<AdminProductItem[]> {
    return repo.listProducts(query)
  }
}
