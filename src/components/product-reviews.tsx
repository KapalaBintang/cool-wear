'use client'

import { useEffect, useState } from 'react'
import { Star, CheckCircle2, MessageSquarePlus, Send } from 'lucide-react'

interface ReviewItem {
  id: string
  buyerName: string
  rating: number
  title: string | null
  comment: string | null
  isVerifiedPurchase: boolean
  createdAt: string
}

interface ReviewSummary {
  totalReviews: number
  averageRating: number
  rating5Count: number
  rating4Count: number
  rating3Count: number
  rating2Count: number
  rating1Count: number
}

export function ProductReviewsSection({ productId, productName }: { productId: string; productName: string }) {
  const [reviews, setReviews] = useState<ReviewItem[]>([])
  const [summary, setSummary] = useState<ReviewSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)

  // Form state
  const [rating, setRating] = useState(5)
  const [hoverRating, setHoverRating] = useState(0)
  const [buyerName, setBuyerName] = useState('')
  const [buyerPhone, setBuyerPhone] = useState('')
  const [title, setTitle] = useState('')
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  const fetchReviews = async () => {
    try {
      setLoading(true)
      const res = await fetch(`/api/reviews?productId=${encodeURIComponent(productId)}`)
      if (!res.ok) return
      const json = await res.json()
      setReviews(json.reviews ?? [])
      setSummary(json.summary ?? null)
    } catch {
      // ignore network error silently
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchReviews()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFeedback(null)
    if (buyerName.trim().length < 2) {
      setFeedback({ type: 'error', message: 'Nama minimal 2 karakter.' })
      return
    }
    setSubmitting(true)
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId,
          buyerName: buyerName.trim(),
          buyerPhone: buyerPhone.trim() || undefined,
          rating,
          title: title.trim() || undefined,
          comment: comment.trim() || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setFeedback({ type: 'error', message: data.error || 'Gagal mengirim ulasan.' })
        return
      }
      setFeedback({ type: 'success', message: 'Terima kasih! Ulasan Anda berhasil ditambahkan.' })
      setBuyerName('')
      setBuyerPhone('')
      setTitle('')
      setComment('')
      setRating(5)
      setShowForm(false)
      await fetchReviews()
    } catch {
      setFeedback({ type: 'error', message: 'Terjadi kesalahan jaringan. Coba lagi.' })
    } finally {
      setSubmitting(false)
    }
  }

  const total = summary?.totalReviews ?? 0
  const avg = summary?.averageRating ?? 0
  const satisfiedCount = (summary?.rating5Count ?? 0) + (summary?.rating4Count ?? 0)
  const satisfactionPct = total > 0 ? Math.round((satisfiedCount / total) * 100) : 100

  const breakdown = [
    { star: 5, count: summary?.rating5Count ?? 0 },
    { star: 4, count: summary?.rating4Count ?? 0 },
    { star: 3, count: summary?.rating3Count ?? 0 },
    { star: 2, count: summary?.rating2Count ?? 0 },
    { star: 1, count: summary?.rating1Count ?? 0 },
  ]

  return (
    <section id="ulasan-produk" className="mt-16 border-t border-ink pt-10 sm:mt-20">
      <div className="mb-8 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[.2em] text-pitch">
            Rating &amp; Ulasan Pembeli
          </p>
          <h2 className="display text-4xl leading-[.85] sm:text-5xl text-ink">
            Ulasan {productName}
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setShowForm(!showForm)}
          className="inline-flex min-h-11 items-center gap-2 border border-ink bg-ink px-5 text-xs font-bold uppercase tracking-[.12em] text-chalk transition-colors hover:bg-pitch hover:border-pitch"
        >
          <MessageSquarePlus size={15} />
          <span>{showForm ? 'Tutup Form Ulasan' : 'Tulis Ulasan'}</span>
        </button>
      </div>

      {/* Rating Summary Card */}
      <div className="mb-8 grid gap-6 border border-line bg-surface p-6 sm:grid-cols-[240px_1fr] sm:p-8">
        <div className="flex flex-col items-center justify-center border-b border-line pb-6 text-center sm:border-b-0 sm:border-r sm:pb-0 sm:pr-6">
          <div className="flex items-baseline gap-1">
            <span className="display text-6xl text-ink">{total > 0 ? avg.toFixed(1) : '5.0'}</span>
            <span className="text-sm font-semibold text-ink/50">/ 5.0</span>
          </div>
          <div className="mt-2 flex items-center gap-1 text-amber-400">
            {[1, 2, 3, 4, 5].map((s) => (
              <Star key={s} size={18} fill={s <= Math.round(total > 0 ? avg : 5) ? 'currentColor' : 'none'} />
            ))}
          </div>
          <p className="mt-2 text-xs font-semibold text-ink">
            {total > 0 ? `${satisfactionPct}% pembeli merasa puas` : 'Belum ada ulasan'}
          </p>
          <p className="mt-0.5 text-[11px] text-ink/55">Berdasarkan {total} ulasan</p>
        </div>

        <div className="flex flex-col justify-center gap-2">
          {breakdown.map((row) => {
            const pct = total > 0 ? Math.round((row.count / total) * 100) : 0
            return (
              <div key={row.star} className="flex items-center gap-3 text-xs">
                <span className="flex w-10 items-center gap-1 font-semibold">
                  {row.star} <Star size={12} className="text-amber-400" fill="currentColor" />
                </span>
                <div className="h-2.5 flex-1 overflow-hidden bg-line/60">
                  <div
                    className="h-full bg-pitch transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="w-8 text-right text-[11px] tabular-nums text-ink/60">
                  {row.count}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Feedback alert */}
      {feedback && (
        <div
          className={`mb-6 border px-4 py-3 text-xs font-semibold ${
            feedback.type === 'success'
              ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-flare bg-flare/10 text-flare'
          }`}
        >
          {feedback.message}
        </div>
      )}

      {/* Review Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="mb-8 border border-ink bg-surface p-6">
          <h3 className="mb-4 font-display text-2xl uppercase">Bagikan Pengalaman Anda</h3>
          <div className="mb-4">
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-ink/70">
              Rating Produk
            </p>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setRating(s)}
                  onMouseEnter={() => setHoverRating(s)}
                  onMouseLeave={() => setHoverRating(0)}
                  className="p-1 text-amber-400 transition-transform hover:scale-110"
                  aria-label={`Beri ${s} bintang`}
                >
                  <Star size={24} fill={s <= (hoverRating || rating) ? 'currentColor' : 'none'} />
                </button>
              ))}
              <span className="ml-2 text-xs font-semibold text-ink/70">{rating} / 5 Bintang</span>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-xs font-semibold">
              <span>Nama Anda *</span>
              <input
                required
                value={buyerName}
                onChange={(e) => setBuyerName(e.target.value)}
                placeholder="Contoh: Budi Santoso"
                className="h-11 border border-line bg-chalk px-3 text-sm outline-none focus:border-pitch"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-semibold">
              <span>No. WhatsApp (Opsional untuk verifikasi)</span>
              <input
                value={buyerPhone}
                onChange={(e) => setBuyerPhone(e.target.value)}
                placeholder="0812xxxxxxxx"
                className="h-11 border border-line bg-chalk px-3 text-sm outline-none focus:border-pitch"
              />
            </label>
          </div>

          <label className="mt-4 flex flex-col gap-1.5 text-xs font-semibold">
            <span>Judul Ulasan</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Bahan adem & ukuran pas!"
              className="h-11 border border-line bg-chalk px-3 text-sm outline-none focus:border-pitch"
            />
          </label>

          <label className="mt-4 flex flex-col gap-1.5 text-xs font-semibold">
            <span>Komentar</span>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Ceritakan kualitas bahan, potongan boxy, dan kenyamanan produk saat dipakai..."
              className="border border-line bg-chalk p-3 text-sm outline-none focus:border-pitch"
            />
          </label>

          <div className="mt-5 flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-11 items-center gap-2 bg-pitch px-6 text-xs font-bold uppercase tracking-[.12em] text-chalk transition-colors hover:bg-ink disabled:opacity-50"
            >
              <Send size={14} />
              <span>{submitting ? 'Mengirim...' : 'Kirim Ulasan'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Review List */}
      {loading ? (
        <div className="py-10 text-center text-xs text-ink/60">Memuat ulasan pembeli...</div>
      ) : reviews.length === 0 ? (
        <div className="border border-dashed border-line bg-surface p-8 text-center">
          <p className="text-sm font-semibold text-ink/70">Belum ada ulasan untuk produk ini.</p>
          <p className="mt-1 text-xs text-ink/50">Jadilah yang pertama memberikan ulasan!</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {reviews.map((rev) => (
            <article key={rev.id} className="flex flex-col justify-between border border-line bg-surface p-5">
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-0.5 text-amber-400">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} size={13} fill={s <= rev.rating ? 'currentColor' : 'none'} />
                    ))}
                  </div>
                  <span className="text-[10px] text-ink/50">
                    {new Date(rev.createdAt).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>
                {rev.title && <h4 className="font-display text-lg font-bold text-ink">{rev.title}</h4>}
                {rev.comment && <p className="mt-1.5 text-xs leading-relaxed text-ink/75">{rev.comment}</p>}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-line/60 pt-3 text-[11px]">
                <span className="font-bold text-ink">{rev.buyerName}</span>
                {rev.isVerifiedPurchase && (
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 size={12} /> Verified Buyer
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
