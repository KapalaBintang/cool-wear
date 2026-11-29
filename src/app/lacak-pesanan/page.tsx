import type { Metadata } from 'next'
import { TrackOrderPage } from '@/components/order-pages'

export const metadata: Metadata = {
  title: 'Lacak pesanan',
  description: 'Lacak status pesanan Coolwear menggunakan nomor pesanan dan nomor HP.',
}

export default function LacakPesananPage() {
  return <TrackOrderPage />
}
