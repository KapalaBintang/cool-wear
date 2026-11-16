import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ProductDetail } from '@/components/product-detail'
import { container } from '@/container'

export const dynamic = 'force-dynamic'

type ProductPageProps = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params
  const product = await container.catalog.getProductBySlug(slug)
  if (!product) return { title: 'Produk tidak ditemukan — JPSCO' }
  return { title: `${product.name} — JPSCO`, description: product.description }
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params
  const product = await container.catalog.getProductBySlug(slug)
  if (!product) notFound()

  // Fetch related products in the same category
  const relatedResult = await container.catalog.listProducts({
    categories: product.category ? [product.category] : undefined,
    limit: 5,
  })
  const related = relatedResult.items.filter((item) => item.id !== product.id).slice(0, 4)

  return <ProductDetail product={product} relatedProducts={related} />
}
