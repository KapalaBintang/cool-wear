'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import {
  BarChart3,
  Boxes,
  ChevronDown,
  CircleDollarSign,
  ClipboardList,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  RotateCcw,
  Shirt,
  TicketPercent,
  Users,
  X,
} from 'lucide-react'
import {
  initialAdminProducts,
  initialOrders,
  initialVouchers,
  type AdminOrder,
  type AdminProduct,
  type AdminVoucher,
} from '@/lib/admin-data'

const links = [
  { href: '/admin', label: 'Ringkasan', icon: BarChart3 },
  { href: '/admin/produk', label: 'Produk', icon: Shirt },
  { href: '/admin/stok', label: 'Stok', icon: Boxes },
  { href: '/admin/pesanan', label: 'Pesanan', icon: ClipboardList },
  { href: '/admin/pengembalian', label: 'Pengembalian', icon: RotateCcw },
  { href: '/admin/pelanggan', label: 'Pelanggan', icon: Users },
  { href: '/admin/ulasan', label: 'Ulasan', icon: MessageSquare },
  { href: '/admin/voucher', label: 'Voucher', icon: TicketPercent },
]

type AdminStore = {
  products: AdminProduct[]
  setProducts: React.Dispatch<React.SetStateAction<AdminProduct[]>>
  orders: AdminOrder[]
  setOrders: React.Dispatch<React.SetStateAction<AdminOrder[]>>
  vouchers: AdminVoucher[]
  setVouchers: React.Dispatch<React.SetStateAction<AdminVoucher[]>>
  needsProcessingCount: number
  setNeedsProcessingCount: React.Dispatch<React.SetStateAction<number>>
}

const AdminStoreContext = createContext<AdminStore | null>(null)

export function useAdminStore() {
  const value = useContext(AdminStoreContext)
  if (!value) throw new Error('useAdminStore harus dipakai di dalam AdminShell')
  return value
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const [products, setProducts] = useState(initialAdminProducts)
  const [orders, setOrders] = useState(initialOrders)
  const [vouchers, setVouchers] = useState(initialVouchers)
  const [needsProcessingCount, setNeedsProcessingCount] = useState(0)
  const [adminUser, setAdminUser] = useState<{ email: string; fullName: string | null } | null>(null)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  // Close mobile drawer & dropdown whenever route changes
  useEffect(() => {
    setMobileMenuOpen(false)
    setUserMenuOpen(false)
  }, [pathname])

  // Fetch admin user info & active badge count
  useEffect(() => {
    let active = true
    fetch('/api/admin/auth/me')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.user) {
          setAdminUser(data.user)
        }
      })
      .catch(() => { })

    fetch('/api/admin/orders?status=paid&limit=1')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && typeof data?.total === 'number') {
          setNeedsProcessingCount(data.total)
        }
      })
      .catch(() => { })

    fetch('/api/admin/products')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.products) && data.products.length > 0) {
          const mapped: AdminProduct[] = data.products.map(
            (p: {
              id: string
              name: string
              slug: string
              categoryName?: string
              description: string | null
              material: string | null
              price: number
              comparePrice: number | null
              images: string[]
              variants: Array<{ id?: string; size: string; color: string; stock: number }>
              isActive: boolean
              isNew: boolean
              isBestSeller: boolean
            }) => ({
              id: p.id,
              name: p.name,
              slug: p.slug,
              category: (p.categoryName as AdminProduct['category']) || 'Kaus',
              description: p.description || '',
              material: p.material || '',
              price: p.price,
              comparePrice: p.comparePrice,
              images: p.images.length ? p.images : ['https://placehold.co/600x600?text=Produk'],
              variants: p.variants.map((v) => ({
                id: v.id,
                size: v.size,
                color: v.color,
                stock: v.stock,
              })),
              isActive: p.isActive,
              isNew: p.isNew,
              isBestSeller: p.isBestSeller,
            })
          )
          setProducts(mapped)
        }
      })
      .catch(() => { })

    fetch('/api/admin/vouchers')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.vouchers) && data.vouchers.length > 0) {
          const mapped: AdminVoucher[] = data.vouchers.map(
            (v: {
              id: string
              code: string
              type: 'percent' | 'fixed'
              value: number
              minPurchase: number
              startsAt: string | null
              endsAt: string | null
              quota: number | null
              usedCount: number
              isActive: boolean
            }) => ({
              id: v.id,
              code: v.code,
              type: v.type === 'percent' ? 'Persen' : 'Nominal',
              value: v.value,
              minimum: v.minPurchase,
              starts: v.startsAt ? v.startsAt.split('T')[0] : '2025-05-19',
              ends: v.endsAt ? v.endsAt.split('T')[0] : '2025-06-30',
              quota: v.quota ?? 100,
              used: v.usedCount,
              active: v.isActive,
            })
          )
          setVouchers(mapped)
        }
      })
      .catch(() => { })

    return () => {
      active = false
    }
  }, [pathname])

  const handleLogout = async () => {
    try {
      await fetch('/api/admin/auth/logout', { method: 'POST' })
    } finally {
      router.push('/admin/login')
      router.refresh()
    }
  }

  const store = useMemo(
    () => ({
      products,
      setProducts,
      orders,
      setOrders,
      vouchers,
      setVouchers,
      needsProcessingCount,
      setNeedsProcessingCount,
    }),
    [products, orders, vouchers, needsProcessingCount]
  )

  return (
    <AdminStoreContext.Provider value={store}>
      <div className="admin-frame min-h-screen bg-chalk text-ink">
        <aside className="admin-sidebar fixed inset-y-0 left-0 z-30 hidden w-[238px] flex-col border-r border-line bg-surface lg:flex">
          <Link href="/admin" className="flex h-[76px] items-center gap-3 border-b border-line px-6">
            <span className="display text-[34px] leading-none tracking-[-.055em]">
              Coolwear<span className="text-flare">.</span>
            </span>
            <span className="border border-line px-1.5 py-1 text-[9px] font-bold uppercase tracking-[.13em] text-ink/55">
              Admin
            </span>
          </Link>
          <div className="px-4 pt-7">
            <p className="mb-3 px-3 text-[9px] font-bold uppercase tracking-[.18em] text-ink/45">
              Workspace
            </p>
            <nav aria-label="Navigasi admin" className="flex flex-col gap-1">
              {links.map(({ href, label, icon: Icon }) => {
                const active = href === '/admin' ? pathname === href : pathname.startsWith(href)
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active ? 'page' : undefined}
                    className={`flex min-h-10 items-center gap-3 border-l-2 px-3 text-[13px] font-semibold transition-colors ${active
                        ? 'border-pitch bg-pitch/5 text-pitch'
                        : 'border-transparent text-ink/60 hover:bg-chalk hover:text-ink'
                      }`}
                  >
                    <Icon size={16} strokeWidth={1.8} />
                    {label}
                    {label === 'Pesanan' && needsProcessingCount > 0 && (
                      <span className="ml-auto bg-pitch/10 px-1.5 py-0.5 text-[10px] font-bold text-pitch tabular-nums">
                        {needsProcessingCount}
                      </span>
                    )}
                  </Link>
                )
              })}
            </nav>
          </div>
          <div className="mt-auto border-t border-line p-4">
            <Link
              href="/"
              className="flex min-h-10 items-center gap-3 px-3 text-xs font-semibold text-ink/55 hover:text-ink"
            >
              <Package size={15} /> Lihat storefront <span className="ml-auto">↗</span>
            </Link>
          </div>
        </aside>

        <div className="min-h-screen lg:pl-[238px]">
          <header className="sticky top-0 z-20 flex h-[60px] sm:h-[64px] items-center justify-between border-b border-line bg-chalk/95 px-3.5 backdrop-blur sm:px-7">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Buka menu navigasi admin"
                className="inline-flex size-9 items-center justify-center border border-line bg-surface text-ink hover:border-ink lg:hidden"
              >
                <Menu size={18} />
              </button>
              <Link href="/admin" className="display text-2xl tracking-[-.04em] lg:hidden">
                Coolwear<span className="text-flare">.</span>
              </Link>
              <span className="hidden text-[10px] font-semibold uppercase tracking-[.16em] text-ink/45 lg:block">
                Panel toko <span className="mx-1">/</span>{' '}
                <span className="text-ink">
                  {links.find((link) => link.href === pathname)?.label ??
                    links.find((link) => pathname.startsWith(link.href) && link.href !== '/admin')?.label ??
                    'Ringkasan'}
                </span>
              </span>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setUserMenuOpen((prev) => !prev)}
                className="flex min-h-9 items-center gap-2 border border-line bg-surface px-2 sm:px-2.5 text-xs font-semibold hover:border-ink"
              >
                <span className="inline-flex size-6 items-center justify-center bg-pitch text-[9px] font-bold text-chalk">
                  {adminUser?.fullName ? adminUser.fullName.slice(0, 2).toUpperCase() : 'CW'}
                </span>
                <span className="hidden sm:block">
                  {adminUser?.fullName || adminUser?.email || 'Admin Coolwear'}
                </span>
                <ChevronDown size={13} />
              </button>

              {userMenuOpen && (
                <div
                  className="absolute right-0 top-full mt-1.5 w-48 border border-line bg-surface p-1 shadow-lg z-30"
                  onMouseLeave={() => setUserMenuOpen(false)}
                >
                  <div className="border-b border-line px-3 py-2 text-[10px] text-ink/55">
                    <p className="font-bold text-ink">Administrator</p>
                    <p className="truncate">{adminUser?.email || 'admin@coolwear.example'}</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-flare hover:bg-chalk"
                  >
                    <LogOut size={14} /> Keluar (Sign Out)
                  </button>
                </div>
              )}
            </div>
          </header>

          <main className="admin-main mx-auto max-w-[1440px] px-3.5 pb-24 pt-4 sm:px-7 sm:pt-7 lg:px-9 lg:pb-10">
            {children}
          </main>
        </div>

        {/* Mobile Slide-over Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu navigasi admin">
            <div
              className="fixed inset-0 bg-ink/40 backdrop-blur-xs transition-opacity"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <aside
              className="fixed inset-y-0 left-0 z-50 flex w-[280px] max-w-[85vw] flex-col border-r border-line bg-surface shadow-2xl"
            >
              <div className="flex h-[60px] sm:h-[64px] items-center justify-between border-b border-line px-5">
                <Link
                  href="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2"
                >
                  <span className="display text-2xl leading-none tracking-[-.04em]">
                    Coolwear<span className="text-flare">.</span>
                  </span>
                  <span className="border border-line px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-[.12em] text-ink/55">
                    Admin
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Tutup menu"
                  className="inline-flex size-8 items-center justify-center border border-line hover:border-ink"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="border-b border-line bg-chalk/60 p-4">
                <div className="flex items-center gap-3">
                  <span className="inline-flex size-8 shrink-0 items-center justify-center bg-pitch text-xs font-bold text-chalk">
                    {adminUser?.fullName ? adminUser.fullName.slice(0, 2).toUpperCase() : 'CW'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-ink">
                      {adminUser?.fullName || 'Administrator'}
                    </p>
                    <p className="truncate text-[10px] text-ink/50">
                      {adminUser?.email || 'admin@coolwear.example'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-3 py-4">
                <p className="mb-2 px-3 text-[9px] font-bold uppercase tracking-[.18em] text-ink/45">
                  Workspace
                </p>
                <nav className="flex flex-col gap-1">
                  {links.map(({ href, label, icon: Icon }) => {
                    const active = href === '/admin' ? pathname === href : pathname.startsWith(href)
                    return (
                      <Link
                        key={href}
                        href={href}
                        onClick={() => setMobileMenuOpen(false)}
                        aria-current={active ? 'page' : undefined}
                        className={`flex min-h-10 items-center gap-3 border-l-2 px-3 text-[13px] font-semibold transition-colors ${active
                            ? 'border-pitch bg-pitch/5 text-pitch'
                            : 'border-transparent text-ink/65 hover:bg-chalk hover:text-ink'
                          }`}
                      >
                        <Icon size={16} strokeWidth={1.8} />
                        <span>{label}</span>
                        {label === 'Pesanan' && needsProcessingCount > 0 && (
                          <span className="ml-auto bg-pitch/10 px-1.5 py-0.5 text-[10px] font-bold text-pitch tabular-nums">
                            {needsProcessingCount}
                          </span>
                        )}
                      </Link>
                    )
                  })}
                </nav>
              </div>

              <div className="border-t border-line p-3">
                <Link
                  href="/"
                  target="_blank"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-10 items-center gap-2.5 px-3 text-xs font-semibold text-ink/65 hover:text-ink"
                >
                  <Package size={15} /> Lihat storefront <span className="ml-auto">↗</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-1 flex w-full min-h-10 items-center gap-2.5 px-3 text-xs font-semibold text-flare hover:bg-chalk"
                >
                  <LogOut size={15} /> Keluar (Sign Out)
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Mobile Bottom Navigation */}
        <nav
          aria-label="Navigasi admin mobile"
          className="admin-mobile-nav fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
        >
          {links.map(({ href, label, icon: Icon }) => {
            const active = href === '/admin' ? pathname === href : pathname.startsWith(href)
            const mobileLabel = label === 'Pengembalian' ? 'Retur' : label
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`relative flex min-h-[56px] flex-col items-center justify-center gap-1 text-[8px] font-semibold uppercase tracking-[.04em] transition-colors ${active ? 'text-pitch font-bold' : 'text-ink/50 hover:text-ink'
                  }`}
              >
                <div className="relative">
                  <Icon size={17} strokeWidth={active ? 2.2 : 1.7} />
                  {label === 'Pesanan' && needsProcessingCount > 0 && (
                    <span className="absolute -right-2.5 -top-1 flex size-3.5 items-center justify-center rounded-full bg-flare text-[8px] font-bold text-chalk">
                      {needsProcessingCount > 9 ? '9+' : needsProcessingCount}
                    </span>
                  )}
                </div>
                <span className="truncate px-0.5 text-center">{mobileLabel}</span>
              </Link>
            )
          })}
        </nav>
      </div>
    </AdminStoreContext.Provider>
  )
}
