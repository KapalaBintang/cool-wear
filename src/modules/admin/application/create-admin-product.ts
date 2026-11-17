import { ConflictError, ValidationError } from '@/shared/errors'
import { MAX_ACTIVE_PRODUCTS, type AdminProductInput } from '../domain/types'
import type { AdminRepository, AuditLogger } from './ports'

export function createCreateAdminProduct(repo: AdminRepository, auditLogger?: AuditLogger) {
  return async function createAdminProduct(
    input: AdminProductInput,
    actorId?: string
  ): Promise<{ id: string }> {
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

    const isActive = input.isActive ?? true
    if (isActive) {
      const activeCount = await repo.countActiveProducts()
      if (activeCount >= MAX_ACTIVE_PRODUCTS) {
        throw new ConflictError(
          `Batas maksimum ${MAX_ACTIVE_PRODUCTS} produk aktif telah tercapai. Nonaktifkan produk lain terlebih dahulu.`
        )
      }
    }

    const result = await repo.createProduct({
      ...input,
      name,
      isActive,
    })

    if (auditLogger && actorId) {
      await auditLogger.log({
        actorId,
        action: 'create_product',
        entity: 'product',
        entityId: result.id,
        detail: { name, price: input.price, variantsCount: input.variants.length },
      })
    }

    return result
  }
}
