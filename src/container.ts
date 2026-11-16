import { SupabaseCatalogRepository } from '@/modules/catalog/infrastructure/supabase-catalog-repository'
import {
  listProducts as listProductsUseCase,
  getProductBySlug as getProductBySlugUseCase,
  listCategories as listCategoriesUseCase,
  getCartItems as getCartItemsUseCase,
  type ProductFilterCriteria,
} from '@/modules/catalog'

// Composition root: single place where adapters wire into use cases.
const catalogRepository = new SupabaseCatalogRepository()

export const container = {
  catalog: {
    listProducts: (criteria?: ProductFilterCriteria) =>
      listProductsUseCase(catalogRepository, criteria),
    getProductBySlug: (slug: string) =>
      getProductBySlugUseCase(catalogRepository, slug),
    listCategories: () =>
      listCategoriesUseCase(catalogRepository),
    getCartItems: (variantIds: string[]) =>
      getCartItemsUseCase(catalogRepository, variantIds),
  },
}
