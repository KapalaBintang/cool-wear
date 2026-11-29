import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ProductDetail } from '@/components/product-detail'
import { ProductJsonLd, BreadcrumbJsonLd } from '@/components/json-ld'
import { container } from '@/container'

export const dynamic = 'force-dynamic'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'

type ProductPageProps = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params
  const product = await container.catalog.getProductBySlug(slug)
  if (!product) return { title: 'Produk tidak ditemukan' }

  const productUrl = `${SITE_URL}/produk/${slug}`
  const imageUrl =
    product.images[0] ??
    `${process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://cgeyyrqpdfrlvkouuwzp.supabase.co'}/storage/v1/object/public/product-images/coolwear-kaus-oversize-heavy-putih.jpg`

  return {
    title: product.name,
    description:
      product.description ||
      `${product.name} dari Coolwear. Material ${product.material} dengan siluet streetwear modern.`,
    alternates: {
      canonical: productUrl,
    },
    openGraph: {
      title: `${product.name} — Coolwear`,
      description:
        product.description ||
        `${product.name} dari Coolwear. Material ${product.material} dengan siluet streetwear modern.`,
      url: productUrl,
      siteName: 'Coolwear',
      locale: 'id_ID',
      type: 'website',
      images: [
        {
          url: imageUrl,
          width: 800,
          height: 1000,
          alt: product.name,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${product.name} — Coolwear`,
      description:
        product.description ||
        `${product.name} dari Coolwear. Material ${product.material}.`,
      images: [imageUrl],
    },
  }
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params
  const product = await container.catalog.getProductBySlug(slug)
  if (!product) notFound()

  const relatedResult = await container.catalog.listProducts({
    categories: product.category ? [product.category] : undefined,
    limit: 5,
  })
  const related = relatedResult.items.filter((item) => item.id !== product.id).slice(0, 4)

  return (
    <>
      <ProductJsonLd product={product} siteUrl={SITE_URL} />
      <BreadcrumbJsonLd
        items={[
          { name: 'Beranda', url: SITE_URL },
          { name: 'Semua produk', url: `${SITE_URL}/produk` },
          { name: product.name, url: `${SITE_URL}/produk/${slug}` },
        ]}
      />
      <ProductDetail product={product} relatedProducts={related} />
    </>
  )
}
