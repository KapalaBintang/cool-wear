import { describe, it, expect, beforeEach } from 'vitest'
import { InMemoryAdminRepository } from '../fakes/in-memory-admin-repository'
import {
  createCreateAdminProduct,
  createUpdateAdminProduct,
  createToggleProductActive,
  createDeleteAdminProduct,
  createUpdateVariantStock,
  createCreateAdminVoucher,
  createUpdateAdminVoucher,
  createDeleteAdminVoucher,
  createCreateProductImageUploadUrl,
  MAX_ACTIVE_PRODUCTS,
} from '@/modules/admin'
import { ConflictError, NotFoundError, ValidationError } from '@/shared/errors'

describe('Stage 6c: Admin CRUD (Products, Stock, Images, Vouchers)', () => {
  let repo: InMemoryAdminRepository
  const actorId = 'admin-user-123'

  beforeEach(() => {
    repo = new InMemoryAdminRepository()
  })

  describe('Product CRUD & 30-Product Limit', () => {
    it('creates a product with variants and logs audit event', async () => {
      const createProduct = createCreateAdminProduct(repo, repo)
      const result = await createProduct(
        {
          name: 'Jersey Home Garuda Junior',
          description: 'Jersey home resmi anak.',
          material: 'Dry-fit',
          price: 129000,
          comparePrice: 149000,
          weightGram: 250,
          isActive: true,
          images: ['https://example.com/img1.jpg'],
          variants: [
            { size: 'S', color: 'Merah', stock: 15 },
            { size: 'M', color: 'Merah', stock: 20 },
          ],
        },
        actorId
      )

      expect(result.id).toBeDefined()
      const created = await repo.getProduct(result.id)
      expect(created).not.toBeNull()
      expect(created?.name).toBe('Jersey Home Garuda Junior')
      expect(created?.variants.length).toBe(2)
      expect(created?.totalStock).toBe(35)

      // Audit log recorded
      const log = repo.auditLogs.find((l) => l.action === 'create_product')
      expect(log).toBeDefined()
      expect(log?.actorId).toBe(actorId)
      expect(log?.entityId).toBe(result.id)
    })

    it('enforces 30 active products limit', async () => {
      const createProduct = createCreateAdminProduct(repo, repo)

      // Seed 30 active products
      for (let i = 1; i <= MAX_ACTIVE_PRODUCTS; i++) {
        await repo.createProduct({
          name: `Produk ${i}`,
          description: 'Deskripsi',
          material: 'Bahan',
          price: 100000,
          isActive: true,
          images: [],
          variants: [{ size: 'All Size', color: 'Default', stock: 10 }],
        })
      }

      expect(await repo.countActiveProducts()).toBe(30)

      // 31st active product must be rejected
      await expect(
        createProduct(
          {
            name: 'Produk 31',
            description: 'Deskripsi',
            material: 'Bahan',
            price: 100000,
            isActive: true,
            images: [],
            variants: [{ size: 'All Size', color: 'Default', stock: 5 }],
          },
          actorId
        )
      ).rejects.toThrow(ConflictError)

      // But creating an inactive product is allowed
      const inactiveRes = await createProduct(
        {
          name: 'Produk Inaktif 31',
          description: 'Deskripsi',
          material: 'Bahan',
          price: 100000,
          isActive: false,
          images: [],
          variants: [{ size: 'All Size', color: 'Default', stock: 5 }],
        },
        actorId
      )
      expect(inactiveRes.id).toBeDefined()
    })

    it('rejects activating a product if limit is reached', async () => {
      const toggleActive = createToggleProductActive(repo, repo)

      // Seed 30 active products
      for (let i = 1; i <= 30; i++) {
        await repo.createProduct({
          name: `Produk Aktif ${i}`,
          description: 'Desc',
          material: 'Bahan',
          price: 100000,
          isActive: true,
          images: [],
          variants: [{ size: 'All Size', color: 'Default', stock: 5 }],
        })
      }

      // Create 1 draft product
      const draft = await repo.createProduct({
        name: 'Draft Produk',
        description: 'Desc',
        material: 'Bahan',
        price: 100000,
        isActive: false,
        images: [],
        variants: [{ size: 'All Size', color: 'Default', stock: 5 }],
      })

      // Attempting to activate should throw ConflictError
      await expect(toggleActive(draft.id, true, actorId)).rejects.toThrow(ConflictError)
    })

    it('archives product if referenced by order items; hard deletes if not', async () => {
      const deleteProduct = createDeleteAdminProduct(repo, repo)

      // Product 1: referenced by order
      const { id: p1Id } = await repo.createProduct({
        name: 'Produk Dipesan',
        description: 'Desc',
        material: 'Bahan',
        price: 100000,
        isActive: true,
        images: [],
        variants: [{ id: 'var-ordered-1', size: 'M', color: 'Merah', stock: 5 }],
      })
      repo.orderedVariantIds.add('var-ordered-1')

      // Product 2: unreferenced
      const { id: p2Id } = await repo.createProduct({
        name: 'Produk Baru Tanpa Order',
        description: 'Desc',
        material: 'Bahan',
        price: 100000,
        isActive: true,
        images: [],
        variants: [{ id: 'var-unreferenced-2', size: 'L', color: 'Biru', stock: 5 }],
      })

      // Delete Product 1 -> archived
      const res1 = await deleteProduct(p1Id, actorId)
      expect(res1.action).toBe('archived')
      const p1 = await repo.getProduct(p1Id)
      expect(p1?.isActive).toBe(false)

      // Delete Product 2 -> deleted
      const res2 = await deleteProduct(p2Id, actorId)
      expect(res2.action).toBe('deleted')
      const p2 = await repo.getProduct(p2Id)
      expect(p2).toBeNull()
    })
  })

  describe('updateProduct', () => {
    it('updates product name, price and images', async () => {
      const updateProduct = createUpdateAdminProduct(repo, repo)
      const { id } = await repo.createProduct({
        name: 'Jersey Lama',
        description: 'Desc lama',
        material: 'Bahan',
        price: 100000,
        isActive: true,
        images: ['https://example.com/old.jpg'],
        variants: [{ id: 'var-upd-1', size: 'M', color: 'Hitam', stock: 10 }],
      })

      await updateProduct(
        {
          id,
          name: 'Jersey Baru',
          description: 'Desc baru',
          material: 'Dry-fit',
          price: 149000,
          comparePrice: 149000,
          weightGram: 300,
          isActive: true,
          isNew: true,
          isBestSeller: false,
          images: ['https://example.com/new.jpg'],
          variants: [{ id: 'var-upd-1', size: 'M', color: 'Hitam', stock: 12 }],
        },
        actorId
      )

      const updated = await repo.getProduct(id)
      expect(updated?.name).toBe('Jersey Baru')
      expect(updated?.price).toBe(149000)
      expect(updated?.images).toEqual(['https://example.com/new.jpg'])
      expect(updated?.variants[0].stock).toBe(12)
    })

    it('upserts new variant (no id sent) without unique-constraint error', async () => {
      const updateProduct = createUpdateAdminProduct(repo, repo)
      const { id } = await repo.createProduct({
        name: 'Produk Varian',
        description: 'Desc',
        material: 'Bahan',
        price: 100000,
        isActive: true,
        images: [],
        variants: [{ id: 'var-exist-1', size: 'S', color: 'Merah', stock: 5 }],
      })

      // Send variant without ID — in-memory fake should append new variant, not duplicate
      await updateProduct(
        {
          id,
          name: 'Produk Varian',
          description: 'Desc',
          material: 'Bahan',
          price: 100000,
          isActive: true,
          images: [],
          variants: [
            { id: 'var-exist-1', size: 'S', color: 'Merah', stock: 8 },
            { size: 'L', color: 'Merah', stock: 3 },
          ],
        },
        actorId
      )

      const updated = await repo.getProduct(id)
      expect(updated?.variants.length).toBe(2)
      const sizes = updated!.variants.map((v) => v.size).sort()
      expect(sizes).toEqual(['L', 'S'])
      expect(updated?.totalStock).toBe(11)
    })

    it('throws NotFoundError when product does not exist', async () => {
      const updateProduct = createUpdateAdminProduct(repo, repo)
      await expect(
        updateProduct(
          {
            id: 'non-existent-id',
            name: 'Ghost',
            description: '',
            material: '',
            price: 50000,
            isActive: false,
            images: [],
            variants: [{ size: 'M', color: 'Hitam', stock: 0 }],
          },
          actorId
        )
      ).rejects.toThrow(NotFoundError)
    })
  })

  describe('Stock Concurrency', () => {
    it('successfully updates variant stock when expected stock matches', async () => {
      const updateStock = createUpdateVariantStock(repo, repo)

      const { id: pId } = await repo.createProduct({
        name: 'Jersey Latihan',
        description: 'Desc',
        material: 'Bahan',
        price: 99000,
        isActive: true,
        images: [],
        variants: [{ id: 'var-stock-1', size: 'M', color: 'Hitam', stock: 10 }],
      })

      await updateStock(
        [{ variantId: 'var-stock-1', expectedStock: 10, newStock: 15 }],
        actorId
      )

      const p = await repo.getProduct(pId)
      expect(p?.variants[0].stock).toBe(15)
      expect(p?.totalStock).toBe(15)
    })

    it('throws ConflictError (409) when expected stock does not match (concurrency collision)', async () => {
      const updateStock = createUpdateVariantStock(repo, repo)

      await repo.createProduct({
        name: 'Jersey Latihan',
        description: 'Desc',
        material: 'Bahan',
        price: 99000,
        isActive: true,
        images: [],
        variants: [{ id: 'var-stock-collide', size: 'M', color: 'Hitam', stock: 10 }],
      })

      // Another session changed stock from 10 to 8
      await updateStock([{ variantId: 'var-stock-collide', expectedStock: 10, newStock: 8 }])

      // Old tab trying to update expecting 10
      await expect(
        updateStock(
          [{ variantId: 'var-stock-collide', expectedStock: 10, newStock: 15 }],
          actorId
        )
      ).rejects.toThrow(ConflictError)
    })
  })

  describe('Voucher CRUD & Rules', () => {
    it('creates and validates vouchers correctly', async () => {
      const createVoucher = createCreateAdminVoucher(repo, repo)

      // Valid percentage voucher
      const res = await createVoucher(
        {
          code: 'DISKON20',
          type: 'percent',
          value: 20,
          minPurchase: 100000,
          maxDiscount: 25000,
          quota: 50,
          startsAt: '2026-05-01',
          endsAt: '2026-06-01',
        },
        actorId
      )
      expect(res.id).toBeDefined()

      // Invalid: percent > 100
      await expect(
        createVoucher(
          {
            code: 'DISKON150',
            type: 'percent',
            value: 150,
            minPurchase: 0,
          },
          actorId
        )
      ).rejects.toThrow(ValidationError)

      // Invalid: fixed discount with maxDiscount
      await expect(
        createVoucher(
          {
            code: 'NOMINALMAX',
            type: 'fixed',
            value: 20000,
            minPurchase: 50000,
            maxDiscount: 10000,
          },
          actorId
        )
      ).rejects.toThrow(ValidationError)

      // Invalid: endsAt before startsAt
      await expect(
        createVoucher(
          {
            code: 'INVALIDDATE',
            type: 'percent',
            value: 10,
            minPurchase: 0,
            startsAt: '2026-06-01',
            endsAt: '2026-05-01',
          },
          actorId
        )
      ).rejects.toThrow(ValidationError)
    })

    it('deactivates voucher with used_count > 0; deletes if used_count == 0', async () => {
      const deleteVoucher = createDeleteAdminVoucher(repo, repo)

      // Voucher 1: usedCount > 0
      const { id: v1Id } = await repo.createVoucher({
        code: 'SUDAHDIPAKAI',
        type: 'fixed',
        value: 10000,
        minPurchase: 50000,
      })
      const v1 = await repo.getVoucher(v1Id)
      v1!.usedCount = 5

      // Voucher 2: never used
      const { id: v2Id } = await repo.createVoucher({
        code: 'BELUMDIPAKAI',
        type: 'percent',
        value: 10,
        minPurchase: 50000,
      })

      // Delete v1 -> deactivated
      const res1 = await deleteVoucher(v1Id, actorId)
      expect(res1.action).toBe('deactivated')
      const updatedV1 = await repo.getVoucher(v1Id)
      expect(updatedV1?.isActive).toBe(false)

      // Delete v2 -> deleted
      const res2 = await deleteVoucher(v2Id, actorId)
      expect(res2.action).toBe('deleted')
      const updatedV2 = await repo.getVoucher(v2Id)
      expect(updatedV2).toBeNull()
    })
  })

  describe('Image Upload Validation', () => {
    it('accepts valid MIME types and rejects invalid ones', async () => {
      const createUploadUrl = createCreateProductImageUploadUrl(repo)

      // Valid JPEG
      const jpegRes = await createUploadUrl('product.jpg', 'image/jpeg', 1024 * 500)
      expect(jpegRes.signedUrl).toBeDefined()
      expect(jpegRes.publicUrl).toBeDefined()

      // Valid WebP
      const webpRes = await createUploadUrl('product.webp', 'image/webp', 1024 * 300)
      expect(webpRes.signedUrl).toBeDefined()

      // Invalid SVG
      await expect(createUploadUrl('icon.svg', 'image/svg+xml')).rejects.toThrow(
        ValidationError
      )

      // Invalid file size > 5MB
      await expect(
        createUploadUrl('large.png', 'image/png', 6 * 1024 * 1024)
      ).rejects.toThrow(ValidationError)
    })
  })
})
