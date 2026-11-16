import type { Metadata } from 'next'
import { CheckoutFlow } from '@/components/checkout-flow'

export const metadata: Metadata = { title: 'Checkout — JPSCO', description: 'Checkout aman untuk pesanan JPSCO.' }

export default function CheckoutPage() { return <CheckoutFlow /> }
