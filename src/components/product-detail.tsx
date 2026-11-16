'use client'

import { useMemo, useState } from 'react'
import { ArrowLeft, ArrowUpRight, Check, ChevronDown, Ruler, ShoppingBag } from 'lucide-react'
import { useCart } from '@/components/cart-context'
import { Badge, Footer, Header, Price, ProductCard, QuantityStepper, SectionHeading } from '@/components/storefront'
import { formatRupiah } from '@/shared/lib/money'
import type { Product } from '@/modules/catalog/domain/types'

function SizeChart({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<'anak' | 'dewasa'>('anak')
  const rows = tab === 'anak'
    ? [['4–5 th', '4–5 tahun', '100–110', '54–58'], ['6–7 th', '6–7 tahun', '111–120', '58–62'], ['8–9 th', '8–9 tahun', '121–130', '62–66'], ['10–11 th', '10–11 tahun', '131–140', '66–72'], ['12–13 th', '12–13 tahun', '141–150', '72–78']]
    : [['S', 'Dewasa', '155–165', '86–92'], ['M', 'Dewasa', '165–170', '92–98'], ['L', 'Dewasa', '170–175', '98–104'], ['XL', 'Dewasa', '175–180', '104–110'], ['XXL', 'Dewasa', '180–190', '110–118']]
  return <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/55 sm:items-center sm:p-5" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
    <section role="dialog" aria-modal="true" aria-labelledby="size-chart-title" className="w-full max-w-xl border border-ink bg-chalk p-5 sm:p-7">
      <div className="flex items-start justify-between"><div><p className="mb-1 text-[10px] font-semibold uppercase tracking-[.17em] text-pitch">Panduan ukuran JPSCO</p><h2 id="size-chart-title" className="display text-4xl">Tabel ukuran</h2></div><button onClick={onClose} aria-label="Tutup tabel ukuran" className="size-10 border border-line text-xl">×</button></div>
      <div className="mt-5 flex border-b border-line" role="tablist" aria-label="Kategori ukuran">{(['anak', 'dewasa'] as const).map(item => <button key={item} role="tab" aria-selected={tab === item} onClick={() => setTab(item)} className={`min-h-11 flex-1 border-b-2 text-xs font-semibold uppercase tracking-[.12em] ${tab === item ? 'border-pitch text-pitch' : 'border-transparent text-ink/55'}`}>{item === 'anak' ? 'Anak' : 'Dewasa'}</button>)}</div>
      <div className="mt-4 overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr className="border-b border-ink text-[10px] uppercase tracking-wider text-ink/60">{['Ukuran', 'Usia', 'Tinggi (cm)', 'Dada (cm)'].map(label => <th key={label} className="px-2 py-3 font-semibold">{label}</th>)}</tr></thead><tbody>{rows.map(row => <tr key={row[0]} className="border-b border-line last:border-0">{row.map((cell, index) => <td key={index} className={`px-2 py-3 ${index === 0 ? 'font-semibold' : ''}`}>{cell}</td>)}</tr>)}</tbody></table></div>
      <p className="mt-4 text-xs leading-5 text-ink/60">Ukuran dada diukur melingkar. Jika berada di antara dua ukuran, pilih ukuran yang lebih besar.</p>
    </section>
  </div>
}

export function ProductDetail({ product, relatedProducts = [] }: { product: Product; relatedProducts?: Product[] }) {
  const { addItem } = useCart()
  const colors = [...new Set(product.variants.map(variant => variant.color))]
  const [color, setColor] = useState(colors[0] ?? '')
  const variants = useMemo(() => product.variants.filter(variant => variant.color === color), [product.variants, color])
  const [size, setSize] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [imageIndex, setImageIndex] = useState(0)
  const [chartOpen, setChartOpen] = useState(false)
  const [sizeError, setSizeError] = useState(false)
  const chosen = variants.find(variant => variant.size === size)
  const availableSizes = [...new Set(product.variants.map(variant => variant.size))]
  const related = relatedProducts.filter(item => item.id !== product.id).slice(0, 4)
  const whatsappText = encodeURIComponent(`Halo JPSCO, saya ingin tanya ukuran untuk ${product.name}.`)
  const images = product.images.length ? product.images : []
  const submit = () => {
    if (!chosen || chosen.stock < 1) { setSizeError(true); return }
    addItem(product, size, color, quantity)
    setSizeError(false)
  }

  return <div className="min-h-screen bg-chalk"><Header sectionPrefix="/" />
    <main className="mx-auto max-w-[1440px] px-4 pb-24 pt-5 sm:px-8 sm:pt-8">
      <a href="/produk" className="mb-5 inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.14em] text-ink/65 hover:text-pitch"><ArrowLeft size={14} />Kembali ke katalog</a>
      <div className="grid gap-8 lg:grid-cols-[1.05fr_.95fr] lg:gap-12">
        <section aria-label="Galeri produk" className="grid gap-3 sm:grid-cols-[76px_minmax(0,1fr)] sm:gap-4">
          {images.length > 0 && <div className="order-2 flex gap-2 overflow-x-auto sm:order-1 sm:flex-col">{images.map((src, index) => <button key={`${src}-${index}`} onClick={() => setImageIndex(index)} aria-label={`Lihat gambar ${index + 1}`} aria-pressed={imageIndex === index} className={`size-[68px] shrink-0 overflow-hidden border ${imageIndex === index ? 'border-ink' : 'border-line'}`}><img src={src} alt="" className="size-full object-cover" /></button>)}</div>}
          <div className={`relative order-1 aspect-[4/5] overflow-hidden border border-line bg-surface sm:order-2 ${images.length > 0 ? '' : 'sm:col-span-2'}`} onTouchStart={event => { (event.currentTarget as HTMLDivElement).dataset.touchStart = String(event.touches[0].clientX) }} onTouchEnd={event => { const start = Number((event.currentTarget as HTMLDivElement).dataset.touchStart); const delta = event.changedTouches[0].clientX - start; if (Math.abs(delta) > 45 && images.length > 1) setImageIndex(current => (current + (delta < 0 ? 1 : images.length - 1)) % images.length) }}>
            {images[imageIndex] && <img src={images[imageIndex]} alt={product.name} className="size-full object-cover" />}
            <span className="absolute left-3 top-3 bg-chalk/90 px-2 py-1 text-[10px] font-semibold uppercase tracking-[.12em]">{product.category}</span>
            {images.length > 1 && <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5 sm:hidden">{images.map((_, index) => <button key={index} aria-label={`Gambar ${index + 1}`} onClick={() => setImageIndex(index)} className={`size-2 rounded-full ${imageIndex === index ? 'bg-ink' : 'bg-ink/30'}`} />)}</div>}
          </div>
        </section>
        <section className="lg:sticky lg:top-24 lg:self-start">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-[.17em] text-pitch">{product.category} · JPSCO</p>
          <h1 className="display max-w-2xl text-5xl leading-[.88] sm:text-6xl">{product.name}</h1>
          <div className="mt-5 flex items-center gap-3"><Price price={product.price} comparePrice={product.comparePrice} />{product.isNew && <Badge tone="pitch">Baru</Badge>}</div>
          <p className="mt-5 max-w-xl text-sm leading-6 text-ink/65">{product.description}</p>
          <div className="mt-7 border-t border-line pt-5"><div className="mb-3 flex items-center justify-between"><h2 className="text-xs font-semibold uppercase tracking-[.12em]">Warna</h2><span className="text-xs text-ink/60">{color}</span></div><div className="flex flex-wrap gap-2">{colors.map(item => <button key={item} onClick={() => { setColor(item); setSize(''); setQuantity(1) }} aria-pressed={color === item} className={`min-h-10 border px-3 text-xs ${color === item ? 'border-ink bg-ink text-chalk' : 'border-line hover:border-ink'}`}>{item}</button>)}</div></div>
          <div className="mt-6"><div className="mb-3 flex items-center justify-between"><h2 className="text-xs font-semibold uppercase tracking-[.12em]">Pilih ukuran</h2><button onClick={() => setChartOpen(true)} className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[.1em] underline underline-offset-4"><Ruler size={14} />Tabel ukuran</button></div><div className="flex flex-wrap gap-2">{availableSizes.map(item => { const variant = variants.find(entry => entry.size === item); const stock = variant?.stock ?? 0; return <button key={item} type="button" disabled={stock === 0} onClick={() => { setSize(item); setQuantity(1); setSizeError(false) }} aria-pressed={size === item} className={`relative min-h-11 min-w-14 border px-3 text-xs transition-colors ${stock === 0 ? 'cursor-not-allowed border-line bg-line/40 text-ink/30 line-through' : size === item ? 'border-ink bg-ink text-chalk' : 'border-line hover:border-ink'}`}>{item}{stock > 0 && stock <= 3 && <span className={`absolute -right-1.5 -top-2 bg-flare px-1 py-0.5 text-[9px] font-semibold text-surface ${size === item ? 'text-surface' : ''}`}>Sisa {stock}</span>}</button> })}</div>{sizeError && <p role="alert" className="mt-2 text-xs font-medium text-flare">Pilih ukuran yang tersedia sebelum menambahkan ke keranjang.</p>}</div>
          <div className="mt-6 flex items-center justify-between border-y border-line py-5"><div><p className="mb-2 text-[10px] font-semibold uppercase tracking-[.12em]">Jumlah</p><QuantityStepper value={quantity} onChange={value => setQuantity(Math.min(value, chosen?.stock ?? 1))} /></div><p className="text-right text-xs text-ink/55">{chosen ? `${chosen.stock} tersedia` : 'Pilih ukuran terlebih dahulu'}</p></div>
          <div className="mt-5 hidden sm:block"><button onClick={submit} className="flex min-h-12 w-full items-center justify-center gap-2 bg-ink px-5 text-xs font-semibold uppercase tracking-[.14em] text-chalk transition-colors hover:bg-pitch"><ShoppingBag size={16} />Tambah ke Keranjang</button></div>
          <a href={`https://wa.me/6281234567890?text=${whatsappText}`} target="_blank" rel="noreferrer" className="mt-4 inline-flex min-h-10 items-center gap-2 text-xs font-semibold uppercase tracking-[.1em] text-pitch underline underline-offset-4">Tanya ukuran via WhatsApp <ArrowUpRight size={14} /></a>
          <div className="mt-6 border-t border-line">{[['Deskripsi', product.description], ['Bahan', `${product.material}. Bahan ringan dengan sirkulasi udara yang nyaman untuk aktivitas di lapangan.`], ['Perawatan', 'Cuci dengan warna senada menggunakan air dingin. Hindari pemutih, jangan disetrika langsung pada sablon, dan jemur di tempat teduh.']].map(([title, content]) => <details key={title} className="group border-b border-line"><summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-xs font-semibold uppercase tracking-[.12em]"><span>{title}</span><ChevronDown size={15} className="transition-transform group-open:rotate-180" /></summary><p className="pb-4 text-sm leading-6 text-ink/65">{content}</p></details>)}</div>
        </section>
      </div>
      {related.length > 0 && <section className="mt-16 border-t border-ink pt-8 sm:mt-20"><SectionHeading eyebrow="Satu skuad, satu pilihan" title="Produk terkait" /><div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-4 sm:gap-x-5">{related.map((item, index) => <ProductCard key={item.id} product={item} index={index} compact />)}</div></section>}
    </main>
    <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-line bg-chalk/95 px-4 py-3 backdrop-blur sm:hidden"><div className="min-w-0"><p className="truncate text-[10px] text-ink/55">{product.name}</p><p className="price-number text-xl font-bold">{formatRupiah(product.price)}</p></div><button onClick={submit} className="inline-flex min-h-11 shrink-0 items-center gap-2 bg-ink px-4 text-[10px] font-semibold uppercase tracking-[.08em] text-chalk"><ShoppingBag size={15} />Tambah ke Keranjang</button></div>
    <Footer sectionPrefix="/" />{chartOpen && <SizeChart onClose={() => setChartOpen(false)} />}
  </div>
}
