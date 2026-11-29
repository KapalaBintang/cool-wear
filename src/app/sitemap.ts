import type { MetadataRoute } from 'next'
import { container } from '@/container'

// NEXT_PUBLIC_SITE_URL is validated at boot by env.ts; safe to read directly here
// (this file runs server-side only via Next.js sitemap generation)
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'

/** Static routes that are always crawlable */
const STATIC_ROUTES: MetadataRoute.Sitemap = [
  { url: `${SITE_URL}/`, priority: 1.0, changeFrequency: 'daily' },
  { url: `${SITE_URL}/produk`, priority: 0.9, changeFrequency: 'daily' },
]

/** Routes that should NOT be in sitemap (blocked by robots.txt too) */
// Blocked: /admin, /api, /checkout, /pembayaran, /keranjang, /pesanan, /lacak-pesanan

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let productRoutes: MetadataRoute.Sitemap = []

  try {
    // Fetch all active product slugs — large limit because sitemap needs everything
    const result = await container.catalog.listProducts({ limit: 1000, page: 1 })
    productRoutes = result.items.map((product) => ({
      url: `${SITE_URL}/produk/${product.slug}`,
      priority: 0.8,
      changeFrequency: 'weekly' as const,
      // Product domain type does not carry updatedAt; omit lastModified
    }))
  } catch {
    // If DB is unreachable during static export, return only static routes
    // so sitemap generation never hard-fails the build
  }

  return [...STATIC_ROUTES, ...productRoutes]
}
