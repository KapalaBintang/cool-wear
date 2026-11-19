'use client'

import { useState } from 'react'
import useSWR from 'swr'
import {
  AlertCircle,
  CalendarDays,
  Check,
  CircleDollarSign,
  CreditCard,
  Loader2,
  Receipt,
  UserRound,
  X,
} from 'lucide-react'
import { formatRupiah } from '@/lib/mock-data'
import type { ManualRefundItem } from '@/modules/admin'

const fetcher = (url: string) =>
  fetch(url).then((res) => {
    if (!res.ok) throw new Error('Network error')
    return res.json()
  })

const panel = 'border border-line bg-surface'
const inputClass =
  'min-h-10 w-full border border-line bg-chalk px-3 text-sm outline-none transition focus:border-pitch focus:ring-2 focus:ring-pitch/10'

export default function AdminRefundsPage() {
  const { data, mutate, isLoading } = useSWR<{ refunds: ManualRefundItem[] }>(
    '/api/admin/refunds',
    fetcher
  )

  const [activeItem, setActiveItem] = useState<ManualRefundItem | null>(null)
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refunds = data?.refunds ?? []

  const handleMarkRefunded = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeItem || !note.trim()) return

    setError(null)
    setSubmitting(true)

    try {
      const res = await fetch(`/api/admin/refunds/${activeItem.id}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ note: note.trim() }),
      })

      const resData = await res.json()
      if (!res.ok) {
        setError(resData?.error?.userMessage || 'Gagal memproses pengembalian dana.')
        return
      }

      await mutate()
      setActiveItem(null)
      setNote('')
    } catch {
      setError('Terjadi kendala jaringan saat menandai pengembalian dana.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <div className="mb-6 sm:mb-7 flex flex-col gap-3 sm:gap-4 border-b border-ink pb-4 sm:pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-1 text-[9px] font-bold uppercase tracking-[.19em] text-pitch">
            Keuangan & Rekonsiliasi
          </p>
          <h1 className="display text-3xl leading-[.9] sm:text-4xl lg:text-5xl">Pengembalian Dana</h1>
          <p className="mt-1.5 sm:mt-2 max-w-xl text-xs text-ink/55 sm:text-sm">
            Daftar pembayaran yang memerlukan pengembalian manual kepada pembeli (pembayaran setelah
            kedaluwarsa atau dibayar lebih dari sekali).
          </p>
        </div>
        <span className="inline-flex min-h-9 w-full sm:w-auto items-center justify-center gap-2 border border-line bg-surface px-3 text-[10px] font-bold uppercase tracking-[.1em]">
          <CircleDollarSign size={14} className="text-pitch" /> {refunds.length} Perlu Refund
        </span>
      </div>

      <section className={panel}>
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between border-b border-line p-3.5 sm:p-4">
          <div>
            <h2 className="display text-xl sm:text-2xl leading-none">Antrean Pengembalian</h2>
            <p className="mt-1 text-[10px] text-ink/45">
              Proses transfer manual ke pembeli, lalu simpan catatan bukti pengembalian.
            </p>
          </div>
        </div>

        {isLoading ? (
          <div className="flex min-h-44 items-center justify-center p-8">
            <Loader2 size={24} className="animate-spin text-ink/45" />
          </div>
        ) : refunds.length > 0 ? (
          <>
            {/* Desktop table view */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead>
                  <tr className="border-b border-line bg-chalk/60 text-[9px] font-bold uppercase tracking-[.1em] text-ink/45">
                    <th className="px-4 py-3">Order</th>
                    <th className="px-3 py-3">Pelanggan</th>
                    <th className="px-3 py-3">Nominal Refund</th>
                    <th className="px-3 py-3">Metode & ID Gateway</th>
                    <th className="px-3 py-3">Waktu Masuk</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {refunds.map((item) => (
                    <tr
                      key={item.id}
                      className="border-b border-line/70 last:border-0 hover:bg-chalk/65"
                    >
                      <td className="price-number px-4 py-3 font-bold">
                        {item.orderNumber}
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-semibold">{item.buyerName}</p>
                        <p className="mt-0.5 text-[10px] text-ink/45">{item.buyerPhone}</p>
                      </td>
                      <td className="price-number px-3 py-3 font-bold text-flare">
                        {formatRupiah(item.amount)}
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-mono uppercase text-ink/75">{item.method}</p>
                        <p className="mt-0.5 font-mono text-[10px] text-ink/40">
                          {item.providerRef || '-'}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-ink/55">
                        {new Date(item.createdAt).toLocaleDateString('id-ID', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveItem(item)
                            setError(null)
                            setNote('')
                          }}
                          className="inline-flex min-h-8 items-center gap-1.5 border border-pitch bg-pitch px-2.5 text-[9px] font-bold uppercase tracking-[.1em] text-chalk transition hover:bg-pitch/90"
                        >
                          <Receipt size={12} /> Tandai Selesai
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile card list view */}
            <div className="divide-y divide-line md:hidden">
              {refunds.map((item) => (
                <div key={item.id} className="p-3.5 space-y-3 bg-chalk/30">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-[.1em] text-ink/40">
                        No. Pesanan
                      </p>
                      <span className="price-number font-bold text-sm text-ink">
                        {item.orderNumber}
                      </span>
                    </div>
                    <span className="text-[10px] text-ink/50 shrink-0">
                      {new Date(item.createdAt).toLocaleDateString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded border border-line/60 bg-surface/70 p-2">
                      <p className="text-[9px] font-bold uppercase tracking-[.08em] text-ink/40">
                        Pelanggan
                      </p>
                      <p className="font-semibold text-ink mt-0.5 truncate">{item.buyerName}</p>
                      <p className="font-mono text-[10px] text-ink/55 truncate">{item.buyerPhone}</p>
                    </div>

                    <div className="rounded border border-line/60 bg-surface/70 p-2">
                      <p className="text-[9px] font-bold uppercase tracking-[.08em] text-ink/40">
                        Nominal Refund
                      </p>
                      <p className="price-number font-bold text-flare mt-0.5 text-sm">
                        {formatRupiah(item.amount)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px] text-ink/65 border-t border-line/50 pt-2">
                    <div className="min-w-0 flex-1 truncate">
                      <span className="font-mono uppercase font-semibold text-ink/80">{item.method}</span>
                      {item.providerRef && (
                        <span className="font-mono text-[10px] text-ink/40 ml-1.5 truncate">
                          ({item.providerRef})
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveItem(item)
                        setError(null)
                        setNote('')
                      }}
                      className="inline-flex min-h-8 shrink-0 items-center gap-1.5 border border-pitch bg-pitch px-3 text-[10px] font-bold uppercase tracking-[.1em] text-chalk transition active:scale-95"
                    >
                      <Receipt size={12} /> Proses
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="flex min-h-44 flex-col items-center justify-center px-5 py-8 text-center">
            <span className="mb-3 flex size-10 items-center justify-center border border-line text-ink/45">
              <Check size={18} className="text-pitch" />
            </span>
            <p className="text-sm font-semibold">Tidak ada pengembalian yang tertunda</p>
            <p className="mt-1 max-w-xs text-xs leading-5 text-ink/50">
              Semua pembayaran berlebih atau terlambat telah diselesaikan.
            </p>
          </div>
        )}

        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between border-t border-line px-3.5 sm:px-4 py-3 text-[10px] text-ink/45">
          <span>Menampilkan {refunds.length} transaksi memerlukan refund</span>
          <span className="flex items-center gap-1">
            <CalendarDays size={12} /> Terakhir diperbarui otomatis
          </span>
        </div>
      </section>

      {/* Modal Tandai Sudah Dikembalikan */}
      {activeItem && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/45 p-0 sm:p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setActiveItem(null)
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="refund-modal-title"
            className="w-full max-w-md max-h-[92vh] overflow-y-auto border border-line bg-chalk shadow-2xl rounded-t-xl sm:rounded-none"
          >
            <div className="flex items-center justify-between border-b border-line bg-surface px-4 sm:px-5 py-3.5 sm:py-4">
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[.15em] text-pitch">
                  Konfirmasi Pengembalian
                </p>
                <h2 id="refund-modal-title" className="display text-xl sm:text-2xl">
                  {activeItem.orderNumber}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveItem(null)}
                aria-label="Tutup form refund"
                className="inline-flex size-9 items-center justify-center border border-line hover:bg-chalk"
              >
                <X size={17} />
              </button>
            </div>

            <form onSubmit={handleMarkRefunded} className="p-4 sm:p-5">
              {error && (
                <div
                  role="alert"
                  className="mb-4 flex items-start gap-2 border border-flare/30 bg-flare/5 p-3 text-xs text-flare"
                >
                  <AlertCircle size={15} className="mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="mb-4 space-y-2 border-b border-line pb-4 text-xs">
                <div className="flex justify-between">
                  <span className="text-ink/55">Pelanggan:</span>
                  <span className="font-semibold">{activeItem.buyerName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink/55">Nomor Telepon:</span>
                  <span className="font-mono">{activeItem.buyerPhone}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink/55">Nominal:</span>
                  <span className="price-number font-bold text-flare text-sm">
                    {formatRupiah(activeItem.amount)}
                  </span>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-[.12em] text-ink/65">
                  Catatan Pengembalian (Wajib)
                </label>
                <textarea
                  required
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Contoh: Ditransfer via BCA No. Rek 1234567890 a.n. Pembeli (Ref: 99182)"
                  className={`${inputClass} py-2`}
                />
                <p className="mt-1 text-[10px] text-ink/45">
                  Catatan ini akan tersimpan permanen di riwayat audit.
                </p>
              </div>

              <div className="mt-5 flex flex-col-reverse sm:flex-row justify-end gap-2 border-t border-line pt-4">
                <button
                  type="button"
                  onClick={() => setActiveItem(null)}
                  className="inline-flex min-h-10 sm:min-h-9 items-center justify-center border border-line bg-surface px-4 text-[10px] font-bold uppercase tracking-[.1em] text-ink hover:border-ink"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-10 sm:min-h-9 items-center justify-center gap-1.5 border border-pitch bg-pitch px-4 text-[10px] font-bold uppercase tracking-[.1em] text-chalk hover:bg-pitch/90 disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 size={13} className="animate-spin" /> Menyimpan...
                    </>
                  ) : (
                    <>
                      Konfirmasi Refund <Check size={13} />
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  )
}
