// Domain
export * from './domain/types'
export * from './domain/rules'

// Application
export * from './application/ports'
export * from './application/list-products'
export * from './application/get-product-by-slug'
export * from './application/list-categories'
export * from './application/get-cart-items'
export * from './application/get-variant-weights'

// Contracts
export * from './contracts'

// Infrastructure
export { SupabaseCatalogRepository } from './infrastructure/supabase-catalog-repository'
