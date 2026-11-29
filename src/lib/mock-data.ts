export type ProductCategory = 'Kaus' | 'Jaket' | 'Hoodie' | 'Aksesori' | string
export type ProductVariant = { id?: string; size: string; color: string; stock: number }
export type Product = {
  id: string
  slug: string
  name: string
  category: ProductCategory
  price: number
  comparePrice: number | null
  images: string[]
  variants: ProductVariant[]
  description: string
  material: string
  isNew: boolean
  isBestSeller: boolean
}

const adultSizes = ['S', 'M', 'L', 'XL', 'XXL']
const image = (filename: string) =>
  `${process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://cgeyyrqpdfrlvkouuwzp.supabase.co'}/storage/v1/object/public/product-images/${filename}`
const variants = (sizes: string[], color: string): ProductVariant[] =>
  sizes.map((size, index) => ({ size, color, stock: [8, 5, 0, 9, 4][index] }))

export const products: Product[] = [
  {
    id: 'p01',
    slug: 'kaus-oversize-heavy-putih',
    name: 'Kaus Oversize Heavyweight Putih',
    category: 'Kaus',
    price: 169000,
    comparePrice: 199000,
    images: [image('coolwear-kaus-oversize-heavy-putih.jpg')],
    variants: variants(adultSizes, 'Putih'),
    description: 'Kaus potongan boxy dengan bahu turun (drop shoulder) dan kerah rib tebal 2,5 cm yang tidak mudah melar.',
    material: 'Katun combed 20s 240 gsm',
    isNew: true,
    isBestSeller: true,
  },
  {
    id: 'p02',
    slug: 'kaus-boxy-statement-hitam',
    name: 'Kaus Boxy Statement Hitam',
    category: 'Kaus',
    price: 179000,
    comparePrice: null,
    images: [image('coolwear-kaus-boxy-statement-hitam.jpg')],
    variants: variants(adultSizes, 'Hitam'),
    description: 'Kaus hitam pekat dengan sablon plastisol tipografi minimalis di bagian dada dan jahitan rantai ganda.',
    material: 'Katun combed 20s 240 gsm',
    isNew: true,
    isBestSeller: false,
  },
  {
    id: 'p03',
    slug: 'kaus-grafis-urban-sand',
    name: 'Kaus Grafis Urban Sand',
    category: 'Kaus',
    price: 189000,
    comparePrice: 219000,
    images: [image('coolwear-kaus-grafis-urban-sand.jpg')],
    variants: variants(adultSizes, 'Krem Pasir'),
    description: 'Kaus warna krem pasir dengan ilustrasi grafis kontras tinggi dan tekstur kain yang lembut di kulit.',
    material: 'Katun Australia 230 gsm',
    isNew: false,
    isBestSeller: true,
  },
  {
    id: 'p04',
    slug: 'kaus-street-peace-hitam',
    name: 'Kaus Street Peace Hitam',
    category: 'Kaus',
    price: 165000,
    comparePrice: null,
    images: [image('coolwear-kaus-street-peace-hitam.jpg')],
    variants: variants(adultSizes, 'Hitam'),
    description: 'Kaus kasual dengan cetakan grafis monokrom di bagian depan dan potongan rileks untuk aktivitas harian.',
    material: 'Katun combed 24s 210 gsm',
    isNew: false,
    isBestSeller: true,
  },
  {
    id: 'p05',
    slug: 'kaus-emblem-705-hitam',
    name: 'Kaus Emblem 705 Hitam',
    category: 'Kaus',
    price: 175000,
    comparePrice: null,
    images: [image('coolwear-kaus-emblem-705-hitam.jpg')],
    variants: variants(adultSizes, 'Hitam'),
    description: 'Kaus hitam edisi terbatas dengan cetak emblem angka di dada kiri dan siluet modern yang rapi.',
    material: 'Katun combed 20s 235 gsm',
    isNew: true,
    isBestSeller: false,
  },
  {
    id: 'p06',
    slug: 'jaket-bomber-taktis-terracotta',
    name: 'Jaket Bomber Taktis Terracotta',
    category: 'Jaket',
    price: 389000,
    comparePrice: 429000,
    images: [image('coolwear-jaket-bomber-taktis-terracotta.jpg')],
    variants: variants(adultSizes, 'Terracotta'),
    description: 'Jaket bomber tahan angin dengan ritsleting logam penuh, saku lengan beritsleting, dan manset rib elastis.',
    material: 'Nilon taslan & furing poliester',
    isNew: true,
    isBestSeller: true,
  },
  {
    id: 'p07',
    slug: 'jaket-field-cargo-olive',
    name: 'Jaket Field Cargo Olive',
    category: 'Jaket',
    price: 419000,
    comparePrice: null,
    images: [image('coolwear-jaket-field-cargo-olive.jpg')],
    variants: variants(adultSizes, 'Olive'),
    description: 'Jaket lapangan empat saku kargo dengan kancing depan dan potongan longgar yang mudah dipadukan sebagai outer.',
    material: 'Katun twill ripstop 310 gsm',
    isNew: false,
    isBestSeller: true,
  },
  {
    id: 'p08',
    slug: 'jaket-parka-windbreaker-khaki',
    name: 'Jaket Parka Windbreaker Khaki',
    category: 'Jaket',
    price: 449000,
    comparePrice: 489000,
    images: [image('coolwear-jaket-parka-windbreaker-khaki.jpg')],
    variants: variants(adultSizes, 'Khaki'),
    description: 'Jaket parka bertudung dengan penutup ritsleting tersembunyi dan dua saku flap besar untuk perlindungan cuaca.',
    material: 'Kanvas water-repellent',
    isNew: true,
    isBestSeller: false,
  },
  {
    id: 'p09',
    slug: 'hoodie-heavyweight-mist-grey',
    name: 'Hoodie Heavyweight Mist Grey',
    category: 'Hoodie',
    price: 329000,
    comparePrice: 369000,
    images: [image('coolwear-hoodie-heavyweight-mist-grey.jpg')],
    variants: variants(adultSizes, 'Abu-abu Mist'),
    description: 'Hoodie pullover berpotongan drop-shoulder dengan tudung dua lapis tanpa tali dan rib pinggang yang kokoh.',
    material: 'Cotton fleece 360 gsm',
    isNew: false,
    isBestSeller: true,
  },
  {
    id: 'p10',
    slug: 'crewneck-fleece-essential-putih',
    name: 'Crewneck Fleece Essential Putih',
    category: 'Hoodie',
    price: 289000,
    comparePrice: null,
    images: [image('coolwear-crewneck-fleece-essential-putih.jpg')],
    variants: variants(adultSizes, 'Putih'),
    description: 'Sweatshirt crewneck bersih tanpa grafis dengan bagian dalam brushed fleece yang hangat dan siluet santai.',
    material: 'French terry 330 gsm',
    isNew: false,
    isBestSeller: false,
  },
  {
    id: 'p11',
    slug: 'topi-trucker-mesh-monokrom',
    name: 'Topi Trucker Mesh Monokrom',
    category: 'Aksesori',
    price: 119000,
    comparePrice: 139000,
    images: [image('coolwear-topi-trucker-mesh-monokrom.jpg')],
    variants: variants(adultSizes, 'Putih'),
    description: 'Topi trucker crown tinggi dengan panel depan berstruktur dan jaring belakang untuk sirkulasi udara maksimal.',
    material: 'Poliester foam & nylon mesh',
    isNew: true,
    isBestSeller: false,
  },
  {
    id: 'p12',
    slug: 'tas-tote-kanvas-utilitas',
    name: 'Tas Tote Kanvas Utilitas',
    category: 'Aksesori',
    price: 149000,
    comparePrice: null,
    images: [image('coolwear-tas-tote-kanvas-utilitas.jpg')],
    variants: variants(adultSizes, 'Cokelat Kraft'),
    description: 'Tas tote berstruktur kotak dengan tali webbing tebal untuk membawa perangkat harian dan perlengkapan esensial.',
    material: 'Kanvas tebal 14 oz',
    isNew: false,
    isBestSeller: true,
  },
]

export const formatRupiah = (value: number) => `Rp${new Intl.NumberFormat('id-ID').format(value)}`
