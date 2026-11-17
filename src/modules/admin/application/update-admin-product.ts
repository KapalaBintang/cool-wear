import { ConflictError, NotFoundError, ValidationError } from '@/shared/errors'
import { MAX_ACTIVE_PRODUCTS, type AdminProductInput } from '../domain/types'
import type { AdminRepository, AuditLogger } from './ports'

export function createUpdateAdminProduct(repo: AdminRepository, auditLogger?: AuditLogger) {
  return async function updateAdminProduct(
    input: AdminProductInput & { id: string },
    actorId?: string
  ): Promise<{ id: string }> {
    const existing = await repo.getProduct(input.id)
    if (!existing) {
      throw new NotFoundError('Produk tidak ditemukan.')
    }

    const name = input.name?.trim()
    if (!name) {
      throw new ValidationError('Nama produk wajib diisi.')
    }

    if (input.price < 0) {
      throw new ValidationError('Harga produk tidak boleh negatif.')
    }

    if (input.comparePrice != null && input.comparePrice < input.price) {
      throw new ValidationError('Harga coret harus lebih besar atau sama dengan harga jual.')
    }

    const newActive = input.isActive ?? existing.isActive
    if (newActive && !existing.isActive) {
      const activeCount = await repo.countActiveProducts()
      if (activeCount >= MAX_ACTIVE_PRODUCTS) {
        throw new ConflictError(
          `Batas maksimum ${MAX_ACTIVE_PRODUCTS} produk aktif telah tercapai. Nonaktifkan produk lain terlebih dahulu.`
        )
      }
    }

    const result = await repo.updateProduct({
      ...input,
      name,
      isActive: newActive,
    })

    if (auditLogger && actorId) {
      await auditLogger.log({
        actorId,
        action: 'update_product',
        entity: 'product',
        entityId: input.id,
        detail: { name, price: input.price },
      })
    }

    return result
  }
}
