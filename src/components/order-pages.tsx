'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import useSWR from 'swr'
import QRCode from 'qrcode'
import { z } from 'zod'
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Clock3,
  Copy,
  Headphones,
  LoaderCircle,
  LockKeyhole,
  MapPin,
  Package,
  PackageCheck,
  Truck,
} from 'lucide-react'
import { formatRupiah } from '@/shared/lib/money'
import { isValidIndonesianPhone, normalizePhone } from '@/shared/lib/phone'
import type { BuyerOrderDto } from '@/modules/checkout/contracts'

function OrderShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-chalk text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-8">
          <Link href="/" className="display text-3xl">
            JPSCO<span className="text-flare">.</span>
          </Link>
          <Link
            href="/lacak-pesanan"
            className="text-xs font-semibold uppercase tracking-[.12em] underline underline-offset-4"
          >
            Lacak pesanan
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-12">{children}</main>
    </div>
  )
}

function OrderTitle({
  eyebrow,
  title,
  detail,
}: {
  eyebrow: string
  title: string
  detail: string
}) {
  return (
    <div className="mb-8 border-b border-ink pb-5">
      <p className="mb-2 text-[10px] font-bold uppercase tracking-[.18em] text-pitch">{eyebrow}</p>
      <h1 className="display text-5xl leading-[.9] sm:text-7xl">{title}</h1>
      <p className="mt-3 text-sm text-ink/60">{detail}</p>
    </div>
  )
}

async function fetchOrderDetails(orderNumber: string, phone: string): Promise<BuyerOrderDto> {
  const normalized = normalizePhone(phone)
  const res = await fetch(
    `/api/orders/${encodeURIComponent(orderNumber)}?phone=${encodeURIComponent(normalized)}`,
  )
  const json = await res.json()
  if (!res.ok) {
    throw new Error(json?.error?.message || 'Pesanan tidak ditemukan.')
  }
  return json?.order ?? json?.data ?? json
}

async function syncOrderDetails(
  orderNumber: string,
  phone: string,
): Promise<{ order: BuyerOrderDto; throttled?: boolean; retryAfterSeconds?: number }> {
  const normalized = normalizePhone(phone)
  const res = await fetch(`/api/orders/${encodeURIComponent(orderNumber)}/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone: normalized }),
  })
  const json = await res.json()
  if (!res.ok) {
    throw new Error(json?.error?.message || 'Gagal memeriksa status pembayaran.')
  }
  return json?.data ?? json
}

export function PaymentPage() {
  const params = useParams<{ orderId: string }>()
  const orderNumber = decodeURIComponent(params.orderId || '')
  const router = useRouter()

  const [phone, setPhone] = useState('')
  const [phoneSubmitted, setPhoneSubmitted] = useState(false)
  const [verifyError, setVerifyError] = useState('')
  const [isVerifying, setIsVerifying] = useState(false)

  const [order, setOrder] = useState<BuyerOrderDto | null>(null)
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0)
  const [copied, setCopied] = useState(false)
  const [qrSvg, setQrSvg] = useState<string>('')

  const [isSyncing, setIsSyncing] = useState(false)
  const [syncMessage, setSyncMessage] = useState('')

  const handleSyncStatus = async () => {
    if (!orderNumber || !phone) return
    setIsSyncing(true)
    setSyncMessage('')
    try {
      const result = await syncOrderDetails(orderNumber, phone)
      setOrder(result.order)
      if (result.throttled) {
        setSyncMessage(
          `Pengecekan pembayaran dibatasi tiap 3 detik. Silakan coba lagi dalam ${result.retryAfterSeconds ?? 3} detik.`,
        )
      } else {
        if (['paid', 'processing', 'shipped', 'completed'].includes(result.order.status)) {
          router.push(`/pesanan/${orderNumber}`)
        } else {
          setSyncMessage(
            'Status pembayaran saat ini: ' +
              (result.order.status === 'pending_payment' ? 'Menunggu pembayaran' : result.order.status),
          )
        }
      }
    } catch (err) {
      setSyncMessage(err instanceof Error ? err.message : 'Gagal memeriksa status pembayaran.')
    } finally {
      setIsSyncing(false)
    }
  }

  // 10s auto-polling when page is open & order is pending_payment
  useEffect(() => {
    if (!orderNumber || !phoneSubmitted || !phone) return
    if (!order || order.status !== 'pending_payment') return

    const intervalId = window.setInterval(async () => {
      if (document.visibilityState === 'hidden') return

      try {
        const result = await syncOrderDetails(orderNumber, phone)
        if (result?.order) {
          setOrder(result.order)
          if (['paid', 'processing', 'shipped', 'completed'].includes(result.order.status)) {
            router.push(`/pesanan/${orderNumber}`)
          }
        }
      } catch {
        // Silent failure during background polling
      }
    }, 10_000)

    return () => window.clearInterval(intervalId)
  }, [orderNumber, phoneSubmitted, phone, order, router])

  // 1. Check for stored buyer phone credentials in sessionStorage
  useEffect(() => {
    if (!orderNumber) return

    let storedPhone = ''
    try {
      const sessionRaw = window.sessionStorage.getItem(`jpsco-order-${orderNumber}`)
      if (sessionRaw) {
        const parsed = JSON.parse(sessionRaw)
        storedPhone = parsed.phone || ''
      }
      if (!storedPhone) {
        storedPhone = window.sessionStorage.getItem('jpsco-last-order-phone') || ''
      }
    } catch {
      // Ignore sessionStorage parsing errors
    }

    if (storedPhone) {
      setPhone(storedPhone)
      setPhoneSubmitted(true)
      setIsVerifying(true)
      fetchOrderDetails(orderNumber, storedPhone)
        .then((data) => {
          setOrder(data)
          setIsVerifying(false)
        })
        .catch((err) => {
          setVerifyError(err instanceof Error ? err.message : 'Pesanan tidak ditemukan.')
          setPhoneSubmitted(false)
          setIsVerifying(false)
        })
    }
  }, [orderNumber])

  // 2. Server-synchronized countdown
  useEffect(() => {
    if (!order?.expiresAt || !order?.serverNow) return

    const targetTime = new Date(order.expiresAt).getTime()
    const serverOffset = Date.now() - new Date(order.serverNow).getTime()

    const updateRemaining = () => {
      const nowAdjusted = Date.now() - serverOffset
      const diff = Math.max(0, Math.floor((targetTime - nowAdjusted) / 1000))
      setRemainingSeconds(diff)
      return diff
    }

    updateRemaining()
    const interval = window.setInterval(() => {
      const rem = updateRemaining()
      if (rem <= 0) {
        window.clearInterval(interval)
      }
    }, 1000)

    return () => window.clearInterval(interval)
  }, [order?.expiresAt, order?.serverNow])

  // 3. Generate QR SVG via qrcode library
  useEffect(() => {
    if (order?.payment?.qrString) {
      QRCode.toString(order.payment.qrString, {
        type: 'svg',
        margin: 1,
        width: 220,
      })
        .then((svg) => setQrSvg(svg))
        .catch((err) => console.error('Failed to generate QR SVG:', err))
    }
  }, [order?.payment?.qrString])

  const handleVerifyPhone = async (e: React.FormEvent) => {
    e.preventDefault()
    setVerifyError('')

    if (!isValidIndonesianPhone(phone)) {
      setVerifyError('Masukkan nomor HP Indonesia yang valid (contoh: 081234567890).')
      return
    }

    setIsVerifying(true)
    try {
      const data = await fetchOrderDetails(orderNumber, phone)
      setOrder(data)
      setPhoneSubmitted(true)
      window.sessionStorage.setItem('jpsco-last-order-phone', phone)
      window.sessionStorage.setItem(`jpsco-order-${orderNumber}`, JSON.stringify({
        orderNumber,
        phone,
      }))
    } catch (err) {
      setVerifyError(err instanceof Error ? err.message : 'Pesanan tidak ditemukan atau nomor HP tidak sesuai.')
    } finally {
      setIsVerifying(false)
    }
  }

  const isQris = order?.payment?.method === 'qris'
  const isExpired = remainingSeconds <= 0 && Boolean(order)

  const hours = String(Math.floor(remainingSeconds / 3600)).padStart(2, '0')
  const minutes = String(Math.floor((remainingSeconds % 3600) / 60)).padStart(2, '0')
  const seconds = String(remainingSeconds % 60).padStart(2, '0')
  const timeFormatted = `${hours}:${minutes}:${seconds}`

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <OrderShell>
      <OrderTitle
        eyebrow="Satu langkah lagi"
        title="Selesaikan pembayaran"
        detail={`Nomor pesanan ${orderNumber} · Pembayaran aman melalui ${order?.payment?.method ? order.payment.method.toUpperCase() : 'metode pilihanmu'}.`}
      />

      {/* State 1: Verification Form when no sessionStorage credentials are found */}
      {!phoneSubmitted && (
        <div className="max-w-xl border border-line bg-surface p-6 sm:p-8">
          <div className="mb-4 flex items-center gap-2 text-pitch">
            <LockKeyhole size={20} />
            <h2 className="display text-2xl">Verifikasi Kepemilikan Pesanan</h2>
          </div>
          <p className="text-sm text-ink/65 mb-6">
            Demi keamanan data dan privasi pesanan, silakan masukkan nomor HP yang kamu gunakan saat checkout.
          </p>

          <form onSubmit={handleVerifyPhone} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Nomor HP Pemesan
              <input
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0812 3456 7890"
                className="min-h-12 border border-line bg-chalk px-3 font-normal outline-none focus-visible:border-pitch focus-visible:ring-2 focus-visible:ring-pitch/20"
                autoComplete="tel"
              />
            </label>

            {verifyError && (
              <p role="alert" className="text-sm text-flare">
                {verifyError}
              </p>
            )}

            <button
              type="submit"
              disabled={isVerifying}
              className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 bg-ink text-xs font-bold uppercase tracking-[.12em] text-chalk transition hover:bg-pitch focus-visible:outline-2 focus-visible:outline-pitch disabled:opacity-50"
            >
              {isVerifying ? (
                <>
                  <LoaderCircle className="animate-spin" size={16} /> Memverifikasi...
                </>
              ) : (
                'Buka Detail Pembayaran'
              )}
            </button>
          </form>

          <Link href="/checkout" className="mt-6 inline-block text-xs underline underline-offset-4 text-ink/60">
            Kembali ke checkout
          </Link>
        </div>
      )}

      {/* State 2: Verified Order Payment Screen */}
      {phoneSubmitted && order && (
        <>
          {order.paymentNeedsAttention && (
            <div className="mb-6 border-2 border-flare bg-flare/10 p-5 text-ink">
              <div className="flex items-center gap-2 font-bold text-flare">
                <AlertTriangle size={20} />
                <span>Perhatian: Pembayaran Perlu Tindak Lanjut</span>
              </div>
              <p className="mt-2 text-sm leading-relaxed">
                Pembayaran diterima setelah pesanan kedaluwarsa, hubungi JPSCO via WhatsApp agar pesanan dapat diproses secara manual atau dilakukan pengembalian dana.
              </p>
              <div className="mt-3">
                <a
                  href={`https://wa.me/6281234567890?text=${encodeURIComponent(
                    `Halo JPSCO, saya ingin konfirmasi pembayaran untuk pesanan ${order.orderNumber} yang berstatus kedaluwarsa.`,
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 bg-pitch px-4 py-2 text-xs font-bold uppercase tracking-wider text-chalk hover:opacity-90"
                >
                  Hubungi JPSCO via WhatsApp
                </a>
              </div>
            </div>
          )}

          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <section className="border border-line bg-surface p-5 sm:p-7">
            <div className="flex items-center justify-between gap-4 border-b border-line pb-4">
              <div>
                <p className="text-xs text-ink/55">Sisa waktu pembayaran</p>
                <p className="mt-1 flex items-center gap-2 font-mono text-xl font-bold">
                  <Clock3 size={18} className={isExpired ? 'text-ink/40' : 'text-flare'} />
                  {isExpired ? '00:00:00 (Kedaluwarsa)' : timeFormatted}
                </p>
              </div>
              <span
                className={`border px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.12em] ${
                  order.status === 'paid'
                    ? 'border-pitch/35 bg-pitch/5 text-pitch'
                    : isExpired
                    ? 'border-ink/20 bg-ink/5 text-ink/50'
                    : 'border-flare/35 bg-flare/5 text-flare'
                }`}
              >
                {order.status === 'paid'
                  ? 'Pembayaran Berhasil'
                  : isExpired
                  ? 'Kedaluwarsa'
                  : 'Menunggu Pembayaran'}
              </span>
            </div>

            <div className="py-7 text-center">
              {isQris ? (
                <>
                  {qrSvg ? (
                    <div
                      className="mx-auto size-52 flex items-center justify-center border-4 border-white bg-white shadow-sm p-1"
                      dangerouslySetInnerHTML={{ __html: qrSvg }}
                    />
                  ) : (
                    <div className="mx-auto size-52 flex items-center justify-center border border-line bg-chalk text-xs text-ink/40">
                      Memuat QRIS...
                    </div>
                  )}
                  <p className="mt-4 text-xs text-ink/55">
                    Pindai kode QR di atas dengan aplikasi mobile banking atau e-wallet (GoPay, OVO, Dana, BCA, dll).
                  </p>
                  <p className="mt-1 text-[11px] font-mono text-ink/45">
                    Masa berlaku QRIS: 5 menit sejak diterbitkan.
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm text-ink/55">
                    Nomor Virtual Account {order.payment?.method.replace(/^va_/, '').toUpperCase()}
                  </p>
                  <p className="price-number mt-3 break-all text-2xl font-bold tracking-[.08em] sm:text-3xl text-pitch">
                    {order.payment?.vaNumber || 'Nomor VA belum terbit'}
                  </p>
                  {order.payment?.vaNumber && (
                    <button
                      type="button"
                      onClick={() => copyToClipboard(order.payment?.vaNumber || '')}
                      className="mt-4 inline-flex min-h-10 items-center gap-2 border border-ink px-4 text-xs font-semibold uppercase tracking-[.1em] transition hover:bg-ink hover:text-chalk focus-visible:outline-2 focus-visible:outline-pitch"
                    >
                      {copied ? <Check size={15} /> : <Copy size={15} />}
                      {copied ? 'Tersalin' : 'Salin nomor VA'}
                    </button>
                  )}
                </>
              )}
            </div>

            <div className="border-t border-line pt-5">
              <h2 className="display text-2xl">Cara membayar</h2>
              <div className="mt-3 flex flex-col gap-2">
                {(isQris
                  ? [
                      'Buka aplikasi e-wallet atau mobile banking yang mendukung pembayaran QRIS.',
                      'Pilih menu pindai QR lalu arahkan kamera ke kode di atas.',
                      `Pastikan nominal transaksi sesuai (${formatRupiah(order.total)}), lalu konfirmasi.`,
                    ]
                  : [
                      `Buka aplikasi mobile banking atau kunjungi ATM ${order.payment?.method.replace(/^va_/, '').toUpperCase() || 'bank pilihan'}.`,
                      'Pilih menu Transfer ke Virtual Account dan masukkan nomor di atas.',
                      `Pastikan total pembayaran tepat ${formatRupiah(order.total)}, lalu selesaikan transaksi.`,
                    ]
                ).map((instruction, index) => (
                  <details key={instruction} className="group border border-line bg-chalk">
                    <summary className="flex cursor-pointer list-none items-center gap-3 p-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-pitch">
                      <span className="font-mono text-xs text-pitch">0{index + 1}</span>
                      <span className="flex-1">{instruction}</span>
                      <ChevronDown className="transition group-open:rotate-180" size={16} />
                    </summary>
                    <p className="px-10 pb-3 text-xs leading-5 text-ink/55">
                      Pastikan nominal transfer sesuai persis agar sistem dapat memverifikasi pembayaran secara otomatis.
                    </p>
                  </details>
                ))}
              </div>
            </div>

            {/* Sync button active in Stage 5 */}
            <div className="mt-6 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleSyncStatus}
                disabled={isSyncing || isExpired}
                className="flex min-h-12 w-full items-center justify-center gap-2 bg-pitch px-4 text-xs font-bold uppercase tracking-[.12em] text-chalk transition hover:bg-ink disabled:cursor-not-allowed disabled:bg-ink/30"
              >
                {isSyncing ? (
                  <>
                    <LoaderCircle className="animate-spin" size={16} />
                    Memeriksa Pembayaran...
                  </>
                ) : (
                  'Cek Status Pembayaran'
                )}
              </button>
              {syncMessage && (
                <p className="text-center text-xs font-medium text-ink/75">
                  {syncMessage}
                </p>
              )}
            </div>
          </section>

          <aside className="border border-line bg-surface p-5">
            <h2 className="display text-2xl">Pesananmu</h2>
            <div className="mt-3 flex flex-col divide-y divide-line">
              {order.items.map((item, index) => (
                <div key={`${item.productName}-${index}`} className="flex gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{item.productName}</p>
                    <p className="text-xs text-ink/55">
                      {item.size} · {item.color} · {item.qty}x
                    </p>
                  </div>
                  <span className="price-number text-xs">{formatRupiah(item.unitPrice * item.qty)}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-col gap-1.5 border-t border-line pt-4 text-xs text-ink/65">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="price-number font-medium">{formatRupiah(order.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>Ongkos Kirim ({order.courier.toUpperCase()})</span>
                <span className="price-number font-medium">{formatRupiah(order.shippingCost)}</span>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between text-pitch">
                  <span>Diskon Voucher</span>
                  <span className="price-number font-medium">-{formatRupiah(order.discount)}</span>
                </div>
              )}
            </div>
            <div className="mt-3 flex justify-between border-t border-line pt-3 text-sm">
              <span className="font-bold">Total Tagihan</span>
              <span className="price-number font-bold text-pitch">{formatRupiah(order.total)}</span>
            </div>
          </aside>
        </div>
        </>
      )}
    </OrderShell>
  )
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
  const id = decodeURIComponent(params.orderId || '')
  const [order, setOrder] = useState<BuyerOrderDto | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let storedPhone = ''
    try {
      const sessionRaw = window.sessionStorage.getItem(`jpsco-order-${id}`)
      if (sessionRaw) {
        storedPhone = JSON.parse(sessionRaw).phone || ''
      }
      if (!storedPhone) {
        storedPhone = window.sessionStorage.getItem('jpsco-last-order-phone') || ''
      }
    } catch {
      // Ignore
    }

    if (storedPhone) {
      fetchOrderDetails(id, storedPhone)
        .then((data) => {
          setOrder(data)
          setLoading(false)
        })
        .catch(() => {
          setLoading(false)
        })
    } else {
      setLoading(false)
    }
  }, [id])

  const activeIndex = useMemo(() => {
    if (!order) return 0
    switch (order.status) {
      case 'paid':
        return 1
      case 'processing':
        return 2
      case 'shipped':
        return 3
      case 'completed':
        return 4
      case 'pending_payment':
      default:
        return 0
    }
  }, [order])

  return (
    <OrderShell>
      <OrderTitle
        eyebrow="Pesanan berhasil dibuat"
        title="Terima kasih!"
        detail={`Nomor pesanan ${id} · ${order?.status === 'paid' ? 'Pembayaran diterima.' : 'Status pesanan siap dipantau.'}`}
      />

      {loading && (
        <div className="border border-line bg-surface p-8 text-center">
          <LoaderCircle className="mx-auto animate-spin text-pitch" size={24} />
          <p className="mt-3 text-sm text-ink/60">Memuat rincian pesanan...</p>
        </div>
      )}

      {!loading && !order && (
        <div className="border border-line bg-surface p-6">
          <p className="font-semibold">Detail pesanan tidak ditemukan di sesi ini.</p>
          <Link href="/lacak-pesanan" className="mt-3 inline-block underline underline-offset-4 text-sm">
            Lacak pesanan dengan nomor order dan nomor HP
          </Link>
        </div>
      )}

      {!loading && order && (
        <>
          {order.paymentNeedsAttention && (
            <div className="mb-6 border-2 border-flare bg-flare/10 p-5 text-ink">
              <div className="flex items-center gap-2 font-bold text-flare">
                <AlertTriangle size={20} />
                <span>Perhatian: Pembayaran Perlu Tindak Lanjut</span>
              </div>
              <p className="mt-2 text-sm leading-relaxed">
                Pembayaran diterima setelah pesanan kedaluwarsa, hubungi JPSCO via WhatsApp agar pesanan dapat diproses secara manual atau dilakukan pengembalian dana.
              </p>
              <div className="mt-3">
                <a
                  href={`https://wa.me/6281234567890?text=${encodeURIComponent(
                    `Halo JPSCO, saya ingin konfirmasi pembayaran untuk pesanan ${order.orderNumber} yang berstatus kedaluwarsa.`,
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 bg-pitch px-4 py-2 text-xs font-bold uppercase tracking-wider text-chalk hover:opacity-90"
                >
                  Hubungi JPSCO via WhatsApp
                </a>
              </div>
            </div>
          )}

          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <section className="border border-line bg-surface p-5 sm:p-7">
            <div className="flex items-start gap-4 border-b border-line pb-5">
              <span className="inline-flex size-12 shrink-0 items-center justify-center bg-pitch text-chalk">
                <Check size={24} />
              </span>
              <div>
                <h2 className="display text-3xl">Pesanan tercatat</h2>
                <p className="mt-1 text-sm text-ink/60">
                  Pembaruan pengiriman akan diinformasikan ke {order.buyerName}.
                </p>
              </div>
            </div>

            <h2 className="display mt-6 text-2xl">Status pesanan</h2>
            <ol className="mt-4 flex flex-col">
              {timeline.map((item, index) => {
                const Icon = item.icon
                const done = index <= activeIndex
                const current = index === activeIndex
                return (
                  <li key={item.title} className="relative flex gap-4 pb-6 last:pb-0">
                    <div className="relative flex flex-col items-center">
                      <span
                        className={`z-10 inline-flex size-9 items-center justify-center border ${
                          done ? 'border-pitch bg-pitch text-chalk' : 'border-line bg-chalk text-ink/35'
                        }`}
                      >
                        <Icon size={16} />
                      </span>
                      {index < timeline.length - 1 && (
                        <span
                          className={`absolute top-9 h-full w-px ${
                            index < activeIndex ? 'bg-pitch' : 'bg-line'
                          }`}
                        />
                      )}
                    </div>
                    <div className="pt-1">
                      <p className={`text-sm font-semibold ${current ? 'text-pitch' : ''}`}>
                        {item.title}
                        {current && (
                          <span className="ml-2 text-[9px] font-bold uppercase tracking-[.1em]">
                            Saat ini
                          </span>
                        )}
                      </p>
                      <p className="mt-1 text-xs text-ink/55">{item.detail}</p>
                    </div>
                  </li>
                )
              })}
            </ol>

            <div className="mt-7 border-t border-line pt-5">
              <h3 className="display text-xl">Alamat pengiriman</h3>
              <p className="mt-2 text-sm font-semibold">{order.buyerName}</p>
              <p className="mt-1 text-sm leading-6 text-ink/65">
                {order.addressLine}, {order.destinationLabel} {order.postalCode}
                {order.note && (
                  <>
                    <br />
                    Catatan: {order.note}
                  </>
                )}
              </p>
              <p className="mt-2 text-xs text-ink/55">
                {order.courier.toUpperCase()} {order.courierService}
              </p>
            </div>

            <a
              href={`https://wa.me/?text=${encodeURIComponent(`Halo JPSCO, saya ingin bertanya tentang pesanan ${id}.`)}`}
              target="_blank"
              rel="noreferrer"
              className="mt-6 inline-flex min-h-11 items-center gap-2 border border-ink px-4 text-xs font-semibold uppercase tracking-[.1em] hover:bg-ink hover:text-chalk"
            >
              <Headphones size={16} /> Bantuan via WhatsApp
            </a>
          </section>

          <aside className="border border-line bg-surface p-5">
            <h2 className="display text-2xl">Item pesanan</h2>
            <div className="mt-3 flex flex-col divide-y divide-line">
              {order.items.map((item, index) => (
                <div key={`${item.productName}-${index}`} className="flex gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{item.productName}</p>
                    <p className="text-xs text-ink/55">
                      {item.size} · {item.color} · {item.qty}x
                    </p>
                  </div>
                  <span className="price-number text-xs">{formatRupiah(item.unitPrice * item.qty)}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 flex justify-between border-t border-line pt-4 text-sm font-bold">
              <span>Total</span>
              <span className="price-number text-pitch">{formatRupiah(order.total)}</span>
            </div>
          </aside>
        </div>
        </>
      )}
    </OrderShell>
  )
}

const trackSchema = z.object({
  orderId: z.string().trim().min(5, 'Masukkan nomor pesanan.'),
  phone: z
    .string()
    .trim()
    .regex(/^(?:\+62|62|0)8[1-9][0-9]{7,11}$/, 'Masukkan nomor HP Indonesia yang valid.'),
})

export function TrackOrderPage() {
  const [orderId, setOrderId] = useState('')
  const [phone, setPhone] = useState('')
  const [error, setError] = useState('')
  const [isSearching, setIsSearching] = useState(false)
  const router = useRouter()

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const parsed = trackSchema.safeParse({ orderId, phone })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Periksa kembali data yang dimasukkan.')
      return
    }

    setError('')
    setIsSearching(true)

    try {
      const normalized = normalizePhone(phone)
      await fetchOrderDetails(orderId.trim(), normalized)

      window.sessionStorage.setItem('jpsco-last-order-phone', normalized)
      window.sessionStorage.setItem(`jpsco-order-${orderId.trim()}`, JSON.stringify({
        orderNumber: orderId.trim(),
        phone: normalized,
      }))

      router.push(`/pembayaran/${encodeURIComponent(orderId.trim())}`)
    } catch {
      setError('Pesanan tidak ditemukan. Periksa kembali nomor pesanan dan nomor HP penerima.')
    } finally {
      setIsSearching(false)
    }
  }

  return (
    <OrderShell>
      <OrderTitle
        eyebrow="Bantuan pesanan"
        title="Lacak pesanan"
        detail="Masukkan nomor order dan nomor HP penerima untuk melihat perkembangan pesananmu."
      />
      <form onSubmit={submit} className="max-w-xl border border-line bg-surface p-5 sm:p-7">
        <label className="flex flex-col gap-2 text-sm font-semibold">
          Nomor order
          <input
            value={orderId}
            onChange={(e) => setOrderId(e.target.value)}
            placeholder="Contoh: JPS-123456"
            className="min-h-12 border border-line bg-chalk px-3 font-normal outline-none focus-visible:border-pitch focus-visible:ring-2 focus-visible:ring-pitch/20"
            autoComplete="off"
          />
        </label>
        <label className="mt-4 flex flex-col gap-2 text-sm font-semibold">
          Nomor HP penerima
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="0812 3456 7890"
            inputMode="tel"
            className="min-h-12 border border-line bg-chalk px-3 font-normal outline-none focus-visible:border-pitch focus-visible:ring-2 focus-visible:ring-pitch/20"
            autoComplete="tel"
          />
        </label>
        {error && (
          <p role="alert" className="mt-3 text-sm text-flare">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={isSearching}
          className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 bg-ink text-xs font-bold uppercase tracking-[.12em] text-chalk hover:bg-pitch focus-visible:outline-2 focus-visible:outline-pitch disabled:opacity-50"
        >
          {isSearching ? (
            <>
              <LoaderCircle className="animate-spin" size={15} /> Mencari...
            </>
          ) : (
            <>
              Lacak pesanan <MapPin size={15} />
            </>
          )}
        </button>
      </form>
      <Link
        href="/produk"
        className="mt-6 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[.1em] underline underline-offset-4"
      >
        <Package size={14} /> Kembali belanja
      </Link>
    </OrderShell>
  )
}
