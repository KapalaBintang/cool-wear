'use client'

import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, ShoppingBag, Trash2, X } from 'lucide-react'
import { useCart } from '@/components/cart-context'
import { Footer, Header, QuantityStepper } from '@/components/storefront'
import { formatRupiah } from '@/shared/lib/money'

type Voucher = { code: string; discount: number }

async function previewVoucherApi(
  code: string,
  items: Array<{ variantId: string; quantity: number }>,
) {
  const res = await fetch('/api/vouchers/preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, items }),
  })
  const json = await res.json()
  if (!res.ok) {
    throw new Error(json?.error?.message || 'Kode voucher tidak valid atau sudah tidak berlaku.')
  }
  return json.data as {
    code: string
    discount: number
    subtotal: number
    total: number
    minPurchase: number
  }
}

const calculateTotals = (items: ReturnType<typeof useCart>['items'], voucher: Voucher | null) => {
  const subtotal = items.reduce((total, item) => total + item.product.price * item.quantity, 0)
  const discount = voucher ? Math.min(voucher.discount, subtotal) : 0
  return { subtotal, discount, total: Math.max(0, subtotal - discount) }
}

function CartItems({ compact = false }: { compact?: boolean }) {
  const { items, updateQuantity, removeItem } = useCart()
  return (
    <div className="flex flex-col divide-y divide-line">
      {items.map((item) => {
        const variant = item.product.variants.find(
          (entry) => entry.size === item.size && entry.color === item.color,
        )
        return (
          <article
            key={item.key}
            className={`flex gap-3 py-4 ${compact ? '' : 'sm:gap-5 sm:py-5'}`}
          >
            <a
              href={`/produk/${item.product.slug}`}
              className={`shrink-0 overflow-hidden border border-line bg-surface ${
                compact ? 'size-[76px]' : 'size-24 sm:size-28'
              }`}
            >
              <img
                src={item.product.images[0]}
                alt={item.product.name}
                className="size-full object-cover"
              />
            </a>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <a
                    href={`/produk/${item.product.slug}`}
                    className="font-semibold leading-5 hover:text-pitch"
                  >
                    {item.product.name}
                  </a>
                  <p className="mt-1 text-xs text-ink/60">
                    Ukuran {item.size} <span aria-hidden="true">·</span> {item.color}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeItem(item.key)}
                  aria-label={`Hapus ${item.product.name}`}
                  className="inline-flex size-8 shrink-0 items-center justify-center text-ink/55 hover:text-flare"
                >
                  <Trash2 size={16} />
                </button>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <QuantityStepper
                  value={item.quantity}
                  onChange={(value) => updateQuantity(item.key, value)}
                />
                <p className="price-number text-sm font-bold">
                  {formatRupiah(item.product.price * item.quantity)}
                </p>
              </div>
              {variant && (
                <p className="mt-1 text-[10px] text-ink/50">Maks. {variant.stock} item</p>
              )}
            </div>
          </article>
        )
      })}
    </div>
  )
}

function Summary({
  voucher,
  onVoucherChange,
  onVoucherApply,
  message,
  isApplying = false,
  compact = false,
}: {
  voucher: Voucher | null
  onVoucherChange: (value: string) => void
  onVoucherApply: () => void
  message: { text: string; success: boolean } | null
  isApplying?: boolean
  compact?: boolean
}) {
  const { items } = useCart()
  const totals = calculateTotals(items, voucher)
  const [code, setCode] = useState('')

  const checkoutHref = voucher
    ? `/checkout?voucher=${encodeURIComponent(voucher.code)}`
    : '/checkout'

  return (
    <section
      className={`border border-line bg-surface ${compact ? 'p-4' : 'p-5 sm:p-6'}`}
      aria-label="Ringkasan belanja"
    >
      <h2 className="display text-3xl">Ringkasan</h2>
      <div className="mt-4 flex gap-2">
        <label className="sr-only" htmlFor={compact ? 'voucher-drawer' : 'voucher-page'}>
          Kode voucher
        </label>
        <input
          id={compact ? 'voucher-drawer' : 'voucher-page'}
          value={code}
          onChange={(event) => {
            setCode(event.target.value)
            onVoucherChange(event.target.value)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing && event.keyCode !== 229) {
              onVoucherApply()
            }
          }}
          placeholder="Kode voucher"
          className="h-11 min-w-0 flex-1 border border-line bg-chalk px-3 text-sm uppercase outline-none focus:border-ink"
        />
        <button
          type="button"
          onClick={onVoucherApply}
          disabled={isApplying}
          className="min-h-11 border border-ink px-3 text-[10px] font-semibold uppercase tracking-[.1em] hover:bg-ink hover:text-chalk disabled:opacity-50"
        >
          {isApplying ? '...' : 'Pakai'}
        </button>
      </div>
      {message && (
        <p
          role="status"
          className={`mt-2 text-xs ${message.success ? 'text-pitch' : 'text-flare'}`}
        >
          {message.text}
        </p>
      )}
      <div className="mt-5 flex flex-col gap-3 border-t border-line pt-4 text-sm">
        <div className="flex justify-between">
          <span className="text-ink/65">Subtotal</span>
          <span className="price-number font-semibold">{formatRupiah(totals.subtotal)}</span>
        </div>
        {voucher && (
          <div className="flex justify-between text-pitch">
            <span>Diskon ({voucher.code})</span>
            <span className="price-number font-semibold">−{formatRupiah(totals.discount)}</span>
          </div>
        )}
        <div className="flex justify-between border-t border-line pt-3 text-base font-semibold">
          <span>Estimasi total</span>
          <span className="price-number text-xl">{formatRupiah(totals.total)}</span>
        </div>
      </div>
      <p className="mt-3 text-xs leading-5 text-ink/55">Ongkos kirim dihitung saat checkout.</p>
      <a
        href={checkoutHref}
        className="mt-5 flex min-h-12 items-center justify-center gap-2 bg-ink px-4 text-xs font-semibold uppercase tracking-[.12em] text-chalk transition-colors hover:bg-pitch"
      >
        Lanjut ke Checkout <ArrowRight size={15} />
      </a>
    </section>
  )
}

export function CartDrawer() {
  const { items, drawerOpen, setDrawerOpen, count } = useCart()
  const [voucherInput, setVoucherInput] = useState('')
  const [voucher, setVoucher] = useState<Voucher | null>(null)
  const [message, setMessage] = useState<{ text: string; success: boolean } | null>(null)
  const [isApplying, setIsApplying] = useState(false)

  const applyVoucher = async () => {
    const normalized = voucherInput.trim().toUpperCase()
    if (!normalized) {
      setMessage({ text: 'Masukkan kode voucher terlebih dahulu.', success: false })
      return
    }

    if (items.length === 0) {
      setMessage({ text: 'Keranjang belanja masih kosong.', success: false })
      return
    }

    setIsApplying(true)
    try {
      const payload = items.map((it) => ({ variantId: it.variantId, quantity: it.quantity }))
      const result = await previewVoucherApi(normalized, payload)
      setVoucher({ code: result.code, discount: result.discount })
      setMessage({ text: `Voucher ${result.code} berhasil digunakan.`, success: true })
      try {
        window.sessionStorage.setItem('jpsco-applied-voucher', result.code)
      } catch {
        // Ignore session storage errors
      }
    } catch (err) {
      setVoucher(null)
      setMessage({
        text: err instanceof Error ? err.message : 'Kode voucher tidak valid atau sudah tidak berlaku.',
        success: false,
      })
      try {
        window.sessionStorage.removeItem('jpsco-applied-voucher')
      } catch {
        // Ignore
      }
    } finally {
      setIsApplying(false)
    }
  }

  // Requirement 8: Invalidate & re-preview whenever cart contents change
  const activeVoucherCode = voucher?.code
  useEffect(() => {
    if (!activeVoucherCode) return

    if (items.length === 0) {
      setVoucher(null)
      setMessage(null)
      try {
        window.sessionStorage.removeItem('jpsco-applied-voucher')
      } catch {
        // Ignore
      }
      return
    }

    const payload = items.map((it) => ({ variantId: it.variantId, quantity: it.quantity }))
    previewVoucherApi(activeVoucherCode, payload)
      .then((result) => {
        setVoucher({ code: result.code, discount: result.discount })
      })
      .catch((err) => {
        setVoucher(null)
        setMessage({
          text: err instanceof Error ? err.message : 'Voucher dibatalkan karena isi keranjang berubah.',
          success: false,
        })
        try {
          window.sessionStorage.removeItem('jpsco-applied-voucher')
        } catch {
          // Ignore
        }
      })
  }, [items, activeVoucherCode])

  const setInput = (value: string) => {
    setVoucherInput(value)
    setMessage(null)
  }

  return (
    <>
      {drawerOpen && (
        <div className="fixed inset-0 z-50" role="presentation">
          <button
            type="button"
            className="absolute inset-0 size-full bg-ink/55"
            aria-label="Tutup keranjang"
            onClick={() => setDrawerOpen(false)}
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="cart-drawer-title"
            className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-ink bg-chalk shadow-2xl"
          >
            <header className="flex items-center justify-between border-b border-line px-5 py-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[.15em] text-pitch">
                  Belanja JPSCO
                </p>
                <h2 id="cart-drawer-title" className="display text-3xl">
                  Keranjang <span className="text-ink/45">({count})</span>
                </h2>
              </div>
              <button
                type="button"
                aria-label="Tutup keranjang"
                onClick={() => setDrawerOpen(false)}
                className="inline-flex size-10 items-center justify-center border border-line"
              >
                <X size={18} />
              </button>
            </header>
            {items.length ? (
              <>
                <div className="min-h-0 flex-1 overflow-y-auto px-5">
                  <CartItems compact />
                </div>
                <div className="border-t border-line p-5">
                  <Summary
                    compact
                    voucher={voucher}
                    onVoucherChange={setInput}
                    onVoucherApply={applyVoucher}
                    message={message}
                    isApplying={isApplying}
                  />
                  <a
                    href="/keranjang"
                    onClick={() => setDrawerOpen(false)}
                    className="mt-3 block text-center text-[10px] font-semibold uppercase tracking-[.12em] underline underline-offset-4"
                  >
                    Lihat keranjang lengkap
                  </a>
                </div>
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
                <ShoppingBag size={32} strokeWidth={1.2} />
                <h3 className="display mt-4 text-3xl">Keranjang masih kosong.</h3>
                <p className="mt-2 text-sm text-ink/60">Pilih perlengkapan untuk skuadmu.</p>
                <a
                  href="/produk"
                  onClick={() => setDrawerOpen(false)}
                  className="mt-5 inline-flex min-h-11 items-center gap-2 bg-ink px-5 text-xs font-semibold uppercase tracking-[.12em] text-chalk"
                >
                  Lihat katalog <ArrowRight size={14} />
                </a>
              </div>
            )}
          </aside>
        </div>
      )}
    </>
  )
}

export function CartPage() {
  const { items, count } = useCart()
  const [voucherInput, setVoucherInput] = useState('')
  const [voucher, setVoucher] = useState<Voucher | null>(null)
  const [message, setMessage] = useState<{ text: string; success: boolean } | null>(null)
  const [isApplying, setIsApplying] = useState(false)

  const applyVoucher = async () => {
    const normalized = voucherInput.trim().toUpperCase()
    if (!normalized) {
      setMessage({ text: 'Masukkan kode voucher terlebih dahulu.', success: false })
      return
    }

    if (items.length === 0) {
      setMessage({ text: 'Keranjang belanja masih kosong.', success: false })
      return
    }

    setIsApplying(true)
    try {
      const payload = items.map((it) => ({ variantId: it.variantId, quantity: it.quantity }))
      const result = await previewVoucherApi(normalized, payload)
      setVoucher({ code: result.code, discount: result.discount })
      setMessage({ text: `Voucher ${result.code} berhasil digunakan.`, success: true })
      try {
        window.sessionStorage.setItem('jpsco-applied-voucher', result.code)
      } catch {
        // Ignore
      }
    } catch (err) {
      setVoucher(null)
      setMessage({
        text: err instanceof Error ? err.message : 'Kode voucher tidak valid atau sudah tidak berlaku.',
        success: false,
      })
      try {
        window.sessionStorage.removeItem('jpsco-applied-voucher')
      } catch {
        // Ignore
      }
    } finally {
      setIsApplying(false)
    }
  }

  // Requirement 8: Invalidate & re-preview whenever cart contents change
  const activeVoucherCode = voucher?.code
  useEffect(() => {
    if (!activeVoucherCode) return

    if (items.length === 0) {
      setVoucher(null)
      setMessage(null)
      try {
        window.sessionStorage.removeItem('jpsco-applied-voucher')
      } catch {
        // Ignore
      }
      return
    }

    const payload = items.map((it) => ({ variantId: it.variantId, quantity: it.quantity }))
    previewVoucherApi(activeVoucherCode, payload)
      .then((result) => {
        setVoucher({ code: result.code, discount: result.discount })
      })
      .catch((err) => {
        setVoucher(null)
        setMessage({
          text: err instanceof Error ? err.message : 'Voucher dibatalkan karena isi keranjang berubah.',
          success: false,
        })
        try {
          window.sessionStorage.removeItem('jpsco-applied-voucher')
        } catch {
          // Ignore
        }
      })
  }, [items, activeVoucherCode])

  return (
    <div className="min-h-screen bg-chalk">
      <Header sectionPrefix="/" />
      <main className="mx-auto max-w-[1440px] px-4 pb-16 pt-8 sm:px-8 sm:pt-12">
        <a
          href="/produk"
          className="mb-5 inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.14em] text-ink/65 hover:text-pitch"
        >
          ← Lanjut belanja
        </a>
        <div className="mb-8 flex items-end justify-between border-b border-ink pb-5">
          <div>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[.18em] text-pitch">
              JPSCO · Belanjaanmu
            </p>
            <h1 className="display text-6xl leading-[.84] sm:text-8xl">Keranjang</h1>
          </div>
          <span className="text-sm text-ink/55">{count} item</span>
        </div>
        {items.length ? (
          <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(320px,.6fr)]">
            <section aria-label="Item keranjang">
              <CartItems />
            </section>
            <div className="lg:sticky lg:top-24">
              <Summary
                voucher={voucher}
                onVoucherChange={(value) => {
                  setVoucherInput(value)
                  setMessage(null)
                }}
                onVoucherApply={applyVoucher}
                message={message}
                isApplying={isApplying}
              />
            </div>
          </div>
        ) : (
          <section className="flex min-h-[360px] flex-col items-center justify-center border border-dashed border-line bg-surface px-6 text-center">
            <ShoppingBag size={36} strokeWidth={1.2} />
            <h2 className="display mt-5 text-4xl">Keranjang masih kosong.</h2>
            <p className="mt-2 max-w-sm text-sm leading-6 text-ink/60">
              Belum ada perlengkapan di sini. Temukan jersey dan kit untuk skuadmu.
            </p>
            <a
              href="/produk"
              className="mt-6 inline-flex min-h-12 items-center gap-2 bg-ink px-5 text-xs font-semibold uppercase tracking-[.12em] text-chalk"
            >
              Kembali ke katalog <ArrowRight size={15} />
            </a>
          </section>
        )}
      </main>
      <Footer sectionPrefix="/" />
    </div>
  )
}
