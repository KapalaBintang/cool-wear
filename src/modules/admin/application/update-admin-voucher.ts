import { NotFoundError, ValidationError } from '@/shared/errors'
import { validateVoucherInput, type AdminVoucherInput } from '../domain/types'
import type { AdminRepository, AuditLogger } from './ports'

export function createUpdateAdminVoucher(repo: AdminRepository, auditLogger?: AuditLogger) {
  return async function updateAdminVoucher(
    id: string,
    input: AdminVoucherInput,
    actorId?: string
  ): Promise<{ id: string }> {
    const existing = await repo.getVoucher(id)
    if (!existing) {
      throw new NotFoundError('Voucher tidak ditemukan.')
    }

    const validation = validateVoucherInput(input)
    if (!validation.valid) {
      throw new ValidationError(validation.message || 'Input voucher tidak valid.')
    }

    if (input.quota != null && input.quota < existing.usedCount) {
      throw new ValidationError(
        `Kuota penggunaan tidak boleh lebih kecil dari jumlah yang sudah dipakai (${existing.usedCount}).`
      )
    }

    const code = input.code.trim().toUpperCase()
    const result = await repo.updateVoucher(id, {
      ...input,
      code,
    })

    if (auditLogger && actorId) {
      await auditLogger.log({
        actorId,
        action: 'update_voucher',
        entity: 'voucher',
        entityId: id,
        detail: { code, type: input.type, value: input.value },
      })
    }

    return result
  }
}
