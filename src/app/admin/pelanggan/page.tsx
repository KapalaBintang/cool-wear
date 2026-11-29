'use client'

import { useEffect, useMemo, useState } from 'react'
import { Search, Users, MessageCircle } from 'lucide-react'
import { formatRupiah } from '@/shared/lib/money'
import { downloadCsv } from '@/shared/lib/csv'

interface CustomerItem {
  buyerPhone: string
  buyerName: string
  buyerEmail: string | null
  totalOrders: number
  paidOrders: number
  totalSpent: number
  lastOrderAt: string
}

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<CustomerItem[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')

  useEffect(() => {
    fetch('/api/admin/customers')
      .then((res) => (res.ok ? res.json() : { customers: [] }))
      .then((data) => setCustomers(data.customers ?? []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return customers
    return customers.filter(
      (c) =>
        c.buyerName.toLowerCase().includes(q) ||
        c.buyerPhone.toLowerCase().includes(q) ||
        (c.buyerEmail ?? '').toLowerCase().includes(q)
    )
  }, [customers, query])

  const handleExport = () => {
    downloadCsv(
      'coolwear-pelanggan',
      ['Nama', 'No HP', 'Email', 'Total Pesanan', 'Pesanan Lunas', 'Total Belanja (Rp)', 'Pesanan Terakhir'],
      filtered.map((c) => [
        c.buyerName,
        c.buyerPhone,
        c.buyerEmail ?? '-',
        c.totalOrders,
        c.paidOrders,
        c.totalSpent,
        c.lastOrderAt ? new Date(c.lastOrderAt).toLocaleDateString('id-ID') : '-',
      ])
    )
  }

  const formatWa = (phone: string) => {
    const clean = phone.replace(/\D/g, '')
    if (clean.startsWith('0')) return `62${clean.slice(1)}`
    return clean
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-ink pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[.2em] text-pitch">
            CRM &amp; Direktori Pembeli
          </p>
          <h1 className="display text-4xl sm:text-5xl">Data Pelanggan</h1>
        </div>

        <button
          type="button"
          onClick={handleExport}
          disabled={filtered.length === 0}
          className="inline-flex min-h-10 items-center justify-center border border-ink bg-ink px-4 text-xs font-bold uppercase tracking-wider text-chalk transition-colors hover:bg-pitch hover:border-pitch disabled:opacity-40"
        >
          Export CSV ({filtered.length})
        </button>
      </div>

      <label className="flex min-h-11 max-w-md items-center gap-2 border border-line bg-surface px-3">
        <Search size={16} className="text-pitch" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari nama, nomor HP, atau email..."
          className="w-full bg-transparent text-sm outline-none"
        />
      </label>

      {loading ? (
        <div className="py-12 text-center text-xs text-ink/60">Memuat data pelanggan...</div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center border border-dashed border-line bg-surface p-12 text-center">
          <Users size={28} className="mb-2 text-ink/40" />
          <p className="text-sm font-semibold">Belum ada data pelanggan.</p>
        </div>
      ) : (
        <div className="overflow-x-auto border border-line bg-surface">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-ink bg-chalk text-[10px] uppercase tracking-wider text-ink/70">
                <th className="px-4 py-3 font-bold">Nama</th>
                <th className="px-4 py-3 font-bold">Kontak</th>
                <th className="px-4 py-3 font-bold">Pesanan</th>
                <th className="px-4 py-3 font-bold">Total Belanja</th>
                <th className="px-4 py-3 font-bold text-right">Follow-up</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.buyerPhone} className="border-b border-line last:border-0 hover:bg-chalk/60">
                  <td className="px-4 py-3 font-bold text-ink">{c.buyerName}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium">{c.buyerPhone}</p>
                    {c.buyerEmail && <p className="text-[11px] text-ink/55">{c.buyerEmail}</p>}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {c.paidOrders} lunas / {c.totalOrders} total
                  </td>
                  <td className="px-4 py-3 font-bold tabular-nums text-pitch">
                    {formatRupiah(c.totalSpent)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <a
                      href={`https://wa.me/${formatWa(c.buyerPhone)}?text=${encodeURIComponent(`Halo ${c.buyerName}, terima kasih telah berbelanja di Coolwear!`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 border border-emerald-600 px-2.5 py-1 text-[10px] font-bold uppercase text-emerald-700 hover:bg-emerald-600 hover:text-white dark:text-emerald-400"
                    >
                      <MessageCircle size={12} />
                      WhatsApp
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
