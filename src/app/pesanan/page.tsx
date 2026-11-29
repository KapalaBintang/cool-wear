import type { Metadata } from 'next'
import { OrdersListPage } from '@/components/order-pages'

export const metadata: Metadata = {
  title: 'Riwayat pesanan',
  description: 'Daftar riwayat dan status pesanan belanja di Coolwear.',
}

export default function PesananIndexPage() {
  return <OrdersListPage />
}
