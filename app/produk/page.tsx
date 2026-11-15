import type { Metadata } from 'next'
import { ProductCatalog } from '@/components/product-catalog'

export const metadata: Metadata = {
  title: 'Semua Produk — JPSCO',
  description: 'Jelajahi koleksi jersey, seragam anak, kit sepak bola, dan perlengkapan futsal JPSCO.',
}

export default function ProdukPage() {
  return <ProductCatalog />
}
