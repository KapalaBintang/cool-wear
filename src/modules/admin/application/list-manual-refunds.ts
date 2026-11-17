import type { ManualRefundItem } from '../domain/types'
import type { AdminRepository } from './ports'

export function createListManualRefunds(repo: AdminRepository) {
  return async (): Promise<ManualRefundItem[]> => {
    return repo.listManualRefunds()
  }
}
