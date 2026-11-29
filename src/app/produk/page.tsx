import type { Metadata } from 'next'
import { container } from '@/container'
import { ProductCatalog } from '@/components/product-catalog'

export const dynamic = 'force-dynamic'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'
const catalogUrl = `${SITE_URL}/produk`
const HERO_IMG = `${process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://cgeyyrqpdfrlvkouuwzp.supabase.co'}/storage/v1/object/public/product-images/coolwear-kaus-oversize-heavy-putih.jpg`

export const metadata: Metadata = {
  title: 'Semua rilisan',
  description:
    'Katalog kaus heavyweight boxy, jaket taktis, hoodie fleece, dan aksesori edisi terbatas dari Coolwear.',
  alternates: {
    canonical: catalogUrl,
  },
  openGraph: {
    title: 'Semua rilisan — Coolwear',
    description:
      'Katalog kaus heavyweight boxy, jaket taktis, hoodie fleece, dan aksesori edisi terbatas dari Coolwear.',
    url: catalogUrl,
    siteName: 'Coolwear',
    locale: 'id_ID',
    type: 'website',
    images: [
      {
        url: HERO_IMG,
        width: 1200,
        height: 900,
        alt: 'Katalog produk Coolwear',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Semua rilisan — Coolwear',
    description:
      'Katalog kaus heavyweight boxy, jaket taktis, hoodie fleece, dan aksesori edisi terbatas dari Coolwear.',
    images: [HERO_IMG],
  },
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
