import { ConflictError, NotFoundError } from '@/shared/errors'
import { MAX_ACTIVE_PRODUCTS } from '../domain/types'
import type { AdminRepository, AuditLogger } from './ports'

export function createToggleProductActive(repo: AdminRepository, auditLogger?: AuditLogger) {
  return async function toggleProductActive(
    id: string,
    isActive: boolean,
    actorId?: string
  ): Promise<{ id: string; isActive: boolean }> {
    const existing = await repo.getProduct(id)
    if (!existing) {
      throw new NotFoundError('Produk tidak ditemukan.')
    }

    if (isActive && !existing.isActive) {
      const activeCount = await repo.countActiveProducts()
      if (activeCount >= MAX_ACTIVE_PRODUCTS) {
        throw new ConflictError(
          `Batas maksimum ${MAX_ACTIVE_PRODUCTS} produk aktif telah tercapai. Nonaktifkan produk lain terlebih dahulu.`
        )
      }
    }

    const result = await repo.toggleProductActive(id, isActive)

    if (auditLogger && actorId) {
      await auditLogger.log({
        actorId,
        action: 'toggle_product_active',
        entity: 'product',
        entityId: id,
        detail: { productName: existing.name, isActive },
      })
    }

    return result
  }
}
