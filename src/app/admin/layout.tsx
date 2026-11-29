import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { AdminShell } from '@/components/admin/admin-shell'
import { createServerSupabaseClient } from '@/shared/infra/supabase/server'
import { container } from '@/container'

export const metadata: Metadata = {
  title: 'Admin Coolwear — Panel Toko',
  description: 'Kelola produk, stok, pesanan, pelanggan, dan voucher toko Coolwear.',
}

export default async function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const headerList = await headers()
  const currentPath = headerList.get('x-current-path') || ''

  // Allow login page to render without AdminShell or admin layout redirect loop
  if (currentPath === '/admin/login') {
    return <>{children}</>
  }

  // Server-side security check: require valid admin session
  const supabase = await createServerSupabaseClient()
  try {
    await container.admin.requireAdmin(supabase)
  } catch {
    redirect('/admin/login')
  }

  return <AdminShell>{children}</AdminShell>
}
