import type { Metadata } from 'next'
import { CartPage } from '@/components/cart-surfaces'

export const metadata: Metadata = {
  title: 'Keranjang — JPSCO',
  description: 'Tinjau produk pilihanmu sebelum melanjutkan ke checkout.',
}

export default function KeranjangPage() {
  return <CartPage />
}
