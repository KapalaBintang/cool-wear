import type { Metadata } from 'next'
import { OrderSuccessPage } from '@/components/order-pages'

export const metadata: Metadata = { title: 'Pesanan — JPSCO', description: 'Lihat status dan detail pesanan JPSCO.' }

export default function PesananPage() { return <OrderSuccessPage /> }
