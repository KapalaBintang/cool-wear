import type {
  Product,
  Category,
  ProductFilterCriteria,
  PaginatedResult,
} from '@/modules/catalog/domain/types'
import type { CatalogRepository, CartVariantItem } from '@/modules/catalog/application/ports'

export class InMemoryCatalogRepository implements CatalogRepository {
  private products: Product[] = []
  private categories: Category[] = []

  constructor(initialProducts: Product[] = [], initialCategories: Category[] = []) {
    this.products = initialProducts
    this.categories = initialCategories
  }

  setProducts(products: Product[]) {
    this.products = products
  }

  setCategories(categories: Category[]) {
    this.categories = categories
  }

  async listProducts(criteria?: ProductFilterCriteria): Promise<PaginatedResult<Product>> {
    let items = this.products.filter((p) => p.isActive)

    // Category filter
    if (criteria?.categories && criteria.categories.length > 0) {
      items = items.filter((p) =>
        criteria.categories!.includes(p.category) ||
        (p.categorySlug && criteria.categories!.includes(p.categorySlug))
      )
    }

    // Min price
    if (criteria?.minPrice !== undefined && criteria.minPrice >= 0) {
      items = items.filter((p) => p.price >= criteria.minPrice!)
    }

    // Max price
    if (criteria?.maxPrice !== undefined && criteria.maxPrice > 0) {
      items = items.filter((p) => p.price <= criteria.maxPrice!)
    }

    // Search query
    if (criteria?.search && criteria.search.trim().length > 0) {
      const term = criteria.search.toLowerCase()
      items = items.filter((p) => p.name.toLowerCase().includes(term))
    }

    // Size filter
    if (criteria?.sizes && criteria.sizes.length > 0) {
      items = items.filter((p) =>
        p.variants.some((v) =>
          criteria.sizes!.includes(v.size) && (!criteria.availableOnly || v.stock > 0)
        )
      )
    } else if (criteria?.availableOnly) {
      items = items.filter((p) => p.variants.some((v) => v.stock > 0))
    }

    // Sorting
    switch (criteria?.sort) {
      case 'termurah':
        items.sort((a, b) => a.price - b.price)
        break
      case 'termahal':
        items.sort((a, b) => b.price - a.price)
        break
      case 'terbaru':
      default:
        items.sort((a, b) => Number(b.isNew) - Number(a.isNew))
        break
    }

    const total = items.length
    const page = Math.max(1, criteria?.page || 1)
    const limit = Math.max(1, criteria?.limit || 24)
    const offset = (page - 1) * limit
    const paginatedItems = items.slice(offset, offset + limit)
    const totalPages = Math.ceil(total / limit)

    return {
      items: paginatedItems,
      total,
      page,
      limit,
      totalPages,
    }
  }

  async getProductBySlug(slug: string): Promise<Product | null> {
    const item = this.products.find((p) => p.slug === slug && p.isActive)
    return item || null
  }

  async getProductById(id: string): Promise<Product | null> {
    const item = this.products.find((p) => p.id === id && p.isActive)
    return item || null
  }

  async getProductsByIds(ids: string[]): Promise<Product[]> {
    const set = new Set(ids)
    return this.products.filter((p) => set.has(p.id) && p.isActive)
  }

  async getVariantsByIds(variantIds: string[]): Promise<CartVariantItem[]> {
    const set = new Set(variantIds)
    const results: CartVariantItem[] = []

    for (const product of this.products) {
      if (!product.isActive) continue
      for (const variant of product.variants) {
        if (set.has(variant.id)) {
          results.push({ variant, product })
        }
      }
    }

    return results
  }

  async listCategories(): Promise<Category[]> {
    return [...this.categories].sort((a, b) => a.sortOrder - b.sortOrder)
  }
}
