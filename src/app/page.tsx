import type { Metadata } from 'next'
import { container } from '@/container'
import { Storefront } from '@/components/storefront'
import { OrganizationJsonLd } from '@/components/json-ld'

export const dynamic = 'force-dynamic'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'
const HERO_IMG = `${process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://cgeyyrqpdfrlvkouuwzp.supabase.co'}/storage/v1/object/public/product-images/coolwear-kaus-oversize-heavy-putih.jpg`

export const metadata: Metadata = {
  title: 'Coolwear: Distro Streetwear, Kaus Heavyweight, Jaket & Aksesori',
  description:
    'Distro streetwear modern yang merilis kaus heavyweight boxy, jaket taktis, hoodie fleece, dan aksesori edisi terbatas dari Coolwear. Harga mulai Rp 119.000.',
  alternates: {
    canonical: SITE_URL,
  },
  openGraph: {
    title: 'Coolwear: Distro Streetwear, Kaus Heavyweight, Jaket & Aksesori',
    description:
      'Distro streetwear modern yang merilis kaus heavyweight boxy, jaket taktis, hoodie fleece, dan aksesori edisi terbatas dari Coolwear.',
    url: SITE_URL,
    siteName: 'Coolwear',
    locale: 'id_ID',
    type: 'website',
    images: [
      {
        url: HERO_IMG,
        width: 1200,
        height: 900,
        alt: 'Koleksi Streetwear Coolwear',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Coolwear: Distro Streetwear, Kaus Heavyweight, Jaket & Aksesori',
    description:
      'Distro streetwear modern yang merilis kaus heavyweight boxy, jaket taktis, hoodie fleece, dan aksesori edisi terbatas.',
    images: [HERO_IMG],
  },
}

export default async function Page() {
  const [productsResult, categories] = await Promise.all([
    container.catalog.listProducts({ limit: 12 }),
    container.catalog.listCategories(),
  ])

  return (
    <>
      <OrganizationJsonLd siteUrl={SITE_URL} />
      <Storefront
        initialProducts={productsResult.items}
        initialCategories={categories}
      />
    </>
  )
}
