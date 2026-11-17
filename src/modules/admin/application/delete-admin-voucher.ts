import { NotFoundError } from '@/shared/errors'
import type { AdminRepository, AuditLogger } from './ports'

export function createDeleteAdminVoucher(repo: AdminRepository, auditLogger?: AuditLogger) {
  return async function deleteAdminVoucher(
    id: string,
    actorId?: string
  ): Promise<{ id: string; action: 'deactivated' | 'deleted' }> {
    const existing = await repo.getVoucher(id)
    if (!existing) {
      throw new NotFoundError('Voucher tidak ditemukan.')
    }

    const result = await repo.deleteVoucher(id)

    if (auditLogger && actorId) {
      await auditLogger.log({
        actorId,
        action: result.action === 'deactivated' ? 'deactivate_voucher' : 'delete_voucher',
        entity: 'voucher',
        entityId: id,
        detail: { code: existing.code, action: result.action },
      })
    }

    return result
  }
}
