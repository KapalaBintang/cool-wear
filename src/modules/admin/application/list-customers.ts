import type { AdminRepository } from './ports'
import type { CustomerSummary } from '../domain/types'

export const createListCustomers = (repo: AdminRepository) => {
  return async (query?: { search?: string }): Promise<CustomerSummary[]> => {
    return repo.listCustomers(query)
  }
}
