export type ProductCategory = "Seragam Anak" | "Jersey" | "Baju Sepak Bola" | "Futsal"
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

const kidsSizes = ["4-5 th", "6-7 th", "8-9 th", "10-11 th", "12-13 th"]
const adultSizes = ["S", "M", "L", "XL", "XXL"]
const image = (slug: string, ext: 'jpg' | 'svg' = 'svg') => `https://zilmjwuuoabdmesatzks.supabase.co/storage/v1/object/public/product-images/${slug}.${ext}`
const variants = (sizes: string[], color: string): ProductVariant[] => sizes.map((size, index) => ({ size, color, stock: [8, 3, 0, 9, 4][index] }))

export const products: Product[] = [
  { id: "p01", slug: "jersey-home-garuda-muda-kids", name: "Jersey Home Garuda Muda Kids", category: "Jersey", price: 129000, comparePrice: 159000, images: [image("jersey-home-garuda-muda-kids", "jpg")], variants: variants(kidsSizes, "Merah"), description: "Jersey kandang untuk dukung skuad muda di setiap pertandingan.", material: "Dry-fit ringan", isNew: true, isBestSeller: true },
  { id: "p02", slug: "setelan-futsal-pro-dry", name: "Setelan Futsal Pro Dry", category: "Futsal", price: 179000, comparePrice: null, images: [image("setelan-futsal-pro-dry", "svg")], variants: variants(kidsSizes, "Hijau"), description: "Setelan latihan yang siap menemani sesi futsal berikutnya.", material: "Polyester breathable", isNew: true, isBestSeller: false },
  { id: "p03", slug: "kit-tandang-merdeka-junior", name: "Kit Tandang Merdeka Junior", category: "Baju Sepak Bola", price: 199000, comparePrice: 229000, images: [image("kit-tandang-merdeka-junior", "jpg")], variants: variants(kidsSizes, "Putih"), description: "Satu set jersey dan celana dengan potongan nyaman untuk bergerak.", material: "Microfiber", isNew: false, isBestSeller: true },
  { id: "p04", slug: "seragam-latihan-lapang-anak", name: "Seragam Latihan Lapang Anak", category: "Seragam Anak", price: 99000, comparePrice: null, images: [image("seragam-latihan-lapang-anak", "jpg")], variants: variants(kidsSizes, "Hitam"), description: "Seragam latihan harian dengan bahan ringan dan cepat kering.", material: "Dry-fit", isNew: false, isBestSeller: true },
  { id: "p05", slug: "jersey-away-senja-junior", name: "Jersey Away Senja Junior", category: "Jersey", price: 139000, comparePrice: null, images: [image("jersey-away-senja-junior", "svg")], variants: variants(kidsSizes, "Oranye"), description: "Warna berani untuk laga tandang maupun main sore.", material: "Polyester interlock", isNew: true, isBestSeller: false },
  { id: "p06", slug: "kit-kiper-tembok-muda", name: "Kit Kiper Tembok Muda", category: "Baju Sepak Bola", price: 219000, comparePrice: 249000, images: [image("kit-kiper-tembok-muda", "svg")], variants: variants(kidsSizes, "Hijau neon"), description: "Kit kiper fleksibel untuk jaga gawang tanpa ragu.", material: "Dry-fit stretch", isNew: false, isBestSeller: false },
  { id: "p07", slug: "jersey-futsal-garis-kota", name: "Jersey Futsal Garis Kota", category: "Futsal", price: 119000, comparePrice: null, images: [image("jersey-futsal-garis-kota", "svg")], variants: variants(adultSizes, "Hijau"), description: "Jersey futsal dengan fit reguler untuk pertandingan malam.", material: "Polyester breathable", isNew: false, isBestSeller: true },
  { id: "p08", slug: "training-top-junior-01", name: "Training Top Junior 01", category: "Seragam Anak", price: 109000, comparePrice: null, images: [image("training-top-junior-01", "svg")], variants: variants(kidsSizes, "Krem"), description: "Atasan latihan serbaguna, dari pemanasan sampai peluit akhir.", material: "Dry-fit", isNew: false, isBestSeller: false },
  { id: "p09", slug: "jersey-home-klub-rantau", name: "Jersey Home Klub Rantau", category: "Jersey", price: 149000, comparePrice: 169000, images: [image("jersey-home-klub-rantau", "svg")], variants: variants(adultSizes, "Merah marun"), description: "Jersey supporter dengan detail garis klasik.", material: "Polyester interlock", isNew: false, isBestSeller: false },
  { id: "p10", slug: "celana-futsal-gerak-bebas", name: "Celana Futsal Gerak Bebas", category: "Futsal", price: 79000, comparePrice: null, images: [image("celana-futsal-gerak-bebas", "svg")], variants: variants(kidsSizes, "Hitam"), description: "Celana pendek ringan dengan ruang gerak leluasa.", material: "Polyester", isNew: false, isBestSeller: true },
  { id: "p11", slug: "kit-home-bintang-timur", name: "Kit Home Bintang Timur", category: "Baju Sepak Bola", price: 189000, comparePrice: null, images: [image("kit-home-bintang-timur", "svg")], variants: variants(kidsSizes, "Kuning"), description: "Paket jersey dan celana untuk calon bintang lapangan.", material: "Dry-fit", isNew: true, isBestSeller: false },
  { id: "p12", slug: "jersey-latihan-skuad-12", name: "Jersey Latihan Skuad 12", category: "Seragam Anak", price: 89000, comparePrice: 109000, images: [image("jersey-latihan-skuad-12", "svg")], variants: variants(adultSizes, "Putih"), description: "Jersey latihan ringan dengan nomor punggung ikonik.", material: "Polyester breathable", isNew: false, isBestSeller: false },
]

export const formatRupiah = (value: number) => `Rp${new Intl.NumberFormat("id-ID").format(value)}`
