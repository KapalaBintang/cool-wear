import type { AdminVoucherItem } from '../domain/types'
import type { AdminRepository } from './ports'

export function createListAdminVouchers(repo: AdminRepository) {
  return async function listAdminVouchers(): Promise<AdminVoucherItem[]> {
    return repo.listVouchers()
  }
}
