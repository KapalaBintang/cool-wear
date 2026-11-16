import { describe, it, expect, beforeEach } from 'vitest'
import type { Product, Category } from '@/modules/catalog/domain/types'
import { isPurchasable, isLowStock, isOutOfStock, isSoldOut, calculateDiscount } from '@/modules/catalog/domain/rules'
import { listProducts } from '@/modules/catalog/application/list-products'
import { getProductBySlug } from '@/modules/catalog/application/get-product-by-slug'
import { listCategories } from '@/modules/catalog/application/list-categories'
import { getCartItems } from '@/modules/catalog/application/get-cart-items'
import { InMemoryCatalogRepository } from '../fakes/in-memory-catalog-repository'

const sampleCategories: Category[] = [
  { id: 1, slug: 'seragam-anak', name: 'Seragam Anak', sortOrder: 1 },
  { id: 2, slug: 'jersey', name: 'Jersey', sortOrder: 2 },
  { id: 3, slug: 'futsal', name: 'Futsal', sortOrder: 3 },
]

const sampleProducts: Product[] = [
  {
    id: 'p-01',
    slug: 'jersey-garuda-muda',
    name: 'Jersey Garuda Muda',
    category: 'Jersey',
    categoryId: 2,
    categorySlug: 'jersey',
    price: 129000,
    comparePrice: 159000,
    weightGram: 250,
    images: ['https://placehold.co/600x750?text=1'],
    description: 'Jersey kandang anak.',
    material: 'Dry-fit',
    isNew: true,
    isBestSeller: true,
    isActive: true,
    variants: [
      { id: 'v-01', productId: 'p-01', sku: 'GM-S', size: 'S', color: 'Merah', stock: 5 },
      { id: 'v-02', productId: 'p-01', sku: 'GM-M', size: 'M', color: 'Merah', stock: 2 }, // low stock
      { id: 'v-03', productId: 'p-01', sku: 'GM-L', size: 'L', color: 'Merah', stock: 0 }, // out of stock
    ],
  },
  {
    id: 'p-02',
    slug: 'setelan-futsal-pro',
    name: 'Setelan Futsal Pro',
    category: 'Futsal',
    categoryId: 3,
    categorySlug: 'futsal',
    price: 179000,
    comparePrice: null,
    weightGram: 300,
    images: ['https://placehold.co/600x750?text=2'],
    description: 'Setelan latihan futsal.',
    material: 'Polyester',
    isNew: false,
    isBestSeller: false,
    isActive: true,
    variants: [
      { id: 'v-04', productId: 'p-02', sku: 'FP-M', size: 'M', color: 'Hijau', stock: 10 },
    ],
  },
  {
    id: 'p-03',
    slug: 'celana-training-anak',
    name: 'Celana Training Anak',
    category: 'Seragam Anak',
    categoryId: 1,
    categorySlug: 'seragam-anak',
    price: 89000,
    comparePrice: null,
    weightGram: 200,
    images: ['https://placehold.co/600x750?text=3'],
    description: 'Celana serbaguna.',
    material: 'Dry-fit',
    isNew: false,
    isBestSeller: true,
    isActive: true,
    variants: [
      { id: 'v-05', productId: 'p-03', sku: 'TR-S', size: 'S', color: 'Hitam', stock: 0 },
    ],
  },
  {
    id: 'p-04',
    slug: 'inactive-item',
    name: 'Inactive Jersey',
    category: 'Jersey',
    categoryId: 2,
    categorySlug: 'jersey',
    price: 99000,
    comparePrice: null,
    weightGram: 250,
    images: ['https://placehold.co/600x750?text=4'],
    description: 'Tidak aktif.',
    material: 'Polyester',
    isNew: false,
    isBestSeller: false,
    isActive: false,
    variants: [
      { id: 'v-06', productId: 'p-04', sku: 'IN-S', size: 'S', color: 'Hitam', stock: 10 },
    ],
  },
]

describe('Catalog Module', () => {
  let repo: InMemoryCatalogRepository

  beforeEach(() => {
    repo = new InMemoryCatalogRepository(sampleProducts, sampleCategories)
  })

  describe('Domain Rules', () => {
    it('isPurchasable returns true only if product is active and has stock', () => {
      expect(isPurchasable(sampleProducts[0])).toBe(true)
      expect(isPurchasable(sampleProducts[0], sampleProducts[0].variants[0])).toBe(true) // stock 5
      expect(isPurchasable(sampleProducts[0], sampleProducts[0].variants[2])).toBe(false) // stock 0

      // All variants out of stock
      expect(isPurchasable(sampleProducts[2])).toBe(false)

      // Inactive product
      expect(isPurchasable(sampleProducts[3])).toBe(false)
    })

    it('isLowStock identifies stock between 1 and 3', () => {
      expect(isLowStock(3)).toBe(true)
      expect(isLowStock(1)).toBe(true)
      expect(isLowStock(4)).toBe(false)
      expect(isLowStock(0)).toBe(false)
    })

    it('isOutOfStock identifies non-positive stock', () => {
      expect(isOutOfStock(0)).toBe(true)
      expect(isOutOfStock(-1)).toBe(true)
      expect(isOutOfStock(1)).toBe(false)
    })

    it('isSoldOut detects when all variants have zero stock', () => {
      expect(isSoldOut(sampleProducts[0])).toBe(false) // has stock 5 and 2
      expect(isSoldOut(sampleProducts[2])).toBe(true) // only variant has stock 0
    })

    it('calculateDiscount computes correct integer percentage', () => {
      expect(calculateDiscount(129000, 159000)).toBe(19)
      expect(calculateDiscount(100000, null)).toBe(0)
      expect(calculateDiscount(100000, 90000)).toBe(0)
    })
  })

  describe('Use Cases', () => {
    it('listProducts ignores inactive products', async () => {
      const res = await listProducts(repo)
      expect(res.items.find((p) => p.slug === 'inactive-item')).toBeUndefined()
      expect(res.total).toBe(3)
    })

    it('listProducts filters by category', async () => {
      const res = await listProducts(repo, { categories: ['Futsal'] })
      expect(res.items).toHaveLength(1)
      expect(res.items[0].slug).toBe('setelan-futsal-pro')
    })

    it('listProducts filters by price range', async () => {
      const res = await listProducts(repo, { minPrice: 100000, maxPrice: 150000 })
      expect(res.items).toHaveLength(1)
      expect(res.items[0].slug).toBe('jersey-garuda-muda')
    })

    it('listProducts filters by size and availableOnly', async () => {
      // Size 'S' with availableOnly should return only products with size S having stock > 0
      const res = await listProducts(repo, { sizes: ['S'], availableOnly: true })
      expect(res.items).toHaveLength(1)
      expect(res.items[0].slug).toBe('jersey-garuda-muda')

      // Without availableOnly, p-03 (celana-training-anak with stock 0) is also included
      const resAll = await listProducts(repo, { sizes: ['S'], availableOnly: false })
      expect(resAll.items).toHaveLength(2)
    })

    it('listProducts sorts by termurah and termahal', async () => {
      const cheapFirst = await listProducts(repo, { sort: 'termurah' })
      expect(cheapFirst.items[0].price).toBe(89000)
      expect(cheapFirst.items[cheapFirst.items.length - 1].price).toBe(179000)

      const expensiveFirst = await listProducts(repo, { sort: 'termahal' })
      expect(expensiveFirst.items[0].price).toBe(179000)
    })

    it('listProducts handles pagination', async () => {
      const page1 = await listProducts(repo, { page: 1, limit: 2 })
      expect(page1.items).toHaveLength(2)
      expect(page1.totalPages).toBe(2)

      const page2 = await listProducts(repo, { page: 2, limit: 2 })
      expect(page2.items).toHaveLength(1)
    })

    it('getProductBySlug finds existing product and returns null for non-existent', async () => {
      const product = await getProductBySlug(repo, 'jersey-garuda-muda')
      expect(product).not.toBeNull()
      expect(product?.name).toBe('Jersey Garuda Muda')

      const missing = await getProductBySlug(repo, 'non-existent')
      expect(missing).toBeNull()
    })

    it('listCategories returns categories in order', async () => {
      const categories = await listCategories(repo)
      expect(categories).toHaveLength(3)
      expect(categories[0].name).toBe('Seragam Anak')
      expect(categories[1].name).toBe('Jersey')
      expect(categories[2].name).toBe('Futsal')
    })

    it('getCartItems returns matching variants with parent products', async () => {
      const items = await getCartItems(repo, ['v-01', 'v-04'])
      expect(items).toHaveLength(2)
      expect(items[0].variant.id).toBe('v-01')
      expect(items[0].product.slug).toBe('jersey-garuda-muda')
      expect(items[1].variant.id).toBe('v-04')
      expect(items[1].product.slug).toBe('setelan-futsal-pro')
    })
  })
})
