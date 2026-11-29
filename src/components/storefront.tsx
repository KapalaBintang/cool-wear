'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { ShoppingBag } from 'lucide-react'
import { formatRupiah } from '@/shared/lib/money'
import type { Product, Category } from '@/modules/catalog/domain/types'
import { useCart } from '@/components/cart-context'
import { ThemeToggle } from '@/components/theme-toggle'
import { EditorialReveal, ParallaxFrame } from '@/components/motion-primitives'
import CoreHero from '@/components/ui/syntra-hero'
import {
  MobileNav,
  MobileNavHeader,
  MobileNavMenu,
  MobileNavToggle,
  Navbar,
  NavbarButton,
  NavbarLogo,
  NavBody,
  NavItems,
} from '@/components/ui/resizable-navbar'
import SneakerProductHero, {
  type SneakerSize,
  type SneakerVariant,
} from '@/components/ui/sneaker-product-hero'

const SUPABASE_IMG_BASE = `${process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://cgeyyrqpdfrlvkouuwzp.supabase.co'}/storage/v1/object/public/product-images`

/* --------------------------------------------------------------------------
 * Shared Editorial Primitives (Full Light + Dark Mode via semantic tokens)
 * -------------------------------------------------------------------------- */

export function Button({
  children,
  className = '',
  onClick,
  type = 'button',
  variant = 'primary',
}: {
  children: React.ReactNode
  className?: string
  onClick?: () => void
  type?: 'button' | 'submit' | 'reset'
  variant?: 'primary' | 'secondary'
}) {
  const base = variant === 'secondary' ? 'btn btn--secondary' : 'btn btn--primary'
  return (
    <button type={type} onClick={onClick} className={`${base} ${className}`}>
      {children}
    </button>
  )
}

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: React.ReactNode
  tone?: 'neutral' | 'pitch' | 'flare' | 'muted'
}) {
  const tones = {
    neutral: 'border-line bg-surface text-ink',
    pitch: 'border-ink bg-ink text-chalk',
    flare: 'border-[#C6F24A] bg-[#C6F24A] text-[#111318]',
    muted: 'border-line bg-chalk text-muted-foreground',
  }
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[12px] font-semibold leading-tight ${tones[tone]}`}
    >
      {children}
    </span>
  )
}

export function Price({
  price,
  comparePrice,
  size = 'md',
}: {
  price: number
  comparePrice?: number | null
  size?: 'md' | 'lg'
}) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
      <span
        className={`price-number font-semibold leading-none text-ink ${size === 'lg' ? 'text-2xl sm:text-3xl' : 'text-base'
          }`}
      >
        {formatRupiah(price)}
      </span>
      {comparePrice && comparePrice > price ? (
        <span className="price-number text-sm text-muted-foreground line-through">
          {formatRupiah(comparePrice)}
        </span>
      ) : null}
    </div>
  )
}

export function SizePill({
  size,
  selected,
  disabled,
  onSelect,
}: {
  size: string
  selected: boolean
  disabled?: boolean
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onSelect}
      aria-pressed={selected}
      className={`min-h-11 min-w-14 rounded-full border px-4 text-sm font-medium transition-colors ${disabled
        ? 'cursor-not-allowed border-line bg-surface text-muted-foreground/45 line-through'
        : selected
          ? 'border-[#C6F24A] bg-[#C6F24A] text-[#111318] font-semibold'
          : 'border-line bg-chalk text-ink hover:border-ink'
        }`}
    >
      {size}
    </button>
  )
}

export function QuantityStepper({
  value,
  max = 99,
  onChange,
}: {
  value: number
  max?: number
  onChange: (next: number) => void
}) {
  return (
    <div className="inline-flex h-11 items-center rounded-full border border-line bg-chalk">
      <button
        type="button"
        onClick={() => onChange(Math.max(1, value - 1))}
        aria-label="Kurangi jumlah"
        className="flex size-11 items-center justify-center rounded-l-full text-base font-medium text-ink transition-colors hover:bg-surface"
      >
        −
      </button>
      <span className="price-number w-9 text-center text-sm font-medium text-ink">{value}</span>
      <button
        type="button"
        onClick={() => onChange(Math.min(max, value + 1))}
        aria-label="Tambah jumlah"
        className="flex size-11 items-center justify-center rounded-r-full text-base font-medium text-ink transition-colors hover:bg-surface"
      >
        +
      </button>
    </div>
  )
}

export function SectionHeading({
  eyebrow,
  title,
  action,
}: {
  eyebrow?: string
  title: string
  action?: { label: string; href: string }
}) {
  return (
    <div className="mb-8 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        {eyebrow ? (
          <p className="mb-2 text-[13px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
            {eyebrow}
          </p>
        ) : null}
        <h2 className="display text-3xl leading-[1.08] tracking-[-0.03em] text-ink sm:text-4xl">
          {title}
        </h2>
      </div>
      {action ? (
        <Link href={action.href} className="link text-sm font-semibold text-ink">
          {action.label}
        </Link>
      ) : null}
    </div>
  )
}

/* --------------------------------------------------------------------------
 * Editorial Product Card (Interactive hover zoom + subtle lift, Light & Dark)
 * -------------------------------------------------------------------------- */

export function ProductCard({
  product,
}: {
  product: Product
  index?: number
  compact?: boolean
}) {
  const totalStock = product.variants.reduce((sum, v) => sum + v.stock, 0)
  const availableSizes = product.variants.filter((v) => v.stock > 0).length
  const coverImage =
    product.images[0] ?? `${SUPABASE_IMG_BASE}/coolwear-kaus-oversize-heavy-putih.jpg`

  return (
    <article className="tile group flex flex-col transition-transform duration-300 hover:-translate-y-0.5">
      <Link
        href={`/produk/${product.slug}`}
        className="flex flex-col focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-flare"
      >
        <div className="tile__media m-zoom relative aspect-[4/5] w-full overflow-hidden rounded-[12px] border border-line bg-surface">
          <img
            src={coverImage}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-cover"
          />
          {product.isNew ? (
            <span className="absolute left-3 top-3 rounded-full bg-[#C6F24A] px-2.5 py-0.5 text-[11px] font-bold tracking-[0.08em] text-[#111318] uppercase">
              Limited Drop
            </span>
          ) : null}
        </div>
        <div className="pt-3.5 text-left">
          <p className="text-[13px] font-medium text-muted-foreground">
            {product.category} · {totalStock > 0 ? `${availableSizes} ukuran` : 'Stok habis'}
          </p>
          <p className="mt-1 text-base font-semibold leading-snug text-ink transition-colors group-hover:underline">
            {product.name}
          </p>
          <div className="mt-1.5">
            <Price price={product.price} comparePrice={product.comparePrice} />
          </div>
        </div>
      </Link>
    </article>
  )
}

/* --------------------------------------------------------------------------
 * Fixed Editorial Header with Dark/Light ThemeToggle
 * -------------------------------------------------------------------------- */

export function Header({ active }: { active?: string; sectionPrefix?: string }) {
  const { count: totalQty } = useCart()
  const [menuOpen, setMenuOpen] = useState(false)

  const navItems = [
    { key: 'produk', name: 'Katalog', link: '/produk' },
    { key: 'lacak', name: 'Lacak Pesanan', link: '/lacak-pesanan' },
  ]

  return (
    <Navbar>
      <a className="skip-link" href="#top">
        Lewati ke konten
      </a>

      {/* Desktop Resizable Navigation */}
      <NavBody>
        <NavbarLogo />
        <NavItems items={navItems} activeKey={active} />
        <div className="relative z-20 flex items-center gap-1.5">

          <ThemeToggle className="size-9 border-[#282C35] bg-[#191C23] text-[#F5F3EE] hover:border-[#C6F24A]" />
          <NavbarButton
            href="/keranjang"
            variant="outline"
            aria-label={`Buka halaman keranjang belanja, ${totalQty} barang`}
            className="px-3.5 py-2"
          >
            <ShoppingBag size={15} aria-hidden="true" />
            <span>Keranjang ({totalQty})</span>
          </NavbarButton>
          <NavbarButton href="/produk" variant="primary" className="px-4 py-2">
            Belanja Drop
          </NavbarButton>
        </div>
      </NavBody>

      {/* Mobile Resizable Navigation */}
      <MobileNav>
        <MobileNavHeader>
          <NavbarLogo onClick={() => setMenuOpen(false)} />
          <div className="flex items-center gap-2">
            <Link
              href="/keranjang"
              onClick={() => setMenuOpen(false)}
              aria-label={`Buka halaman keranjang belanja, ${totalQty} barang`}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#282C35] bg-[#191C23] px-3 text-sm font-medium text-[#F5F3EE] transition-colors hover:border-[#C6F24A]"
            >
              <ShoppingBag size={15} aria-hidden="true" />
              <span className="price-number">{totalQty}</span>
            </Link>
            <ThemeToggle className="size-10 border-[#282C35] bg-[#191C23] text-[#F5F3EE] hover:border-[#C6F24A]" />
            <MobileNavToggle
              isOpen={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
            />
          </div>
        </MobileNavHeader>

        <MobileNavMenu isOpen={menuOpen} onClose={() => setMenuOpen(false)}>
          <nav aria-label="Navigasi seluler" className="flex w-full flex-col gap-1">
            {navItems.map((item) => (
              <Link
                key={item.key}
                href={item.link}
                onClick={() => setMenuOpen(false)}
                aria-current={active === item.key ? 'page' : undefined}
                className={`w-full rounded-xl px-3 py-2.5 text-base font-medium transition-colors ${active === item.key
                  ? 'bg-surface font-semibold text-ink'
                  : 'text-muted-foreground hover:bg-surface hover:text-ink'
                  }`}
              >
                {item.name}
              </Link>
            ))}
          </nav>
          <div className="flex w-full flex-col gap-2.5 border-t border-line pt-4">
            <NavbarButton
              href="/keranjang"
              variant="outline"
              onClick={() => setMenuOpen(false)}
              className="w-full py-2.5"
            >
              <ShoppingBag size={16} aria-hidden="true" />
              <span>Keranjang ({totalQty})</span>
            </NavbarButton>
            <NavbarButton
              href="/produk"
              variant="primary"
              onClick={() => setMenuOpen(false)}
              className="w-full py-2.5"
            >
              Belanja Drop
            </NavbarButton>
          </div>
        </MobileNavMenu>
      </MobileNav>
    </Navbar>
  )
}

/* --------------------------------------------------------------------------
 * Unified Closing + Footer (Charcoal #111318 & Electric Lime #C6F24A)
 * -------------------------------------------------------------------------- */

export function Footer({ sectionPrefix }: { sectionPrefix?: string } = {}) {
  void sectionPrefix
  return (
    <footer className="footer closing" aria-labelledby="close-h">
      <div className="wrap">
        <div className="closing__cta close--type">
          <div>
            <span className="mb-3 inline-flex items-center rounded-full bg-[#C6F24A] px-3 py-1 text-[11px] font-bold tracking-[0.14em] text-[#111318] uppercase">
              Limited Drop
            </span>
            <h2 id="close-h">Pilih siluet untuk rotasi harianmu.</h2>
            <p className="t-lead">
              Stok per ukuran diperbarui langsung dari gudang. Cek ongkos kirim otomatis sebelum membayar.
            </p>
          </div>
          <Link className="btn btn--primary btn--xl" href="/produk">
            Jelajahi rilisan
            <svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true">
              <path className="m-arrow__stem" d="M1 6h8" />
              <path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" />
            </svg>
          </Link>
        </div>

        <div className="closing__links">
          <div className="footer__grid">
            <div>
              <Link className="nav__logo" href="/">
                <span className="mark" data-mark="ring" aria-hidden="true" />
                Coolwear
              </Link>
              <p className="footer__lede">
                Distro streetwear modern yang merilis kaus heavyweight boxy, jaket taktis, hoodie fleece, dan aksesori edisi terbatas.
              </p>
            </div>
            <div className="footer__col">
              <h3>Kategori</h3>
              <ul>
                <li>
                  <Link href="/produk">Semua rilisan</Link>
                </li>
                <li>
                  <Link href="/produk?kategori=Kaus">Kaus</Link>
                </li>
                <li>
                  <Link href="/produk?kategori=Jaket">Jaket</Link>
                </li>
                <li>
                  <Link href="/produk?kategori=Hoodie">Hoodie</Link>
                </li>
                <li>
                  <Link href="/produk?kategori=Aksesori">Aksesori</Link>
                </li>
              </ul>
            </div>
            <div className="footer__col">
              <h3>Pesanan</h3>
              <ul>
                <li>
                  <Link href="/keranjang">Keranjang</Link>
                </li>
                <li>
                  <Link href="/lacak-pesanan">Lacak pesanan</Link>
                </li>
                <li>
                  <Link href="/pesanan">Riwayat pesanan</Link>
                </li>
                <li>
                  <Link href="/admin">Panel admin</Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="footer__legal">
            <span>© 2026 Coolwear Distro · Foto produk via Unsplash</span>
            <span>Virtual Account &amp; QRIS · Pengiriman JNE, J&amp;T, SiCepat</span>
          </div>
        </div>
      </div>
    </footer>
  )
}

/* --------------------------------------------------------------------------
 * Dealt Moment: Scroll-linked Word-Highlight Statement (Light + Dark safe)
 * -------------------------------------------------------------------------- */

const STATEMENT_WORDS = [
  'Streetwear',
  'yang',
  'dirancang',
  'untuk',
  'pemakaian',
  'nyata.',
  'Katun',
  'heavyweight',
  '240',
  'gsm,',
  'jahitan',
  'rantai',
  'bahu,',
  'dan',
  'potongan',
  'boxy',
  'yang',
  'jatuh',
  'tegas',
  'tanpa',
  'kehilangan',
  'kenyamanan.',
]

function WordHighlightMoment() {
  const sectionRef = useRef<HTMLElement>(null)
  const [progress, setProgress] = useState(1)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (mq.matches) {
      setProgress(1)
      return
    }

    const update = () => {
      const el = sectionRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const vh = window.innerHeight || 900
      const raw = (vh * 0.78 - rect.top) / (vh * 0.55)
      setProgress(Math.max(0, Math.min(1, raw)))
    }

    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update, { passive: true })
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])

  const activeCount = Math.round(progress * STATEMENT_WORDS.length)

  return (
    <section
      ref={sectionRef}
      className="td-section bg-surface"
      id="konstruksi"
      data-moment="word-highlight"
      aria-labelledby="konstruksi-label"
    >
      <div className="wrap">
        <p id="konstruksi-label" className="t-label mb-6">
          Standar Konstruksi Coolwear
        </p>
        <p className="td-statement">
          {STATEMENT_WORDS.map((word, index) => {
            const isLit = index < activeCount
            const isEmphasis = word === 'heavyweight' || word === 'boxy'
            return (
              <span
                key={`${word}-${index}`}
                className={`transition-colors duration-200 ${isLit
                  ? isEmphasis
                    ? 'rounded-md bg-[#C6F24A] px-1.5 font-semibold text-[#111318]'
                    : 'text-ink'
                  : 'text-muted-foreground/35'
                  }`}
              >
                {word}{' '}
              </span>
            )
          })}
        </p>
      </div>
    </section>
  )
}

/* --------------------------------------------------------------------------
 * Main Storefront Homepage (Streetwear Editorial + 3D + Parallax)
 * -------------------------------------------------------------------------- */

export function Storefront({
  initialProducts,
}: {
  initialProducts: Product[]
  initialCategories: Category[]
}) {
  const { addItem } = useCart()
  const featuredProducts = initialProducts.slice(0, 4)
  const lowestPrice = useMemo(() => {
    if (initialProducts.length === 0) return 119000
    return Math.min(...initialProducts.map((p) => p.price))
  }, [initialProducts])

  // Map real Coolwear products from Supabase into the interactive GSAP hero variants
  const heroVariants: SneakerVariant[] = useMemo(() => {
    const pickStock = (slug: string, fallback: Record<string, number>) => {
      const found = initialProducts.find((p) => p.slug === slug)
      if (!found || found.variants.length === 0) return fallback
      const map: Record<string, number> = {}
      found.variants.forEach((v) => {
        map[v.size] = v.stock
      })
      return map
    }

    const pickPrice = (slug: string, fallback: number) =>
      initialProducts.find((p) => p.slug === slug)?.price ?? fallback

    const pickImg = (slug: string, fallbackFile: string) =>
      initialProducts.find((p) => p.slug === slug)?.images?.[0] ??
      `${SUPABASE_IMG_BASE}/${fallbackFile}`

    return [
      {
        name: 'Putih',
        swatch: '#E5E4DF',
        tint: '#85878C',
        src: pickImg('kaus-oversize-heavy-putih', 'coolwear-kaus-oversize-heavy-putih.jpg'),
        productSlug: 'kaus-oversize-heavy-putih',
        subtitle: 'Kaus Oversize Heavyweight Putih',
        price: pickPrice('kaus-oversize-heavy-putih', 169000),
        stock: pickStock('kaus-oversize-heavy-putih', {
          S: 8,
          M: 5,
          L: 0,
          XL: 9,
          XXL: 4,
        }),
      },
      {
        name: 'Hitam',
        swatch: '#111318',
        tint: '#52525B',
        src: pickImg('kaus-boxy-statement-hitam', 'coolwear-kaus-boxy-statement-hitam.jpg'),
        productSlug: 'kaus-boxy-statement-hitam',
        subtitle: 'Kaus Boxy Statement Hitam',
        price: pickPrice('kaus-boxy-statement-hitam', 179000),
        stock: pickStock('kaus-boxy-statement-hitam', {
          S: 8,
          M: 5,
          L: 0,
          XL: 9,
          XXL: 4,
        }),
      },
      {
        name: 'Terracotta',
        swatch: '#B4654A',
        tint: '#B4654A',
        src: pickImg('jaket-bomber-taktis-terracotta', 'coolwear-jaket-bomber-taktis-terracotta.jpg'),
        productSlug: 'jaket-bomber-taktis-terracotta',
        subtitle: 'Jaket Bomber Taktis Terracotta',
        price: pickPrice('jaket-bomber-taktis-terracotta', 389000),
        stock: pickStock('jaket-bomber-taktis-terracotta', {
          S: 8,
          M: 5,
          L: 0,
          XL: 9,
          XXL: 4,
        }),
      },
      {
        name: 'Olive',
        swatch: '#556B2F',
        tint: '#556B2F',
        src: pickImg('jaket-field-cargo-olive', 'coolwear-jaket-field-cargo-olive.jpg'),
        productSlug: 'jaket-field-cargo-olive',
        subtitle: 'Jaket Field Cargo Olive',
        price: pickPrice('jaket-field-cargo-olive', 419000),
        stock: pickStock('jaket-field-cargo-olive', {
          S: 8,
          M: 5,
          L: 0,
          XL: 9,
          XXL: 4,
        }),
      },
    ]
  }, [initialProducts])

  const heroSizes: SneakerSize[] = [
    { label: 'S', rating: 4.9, reviews: 42, stock: 8 },
    { label: 'M', rating: 4.9, reviews: 64, stock: 5 },
    { label: 'L', rating: 4.8, reviews: 28, stock: 0 },
    { label: 'XL', rating: 4.9, reviews: 51, stock: 9 },
    { label: 'XXL', rating: 4.9, reviews: 37, stock: 4 },
  ]

  const handleHeroAddToCart = ({
    variant,
    size,
  }: {
    variant: SneakerVariant
    size: string
    price: number
  }) => {
    const product =
      initialProducts.find((p) => p.slug === variant.productSlug) ?? initialProducts[0]
    if (!product) return
    const matchedVariant =
      product.variants.find((v) => v.size === size && v.stock > 0) ??
      product.variants.find((v) => v.stock > 0)
    if (!matchedVariant) return
    addItem(product, matchedVariant.size, matchedVariant.color, 1)
  }

  return (
    <>
      <Header />

      <main id="top">
        {/* 1. Coolwear Interactive Exploded Core Hero */}
        <CoreHero productCount={initialProducts.length || 12} lowestPrice={lowestPrice} />

        {/* 2. Interactive GSAP Coolwear Lookbook Showcase */}
        <div id="showcase" className="scroll-mt-[72px]">
          <SneakerProductHero
            variants={heroVariants}
            sizes={heroSizes}
            eyebrow="Coolwear · Limited Streetwear Drop"
            title="Kaus Oversize Heavyweight Putih"
            description="Potongan boxy dengan bahu turun (drop shoulder), katun combed 20s 240 gsm, dan kerah rib tebal 2,5 cm yang tidak mudah melar."
            price={169000}
            rating={4.9}
            reviews={64}
            currency="Rp"
            lowStock={3}
            toast="Keranjang Coolwear diperbarui"
            likeColor="#C6F24A"
            height="min(92svh, 820px)"
            onAddToCart={handleHeroAddToCart}
          />
        </div>

        {/* 3. Featured Collection (4-Column Editorial Grid) */}
        <section className="td-section bg-chalk" id="koleksi" aria-labelledby="koleksi-h">
          <div className="wrap">
            <EditorialReveal>
              <div className="mb-10 flex w-full flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
                <h2 id="koleksi-h" className="max-w-2xl text-ink">
                  Rilisan utama Coolwear.{' '}
                  <span className="muted">Empat artikel pilihan siap kirim.</span>
                </h2>
                <Link href="/produk" className="link shrink-0 text-base font-semibold text-ink">
                  Lihat semua rilisan
                </Link>
              </div>
            </EditorialReveal>

            {featuredProducts.length > 0 ? (
              <div className="td-home-grid">
                {featuredProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            ) : (
              <div className="rounded-[12px] bg-surface p-10 text-left">
                <p className="text-base text-muted-foreground">
                  Produk sedang dimuat dari katalog. Buka halaman katalog untuk melihat daftar
                  lengkap.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* 4. Scroll-Linked Word-Highlight Statement */}
        <WordHighlightMoment />

        {/* 5. Editorial Split + Scroll Parallax Campaign Image */}
        <section className="td-section bg-chalk" id="spesifikasi" aria-labelledby="specs-h">
          <div className="wrap td-split">
            <EditorialReveal>
              <h2 id="specs-h" className="text-ink">
                Spesifikasi material dan konstruksi.{' '}
                <span className="muted">Potongan boxy unisex S hingga XXL.</span>
              </h2>
              <ul className="rows">
                <li>
                  <span className="rows__name">
                    Rentang ukuran
                    <small className="block text-sm font-normal text-muted-foreground">
                      Potongan boxy &amp; drop shoulder
                    </small>
                  </span>
                  <span className="rows__value">S, M, L, XL, XXL</span>
                </li>
                <li>
                  <span className="rows__name">
                    Pilihan material
                    <small className="block text-sm font-normal text-muted-foreground">
                      Tebal, berstruktur, dan tahan cuci
                    </small>
                  </span>
                  <span className="rows__value">Combed 240 gsm &amp; Fleece 360 gsm</span>
                </li>
                <li>
                  <span className="rows__name">
                    Berat per artikel
                    <small className="block text-sm font-normal text-muted-foreground">
                      Dihitung otomatis untuk ongkir
                    </small>
                  </span>
                  <span className="rows__value">150–650 gram</span>
                </li>
                <li>
                  <span className="rows__name">
                    Pengiriman &amp; bayar
                    <small className="block text-sm font-normal text-muted-foreground">
                      Cek ongkir langsung di checkout
                    </small>
                  </span>
                  <span className="rows__value">VA, QRIS · JNE, J&amp;T, SiCepat</span>
                </li>
              </ul>
            </EditorialReveal>

            <ParallaxFrame
              src={`${SUPABASE_IMG_BASE}/coolwear-jaket-bomber-taktis-terracotta.jpg`}
              alt="Jaket Bomber Taktis Terracotta dari Coolwear"
              aspectClass="aspect-[4/3]"
              intensity={28}
            />
          </div>
        </section>

        {/* 6. Contrasting Charcoal Editorial Band + Scroll Parallax Image */}
        <section className="td-section ground-inverse" id="outerwear" aria-labelledby="outerwear-h">
          <div className="wrap td-split">
            <EditorialReveal>
              <span className="mb-4 inline-flex items-center rounded-full bg-[#C6F24A] px-3 py-1 text-[11px] font-bold tracking-[0.14em] text-[#111318] uppercase">
                Outerwear &amp; Utility
              </span>
              <h2 id="outerwear-h">
                Lapisan luar untuk mobilitas kota.{' '}
                <span className="muted">Dari kaus grafis hingga jaket lapangan.</span>
              </h2>
              <p className="mt-4 text-base leading-relaxed text-[#85878C]">
                Tersedia jaket bomber taslan, parka tahan angin, hoodie fleece 360 gsm, serta
                aksesori kanvas dengan stok per ukuran yang dapat dipantau langsung sebelum memesan.
              </p>
              <div className="mt-8">
                <Link
                  href="/produk?kategori=Jaket"
                  className="inline-flex items-center gap-2 rounded-full bg-[#C6F24A] px-6 py-3 text-sm font-bold text-[#111318] transition-transform hover:-translate-y-0.5"
                >
                  Lihat koleksi jaket
                </Link>
              </div>
            </EditorialReveal>

            <ParallaxFrame
              src={`${SUPABASE_IMG_BASE}/coolwear-jaket-field-cargo-olive.jpg`}
              alt="Jaket Field Cargo Olive dari Coolwear"
              aspectClass="aspect-[4/3]"
              intensity={28}
            />
          </div>
        </section>
      </main>

      <Footer />
    </>
  )
}
