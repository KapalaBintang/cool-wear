'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, ShoppingBag, Trash2, X } from 'lucide-react'
import { useCart } from '@/components/cart-context'
import { Footer, Header, QuantityStepper } from '@/components/storefront'
import { formatRupiah } from '@/shared/lib/money'

type Voucher = { code: string; discount: number }

type AvailableVoucher = {
  code: string
  type: 'percent' | 'fixed'
  value: number
  minPurchase: number
  maxDiscount: number | null
  estimatedDiscount: number
  isApplicable: boolean
  shortfall: number
}

class VoucherApiError extends Error {
  readonly status: number
  readonly isRateLimit: boolean
  readonly isNetworkError: boolean

  constructor(message: string, status: number, isNetworkError = false) {
    super(message)
    this.name = 'VoucherApiError'
    this.status = status
    this.isRateLimit = status === 429
    this.isNetworkError = isNetworkError
  }
}

async function previewVoucherApi(
  code: string,
  items: Array<{ variantId: string; quantity: number }>,
  signal?: AbortSignal,
) {
  let res: Response
  try {
    res = await fetch('/api/vouchers/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, items }),
      signal,
    })
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw err
    }
    throw new VoucherApiError('Gagal menghubungi server.', 0, true)
  }

  const json = await res.json().catch(() => null)
  if (!res.ok) {
    throw new VoucherApiError(
      json?.error?.message || 'Kode voucher tidak valid atau sudah tidak berlaku.',
      res.status,
    )
  }

  const payload = (json?.data ?? json) as {
    code: string
    discount: number
    subtotal: number
    total: number
    minPurchase: number
  } | null

  if (!payload || typeof payload !== 'object' || typeof payload.code !== 'string') {
    throw new VoucherApiError('Format respons voucher tidak valid.', res.status)
  }

  return payload
}

function useCartVoucher(items: ReturnType<typeof useCart>['items']) {
  const [voucherInput, setVoucherInput] = useState('')
  const [voucher, setVoucher] = useState<Voucher | null>(() => {
    if (typeof window === 'undefined') return null
    try {
      const stored = window.sessionStorage.getItem('jpsco-applied-voucher')
      if (stored) return { code: stored, discount: 0 }
    } catch {}
    return null
  })
  const [message, setMessage] = useState<{ text: string; success: boolean; isWarning?: boolean } | null>(null)
  const [isApplying, setIsApplying] = useState(false)
  const [availableVouchers, setAvailableVouchers] = useState<AvailableVoucher[]>([])
  const [loadingVouchers, setLoadingVouchers] = useState(false)

  const sequenceTokenRef = useRef(0)
  const abortControllerRef = useRef<AbortController | null>(null)
  const lastGoodVoucherRef = useRef<Voucher | null>(null)

  useEffect(() => {
    lastGoodVoucherRef.current = voucher
  }, [voucher])

  // Fetch active vouchers and eligibility based on current cart items
  useEffect(() => {
    if (items.length === 0) {
      setAvailableVouchers([])
      return
    }

    const controller = new AbortController()
    setLoadingVouchers(true)

    const payload = items.map((it) => ({ variantId: it.variantId, quantity: it.quantity }))

    fetch('/api/vouchers/available', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: payload }),
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        const data = json?.data ?? json
        if (data && Array.isArray(data.vouchers)) {
          setAvailableVouchers(data.vouchers)
        }
      })
      .catch((err) => {
        if (err?.name === 'AbortError') return
      })
      .finally(() => {
        setLoadingVouchers(false)
      })

    return () => controller.abort()
  }, [items])

  const saveToStorage = (code: string) => {
    try {
      window.sessionStorage.setItem('jpsco-applied-voucher', code)
    } catch {}
  }

  const removeFromStorage = () => {
    try {
      window.sessionStorage.removeItem('jpsco-applied-voucher')
    } catch {}
  }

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

    abortControllerRef.current?.abort()
    const abortController = new AbortController()
    abortControllerRef.current = abortController
    const seq = ++sequenceTokenRef.current

    setIsApplying(true)
    try {
      const payload = items.map((it) => ({ variantId: it.variantId, quantity: it.quantity }))
      const result = await previewVoucherApi(normalized, payload, abortController.signal)

      if (seq !== sequenceTokenRef.current) return

      setVoucher({ code: result.code, discount: result.discount })
      setMessage({ text: `Voucher ${result.code} berhasil digunakan.`, success: true })
      saveToStorage(result.code)
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') return
      if (seq !== sequenceTokenRef.current) return

      if (err instanceof VoucherApiError && (err.isRateLimit || err.isNetworkError)) {
        if (lastGoodVoucherRef.current) {
          setMessage({
            text: 'Diskon dihitung ulang saat checkout.',
            success: false,
            isWarning: true,
          })
          return
        }
      }

      setVoucher(null)
      removeFromStorage()
      setMessage({
        text: err instanceof Error ? err.message : 'Kode voucher tidak valid atau sudah tidak berlaku.',
        success: false,
      })
    } finally {
      if (seq === sequenceTokenRef.current) {
        setIsApplying(false)
      }
    }
  }

  const activeVoucherCode = voucher?.code
  useEffect(() => {
    if (!activeVoucherCode) return

    if (items.length === 0) {
      setVoucher(null)
      removeFromStorage()
      setMessage(null)
      return
    }

    abortControllerRef.current?.abort()
    const abortController = new AbortController()
    abortControllerRef.current = abortController

    // Debounce preview calls about 500ms
    const timer = setTimeout(async () => {
      const seq = ++sequenceTokenRef.current
      try {
        const payload = items.map((it) => ({ variantId: it.variantId, quantity: it.quantity }))
        const result = await previewVoucherApi(activeVoucherCode, payload, abortController.signal)

        if (seq !== sequenceTokenRef.current) return

        setVoucher({ code: result.code, discount: result.discount })
        setMessage(null)
        saveToStorage(result.code)
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') return
        if (seq !== sequenceTokenRef.current) return

        if (err instanceof VoucherApiError && (err.isRateLimit || err.isNetworkError)) {
          // Keep last good voucher state! Never clear a valid voucher because of 429
          setMessage({
            text: 'Diskon dihitung ulang saat checkout.',
            success: false,
            isWarning: true,
          })
          return
        }

        // Legitimate rejection (e.g. min purchase no longer met after item removal)
        setVoucher(null)
        removeFromStorage()
        setMessage({
          text: err instanceof Error ? err.message : 'Voucher dibatalkan karena isi keranjang berubah.',
          success: false,
        })
      }
    }, 500)

    return () => {
      clearTimeout(timer)
      abortController.abort()
    }
  }, [items, activeVoucherCode])

  const setInput = (val: string) => {
    setVoucherInput(val)
    setMessage(null)
  }

  const applySpecificVoucher = async (code: string) => {
    setVoucherInput(code)
    const normalized = code.trim().toUpperCase()
    if (!normalized) return

    if (items.length === 0) {
      setMessage({ text: 'Keranjang belanja masih kosong.', success: false })
      return
    }

    abortControllerRef.current?.abort()
    const abortController = new AbortController()
    abortControllerRef.current = abortController
    const seq = ++sequenceTokenRef.current

    setIsApplying(true)
    try {
      const payload = items.map((it) => ({ variantId: it.variantId, quantity: it.quantity }))
      const result = await previewVoucherApi(normalized, payload, abortController.signal)

      if (seq !== sequenceTokenRef.current) return

      setVoucher({ code: result.code, discount: result.discount })
      setMessage({ text: `Voucher ${result.code} berhasil digunakan.`, success: true })
      saveToStorage(result.code)
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') return
      if (seq !== sequenceTokenRef.current) return

      setVoucher(null)
      removeFromStorage()
      setMessage({
        text: err instanceof Error ? err.message : 'Kode voucher tidak valid atau sudah tidak berlaku.',
        success: false,
      })
    } finally {
      if (seq === sequenceTokenRef.current) {
        setIsApplying(false)
      }
    }
  }

  const removeVoucher = () => {
    setVoucher(null)
    setVoucherInput('')
    removeFromStorage()
    setMessage(null)
  }

  return {
    voucherInput,
    setInput,
    voucher,
    message,
    isApplying,
    applyVoucher,
    applySpecificVoucher,
    removeVoucher,
    availableVouchers,
    loadingVouchers,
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
  voucherInput,
  onVoucherChange,
  onVoucherApply,
  onVoucherSelect,
  onVoucherRemove,
  availableVouchers = [],
  loadingVouchers = false,
  message,
  isApplying = false,
  compact = false,
}: {
  voucher: Voucher | null
  voucherInput: string
  onVoucherChange: (value: string) => void
  onVoucherApply: () => void
  onVoucherSelect?: (code: string) => void
  onVoucherRemove?: () => void
  availableVouchers?: AvailableVoucher[]
  loadingVouchers?: boolean
  message: { text: string; success: boolean; isWarning?: boolean } | null
  isApplying?: boolean
  compact?: boolean
}) {
  const { items } = useCart()
  const totals = calculateTotals(items, voucher)

  // Requirement 3: Stop putting the code in the URL; use sessionStorage only
  const checkoutHref = '/checkout'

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
          value={voucherInput}
          onChange={(event) => onVoucherChange(event.target.value)}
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
          className={`mt-2 text-xs ${
            message.success
              ? 'text-pitch'
              : message.isWarning
              ? 'font-medium text-amber-700'
              : 'text-flare'
          }`}
        >
          {message.text}
        </p>
      )}

      {/* Daftar Voucher Tersedia */}
      {availableVouchers.length > 0 && (
        <div className="mt-4 border-t border-line pt-3">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-[.1em] text-ink/70">
              Voucher Tersedia
            </p>
            {loadingVouchers && (
              <span className="text-[10px] text-ink/45">Memuat...</span>
            )}
          </div>
          <div className="mt-2.5 flex flex-col gap-2">
            {availableVouchers.map((v) => {
              const isCurrent = voucher?.code === v.code
              return (
                <div
                  key={v.code}
                  className={`flex flex-col gap-1 border p-2.5 text-xs transition ${
                    isCurrent
                      ? 'border-pitch bg-pitch/5'
                      : v.isApplicable
                      ? 'border-line bg-chalk hover:border-ink/40'
                      : 'border-line/60 bg-surface/50 opacity-75'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold tracking-wider text-ink">
                      {v.code}
                    </span>
                    {isCurrent ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-pitch">
                        ✓ Terpasang
                      </span>
                    ) : v.isApplicable ? (
                      <button
                        type="button"
                        onClick={() => onVoucherSelect?.(v.code)}
                        disabled={isApplying}
                        className="border border-ink bg-surface px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[.08em] hover:bg-ink hover:text-chalk disabled:opacity-50 transition"
                      >
                        Pakai
                      </button>
                    ) : (
                      <span className="text-[10px] text-ink/45">
                        Belum memenuhi syarat
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-ink/70">
                    {v.type === 'percent'
                      ? `Diskon ${v.value}%${v.maxDiscount ? ` (maks. ${formatRupiah(v.maxDiscount)})` : ''}`
                      : `Potongan ${formatRupiah(v.value)}`}
                    {v.minPurchase > 0 && ` · Min. belanja ${formatRupiah(v.minPurchase)}`}
                  </p>
                  {!v.isApplicable && v.shortfall > 0 ? (
                    <p className="text-[10px] font-medium text-amber-700">
                      Tambah belanja {formatRupiah(v.shortfall)} lagi untuk pakai voucher ini
                    </p>
                  ) : v.isApplicable && v.estimatedDiscount > 0 && !isCurrent ? (
                    <p className="text-[10px] font-medium text-pitch">
                      Hemat {formatRupiah(v.estimatedDiscount)}
                    </p>
                  ) : null}
                </div>
              )
            })}
          </div>
        </div>
      )}

      <div className="mt-5 flex flex-col gap-3 border-t border-line pt-4 text-sm">
        <div className="flex justify-between">
          <span className="text-ink/65">Subtotal</span>
          <span className="price-number font-semibold">{formatRupiah(totals.subtotal)}</span>
        </div>
        {voucher && (
          <div className="flex items-center justify-between text-pitch">
            <span className="inline-flex items-center gap-1.5">
              <span>Diskon ({voucher.code})</span>
              {onVoucherRemove && (
                <button
                  type="button"
                  onClick={onVoucherRemove}
                  aria-label="Hapus voucher"
                  className="rounded p-0.5 text-ink/40 hover:bg-ink/5 hover:text-flare transition"
                  title="Hapus voucher"
                >
                  <X size={13} />
                </button>
              )}
            </span>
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
  const {
    voucherInput,
    setInput,
    voucher,
    message,
    isApplying,
    applyVoucher,
    applySpecificVoucher,
    removeVoucher,
    availableVouchers,
    loadingVouchers,
  } = useCartVoucher(items)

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
                  Belanja Coolwear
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
                    voucherInput={voucherInput}
                    onVoucherChange={setInput}
                    onVoucherApply={applyVoucher}
                    onVoucherSelect={applySpecificVoucher}
                    onVoucherRemove={removeVoucher}
                    availableVouchers={availableVouchers}
                    loadingVouchers={loadingVouchers}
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
                <p className="mt-2 text-sm text-ink/60">Pilih rilisan streetwear untuk rotasi harianmu.</p>
                <a
                  href="/produk"
                  onClick={() => setDrawerOpen(false)}
                  className="mt-5 inline-flex min-h-11 items-center gap-2 bg-[#C6F24A] px-5 text-xs font-bold uppercase tracking-[.12em] text-[#111318]"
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
  const {
    voucherInput,
    setInput,
    voucher,
    message,
    isApplying,
    applyVoucher,
    applySpecificVoucher,
    removeVoucher,
    availableVouchers,
    loadingVouchers,
  } = useCartVoucher(items)
  return (
    <div className="min-h-screen bg-chalk">
      <Header active="keranjang" />
      <main id="top" className="td-wrap pb-20 pt-24 sm:pt-28">
        <a
          href="/produk"
          className="mb-5 inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.14em] text-ink/65 hover:text-pitch"
        >
          ← Lanjut belanja
        </a>
        <div className="mb-8 flex items-end justify-between border-b border-ink pb-5">
          <div>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[.18em] text-pitch">
              Coolwear · Keranjang belanja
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
                voucherInput={voucherInput}
                onVoucherChange={setInput}
                onVoucherApply={applyVoucher}
                onVoucherSelect={applySpecificVoucher}
                onVoucherRemove={removeVoucher}
                availableVouchers={availableVouchers}
                loadingVouchers={loadingVouchers}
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
              Belum ada artikel yang dipilih. Temukan kaus heavyweight, jaket taktis, dan aksesori terbaru.
            </p>
            <a
              href="/produk"
              className="mt-6 inline-flex min-h-12 items-center gap-2 bg-[#C6F24A] px-5 text-xs font-bold uppercase tracking-[.12em] text-[#111318]"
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
