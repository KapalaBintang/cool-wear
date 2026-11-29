import type { Metadata } from 'next'
import { CheckoutFlow } from '@/components/checkout-flow'

export const metadata: Metadata = {
  title: 'Checkout',
  description: 'Lengkapi alamat pengiriman dan pilih metode pembayaran pesanan Coolwear.',
}

export default function CheckoutPage() {
  return <CheckoutFlow />
}
