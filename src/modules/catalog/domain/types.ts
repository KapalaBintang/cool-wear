export type ProductCategory = 'Seragam Anak' | 'Jersey' | 'Baju Sepak Bola' | 'Futsal' | string

export interface ProductVariant {
  id: string
  productId: string
  sku: string | null
  size: string
  color: string
  stock: number
}

export interface Product {
  id: string
  slug: string
  name: string
  category: ProductCategory
  categoryId?: number | null
  categorySlug?: string
  price: number
  comparePrice: number | null
  weightGram: number
  images: string[]
  variants: ProductVariant[]
  description: string
  material: string
  isNew: boolean
  isBestSeller: boolean
  isActive: boolean
}

export interface Category {
  id: number
  slug: string
  name: string
  sortOrder: number
}

export type ProductSortOption = 'terbaru' | 'termurah' | 'termahal'

export interface ProductFilterCriteria {
  categories?: string[]
  sizes?: string[]
  minPrice?: number
  maxPrice?: number
  availableOnly?: boolean
  sort?: ProductSortOption
  search?: string
  page?: number
  limit?: number
}

export interface PaginatedResult<T> {
  items: T[]
  total: number
  page: number
  limit: number
  totalPages: number
}
