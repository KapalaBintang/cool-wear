import { ValidationError } from '@/shared/errors'
import { validateVoucherInput, type AdminVoucherInput } from '../domain/types'
import type { AdminRepository, AuditLogger } from './ports'

export function createCreateAdminVoucher(repo: AdminRepository, auditLogger?: AuditLogger) {
  return async function createAdminVoucher(
    input: AdminVoucherInput,
    actorId?: string
  ): Promise<{ id: string }> {
    const validation = validateVoucherInput(input)
    if (!validation.valid) {
      throw new ValidationError(validation.message || 'Input voucher tidak valid.')
    }

    const code = input.code.trim().toUpperCase()
    const result = await repo.createVoucher({
      ...input,
      code,
    })

    if (auditLogger && actorId) {
      await auditLogger.log({
        actorId,
        action: 'create_voucher',
        entity: 'voucher',
        entityId: result.id,
        detail: { code, type: input.type, value: input.value },
      })
    }

    return result
  }
}
