import { ValidationError } from '@/shared/errors'
import type { AdminRepository, AuditLogger } from './ports'

export type MarkRefundedUseCaseInput = {
  paymentId: string
  note: string
  actorId: string
}

export function createMarkPaymentRefunded(
  repo: AdminRepository,
  auditLogger: AuditLogger
) {
  return async (input: MarkRefundedUseCaseInput): Promise<void> => {
    const trimmedNote = input.note.trim()
    if (!trimmedNote) {
      throw new ValidationError(
        'Refund note is required',
        'Catatan pengembalian dana wajib diisi.'
      )
    }

    await repo.markPaymentRefunded({
      paymentId: input.paymentId,
      note: trimmedNote,
      actorId: input.actorId,
    })

    await auditLogger.log({
      actorId: input.actorId,
      action: 'mark_refunded',
      entity: 'payment',
      entityId: input.paymentId,
      detail: {
        note: trimmedNote,
      },
    })
  }
}
