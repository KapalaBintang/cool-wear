'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import useSWR from 'swr'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { ArrowLeft, Check, ChevronDown, LoaderCircle, LockKeyhole, MapPin, PackageCheck, ShieldCheck } from 'lucide-react'
import { useCart } from '@/components/cart-context'
import { formatRupiah } from '@/lib/mock-data'
import { createPayment, getShippingCost, searchDestination, type DestinationResult, type ShippingQuote } from '@/lib/services'
const schema = z.object({
  name: z.string().trim().min(2, 'Nama minimal 2 karakter.'),
  phone: z.string().trim().regex(/^(?:\+62|62|0)8[1-9][0-9]{7,11}$/, 'Masukkan nomor HP Indonesia yang valid, contoh 081234567890.'),
  email: z.union([z.literal(''), z.email('Format email belum benar.')]),
  destinationId: z.string().min(1, 'Pilih kota atau kecamatan dari hasil pencarian.'), destinationLabel: z.string().min(1, 'Pilih alamat tujuan dari hasil pencarian.'), courier: z.string().optional(),
  address: z.string().trim().min(10, 'Alamat lengkap minimal 10 karakter.'), rtRw: z.string().trim().min(3, 'Masukkan RT/RW.'), postal: z.string().regex(/^\d{5}$/, 'Kode pos harus terdiri dari 5 angka.'), note: z.string().optional(),
})
type FormValues = z.infer<typeof schema>
const steps = ['Data penerima', 'Alamat', 'Pengiriman', 'Pembayaran', 'Ringkasan']
const methods = ['Virtual Account · BCA', 'Virtual Account · BNI', 'Virtual Account · BRI', 'Virtual Account · Mandiri', 'QRIS'] as const

function StepHeading({ number, title }: { number: number; title: string }) {
  return <div className="mb-5 flex items-baseline gap-3 border-b border-line pb-3"><span className="font-mono text-xs text-pitch">0{number}</span><h2 className="display text-3xl">{title}</h2></div>
}
function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return <label className="flex flex-col gap-1.5 text-sm font-medium">{label}{children}{error && <span role="alert" className="text-xs font-normal text-flare">{error}</span>}</label>
}
const control = 'min-h-11 w-full border border-line bg-surface px-3 text-sm outline-none transition focus-visible:border-pitch focus-visible:ring-2 focus-visible:ring-pitch/20 disabled:cursor-not-allowed disabled:opacity-50'

export function CheckoutFlow() {
  const router = useRouter()
  const { items, clearCart } = useCart()
  const { register, handleSubmit, watch, setValue, formState: { errors, isSubmitting } } = useForm<FormValues>({ resolver: zodResolver(schema), mode: 'onBlur', defaultValues: { name: '', phone: '', email: '', destinationId: '', destinationLabel: '', address: '', rtRw: '', postal: '', note: '' } })
  const [paymentMethod, setPaymentMethod] = useState<typeof methods[number] | ''>('')
  const [quoteError, setQuoteError] = useState(false)
  const [summaryOpen, setSummaryOpen] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [destinationQuery, setDestinationQuery] = useState('')
  const [debouncedDestinationQuery, setDebouncedDestinationQuery] = useState('')
  const [destinationOpen, setDestinationOpen] = useState(false)
  const [activeDestinationIndex, setActiveDestinationIndex] = useState(-1)
  const destinationId = watch('destinationId')
  const destinationLabel = watch('destinationLabel')
  const address = watch('address')
  const rtRw = watch('rtRw')
  const postal = watch('postal')
  const subtotal = useMemo(() => items.reduce((sum, item) => sum + item.product.price * item.quantity, 0), [items])
  const addressReady = Boolean(destinationId && destinationLabel && address?.trim().length >= 10 && rtRw?.trim().length >= 3 && /^\d{5}$/.test(postal ?? ''))
  useEffect(() => {
    const query = destinationQuery.trim()
    if (query.length < 3) { setDebouncedDestinationQuery(''); return }
    const timer = window.setTimeout(() => setDebouncedDestinationQuery(query), 300)
    return () => window.clearTimeout(timer)
  }, [destinationQuery])
  const { data: destinationResults, isLoading: destinationSearchLoading } = useSWR<DestinationResult[]>(debouncedDestinationQuery.length >= 3 ? ['destination-search', debouncedDestinationQuery] : null, ([, query]) => searchDestination(String(query)))
  const destinationQueryReady = destinationQuery.trim() === debouncedDestinationQuery && debouncedDestinationQuery.length >= 3
  const isSearchingDestinations = destinationQuery.trim().length >= 3 && (!destinationQueryReady || destinationSearchLoading)
  const visibleDestinations = destinationQueryReady ? destinationResults ?? [] : []
  const { data: quotes, error: shippingError, isLoading, mutate } = useSWR<ShippingQuote[]>(addressReady ? ['shipping-cost', destinationLabel, postal, quoteError] : null, ([, destination]) => getShippingCost(String(destination)))
  const selectedQuote = quotes?.find(quote => quote.courier === watch('courier'))
  const total = subtotal + (selectedQuote?.cost ?? 0)
  const selectDestination = (destination: DestinationResult) => {
    setValue('destinationId', destination.id, { shouldDirty: true, shouldValidate: true })
    setValue('destinationLabel', destination.label, { shouldDirty: true, shouldValidate: true })
    setValue('courier', '', { shouldDirty: true })
    setDestinationQuery('')
    setActiveDestinationIndex(-1)
    setDestinationOpen(false)
  }
  const onSubmit = async (values: FormValues) => {
    if (!items.length) { setSubmitError('Keranjangmu masih kosong.'); return }
    if (!selectedQuote) { setSubmitError('Pilih layanan pengiriman terlebih dahulu.'); return }
    if (!paymentMethod) { setSubmitError('Pilih metode pembayaran.'); return }
    setSubmitError('')
    try {
      const payment = await createPayment(total)
      const order = { ...values, paymentMethod, shipping: selectedQuote, items: items.map(item => ({ name: item.product.name, image: item.product.images[0], size: item.size, color: item.color, quantity: item.quantity, price: item.product.price })), subtotal, total, createdAt: Date.now() }
      window.sessionStorage.setItem(`jpsco-order-${payment.paymentId}`, JSON.stringify(order))
      clearCart()
      router.push(`/pembayaran/${payment.paymentId}`)
    } catch { setSubmitError('Pesanan belum dapat dibuat. Coba lagi sebentar.') }
  }
  const showAddressError = (key: keyof FormValues) => errors[key]?.message

  return <div className="min-h-screen bg-chalk text-ink">
    <header className="border-b border-line bg-surface"><div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-8"><Link href="/" className="display text-3xl tracking-tight">JPSCO<span className="text-flare">.</span></Link><span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[.14em] text-ink/60"><LockKeyhole size={14} /> Checkout aman</span></div></header>
    <main className="mx-auto max-w-7xl px-4 pb-28 pt-8 sm:px-8 sm:pt-12 lg:pb-16">
      <Link href="/keranjang" className="mb-7 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[.1em] text-ink/65 hover:text-pitch"><ArrowLeft size={15} /> Kembali ke keranjang</Link>
      <div className="mb-8 flex flex-col gap-5 border-b border-ink pb-5 sm:flex-row sm:items-end sm:justify-between"><div><p className="mb-2 text-[10px] font-semibold uppercase tracking-[.18em] text-pitch">Belanja sebagai tamu</p><h1 className="display text-6xl leading-[.86] sm:text-8xl">Checkout</h1></div><ol aria-label="Tahapan checkout" className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-ink/55">{steps.map((step, index) => <li key={step} className="flex items-center gap-1.5"><span className="font-mono text-pitch">0{index + 1}</span>{step}</li>)}</ol></div>
      {!items.length ? <div className="border border-line bg-surface p-8 text-center"><PackageCheck className="mx-auto text-pitch" /><h2 className="display mt-3 text-3xl">Keranjangmu kosong</h2><Link href="/produk" className="mt-4 inline-block underline underline-offset-4">Lihat katalog</Link></div> : <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-8">
          <section><StepHeading number={1} title="Data penerima"/><div className="grid gap-4 sm:grid-cols-2"><Field label="Nama lengkap" error={showAddressError('name')}><input autoComplete="name" className={control} placeholder="Nama penerima" {...register('name')} aria-invalid={!!errors.name}/></Field><Field label="Nomor HP" error={showAddressError('phone')}><input autoComplete="tel" inputMode="tel" className={control} placeholder="0812 3456 7890" {...register('phone')} aria-invalid={!!errors.phone}/></Field><div className="sm:col-span-2"><Field label="Email (opsional)" error={showAddressError('email')}><input autoComplete="email" type="email" className={control} placeholder="nama@email.com" {...register('email')} aria-invalid={!!errors.email}/></Field></div></div></section>
          <section><StepHeading number={2} title="Alamat pengiriman"/><div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2 flex flex-col gap-1.5 text-sm font-medium"><label htmlFor="destination-search">Cari kota / kecamatan</label><input type="hidden" {...register('destinationId')} /><input type="hidden" {...register('destinationLabel')} /><div className="relative" onBlurCapture={event => { const nextTarget = event.relatedTarget; if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) setDestinationOpen(false) }}>
              <input id="destination-search" type="text" role="combobox" aria-autocomplete="list" aria-expanded={destinationOpen && !destinationId && destinationQuery.trim().length >= 3} aria-controls={destinationOpen && !destinationId && destinationQuery.trim().length >= 3 ? 'destination-results' : undefined} aria-activedescendant={activeDestinationIndex >= 0 ? `destination-option-${visibleDestinations[activeDestinationIndex]?.id}` : undefined} autoComplete="off" className={control} placeholder="Cari kota / kecamatan" value={destinationLabel || destinationQuery} onFocus={() => setDestinationOpen(true)} onChange={event => { setDestinationQuery(event.target.value); setValue('destinationId', '', { shouldDirty: true, shouldValidate: true }); setValue('destinationLabel', '', { shouldDirty: true, shouldValidate: true }); setValue('courier', '', { shouldDirty: true }); setActiveDestinationIndex(-1); setDestinationOpen(true) }} onKeyDown={event => { if (event.nativeEvent.isComposing || event.keyCode === 229) return; if (event.key === 'ArrowDown' && visibleDestinations.length) { event.preventDefault(); setActiveDestinationIndex(index => Math.min(index + 1, visibleDestinations.length - 1)) } else if (event.key === 'ArrowUp' && visibleDestinations.length) { event.preventDefault(); setActiveDestinationIndex(index => Math.max(index - 1, 0)) } else if (event.key === 'Enter' && destinationOpen && activeDestinationIndex >= 0 && visibleDestinations[activeDestinationIndex]) { event.preventDefault(); selectDestination(visibleDestinations[activeDestinationIndex]) } else if (event.key === 'Escape') setDestinationOpen(false) }} aria-invalid={!!errors.destinationId || !!errors.destinationLabel}/>
              {destinationOpen && !destinationId && destinationQuery.trim().length >= 3 && <div id="destination-results" className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto border border-line bg-surface shadow-lg" role={isSearchingDestinations || visibleDestinations.length === 0 ? 'status' : 'listbox'} aria-live="polite">
                {isSearchingDestinations ? <p className="flex items-center gap-2 px-3 py-3 text-sm text-ink/60"><LoaderCircle size={15} className="animate-spin"/>Mencari lokasi…</p> : visibleDestinations.length === 0 ? <p className="px-3 py-3 text-sm text-ink/60">Lokasi tidak ditemukan.</p> : visibleDestinations.map((destination, index) => <button key={destination.id} type="button" id={`destination-option-${destination.id}`} role="option" aria-selected={activeDestinationIndex === index} className={`block min-h-11 w-full px-3 py-2 text-left text-sm transition hover:bg-pitch/10 ${activeDestinationIndex === index ? 'bg-pitch/10' : ''}`} onMouseEnter={() => setActiveDestinationIndex(index)} onClick={() => selectDestination(destination)}>{destination.label}</button>)}
              </div>}
              {destinationOpen && !destinationId && destinationQuery.trim().length < 3 && <p role="status" className="mt-1.5 text-xs text-ink/55">Ketik minimal 3 karakter untuk mencari.</p>}
            </div>{(showAddressError('destinationId') ?? showAddressError('destinationLabel')) && <span role="alert" className="text-xs font-normal text-flare">{showAddressError('destinationId') ?? showAddressError('destinationLabel')}</span>}</div>
            <div className="sm:col-span-2"><Field label="Alamat lengkap" error={showAddressError('address')}><textarea rows={2} autoComplete="street-address" className={`${control} py-3`} placeholder="Nama jalan, nomor rumah, patokan" {...register('address')} aria-invalid={!!errors.address}/></Field></div>
            <Field label="RT/RW" error={showAddressError('rtRw')}><input autoComplete="off" className={control} placeholder="04/02" {...register('rtRw')} aria-invalid={!!errors.rtRw}/></Field>
            <Field label="Kode pos" error={showAddressError('postal')}><input inputMode="numeric" autoComplete="postal-code" className={control} placeholder="12345" {...register('postal')} aria-invalid={!!errors.postal}/></Field>
            <div className="sm:col-span-2"><Field label="Catatan untuk kurir (opsional)"><input className={control} placeholder="Warna pagar, jam penerimaan, dll." {...register('note')}/></Field></div>
          </div></section>
          <section><StepHeading number={3} title="Pengiriman"/><p className="mb-4 flex items-center gap-2 text-sm text-ink/60"><MapPin size={15} />{addressReady ? `${destinationLabel} · pilihan layanan untuk alamatmu` : 'Lengkapi alamat untuk melihat pilihan pengiriman.'}</p>
            {addressReady && <div className="flex flex-col gap-3">{isLoading && <div aria-label="Memuat tarif pengiriman" className="flex flex-col gap-2">{[1,2].map(item => <div key={item} className="h-[72px] animate-pulse border border-line bg-surface" />)}</div>}{(shippingError || quoteError) && <div role="alert" className="border border-flare/30 bg-surface p-4 text-sm">Tarif pengiriman belum dapat dimuat. <button type="button" className="ml-1 underline underline-offset-4" onClick={() => { setQuoteError(false); void mutate() }}>Coba lagi</button></div>}{quotes?.map(quote => <label key={quote.courier} className={`flex cursor-pointer items-center gap-3 border p-4 transition focus-within:ring-2 focus-within:ring-pitch ${watch('courier') === quote.courier ? 'border-pitch bg-pitch/5' : 'border-line bg-surface hover:border-ink/40'}`}><input type="radio" value={quote.courier} className="accent-pitch" {...register('courier')} aria-label={`${quote.courier} ${quote.service}`}/><div className="min-w-0 flex-1"><span className="font-semibold">{quote.courier}</span><span className="ml-2 text-xs text-ink/55">{quote.service}</span><p className="text-xs text-ink/55">Estimasi {quote.eta}</p></div><span className="price-number text-sm font-semibold">{formatRupiah(quote.cost)}</span></label>)}</div>}
          </section>
          <section><StepHeading number={4} title="Pembayaran"/><div className="grid gap-2 sm:grid-cols-2">{methods.map(method => <label key={method} className={`flex min-h-12 cursor-pointer items-center gap-3 border px-4 text-sm transition focus-within:ring-2 focus-within:ring-pitch ${paymentMethod === method ? 'border-pitch bg-pitch/5' : 'border-line bg-surface hover:border-ink/40'}`}><input type="radio" name="payment" value={method} checked={paymentMethod === method} onChange={() => setPaymentMethod(method)} className="accent-pitch"/>{method}{paymentMethod === method && <Check className="ml-auto text-pitch" size={16}/>}</label>)}</div></section>
          <section><StepHeading number={5} title="Ringkasan dan pembayaran"/><div className="border border-line bg-surface p-4"><div className="flex items-start justify-between gap-4 text-sm"><span className="text-ink/60">{items.reduce((sum, item) => sum + item.quantity, 0)} item · {selectedQuote?.courier ?? 'Pilih pengiriman'} · {paymentMethod || 'Pilih pembayaran'}</span><span className="price-number font-semibold">{formatRupiah(total)}</span></div><p className="mt-3 text-xs leading-5 text-ink/55">Dengan melanjutkan, kamu menyetujui detail alamat dan pesanan yang tertera.</p></div>{submitError && <p role="alert" className="mt-3 text-sm text-flare">{submitError}</p>}<button type="submit" disabled={isSubmitting || !selectedQuote} className="mt-4 flex min-h-14 w-full items-center justify-center gap-2 bg-ink px-5 text-xs font-bold uppercase tracking-[.14em] text-chalk transition hover:bg-pitch focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch disabled:cursor-not-allowed disabled:opacity-50">{isSubmitting ? <><LoaderCircle className="animate-spin" size={16}/> Memproses</> : <>Bayar Sekarang <span aria-hidden="true">→</span></>}</button><p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-ink/50"><ShieldCheck size={14}/> Pembayaran aman dan terenkripsi</p></section>
        </form>
        <aside className="sticky top-5 hidden border border-line bg-surface p-5 lg:block"><Summary items={items} subtotal={subtotal} shipping={selectedQuote} total={total}/></aside>
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface p-3 shadow-[0_-8px_24px_rgba(18,18,18,.08)] lg:hidden"><button type="button" aria-expanded={summaryOpen} onClick={() => setSummaryOpen(value => !value)} className="flex min-h-9 w-full items-center justify-between text-left"><span><span className="text-xs text-ink/60">Total pesanan</span><span className="price-number ml-3 font-bold">{formatRupiah(total)}</span></span><ChevronDown className={`transition-transform ${summaryOpen ? 'rotate-180' : ''}`} size={18}/></button>{summaryOpen && <div className="pt-3"><Summary items={items} subtotal={subtotal} shipping={selectedQuote} total={total}/></div>}</div>
      </div>}
    </main>
  </div>
}
function Summary({ items, subtotal, shipping, total }: { items: ReturnType<typeof useCart>['items']; subtotal: number; shipping?: ShippingQuote; total: number }) {
  return <><h2 className="display text-3xl">Ringkasan pesanan</h2><div className="mt-4 flex max-h-[320px] flex-col divide-y divide-line overflow-auto">{items.map(item => <div key={item.key} className="flex gap-3 py-3"><img src={item.product.images[0]} alt="" className="size-14 shrink-0 object-cover"/><div className="min-w-0 flex-1"><p className="line-clamp-2 text-sm font-semibold">{item.product.name}</p><p className="mt-1 text-xs text-ink/55">{item.size} · {item.color} · {item.quantity}x</p></div><span className="price-number text-xs font-semibold">{formatRupiah(item.product.price * item.quantity)}</span></div>)}</div><div className="mt-4 flex flex-col gap-3 border-t border-line pt-4 text-sm"><div className="flex justify-between"><span className="text-ink/60">Subtotal</span><span className="price-number">{formatRupiah(subtotal)}</span></div><div className="flex justify-between"><span className="text-ink/60">Pengiriman</span><span className="price-number">{shipping ? formatRupiah(shipping.cost) : '—'}</span></div><div className="flex justify-between border-t border-line pt-3 font-bold"><span>Total</span><span className="price-number text-lg">{formatRupiah(total)}</span></div></div></>
}
