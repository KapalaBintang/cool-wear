import type { AdminOrderSummary, ListOrdersQuery } from '../domain/types'
import type { AdminRepository } from './ports'

export function createListAdminOrders(repo: AdminRepository) {
  return async (query: ListOrdersQuery): Promise<{ orders: AdminOrderSummary[]; total: number }> => {
    return repo.listOrders(query)
  }
}
