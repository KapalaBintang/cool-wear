import type { MetadataRoute } from 'next'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'

/**
 * Disallow admin, API, and checkout flows from crawlers.
 * Product catalog and homepage are open to all crawlers.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/produk', '/produk/'],
        disallow: [
          '/admin',
          '/api/',
          '/checkout',
          '/pembayaran/',
          '/keranjang',
          '/pesanan',
          '/lacak-pesanan',
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
