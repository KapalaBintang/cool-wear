'use client'

import { useEffect, useState } from 'react'
import useSWR from 'swr'
import { AlertCircle, CalendarDays, Check, ChevronRight, Clock, Copy, CreditCard, ExternalLink, Loader2, MapPin, Package, Phone, Search, TicketPercent, Trash2, Truck, UserRound, X } from 'lucide-react'
import { formatRupiah } from '@/lib/mock-data'
import { useAdminStore } from '@/components/admin/admin-shell'
import type { AdminOrder, AdminVoucher } from '@/lib/admin-data'
import type { AdminOrderDetail, AdminOrderSummary, OrderStatus } from '@/modules/admin'

const fetcher = (url: string) =>
  fetch(url).then((res) => {
    if (!res.ok) throw new Error('Network error')
    return res.json()
  })

const panel = 'border border-line bg-surface'
const inputClass = 'min-h-10 w-full border border-line bg-chalk px-3 text-sm outline-none transition focus:border-pitch focus:ring-2 focus:ring-pitch/10'
const smallLabel = 'mb-1.5 block text-[10px] font-bold uppercase tracking-[.12em] text-ink/55'
const orderStatuses: AdminOrder['status'][] = ['Perlu diproses', 'Diproses', 'Dikirim', 'Selesai', 'Dibatalkan']

function Heading({ eyebrow, title, detail, action }: { eyebrow: string; title: string; detail: string; action?: React.ReactNode }) {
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
function Tag({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: 'good' | 'warn' | 'bad' | 'neutral' }) {
  const styles = { good: 'border-pitch/25 bg-pitch/5 text-pitch', warn: 'border-[#A46B08]/25 bg-[#A46B08]/5 text-[#805405]', bad: 'border-flare/25 bg-flare/5 text-flare', neutral: 'border-line bg-chalk text-ink/60' }
  const dot = tone === 'good' ? 'bg-pitch' : tone === 'warn' ? 'bg-[#A46B08]' : tone === 'bad' ? 'bg-flare' : 'bg-ink/35'
  return <span className={`inline-flex min-h-6 items-center gap-1.5 border px-2 text-[9px] font-bold uppercase tracking-[.06em] ${styles[tone]}`}><span className={`size-1.5 rounded-full ${dot}`} />{children}</span>
}
function OrderTag({ status }: { status: AdminOrder['status'] }) {
  const tone = status === 'Perlu diproses' ? 'warn' : status === 'Diproses' || status === 'Dikirim' ? 'neutral' : status === 'Selesai' ? 'good' : 'bad'
  return <Tag tone={tone}>{status}</Tag>
}
function Button({ children, onClick, type = 'button', tone = 'dark', disabled = false, className = '' }: { children: React.ReactNode; onClick?: () => void; type?: 'button' | 'submit'; tone?: 'dark' | 'light' | 'danger'; disabled?: boolean; className?: string }) {
  const styles = tone === 'dark' ? 'border-ink bg-ink text-chalk hover:border-pitch hover:bg-pitch' : tone === 'danger' ? 'border-flare bg-flare text-surface' : 'border-line bg-surface text-ink hover:border-ink'
  return <button type={type} onClick={onClick} disabled={disabled} className={`inline-flex min-h-9 items-center justify-center gap-2 border px-3 text-[10px] font-bold uppercase tracking-[.1em] transition disabled:opacity-50 ${styles} ${className}`}>{children}</button>
}
function Empty({ title, detail }: { title: string; detail: string }) {
  return <div className="flex min-h-44 flex-col items-center justify-center px-5 py-8 text-center"><span className="mb-3 flex size-10 items-center justify-center border border-line text-ink/45"><TicketPercent size={17} /></span><p className="text-sm font-semibold">{title}</p><p className="mt-1 max-w-xs text-xs leading-5 text-ink/50">{detail}</p></div>
}

function OrderDrawer({
  orderId,
  onClose,
  onMutate,
}: {
  orderId: string
  onClose: () => void
  onMutate?: () => void
}) {
  const { data, mutate } = useSWR<{ order: AdminOrderDetail }>(
    `/api/admin/orders/${orderId}`,
    fetcher
  )
  const order = data?.order

  const [tracking, setTracking] = useState('')
  const [selectedStatus, setSelectedStatus] = useState<string>('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [copiedOrder, setCopiedOrder] = useState(false)
  const [copiedVa, setCopiedVa] = useState(false)
  const [copiedAddress, setCopiedAddress] = useState(false)

  // Initialize tracking and status when order loads
  useEffect(() => {
    if (order) {
      setTracking(order.shipping.trackingNumber || '')
      setSelectedStatus(order.statusLabel)
    }
  }, [order])

  const labelToDbMap: Record<string, OrderStatus> = {
    'Menunggu pembayaran': 'pending_payment',
    'Perlu diproses': 'paid',
    'Diproses': 'processing',
    'Dikirim': 'shipped',
    'Selesai': 'completed',
    'Dibatalkan': 'cancelled',
    'Kedaluwarsa': 'expired',
  }

  const handleCopy = (text: string, type: 'order' | 'va' | 'address') => {
    if (!text || typeof navigator === 'undefined') return
    navigator.clipboard.writeText(text)
    if (type === 'order') {
      setCopiedOrder(true)
      setTimeout(() => setCopiedOrder(false), 2000)
    } else if (type === 'va') {
      setCopiedVa(true)
      setTimeout(() => setCopiedVa(false), 2000)
    } else if (type === 'address') {
      setCopiedAddress(true)
      setTimeout(() => setCopiedAddress(false), 2000)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!order) return
    setError(null)
    setLoading(true)

    try {
      const newStatus = labelToDbMap[selectedStatus] || (selectedStatus as OrderStatus)

      const res = await fetch(`/api/admin/orders/${order.id}/transition`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          expectedStatus: order.status,
          newStatus,
          trackingNumber: tracking.trim() || null,
        }),
      })

      const resData = await res.json()
      if (!res.ok) {
        setError(resData?.error?.userMessage || 'Gagal memperbarui status pesanan.')
        return
      }

      await mutate()
      onMutate?.()
      onClose()
    } catch {
      setError('Terjadi kendala jaringan saat memperbarui pesanan.')
    } finally {
      setLoading(false)
    }
  }

  const totalItemsCount = order?.items.reduce((sum, item) => sum + item.qty, 0) ?? 0
  const totalWeightGram =
    order?.items.reduce((sum, item) => sum + (item.weightGram || 0) * item.qty, 0) ?? 0
  const displayWeight =
    totalWeightGram >= 1000
      ? `${(totalWeightGram / 1000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} kg`
      : `${totalWeightGram.toLocaleString('id-ID')} gram`

  // Format clean phone for WhatsApp
  const cleanPhone = order?.buyer.phone.replace(/[^0-9]/g, '') || ''
  const waNumber = cleanPhone.startsWith('0') ? `62${cleanPhone.slice(1)}` : cleanPhone

  // Full address plain text for copying
  const fullAddressText = order
    ? [
        `Penerima: ${order.buyer.name} (${order.buyer.phone})`,
        `Alamat: ${order.buyer.addressLine}`,
        [order.buyer.subdistrictName ? `Kel. ${order.buyer.subdistrictName}` : null, order.buyer.districtName ? `Kec. ${order.buyer.districtName}` : null].filter(Boolean).join(', '),
        [order.buyer.cityName, order.buyer.provinceName].filter(Boolean).join(', ') + (order.buyer.postalCode ? ` ${order.buyer.postalCode}` : ''),
        order.buyer.destinationLabel ? `Area: ${order.buyer.destinationLabel}` : null,
        order.buyer.note ? `Catatan: ${order.buyer.note}` : null,
      ]
        .filter(Boolean)
        .join('\n')
    : ''

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-ink/40 backdrop-blur-xs transition-opacity"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-drawer-title"
        className="flex h-full w-full max-w-[580px] flex-col border-l border-line bg-chalk shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-line bg-surface px-5 py-4">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[.15em] text-pitch">
              Detail Pesanan
            </p>
            <div className="mt-0.5 flex items-center gap-2">
              <h2 id="order-drawer-title" className="price-number text-2xl font-bold">
                {order?.orderNumber || 'Memuat...'}
              </h2>
              {order && (
                <button
                  type="button"
                  onClick={() => handleCopy(order.orderNumber, 'order')}
                  title="Salin No. Pesanan"
                  className="inline-flex size-6 items-center justify-center border border-line bg-chalk text-ink/55 hover:border-pitch hover:text-pitch"
                >
                  {copiedOrder ? <Check size={12} className="text-pitch" /> : <Copy size={12} />}
                </button>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup detail pesanan"
            className="inline-flex size-9 items-center justify-center border border-line hover:border-ink hover:text-ink"
          >
            <X size={17} />
          </button>
        </div>

        {!order ? (
          <div className="flex flex-1 items-center justify-center p-8">
            <Loader2 size={24} className="animate-spin text-ink/45" />
          </div>
        ) : (
          <div className="flex-1 space-y-6 overflow-y-auto p-5 text-ink">
            {/* Order Status & Timestamps */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
              <div className="flex items-center gap-2">
                <OrderTag status={order.statusLabel as AdminOrder['status']} />
                <Tag tone={order.payment?.isPaid ? 'good' : 'warn'}>
                  {order.payment?.isPaid ? 'Lunas' : 'Menunggu Bayar'}
                </Tag>
              </div>
              <span className="flex items-center gap-1.5 text-[11px] text-ink/55">
                <Clock size={12} />
                {new Date(order.createdAt).toLocaleDateString('id-ID', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}{' '}
                WIB
              </span>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 border border-flare/30 bg-flare/5 p-3 text-xs text-flare"
              >
                <AlertCircle size={15} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Section 1: Rincian Pengiriman & Logistik */}
            <section className="border border-line bg-surface p-4">
              <div className="mb-3.5 flex items-center justify-between">
                <h3 className="display flex items-center gap-2 text-lg">
                  <Truck size={16} className="text-pitch" /> Pengiriman & Kurir
                </h3>
                <span className="border border-line bg-chalk px-2 py-0.5 text-[10px] font-bold uppercase tracking-[.08em] text-ink/70">
                  {order.shipping.courier} · {order.shipping.service}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 border-t border-line/60 pt-3 text-xs">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[.1em] text-ink/50">
                    Biaya Ongkos Kirim
                  </p>
                  <p className="price-number mt-0.5 text-base font-bold text-pitch">
                    {formatRupiah(order.shipping.cost)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[.1em] text-ink/50">
                    Estimasi Tiba
                  </p>
                  <p className="mt-0.5 font-semibold text-ink">
                    {order.shipping.etd ? `${order.shipping.etd} hari kerja` : 'Standar kurir'}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[.1em] text-ink/50">
                    Total Berat Paket
                  </p>
                  <p className="mt-0.5 font-semibold text-ink">{displayWeight}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[.1em] text-ink/50">
                    Status Resi
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-semibold text-ink">
                    {order.shipping.trackingNumber || 'Belum diinput'}
                  </p>
                </div>
              </div>

              {/* Form Input Resi & Update Status */}
              <form onSubmit={handleSubmit} className="mt-4 border-t border-line/60 pt-4">
                <label className="mb-3 block">
                  <span className={smallLabel}>Nomor Resi Pengiriman</span>
                  <input
                    value={tracking}
                    onChange={(event) => setTracking(event.target.value)}
                    className={inputClass}
                    placeholder="Contoh: JNE1234567890 / SICEPAT..."
                  />
                </label>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-end">
                  <label className="block">
                    <span className={smallLabel}>Ubah Status Pesanan</span>
                    <select
                      value={selectedStatus}
                      onChange={(event) => setSelectedStatus(event.target.value)}
                      className="min-h-10 w-full border border-line bg-chalk px-3 text-sm font-medium outline-none transition focus:border-pitch"
                    >
                      <option value="Perlu diproses">Perlu diproses</option>
                      <option value="Diproses">Diproses</option>
                      <option value="Dikirim">Dikirim</option>
                      <option value="Selesai">Selesai</option>
                      <option value="Dibatalkan">Dibatalkan</option>
                    </select>
                  </label>
                  <Button type="submit" disabled={loading} className="w-full">
                    {loading ? 'Menyimpan...' : 'Update Status & Resi'} <Check size={13} />
                  </Button>
                </div>
              </form>
            </section>

            {/* Section 2: Alamat Lengkap & Penerima */}
            <section className="border border-line bg-surface p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="display flex items-center gap-2 text-lg">
                  <MapPin size={16} className="text-pitch" /> Alamat Lengkap & Penerima
                </h3>
                <button
                  type="button"
                  onClick={() => handleCopy(fullAddressText, 'address')}
                  className="inline-flex items-center gap-1 border border-line bg-chalk px-2 py-1 text-[10px] font-bold uppercase tracking-[.08em] text-ink/75 hover:border-pitch hover:text-pitch"
                >
                  {copiedAddress ? (
                    <>
                      <Check size={11} className="text-pitch" /> Tersalin
                    </>
                  ) : (
                    <>
                      <Copy size={11} /> Salin Alamat
                    </>
                  )}
                </button>
              </div>

              <div className="space-y-3 text-xs">
                {/* Recipient & Contact */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/60 pb-2.5">
                  <div>
                    <p className="text-sm font-bold text-ink">{order.buyer.name}</p>
                    <p className="mt-0.5 text-xs text-ink/65">{order.buyer.email || '-'}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-medium text-ink">{order.buyer.phone}</span>
                    {cleanPhone && (
                      <a
                        href={`https://wa.me/${waNumber}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800 hover:bg-emerald-100"
                      >
                        WhatsApp <ExternalLink size={10} />
                      </a>
                    )}
                  </div>
                </div>

                {/* Structured Destination Address */}
                <div className="space-y-1.5 leading-relaxed text-ink/85">
                  <p className="font-semibold text-ink">{order.buyer.addressLine}</p>
                  {(order.buyer.subdistrictName || order.buyer.districtName) && (
                    <p className="text-ink/70">
                      {[
                        order.buyer.subdistrictName ? `Kel. ${order.buyer.subdistrictName}` : null,
                        order.buyer.districtName ? `Kec. ${order.buyer.districtName}` : null,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </p>
                  )}
                  <p className="text-ink/70">
                    {[order.buyer.cityName, order.buyer.provinceName].filter(Boolean).join(', ')}
                    {order.buyer.postalCode && (
                      <span className="font-mono font-bold text-ink"> · {order.buyer.postalCode}</span>
                    )}
                  </p>
                  {order.buyer.destinationLabel && (
                    <div className="mt-2 inline-block border border-line bg-chalk px-2.5 py-1 text-[11px] text-ink/65">
                      <span className="font-semibold text-ink">Destinasi Ekspedisi:</span>{' '}
                      {order.buyer.destinationLabel}
                    </div>
                  )}
                </div>

                {/* Buyer Special Note */}
                {order.buyer.note && (
                  <div className="mt-2.5 border-l-2 border-pitch/60 bg-pitch/5 p-2.5 text-xs">
                    <p className="text-[10px] font-bold uppercase tracking-[.1em] text-pitch">
                      Catatan Khusus Pembeli:
                    </p>
                    <p className="mt-0.5 italic text-ink/80">{order.buyer.note}</p>
                  </div>
                )}
              </div>
            </section>

            {/* Section 3: Rincian Pembayaran & Finansial */}
            <section className="border border-line bg-surface p-4">
              <h3 className="display mb-3.5 flex items-center gap-2 text-lg">
                <CreditCard size={16} className="text-pitch" /> Rincian Pembayaran & Finansial
              </h3>

              <div className="space-y-2 border-b border-line/60 pb-3 text-xs text-ink/70">
                <div className="flex items-center justify-between">
                  <span>Status Pembayaran</span>
                  <Tag tone={order.payment?.isPaid ? 'good' : 'warn'}>
                    {order.payment?.isPaid ? 'Lunas' : 'Menunggu Pembayaran'}
                  </Tag>
                </div>
                <div className="flex items-center justify-between">
                  <span>Metode Pembayaran</span>
                  <span className="font-mono font-medium uppercase text-ink">
                    {order.payment?.method || '-'}
                  </span>
                </div>
                {order.payment?.vaNumber && (
                  <div className="flex items-center justify-between">
                    <span>No. Virtual Account</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-bold text-ink">
                        {order.payment.vaNumber}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(order.payment?.vaNumber || '', 'va')}
                        className="inline-flex size-5 items-center justify-center border border-line bg-chalk text-ink/60 hover:text-pitch"
                        title="Salin No. VA"
                      >
                        {copiedVa ? <Check size={10} className="text-pitch" /> : <Copy size={10} />}
                      </button>
                    </div>
                  </div>
                )}
                {order.paidAt && (
                  <div className="flex items-center justify-between">
                    <span>Waktu Lunas</span>
                    <span className="text-ink">
                      {new Date(order.paidAt).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      WIB
                    </span>
                  </div>
                )}
              </div>

              {/* Financial Calculation Breakdown */}
              <div className="mt-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between text-ink/70">
                  <span>Subtotal Produk ({totalItemsCount} pcs)</span>
                  <span className="price-number font-medium text-ink">
                    {formatRupiah(order.subtotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-ink/70">
                  <span>
                    Biaya Ongkir ({order.shipping.courier.toUpperCase()} {order.shipping.service})
                  </span>
                  <span className="price-number font-medium text-ink">
                    {formatRupiah(order.shipping.cost)}
                  </span>
                </div>
                {order.discount > 0 && (
                  <div className="flex items-center justify-between font-medium text-emerald-700">
                    <span>Diskon Voucher</span>
                    <span className="price-number">- {formatRupiah(order.discount)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between border-t border-line/80 pt-2.5 text-sm">
                  <span className="font-bold text-ink">Total Pembayaran</span>
                  <span className="price-number text-lg font-bold text-pitch">
                    {formatRupiah(order.total)}
                  </span>
                </div>
              </div>
            </section>

            {/* Section 4: Item Pesanan */}
            <section className="border border-line bg-surface p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="display flex items-center gap-2 text-lg">
                  <Package size={16} className="text-pitch" /> Item Pesanan
                </h3>
                <span className="text-[11px] text-ink/50">
                  {order.items.length} variasi · {totalItemsCount} pcs ({displayWeight})
                </span>
              </div>

              <div className="divide-y divide-line/60">
                {order.items.map((item, index) => (
                  <div key={`${item.id || item.productName}-${index}`} className="flex items-start justify-between gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold leading-snug text-ink">{item.productName}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-ink/60">
                        <span className="border border-line bg-chalk px-1.5 py-0.5">
                          Ukuran: <strong className="text-ink">{item.size}</strong>
                        </span>
                        <span className="border border-line bg-chalk px-1.5 py-0.5">
                          Warna: <strong className="text-ink">{item.color}</strong>
                        </span>
                        {item.weightGram > 0 && (
                          <span className="text-ink/45">· {item.weightGram} gr/pcs</span>
                        )}
                      </div>
                      <p className="mt-1.5 text-[11px] text-ink/65">
                        {item.qty} × {formatRupiah(item.unitPrice)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="price-number text-xs font-bold text-ink">
                        {formatRupiah(item.qty * item.unitPrice)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </section>
    </div>
  )
}

export function AdminOrders() {
  const [filter, setFilter] = useState('Semua')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const tabs = ['Semua', ...orderStatuses]

  const params = new URLSearchParams()
  if (filter !== 'Semua') {
    params.set('status', filter)
  }
  if (query.trim()) {
    params.set('search', query.trim())
  }

  const { data, mutate } = useSWR<{ orders: AdminOrderSummary[]; total: number }>(
    `/api/admin/orders?${params.toString()}`,
    fetcher
  )

  const rows = data?.orders ?? []
  const totalCount = data?.total ?? rows.length

  return (
    <>
      <Heading
        eyebrow="Penjualan"
        title="Pesanan"
        detail="Kelola pembayaran, siapkan paket, dan perbarui status pengiriman."
        action={
          <span className="inline-flex min-h-9 w-full sm:w-auto items-center justify-center gap-2 border border-line bg-surface px-3 text-[10px] font-bold uppercase tracking-[.1em]">
            {totalCount} pesanan
          </span>
        }
      />
      <section className={panel}>
        <div
          role="tablist"
          aria-label="Filter status pesanan"
          className="flex gap-1 overflow-x-auto border-b border-line px-3 pt-3 scroll-smooth"
        >
          {tabs.map((tab) => (
            <button
              key={tab}
              role="tab"
              aria-selected={filter === tab}
              onClick={() => setFilter(tab)}
              className={`relative min-h-9 shrink-0 px-2.5 text-[10px] font-bold uppercase tracking-[.08em] ${filter === tab ? 'text-pitch' : 'text-ink/45 hover:text-ink'
                }`}
            >
              {tab}
              {filter === tab && (
                <span className="absolute inset-x-2 bottom-0 h-0.5 bg-pitch" />
              )}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-3 border-b border-line p-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
          <div>
            <p className="display text-xl sm:text-2xl leading-none">Daftar pesanan</p>
            <p className="mt-1 text-[10px] text-ink/45">
              Pilih baris untuk membuka detail dan mengubah status.
            </p>
          </div>
          <label className="flex min-h-9 items-center gap-2 border border-line bg-chalk px-2.5 w-full sm:w-56">
            <Search size={14} className="text-ink/45 shrink-0" />
            <span className="sr-only">Cari pesanan</span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="No. order, nama..."
              className="w-full bg-transparent text-xs outline-none"
            />
          </label>
        </div>
        {rows.length ? (
          <>
            {/* Mobile Card List (hidden on md:) */}
            <div className="divide-y divide-line md:hidden">
              {rows.map((orderItem) => (
                <div
                  key={orderItem.id}
                  onClick={() => setSelected(orderItem.id)}
                  className="cursor-pointer p-3.5 hover:bg-chalk/65 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="price-number font-bold text-xs text-ink">{orderItem.orderNumber}</span>
                    <OrderTag status={orderItem.statusLabel as AdminOrder['status']} />
                  </div>
                  <div className="flex items-center justify-between text-xs text-ink/65 mb-2">
                    <div>
                      <p className="font-semibold text-ink">{orderItem.buyerName}</p>
                      <p className="text-[10px] text-ink/45">{orderItem.buyerPhone}</p>
                    </div>
                    <span className="text-[10px] text-ink/45">
                      {new Date(orderItem.createdAt).toLocaleDateString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                      })}
                    </span>
                  </div>
                  {/* Delivery & Shipping Info Preview */}
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-ink/65 mb-2">
                    {orderItem.courier && (
                      <span className="border border-line bg-chalk px-1.5 py-0.5 font-bold uppercase text-ink">
                        {orderItem.courier} {orderItem.courierService || ''}
                      </span>
                    )}
                    {orderItem.shippingCost !== undefined && orderItem.shippingCost !== null && (
                      <span className="font-medium text-pitch">
                        Ongkir: {formatRupiah(orderItem.shippingCost)}
                      </span>
                    )}
                    {orderItem.cityName && (
                      <span className="text-ink/50">· {orderItem.cityName}</span>
                    )}
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-line/60">
                    <div className="flex items-center gap-2">
                      <Tag tone={orderItem.paymentStatus === 'Lunas' ? 'good' : 'warn'}>
                        {orderItem.paymentStatus}
                      </Tag>
                      <span className="price-number font-bold text-xs text-ink">
                        {formatRupiah(orderItem.total)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation()
                        setSelected(orderItem.id)
                      }}
                      className="inline-flex items-center gap-1 border border-line bg-chalk px-2.5 py-1 text-[10px] font-bold uppercase tracking-[.08em] text-ink/75 hover:border-ink hover:text-ink"
                    >
                      Detail <ChevronRight size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table (hidden on mobile) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full min-w-[840px] text-left text-xs">
                <thead>
                  <tr className="border-b border-line bg-chalk/60 text-[9px] font-bold uppercase tracking-[.1em] text-ink/45">
                    <th className="px-4 py-3">Order</th>
                    <th className="px-3 py-3">Pelanggan</th>
                    <th className="px-3 py-3">Pengiriman & Ongkir</th>
                    <th className="px-3 py-3">Tanggal</th>
                    <th className="px-3 py-3">Pembayaran</th>
                    <th className="px-3 py-3">Total</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((orderItem) => (
                    <tr
                      key={orderItem.id}
                      onClick={() => setSelected(orderItem.id)}
                      className="cursor-pointer border-b border-line/70 last:border-0 hover:bg-chalk/65"
                    >
                      <td className="price-number px-4 py-3 font-bold">
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation()
                            setSelected(orderItem.id)
                          }}
                          className="underline decoration-transparent underline-offset-2 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch"
                          aria-label={`Buka detail pesanan ${orderItem.orderNumber}`}
                        >
                          {orderItem.orderNumber}
                        </button>
                        <span className="block text-[10px] font-normal text-ink/40">
                          {orderItem.itemCount} barang
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-semibold">{orderItem.buyerName}</p>
                        <p className="mt-0.5 text-[10px] text-ink/45">
                          {orderItem.buyerPhone}
                          {orderItem.cityName ? ` · ${orderItem.cityName}` : ''}
                        </p>
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-bold uppercase tracking-tight text-ink">
                          {orderItem.courier || '-'} {orderItem.courierService || ''}
                        </p>
                        <p className="mt-0.5 price-number text-[11px] font-semibold text-pitch">
                          {orderItem.shippingCost !== undefined && orderItem.shippingCost !== null
                            ? formatRupiah(orderItem.shippingCost)
                            : '-'}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-ink/55">
                        {new Date(orderItem.createdAt).toLocaleDateString('id-ID', {
                          day: '2-digit',
                          month: 'short',
                        })}
                      </td>
                      <td className="px-3 py-3">
                        <Tag tone={orderItem.paymentStatus === 'Lunas' ? 'good' : 'warn'}>
                          {orderItem.paymentStatus}
                        </Tag>
                      </td>
                      <td className="price-number px-3 py-3 font-semibold">
                        {formatRupiah(orderItem.total)}
                      </td>
                      <td className="px-3 py-3">
                        <OrderTag status={orderItem.statusLabel as AdminOrder['status']} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <ChevronRight size={15} className="inline text-ink/35" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <Empty
            title="Pesanan tidak ditemukan"
            detail="Tidak ada pesanan yang cocok dengan filter ini. Coba ubah pencarian atau status."
          />
        )}
        <div className="flex items-center justify-between border-t border-line px-4 py-3 text-[10px] text-ink/45">
          <span>Menampilkan {rows.length} dari {totalCount} pesanan</span>
          <span className="flex items-center gap-1">
            <CalendarDays size={12} /> Data terkini
          </span>
        </div>
      </section>
      {selected && (
        <OrderDrawer
          key={selected}
          orderId={selected}
          onClose={() => setSelected(null)}
          onMutate={mutate}
        />
      )}
    </>
  )
}

type VoucherDraft = Omit<AdminVoucher, 'id' | 'used'>
const blankVoucher = (): VoucherDraft => ({
  code: '',
  type: 'Persen',
  value: 10,
  minimum: 0,
  starts: '2025-05-19',
  ends: '2025-06-30',
  quota: 100,
  active: true,
})
function VoucherForm({
  initial,
  onClose,
  onSave,
}: {
  initial?: AdminVoucher
  onClose: () => void
  onSave: (draft: VoucherDraft) => void
}) {
  const [draft, setDraft] = useState<VoucherDraft>(
    initial
      ? {
        code: initial.code,
        type: initial.type,
        value: initial.value,
        minimum: initial.minimum,
        starts: initial.starts,
        ends: initial.ends,
        quota: initial.quota,
        active: initial.active,
      }
      : blankVoucher()
  )
  const update = <K extends keyof VoucherDraft>(key: K, value: VoucherDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }))
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 sm:items-center p-0 sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="voucher-form-title"
        className="max-h-[94vh] overflow-y-auto w-full max-w-2xl border border-line bg-chalk shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-line bg-surface px-5 py-4">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[.15em] text-pitch">Promosi toko</p>
            <h2 id="voucher-form-title" className="display text-2xl sm:text-3xl">
              {initial ? 'Edit voucher' : 'Buat voucher'}
            </h2>
          </div>
          <button onClick={onClose} aria-label="Tutup form" className="inline-flex size-9 items-center justify-center border border-line">
            <X size={17} />
          </button>
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            onSave(draft)
          }}
          className="p-4 sm:p-5"
        >
          <div className="grid gap-3.5 sm:gap-4 sm:grid-cols-2">
            <label>
              <span className={smallLabel}>Kode voucher</span>
              <input
                required
                value={draft.code}
                onChange={(event) => update('code', event.target.value.toUpperCase().replace(/\s/g, ''))}
                className={`${inputClass} font-mono font-bold uppercase`}
                placeholder="CONTOH15"
              />
            </label>
            <label>
              <span className={smallLabel}>Tipe diskon</span>
              <select
                value={draft.type}
                onChange={(event) => update('type', event.target.value as VoucherDraft['type'])}
                className={inputClass}
              >
                <option>Persen</option>
                <option>Nominal</option>
              </select>
            </label>
            <label>
              <span className={smallLabel}>Nilai {draft.type === 'Persen' ? '(%)' : '(Rp)'}</span>
              <input
                required
                type="number"
                min="1"
                max={draft.type === 'Persen' ? 100 : undefined}
                value={draft.value}
                onChange={(event) => update('value', Number(event.target.value))}
                className={inputClass}
              />
            </label>
            <label>
              <span className={smallLabel}>Minimum belanja (Rp)</span>
              <input
                required
                type="number"
                min="0"
                value={draft.minimum}
                onChange={(event) => update('minimum', Number(event.target.value))}
                className={inputClass}
              />
            </label>
            <label>
              <span className={smallLabel}>Mulai berlaku</span>
              <input
                required
                type="date"
                value={draft.starts}
                onChange={(event) => update('starts', event.target.value)}
                className={inputClass}
              />
            </label>
            <label>
              <span className={smallLabel}>Berakhir</span>
              <input
                required
                type="date"
                min={draft.starts}
                value={draft.ends}
                onChange={(event) => update('ends', event.target.value)}
                className={inputClass}
              />
            </label>
            <label>
              <span className={smallLabel}>Kuota penggunaan</span>
              <input
                required
                type="number"
                min="1"
                value={draft.quota}
                onChange={(event) => update('quota', Number(event.target.value))}
                className={inputClass}
              />
            </label>
            <label className="flex items-center gap-3 self-end pb-2">
              <input
                type="checkbox"
                checked={draft.active}
                onChange={(event) => update('active', event.target.checked)}
                className="size-4 accent-[var(--pitch)]"
              />
              <span className="text-xs font-semibold">Voucher aktif</span>
            </label>
          </div>
          <div className="mt-5 flex flex-col-reverse sm:flex-row justify-end gap-2 border-t border-line pt-4">
            <Button tone="light" onClick={onClose}>
              Batal
            </Button>
            <Button type="submit">
              Simpan voucher <Check size={13} />
            </Button>
          </div>
        </form>
      </section>
    </div>
  )
}
function voucherValue(voucher: AdminVoucher) {
  return voucher.type === 'Persen' ? `${voucher.value}%` : formatRupiah(voucher.value)
}

export function AdminVouchers() {
  const { vouchers, setVouchers } = useAdminStore()
  const [form, setForm] = useState<{ item?: AdminVoucher } | null>(null)
  const save = async (draft: VoucherDraft) => {
    try {
      const payload = {
        code: draft.code,
        type: draft.type === 'Persen' ? 'percent' : 'fixed',
        value: draft.value,
        minPurchase: draft.minimum,
        startsAt: draft.starts,
        endsAt: draft.ends,
        quota: draft.quota,
        isActive: draft.active,
      }

      if (form?.item) {
        const res = await fetch(`/api/admin/vouchers/${form.item.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
        if (!res.ok) {
          const err = await res.json().catch(() => null)
          alert(err?.error?.userMessage || 'Gagal memperbarui voucher.')
          return
        }
        setVouchers((current) =>
          current.map((item) => (item.id === form.item?.id ? { ...item, ...draft } : item))
        )
      } else {
        const res = await fetch('/api/admin/vouchers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
        if (!res.ok) {
          const err = await res.json().catch(() => null)
          alert(err?.error?.userMessage || 'Gagal membuat voucher.')
          return
        }
        const data = await res.json()
        setVouchers((current) => [{ ...draft, id: data.id || `v${Date.now()}`, used: 0 }, ...current])
      }
    } catch {
      alert('Terjadi kesalahan koneksi saat menyimpan voucher.')
    }
    setForm(null)
  }

  return (
    <>
      <Heading
        eyebrow="Promosi"
        title="Voucher"
        detail="Atur kode diskon, masa berlaku, dan kuota promosi toko."
        action={
          <Button onClick={() => setForm({})} type="button">
            <span className="text-base leading-none">+</span> Buat voucher
          </Button>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-2 sm:gap-2.5 sm:grid-cols-3">
        <div className={`${panel} p-3 sm:p-3.5`}>
          <p className="text-[9px] font-bold uppercase tracking-[.12em] text-ink/50">Semua voucher</p>
          <p className="price-number mt-1 text-xl sm:text-2xl font-bold">{vouchers.length}</p>
        </div>
        <div className={`${panel} p-3 sm:p-3.5`}>
          <p className="text-[9px] font-bold uppercase tracking-[.12em] text-ink/50">Sedang aktif</p>
          <p className="price-number mt-1 text-xl sm:text-2xl font-bold text-pitch">
            {vouchers.filter((item) => item.active).length}
          </p>
        </div>
        <div className={`${panel} col-span-2 p-3 sm:p-3.5 sm:col-span-1`}>
          <p className="text-[9px] font-bold uppercase tracking-[.12em] text-ink/50">Total digunakan</p>
          <p className="price-number mt-1 text-xl sm:text-2xl font-bold">
            {vouchers.reduce((sum, item) => sum + item.used, 0)}
          </p>
        </div>
      </div>

      <section className={panel}>
        <div className="flex items-center justify-between border-b border-line px-3.5 py-3 sm:px-4">
          <div>
            <h2 className="display text-xl sm:text-2xl leading-none">Daftar voucher</h2>
            <p className="mt-1 text-[10px] text-ink/45">Status dan kuota promosi saat ini.</p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[.1em] text-ink/45">
            <TicketPercent size={13} /> Kode promosi
          </span>
        </div>

        {vouchers.length ? (
          <>
            {/* Mobile Card List (hidden on md:) */}
            <div className="divide-y divide-line md:hidden">
              {vouchers.map((voucher) => (
                <div key={voucher.id} className="p-3.5 hover:bg-chalk/55 transition-colors">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="inline-flex border border-dashed border-pitch/50 bg-pitch/[.035] px-2 py-0.5 font-mono text-xs font-bold tracking-[.08em] text-pitch">
                      {voucher.code}
                    </span>
                    {voucher.active ? <Tag tone="good">Aktif</Tag> : <Tag>Nonaktif</Tag>}
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs mb-2">
                    <div>
                      <span className="text-[10px] text-ink/45 block">Diskon</span>
                      <span className="price-number font-bold text-xs text-ink">{voucherValue(voucher)}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-ink/45 block">Min. belanja</span>
                      <span className="price-number text-xs text-ink/75">{formatRupiah(voucher.minimum)}</span>
                    </div>
                  </div>

                  <p className="text-[10px] text-ink/50 mb-2.5">
                    Masa berlaku:{' '}
                    {new Date(`${voucher.starts}T00:00:00`).toLocaleDateString('id-ID', {
                      day: '2-digit',
                      month: 'short',
                    })}{' '}
                    –{' '}
                    {new Date(`${voucher.ends}T00:00:00`).toLocaleDateString('id-ID', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </p>

                  <div className="flex items-center justify-between pt-2 border-t border-line/60">
                    <div>
                      <span className="text-[10px] text-ink/50">
                        Kuota: <strong className="text-ink">{voucher.used}</strong> / {voucher.quota}
                      </span>
                      <div className="mt-1 h-1.5 w-24 bg-line rounded-full overflow-hidden">
                        <span
                          className="block h-full bg-pitch"
                          style={{
                            width: `${Math.min(100, voucher.quota ? (voucher.used / voucher.quota) * 100 : 0)}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        aria-label={`Edit ${voucher.code}`}
                        onClick={() => setForm({ item: voucher })}
                        className="inline-flex min-h-8 items-center border border-line bg-surface px-2.5 text-[9px] font-bold uppercase tracking-[.08em] hover:border-ink"
                      >
                        Edit
                      </button>
                      <button
                        aria-label={`Hapus ${voucher.code}`}
                        onClick={async () => {
                          if (window.confirm(`Hapus voucher ${voucher.code}?`)) {
                            try {
                              const res = await fetch(`/api/admin/vouchers/${voucher.id}`, { method: 'DELETE' })
                              if (!res.ok) {
                                const err = await res.json().catch(() => null)
                                alert(err?.error?.userMessage || 'Gagal menghapus voucher.')
                                return
                              }
                              const data = await res.json()
                              if (data?.action === 'deactivated') {
                                setVouchers((current) =>
                                  current.map((item) => (item.id === voucher.id ? { ...item, active: false } : item))
                                )
                                alert(`Voucher ${voucher.code} telah dinonaktifkan karena memiliki riwayat penggunaan.`)
                              } else {
                                setVouchers((current) => current.filter((item) => item.id !== voucher.id))
                              }
                            } catch {
                              alert('Gagal menghapus voucher.')
                            }
                          }
                        }}
                        className="inline-flex size-8 items-center justify-center border border-line text-ink/35 hover:text-flare"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table (hidden on mobile) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead>
                  <tr className="border-b border-line bg-chalk/60 text-[9px] font-bold uppercase tracking-[.1em] text-ink/45">
                    <th className="px-4 py-3">Kode</th>
                    <th className="px-3 py-3">Diskon</th>
                    <th className="px-3 py-3">Min. belanja</th>
                    <th className="px-3 py-3">Masa berlaku</th>
                    <th className="px-3 py-3">Kuota</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {vouchers.map((voucher) => (
                    <tr key={voucher.id} className="border-b border-line/70 last:border-0 hover:bg-chalk/55">
                      <td className="px-4 py-3">
                        <span className="inline-flex border border-dashed border-pitch/50 bg-pitch/[.035] px-2 py-1 font-mono text-[11px] font-bold tracking-[.08em] text-pitch">
                          {voucher.code}
                        </span>
                      </td>
                      <td className="price-number px-3 py-3 font-bold">{voucherValue(voucher)}</td>
                      <td className="price-number px-3 py-3">{formatRupiah(voucher.minimum)}</td>
                      <td className="px-3 py-3 text-[10px] text-ink/55">
                        {new Date(`${voucher.starts}T00:00:00`).toLocaleDateString('id-ID', {
                          day: '2-digit',
                          month: 'short',
                        })}{' '}
                        –{' '}
                        {new Date(`${voucher.ends}T00:00:00`).toLocaleDateString('id-ID', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="px-3 py-3">
                        <span className="price-number font-semibold">{voucher.used}</span>
                        <span className="text-ink/40"> / {voucher.quota}</span>
                        <div className="mt-1 h-1 w-20 bg-line">
                          <span
                            className="block h-full bg-pitch"
                            style={{
                              width: `${Math.min(100, voucher.quota ? (voucher.used / voucher.quota) * 100 : 0)}%`,
                            }}
                          />
                        </div>
                      </td>
                      <td className="px-3 py-3">{voucher.active ? <Tag tone="good">Aktif</Tag> : <Tag>Nonaktif</Tag>}</td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          <button
                            aria-label={`Edit ${voucher.code}`}
                            onClick={() => setForm({ item: voucher })}
                            className="inline-flex min-h-8 border border-line bg-surface px-2.5 text-[9px] font-bold uppercase tracking-[.08em] hover:border-ink"
                          >
                            Edit
                          </button>
                          <button
                            aria-label={`Hapus ${voucher.code}`}
                            onClick={async () => {
                              if (window.confirm(`Hapus voucher ${voucher.code}?`)) {
                                try {
                                  const res = await fetch(`/api/admin/vouchers/${voucher.id}`, { method: 'DELETE' })
                                  if (!res.ok) {
                                    const err = await res.json().catch(() => null)
                                    alert(err?.error?.userMessage || 'Gagal menghapus voucher.')
                                    return
                                  }
                                  const data = await res.json()
                                  if (data?.action === 'deactivated') {
                                    setVouchers((current) =>
                                      current.map((item) => (item.id === voucher.id ? { ...item, active: false } : item))
                                    )
                                    alert(`Voucher ${voucher.code} telah dinonaktifkan karena memiliki riwayat penggunaan.`)
                                  } else {
                                    setVouchers((current) => current.filter((item) => item.id !== voucher.id))
                                  }
                                } catch {
                                  alert('Gagal menghapus voucher.')
                                }
                              }
                            }}
                            className="inline-flex size-8 items-center justify-center text-ink/35 hover:text-flare"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <Empty title="Belum ada voucher" detail="Buat kode promo pertama untuk toko Coolwear." />
        )}
        <div className="border-t border-line px-4 py-3 text-[10px] text-ink/45">
          {vouchers.length} kode promosi · data terhubung ke sistem
        </div>
      </section>
      {form && <VoucherForm initial={form.item} onClose={() => setForm(null)} onSave={save} />}
    </>
  )
}
