'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import useSWR from 'swr'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { ArrowLeft, Check, ChevronDown, LoaderCircle, LockKeyhole, MapPin, PackageCheck, ShieldCheck } from 'lucide-react'
import { useCart } from '@/components/cart-context'
import { ThemeToggle } from '@/components/theme-toggle'
import { formatRupiah } from '@/shared/lib/money'
import { saveOrderToStorage } from '@/shared/lib/order-storage'
import type { ShippingOption, Destination } from '@/modules/shipping'
import type { PaymentChoice, PaymentMethod } from '@/modules/payments/contracts'

const schema = z.object({
  name: z.string().trim().min(2, 'Nama minimal 2 karakter.'),
  phone: z.string().trim().regex(/^(?:\+62|62|0)8[1-9][0-9]{7,11}$/, 'Masukkan nomor HP Indonesia yang valid, contoh 081234567890.'),
  email: z.string().trim().email('Format email belum benar.'),
  destinationId: z.string().min(1, 'Pilih kota atau kecamatan dari hasil pencarian.'),
  destinationLabel: z.string().min(1, 'Pilih alamat tujuan dari hasil pencarian.'),
  courier: z.string().optional(),
  address: z.string().trim().min(10, 'Alamat lengkap minimal 10 karakter.'),
  rtRw: z.string().trim().min(3, 'Masukkan RT/RW.'),
  postal: z.string().regex(/^\d{5}$/, 'Kode pos harus terdiri dari 5 angka.'),
  note: z.string().optional(),
})

type FormValues = z.infer<typeof schema>
const steps = ['Data penerima', 'Alamat', 'Pengiriman', 'Pembayaran', 'Ringkasan']

function StepHeading({ number, title }: { number: number; title: string }) {
  return <div className="mb-5 flex items-baseline gap-3 border-b border-line pb-3"><span className="font-mono text-xs text-pitch">0{number}</span><h2 className="display text-3xl">{title}</h2></div>
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return <label className="flex flex-col gap-1.5 text-sm font-medium">{label}{children}{error && <span role="alert" className="text-xs font-normal text-flare">{error}</span>}</label>
}

const control = 'min-h-11 w-full border border-line bg-surface px-3 text-sm outline-none transition focus-visible:border-pitch focus-visible:ring-2 focus-visible:ring-pitch/20 disabled:cursor-not-allowed disabled:opacity-50'

async function fetchDestinations(query: string): Promise<Destination[]> {
  const res = await fetch(`/api/location/search?q=${encodeURIComponent(query)}`)
  const json = await res.json()
  if (!res.ok) throw new Error(json?.error?.message || 'Gagal mencari lokasi.')
  return json?.results ?? json?.data?.results ?? []
}

async function fetchShippingCost(
  destinationId: number,
  items: Array<{ variantId: string; quantity: number }>,
): Promise<ShippingOption[]> {
  const res = await fetch('/api/shipping/cost', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ destinationId, items }),
  })
  const json = await res.json()
  if (!res.ok) throw new Error(json?.error?.message || 'Gagal memuat tarif pengiriman.')
  return json?.options ?? json?.data?.options ?? []
}

async function fetchPaymentMethods(): Promise<PaymentMethod[]> {
  const res = await fetch('/api/payment/methods')
  const json = await res.json()
  if (!res.ok) throw new Error(json?.error?.message || 'Gagal memuat metode pembayaran.')
  return Array.isArray(json) ? json : json?.data ?? []
}

export function CheckoutFlow() {
  const router = useRouter()
  const { items, clearCart } = useCart()
  const { register, handleSubmit, watch, setValue, formState: { errors, isSubmitting } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    mode: 'onBlur',
    defaultValues: { name: '', phone: '', email: '', destinationId: '', destinationLabel: '', address: '', rtRw: '', postal: '', note: '', courier: '' },
  })

  // Retain a single idempotency key for this checkout attempt
  const idempotencyKeyRef = useRef<string>('')
  useEffect(() => {
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = crypto.randomUUID()
    }
  }, [])

  const [selectedPaymentKey, setSelectedPaymentKey] = useState<string>('')
  const [summaryOpen, setSummaryOpen] = useState(false)
  const [submitError, setSubmitError] = useState('')

  const [destinationQuery, setDestinationQuery] = useState('')
  const [debouncedDestinationQuery, setDebouncedDestinationQuery] = useState('')
  const [destinationOpen, setDestinationOpen] = useState(false)
  const [activeDestinationIndex, setActiveDestinationIndex] = useState(-1)
  const latestSearchQueryRef = useRef('')

  const destinationId = watch('destinationId')
  const destinationLabel = watch('destinationLabel')
  const selectedCourierKey = watch('courier')
  const address = watch('address')
  const rtRw = watch('rtRw')
  const postal = watch('postal')

  const subtotal = useMemo(() => items.reduce((sum, item) => sum + item.product.price * item.quantity, 0), [items])
  const cartSignature = useMemo(
    () => items.map((i) => `${i.variantId}:${i.quantity}`).sort().join(','),
    [items],
  )

  const addressReady = Boolean(
    destinationId &&
    destinationLabel &&
    address?.trim().length >= 10 &&
    rtRw?.trim().length >= 3 &&
    /^\d{5}$/.test(postal ?? ''),
  )

  // 1. Debounce destination search (300ms, min 3 chars)
  useEffect(() => {
    const query = destinationQuery.trim()
    latestSearchQueryRef.current = query
    if (query.length < 3) {
      setDebouncedDestinationQuery('')
      return
    }
    const timer = window.setTimeout(() => {
      setDebouncedDestinationQuery(query)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [destinationQuery])

  // Destination search query with stale result protection
  const { data: destinationResults, isLoading: destinationSearchLoading } = useSWR<Destination[]>(
    debouncedDestinationQuery.length >= 3 ? ['destination-search', debouncedDestinationQuery] : null,
    async ([, q]) => {
      const results = await fetchDestinations(String(q))
      if (latestSearchQueryRef.current !== q) return []
      return results
    },
    { revalidateOnFocus: false, dedupingInterval: 60000 },
  )

  const destinationQueryReady = destinationQuery.trim() === debouncedDestinationQuery && debouncedDestinationQuery.length >= 3
  const isSearchingDestinations = destinationQuery.trim().length >= 3 && (!destinationQueryReady || destinationSearchLoading)
  const visibleDestinations = destinationQueryReady ? destinationResults ?? [] : []

  // 2. SWR for shipping cost: keyed by destinationId and sorted cartSignature
  const {
    data: quotes,
    error: shippingError,
    isLoading: shippingLoading,
    mutate: mutateShipping,
  } = useSWR<ShippingOption[]>(
    addressReady && destinationId && cartSignature
      ? ['shipping-cost', destinationId, cartSignature]
      : null,
    async () => {
      const cartItemsPayload = items.map((i) => ({ variantId: i.variantId, quantity: i.quantity }))
      return fetchShippingCost(Number(destinationId), cartItemsPayload)
    },
    { revalidateOnFocus: false, dedupingInterval: 5000 },
  )

  // 3. SWR for dynamic payment methods from API
  const {
    data: paymentMethods,
    isLoading: paymentMethodsLoading,
    error: paymentMethodsError,
    mutate: mutatePaymentMethods,
  } = useSWR<PaymentMethod[]>('/api/payment/methods', fetchPaymentMethods, {
    revalidateOnFocus: false,
    dedupingInterval: 60000,
  })

  // Reset courier selection if quotes change and selected courier is no longer present
  useEffect(() => {
    if (!quotes || quotes.length === 0) {
      if (selectedCourierKey) setValue('courier', '', { shouldDirty: true })
      return
    }
    if (selectedCourierKey) {
      const exists = quotes.some((q) => `${q.courier}:${q.service}` === selectedCourierKey)
      if (!exists) {
        setValue('courier', '', { shouldDirty: true })
      }
    }
  }, [quotes, selectedCourierKey, setValue])

  // 4. Voucher preview in checkout (retrieved strictly from sessionStorage)
  const [appliedVoucher, setAppliedVoucher] = useState<{ code: string; discount: number } | null>(null)

  useEffect(() => {
    let storedCode: string | null = null
    try {
      storedCode = window.sessionStorage.getItem('jpsco-applied-voucher')
    } catch {}

    if (!storedCode || items.length === 0) {
      setAppliedVoucher(null)
      return
    }

    const payload = items.map((it) => ({ variantId: it.variantId, quantity: it.quantity }))
    const controller = new AbortController()

    fetch('/api/vouchers/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: storedCode, items: payload }),
      signal: controller.signal,
    })
      .then((res) => res.json())
      .then((json) => {
        const payload = json?.data ?? json
        if (payload?.code && typeof payload?.discount === 'number') {
          setAppliedVoucher({ code: payload.code, discount: payload.discount })
        } else {
          setAppliedVoucher(null)
          try {
            window.sessionStorage.removeItem('jpsco-applied-voucher')
          } catch {}
        }
      })
      .catch((err) => {
        if (err?.name === 'AbortError') return
        // Transient network or rate limit: preserve last known discount
      })

    return () => controller.abort()
  }, [cartSignature, items])

  const selectedQuote = quotes?.find((quote) => `${quote.courier}:${quote.service}` === selectedCourierKey)
  const voucherDiscount = appliedVoucher ? Math.min(appliedVoucher.discount, subtotal) : 0
  const total = Math.max(0, subtotal - voucherDiscount + (selectedQuote?.cost ?? 0))

  // Derive active payment choice
  const selectedChoice = useMemo<PaymentChoice | null>(() => {
    if (!selectedPaymentKey) return null
    if (selectedPaymentKey === 'qris') return { type: 'qris' }
    if (selectedPaymentKey.startsWith('va:')) {
      const channel = selectedPaymentKey.replace('va:', '')
      return { type: 'va', channelCode: channel }
    }
    return null
  }, [selectedPaymentKey])

  const selectDestination = (destination: Destination) => {
    setValue('destinationId', String(destination.id), { shouldDirty: true, shouldValidate: true })
    setValue('destinationLabel', destination.label, { shouldDirty: true, shouldValidate: true })
    if (destination.zipCode) {
      setValue('postal', destination.zipCode, { shouldDirty: true, shouldValidate: true })
    }
    setValue('courier', '', { shouldDirty: true })
    setDestinationQuery('')
    setActiveDestinationIndex(-1)
    setDestinationOpen(false)
  }

  const onSubmit = async (values: FormValues) => {
    if (!items.length) { setSubmitError('Keranjangmu masih kosong.'); return }
    if (!selectedQuote) { setSubmitError('Pilih layanan pengiriman terlebih dahulu.'); return }
    if (!selectedChoice) { setSubmitError('Pilih metode pembayaran.'); return }
    setSubmitError('')

    try {
      const voucherCodeToSend = appliedVoucher?.code || undefined

      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKeyRef.current,
        },
        body: JSON.stringify({
          buyer: {
            name: values.name,
            phone: values.phone,
            email: values.email,
            addressLine: `${values.address}, RT/RW ${values.rtRw}`,
            destinationId: Number(values.destinationId),
            destinationLabel: values.destinationLabel,
            postalCode: values.postal,
            note: values.note || undefined,
          },
          items: items.map((it) => ({
            variantId: it.variantId,
            quantity: it.quantity,
          })),
          shipping: {
            courier: selectedQuote.courier,
            service: selectedQuote.service,
          },
          voucherCode: voucherCodeToSend,
          paymentChoice: selectedChoice,
        }),
      })

      const json = await res.json().catch(() => null)
      if (!res.ok) {
        const errorMsg = json?.error?.message || 'Gagal memproses pesanan.'
        const isVoucherError =
          json?.error?.code === 'VOUCHER_INVALID' ||
          json?.error?.code === 'VOUCHER_EXPIRED' ||
          json?.error?.code === 'VOUCHER_MIN_PURCHASE' ||
          json?.error?.code === 'VOUCHER_QUOTA_EXCEEDED' ||
          /voucher/i.test(errorMsg)

        if (isVoucherError) {
          // Requirement 3: If create_order rejects the voucher at submit, show the message, clear the voucher, keep the form, and let the buyer submit again.
          setAppliedVoucher(null)
          try {
            window.sessionStorage.removeItem('jpsco-applied-voucher')
          } catch {}
          idempotencyKeyRef.current = crypto.randomUUID()
          setSubmitError(`${errorMsg} Voucher telah dihapus dari pesanan. Silakan periksa kembali dan tekan 'Bayar Sekarang' untuk melanjutkan.`)
          return
        }

        throw new Error(errorMsg)
      }

      const checkoutResult = json?.data ?? json
      const orderNumber = checkoutResult?.orderNumber
      if (!orderNumber) {
        throw new Error('Gagal memproses pesanan: nomor pesanan tidak diterima dari server.')
      }

      try {
        window.sessionStorage.removeItem('jpsco-applied-voucher')
      } catch {
        // Ignore
      }

      // Save buyer lookup credentials in local storage AND session storage for persistent access
      saveOrderToStorage({
        orderNumber,
        orderId: checkoutResult?.orderId,
        phone: values.phone,
        name: values.name,
        email: values.email,
        total,
      })

      clearCart()

      // Direct to internal payment page: displays order details, VA/QRIS, simulator CTA, and auto-sync
      router.push(`/pembayaran/${encodeURIComponent(orderNumber)}`)
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'Pesanan belum dapat dibuat. Coba lagi sebentar.')
    }
  }

  const showAddressError = (key: keyof FormValues) => errors[key]?.message

  return (
    <div className="min-h-screen bg-chalk text-ink">
      <header className="border-b border-[#282C35] bg-[#111318] text-[#F5F3EE]">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-8">
          <Link href="/" className="nav__logo text-[#F5F3EE]">
            <span className="mark" data-mark="ring" aria-hidden="true" />
            <span>Coolwear</span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-2 text-xs font-medium text-[#85878C] sm:inline-flex">
              <LockKeyhole size={14} /> Checkout aman
            </span>
            <ThemeToggle className="size-10 border-[#282C35] bg-[#191C23] text-[#F5F3EE]" />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-28 pt-8 sm:px-8 sm:pt-12 lg:pb-16">
        <Link href="/keranjang" className="mb-7 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[.1em] text-ink/65 hover:text-pitch">
          <ArrowLeft size={15} /> Kembali ke keranjang
        </Link>
        <div className="mb-8 flex flex-col gap-5 border-b border-ink pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[.18em] text-pitch">Belanja sebagai tamu</p>
            <h1 className="display text-6xl leading-[.86] sm:text-8xl">Checkout</h1>
          </div>
          <ol aria-label="Tahapan checkout" className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-ink/55">
            {steps.map((step, index) => (
              <li key={step} className="flex items-center gap-1.5">
                <span className="font-mono text-pitch">0{index + 1}</span>
                {step}
              </li>
            ))}
          </ol>
        </div>

        {!items.length ? (
          <div className="border border-line bg-surface p-8 text-center">
            <PackageCheck className="mx-auto text-pitch" />
            <h2 className="display mt-3 text-3xl">Keranjangmu kosong</h2>
            <Link href="/produk" className="mt-4 inline-block underline underline-offset-4">
              Lihat katalog
            </Link>
          </div>
        ) : (
          <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
            <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-8">
              {/* Step 1: Data Penerima */}
              <section>
                <StepHeading number={1} title="Data penerima" />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Nama lengkap" error={showAddressError('name')}>
                    <input autoComplete="name" className={control} placeholder="Nama penerima" {...register('name')} aria-invalid={!!errors.name} />
                  </Field>
                  <Field label="Nomor HP" error={showAddressError('phone')}>
                    <input autoComplete="tel" inputMode="tel" className={control} placeholder="0812 3456 7890" {...register('phone')} aria-invalid={!!errors.phone} />
                  </Field>
                  <div className="sm:col-span-2">
                    <Field label="Email" error={showAddressError('email')}>
                      <input autoComplete="email" type="email" className={control} placeholder="nama@email.com" {...register('email')} aria-invalid={!!errors.email} />
                    </Field>
                  </div>
                </div>
              </section>

              {/* Step 2: Alamat Pengiriman */}
              <section>
                <StepHeading number={2} title="Alamat pengiriman" />
                <div className="grid gap-4 sm:grid-cols-2">
                  {/* Combobox Pencarian Wilayah */}
                  <div className="sm:col-span-2 flex flex-col gap-1.5 text-sm font-medium">
                    <label htmlFor="destination-search">Cari kota / kecamatan</label>
                    <div className="relative">
                      <div className="relative">
                        <input
                          id="destination-search"
                          type="text"
                          autoComplete="off"
                          role="combobox"
                          aria-autocomplete="list"
                          aria-expanded={destinationOpen}
                          aria-controls="destination-listbox"
                          aria-activedescendant={
                            activeDestinationIndex >= 0 && visibleDestinations[activeDestinationIndex]
                              ? `dest-opt-${visibleDestinations[activeDestinationIndex].id}`
                              : undefined
                          }
                          placeholder={destinationLabel || 'Ketik minimal 3 huruf (contoh: Kebayoran, Bandung, Sukajadi)'}
                          value={destinationQuery}
                          onChange={(e) => {
                            setDestinationQuery(e.target.value)
                            setDestinationOpen(true)
                            setActiveDestinationIndex(-1)
                          }}
                          onFocus={() => {
                            if (destinationQuery.trim().length >= 3) {
                              setDestinationOpen(true)
                            }
                          }}
                          onKeyDown={(e) => {
                            if (!destinationOpen || visibleDestinations.length === 0) {
                              if (e.key === 'ArrowDown' && destinationQuery.trim().length >= 3) {
                                setDestinationOpen(true)
                              }
                              return
                            }
                            if (e.key === 'ArrowDown') {
                              e.preventDefault()
                              setActiveDestinationIndex((prev) => (prev + 1) % visibleDestinations.length)
                            } else if (e.key === 'ArrowUp') {
                              e.preventDefault()
                              setActiveDestinationIndex((prev) => (prev - 1 + visibleDestinations.length) % visibleDestinations.length)
                            } else if (e.key === 'Enter') {
                              e.preventDefault()
                              if (activeDestinationIndex >= 0 && visibleDestinations[activeDestinationIndex]) {
                                selectDestination(visibleDestinations[activeDestinationIndex])
                              }
                            } else if (e.key === 'Escape') {
                              setDestinationOpen(false)
                              setActiveDestinationIndex(-1)
                            }
                          }}
                          className={`${control} pr-10`}
                        />
                        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                          {isSearchingDestinations ? (
                            <LoaderCircle className="animate-spin text-ink/40" size={16} />
                          ) : (
                            <ChevronDown className="text-ink/40" size={16} />
                          )}
                        </div>
                      </div>

                      {/* Dropdown Options List */}
                      {destinationOpen && (
                        <div
                          id="destination-listbox"
                          role="listbox"
                          className="absolute z-20 mt-1 max-h-60 w-full overflow-auto border border-line bg-surface py-1 shadow-lg"
                        >
                          {isSearchingDestinations && (
                            <div className="px-4 py-3 text-xs text-ink/50 flex items-center gap-2">
                              <LoaderCircle className="animate-spin" size={14} /> Mencari wilayah...
                            </div>
                          )}
                          {!isSearchingDestinations && visibleDestinations.length === 0 && (
                            <div className="px-4 py-3 text-xs text-ink/50">
                              Wilayah tidak ditemukan. Coba gunakan nama kecamatan atau kota.
                            </div>
                          )}
                          {!isSearchingDestinations &&
                            visibleDestinations.map((dest, idx) => {
                              const isSelected = String(dest.id) === destinationId
                              const isActive = idx === activeDestinationIndex
                              return (
                                <div
                                  id={`dest-opt-${dest.id}`}
                                  key={dest.id}
                                  role="option"
                                  aria-selected={isSelected}
                                  onClick={() => selectDestination(dest)}
                                  onMouseEnter={() => setActiveDestinationIndex(idx)}
                                  className={`cursor-pointer px-4 py-2.5 text-xs transition ${
                                    isActive
                                      ? 'bg-pitch text-chalk'
                                      : isSelected
                                      ? 'bg-pitch/10 font-semibold'
                                      : 'hover:bg-chalk text-ink'
                                  }`}
                                >
                                  <div className="font-medium">{dest.label}</div>
                                  <div className={`text-[11px] ${isActive ? 'text-chalk/80' : 'text-ink/50'}`}>
                                    {dest.district}, {dest.city}, {dest.province} {dest.zipCode ? `(${dest.zipCode})` : ''}
                                  </div>
                                </div>
                              )
                            })}
                        </div>
                      )}
                    </div>
                    {(showAddressError('destinationId') ?? showAddressError('destinationLabel')) && (
                      <span role="alert" className="text-xs font-normal text-flare">
                        {showAddressError('destinationId') ?? showAddressError('destinationLabel')}
                      </span>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <Field label="Alamat lengkap" error={showAddressError('address')}>
                      <textarea rows={2} autoComplete="street-address" className={`${control} py-3`} placeholder="Nama jalan, nomor rumah, patokan" {...register('address')} aria-invalid={!!errors.address} />
                    </Field>
                  </div>
                  <Field label="RT/RW" error={showAddressError('rtRw')}>
                    <input autoComplete="off" className={control} placeholder="04/02" {...register('rtRw')} aria-invalid={!!errors.rtRw} />
                  </Field>
                  <Field label="Kode pos" error={showAddressError('postal')}>
                    <input inputMode="numeric" autoComplete="postal-code" className={control} placeholder="12345" {...register('postal')} aria-invalid={!!errors.postal} />
                  </Field>
                  <div className="sm:col-span-2">
                    <Field label="Catatan untuk kurir (opsional)">
                      <input className={control} placeholder="Warna pagar, jam penerimaan, dll." {...register('note')} />
                    </Field>
                  </div>
                </div>
              </section>

              {/* Step 3: Pengiriman */}
              <section>
                <StepHeading number={3} title="Pengiriman" />
                <p className="mb-4 flex items-center gap-2 text-sm text-ink/60">
                  <MapPin size={15} />
                  {addressReady ? `${destinationLabel} · pilihan layanan untuk alamatmu` : 'Lengkapi alamat untuk melihat pilihan pengiriman.'}
                </p>

                {addressReady && (
                  <div className="flex flex-col gap-3">
                    {/* Loading Skeleton */}
                    {shippingLoading && (
                      <div aria-label="Memuat tarif pengiriman" className="flex flex-col gap-2">
                        {[1, 2, 3].map((item) => (
                          <div key={item} className="h-[72px] animate-pulse border border-line bg-surface" />
                        ))}
                      </div>
                    )}

                    {/* Error State with Retry */}
                    {shippingError && (
                      <div role="alert" className="border border-flare/30 bg-surface p-4 text-sm">
                        Tarif pengiriman belum dapat dimuat.{' '}
                        <button
                          type="button"
                          className="ml-1 font-semibold underline underline-offset-4 hover:text-pitch"
                          onClick={() => { void mutateShipping() }}
                        >
                          Coba lagi
                        </button>
                      </div>
                    )}

                    {/* Empty State: Route not served */}
                    {!shippingLoading && !shippingError && quotes?.length === 0 && (
                      <div role="status" className="border border-line bg-surface p-4 text-sm text-ink/65">
                        Rute pengiriman tidak didukung oleh kurir pilihan untuk wilayah ini. Silakan periksa kembali alamat tujuan.
                      </div>
                    )}

                    {/* Available Shipping Options */}
                    {!shippingLoading &&
                      quotes?.map((quote) => {
                        const optionKey = `${quote.courier}:${quote.service}`
                        const isChecked = selectedCourierKey === optionKey

                        return (
                          <label
                            key={optionKey}
                            className={`flex cursor-pointer items-center gap-3 border p-4 transition focus-within:ring-2 focus-within:ring-pitch ${
                              isChecked ? 'border-pitch bg-pitch/5' : 'border-line bg-surface hover:border-ink/40'
                            }`}
                          >
                            <input
                              type="radio"
                              value={optionKey}
                              className="accent-pitch"
                              {...register('courier')}
                              aria-label={`${quote.courierName} ${quote.service}`}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-baseline gap-2">
                                <span className="font-semibold">{quote.courierName}</span>
                                <span className="text-xs text-ink/60 font-medium">({quote.service})</span>
                              </div>
                              <p className="text-xs text-ink/55">{quote.description || 'Layanan reguler'}</p>
                              {quote.etd && <p className="text-[11px] text-ink/50 mt-0.5">Estimasi {quote.etd} hari</p>}
                            </div>
                            <span className="price-number text-sm font-semibold">{formatRupiah(quote.cost)}</span>
                          </label>
                        )
                      })}
                  </div>
                )}
              </section>

              {/* Step 4: Pembayaran */}
              <section>
                <StepHeading number={4} title="Pembayaran" />
                {paymentMethodsLoading && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {[1, 2, 3, 4].map((idx) => (
                      <div key={idx} className="h-12 animate-pulse border border-line bg-surface" />
                    ))}
                  </div>
                )}

                {paymentMethodsError && (
                  <div role="alert" className="border border-flare/30 bg-surface p-4 text-sm">
                    Gagal memuat metode pembayaran.{' '}
                    <button
                      type="button"
                      className="ml-1 font-semibold underline underline-offset-4 hover:text-pitch"
                      onClick={() => { void mutatePaymentMethods() }}
                    >
                      Coba lagi
                    </button>
                  </div>
                )}

                {!paymentMethodsLoading && paymentMethods && paymentMethods.length > 0 && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {paymentMethods.map((method) => {
                      const methodKey = method.type === 'qris' ? 'qris' : `va:${method.bankCode}`
                      const isSelected = selectedPaymentKey === methodKey

                      return (
                        <label
                          key={methodKey}
                          className={`flex min-h-12 cursor-pointer items-center gap-3 border px-4 text-sm transition focus-within:ring-2 focus-within:ring-pitch ${
                            isSelected ? 'border-pitch bg-pitch/5' : 'border-line bg-surface hover:border-ink/40'
                          }`}
                        >
                          <input
                            type="radio"
                            name="payment"
                            value={methodKey}
                            checked={isSelected}
                            onChange={() => setSelectedPaymentKey(methodKey)}
                            className="accent-pitch"
                          />
                          <span className="font-medium">{method.displayName}</span>
                          {isSelected && <Check className="ml-auto text-pitch" size={16} />}
                        </label>
                      )
                    })}
                  </div>
                )}
              </section>

              {/* Step 5: Ringkasan */}
              <section>
                <StepHeading number={5} title="Ringkasan dan pembayaran" />
                <div className="border border-line bg-surface p-4">
                  <div className="flex items-start justify-between gap-4 text-sm">
                    <span className="text-ink/60">
                      {items.reduce((sum, item) => sum + item.quantity, 0)} item · {selectedQuote ? `${selectedQuote.courierName} (${selectedQuote.service})` : 'Pilih pengiriman'} · {selectedChoice ? (selectedChoice.type === 'qris' ? 'QRIS' : `VA ${selectedChoice.channelCode.toUpperCase()}`) : 'Pilih pembayaran'}
                      {appliedVoucher && voucherDiscount > 0 ? ` · Diskon (${appliedVoucher.code})` : ''}
                    </span>
                    <span className="price-number font-semibold">{formatRupiah(total)}</span>
                  </div>
                  <p className="mt-3 text-xs leading-5 text-ink/55">
                    Dengan melanjutkan, kamu menyetujui detail alamat dan pesanan yang tertera.
                  </p>
                </div>
                {submitError && (
                  <p role="alert" className="mt-3 text-sm text-flare">
                    {submitError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={isSubmitting || !selectedQuote || !selectedChoice}
                  className="mt-4 flex min-h-14 w-full items-center justify-center gap-2 bg-ink px-5 text-xs font-bold uppercase tracking-[.14em] text-chalk transition hover:bg-pitch focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <LoaderCircle className="animate-spin" size={16} /> Memproses
                    </>
                  ) : (
                    <>
                      Bayar Sekarang <span aria-hidden="true">→</span>
                    </>
                  )}
                </button>
                <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-ink/50">
                  <ShieldCheck size={14} /> Pembayaran aman dan terenkripsi
                </p>
              </section>
            </form>

            <aside className="sticky top-5 hidden border border-line bg-surface p-5 lg:block">
              <Summary
                items={items}
                subtotal={subtotal}
                voucher={appliedVoucher && voucherDiscount > 0 ? { code: appliedVoucher.code, discount: voucherDiscount } : null}
                shipping={selectedQuote}
                total={total}
              />
            </aside>

            <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface p-3 shadow-[0_-8px_24px_rgba(18,18,18,.08)] lg:hidden">
              <button
                type="button"
                aria-expanded={summaryOpen}
                onClick={() => setSummaryOpen((value) => !value)}
                className="flex min-h-9 w-full items-center justify-between text-left"
              >
                <span>
                  <span className="block text-[10px] uppercase tracking-[.14em] text-ink/55">Total Belanja</span>
                  <span className="price-number text-lg font-bold">{formatRupiah(total)}</span>
                </span>
                <span className="flex items-center gap-1 text-xs font-semibold text-pitch">
                  Lihat rincian <ChevronDown className={`transition ${summaryOpen ? 'rotate-180' : ''}`} size={16} />
                </span>
              </button>
              {summaryOpen && (
                <div className="mt-3 border-t border-line pt-3">
                  <Summary
                    items={items}
                    subtotal={subtotal}
                    voucher={appliedVoucher && voucherDiscount > 0 ? { code: appliedVoucher.code, discount: voucherDiscount } : null}
                    shipping={selectedQuote}
                    total={total}
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

function Summary({
  items,
  subtotal,
  voucher,
  shipping,
  total,
}: {
  items: ReturnType<typeof useCart>['items']
  subtotal: number
  voucher?: { code: string; discount: number } | null
  shipping?: ShippingOption
  total: number
}) {
  return (
    <div>
      <h2 className="display mb-4 text-2xl">Rincian pesanan</h2>
      <div className="flex flex-col divide-y divide-line">
        {items.map((item) => (
          <div key={item.variantId} className="flex gap-3 py-3">
            {item.product.images?.[0] && (
              <img
                src={item.product.images[0]}
                alt={item.product.name}
                className="size-16 object-cover border border-line"
              />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold truncate">{item.product.name}</p>
              <p className="text-xs text-ink/60">
                {item.size} · {item.color} · {item.quantity} pcs
              </p>
              <p className="price-number mt-1 text-xs font-medium">{formatRupiah(item.product.price * item.quantity)}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-col gap-2 border-t border-line pt-4 text-xs">
        <div className="flex justify-between">
          <span className="text-ink/60">Subtotal produk</span>
          <span className="price-number font-medium">{formatRupiah(subtotal)}</span>
        </div>
        {voucher && voucher.discount > 0 && (
          <div className="flex justify-between text-pitch">
            <span>Diskon voucher ({voucher.code})</span>
            <span className="price-number font-medium">−{formatRupiah(voucher.discount)}</span>
          </div>
        )}
        <div className="flex justify-between">
          <span className="text-ink/60">Ongkos kirim</span>
          <span className="price-number font-medium">
            {shipping ? formatRupiah(shipping.cost) : 'Dihitung di tahap pengiriman'}
          </span>
        </div>
        <div className="mt-2 flex justify-between border-t border-line pt-2 text-sm font-bold">
          <span>Total akhir</span>
          <span className="price-number text-pitch">{formatRupiah(total)}</span>
        </div>
      </div>
    </div>
  )
}
