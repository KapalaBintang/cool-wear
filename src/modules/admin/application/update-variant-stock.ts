import { ValidationError } from '@/shared/errors'
import type { VariantStockUpdateItem } from '../domain/types'
import type { AdminRepository, AuditLogger } from './ports'

export function createUpdateVariantStock(repo: AdminRepository, auditLogger?: AuditLogger) {
  return async function updateVariantStock(
    updates: VariantStockUpdateItem[],
    actorId?: string
  ): Promise<void> {
    if (!updates || updates.length === 0) {
      throw new ValidationError('Daftar pembaruan stok tidak boleh kosong.')
    }

    for (const item of updates) {
      if (!item.variantId) {
        throw new ValidationError('ID varian wajib diisi.')
      }
      if (item.newStock < 0) {
        throw new ValidationError('Stok baru tidak boleh negatif.')
      }
      if (item.expectedStock < 0) {
        throw new ValidationError('Ekspektasi stok tidak valid.')
      }
    }

    await repo.updateVariantStock(updates)

    if (auditLogger && actorId) {
      await auditLogger.log({
        actorId,
        action: 'update_variant_stock',
        entity: 'stock',
        detail: { count: updates.length, updates },
      })
    }
  }
}
