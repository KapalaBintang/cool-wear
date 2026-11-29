'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import useSWR from 'swr'
import { Area, AreaChart, CartesianGrid, XAxis } from 'recharts'
import { Activity, ArrowDownRight, ArrowUpRight, Check, ChevronLeft, ChevronRight, CircleAlert, CircleDollarSign, Eye, ImagePlus, MoreHorizontal, Package, Plus, Search, Shirt, ShoppingBag, Trash2, X } from 'lucide-react'
import { formatRupiah, type ProductCategory } from '@/lib/mock-data'
import { revenueDays, type AdminOrder, type AdminProduct, type AdminVoucher } from '@/lib/admin-data'
import { useAdminStore } from '@/components/admin/admin-shell'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import type { DashboardStats } from '@/modules/admin'

const fetcher = (url: string) =>
  fetch(url).then((res) => {
    if (!res.ok) throw new Error('Network error')
    return res.json()
  })

const categories: ProductCategory[] = ['Kaus', 'Jaket', 'Hoodie', 'Aksesori']
const statuses = ['Perlu diproses', 'Diproses', 'Dikirim', 'Selesai', 'Dibatalkan'] as const
const panel = 'border border-line bg-surface'
const inputClass = 'min-h-10 w-full border border-line bg-chalk px-3 text-sm outline-none transition focus:border-pitch focus:ring-2 focus:ring-pitch/10'
const smallLabel = 'mb-1.5 block text-[10px] font-bold uppercase tracking-[.12em] text-ink/55'
const chartConfig = { amount: { label: 'Pendapatan', color: 'var(--ink)' } } satisfies ChartConfig

function PageHeading({ eyebrow, title, detail, action }: { eyebrow: string; title: string; detail: string; action?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3.5 border-b border-ink pb-4 sm:mb-7 sm:flex-row sm:items-end sm:justify-between sm:gap-4 sm:pb-5">
      <div>
        <p className="mb-1 text-[9px] font-bold uppercase tracking-[.19em] text-pitch">{eyebrow}</p>
        <h1 className="display text-3xl leading-tight sm:text-4xl lg:text-5xl">{title}</h1>
        <p className="mt-1.5 max-w-xl text-xs text-ink/55 sm:text-sm">{detail}</p>
      </div>
      {action && <div className="w-full sm:w-auto shrink-0">{action}</div>}
    </div>
  )
}
function SectionTitle({ title, meta, action }: { title: string; meta?: string; action?: React.ReactNode }) {
  return (
    <div className="flex min-h-[50px] sm:min-h-[55px] flex-wrap items-center justify-between gap-2 border-b border-line px-3.5 py-2.5 sm:px-5 sm:py-3">
      <div className="flex items-baseline gap-2">
        <h2 className="display text-xl sm:text-2xl leading-none">{title}</h2>
        {meta && <span className="text-[10px] text-ink/45">{meta}</span>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}
function StatusBadge({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: 'neutral' | 'good' | 'warn' | 'bad' | 'blue' }) {
  const colors = { neutral: 'border-line bg-chalk text-ink/65', good: 'border-pitch/25 bg-pitch/5 text-pitch', warn: 'border-[#A46B08]/25 bg-[#A46B08]/5 text-[#805405]', bad: 'border-flare/25 bg-flare/5 text-flare', blue: 'border-ink/20 bg-ink/5 text-ink' }
  return <span className={`inline-flex min-h-6 items-center gap-1.5 border px-2 text-[9px] font-bold uppercase tracking-[.07em] ${colors[tone]}`}><span aria-hidden="true" className={`size-1.5 rounded-full ${tone === 'good' ? 'bg-pitch' : tone === 'warn' ? 'bg-[#A46B08]' : tone === 'bad' ? 'bg-flare' : tone === 'blue' ? 'bg-ink' : 'bg-ink/35'}`} />{children}</span>
}
function EmptyState({ title, detail }: { title: string; detail: string }) {
  return <div className="flex min-h-44 flex-col items-center justify-center px-5 py-8 text-center"><span className="mb-3 flex size-10 items-center justify-center border border-line text-ink/45"><Package size={18} /></span><p className="text-sm font-semibold">{title}</p><p className="mt-1 max-w-xs text-xs leading-5 text-ink/50">{detail}</p></div>
}
function TableFrame({ children, minWidth = '720px' }: { children: React.ReactNode; minWidth?: string }) {
  return <div className="overflow-x-auto"><table className="w-full text-left text-xs" style={{ minWidth }}>{children}</table></div>
}
function Toggle({ value, onChange, label }: { value: boolean; onChange: (value: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={value} aria-label={label} onClick={() => onChange(!value)} className={`relative inline-flex h-5 w-9 shrink-0 items-center border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch ${value ? 'border-pitch bg-pitch' : 'border-line bg-chalk'}`}><span className={`size-3 bg-surface transition-transform ${value ? 'translate-x-[18px]' : 'translate-x-1'}`} /></button>
}
function PageButton({ children, onClick, tone = 'dark', disabled = false, type = 'button', className = '' }: { children: React.ReactNode; onClick?: () => void; tone?: 'dark' | 'light' | 'quiet' | 'danger'; disabled?: boolean; type?: 'button' | 'submit'; className?: string }) {
  const style = tone === 'dark' ? 'border-ink bg-ink text-chalk hover:bg-pitch hover:border-pitch' : tone === 'danger' ? 'border-flare bg-flare text-surface hover:bg-flare/90' : tone === 'quiet' ? 'border-transparent bg-transparent text-ink/55 hover:bg-chalk hover:text-ink' : 'border-line bg-surface text-ink hover:border-ink'
  return <button type={type} onClick={onClick} disabled={disabled} className={`inline-flex min-h-9 items-center justify-center gap-2 border px-3 text-[10px] font-bold uppercase tracking-[.1em] transition disabled:cursor-not-allowed disabled:opacity-50 ${style} ${className}`}>{children}</button>
}

export function AdminDashboard() {
  const { products, orders } = useAdminStore()
  const { data: dashboardData } = useSWR<DashboardStats>('/api/admin/dashboard', fetcher, {
    revalidateOnFocus: false,
  })

  const lowStock = dashboardData
    ? dashboardData.lowStockCount
    : products.flatMap((product) => product.variants).filter((variant) => variant.stock <= 3).length

  const revenue = dashboardData
    ? dashboardData.netRevenue
    : orders.filter((order) => order.payment === 'Lunas').reduce((sum, order) => sum + order.total, 0)

  const topProducts = useMemo(
    () => products.filter((product) => product.isBestSeller).slice(0, 4),
    [products]
  )

  const chartData = dashboardData?.salesDaily && dashboardData.salesDaily.length > 0
    ? dashboardData.salesDaily
    : revenueDays

  const recentOrders = dashboardData?.recentOrders ?? []

  const stats = [
    {
      label: 'Pendapatan',
      value: formatRupiah(revenue),
      meta: 'Pendapatan bersih (tanpa ongkir)',
      icon: CircleDollarSign,
      tone: 'pitch',
    },
    {
      label: 'Jumlah order',
      value: String(dashboardData?.totalOrders ?? orders.length),
      meta: 'Total akumulasi pesanan',
      icon: ShoppingBag,
      tone: 'ink',
    },
    {
      label: 'Perlu diproses',
      value: String(
        dashboardData?.needsProcessingCount ??
        orders.filter((order) => order.status === 'Perlu diproses').length
      ).padStart(2, '0'),
      meta: 'Pesanan berstatus Lunas',
      icon: Activity,
      tone: 'flare',
    },
    {
      label: 'Stok menipis',
      value: String(lowStock).padStart(2, '0'),
      meta: 'Varian dengan stok ≤ 3',
      icon: BoxesIcon,
      tone: 'ink',
    },
  ] as const

  const todayLabel = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date())

  return (
    <>
      <PageHeading
        eyebrow={todayLabel}
        title="Ringkasan toko"
        detail="Pantau performa dan aktivitas terbaru Coolwear."
        action={
          <Link
            href="/admin/pesanan"
            className="inline-flex min-h-9 w-full sm:w-auto items-center justify-center gap-2 border border-line bg-surface px-3 text-[10px] font-bold uppercase tracking-[.1em] hover:border-ink transition"
          >
            Lihat pesanan <ArrowUpRight size={14} />
          </Link>
        }
      />

      {/* Stats Cards */}
      <section aria-label="Statistik toko" className="grid grid-cols-2 gap-2 sm:gap-2.5 xl:grid-cols-4 xl:gap-3">
        {stats.map(({ label, value, meta, icon: Icon, tone }) => (
          <article
            key={label}
            className={`${panel} min-h-[110px] sm:min-h-[126px] p-3 sm:p-4 flex flex-col justify-between`}
          >
            <div className="flex items-center justify-between gap-1">
              <p className="truncate text-[9px] font-bold uppercase tracking-[.12em] text-ink/50 sm:text-[10px]">{label}</p>
              <Icon
                size={15}
                className={`shrink-0 ${tone === 'pitch' ? 'text-pitch' : tone === 'flare' ? 'text-flare' : 'text-ink/50'}`}
                strokeWidth={1.8}
              />
            </div>
            <p className="price-number mt-2 text-lg xs:text-xl sm:text-2xl lg:text-[30px] font-bold leading-none truncate">{value}</p>
            <p className="mt-1.5 text-[9px] text-ink/45 sm:text-[10px] line-clamp-1 sm:line-clamp-none leading-tight">{meta}</p>
          </article>
        ))}
      </section>

      {/* Revenue Chart & Top Products */}
      <div className="mt-3.5 sm:mt-4 grid gap-3.5 sm:gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(280px,.85fr)]">
        <section className={panel}>
          <SectionTitle
            title="Pendapatan"
            meta="30 hari terakhir"
            action={<span className="hidden sm:inline text-[10px] font-semibold text-pitch">30 HARI TERAKHIR</span>}
          />
          <div className="px-2.5 pb-2 pt-3 sm:px-5 sm:pt-4">
            <ChartContainer config={chartConfig} className="h-[190px] sm:h-[220px] w-full">
              <AreaChart data={chartData} margin={{ top: 8, right: 4, left: -24, bottom: 0 }} accessibilityLayer>
                <defs>
                  <linearGradient id="revenueShade" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-amount)" stopOpacity={0.13} />
                    <stop offset="95%" stopColor="var(--color-amount)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="2 5" />
                <XAxis dataKey="day" tickLine={false} axisLine={false} interval={4} tick={{ fill: '#77736b', fontSize: 9 }} tickMargin={9} />
                <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel formatter={(value) => <span className="price-number font-bold">{formatRupiah(Number(value))}</span>} />} />
                <Area type="monotone" dataKey="amount" stroke="var(--color-amount)" fill="url(#revenueShade)" strokeWidth={2} dot={false} activeDot={{ r: 3, fill: 'var(--pitch)', stroke: 'var(--surface)', strokeWidth: 2 }} />
              </AreaChart>
            </ChartContainer>
            <div className="mt-2 flex items-center gap-2 border-t border-line pt-2.5 text-[9px] sm:text-[10px] text-ink/45">
              <span className="size-1.5 shrink-0 bg-ink" /> Pendapatan bersih toko per hari
            </div>
          </div>
        </section>

        <section className={panel}>
          <SectionTitle title="Produk terlaris" meta="bulan ini" />
          <div className="divide-y divide-line">
            {topProducts.map((product, index) => (
              <div key={product.id} className="flex items-center gap-2.5 sm:gap-3 px-3 py-2.5 sm:px-4 sm:py-3">
                <span className="price-number w-4 sm:w-5 text-[10px] sm:text-[11px] text-ink/35">0{index + 1}</span>
                <img src={product.images[0]} alt="" className="size-9 sm:size-10 shrink-0 border border-line object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold">{product.name}</p>
                  <p className="mt-0.5 sm:mt-1 truncate text-[10px] text-ink/45">{product.category} · {formatRupiah(product.price)}</p>
                </div>
                <span className="shrink-0 text-[10px] font-semibold text-ink/65 whitespace-nowrap">
                  {[84, 62, 48, 31][index]} <span className="font-normal text-ink/40">terjual</span>
                </span>
              </div>
            ))}
          </div>
          <Link
            href="/admin/produk"
            className="flex min-h-10 items-center justify-between border-t border-line px-3.5 sm:px-4 text-[10px] font-bold uppercase tracking-[.1em] text-ink/55 hover:text-pitch transition"
          >
            Semua produk <ArrowDownRight size={14} />
          </Link>
        </section>
      </div>

      {/* Recent Orders Section: Responsive Mobile List + Desktop Table */}
      <section className={`${panel} mt-3.5 sm:mt-4`}>
        <SectionTitle
          title="Pesanan terbaru"
          meta="aktivitas terkini"
          action={
            <Link href="/admin/pesanan" className="text-[10px] font-bold uppercase tracking-[.1em] text-pitch hover:underline">
              Semua pesanan <ArrowUpRight className="ml-1 inline" size={13} />
            </Link>
          }
        />
        {recentOrders.length ? (
          <>
            {/* Mobile Card List View (hidden on tablet/desktop md:) */}
            <div className="divide-y divide-line md:hidden">
              {recentOrders.slice(0, 4).map((order) => (
                <div key={order.id} className="p-3.5 hover:bg-chalk/60 transition-colors">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="price-number font-bold text-xs text-ink">{order.orderNumber}</span>
                    <OrderStatus status={order.statusLabel as AdminOrder['status']} />
                  </div>
                  <div className="flex items-center justify-between text-xs text-ink/60 mb-2">
                    <span className="font-semibold text-ink truncate max-w-[170px]">{order.buyerName}</span>
                    <span className="text-[10px] text-ink/45">
                      {new Date(order.createdAt).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-line/60">
                    <div>
                      <span className="text-[9px] uppercase tracking-wider text-ink/40 block">Total</span>
                      <span className="price-number font-bold text-xs text-ink">{formatRupiah(order.total)}</span>
                    </div>
                    <Link
                      href={`/admin/pesanan?id=${order.id}`}
                      className="inline-flex items-center gap-1.5 border border-line bg-chalk px-2.5 py-1 text-[10px] font-bold uppercase tracking-[.08em] text-ink/75 hover:border-ink hover:text-ink transition"
                    >
                      Detail <Eye size={12} />
                    </Link>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop / Tablet Table View (hidden on mobile) */}
            <div className="hidden md:block">
              <TableFrame minWidth="650px">
                <thead>
                  <tr className="border-b border-line text-[9px] font-bold uppercase tracking-[.1em] text-ink/45">
                    <th className="px-4 py-3">Nomor order</th>
                    <th className="px-4 py-3">Pelanggan</th>
                    <th className="px-4 py-3">Tanggal</th>
                    <th className="px-4 py-3">Total</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.slice(0, 4).map((order) => (
                    <tr key={order.id} className="border-b border-line/70 last:border-0 hover:bg-chalk/70">
                      <td className="price-number px-4 py-3 font-semibold">{order.orderNumber}</td>
                      <td className="px-4 py-3"><span className="font-semibold">{order.buyerName}</span></td>
                      <td className="px-4 py-3 text-ink/55">{new Date(order.createdAt).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })}</td>
                      <td className="price-number px-4 py-3 font-semibold">{formatRupiah(order.total)}</td>
                      <td className="px-4 py-3"><OrderStatus status={order.statusLabel as AdminOrder['status']} /></td>
                      <td className="px-4 py-3 text-right">
                        <Link href={`/admin/pesanan?id=${order.id}`} aria-label={`Lihat ${order.orderNumber}`} className="inline-flex size-7 items-center justify-center text-ink/45 hover:text-ink">
                          <Eye size={14} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </TableFrame>
            </div>
          </>
        ) : (
          <EmptyState title="Belum ada pesanan" detail="Pesanan terbaru akan muncul di sini." />
        )}
      </section>
    </>
  )
}

function BoxesIcon({ size = 16 }: { size?: number }) { return <Package size={size} /> }
function OrderStatus({ status }: { status: AdminOrder['status'] }) {
  const tone = status === 'Perlu diproses' ? 'warn' : status === 'Diproses' ? 'blue' : status === 'Dikirim' ? 'neutral' : status === 'Selesai' ? 'good' : 'bad'
  return <StatusBadge tone={tone}>{status}</StatusBadge>
}

type ProductDraft = { name: string; category: ProductCategory; description: string; material: string; price: number; comparePrice: number | null; images: string[]; variants: Array<{ id?: string; size: string; color: string; stock: number }> }
const emptyDraft = (): ProductDraft => ({ name: '', category: 'Kaus', description: '', material: '', price: 0, comparePrice: null, images: [], variants: [{ size: 'S', color: 'Hitam', stock: 0 }] })
function ProductEditor({ initial, onClose, onSave }: { initial?: AdminProduct; onClose: () => void; onSave: (draft: ProductDraft) => void }) {
  const [draft, setDraft] = useState<ProductDraft>(initial ? { name: initial.name, category: initial.category, description: initial.description, material: initial.material, price: initial.price, comparePrice: initial.comparePrice, images: [...initial.images], variants: initial.variants.map(variant => ({ ...variant })) } : emptyDraft())
  const update = <K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) => setDraft(current => ({ ...current, [key]: value }))
  const addImages = async (files: FileList | null) => {
    if (!files) return
    const newUrls: string[] = []
    for (const file of Array.from(files)) {
      try {
        const res = await fetch('/api/admin/images/upload-url', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filename: file.name, contentType: file.type, fileSize: file.size }),
        })
        if (res.ok) {
          const { signedUrl, publicUrl } = await res.json()
          const upRes = await fetch(signedUrl, {
            method: 'PUT',
            headers: { 'Content-Type': file.type },
            body: file,
          })
          if (upRes.ok) {
            newUrls.push(publicUrl)
          } else {
            newUrls.push(URL.createObjectURL(file))
          }
        } else {
          newUrls.push(URL.createObjectURL(file))
        }
      } catch {
        newUrls.push(URL.createObjectURL(file))
      }
    }
    if (newUrls.length) {
      update('images', [...draft.images, ...newUrls])
    }
  }
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 sm:items-center p-0 sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-editor-title"
        className="flex max-h-[92vh] sm:max-h-[90vh] w-full max-w-4xl flex-col border border-line bg-chalk shadow-2xl rounded-t-xl sm:rounded-none"
      >
        <div className="flex items-center justify-between border-b border-line bg-surface px-4 py-3 sm:px-6">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[.16em] text-pitch">Katalog produk</p>
            <h2 id="product-editor-title" className="display text-xl sm:text-3xl">
              {initial ? 'Edit produk' : 'Tambah produk'}
            </h2>
          </div>
          <button onClick={onClose} aria-label="Tutup form" className="inline-flex size-9 items-center justify-center border border-line hover:border-ink">
            <X size={17} />
          </button>
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault()
            onSave(draft)
          }}
          className="overflow-y-auto p-4 sm:p-6"
        >
          <div className="grid gap-x-4 gap-y-3.5 sm:gap-y-4 md:grid-cols-2">
            <label className="md:col-span-1">
              <span className={smallLabel}>Nama produk</span>
              <input
                required
                value={draft.name}
                onChange={(event) => update('name', event.target.value)}
                className={inputClass}
                placeholder="Contoh: Kaus Oversize Heavyweight"
              />
            </label>
            <label className="md:col-span-1">
              <span className={smallLabel}>Kategori</span>
              <select
                value={draft.category}
                onChange={(event) => update('category', event.target.value as ProductCategory)}
                className={inputClass}
              >
                {categories.map((category) => (
                  <option key={category}>{category}</option>
                ))}
              </select>
            </label>
            <label className="md:col-span-2">
              <span className={smallLabel}>Deskripsi</span>
              <textarea
                required
                rows={3}
                value={draft.description}
                onChange={(event) => update('description', event.target.value)}
                className={`${inputClass} py-2`}
                placeholder="Ceritakan detail produk..."
              />
            </label>
            <label className="md:col-span-1">
              <span className={smallLabel}>Material</span>
              <input
                required
                value={draft.material}
                onChange={(event) => update('material', event.target.value)}
                className={inputClass}
                placeholder="Katun combed 20s 240 gsm"
              />
            </label>
            <div className="grid grid-cols-2 gap-2 sm:gap-3 md:col-span-1">
              <label>
                <span className={smallLabel}>Harga (Rp)</span>
                <input
                  required
                  min="0"
                  type="number"
                  value={draft.price || ''}
                  onChange={(event) => update('price', Number(event.target.value))}
                  className={inputClass}
                  placeholder="129000"
                />
              </label>
              <label>
                <span className={smallLabel}>Harga coret (Rp)</span>
                <input
                  min="0"
                  type="number"
                  value={draft.comparePrice ?? ''}
                  onChange={(event) => update('comparePrice', event.target.value ? Number(event.target.value) : null)}
                  className={inputClass}
                  placeholder="Opsional"
                />
              </label>
            </div>

            <div className="md:col-span-2">
              <div className="mb-2 flex items-center justify-between">
                <span className={smallLabel}>
                  Foto produk <span className="font-normal normal-case tracking-normal">· bisa diurutkan</span>
                </span>
                <label className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 border border-line bg-surface px-2.5 text-[9px] font-bold uppercase tracking-[.1em] hover:border-ink">
                  <ImagePlus size={13} /> Tambah foto
                  <input type="file" accept="image/*" multiple onChange={(event) => addImages(event.target.files)} className="sr-only" />
                </label>
              </div>
              <div className="flex min-h-24 gap-2.5 overflow-x-auto border border-dashed border-line bg-surface p-2.5">
                {draft.images.length ? (
                  draft.images.map((image, index) => (
                    <div key={`${image}-${index}`} className="group relative shrink-0">
                      <img src={image} alt={`Foto produk ${index + 1}`} className="size-20 border border-line object-cover" />
                      <div className="absolute inset-x-0 bottom-0 flex justify-center gap-1 bg-ink/85 py-1">
                        <button
                          type="button"
                          aria-label="Geser foto ke kiri"
                          disabled={index === 0}
                          onClick={() => {
                            const next = [...draft.images]
                            ;[next[index - 1], next[index]] = [next[index], next[index - 1]]
                            update('images', next)
                          }}
                          className="p-0.5 text-chalk hover:text-flare disabled:opacity-30"
                        >
                          <ChevronLeft size={13} />
                        </button>
                        <button
                          type="button"
                          aria-label="Geser foto ke kanan"
                          disabled={index === draft.images.length - 1}
                          onClick={() => {
                            const next = [...draft.images]
                            ;[next[index + 1], next[index]] = [next[index], next[index + 1]]
                            update('images', next)
                          }}
                          className="p-0.5 text-chalk hover:text-flare disabled:opacity-30"
                        >
                          <ChevronRight size={13} />
                        </button>
                        <button
                          type="button"
                          aria-label="Hapus foto"
                          onClick={() => update('images', draft.images.filter((_, photoIndex) => photoIndex !== index))}
                          className="p-0.5 text-chalk hover:text-flare"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="flex items-center gap-2 px-2 text-xs text-ink/45">
                    <ImagePlus size={16} /> Pilih foto untuk menambahkan gambar produk.
                  </div>
                )}
              </div>
            </div>

            <div className="md:col-span-2">
              <div className="mb-2 flex items-center justify-between">
                <div>
                  <span className={smallLabel}>Varian ukuran & warna</span>
                  <p className="text-[10px] text-ink/45 -mt-1">
                    {draft.variants.length} varian terdaftar
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => update('variants', [...draft.variants, { size: '', color: '', stock: 0 }])}
                  className="inline-flex min-h-8 items-center gap-1 border border-pitch bg-pitch/5 px-2.5 text-[9px] font-bold uppercase tracking-[.09em] text-pitch hover:bg-pitch hover:text-chalk transition"
                >
                  <Plus size={13} /> Tambah varian
                </button>
              </div>

              {/* Mobile variant cards */}
              <div className="space-y-2.5 sm:hidden">
                {draft.variants.map((variant, index) => (
                  <div key={index} className="border border-line bg-surface p-3 space-y-2">
                    <div className="flex items-center justify-between border-b border-line/60 pb-1.5">
                      <span className="text-[9px] font-bold uppercase tracking-[.1em] text-pitch">
                        Varian #{index + 1}
                      </span>
                      <button
                        type="button"
                        aria-label={`Hapus varian ${index + 1}`}
                        disabled={draft.variants.length === 1}
                        onClick={() => update('variants', draft.variants.filter((_, i) => i !== index))}
                        className="inline-flex size-6 items-center justify-center text-ink/40 hover:text-flare disabled:opacity-30"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="mb-1 block text-[9px] font-bold uppercase tracking-[.08em] text-ink/50">
                          Ukuran
                        </span>
                        <input
                          aria-label={`Ukuran varian ${index + 1}`}
                          required
                          value={variant.size}
                          onChange={(event) =>
                            update(
                              'variants',
                              draft.variants.map((item, i) => (i === index ? { ...item, size: event.target.value } : item))
                            )
                          }
                          className="min-h-9 w-full border border-line bg-chalk px-2.5 text-xs outline-none focus:border-pitch"
                          placeholder="S, M, XL"
                        />
                      </div>
                      <div>
                        <span className="mb-1 block text-[9px] font-bold uppercase tracking-[.08em] text-ink/50">
                          Warna
                        </span>
                        <input
                          aria-label={`Warna varian ${index + 1}`}
                          required
                          value={variant.color}
                          onChange={(event) =>
                            update(
                              'variants',
                              draft.variants.map((item, i) => (i === index ? { ...item, color: event.target.value } : item))
                            )
                          }
                          className="min-h-9 w-full border border-line bg-chalk px-2.5 text-xs outline-none focus:border-pitch"
                          placeholder="Hitam, Putih"
                        />
                      </div>
                    </div>

                    <div>
                      <span className="mb-1 block text-[9px] font-bold uppercase tracking-[.08em] text-ink/50">
                        Stok awal
                      </span>
                      <input
                        aria-label={`Stok varian ${index + 1}`}
                        min="0"
                        type="number"
                        value={variant.stock}
                        onChange={(event) =>
                          update(
                            'variants',
                            draft.variants.map((item, i) => (i === index ? { ...item, stock: Number(event.target.value) } : item))
                          )
                        }
                        className="min-h-9 w-full border border-line bg-chalk px-2.5 text-xs outline-none focus:border-pitch"
                        placeholder="0"
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop variant table */}
              <div className="hidden sm:block overflow-x-auto border border-line">
                <table className="w-full min-w-[420px] text-left text-xs">
                  <thead>
                    <tr className="bg-chalk text-[9px] uppercase tracking-[.1em] text-ink/45">
                      <th className="px-3 py-2">Ukuran</th>
                      <th className="px-3 py-2">Warna</th>
                      <th className="px-3 py-2">Stok awal</th>
                      <th className="px-3 py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {draft.variants.map((variant, index) => (
                      <tr key={index} className="border-t border-line">
                        <td className="p-1.5">
                          <input
                            aria-label={`Ukuran varian ${index + 1}`}
                            required
                            value={variant.size}
                            onChange={(event) =>
                              update(
                                'variants',
                                draft.variants.map((item, i) => (i === index ? { ...item, size: event.target.value } : item))
                              )
                            }
                            className="min-h-8 w-full border border-line bg-chalk px-2"
                            placeholder="S"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            aria-label={`Warna varian ${index + 1}`}
                            required
                            value={variant.color}
                            onChange={(event) =>
                              update(
                                'variants',
                                draft.variants.map((item, i) => (i === index ? { ...item, color: event.target.value } : item))
                              )
                            }
                            className="min-h-8 w-full border border-line bg-chalk px-2"
                            placeholder="Hitam"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            aria-label={`Stok varian ${index + 1}`}
                            min="0"
                            type="number"
                            value={variant.stock}
                            onChange={(event) =>
                              update(
                                'variants',
                                draft.variants.map((item, i) => (i === index ? { ...item, stock: Number(event.target.value) } : item))
                              )
                            }
                            className="min-h-8 w-full border border-line bg-chalk px-2"
                          />
                        </td>
                        <td className="p-1.5 text-center">
                          <button
                            type="button"
                            aria-label={`Hapus varian ${index + 1}`}
                            disabled={draft.variants.length === 1}
                            onClick={() => update('variants', draft.variants.filter((_, i) => i !== index))}
                            className="inline-flex size-8 items-center justify-center text-ink/40 hover:text-flare disabled:opacity-30"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-col-reverse sm:flex-row justify-end gap-2 border-t border-line pt-4">
            <PageButton tone="light" onClick={onClose} className="w-full sm:w-auto">
              Batal
            </PageButton>
            <PageButton type="submit" className="w-full sm:w-auto">
              {initial ? 'Simpan perubahan' : 'Simpan produk'} <Check size={13} />
            </PageButton>
          </div>
        </form>
      </section>
    </div>
  )
}

export function AdminProducts() {
  const { products, setProducts } = useAdminStore()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('Semua kategori')
  const [editor, setEditor] = useState<{ item?: AdminProduct } | null>(null)
  const filtered = products.filter(
    (product) =>
      (category === 'Semua kategori' || product.category === category) &&
      `${product.name} ${product.category}`.toLowerCase().includes(query.toLowerCase())
  )

  const saveProduct = async (draft: ProductDraft) => {
    try {
      if (editor?.item) {
        const res = await fetch(`/api/admin/products/${editor.item.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...draft,
            category: draft.category,
          }),
        })
        if (!res.ok) {
          const err = await res.json().catch(() => null)
          alert(err?.error?.message || err?.error?.userMessage || 'Gagal memperbarui produk.')
          return
        }
        setProducts((current) =>
          current.map((product) =>
            product.id === editor.item?.id
              ? {
                  ...product,
                  ...draft,
                  slug: draft.name
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '-')
                    .replace(/(^-|-$)/g, ''),
                }
              : product
          )
        )
      } else {
        const res = await fetch('/api/admin/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...draft,
            category: draft.category,
            isActive: true,
          }),
        })
        if (!res.ok) {
          const err = await res.json().catch(() => null)
          alert(err?.error?.message || err?.error?.userMessage || 'Gagal menambahkan produk.')
          return
        }
        const data = await res.json()
        setProducts((current) => [
          ...current,
          {
            ...draft,
            id: data.id || `p${Date.now()}`,
            slug: draft.name
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/(^-|-$)/g, ''),
            isActive: true,
            isNew: false,
            isBestSeller: false,
          },
        ])
      }
    } catch {
      alert('Terjadi kesalahan koneksi saat menyimpan produk.')
    }
    setEditor(null)
  }

  return (
    <>
      <PageHeading
        eyebrow="Katalog"
        title="Produk"
        detail="Kelola katalog, detail, dan status publikasi produk."
        action={
          <PageButton disabled={products.length >= 30} onClick={() => setEditor({})}>
            <Plus size={14} /> {products.length >= 30 ? 'Batas tercapai' : 'Tambah Produk'}
          </PageButton>
        }
      />

      <section className={panel}>
        {/* Filter and Search Bar */}
        <div className="flex flex-col gap-3 border-b border-line p-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
          <div>
            <p className="display text-xl sm:text-2xl leading-none">Semua produk</p>
            <p className="mt-1 text-[10px] text-ink/45">{products.length} / 30 produk · batas paket</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <label className="flex min-h-9 min-w-0 flex-1 items-center gap-2 border border-line bg-chalk px-2.5 sm:w-56 sm:flex-none">
              <Search size={14} className="shrink-0 text-ink/45" />
              <span className="sr-only">Cari produk</span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Cari produk..."
                className="w-full bg-transparent text-xs outline-none placeholder:text-ink/40"
              />
            </label>
            <select
              aria-label="Filter kategori"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              className="min-h-9 w-full sm:w-40 border border-line bg-chalk px-2 text-[10px]"
            >
              <option>Semua kategori</option>
              {categories.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </div>
        </div>

        {filtered.length ? (
          <>
            {/* Mobile Product Card List (hidden on md:) */}
            <div className="divide-y divide-line md:hidden">
              {filtered.map((product, index) => {
                const total = product.variants.reduce((sum, variant) => sum + variant.stock, 0)
                return (
                  <div key={product.id} className="p-3.5 hover:bg-chalk/55 transition-colors">
                    <div className="flex gap-3">
                      <img src={product.images[0]} alt="" className="size-14 shrink-0 border border-line object-cover" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-xs font-bold text-ink">{product.name}</p>
                          <span className="price-number text-[10px] text-ink/40">#{String(index + 1).padStart(2, '0')}</span>
                        </div>
                        <p className="mt-0.5 text-[10px] text-ink/50">
                          {product.category} · {product.material}
                        </p>
                        <p className="price-number mt-1 text-xs font-bold text-ink">{formatRupiah(product.price)}</p>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-line/60 pt-2.5">
                      <div className="flex items-center gap-2">
                        <Toggle
                          value={product.isActive}
                          label={`Status ${product.name}`}
                          onChange={async (value) => {
                            try {
                              const res = await fetch(`/api/admin/products/${product.id}/toggle`, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ isActive: value }),
                              })
                              if (!res.ok) {
                                const err = await res.json().catch(() => null)
                                alert(err?.error?.message || err?.error?.userMessage || 'Gagal mengubah status produk.')
                                return
                              }
                              setProducts((current) =>
                                current.map((item) => (item.id === product.id ? { ...item, isActive: value } : item))
                              )
                            } catch {
                              alert('Gagal mengubah status produk.')
                            }
                          }}
                        />
                        <span className="text-[10px] text-ink/55">{product.isActive ? 'Aktif' : 'Draft'}</span>
                        <span className="text-ink/30">·</span>
                        <span className="text-[10px] text-ink/65">
                          <span className={total <= 12 ? 'font-bold text-flare' : ''}>{total}</span> pcs
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setEditor({ item: product })}
                          aria-label={`Edit ${product.name}`}
                          className="inline-flex min-h-8 items-center gap-1 border border-line bg-surface px-2.5 text-[9px] font-bold uppercase tracking-[.08em] text-ink/80 hover:border-ink hover:text-ink"
                        >
                          Edit
                        </button>
                        <button
                          onClick={async () => {
                            if (window.confirm(`Hapus produk “${product.name}”?`)) {
                              try {
                                const res = await fetch(`/api/admin/products/${product.id}`, { method: 'DELETE' })
                                if (!res.ok) {
                                  const err = await res.json().catch(() => null)
                                  alert(err?.error?.message || err?.error?.userMessage || 'Gagal menghapus produk.')
                                  return
                                }
                                const data = await res.json()
                                if (data?.action === 'archived') {
                                  setProducts((current) =>
                                    current.map((item) => (item.id === product.id ? { ...item, isActive: false } : item))
                                  )
                                  alert(`Produk “${product.name}” telah diarsipkan karena memiliki riwayat pesanan.`)
                                } else {
                                  setProducts((current) => current.filter((item) => item.id !== product.id))
                                }
                              } catch {
                                alert('Gagal menghapus produk.')
                              }
                            }
                          }}
                          aria-label={`Hapus ${product.name}`}
                          className="inline-flex size-8 items-center justify-center border border-line text-ink/40 hover:text-flare"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Desktop Table View (hidden on mobile) */}
            <div className="hidden md:block">
              <TableFrame minWidth="790px">
                <thead>
                  <tr className="border-b border-line bg-chalk/60 text-[9px] font-bold uppercase tracking-[.1em] text-ink/45">
                    <th className="w-12 px-4 py-3">#</th>
                    <th className="px-3 py-3">Produk</th>
                    <th className="px-3 py-3">Kategori</th>
                    <th className="px-3 py-3">Harga</th>
                    <th className="px-3 py-3">Total stok</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((product, index) => {
                    const total = product.variants.reduce((sum, variant) => sum + variant.stock, 0)
                    return (
                      <tr key={product.id} className="border-b border-line/70 last:border-0 hover:bg-chalk/55">
                        <td className="price-number px-4 py-2.5 text-ink/40">{String(index + 1).padStart(2, '0')}</td>
                        <td className="px-3 py-2.5">
                          <div className="flex min-w-56 items-center gap-2.5">
                            <img src={product.images[0]} alt="" className="size-10 border border-line object-cover" />
                            <div>
                              <p className="max-w-56 truncate font-semibold">{product.name}</p>
                              <p className="mt-0.5 text-[10px] text-ink/40">
                                {product.variants.length} varian · {product.material}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-ink/60">{product.category}</td>
                        <td className="price-number px-3 py-2.5 font-semibold">{formatRupiah(product.price)}</td>
                        <td className="price-number px-3 py-2.5">
                          <span className={total <= 12 ? 'font-bold text-flare' : ''}>{total}</span> pcs
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            <Toggle
                              value={product.isActive}
                              label={`Status ${product.name}`}
                              onChange={async (value) => {
                                try {
                                  const res = await fetch(`/api/admin/products/${product.id}/toggle`, {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ isActive: value }),
                                  })
                                  if (!res.ok) {
                                    const err = await res.json().catch(() => null)
                                    alert(err?.error?.message || err?.error?.userMessage || 'Gagal mengubah status produk.')
                                    return
                                  }
                                  setProducts((current) =>
                                    current.map((item) => (item.id === product.id ? { ...item, isActive: value } : item))
                                  )
                                } catch {
                                  alert('Gagal mengubah status produk.')
                                }
                              }}
                            />
                            <span className="text-[10px] text-ink/55">{product.isActive ? 'Aktif' : 'Draft'}</span>
                          </div>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex justify-end gap-1">
                            <button
                              onClick={() => setEditor({ item: product })}
                              aria-label={`Edit ${product.name}`}
                              className="inline-flex size-8 items-center justify-center border border-transparent text-ink/45 hover:border-line hover:text-ink"
                            >
                              <MoreHorizontal size={16} />
                            </button>
                            <button
                              onClick={async () => {
                                if (window.confirm(`Hapus produk “${product.name}”?`)) {
                                  try {
                                    const res = await fetch(`/api/admin/products/${product.id}`, { method: 'DELETE' })
                                    if (!res.ok) {
                                      const err = await res.json().catch(() => null)
                                      alert(err?.error?.message || err?.error?.userMessage || 'Gagal menghapus produk.')
                                      return
                                    }
                                    const data = await res.json()
                                    if (data?.action === 'archived') {
                                      setProducts((current) =>
                                        current.map((item) => (item.id === product.id ? { ...item, isActive: false } : item))
                                      )
                                      alert(`Produk “${product.name}” telah diarsipkan karena memiliki riwayat pesanan.`)
                                    } else {
                                      setProducts((current) => current.filter((item) => item.id !== product.id))
                                    }
                                  } catch {
                                    alert('Gagal menghapus produk.')
                                  }
                                }
                              }}
                              aria-label={`Hapus ${product.name}`}
                              className="inline-flex size-8 items-center justify-center text-ink/35 hover:text-flare"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </TableFrame>
            </div>
          </>
        ) : (
          <EmptyState title="Produk tidak ditemukan" detail="Coba kata kunci atau kategori lain, atau tambahkan produk baru." />
        )}

        {/* Footer Pagination */}
        <div className="flex flex-col sm:flex-row gap-2 sm:items-center sm:justify-between border-t border-line px-4 py-3 text-[10px] text-ink/45">
          <span>Menampilkan {filtered.length} dari {products.length} produk</span>
          <div className="flex gap-1 self-end sm:self-auto">
            <button disabled aria-label="Halaman sebelumnya" className="inline-flex size-7 items-center justify-center border border-line opacity-40">
              <ChevronLeft size={14} />
            </button>
            <button aria-current="page" className="inline-flex size-7 items-center justify-center border border-ink bg-ink text-chalk">
              1
            </button>
            <button aria-label="Halaman berikutnya" className="inline-flex size-7 items-center justify-center border border-line">
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </section>

      {editor && <ProductEditor initial={editor.item} onClose={() => setEditor(null)} onSave={saveProduct} />}
    </>
  )
}

export function AdminStock() {
  const { products, setProducts } = useAdminStore()
  const [query, setQuery] = useState('')
  const rows = products
    .flatMap((product) => product.variants.map((variant, index) => ({ product, variant, index })))
    .filter((row) => `${row.product.name} ${row.variant.size} ${row.variant.color}`.toLowerCase().includes(query.toLowerCase()))
  const lowCount = rows.filter((row) => row.variant.stock <= 3).length

  return (
    <>
      <PageHeading
        eyebrow="Inventaris"
        title="Stok"
        detail="Pantau stok tiap varian. Stok 3 atau kurang ditandai untuk perhatian."
        action={
          <span className="inline-flex min-h-9 w-full sm:w-auto items-center justify-center gap-2 border border-line bg-surface px-3 text-[10px] font-bold uppercase tracking-[.1em]">
            <BoxesIcon size={14} />
            {rows.reduce((sum, row) => sum + row.variant.stock, 0)} unit tersedia
          </span>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-2 sm:gap-2.5">
        <div className={`${panel} flex items-center justify-between p-3 sm:p-3.5`}>
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[.12em] text-ink/50">Varian tercatat</p>
            <p className="price-number mt-1 text-xl sm:text-2xl font-bold">{rows.length}</p>
          </div>
          <Shirt size={17} className="text-ink/45 shrink-0" />
        </div>
        <div className={`${panel} flex items-center justify-between p-3 sm:p-3.5`}>
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[.12em] text-ink/50">Perlu restok</p>
            <p className="price-number mt-1 text-xl sm:text-2xl font-bold text-flare">{lowCount}</p>
          </div>
          <CircleAlert size={17} className="text-flare shrink-0" />
        </div>
      </div>

      <section className={panel}>
        <div className="flex flex-col gap-3 border-b border-line p-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
          <div>
            <h2 className="display text-xl sm:text-2xl leading-none">Stok per varian</h2>
            <p className="mt-1 text-[10px] text-ink/45">Perubahan angka tersimpan langsung ke database.</p>
          </div>
          <label className="flex min-h-9 items-center gap-2 border border-line bg-chalk px-2.5 w-full sm:w-56">
            <Search size={14} className="text-ink/45 shrink-0" />
            <span className="sr-only">Cari stok</span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Produk, warna, ukuran..."
              className="w-full bg-transparent text-xs outline-none"
            />
          </label>
        </div>

        {rows.length ? (
          <>
            {/* Mobile Card List (hidden on md:) */}
            <div className="divide-y divide-line md:hidden">
              {rows.map(({ product, variant, index }) => {
                const skuCode = `${product.id.slice(0, 8).toUpperCase()}-${variant.size.replace(/[^a-z0-9]/gi, '').toUpperCase()}-${variant.color.slice(0, 3).toUpperCase()}`
                const isLow = variant.stock <= 3
                return (
                  <div key={`${product.id}-${index}`} className={`p-3.5 ${isLow ? 'bg-flare/[.03]' : 'hover:bg-chalk/50'}`}>
                    <div className="flex gap-2.5 items-center">
                      <img src={product.images[0]} alt="" className="size-10 shrink-0 border border-line object-cover" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-ink">{product.name}</p>
                        <p className="text-[10px] text-ink/45 mt-0.5">
                          Ukuran: <strong className="text-ink">{variant.size}</strong> · Warna: <strong className="text-ink">{variant.color}</strong>
                        </p>
                        <p className="price-number text-[9px] text-ink/40 mt-0.5">{skuCode}</p>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-line/60 pt-2">
                      <div>
                        {isLow ? <StatusBadge tone="warn">Restok segera</StatusBadge> : <StatusBadge tone="good">Aman</StatusBadge>}
                      </div>
                      <label className={`inline-flex items-center gap-2 ${isLow ? 'text-flare' : ''}`}>
                        <span className="sr-only">Stok {product.name} {variant.size} {variant.color}</span>
                        <input
                          type="number"
                          min="0"
                          value={variant.stock}
                          onChange={async (event) => {
                            const newStockVal = Math.max(0, Number(event.target.value))
                            const oldStockVal = variant.stock
                            setProducts((current) =>
                              current.map((item) =>
                                item.id === product.id
                                  ? {
                                      ...item,
                                      variants: item.variants.map((entry, i) =>
                                        i === index ? { ...entry, stock: newStockVal } : entry
                                      ),
                                    }
                                  : item
                              )
                            )
                            if ('id' in variant && typeof (variant as { id?: string }).id === 'string') {
                              const variantId = (variant as { id: string }).id
                              try {
                                const res = await fetch('/api/admin/stock', {
                                  method: 'PUT',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({
                                    updates: [{ variantId, expectedStock: oldStockVal, newStock: newStockVal }],
                                  }),
                                })
                                if (!res.ok) {
                                  const err = await res.json().catch(() => null)
                                  alert(err?.error?.userMessage || 'Gagal memperbarui stok.')
                                  setProducts((current) =>
                                    current.map((item) =>
                                      item.id === product.id
                                        ? {
                                            ...item,
                                            variants: item.variants.map((entry, i) =>
                                              i === index ? { ...entry, stock: oldStockVal } : entry
                                            ),
                                          }
                                        : item
                                    )
                                  )
                                }
                              } catch {
                                setProducts((current) =>
                                  current.map((item) =>
                                    item.id === product.id
                                      ? {
                                          ...item,
                                          variants: item.variants.map((entry, i) =>
                                            i === index ? { ...entry, stock: oldStockVal } : entry
                                          ),
                                        }
                                      : item
                                  )
                                )
                              }
                            }
                          }}
                          className={`price-number h-8 w-16 border bg-chalk px-2 text-center text-xs font-bold outline-none focus:border-pitch ${
                            isLow ? 'border-flare/40 bg-flare/5 text-flare' : 'border-line'
                          }`}
                        />
                        <span className="text-[10px] text-ink/60">unit</span>
                      </label>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Desktop Table (hidden on mobile) */}
            <div className="hidden md:block">
              <TableFrame minWidth="670px">
                <thead>
                  <tr className="border-b border-line bg-chalk/60 text-[9px] font-bold uppercase tracking-[.1em] text-ink/45">
                    <th className="px-4 py-3">Produk</th>
                    <th className="px-3 py-3">SKU varian</th>
                    <th className="px-3 py-3">Ukuran</th>
                    <th className="px-3 py-3">Warna</th>
                    <th className="px-3 py-3">Stok tersedia</th>
                    <th className="px-4 py-3">Kondisi</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ product, variant, index }) => (
                    <tr
                      key={`${product.id}-${index}`}
                      className={`border-b border-line/70 last:border-0 ${
                        variant.stock <= 3 ? 'bg-flare/[.025]' : 'hover:bg-chalk/55'
                      }`}
                    >
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <img src={product.images[0]} alt="" className="size-9 border border-line object-cover" />
                          <span className="max-w-56 truncate font-semibold">{product.name}</span>
                        </div>
                      </td>
                      <td className="price-number px-3 py-2.5 text-ink/45">
                        {product.id.slice(0, 8).toUpperCase()}-{variant.size.replace(/[^a-z0-9]/gi, '').toUpperCase()}-
                        {variant.color.slice(0, 3).toUpperCase()}
                      </td>
                      <td className="px-3 py-2.5">{variant.size}</td>
                      <td className="px-3 py-2.5">{variant.color}</td>
                      <td className="px-3 py-2.5">
                        <label className={`inline-flex items-center gap-2 ${variant.stock <= 3 ? 'text-flare' : ''}`}>
                          <span className="sr-only">
                            Stok {product.name} {variant.size} {variant.color}
                          </span>
                          <input
                            type="number"
                            min="0"
                            value={variant.stock}
                            onChange={async (event) => {
                              const newStockVal = Math.max(0, Number(event.target.value))
                              const oldStockVal = variant.stock
                              setProducts((current) =>
                                current.map((item) =>
                                  item.id === product.id
                                    ? {
                                        ...item,
                                        variants: item.variants.map((entry, i) =>
                                          i === index ? { ...entry, stock: newStockVal } : entry
                                        ),
                                      }
                                    : item
                                )
                              )
                              if ('id' in variant && typeof (variant as { id?: string }).id === 'string') {
                                const variantId = (variant as { id: string }).id
                                try {
                                  const res = await fetch('/api/admin/stock', {
                                    method: 'PUT',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({
                                      updates: [{ variantId, expectedStock: oldStockVal, newStock: newStockVal }],
                                    }),
                                  })
                                  if (!res.ok) {
                                    const err = await res.json().catch(() => null)
                                    alert(err?.error?.userMessage || 'Gagal memperbarui stok.')
                                    setProducts((current) =>
                                      current.map((item) =>
                                        item.id === product.id
                                          ? {
                                              ...item,
                                              variants: item.variants.map((entry, i) =>
                                                i === index ? { ...entry, stock: oldStockVal } : entry
                                              ),
                                            }
                                          : item
                                      )
                                    )
                                  }
                                } catch {
                                  setProducts((current) =>
                                    current.map((item) =>
                                      item.id === product.id
                                        ? {
                                            ...item,
                                            variants: item.variants.map((entry, i) =>
                                              i === index ? { ...entry, stock: oldStockVal } : entry
                                            ),
                                          }
                                        : item
                                    )
                                  )
                                }
                              }
                            }}
                            className={`price-number h-8 w-16 border bg-chalk px-2 text-center outline-none focus:border-pitch ${
                              variant.stock <= 3 ? 'border-flare/35' : 'border-line'
                            }`}
                          />
                          <span className="text-[10px]">unit</span>
                        </label>
                      </td>
                      <td className="px-4 py-2.5">
                        {variant.stock <= 3 ? (
                          <StatusBadge tone="warn">Restok segera</StatusBadge>
                        ) : (
                          <StatusBadge tone="good">Aman</StatusBadge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </TableFrame>
            </div>
          </>
        ) : (
          <EmptyState title="Varian tidak ditemukan" detail="Coba kata kunci lain untuk melihat stok produk." />
        )}
      </section>
    </>
  )
}
