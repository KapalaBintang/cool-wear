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

export const initialAdminProducts: AdminProduct[] = products.map((product) => ({ ...product, variants: product.variants.map((variant) => ({ ...variant })), images: [...product.images], isActive: true }))

export const initialOrders: AdminOrder[] = [
  { id: 'JPS-260518', date: '18 Mei 2025, 10:42', buyer: 'Nadia Putri', email: 'nadia.p@example.com', phone: '0812 3456 7890', address: 'Jl. Melati No. 18, RT 04/RW 02', city: 'Bandung, Jawa Barat 40123', payment: 'Lunas', status: 'Perlu diproses', tracking: '', total: 387000, items: [{ productId: 'p01', name: 'Jersey Home Garuda Muda Kids', size: '8-9 th', color: 'Merah', quantity: 2, price: 129000, image: products[0].images[0] }, { productId: 'p03', name: 'Kit Tandang Merdeka Junior', size: '10-11 th', color: 'Putih', quantity: 1, price: 129000, image: products[2].images[0] }] },
  { id: 'JPS-260517', date: '18 Mei 2025, 09:16', buyer: 'Rizky Pratama', email: 'rizky.p@example.com', phone: '0813 1111 2233', address: 'Perumahan Griya Asri Blok C2', city: 'Jakarta Selatan, DKI Jakarta 12450', payment: 'Lunas', status: 'Diproses', tracking: '', total: 179000, items: [{ productId: 'p02', name: 'Setelan Futsal Pro Dry', size: '6-7 th', color: 'Hijau', quantity: 1, price: 179000, image: products[1].images[0] }] },
  { id: 'JPS-260516', date: '17 Mei 2025, 16:03', buyer: 'Alya Rahma', email: 'alya.r@example.com', phone: '0821 9999 0021', address: 'Jl. Kenanga Raya No. 9', city: 'Surabaya, Jawa Timur 60241', payment: 'Lunas', status: 'Dikirim', tracking: 'JNE0091827364', total: 278000, items: [{ productId: 'p05', name: 'Jersey Away Senja Junior', size: '12-13 th', color: 'Oranye', quantity: 2, price: 139000, image: products[4].images[0] }] },
  { id: 'JPS-260514', date: '16 Mei 2025, 11:28', buyer: 'Bagas Saputra', email: 'bagas.s@example.com', phone: '0857 4567 1234', address: 'Komplek Taman Puspa Kav. 7', city: 'Yogyakarta, DI Yogyakarta 55281', payment: 'Menunggu pembayaran', status: 'Perlu diproses', tracking: '', total: 99000, items: [{ productId: 'p04', name: 'Seragam Latihan Lapang Anak', size: '8-9 th', color: 'Hitam', quantity: 1, price: 99000, image: products[3].images[0] }] },
  { id: 'JPS-260512', date: '15 Mei 2025, 14:50', buyer: 'Dimas Kurnia', email: 'dimas.k@example.com', phone: '0812 8899 7700', address: 'Jl. Cendana Timur No. 34', city: 'Semarang, Jawa Tengah 50134', payment: 'Lunas', status: 'Selesai', tracking: 'SICEPAT7718293', total: 189000, items: [{ productId: 'p11', name: 'Kit Home Bintang Timur', size: 'M', color: 'Kuning', quantity: 1, price: 189000, image: products[10].images[0] }] },
  { id: 'JPS-260510', date: '14 Mei 2025, 08:31', buyer: 'Siti Azzahra', email: 'siti.a@example.com', phone: '0877 1234 5678', address: 'Gang Dahlia No. 11', city: 'Malang, Jawa Timur 65145', payment: 'Lunas', status: 'Diproses', tracking: '', total: 238000, items: [{ productId: 'p07', name: 'Jersey Futsal Garis Kota', size: 'L', color: 'Hijau', quantity: 2, price: 119000, image: products[6].images[0] }] },
]

export const initialVouchers: AdminVoucher[] = [
  { id: 'v01', code: 'MAINLAGI15', type: 'Persen', value: 15, minimum: 150000, starts: '2025-05-01', ends: '2025-06-30', quota: 100, used: 38, active: true },
  { id: 'v02', code: 'SKUAD25000', type: 'Nominal', value: 25000, minimum: 250000, starts: '2025-05-10', ends: '2025-05-31', quota: 50, used: 50, active: false },
  { id: 'v03', code: 'ANAKBOLA10', type: 'Persen', value: 10, minimum: 99000, starts: '2025-05-15', ends: '2025-07-15', quota: 200, used: 74, active: true },
]

export const revenueDays = Array.from({ length: 30 }, (_, index) => {
  const day = index + 1
  const amount = 680000 + ((day * 187391 + day * day * 5371) % 3250000)
  return { day: `${String(day).padStart(2, '0')} Mei`, amount }
})
