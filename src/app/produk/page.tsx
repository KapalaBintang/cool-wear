import type { Metadata } from 'next'
import { container } from '@/container'
import { ProductCatalog } from '@/components/product-catalog'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Semua Produk — JPSCO',
  description: 'Jelajahi koleksi jersey, seragam anak, kit sepak bola, dan perlengkapan futsal JPSCO.',
}

export default async function ProdukPage() {
  const [productsResult, categories] = await Promise.all([
    container.catalog.listProducts({ limit: 100 }),
    container.catalog.listCategories(),
  ])

  return (
    <ProductCatalog
      initialProducts={productsResult.items}
      categories={categories}
    />
  )
}
