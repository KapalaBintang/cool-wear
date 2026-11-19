import type { Metadata } from 'next'
import { OrdersListPage } from '@/components/order-pages'

export const metadata: Metadata = {
  title: 'Pesanan Saya — JPSCO',
  description: 'Daftar riwayat dan status pesanan belanja di JPSCO.',
}

export default function PesananIndexPage() {
  return <OrdersListPage />
}
