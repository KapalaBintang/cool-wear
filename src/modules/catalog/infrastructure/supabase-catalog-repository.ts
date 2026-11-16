import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/shared/infra/supabase/types'
import { createClient } from '@/shared/infra/supabase/client'
import type {
  Product,
  ProductVariant,
  Category,
  ProductFilterCriteria,
  PaginatedResult,
} from '../domain/types'
import type { CatalogRepository, CartVariantItem } from '../application/ports'

type ProductRow = Database['public']['Tables']['products']['Row'] & {
  categories: Database['public']['Tables']['categories']['Row'] | null
  product_images: Database['public']['Tables']['product_images']['Row'][]
  product_variants: Database['public']['Tables']['product_variants']['Row'][]
}

export class SupabaseCatalogRepository implements CatalogRepository {
  private _client?: SupabaseClient<Database>

  constructor(client?: SupabaseClient<Database>) {
    this._client = client
  }

  private get client(): SupabaseClient<Database> {
    if (!this._client) {
      this._client = createClient()
    }
    return this._client
  }

  private mapRowToProduct(row: ProductRow): Product {
    const sortedImages = (row.product_images || [])
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((img) => img.url)

    const variants: ProductVariant[] = (row.product_variants || []).map((v) => ({
      id: v.id,
      productId: v.product_id,
      sku: v.sku,
      size: v.size,
      color: v.color,
      stock: v.stock,
    }))

    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      category: row.categories?.name || 'Koleksi',
      categoryId: row.category_id,
      categorySlug: row.categories?.slug,
      price: row.price,
      comparePrice: row.compare_price,
      weightGram: row.weight_gram,
      images: sortedImages,
      variants,
      description: row.description || '',
      material: row.material || '',
      isNew: row.is_new,
      isBestSeller: row.is_best_seller,
      isActive: row.is_active,
    }
  }

  async listProducts(criteria?: ProductFilterCriteria): Promise<PaginatedResult<Product>> {
    const page = Math.max(1, criteria?.page || 1)
    const limit = Math.max(1, Math.min(100, criteria?.limit || 24))
    const offset = (page - 1) * limit

    let query = this.client
      .from('products')
      .select(
        `
        *,
        categories (*),
        product_images (*),
        product_variants (*)
      `,
        { count: 'exact' }
      )
      .eq('is_active', true)

    // Category filter
    if (criteria?.categories && criteria.categories.length > 0) {
      query = query.in('categories.name', criteria.categories)
    }

    // Min price
    if (criteria?.minPrice !== undefined && criteria.minPrice >= 0) {
      query = query.gte('price', criteria.minPrice)
    }

    // Max price
    if (criteria?.maxPrice !== undefined && criteria.maxPrice > 0) {
      query = query.lte('price', criteria.maxPrice)
    }

    // Search query
    if (criteria?.search && criteria.search.trim().length > 0) {
      query = query.ilike('name', `%${criteria.search.trim()}%`)
    }

    // Sorting
    switch (criteria?.sort) {
      case 'termurah':
        query = query.order('price', { ascending: true })
        break
      case 'termahal':
        query = query.order('price', { ascending: false })
        break
      case 'terbaru':
      default:
        query = query
          .order('is_new', { ascending: false })
          .order('created_at', { ascending: false })
        break
    }

    query = query.range(offset, offset + limit - 1)

    const { data, count, error } = await query

    if (error) {
      console.error('SupabaseCatalogRepository.listProducts error:', error)
      return {
        items: [],
        total: 0,
        page,
        limit,
        totalPages: 0,
      }
    }

    let items = (data as unknown as ProductRow[]).map((row) => this.mapRowToProduct(row))

    // Size and In-stock filters applied on loaded variants
    if (criteria?.sizes && criteria.sizes.length > 0) {
      items = items.filter((p) =>
        p.variants.some((v) => criteria.sizes!.includes(v.size) && (!criteria.availableOnly || v.stock > 0))
      )
    } else if (criteria?.availableOnly) {
      items = items.filter((p) => p.variants.some((v) => v.stock > 0))
    }

    const total = count || items.length
    const totalPages = Math.ceil(total / limit)

    return {
      items,
      total,
      page,
      limit,
      totalPages,
    }
  }

  async getProductBySlug(slug: string): Promise<Product | null> {
    const { data, error } = await this.client
      .from('products')
      .select(
        `
        *,
        categories (*),
        product_images (*),
        product_variants (*)
      `
      )
      .eq('slug', slug)
      .eq('is_active', true)
      .maybeSingle()

    if (error) {
      console.error('SupabaseCatalogRepository.getProductBySlug error:', error)
      return null
    }

    if (!data) return null
    return this.mapRowToProduct(data as unknown as ProductRow)
  }

  async getProductById(id: string): Promise<Product | null> {
    const { data, error } = await this.client
      .from('products')
      .select(
        `
        *,
        categories (*),
        product_images (*),
        product_variants (*)
      `
      )
      .eq('id', id)
      .eq('is_active', true)
      .maybeSingle()

    if (error || !data) return null
    return this.mapRowToProduct(data as unknown as ProductRow)
  }

  async getProductsByIds(ids: string[]): Promise<Product[]> {
    if (ids.length === 0) return []

    const { data, error } = await this.client
      .from('products')
      .select(
        `
        *,
        categories (*),
        product_images (*),
        product_variants (*)
      `
      )
      .in('id', ids)
      .eq('is_active', true)

    if (error || !data) return []
    return (data as unknown as ProductRow[]).map((row) => this.mapRowToProduct(row))
  }

  async getVariantsByIds(variantIds: string[]): Promise<CartVariantItem[]> {
    if (variantIds.length === 0) return []

    const { data, error } = await this.client
      .from('product_variants')
      .select(
        `
        *,
        products (
          *,
          categories (*),
          product_images (*)
        )
      `
      )
      .in('id', variantIds)

    if (error || !data) {
      console.error('SupabaseCatalogRepository.getVariantsByIds error:', error)
      return []
    }

    const results: CartVariantItem[] = []
    for (const vRow of data as any[]) {
      if (!vRow.products || !vRow.products.is_active) continue

      const pRow: ProductRow = {
        ...vRow.products,
        product_images: vRow.products.product_images || [],
        product_variants: [vRow],
      }
      const product = this.mapRowToProduct(pRow)
      const variant: ProductVariant = {
        id: vRow.id,
        productId: vRow.product_id,
        sku: vRow.sku,
        size: vRow.size,
        color: vRow.color,
        stock: vRow.stock,
      }

      results.push({ variant, product })
    }

    return results
  }

  async listCategories(): Promise<Category[]> {
    const { data, error } = await this.client
      .from('categories')
      .select('*')
      .order('sort_order', { ascending: true })

    if (error || !data) {
      console.error('SupabaseCatalogRepository.listCategories error:', error)
      return []
    }

    type CategoryRow = Database['public']['Tables']['categories']['Row']
    return (data as unknown as CategoryRow[]).map((c) => ({
      id: c.id,
      slug: c.slug,
      name: c.name,
      sortOrder: c.sort_order,
    }))
  }
}
