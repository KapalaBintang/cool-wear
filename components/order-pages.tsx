'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import useSWR from 'swr'
import { z } from 'zod'
import { Check, ChevronDown, Clock3, Copy, Headphones, MapPin, Package, PackageCheck, Truck } from 'lucide-react'
import { formatRupiah } from '@/lib/mock-data'
import { getOrder } from '@/lib/services'

type CheckoutOrder = { name: string; phone: string; email?: string; destinationId: string; destinationLabel: string; address: string; rtRw: string; postal: string; note?: string; paymentMethod: string; shipping: { courier: string; service: string; eta: string; cost: number }; items: Array<{ name: string; image: string; size: string; color: string; quantity: number; price: number }>; subtotal: number; total: number; createdAt: number; status?: string }
const orderKey = (id: string) => `jpsco-order-${id}`
function readOrder(id: string): CheckoutOrder | null {
  try { const value = window.sessionStorage.getItem(orderKey(id)); return value ? JSON.parse(value) as CheckoutOrder : null } catch { return null }
}
function saveOrder(id: string, order: CheckoutOrder) { window.sessionStorage.setItem(orderKey(id), JSON.stringify(order)) }
function OrderShell({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-chalk text-ink"><header className="border-b border-line bg-surface"><div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-8"><Link href="/" className="display text-3xl">JPSCO<span className="text-flare">.</span></Link><Link href="/lacak-pesanan" className="text-xs font-semibold uppercase tracking-[.12em] underline underline-offset-4">Lacak pesanan</Link></div></header><main className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-12">{children}</main></div>
}
function OrderTitle({ eyebrow, title, detail }: { eyebrow: string; title: string; detail: string }) {
  return <div className="mb-8 border-b border-ink pb-5"><p className="mb-2 text-[10px] font-bold uppercase tracking-[.18em] text-pitch">{eyebrow}</p><h1 className="display text-5xl leading-[.9] sm:text-7xl">{title}</h1><p className="mt-3 text-sm text-ink/60">{detail}</p></div>
}
function PaymentQr() {
  const blocks = useMemo(() => Array.from({ length: 169 }, (_, index) => ((index * 17 + Math.floor(index / 13) * 11 + 5) % 7 < 3)), [])
  const finder = (x: number, y: number) => (x < 5 && y < 5) || (x > 7 && y < 5) || (x < 5 && y > 7)
  return <div role="img" aria-label="Ilustrasi kode QRIS untuk pembayaran demo" className="grid size-44 grid-cols-13 gap-[2px] border-8 border-white bg-white p-1" style={{ gridTemplateColumns: 'repeat(13, minmax(0, 1fr))' }}>{blocks.map((active, index) => { const x = index % 13; const y = Math.floor(index / 13); const inFinder = finder(x, y); const outer = inFinder && (x % 13 === 0 || x % 13 === 4 || y % 13 === 0 || y % 13 === 4); const inner = inFinder && x % 13 >= 2 && x % 13 <= 2 && y % 13 >= 2 && y % 13 <= 2; return <span key={index} className={(outer || inner || (!inFinder && active)) ? 'bg-ink' : 'bg-white'} /> })}</div>
}

export function PaymentPage() {
  const params = useParams<{ orderId: string }>()
  const id = decodeURIComponent(params.orderId)
  const router = useRouter()
  const [order, setOrder] = useState<CheckoutOrder | null>(null)
  const [remaining, setRemaining] = useState(24 * 60 * 60)
  const [copied, setCopied] = useState(false)
  const [checking, setChecking] = useState(false)
  const isQris = order?.paymentMethod === 'QRIS'
  const va = useMemo(() => `8808${id.replace(/\D/g, '').padStart(10, '0').slice(-10)}`, [id])
  useEffect(() => { const saved = readOrder(id); setOrder(saved); if (saved) setRemaining(Math.max(0, 24 * 60 * 60 - Math.floor((Date.now() - saved.createdAt) / 1000))) }, [id])
  useEffect(() => { const timer = window.setInterval(() => setRemaining(value => Math.max(0, value - 1)), 1000); return () => window.clearInterval(timer) }, [])
  const time = `${String(Math.floor(remaining / 3600)).padStart(2, '0')}:${String(Math.floor((remaining % 3600) / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`
  const copy = async () => { try { await navigator.clipboard.writeText(isQris ? id : va); setCopied(true); window.setTimeout(() => setCopied(false), 2000) } catch { setCopied(false) } }
  const checkStatus = async () => { setChecking(true); await getOrder(id); if (order) saveOrder(id, { ...order, status: 'paid' }); router.push(`/pesanan/${encodeURIComponent(id)}`) }
  return <OrderShell><OrderTitle eyebrow="Satu langkah lagi" title="Selesaikan pembayaran" detail={`Nomor pesanan ${id} · Pembayaran aman melalui ${order?.paymentMethod ?? 'metode pilihanmu'}.`}/>
    {!order ? <div className="border border-line bg-surface p-6"><p className="font-semibold">Detail pesanan tidak ditemukan di sesi ini.</p><p className="mt-2 text-sm text-ink/60">Mulai checkout kembali atau lacak pesanan yang sudah dibuat.</p><Link href="/checkout" className="mt-4 inline-block underline underline-offset-4">Kembali ke checkout</Link></div> : <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]"><section className="border border-line bg-surface p-5 sm:p-7"><div className="flex items-center justify-between gap-4 border-b border-line pb-4"><div><p className="text-xs text-ink/55">Sisa waktu pembayaran</p><p className="mt-1 flex items-center gap-2 font-mono text-xl font-bold"><Clock3 size={18} className="text-flare"/>{time}</p></div><span className="border border-flare/35 bg-flare/5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.12em] text-flare">Menunggu pembayaran</span></div>
      <div className="py-7 text-center">{isQris ? <><div className="mx-auto w-fit"><PaymentQr/></div><p className="mt-4 text-xs text-ink/55">Pindai kode dengan aplikasi pembayaran pilihanmu</p><p className="mt-1 text-[10px] text-flare">Kode QR ilustrasi · demo saja, tidak memproses pembayaran</p></> : <><p className="text-sm text-ink/55">Nomor Virtual Account {order.paymentMethod.replace('Virtual Account · ', '')}</p><p className="price-number mt-3 break-all text-2xl font-bold tracking-[.08em] sm:text-3xl">{va}</p><button onClick={copy} className="mt-4 inline-flex min-h-10 items-center gap-2 border border-ink px-4 text-xs font-semibold uppercase tracking-[.1em] transition hover:bg-ink hover:text-chalk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch">{copied ? <Check size={15}/> : <Copy size={15}/>} {copied ? 'Tersalin' : 'Salin nomor'}</button><p className="mt-3 text-[10px] text-ink/45">Nomor pembayaran demo. Jangan transfer dana sungguhan.</p></>}</div>
      <div className="border-t border-line pt-5"><h2 className="display text-2xl">Cara membayar</h2><div className="mt-3 flex flex-col gap-2">{(isQris ? ['Buka aplikasi e-wallet atau mobile banking yang mendukung QRIS.', 'Pilih menu pindai QR lalu arahkan kamera ke kode.', 'Periksa nominal dan konfirmasi pembayaran.'] : [`Buka aplikasi atau ATM ${order.paymentMethod.replace('Virtual Account · ', '')}.`, 'Pilih menu transfer Virtual Account dan masukkan nomor di atas.', `Pastikan total pembayaran ${formatRupiah(order.total)}, lalu konfirmasi.`]).map((instruction, index) => <details key={instruction} className="group border border-line bg-chalk"><summary className="flex cursor-pointer list-none items-center gap-3 p-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-pitch"><span className="font-mono text-xs text-pitch">0{index + 1}</span><span className="flex-1">{instruction}</span><ChevronDown className="transition group-open:rotate-180" size={16}/></summary><p className="px-10 pb-3 text-xs leading-5 text-ink/55">Ikuti petunjuk di aplikasi bank atau pembayaranmu. Instruksi ini hanya simulasi untuk prototipe.</p></details>)}</div></div>
      <button onClick={checkStatus} disabled={checking} className="mt-6 flex min-h-12 w-full items-center justify-center gap-2 bg-ink px-4 text-xs font-bold uppercase tracking-[.12em] text-chalk transition hover:bg-pitch focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch disabled:opacity-50">{checking ? 'Mengecek…' : 'Cek status pembayaran'} <Check size={16}/></button><p className="mt-2 text-center text-[10px] text-ink/45">Status pembayaran pada pengalaman demo akan ditandai sebagai dibayar.</p>
      </section><aside className="border border-line bg-surface p-5"><h2 className="display text-2xl">Pesananmu</h2><div className="mt-3 flex flex-col divide-y divide-line">{order.items.map((item, index) => <div key={`${item.name}-${index}`} className="flex gap-3 py-3"><img src={item.image} alt="" className="size-14 object-cover"/><div className="min-w-0 flex-1"><p className="text-sm font-semibold">{item.name}</p><p className="text-xs text-ink/55">{item.size} · {item.quantity}x</p></div><span className="price-number text-xs">{formatRupiah(item.price * item.quantity)}</span></div>)}</div><div className="mt-4 flex justify-between border-t border-line pt-4 text-sm"><span>Total</span><span className="price-number font-bold">{formatRupiah(order.total)}</span></div></aside></div>}
  </OrderShell>
}

const timeline = [
  { title: 'Menunggu Pembayaran', detail: 'Pesanan dibuat, menunggu pembayaran.', icon: Clock3 },
  { title: 'Dibayar', detail: 'Pembayaran berhasil dikonfirmasi.', icon: Check },
  { title: 'Diproses', detail: 'Pesanan disiapkan oleh tim JPSCO.', icon: PackageCheck },
  { title: 'Dikirim', detail: 'Paket dalam perjalanan menuju alamatmu.', icon: Truck },
  { title: 'Selesai', detail: 'Pesanan diterima. Terima kasih!', icon: Check },
]
export function OrderSuccessPage() {
  const params = useParams<{ orderId: string }>()
  const id = decodeURIComponent(params.orderId)
  const { data: remoteOrder } = useSWR(['order', id], () => getOrder(id))
  const [order, setOrder] = useState<CheckoutOrder | null>(null)
  useEffect(() => { setOrder(readOrder(id)) }, [id])
  const active = order?.status === 'paid' ? 1 : Math.max(0, timeline.findIndex(item => item.title === remoteOrder?.status))
  const tracking = remoteOrder?.trackingNumber ?? 'JPSCO-TRK-482910'
  return <OrderShell><OrderTitle eyebrow="Pesanan berhasil dibuat" title="Terima kasih!" detail={`Nomor pesanan ${id} · ${order?.status === 'paid' ? 'Pembayaran diterima.' : 'Status pesanan siap dipantau.'}`}/>
    {!order ? <div className="border border-line bg-surface p-6"><p className="font-semibold">Detail pesanan tidak ditemukan di sesi ini.</p><Link href="/lacak-pesanan" className="mt-3 inline-block underline underline-offset-4">Lacak pesanan</Link></div> : <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]"><section className="border border-line bg-surface p-5 sm:p-7"><div className="flex items-start gap-4 border-b border-line pb-5"><span className="inline-flex size-12 shrink-0 items-center justify-center bg-pitch text-chalk"><Check size={24}/></span><div><h2 className="display text-3xl">Pesanan tercatat</h2><p className="mt-1 text-sm text-ink/60">Kami akan mengirimkan pembaruan ke {order.phone}.</p></div></div><h2 className="display mt-6 text-2xl">Status pesanan</h2><ol className="mt-4 flex flex-col">{timeline.map((item, index) => { const Icon = item.icon; const done = index <= active; const current = index === active; return <li key={item.title} className="relative flex gap-4 pb-6 last:pb-0"><div className="relative flex flex-col items-center"><span className={`z-10 inline-flex size-9 items-center justify-center border ${done ? 'border-pitch bg-pitch text-chalk' : 'border-line bg-chalk text-ink/35'}`}><Icon size={16}/></span>{index < timeline.length - 1 && <span className={`absolute top-9 h-full w-px ${index < active ? 'bg-pitch' : 'bg-line'}`}/>}</div><div className="pt-1"><p className={`text-sm font-semibold ${current ? 'text-pitch' : ''}`}>{item.title}{current && <span className="ml-2 text-[9px] font-bold uppercase tracking-[.1em]">Saat ini</span>}</p><p className="mt-1 text-xs text-ink/55">{item.detail}</p>{item.title === 'Dikirim' && index <= active && <p className="mt-2 font-mono text-sm font-semibold">No. resi: {tracking}</p>}</div></li>})}</ol>
        <div className="mt-7 border-t border-line pt-5"><h3 className="display text-xl">Alamat pengiriman</h3><p className="mt-2 text-sm font-semibold">{order.name} · {order.phone}</p><p className="mt-1 text-sm leading-6 text-ink/65">{order.address}, RT/RW {order.rtRw}, {order.destinationLabel} {order.postal}{order.note && <><br/>{order.note}</>}</p><p className="mt-2 text-xs text-ink/55">{order.shipping.courier} {order.shipping.service} · {order.shipping.eta}</p></div>
        <a href={`https://wa.me/?text=${encodeURIComponent(`Halo JPSCO, saya ingin bertanya tentang pesanan ${id}.`)}`} target="_blank" rel="noreferrer" className="mt-6 inline-flex min-h-11 items-center gap-2 border border-ink px-4 text-xs font-semibold uppercase tracking-[.1em] hover:bg-ink hover:text-chalk"><Headphones size={16}/> Bantuan via WhatsApp</a>
      </section><aside className="border border-line bg-surface p-5"><h2 className="display text-2xl">Item pesanan</h2><div className="mt-3 flex flex-col divide-y divide-line">{order.items.map((item, index) => <div key={`${item.name}-${index}`} className="flex gap-3 py-3"><img src={item.image} alt="" className="size-14 object-cover"/><div className="min-w-0 flex-1"><p className="text-sm font-semibold">{item.name}</p><p className="text-xs text-ink/55">{item.size} · {item.color} · {item.quantity}x</p></div><span className="price-number text-xs">{formatRupiah(item.price * item.quantity)}</span></div>)}</div><div className="mt-4 flex justify-between border-t border-line pt-4 text-sm"><span>Total</span><span className="price-number font-bold">{formatRupiah(order.total)}</span></div></aside></div>}
  </OrderShell>
}

const trackSchema = z.object({ orderId: z.string().trim().min(5, 'Masukkan nomor pesanan.'), phone: z.string().trim().regex(/^(?:\+62|62|0)8[1-9][0-9]{7,11}$/, 'Masukkan nomor HP Indonesia yang valid.') })
export function TrackOrderPage() {
  const [orderId, setOrderId] = useState('')
  const [phone, setPhone] = useState('')
  const [error, setError] = useState('')
  const router = useRouter()
  const submit = (event: React.FormEvent<HTMLFormElement>) => { event.preventDefault(); const parsed = trackSchema.safeParse({ orderId, phone }); if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Periksa kembali data yang dimasukkan.'); return } const order = readOrder(orderId.trim()); if (!order || order.phone.replace(/\D/g, '').slice(-10) !== phone.replace(/\D/g, '').slice(-10)) { setError('Pesanan tidak ditemukan. Periksa nomor pesanan dan nomor HP.'); return } setError(''); router.push(`/pesanan/${encodeURIComponent(orderId.trim())}`) }
  return <OrderShell><OrderTitle eyebrow="Bantuan pesanan" title="Lacak pesanan" detail="Masukkan nomor order dan nomor HP penerima untuk melihat perkembangan pesananmu."/><form onSubmit={submit} className="max-w-xl border border-line bg-surface p-5 sm:p-7"><label className="flex flex-col gap-2 text-sm font-semibold">Nomor order<input value={orderId} onChange={event => setOrderId(event.target.value)} placeholder="Contoh: JPS-123456" className="min-h-12 border border-line bg-chalk px-3 font-normal outline-none focus-visible:border-pitch focus-visible:ring-2 focus-visible:ring-pitch/20" autoComplete="off"/></label><label className="mt-4 flex flex-col gap-2 text-sm font-semibold">Nomor HP penerima<input value={phone} onChange={event => setPhone(event.target.value)} placeholder="0812 3456 7890" inputMode="tel" className="min-h-12 border border-line bg-chalk px-3 font-normal outline-none focus-visible:border-pitch focus-visible:ring-2 focus-visible:ring-pitch/20" autoComplete="tel"/></label>{error && <p role="alert" className="mt-3 text-sm text-flare">{error}</p>}<button type="submit" className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 bg-ink text-xs font-bold uppercase tracking-[.12em] text-chalk hover:bg-pitch focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch">Lacak pesanan <MapPin size={15}/></button><p className="mt-3 text-xs leading-5 text-ink/55">Pencarian demo hanya menemukan pesanan yang dibuat di tab browser ini.</p></form><Link href="/produk" className="mt-6 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[.1em] underline underline-offset-4"><Package size={14}/> Kembali belanja</Link></OrderShell>
}
