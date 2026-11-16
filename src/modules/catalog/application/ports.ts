import type {
  Product,
  ProductVariant,
  Category,
  ProductFilterCriteria,
  PaginatedResult,
} from '../domain/types'

export interface CartVariantItem {
  variant: ProductVariant
  product: Product
}

export interface CatalogRepository {
  listProducts(criteria?: ProductFilterCriteria): Promise<PaginatedResult<Product>>
  getProductBySlug(slug: string): Promise<Product | null>
  getProductById(id: string): Promise<Product | null>
  getProductsByIds(ids: string[]): Promise<Product[]>
  getVariantsByIds(variantIds: string[]): Promise<CartVariantItem[]>
  listCategories(): Promise<Category[]>
}
