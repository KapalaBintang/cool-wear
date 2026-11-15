import { Analytics } from '@vercel/analytics/next'
import { Barlow, Barlow_Condensed } from 'next/font/google'
import type { Metadata, Viewport } from 'next'
import { CartProvider } from '@/components/cart-context'
import { CartDrawer } from '@/components/cart-surfaces'
import './globals.css'

const barlow = Barlow({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-barlow' })
const barlowCondensed = Barlow_Condensed({ subsets: ['latin'], weight: ['700', '800'], variable: '--font-barlow-condensed' })

export const metadata: Metadata = {
  title: 'JPSCO — Seragam Bola Generasi Berikutnya',
  description: 'Jersey, kit sepak bola, dan perlengkapan futsal untuk skuad muda Indonesia.',
  applicationName: 'JPSCO',
}
export const viewport: Viewport = { colorScheme: 'light', themeColor: '#F3EFE6' }

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id"><body className={`${barlow.variable} ${barlowCondensed.variable} antialiased`}><CartProvider>{children}<CartDrawer /></CartProvider>{process.env.NODE_ENV === 'production' && <Analytics />}</body></html>
}
