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
import {
  saveOrderToStorage,
  getOrderFromStorage,
  getLastPhoneFromStorage,
  getRecentOrdersFromStorage,
  type StoredOrder,
} from '@/shared/lib/order-storage'
import type { BuyerOrderDto } from '@/modules/checkout/contracts'
import { ThemeToggle } from '@/components/theme-toggle'

function OrderShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-chalk text-ink">
      <header className="border-b border-[#282C35] bg-[#111318] text-[#F5F3EE]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-8">
          <Link href="/" className="nav__logo text-[#F5F3EE]">
            <span className="mark" data-mark="ring" aria-hidden="true" />
            <span>Coolwear</span>
          </Link>
          <div className="flex items-center gap-4 sm:gap-6 text-sm font-medium">
            <Link
              href="/pesanan"
              className="text-[#F5F3EE] transition-colors hover:text-[#C6F24A]"
            >
              Pesanan saya
            </Link>
            <Link
              href="/lacak-pesanan"
              className="text-[#F5F3EE] transition-colors hover:text-[#C6F24A]"
            >
              Lacak pesanan
            </Link>
            <ThemeToggle className="size-10 border-[#282C35] bg-[#191C23] text-[#F5F3EE]" />
          </div>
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

  const isPaidStatus = (status?: string) =>
    ['paid', 'processing', 'shipped', 'completed'].includes(status || '')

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
        if (isPaidStatus(result.order.status)) {
          router.replace(`/pesanan/${encodeURIComponent(orderNumber)}`)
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

  // Auto-redirect if order is already paid at any time
  useEffect(() => {
    if (order && isPaidStatus(order.status)) {
      router.replace(`/pesanan/${encodeURIComponent(orderNumber)}`)
    }
  }, [order?.status, orderNumber, router])

  // Responsive auto-polling (4s) & immediate check on window focus / visibility change
  useEffect(() => {
    if (!orderNumber || !phoneSubmitted || !phone) return
    if (!order || order.status !== 'pending_payment') return

    let cancelled = false
    const checkSync = async () => {
      if (document.visibilityState === 'hidden') return
      try {
        const result = await syncOrderDetails(orderNumber, phone)
        if (!cancelled && result?.order) {
          setOrder(result.order)
          if (isPaidStatus(result.order.status)) {
            router.replace(`/pesanan/${encodeURIComponent(orderNumber)}`)
          }
        }
      } catch {
        // Silent failure during background polling
      }
    }

    const intervalId = window.setInterval(checkSync, 4_000)

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void checkSync()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityOrFocus)
    window.addEventListener('focus', handleVisibilityOrFocus)

    return () => {
      cancelled = true
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus)
      window.removeEventListener('focus', handleVisibilityOrFocus)
    }
  }, [orderNumber, phoneSubmitted, phone, order?.status, router])

  // 1. Check for stored buyer phone credentials in sessionStorage and localStorage
  useEffect(() => {
    if (!orderNumber) return

    const storedOrder = getOrderFromStorage(orderNumber)
    const storedPhone = storedOrder?.phone || getLastPhoneFromStorage()

    if (storedPhone) {
      setPhone(storedPhone)
      setPhoneSubmitted(true)
      setIsVerifying(true)
      fetchOrderDetails(orderNumber, storedPhone)
        .then((data) => {
          setOrder(data)
          setIsVerifying(false)
          saveOrderToStorage({
            orderNumber: data.orderNumber,
            phone: storedPhone,
            name: data.buyerName,
            email: data.buyerEmail,
            total: data.total,
            status: data.status,
          })
          if (isPaidStatus(data.status)) {
            router.replace(`/pesanan/${encodeURIComponent(orderNumber)}`)
          }
        })
        .catch((err) => {
          setVerifyError(err instanceof Error ? err.message : 'Pesanan tidak ditemukan.')
          setPhoneSubmitted(false)
          setIsVerifying(false)
        })
    }
  }, [orderNumber, router])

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
      saveOrderToStorage({
        orderNumber: data.orderNumber,
        phone,
        name: data.buyerName,
        email: data.buyerEmail,
        total: data.total,
        status: data.status,
      })
      if (isPaidStatus(data.status)) {
        router.replace(`/pesanan/${encodeURIComponent(orderNumber)}`)
        return
      }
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
          {isPaidStatus(order.status) ? (
            <div className="flex min-h-[300px] flex-col items-center justify-center border border-pitch/30 bg-surface p-8 text-center">
              <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-pitch/10 text-pitch">
                <Check size={28} />
              </div>
              <h2 className="display text-3xl font-bold">Pembayaran Berhasil!</h2>
              <p className="mt-2 text-sm text-ink/65">
                Pembayaran telah diterima oleh sistem. Mengalihkan ke rincian pesanan...
              </p>
              <div className="mt-5 flex items-center gap-2 text-xs text-pitch font-semibold">
                <LoaderCircle className="animate-spin" size={16} /> Sedang mengalihkan...
              </div>
              <Link
                href={`/pesanan/${encodeURIComponent(orderNumber)}`}
                className="mt-4 text-xs font-semibold underline underline-offset-4 text-ink/60 hover:text-pitch"
              >
                Klik di sini jika tidak beralih otomatis →
              </Link>
            </div>
          ) : (
            <>
              {order.paymentNeedsAttention && (
                <div className="mb-6 border-2 border-flare bg-flare/10 p-5 text-ink">
                  <div className="flex items-center gap-2 font-bold text-flare">
                    <AlertTriangle size={20} />
                    <span>Perhatian: Pembayaran Perlu Tindak Lanjut</span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed">
                    Pembayaran diterima setelah pesanan kedaluwarsa, hubungi Coolwear via WhatsApp agar pesanan dapat diproses secara manual atau dilakukan pengembalian dana.
                  </p>
                  <div className="mt-3">
                    <a
                      href={`https://wa.me/6281234567890?text=${encodeURIComponent(
                        `Halo Coolwear, saya ingin konfirmasi pembayaran untuk pesanan ${order.orderNumber} yang berstatus kedaluwarsa.`,
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 bg-pitch px-4 py-2 text-xs font-bold uppercase tracking-wider text-chalk hover:opacity-90"
                    >
                      Hubungi Coolwear via WhatsApp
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

            {order.payment?.paymentUrl && (
              <div className="mt-5 border border-dashed border-pitch/40 bg-pitch/5 p-4 text-center">
                <p className="text-[10px] font-bold uppercase tracking-[.14em] text-pitch">
                  Mode Pengujian Sandbox
                </p>
                <p className="mt-1 text-xs text-ink/70">
                  Untuk menguji atau mensimulasikan pembayaran lunas di Komerce Sandbox:
                </p>
                <a
                  href={order.payment.paymentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-1.5 border border-pitch bg-pitch px-4 text-xs font-bold uppercase tracking-[.1em] text-chalk transition hover:bg-ink"
                >
                  Buka Simulator Pembayaran Komerce ↗
                </a>
                <p className="mt-2 text-[10px] text-ink/45">
                  Setelah klik simulate payment di tab baru, kembali ke tab ini dan status akan otomatis terdeteksi lunas.
                </p>
              </div>
            )}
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
        </>
      )}
    </OrderShell>
  )
}

const timeline = [
  { title: 'Menunggu Pembayaran', detail: 'Pesanan dibuat, menunggu pembayaran.', icon: Clock3 },
  { title: 'Dibayar', detail: 'Pembayaran berhasil dikonfirmasi.', icon: Check },
  { title: 'Diproses', detail: 'Pesanan disiapkan oleh tim Coolwear.', icon: PackageCheck },
  { title: 'Dikirim', detail: 'Paket dalam perjalanan menuju alamatmu.', icon: Truck },
  { title: 'Selesai', detail: 'Pesanan diterima. Terima kasih!', icon: Check },
]

export function OrderSuccessPage() {
  const params = useParams<{ orderId: string }>()
  const id = decodeURIComponent(params.orderId || '')
  const [order, setOrder] = useState<BuyerOrderDto | null>(null)
  const [loading, setLoading] = useState(true)
  const [phone, setPhone] = useState('')
  const [verifyError, setVerifyError] = useState('')
  const [isVerifying, setIsVerifying] = useState(false)
  const [isSyncing, setIsSyncing] = useState(false)
  const [syncMessage, setSyncMessage] = useState('')

  useEffect(() => {
    const stored = getOrderFromStorage(id)
    const storedPhone = stored?.phone || getLastPhoneFromStorage()

    if (storedPhone) {
      setPhone(storedPhone)
      fetchOrderDetails(id, storedPhone)
        .then((data) => {
          setOrder(data)
          saveOrderToStorage({
            orderNumber: data.orderNumber,
            phone: storedPhone,
            name: data.buyerName,
            email: data.buyerEmail,
            total: data.total,
            status: data.status,
          })
          setLoading(false)
        })
        .catch(() => {
          setLoading(false)
        })
    } else {
      setLoading(false)
    }
  }, [id])

  const handleSyncStatus = async () => {
    if (!id || !phone) return
    setIsSyncing(true)
    setSyncMessage('')
    try {
      const result = await syncOrderDetails(id, phone)
      setOrder(result.order)
      saveOrderToStorage({
        orderNumber: result.order.orderNumber,
        phone,
        name: result.order.buyerName,
        email: result.order.buyerEmail,
        total: result.order.total,
        status: result.order.status,
      })
      if (['paid', 'processing', 'shipped', 'completed'].includes(result.order.status)) {
        setSyncMessage('Pembayaran berhasil dikonfirmasi!')
      } else {
        setSyncMessage(
          'Status pembayaran saat ini: ' +
            (result.order.status === 'pending_payment' ? 'Menunggu pembayaran' : result.order.status),
        )
      }
    } catch (err) {
      setSyncMessage(err instanceof Error ? err.message : 'Gagal memeriksa status pembayaran.')
    } finally {
      setIsSyncing(false)
    }
  }

  // Auto-sync when status is pending_payment (4s polling and on window visibility/focus)
  useEffect(() => {
    if (!id || !phone) return
    if (!order || order.status !== 'pending_payment') return

    let cancelled = false
    const checkSync = async () => {
      if (document.visibilityState === 'hidden') return
      try {
        const result = await syncOrderDetails(id, phone)
        if (!cancelled && result?.order) {
          setOrder(result.order)
          saveOrderToStorage({
            orderNumber: result.order.orderNumber,
            phone,
            name: result.order.buyerName,
            email: result.order.buyerEmail,
            total: result.order.total,
            status: result.order.status,
          })
        }
      } catch {
        // Silent failure during background polling
      }
    }

    const intervalId = window.setInterval(checkSync, 4_000)

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void checkSync()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityOrFocus)
    window.addEventListener('focus', handleVisibilityOrFocus)

    return () => {
      cancelled = true
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus)
      window.removeEventListener('focus', handleVisibilityOrFocus)
    }
  }, [id, phone, order?.status])

  const handleVerifyPhone = async (e: React.FormEvent) => {
    e.preventDefault()
    setVerifyError('')

    if (!isValidIndonesianPhone(phone)) {
      setVerifyError('Masukkan nomor HP Indonesia yang valid (contoh: 081234567890).')
      return
    }

    setIsVerifying(true)
    try {
      const data = await fetchOrderDetails(id, phone)
      setOrder(data)
      saveOrderToStorage({
        orderNumber: data.orderNumber,
        phone,
        name: data.buyerName,
        email: data.buyerEmail,
        total: data.total,
        status: data.status,
      })
    } catch (err) {
      setVerifyError(err instanceof Error ? err.message : 'Pesanan tidak ditemukan atau nomor HP tidak cocok.')
    } finally {
      setIsVerifying(false)
    }
  }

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

  const isPaid = order && ['paid', 'processing', 'shipped', 'completed'].includes(order.status)

  return (
    <OrderShell>
      <OrderTitle
        eyebrow="Pesanan berhasil dibuat"
        title="Terima kasih!"
        detail={`Nomor pesanan ${id} · ${isPaid ? 'Pembayaran berhasil dikonfirmasi.' : 'Pesanan menunggu pembayaran.'}`}
      />

      {loading && (
        <div className="border border-line bg-surface p-8 text-center">
          <LoaderCircle className="mx-auto animate-spin text-pitch" size={24} />
          <p className="mt-3 text-sm text-ink/60">Memuat rincian pesanan...</p>
        </div>
      )}

      {!loading && !order && (
        <div className="max-w-xl border border-line bg-surface p-6 sm:p-8">
          <div className="mb-4 flex items-center gap-2 text-pitch">
            <LockKeyhole size={20} />
            <h2 className="display text-2xl">Buka Rincian Pesanan</h2>
          </div>
          <p className="mb-6 text-sm text-ink/65">
            Nomor pesanan: <span className="font-mono font-bold text-ink">{id}</span>. Masukkan nomor HP yang kamu gunakan saat checkout untuk melihat rincian dan status pengiriman.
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
              className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 bg-pitch text-xs font-bold uppercase tracking-[.12em] text-chalk transition hover:bg-ink focus-visible:outline-2 focus-visible:outline-pitch disabled:opacity-50"
            >
              {isVerifying ? (
                <>
                  <LoaderCircle className="animate-spin" size={16} /> Membuka Pesanan...
                </>
              ) : (
                'Lihat Rincian Pesanan'
              )}
            </button>
          </form>

          <div className="mt-6 border-t border-line pt-4 text-xs">
            <Link href="/lacak-pesanan" className="underline underline-offset-4 text-ink/60 hover:text-pitch">
              ← Lacak pesanan lain
            </Link>
          </div>
        </div>
      )}

      {!loading && order && (
        <>
          {order.status === 'pending_payment' && (
            <div className="mb-6 border-2 border-[#A46B08]/40 bg-[#A46B08]/5 p-5 text-ink">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <p className="font-bold text-[#805405] flex items-center gap-2 text-sm">
                    <Clock3 size={18} />
                    <span>Menunggu Pembayaran</span>
                  </p>
                  <p className="mt-1 text-xs text-ink/70">
                    Jika kamu sudah membayar di simulator atau m-banking, klik tombol di sebelah kanan untuk memperbarui status.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleSyncStatus}
                    disabled={isSyncing}
                    className="inline-flex min-h-9 items-center justify-center gap-1.5 border border-pitch bg-pitch px-3.5 text-[10px] font-bold uppercase tracking-[.1em] text-chalk hover:bg-ink transition disabled:opacity-50"
                  >
                    {isSyncing ? (
                      <>
                        <LoaderCircle className="animate-spin" size={13} /> Memeriksa...
                      </>
                    ) : (
                      'Periksa Status Pembayaran'
                    )}
                  </button>
                  <Link
                    href={`/pembayaran/${encodeURIComponent(order.orderNumber)}`}
                    className="inline-flex min-h-9 items-center justify-center border border-line bg-surface px-3 text-[10px] font-bold uppercase tracking-[.1em] text-ink hover:border-ink transition"
                  >
                    Instruksi Bayar / VA
                  </Link>
                </div>
              </div>
              {syncMessage && (
                <p className="mt-2.5 text-xs font-medium text-pitch border-t border-line/50 pt-2">
                  {syncMessage}
                </p>
              )}
            </div>
          )}
          {order.paymentNeedsAttention && (
            <div className="mb-6 border-2 border-flare bg-flare/10 p-5 text-ink">
              <div className="flex items-center gap-2 font-bold text-flare">
                <AlertTriangle size={20} />
                <span>Perhatian: Pembayaran Perlu Tindak Lanjut</span>
              </div>
              <p className="mt-2 text-sm leading-relaxed">
                Pembayaran diterima setelah pesanan kedaluwarsa, hubungi Coolwear via WhatsApp agar pesanan dapat diproses secara manual atau dilakukan pengembalian dana.
              </p>
              <div className="mt-3">
                <a
                  href={`https://wa.me/6281234567890?text=${encodeURIComponent(
                    `Halo Coolwear, saya ingin konfirmasi pembayaran untuk pesanan ${order.orderNumber} yang berstatus kedaluwarsa.`,
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 bg-pitch px-4 py-2 text-xs font-bold uppercase tracking-wider text-chalk hover:opacity-90"
                >
                  Hubungi Coolwear via WhatsApp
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
              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-ink/65">
                <span className="font-bold uppercase text-ink">
                  {order.courier.toUpperCase()} {order.courierService}
                </span>
                <span>·</span>
                <span className="font-medium">Ongkir: {formatRupiah(order.shippingCost)}</span>
              </div>
              {order.trackingNumber && (
                <div className="mt-3 inline-flex items-center gap-2 border border-pitch/30 bg-pitch/5 px-3 py-1.5 text-xs text-pitch">
                  <span className="font-bold uppercase tracking-wider text-[10px]">Nomor Resi:</span>
                  <span className="font-mono font-bold">{order.trackingNumber}</span>
                </div>
              )}
            </div>

            <a
              href={`https://wa.me/?text=${encodeURIComponent(`Halo Coolwear, saya ingin bertanya tentang pesanan ${id}.`)}`}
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
                <div className="flex justify-between text-pitch font-medium">
                  <span>Diskon Voucher</span>
                  <span className="price-number">-{formatRupiah(order.discount)}</span>
                </div>
              )}
            </div>
            <div className="mt-3 flex justify-between border-t border-line pt-3 text-sm font-bold">
              <span>Total Tagihan</span>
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
  const [recentOrders, setRecentOrders] = useState<StoredOrder[]>([])
  const router = useRouter()

  useEffect(() => {
    const lastPhone = getLastPhoneFromStorage()
    if (lastPhone) {
      setPhone(lastPhone)
    }
    const recents = getRecentOrdersFromStorage()
    setRecentOrders(recents)
  }, [])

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
      const data = await fetchOrderDetails(orderId.trim(), normalized)

      saveOrderToStorage({
        orderNumber: data.orderNumber,
        phone: normalized,
        name: data.buyerName,
        email: data.buyerEmail,
        total: data.total,
        status: data.status,
      })

      if (['paid', 'processing', 'shipped', 'completed'].includes(data.status)) {
        router.push(`/pesanan/${encodeURIComponent(data.orderNumber)}`)
      } else {
        router.push(`/pembayaran/${encodeURIComponent(data.orderNumber)}`)
      }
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

      {recentOrders.length > 0 && (
        <div className="mt-8 max-w-xl border border-line bg-surface p-5 sm:p-7">
          <p className="text-[10px] font-bold uppercase tracking-[.15em] text-pitch mb-3">
            Pesanan Terakhir di Perangkat Ini
          </p>
          <div className="divide-y divide-line">
            {recentOrders.map((ro) => (
              <div key={ro.orderNumber} className="flex items-center justify-between py-3 text-xs">
                <div>
                  <span className="font-mono font-bold text-sm text-ink">{ro.orderNumber}</span>
                  <p className="mt-0.5 text-ink/50">
                    {ro.name ? `${ro.name} · ` : ''}
                    {ro.total ? formatRupiah(ro.total) : ''}
                  </p>
                </div>
                <Link
                  href={
                    ro.status && ['paid', 'processing', 'shipped', 'completed'].includes(ro.status)
                      ? `/pesanan/${encodeURIComponent(ro.orderNumber)}`
                      : `/pembayaran/${encodeURIComponent(ro.orderNumber)}`
                  }
                  className="inline-flex min-h-8 items-center border border-pitch bg-pitch px-3 text-[10px] font-bold uppercase tracking-[.1em] text-chalk transition hover:bg-ink"
                >
                  Lihat Status →
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      <Link
        href="/produk"
        className="mt-6 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[.1em] underline underline-offset-4"
      >
        <Package size={14} /> Kembali belanja
      </Link>
    </OrderShell>
  )
}

export function OrdersListPage() {
  const [recentOrders, setRecentOrders] = useState<StoredOrder[]>([])
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setRecentOrders(getRecentOrdersFromStorage())
    setMounted(true)
  }, [])

  return (
    <OrderShell>
      <OrderTitle
        eyebrow="Aktivitas Belanja"
        title="Pesanan Saya"
        detail="Pantau status pembayaran, proses penyiapan paket, dan pengiriman pesananmu di Coolwear."
      />

      {mounted && recentOrders.length > 0 ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            {recentOrders.map((order) => {
              const isPaid = order.status && ['paid', 'processing', 'shipped', 'completed'].includes(order.status)
              const isPending = order.status === 'pending_payment'

              return (
                <div key={order.orderNumber} className="border border-line bg-surface p-5 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-[.12em] text-ink/50">
                          Nomor Pesanan
                        </span>
                        <p className="font-mono text-base font-bold text-ink mt-0.5">
                          {order.orderNumber}
                        </p>
                      </div>
                      <span
                        className={`border px-2.5 py-1 text-[9px] font-bold uppercase tracking-[.1em] ${
                          isPaid
                            ? 'border-pitch/35 bg-pitch/5 text-pitch'
                            : isPending
                            ? 'border-flare/35 bg-flare/5 text-flare'
                            : 'border-line bg-chalk text-ink/60'
                        }`}
                      >
                        {isPaid
                          ? 'Lunas'
                          : isPending
                          ? 'Menunggu Bayar'
                          : order.status || 'Tercatat'}
                      </span>
                    </div>

                    <div className="mt-3 space-y-1.5 text-xs text-ink/65">
                      {order.name && (
                        <p>
                          Penerima: <span className="font-semibold text-ink">{order.name}</span>
                        </p>
                      )}
                      {order.total && (
                        <p>
                          Total Belanja:{' '}
                          <span className="price-number font-bold text-ink">
                            {formatRupiah(order.total)}
                          </span>
                        </p>
                      )}
                      {order.createdAt && (
                        <p className="text-[11px] text-ink/45">
                          Dibuat pada {new Date(order.createdAt).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 border-t border-line pt-3">
                    {isPending ? (
                      <>
                        <Link
                          href={`/pembayaran/${encodeURIComponent(order.orderNumber)}`}
                          className="flex-1 inline-flex min-h-10 items-center justify-center border border-pitch bg-pitch px-3 text-xs font-bold uppercase tracking-[.1em] text-chalk hover:bg-ink transition"
                        >
                          Bayar Sekarang →
                        </Link>
                        <Link
                          href={`/pesanan/${encodeURIComponent(order.orderNumber)}`}
                          className="inline-flex min-h-10 items-center justify-center border border-line bg-surface px-3 text-xs font-semibold uppercase tracking-[.1em] text-ink hover:border-ink transition"
                        >
                          Detail
                        </Link>
                      </>
                    ) : (
                      <Link
                        href={`/pesanan/${encodeURIComponent(order.orderNumber)}`}
                        className="w-full inline-flex min-h-10 items-center justify-center border border-ink bg-ink px-4 text-xs font-bold uppercase tracking-[.1em] text-chalk hover:bg-pitch hover:border-pitch transition"
                      >
                        Lihat Status &amp; Rincian Pesanan →
                      </Link>
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          <div className="border border-line bg-surface p-5 text-center sm:text-left flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-sm">Mencari pesanan dari peramban atau perangkat lain?</p>
              <p className="text-xs text-ink/55 mt-0.5">
                Gunakan fitur pencarian dengan nomor order dan nomor HP penerima.
              </p>
            </div>
            <Link
              href="/lacak-pesanan"
              className="inline-flex min-h-10 shrink-0 items-center border border-line bg-chalk px-4 text-xs font-semibold uppercase tracking-[.1em] hover:border-ink transition"
            >
              Lacak Pesanan Lain →
            </Link>
          </div>
        </div>
      ) : (
        <div className="max-w-xl border border-line bg-surface p-6 sm:p-8 text-center">
          <div className="mb-4 mx-auto flex size-14 items-center justify-center border border-line text-ink/40">
            <Package size={26} />
          </div>
          <h2 className="display text-2xl font-bold">Belum Ada Pesanan yang Tersimpan</h2>
          <p className="mt-2 text-sm text-ink/60">
            Kamu belum memiliki riwayat pesanan di peramban ini. Jika sudah pernah memesan, kamu bisa melacaknya menggunakan nomor order dan nomor HP pemesan.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/lacak-pesanan"
              className="w-full sm:w-auto inline-flex min-h-11 items-center justify-center border border-pitch bg-pitch px-5 text-xs font-bold uppercase tracking-[.12em] text-chalk hover:bg-ink transition"
            >
              Lacak Pesanan dengan No. HP →
            </Link>
            <Link
              href="/produk"
              className="w-full sm:w-auto inline-flex min-h-11 items-center justify-center border border-line bg-surface px-5 text-xs font-semibold uppercase tracking-[.12em] text-ink hover:border-ink transition"
            >
              Lihat Katalog Produk
            </Link>
          </div>
        </div>
      )}
    </OrderShell>
  )
}
