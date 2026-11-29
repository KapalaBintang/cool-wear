import { products, type Product } from '@/lib/mock-data'

export type AdminProduct = Product & { isActive: boolean }
export type AdminOrder = {
  id: string
  date: string
  buyer: string
  email: string
  phone: string
  address: string
  city: string
  payment: 'Lunas' | 'Menunggu pembayaran'
  status: 'Perlu diproses' | 'Diproses' | 'Dikirim' | 'Selesai' | 'Dibatalkan'
  tracking: string
  total: number
  items: Array<{ productId: string; name: string; size: string; color: string; quantity: number; price: number; image: string }>
}
export type AdminVoucher = {
  id: string
  code: string
  type: 'Persen' | 'Nominal'
  value: number
  minimum: number
  starts: string
  ends: string
  quota: number
  used: number
  active: boolean
}

export const initialAdminProducts: AdminProduct[] = products.map((product) => ({
  ...product,
  variants: product.variants.map((variant) => ({ ...variant })),
  images: [...product.images],
  isActive: true,
}))

export const initialOrders: AdminOrder[] = [
  {
    id: 'CW-260518',
    date: '18 Mei 2025, 10:42',
    buyer: 'Nadia Putri',
    email: 'nadia.p@example.com',
    phone: '0812 3456 7890',
    address: 'Jl. Melati No. 18, RT 04/RW 02',
    city: 'Bandung, Jawa Barat 40123',
    payment: 'Lunas',
    status: 'Perlu diproses',
    tracking: '',
    total: 527000,
    items: [
      {
        productId: 'p01',
        name: 'Kaus Oversize Heavyweight Putih',
        size: 'L',
        color: 'Putih',
        quantity: 2,
        price: 169000,
        image: products[0].images[0],
      },
      {
        productId: 'p03',
        name: 'Kaus Grafis Urban Sand',
        size: 'XL',
        color: 'Krem Pasir',
        quantity: 1,
        price: 189000,
        image: products[2].images[0],
      },
    ],
  },
  {
    id: 'CW-260517',
    date: '18 Mei 2025, 09:16',
    buyer: 'Rizky Pratama',
    email: 'rizky.p@example.com',
    phone: '0813 1111 2233',
    address: 'Perumahan Griya Asri Blok C2',
    city: 'Jakarta Selatan, DKI Jakarta 12450',
    payment: 'Lunas',
    status: 'Diproses',
    tracking: '',
    total: 389000,
    items: [
      {
        productId: 'p06',
        name: 'Jaket Bomber Taktis Terracotta',
        size: 'L',
        color: 'Terracotta',
        quantity: 1,
        price: 389000,
        image: products[5].images[0],
      },
    ],
  },
  {
    id: 'CW-260516',
    date: '17 Mei 2025, 16:03',
    buyer: 'Alya Rahma',
    email: 'alya.r@example.com',
    phone: '0821 9999 0021',
    address: 'Jl. Kenanga Raya No. 9',
    city: 'Surabaya, Jawa Timur 60241',
    payment: 'Lunas',
    status: 'Dikirim',
    tracking: 'JNE0091827364',
    total: 329000,
    items: [
      {
        productId: 'p09',
        name: 'Hoodie Heavyweight Mist Grey',
        size: 'XL',
        color: 'Abu-abu Mist',
        quantity: 1,
        price: 329000,
        image: products[8].images[0],
      },
    ],
  },
]

export const initialVouchers: AdminVoucher[] = [
  { id: 'v01', code: 'COOLWEAR15', type: 'Persen', value: 15, minimum: 200000, starts: '2025-05-01', ends: '2025-06-30', quota: 100, used: 38, active: true },
  { id: 'v02', code: 'DROP25K', type: 'Nominal', value: 25000, minimum: 300000, starts: '2025-05-10', ends: '2025-05-31', quota: 50, used: 50, active: false },
  { id: 'v03', code: 'STREET10', type: 'Persen', value: 10, minimum: 150000, starts: '2025-05-15', ends: '2025-07-15', quota: 200, used: 74, active: true },
]

export const revenueDays = Array.from({ length: 30 }, (_, index) => {
  const day = index + 1
  const amount = 680000 + ((day * 187391 + day * day * 5371) % 3250000)
  return { day: `${String(day).padStart(2, '0')} Mei`, amount }
})
