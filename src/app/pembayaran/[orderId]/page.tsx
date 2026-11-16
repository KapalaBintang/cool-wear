import type { Metadata } from 'next'
import { PaymentPage } from '@/components/order-pages'

export const metadata: Metadata = { title: 'Pembayaran — JPSCO', description: 'Selesaikan pembayaran pesanan JPSCO.' }

export default function PembayaranPage() { return <PaymentPage /> }
