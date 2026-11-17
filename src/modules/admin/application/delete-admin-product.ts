import { NotFoundError } from '@/shared/errors'
import type { AdminRepository, AuditLogger } from './ports'

export function createDeleteAdminProduct(repo: AdminRepository, auditLogger?: AuditLogger) {
  return async function deleteAdminProduct(
    id: string,
    actorId?: string
  ): Promise<{ id: string; action: 'archived' | 'deleted' }> {
    const existing = await repo.getProduct(id)
    if (!existing) {
      throw new NotFoundError('Produk tidak ditemukan.')
    }

    const result = await repo.deleteProduct(id)

    if (auditLogger && actorId) {
      await auditLogger.log({
        actorId,
        action: result.action === 'archived' ? 'archive_product' : 'delete_product',
        entity: 'product',
        entityId: id,
        detail: { productName: existing.name, action: result.action },
      })
    }

    return result
  }
}
