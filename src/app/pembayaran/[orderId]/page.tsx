import type { Metadata } from 'next'
import { PaymentPage } from '@/components/order-pages'

export const metadata: Metadata = { title: 'Pembayaran — Coolwear', description: 'Selesaikan pembayaran pesanan Coolwear.' }

export default function PembayaranPage() { return <PaymentPage /> }
