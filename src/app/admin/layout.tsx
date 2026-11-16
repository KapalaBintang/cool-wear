import type { Metadata } from 'next'
import { AdminShell } from '@/components/admin/admin-shell'

export const metadata: Metadata = {
  title: 'Admin JPSCO — Panel Toko',
  description: 'Kelola produk, stok, pesanan, dan voucher toko JPSCO.',
}

export default function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <AdminShell>{children}</AdminShell>
}
