import { Analytics } from '@vercel/analytics/next'
import { Hanken_Grotesk } from 'next/font/google'
import type { Metadata, Viewport } from 'next'
import { CartProvider } from '@/components/cart-context'
import { CartDrawer } from '@/components/cart-surfaces'
import './globals.css'

const hanken = Hanken_Grotesk({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-hanken',
  display: 'swap',
})

export const metadata: Metadata = {
  title: {
    default: 'Coolwear: Distro Streetwear, Kaus Heavyweight, Jaket & Aksesori',
    template: '%s — Coolwear',
  },
  description:
    'Distro streetwear modern yang merilis kaus heavyweight boxy, jaket taktis, hoodie fleece, dan aksesori edisi terbatas dari Coolwear.',
  applicationName: 'Coolwear',
  openGraph: {
    siteName: 'Coolwear',
    locale: 'id_ID',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true },
  },
  other: {
    'site-kind': 'other',
    'page-type': 'product',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F5F3EE' },
    { media: '(prefers-color-scheme: dark)', color: '#111318' },
  ],
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

// Inline theme init script runs before first paint to avoid FOUC or layout shift.
// Respects manual user preference (localStorage/cookie) and falls back to system prefers-color-scheme.
const THEME_INIT_SCRIPT = `(function(){try{var k='coolwear-theme';var s=localStorage.getItem(k)||localStorage.getItem('jpsco-theme');if(!s){var m=document.cookie.match(/(?:^|; )(?:coolwear-theme|jpsco-theme)=(dark|light)/);if(m)s=m[1];}var d=s?s==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.classList.toggle('dark',d);}catch(e){}})();`

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="id"
      data-type="product"
      data-radius="soft"
      data-buttons="pill"
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className={`${hanken.variable} font-sans antialiased`}>
        <CartProvider>
          {children}
          <CartDrawer />
        </CartProvider>
        {process.env.VERCEL === '1' && <Analytics />}
      </body>
    </html>
  )
}
