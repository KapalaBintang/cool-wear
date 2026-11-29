/**
 * JSON-LD structured data components for schema.org markup.
 * Keeps all serialization in one place so the shape is easy to audit.
 */
import type { Product } from '@/modules/catalog/domain/types'

interface ReviewSummary {
  average: number
  count: number
}

interface ProductJsonLdProps {
  product: Product
  siteUrl: string
  reviewSummary?: ReviewSummary
}

const DEFAULT_SUPABASE_IMAGE = `${process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://cgeyyrqpdfrlvkouuwzp.supabase.co'}/storage/v1/object/public/product-images/coolwear-kaus-oversize-heavy-putih.jpg`

/** schema.org/Product + Offer + optional AggregateRating */
export function ProductJsonLd({ product, siteUrl, reviewSummary }: ProductJsonLdProps) {
  const inStock = product.variants.some((v) => v.stock > 0)
  const productUrl = `${siteUrl}/produk/${product.slug}`
  const imageUrl = product.images[0] ?? DEFAULT_SUPABASE_IMAGE

  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description || product.name,
    image: product.images.length > 0 ? product.images : [imageUrl],
    sku: product.slug,
    brand: { '@type': 'Brand', name: 'Coolwear' },
    url: productUrl,
    offers: {
      '@type': 'Offer',
      priceCurrency: 'IDR',
      price: String(product.price),
      availability: inStock
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
      url: productUrl,
      seller: { '@type': 'Organization', name: 'Coolwear' },
    },
  }

  if (reviewSummary && reviewSummary.count > 0) {
    schema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: reviewSummary.average.toFixed(1),
      reviewCount: reviewSummary.count,
      bestRating: '5',
      worstRating: '1',
    }
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  )
}

interface BreadcrumbItem {
  name: string
  url: string
}

interface BreadcrumbJsonLdProps {
  items: BreadcrumbItem[]
}

/** schema.org/BreadcrumbList */
export function BreadcrumbJsonLd({ items }: BreadcrumbJsonLdProps) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  )
}

interface OrganizationJsonLdProps {
  siteUrl: string
}

/** schema.org/Organization for the homepage */
export function OrganizationJsonLd({ siteUrl }: OrganizationJsonLdProps) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Coolwear',
    url: siteUrl,
    logo: DEFAULT_SUPABASE_IMAGE,
    description:
      'Distro streetwear modern yang merilis kaus heavyweight boxy, jaket taktis, hoodie fleece, dan aksesori edisi terbatas dari Coolwear.',
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer service',
      availableLanguage: 'Indonesian',
    },
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  )
}
