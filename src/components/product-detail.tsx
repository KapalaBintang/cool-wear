'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { ArrowLeft, Box, ChevronDown, Image as ImageIcon, Ruler, ShoppingBag } from 'lucide-react'
import { useCart } from '@/components/cart-context'
import { Footer, Header, Price, ProductCard, QuantityStepper, SectionHeading } from '@/components/storefront'
import { ProductReviewsSection } from '@/components/product-reviews'
import { formatRupiah } from '@/shared/lib/money'
import type { Product } from '@/modules/catalog/domain/types'

// Code-split interactive 3D product viewer so Three.js only loads when buyer selects "Tampilan 3D"
const Jersey3DViewer = dynamic(
  () => import('@/components/jersey-3d-viewer').then((m) => ({ default: m.Jersey3DViewer })),
  {
    ssr: false,
    loading: () => (
      <div className="flex aspect-[4/5] w-full items-center justify-center rounded-[12px] bg-surface text-sm text-muted-foreground">
        Memuat tampilan 3D...
      </div>
    ),
  },
)

function SizeChart({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<'atasan' | 'outer'>('atasan')
  const rows =
    tab === 'atasan'
      ? [
        ['S', 'Boxy Oversize', '68', '56', '22'],
        ['M', 'Boxy Oversize', '70', '58', '23'],
        ['L', 'Boxy Oversize', '72', '61', '24'],
        ['XL', 'Boxy Oversize', '75', '64', '25'],
        ['XXL', 'Boxy Oversize', '77', '67', '26'],
      ]
      : [
        ['S', 'Regular / Relaxed', '66', '58', '61'],
        ['M', 'Regular / Relaxed', '68', '60', '62'],
        ['L', 'Regular / Relaxed', '71', '63', '64'],
        ['XL', 'Regular / Relaxed', '74', '66', '65'],
        ['XXL', 'Regular / Relaxed', '76', '69', '67'],
      ]

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 sm:items-center sm:p-5"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="size-chart-title"
        className="w-full max-w-xl rounded-t-[20px] border border-line bg-chalk p-6 text-ink sm:rounded-[20px] sm:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="mb-1 text-[13px] font-medium text-muted-foreground">Panduan ukuran Coolwear</p>
            <h2 id="size-chart-title" className="display text-3xl text-ink">
              Tabel ukuran (cm)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup tabel ukuran"
            className="flex size-11 items-center justify-center rounded-full border border-line text-lg text-ink"
          >
            ×
          </button>
        </div>

        <div className="mt-5 flex border-b border-line" role="tablist" aria-label="Kategori ukuran">
          {(['atasan', 'outer'] as const).map((item) => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={tab === item}
              onClick={() => setTab(item)}
              className={`min-h-11 flex-1 border-b-2 text-sm font-medium transition-colors ${tab === item
                  ? 'border-ink text-ink'
                  : 'border-transparent text-muted-foreground'
                }`}
            >
              {item === 'atasan' ? 'Kaus Boxy (S–XXL)' : 'Jaket & Hoodie (S–XXL)'}
            </button>
          ))}
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-ink text-[13px] text-muted-foreground">
                {['Ukuran', 'Potongan', 'Panjang (cm)', 'Lebar Dada (cm)', 'Lengan (cm)'].map((label) => (
                  <th key={label} className="px-2 py-3 font-medium">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row[0]} className="border-b border-line last:border-0">
                  {row.map((cell, index) => (
                    <td
                      key={index}
                      className={`px-2 py-3 ${index === 0 ? 'font-medium text-ink' : 'text-muted-foreground'}`}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          Toleransi ukuran produksi ±1–1,5 cm. Untuk siluet lebih oversize, naikkan satu ukuran dari ukuran harianmu.
        </p>
      </section>
    </div>
  )
}

export function ProductDetail({
  product,
  relatedProducts = [],
}: {
  product: Product
  relatedProducts?: Product[]
}) {
  const { addItem } = useCart()
  const colors = [...new Set(product.variants.map((variant) => variant.color))]
  const [color, setColor] = useState(colors[0] ?? '')
  const variants = useMemo(
    () => product.variants.filter((variant) => variant.color === color),
    [product.variants, color],
  )
  const [size, setSize] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [imageIndex, setImageIndex] = useState(0)
  const [viewMode, setViewMode] = useState<'photo' | '3d'>('photo')
  const [chartOpen, setChartOpen] = useState(false)
  const [sizeError, setSizeError] = useState(false)

  const chosen = variants.find((variant) => variant.size === size)
  const availableSizes = [...new Set(product.variants.map((variant) => variant.size))]
  const related = relatedProducts.filter((item) => item.id !== product.id).slice(0, 4)
  const images = product.images.length
    ? product.images
    : [`${process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://cgeyyrqpdfrlvkouuwzp.supabase.co'}/storage/v1/object/public/product-images/coolwear-kaus-oversize-heavy-putih.jpg`]

  const submit = () => {
    if (!chosen || chosen.stock < 1) {
      setSizeError(true)
      return
    }
    addItem(product, size, color, quantity)
    setSizeError(false)
  }

  return (
    <div className="min-h-screen bg-chalk text-ink">
      <Header active="produk" />

      <main id="top" className="td-wrap pb-28 pt-24 sm:pb-24 sm:pt-28">
        <div className="mb-6">
          <Link
            href="/produk"
            className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-ink"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            Kembali ke koleksi
          </Link>
        </div>

        <div className="grid gap-10 lg:grid-cols-[1.08fr_.92fr] lg:gap-14">
          {/* Dominant Product Gallery + Interactive 3D Viewer Tab */}
          <section aria-label="Galeri produk" className="flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setViewMode('photo')}
                aria-pressed={viewMode === 'photo'}
                className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors ${viewMode === 'photo'
                    ? 'border-ink bg-ink text-chalk'
                    : 'border-line bg-chalk text-ink hover:border-ink'
                  }`}
              >
                <ImageIcon size={15} aria-hidden="true" />
                Foto produk
              </button>
              <button
                type="button"
                onClick={() => setViewMode('3d')}
                aria-pressed={viewMode === '3d'}
                className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors ${viewMode === '3d'
                    ? 'border-ink bg-ink text-chalk'
                    : 'border-line bg-chalk text-ink hover:border-ink'
                  }`}
              >
                <Box size={15} aria-hidden="true" />
                Tampilan 3D
              </button>
            </div>

            {viewMode === 'photo' ? (
              <div className="grid gap-3 sm:grid-cols-[76px_minmax(0,1fr)] sm:gap-4">
                {images.length > 1 ? (
                  <div className="order-2 flex gap-2 overflow-x-auto sm:order-1 sm:flex-col">
                    {images.map((src, index) => (
                      <button
                        key={`${src}-${index}`}
                        type="button"
                        onClick={() => setImageIndex(index)}
                        aria-label={`Lihat gambar ${index + 1}`}
                        aria-pressed={imageIndex === index}
                        className={`size-[72px] shrink-0 overflow-hidden rounded-[8px] border bg-surface ${imageIndex === index ? 'border-ink' : 'border-line'
                          }`}
                      >
                        <img src={src} alt="" className="size-full object-cover" />
                      </button>
                    ))}
                  </div>
                ) : null}

                <div
                  className={`relative order-1 aspect-[4/5] overflow-hidden rounded-[16px] border border-line bg-surface sm:order-2 ${images.length <= 1 ? 'sm:col-span-2' : ''
                    }`}
                  onTouchStart={(event) => {
                    ; (event.currentTarget as HTMLDivElement).dataset.touchStart = String(
                      event.touches[0].clientX,
                    )
                  }}
                  onTouchEnd={(event) => {
                    const start = Number((event.currentTarget as HTMLDivElement).dataset.touchStart)
                    const delta = event.changedTouches[0].clientX - start
                    if (Math.abs(delta) > 45 && images.length > 1) {
                      setImageIndex(
                        (current) => (current + (delta < 0 ? 1 : images.length - 1)) % images.length,
                      )
                    }
                  }}
                >
                  <img
                    src={images[imageIndex]}
                    alt={product.name}
                    className="size-full object-cover"
                  />
                </div>
              </div>
            ) : (
              <div className="overflow-hidden rounded-[16px] border border-line bg-[#0b0b0c]">
                <Jersey3DViewer products={[product]} />
              </div>
            )}
          </section>

          {/* Details & Purchase Column */}
          <section className="lg:sticky lg:top-24 lg:self-start">
            <p className="mb-2 text-[13px] font-medium text-muted-foreground">{product.category}</p>
            <h1 className="display text-4xl leading-[1.06] tracking-[-0.03em] text-ink sm:text-5xl">
              {product.name}
            </h1>

            <div className="mt-5">
              <Price price={product.price} comparePrice={product.comparePrice} size="lg" />
            </div>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground">
              {product.description}
            </p>

            {/* Color selector */}
            {colors.length > 0 ? (
              <div className="mt-7 border-t border-line pt-6">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-medium text-ink">Warna</h2>
                  <span className="text-sm text-muted-foreground">{color}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {colors.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => {
                        setColor(item)
                        setSize('')
                        setQuantity(1)
                      }}
                      aria-pressed={color === item}
                      className={`min-h-11 rounded-full border px-4 text-sm font-medium transition-colors ${color === item
                          ? 'border-ink bg-ink text-chalk'
                          : 'border-line bg-chalk text-ink hover:border-ink'
                        }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Size selector */}
            <div className="mt-6">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-medium text-ink">Pilih ukuran</h2>
                <button
                  type="button"
                  onClick={() => setChartOpen(true)}
                  className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-ink underline decoration-line underline-offset-4 hover:decoration-ink"
                >
                  <Ruler size={15} aria-hidden="true" />
                  Tabel ukuran
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {availableSizes.map((item) => {
                  const variant = variants.find((entry) => entry.size === item)
                  const stock = variant?.stock ?? 0
                  return (
                    <button
                      key={item}
                      type="button"
                      disabled={stock === 0}
                      onClick={() => {
                        setSize(item)
                        setQuantity(1)
                        setSizeError(false)
                      }}
                      aria-pressed={size === item}
                      className={`min-h-11 rounded-full border px-4 text-sm font-medium transition-colors ${stock === 0
                          ? 'cursor-not-allowed border-line bg-surface text-muted-foreground/45 line-through'
                          : size === item
                            ? 'border-ink bg-ink text-chalk'
                            : 'border-line bg-chalk text-ink hover:border-ink'
                        }`}
                    >
                      <span>{item}</span>
                      {stock > 0 && stock <= 3 ? (
                        <span
                          className={`ml-1.5 text-xs ${size === item ? 'opacity-80' : 'text-flare'
                            }`}
                        >
                          · sisa {stock}
                        </span>
                      ) : null}
                    </button>
                  )
                })}
              </div>
              {sizeError ? (
                <p role="alert" className="mt-2.5 text-sm font-medium text-flare">
                  Pilih ukuran yang tersedia sebelum menambahkan ke keranjang.
                </p>
              ) : null}
            </div>

            {/* Quantity */}
            <div className="mt-6 flex items-center justify-between border-y border-line py-5">
              <div>
                <p className="mb-2 text-[13px] font-medium text-muted-foreground">Jumlah</p>
                <QuantityStepper
                  value={quantity}
                  max={chosen?.stock ?? 1}
                  onChange={(value) => setQuantity(Math.min(value, chosen?.stock ?? 1))}
                />
              </div>
              <p className="text-right text-sm text-muted-foreground">
                {chosen ? `${chosen.stock} stok tersedia` : 'Pilih ukuran terlebih dahulu'}
              </p>
            </div>

            {/* Primary CTA */}
            <div className="mt-6 hidden sm:block">
              <button
                type="button"
                onClick={submit}
                className="btn btn--primary w-full justify-center"
              >
                <ShoppingBag size={17} aria-hidden="true" />
                Tambah ke keranjang
              </button>
            </div>

            {/* Specifications & Care */}
            <div className="mt-8 border-t border-line">
              {[
                ['Bahan & berat', `${product.material}. Berat ${product.weightGram} gram per potong.`],
                ['Deskripsi', product.description],
                [
                  'Perawatan',
                  'Cuci dengan warna senada menggunakan air dingin. Hindari pemutih, jangan setrika langsung di atas sablon, dan jemur di tempat teduh.',
                ],
              ].map(([title, content]) => (
                <details
                  key={title}
                  className="group border-b border-line"
                  open={title === 'Bahan & berat'}
                >
                  <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-sm font-medium text-ink">
                    <span>{title}</span>
                    <ChevronDown
                      size={16}
                      className="text-muted-foreground transition-transform group-open:rotate-180"
                    />
                  </summary>
                  <p className="pb-4 text-sm leading-relaxed text-muted-foreground">{content}</p>
                </details>
              ))}
            </div>
          </section>
        </div>

        <ProductReviewsSection productId={product.id} productName={product.name} />

        {related.length > 0 ? (
          <section className="mt-20 border-t border-line pt-12">
            <SectionHeading
              eyebrow="Kategori sama"
              title="Produk terkait"
              action={{ label: 'Lihat semua produk', href: '/produk' }}
            />
            <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </section>
        ) : null}
      </main>

      {/* Mobile sticky add-to-cart bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-line bg-chalk px-4 py-3 sm:hidden">
        <div className="min-w-0">
          <p className="truncate text-xs text-muted-foreground">{product.name}</p>
          <p className="price-number text-lg font-medium text-ink">{formatRupiah(product.price)}</p>
        </div>
        <button type="button" onClick={submit} className="btn btn--primary shrink-0">
          <ShoppingBag size={16} aria-hidden="true" />
          Tambah ke keranjang
        </button>
      </div>

      <Footer />
      {chartOpen ? <SizeChart onClose={() => setChartOpen(false)} /> : null}
    </div>
  )
}
