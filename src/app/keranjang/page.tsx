import type { Metadata } from 'next'
import { CartPage } from '@/components/cart-surfaces'

export const metadata: Metadata = {
  title: 'Keranjang',
  description: 'Tinjau produk pilihan sebelum melanjutkan ke checkout Coolwear.',
}

export default function KeranjangPage() {
  return <CartPage />
}
