import type { Metadata } from 'next'
import { OrderSuccessPage } from '@/components/order-pages'

export const metadata: Metadata = { title: 'Pesanan — Coolwear', description: 'Lihat status dan detail pesanan Coolwear.' }

export default function PesananPage() { return <OrderSuccessPage /> }
