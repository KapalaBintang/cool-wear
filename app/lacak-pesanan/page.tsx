import type { Metadata } from 'next'
import { TrackOrderPage } from '@/components/order-pages'

export const metadata: Metadata = { title: 'Lacak Pesanan — JPSCO', description: 'Lacak pesanan JPSCO dengan nomor order dan nomor HP.' }

export default function LacakPesananPage() { return <TrackOrderPage /> }
