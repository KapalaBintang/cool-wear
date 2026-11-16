'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { createContext, useContext, useMemo, useState } from 'react'
import { BarChart3, Boxes, ChevronDown, CircleDollarSign, ClipboardList, Package, Shirt, TicketPercent } from 'lucide-react'
import { initialAdminProducts, initialOrders, initialVouchers, type AdminOrder, type AdminProduct, type AdminVoucher } from '@/lib/admin-data'

const links = [
  { href: '/admin', label: 'Ringkasan', icon: BarChart3 },
  { href: '/admin/produk', label: 'Produk', icon: Shirt },
  { href: '/admin/stok', label: 'Stok', icon: Boxes },
  { href: '/admin/pesanan', label: 'Pesanan', icon: ClipboardList },
  { href: '/admin/voucher', label: 'Voucher', icon: TicketPercent },
]

type AdminStore = {
  products: AdminProduct[]
  setProducts: React.Dispatch<React.SetStateAction<AdminProduct[]>>
  orders: AdminOrder[]
  setOrders: React.Dispatch<React.SetStateAction<AdminOrder[]>>
  vouchers: AdminVoucher[]
  setVouchers: React.Dispatch<React.SetStateAction<AdminVoucher[]>>
}
const AdminStoreContext = createContext<AdminStore | null>(null)
export function useAdminStore() {
  const value = useContext(AdminStoreContext)
  if (!value) throw new Error('useAdminStore harus dipakai di dalam AdminShell')
  return value
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [products, setProducts] = useState(initialAdminProducts)
  const [orders, setOrders] = useState(initialOrders)
  const [vouchers, setVouchers] = useState(initialVouchers)
  const store = useMemo(() => ({ products, setProducts, orders, setOrders, vouchers, setVouchers }), [products, orders, vouchers])
  return <AdminStoreContext.Provider value={store}>
    <div className="admin-frame min-h-screen bg-chalk text-ink">
      <aside className="admin-sidebar fixed inset-y-0 left-0 z-30 hidden w-[238px] flex-col border-r border-line bg-surface lg:flex">
        <Link href="/admin" className="flex h-[76px] items-center gap-3 border-b border-line px-6"><span className="display text-[34px] leading-none tracking-[-.055em]">JPSCO<span className="text-flare">.</span></span><span className="border border-line px-1.5 py-1 text-[9px] font-bold uppercase tracking-[.13em] text-ink/55">Admin</span></Link>
        <div className="px-4 pt-7"><p className="mb-3 px-3 text-[9px] font-bold uppercase tracking-[.18em] text-ink/45">Workspace</p><nav aria-label="Navigasi admin" className="flex flex-col gap-1">{links.map(({ href, label, icon: Icon }) => { const active = href === '/admin' ? pathname === href : pathname.startsWith(href); return <Link key={href} href={href} aria-current={active ? 'page' : undefined} className={`flex min-h-10 items-center gap-3 border-l-2 px-3 text-[13px] font-semibold transition-colors ${active ? 'border-pitch bg-pitch/5 text-pitch' : 'border-transparent text-ink/60 hover:bg-chalk hover:text-ink'}`}><Icon size={16} strokeWidth={1.8} />{label}{label === 'Pesanan' && <span className="ml-auto text-[10px] tabular-nums">{orders.filter(order => order.status === 'Perlu diproses').length}</span>}</Link>})}</nav></div>
        <div className="mt-auto border-t border-line p-4"><Link href="/" className="flex min-h-10 items-center gap-3 px-3 text-xs font-semibold text-ink/55 hover:text-ink"><Package size={15}/> Lihat storefront <span className="ml-auto">↗</span></Link></div>
      </aside>
      <div className="min-h-screen lg:pl-[238px]">
        <header className="sticky top-0 z-20 flex h-[64px] items-center justify-between border-b border-line bg-chalk/95 px-4 backdrop-blur sm:px-7"><div className="flex items-center gap-3"><Link href="/admin" className="display text-2xl tracking-[-.04em] lg:hidden">JPSCO<span className="text-flare">.</span></Link><span className="hidden text-[10px] font-semibold uppercase tracking-[.16em] text-ink/45 lg:block">Panel toko <span className="mx-1">/</span> <span className="text-ink">{links.find(link => link.href === pathname)?.label ?? links.find(link => pathname.startsWith(link.href) && link.href !== '/admin')?.label ?? 'Ringkasan'}</span></span></div><button type="button" className="flex min-h-9 items-center gap-2 border border-line bg-surface px-2.5 text-xs font-semibold"><span className="inline-flex size-6 items-center justify-center bg-pitch text-[9px] font-bold text-chalk">JP</span><span className="hidden sm:block">JPSCO Store</span><ChevronDown size={13}/></button></header>
        <main className="admin-main mx-auto max-w-[1440px] px-4 pb-24 pt-7 sm:px-7 sm:pt-9 lg:px-9 lg:pb-10">{children}</main>
      </div>
      <nav aria-label="Navigasi admin mobile" className="admin-mobile-nav fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">{links.map(({ href, label, icon: Icon }) => { const active = href === '/admin' ? pathname === href : pathname.startsWith(href); return <Link key={href} href={href} aria-current={active ? 'page' : undefined} className={`flex min-h-[62px] flex-col items-center justify-center gap-1 text-[9px] font-semibold uppercase tracking-[.08em] ${active ? 'text-pitch' : 'text-ink/50'}`}><Icon size={18} strokeWidth={active ? 2.1 : 1.7}/>{label}</Link>})}</nav>
    </div>
  </AdminStoreContext.Provider>
}
