'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowDownRight, ArrowRight, ArrowUpRight, Menu, Receipt, Search, ShoppingBag, X } from 'lucide-react'
import { ThemeToggle } from '@/components/theme-toggle'
import { formatRupiah } from '@/shared/lib/money'
import type { Product, Category } from '@/modules/catalog/domain/types'
import { useCart } from '@/components/cart-context'

export function Button({ children, className = '', onClick, type = 'button' }: { children: React.ReactNode; className?: string; onClick?: () => void; type?: 'button' | 'submit' }) {
  return <button type={type} onClick={onClick} className={`inline-flex min-h-11 items-center justify-center gap-2 border border-ink bg-ink px-5 py-3 text-xs font-semibold uppercase tracking-[.12em] text-chalk transition-colors duration-150 hover:bg-pitch ${className}`}>{children}</button>
}

export function Badge({ children, tone = 'ink' }: { children: React.ReactNode; tone?: 'ink' | 'flare' | 'pitch' }) {
  return <span className={`inline-flex items-center border px-2 py-1 text-[10px] font-semibold uppercase tracking-[.12em] ${tone === 'flare' ? 'border-flare bg-flare text-surface' : tone === 'pitch' ? 'border-pitch bg-pitch text-chalk' : 'border-ink bg-ink text-chalk'}`}>{children}</span>
}

export function Price({ price, comparePrice }: { price: number; comparePrice: number | null }) {
  const discount = comparePrice ? Math.round((1 - price / comparePrice) * 100) : 0
  return <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1"><span className="price-number text-[22px] font-bold leading-none">{formatRupiah(price)}</span>{comparePrice && <><span className="price-number text-sm text-ink/50 line-through">{formatRupiah(comparePrice)}</span><Badge tone="flare">-{discount}%</Badge></>}</div>
}

export function SizeSelector({ sizes, value, onChange }: { sizes: string[]; value: string; onChange: (size: string) => void }) {
  return <div className="flex flex-wrap gap-1.5" aria-label="Pilih ukuran">{sizes.map(size => <button key={size} type="button" onClick={() => onChange(size)} aria-pressed={value === size} className={`min-h-9 border px-2.5 text-xs transition-colors ${value === size ? 'border-ink bg-ink text-chalk' : 'border-line bg-surface hover:border-ink'}`}>{size}</button>)}</div>
}

export function QuantityStepper({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return <div className="inline-flex h-10 items-center border border-line"><button aria-label="Kurangi jumlah" className="size-10" onClick={() => onChange(Math.max(1, value - 1))}>−</button><span className="price-number w-7 text-center">{value}</span><button aria-label="Tambah jumlah" className="size-10" onClick={() => onChange(value + 1)}>+</button></div>
}

export function SectionHeading({ eyebrow, title, action }: { eyebrow: string; title: string; action?: string }) {
  return <div className="mb-6 flex items-end justify-between border-b border-ink pb-3"><div><p className="mb-1 text-[10px] font-semibold uppercase tracking-[.18em] text-pitch">{eyebrow}</p><h2 className="display text-4xl leading-[.9] sm:text-5xl">{title}</h2></div>{action && <a href="/produk" className="hidden items-center gap-2 text-xs font-semibold uppercase tracking-wider sm:flex">{action}<ArrowUpRight size={15} strokeWidth={1.5} /></a>}</div>
}

export function ProductCard({ product, index, onAdd, compact = false }: { product: Product; index: number; onAdd?: (size: string) => void; compact?: boolean }) {
  const [selectedSize, setSelectedSize] = useState(product.variants[0]?.size ?? '')
  const isSoldOut = product.variants.length === 0 || product.variants.every(variant => variant.stock <= 0)
  const productNumber = index + 1
  const hasAlternateImage = Boolean(product.images[1])
  return <article className="min-w-0">
    <a href={`/produk/${product.slug}`} className="relative block overflow-hidden border border-line bg-surface">
      <div className="group relative aspect-[4/5] overflow-hidden bg-line">
        <img src={product.images[0]} alt={`Pratinjau ${product.name}`} className={`absolute inset-0 h-full w-full object-cover ${hasAlternateImage ? 'transition-opacity duration-150 group-hover:opacity-0' : ''}`} />
        {hasAlternateImage && <img src={product.images[1]} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-150 group-hover:opacity-100" />}
      </div>
      <span className="absolute left-2 top-2 bg-chalk/90 px-1.5 py-1 font-display text-xs font-bold tabular-nums">No. {String(productNumber).padStart(2, '0')}</span>
      {isSoldOut && <span className="absolute inset-0 flex items-center justify-center bg-ink/55"><span className="border border-chalk px-4 py-2 text-xs font-semibold uppercase tracking-[.16em] text-chalk">Habis</span></span>}
    </a>
    <div className="flex min-h-[94px] flex-col gap-2 border-b border-line py-3">
      <p className="text-[10px] font-semibold uppercase tracking-[.14em] text-ink/55">{product.category}</p>
      <h3 className="min-h-10 text-[15px] font-semibold leading-5">{product.name}</h3>
      <Price price={product.price} comparePrice={product.comparePrice} />
      {!compact && <>
        <SizeSelector sizes={product.variants.map(item => item.size)} value={selectedSize} onChange={setSelectedSize} />
        <div className="mt-1 flex items-center justify-between gap-2"><span className="text-[10px] uppercase tracking-wider text-ink/60">Pilih ukuran</span><button onClick={() => onAdd?.(selectedSize)} disabled={isSoldOut} aria-label={`Tambah ${product.name}, ukuran ${selectedSize}, ke keranjang`} className="inline-flex min-h-9 items-center gap-1 border border-pitch px-2.5 text-[10px] font-semibold uppercase tracking-wider text-pitch transition-colors hover:bg-pitch hover:text-chalk disabled:cursor-not-allowed disabled:opacity-40">Tambah <ArrowDownRight size={13} /></button></div>
      </>}
    </div>
  </article>
}

export function Header({ sectionPrefix = '' }: { cartCount?: number; sectionPrefix?: string }) {
  const [searchOpen, setSearchOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const { count: cartCount } = useCart()
  return <>
    <div className="bg-pitch px-4 py-2 text-center text-[10px] font-medium uppercase tracking-[.16em] text-chalk">Kirim ke seluruh Indonesia · Jersey &amp; perlengkapan skuad muda</div>
    <header className="sticky top-0 z-20 border-b border-line bg-chalk">
      <div className="mx-auto flex h-[68px] max-w-[1440px] items-center justify-between px-4 sm:px-8">
        <button className="mr-3 inline-flex size-10 items-center justify-center md:hidden" aria-label={menuOpen ? 'Tutup menu' : 'Buka menu'} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X /> : <Menu />}</button>
        <a href={sectionPrefix ? '/' : '#atas'} className="display text-[36px] leading-none tracking-[-.055em]">JPSCO<span className="text-flare">.</span></a>
        <nav className="hidden items-center gap-7 md:flex">
          <Link href="/produk" className="text-xs font-semibold uppercase tracking-[.12em] hover:text-pitch">Koleksi</Link>
          <a href="/#pilihan" className="text-xs font-semibold uppercase tracking-[.12em] hover:text-pitch">Pilihan pekan ini</a>
          <a href="/#tentang" className="text-xs font-semibold uppercase tracking-[.12em] hover:text-pitch">Tentang kami</a>
          <Link href="/pesanan" className="text-xs font-semibold uppercase tracking-[.12em] text-pitch hover:underline underline-offset-4">Pesanan Saya</Link>
        </nav>
        <div className="flex items-center gap-1 sm:gap-3">
          <a href="https://wa.me/6281234567890" className="hidden text-[10px] font-semibold uppercase tracking-[.12em] sm:block">WhatsApp ↗</a>
          <ThemeToggle />
          <Link
            href="/pesanan"
            aria-label="Lihat pesanan saya"
            title="Pesanan Saya"
            className="inline-flex size-10 items-center justify-center hover:text-pitch"
          >
            <Receipt size={19} strokeWidth={1.5} />
          </Link>
          <button aria-label="Cari produk" onClick={() => setSearchOpen(!searchOpen)} className="inline-flex size-10 items-center justify-center">
            <Search size={19} strokeWidth={1.5} />
          </button>
          <Link href="/keranjang" aria-label={`Buka halaman keranjang, ${cartCount} barang`} className="relative inline-flex size-10 items-center justify-center">
            <ShoppingBag size={19} strokeWidth={1.5} />
            {cartCount > 0 && <span className="absolute right-0 top-0 flex size-[17px] items-center justify-center bg-flare text-[10px] font-semibold text-surface">{cartCount}</span>}
          </Link>
        </div>
      </div>
      {menuOpen && (
        <nav className="grid border-t border-line bg-chalk px-5 py-4 md:hidden">
          <Link className="border-b border-line py-3 text-sm font-semibold uppercase" href="/produk" onClick={() => setMenuOpen(false)}>Koleksi</Link>
          <a className="border-b border-line py-3 text-sm font-semibold uppercase" href="/#pilihan" onClick={() => setMenuOpen(false)}>Pilihan pekan ini</a>
          <a className="border-b border-line py-3 text-sm font-semibold uppercase" href="/#tentang" onClick={() => setMenuOpen(false)}>Tentang kami</a>
          <Link className="py-3 text-sm font-semibold uppercase text-pitch flex items-center justify-between" href="/pesanan" onClick={() => setMenuOpen(false)}>
            <span>Pesanan Saya</span>
            <Receipt size={16} />
          </Link>
        </nav>
      )}
      {searchOpen && <div className="border-t border-line px-4 py-3"><label className="mx-auto flex max-w-3xl items-center gap-3"><Search size={17} /><span className="sr-only">Cari produk</span><input autoFocus placeholder="Cari jersey, ukuran, atau skuad..." className="w-full bg-transparent text-sm outline-none placeholder:text-ink/45" /></label></div>}
    </header>
  </>
}

export function Footer({ sectionPrefix = '' }: { sectionPrefix?: string }) {
  return <footer id="tentang" className="bg-ink text-chalk"><div className="mx-auto grid max-w-[1440px] gap-10 px-5 py-12 sm:grid-cols-2 sm:px-8 lg:grid-cols-4 lg:py-16"><div className="sm:col-span-2"><a href={sectionPrefix ? '/' : '#atas'} className="display text-5xl">JPSCO<span className="text-flare">.</span></a><p className="mt-3 max-w-sm text-sm leading-6 text-chalk/70">Perlengkapan hari pertandingan untuk generasi lapangan berikutnya. Dibuat untuk main, bukan cuma gaya.</p></div><div><p className="mb-4 text-[10px] font-semibold uppercase tracking-[.18em] text-chalk/50">Jelajahi</p><div className="flex flex-col gap-2 text-sm"><a href={`${sectionPrefix}#koleksi`}>Semua koleksi</a><a href={`${sectionPrefix}#pilihan`}>Terlaris</a><Link href="/pesanan">Pesanan Saya</Link><Link href="/lacak-pesanan">Lacak Pesanan</Link><a href={`${sectionPrefix}#tentang`}>Cerita JPSCO</a></div></div><div><p className="mb-4 text-[10px] font-semibold uppercase tracking-[.18em] text-chalk/50">Hubungi kami</p><div className="flex flex-col gap-2 text-sm"><a href="https://wa.me/6281234567890">WhatsApp toko ↗</a><a href="mailto:halo@jpsco.id">halo@jpsco.id</a></div></div></div><div className="border-t border-chalk/20 px-5 py-4 text-[10px] uppercase tracking-[.14em] text-chalk/50 sm:px-8"><div className="mx-auto flex max-w-[1440px] justify-between"><span>© 2025 JPSCO · Main bareng.</span><span>Dirancang untuk lapangan.</span></div></div></footer>
}

export function Storefront({
  initialProducts = [],
  initialCategories = [],
}: {
  initialProducts?: Product[]
  initialCategories?: Category[]
}) {
  const { addItem } = useCart()
  const [filter, setFilter] = useState('Semua')
  const [query, setQuery] = useState('')
  const categories = initialCategories.length > 0
    ? ['Semua', ...initialCategories.map((c) => c.name)]
    : ['Semua', 'Seragam Anak', 'Jersey', 'Baju Sepak Bola', 'Futsal']

  const shownProducts = useMemo(
    () =>
      initialProducts.filter(
        (product) =>
          (filter === 'Semua' || product.category === filter) &&
          product.name.toLowerCase().includes(query.toLowerCase())
      ),
    [initialProducts, filter, query]
  )
  const heroProduct = initialProducts[0]

  return (
    <div id="atas" className="min-h-screen">
      <Header />
      <main>
        <section className="mx-auto grid max-w-[1440px] grid-cols-1 border-b border-ink md:grid-cols-[1.05fr_.95fr]">
          <div className="relative flex min-h-[460px] flex-col justify-between overflow-hidden bg-pitch px-5 py-8 text-chalk sm:min-h-[540px] sm:px-10 sm:py-10 lg:min-h-[620px] lg:px-14">
            <span className="hero-reveal text-[10px] font-semibold uppercase tracking-[.2em] text-chalk/65">Katalog lapangan · Edisi 01 / 25</span>
            <span aria-hidden="true" className="pointer-events-none absolute -right-4 top-12 display select-none text-[280px] leading-none text-chalk/[.055] sm:text-[390px]">01</span>
            <div className="relative z-10 max-w-[650px]"><p className="hero-reveal mb-4 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.2em]"><span className="h-px w-8 bg-flare" />Dibuat untuk yang terus bergerak</p><h1 className="hero-reveal display max-w-[600px] text-[clamp(4rem,12vw,9rem)] leading-[.78]">Mainnya<br />serius.<br /><span className="text-chalk/60">Gayanya</span><br /><span className="text-flare">bebas.</span></h1><p className="hero-reveal mt-6 max-w-sm text-sm leading-6 text-chalk/75 sm:text-base">Jersey dan perlengkapan bola anak yang siap nemenin setiap menit di lapangan.</p><a href="#koleksi" className="hero-reveal mt-7 inline-flex min-h-12 items-center gap-4 bg-flare px-5 text-xs font-semibold uppercase tracking-[.14em] text-surface transition-colors hover:bg-surface hover:text-ink">Lihat koleksi <ArrowRight size={16} /></a></div>
            <div className="relative z-10 mt-10 flex items-center justify-between border-t border-chalk/25 pt-3 text-[10px] uppercase tracking-[.16em] text-chalk/60"><span>Jersey · Futsal · Kit junior</span><span>01 — 12</span></div>
          </div>
          <div className="relative min-h-[390px] overflow-hidden border-t border-ink bg-line md:min-h-0 md:border-l md:border-t-0">
            <img src={heroProduct?.images[0] || 'https://placehold.co/600x750/F3EFE6/121212?text=GARUDA+MUDA'} alt={heroProduct?.name || 'Jersey JPSCO'} className="absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between bg-ink p-5 text-surface sm:p-8"><div><p className="mb-2 text-[10px] uppercase tracking-[.18em]">Sorotan pekan ini · No. 01</p><p className="display text-3xl sm:text-4xl">Generasi lapangan</p></div><a href="#pilihan" aria-label="Lihat produk pilihan" className="inline-flex size-11 items-center justify-center border border-surface/70"><ArrowDownRight /></a></div>
          </div>
        </section>
      <div className="overflow-hidden border-b border-ink bg-flare py-3 text-surface"><div className="flex min-w-max items-center gap-7 px-4 text-[10px] font-semibold uppercase tracking-[.19em]"><span>Untuk skuad muda</span><span aria-hidden="true">/</span><span>Dari latihan ke final</span><span aria-hidden="true">/</span><span>Jersey yang ikut bergerak</span><span aria-hidden="true">/</span><span>Untuk skuad muda</span><span aria-hidden="true">/</span><span>Dari latihan ke final</span></div></div>
      <section id="koleksi" className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8 sm:py-16 lg:py-20">
        <SectionHeading eyebrow="Perlengkapan pilihan · 2025" title="Turun ke lapangan" action="Lihat semua" />
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div className="flex gap-2 overflow-x-auto pb-1">{categories.map(category => <button key={category} onClick={() => setFilter(category)} className={`shrink-0 border px-3 py-2 text-[10px] font-semibold uppercase tracking-[.1em] transition-colors ${filter === category ? 'border-ink bg-ink text-chalk' : 'border-line hover:border-ink'}`}>{category}</button>)}</div><label className="flex min-h-10 items-center gap-2 border-b border-line px-1"><Search size={15} strokeWidth={1.5} /><span className="sr-only">Cari produk</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Cari produk" className="w-36 bg-transparent text-xs outline-none placeholder:text-ink/50" /></label></div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4 lg:gap-y-10">{shownProducts.slice(0, 8).map((product, index) => <ProductCard key={product.id} product={product} index={index} onAdd={selectedSize => { const variant = product.variants.find(item => item.size === selectedSize); if (variant) addItem(product, variant.size, variant.color) }} />)}</div>
        <div className="mt-9 flex justify-center"><a href="/produk" className="inline-flex min-h-11 items-center gap-3 border border-ink px-5 text-xs font-semibold uppercase tracking-[.14em] transition-colors hover:bg-ink hover:text-chalk">Lihat semua produk <ArrowRight size={15} /></a></div>
      </section>
      <section id="pilihan" className="border-y border-ink bg-surface"><div className="mx-auto grid max-w-[1440px] md:grid-cols-[.9fr_1.1fr]"><div className="flex flex-col justify-between border-b border-ink p-5 sm:p-10 md:border-b-0 md:border-r lg:p-14"><div><p className="mb-4 text-[10px] font-semibold uppercase tracking-[.18em] text-pitch">Cerita dari pinggir lapangan · 001</p><h2 className="display max-w-xl text-6xl leading-[.83] sm:text-8xl">Bukan<br />cuma<br /><span className="text-pitch">seragam.</span></h2><p className="mt-6 max-w-md text-sm leading-6 text-ink/70">Setiap sesi latihan, tendangan pertama, sampai selebrasi kecil setelah gol. JPSCO hadir buat semua cerita yang mulai dari lapangan dekat rumah.</p></div><a href="#koleksi" className="mt-9 inline-flex items-center gap-3 border-b border-ink pb-2 text-xs font-semibold uppercase tracking-[.14em]">Kenali perlengkapannya <ArrowUpRight size={15} /></a></div><div className="grid grid-cols-2"><div className="flex aspect-square flex-col justify-between border-b border-r border-line p-4 sm:p-7"><span className="text-[10px] uppercase tracking-[.18em]">01 / Bahan</span><span className="display text-4xl leading-[.9] sm:text-6xl">Ringan<br />dipakai.</span><p className="max-w-[190px] text-xs leading-5 text-ink/60">Bahan pilihan untuk gerak yang lebih leluasa.</p></div><div className="flex aspect-square flex-col justify-between border-b border-line p-4 sm:p-7"><span className="text-[10px] uppercase tracking-[.18em]">02 / Ukuran</span><span className="display text-4xl leading-[.9] sm:text-6xl">Pas buat<br />skuad.</span><p className="max-w-[190px] text-xs leading-5 text-ink/60">Ukuran anak sampai dewasa, tinggal pilih.</p></div><div className="flex aspect-square flex-col justify-between border-r border-line p-4 sm:p-7"><span className="text-[10px] uppercase tracking-[.18em]">03 / Kirim</span><span className="display text-4xl leading-[.9] sm:text-6xl">Main di<br />mana saja.</span><p className="max-w-[190px] text-xs leading-5 text-ink/60">Kami kirim perlengkapanmu ke seluruh Indonesia.</p></div><div className="flex aspect-square flex-col justify-between bg-pitch p-4 text-chalk sm:p-7"><span className="text-[10px] uppercase tracking-[.18em] text-chalk/60">04 / JPSCO</span><span className="display text-5xl leading-[.85] sm:text-7xl">Siap<br />kick-off.</span><span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider">Cek koleksi <ArrowUpRight size={14} /></span></div></div></div></section>
      <section className="mx-auto flex max-w-[1440px] flex-col gap-5 px-4 py-12 sm:flex-row sm:items-end sm:justify-between sm:px-8 sm:py-16"><div><p className="mb-2 text-[10px] font-semibold uppercase tracking-[.18em] text-pitch">Jangan sampai ketinggalan</p><h2 className="display text-5xl leading-none sm:text-6xl">Ada di bangku cadangan?</h2><p className="mt-2 text-sm text-ink/65">Tanya ukuran dan stok langsung lewat WhatsApp.</p></div><a href="https://wa.me/6281234567890" className="inline-flex min-h-12 items-center justify-center gap-3 bg-ink px-5 text-xs font-semibold uppercase tracking-[.14em] text-chalk hover:bg-pitch">Chat tim JPSCO <ArrowUpRight size={15} /></a></section>
    </main><Footer /></div>
  )
}
