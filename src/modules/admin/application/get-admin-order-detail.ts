import { NotFoundError } from '@/shared/errors'
import type { AdminOrderDetail } from '../domain/types'
import type { AdminRepository } from './ports'

export function createGetAdminOrderDetail(repo: AdminRepository) {
  return async (id: string): Promise<AdminOrderDetail> => {
    const order = await repo.getOrderDetail(id)
    if (!order) {
      throw new NotFoundError(
        `Order ${id} not found`,
        'Pesanan tidak ditemukan.'
      )
    }
    return order
  }
}
