'use client'

import { useEffect, useState } from 'react'
import { Check, X, Star, MessageSquare } from 'lucide-react'

interface AdminReviewRow {
  id: string
  buyer_name: string
  buyer_phone: string | null
  rating: number
  title: string | null
  comment: string | null
  is_verified_purchase: boolean
  is_approved: boolean
  created_at: string
  products: { name: string; slug: string } | null
}

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState<AdminReviewRow[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'all' | 'approved' | 'hidden'>('all')

  const loadReviews = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/reviews')
      if (res.ok) {
        const data = await res.json()
        setReviews(data.reviews ?? [])
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadReviews()
  }, [])

  const toggleApprove = async (id: string, isApproved: boolean) => {
    const res = await fetch('/api/admin/reviews', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, isApproved }),
    })
    if (res.ok) {
      setReviews((prev) => prev.map((r) => (r.id === id ? { ...r, is_approved: isApproved } : r)))
    }
  }

  const shown = reviews.filter((r) => {
    if (filter === 'approved') return r.is_approved
    if (filter === 'hidden') return !r.is_approved
    return true
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-ink pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[.2em] text-pitch">
            Moderasi Feedback Pembeli
          </p>
          <h1 className="display text-4xl sm:text-5xl">Ulasan Produk</h1>
        </div>

        <div className="flex gap-2">
          {(['all', 'approved', 'hidden'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`border px-3 py-1.5 text-xs font-bold uppercase ${
                filter === tab ? 'border-ink bg-ink text-chalk' : 'border-line bg-surface'
              }`}
            >
              {tab === 'all' ? 'Semua' : tab === 'approved' ? 'Tayang' : 'Disembunyikan'}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-ink/60">Memuat ulasan...</div>
      ) : shown.length === 0 ? (
        <div className="flex flex-col items-center justify-center border border-dashed border-line bg-surface p-12 text-center">
          <MessageSquare size={28} className="mb-2 text-ink/40" />
          <p className="text-sm font-semibold">Tidak ada ulasan pada filter ini.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {shown.map((rev) => (
            <div
              key={rev.id}
              className="flex flex-col justify-between gap-4 border border-line bg-surface p-5 sm:flex-row sm:items-center"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-bold text-ink">{rev.buyer_name}</span>
                  <span className="text-ink/50">•</span>
                  <span className="font-semibold text-pitch">{rev.products?.name ?? 'Produk'}</span>
                  <span className="flex items-center gap-0.5 text-amber-400">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} size={12} fill={s <= rev.rating ? 'currentColor' : 'none'} />
                    ))}
                  </span>
                </div>
                {rev.title && <p className="font-display text-base font-bold">{rev.title}</p>}
                {rev.comment && <p className="text-xs text-ink/75">{rev.comment}</p>}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {rev.is_approved ? (
                  <button
                    type="button"
                    onClick={() => toggleApprove(rev.id, false)}
                    className="inline-flex items-center gap-1 border border-flare px-3 py-1.5 text-[11px] font-bold uppercase text-flare hover:bg-flare hover:text-white"
                  >
                    <X size={13} /> Sembunyikan
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => toggleApprove(rev.id, true)}
                    className="inline-flex items-center gap-1 border border-emerald-600 bg-emerald-600 px-3 py-1.5 text-[11px] font-bold uppercase text-white hover:bg-emerald-700"
                  >
                    <Check size={13} /> Setujui &amp; Tayangkan
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
