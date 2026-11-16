import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ProductDetail } from '@/components/product-detail'
import { products } from '@/lib/mock-data'

type ProductPageProps = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params
  const product = products.find(item => item.slug === slug)
  if (!product) return { title: 'Produk tidak ditemukan — JPSCO' }
  return { title: `${product.name} — JPSCO`, description: product.description }
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params
  const product = products.find(item => item.slug === slug)
  if (!product) notFound()
  return <ProductDetail product={product} />
}
