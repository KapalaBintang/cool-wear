import { NotFoundError } from '@/shared/errors'
import type { AdminRepository, AuditLogger } from './ports'

export function createToggleVoucherActive(repo: AdminRepository, auditLogger?: AuditLogger) {
  return async function toggleVoucherActive(
    id: string,
    isActive: boolean,
    actorId?: string
  ): Promise<{ id: string; isActive: boolean }> {
    const existing = await repo.getVoucher(id)
    if (!existing) {
      throw new NotFoundError('Voucher tidak ditemukan.')
    }

    const result = await repo.toggleVoucherActive(id, isActive)

    if (auditLogger && actorId) {
      await auditLogger.log({
        actorId,
        action: 'toggle_voucher_active',
        entity: 'voucher',
        entityId: id,
        detail: { code: existing.code, isActive },
      })
    }

    return result
  }
}
