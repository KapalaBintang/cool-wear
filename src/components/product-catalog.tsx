'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Filter, RotateCcw, Search, X } from 'lucide-react'
import type { Product, ProductCategory, Category } from '@/modules/catalog/domain/types'
import { Badge, Footer, Header, ProductCard } from '@/components/storefront'
import { formatRupiah } from '@/shared/lib/money'

const defaultCategories: ProductCategory[] = ['Kaus', 'Jaket', 'Hoodie', 'Aksesori']
const sizes = ['S', 'M', 'L', 'XL', 'XXL']
type SortOption = 'terbaru' | 'terpopuler' | 'termurah' | 'termahal'

type FilterState = {
  categories: ProductCategory[]
  sizes: string[]
  colors: string[]
  minPrice: string
  maxPrice: string
  availableOnly: boolean
}

const initialFilters: FilterState = {
  categories: [],
  sizes: [],
  colors: [],
  minPrice: '',
  maxPrice: '',
  availableOnly: false,
}

function toggleValue<T extends string>(values: T[], value: T) {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value]
}

function FilterControls({
  filters,
  setFilters,
  onClear,
  idPrefix,
  categoriesList = defaultCategories,
  colorsList = [],
}: {
  filters: FilterState
  setFilters: (next: FilterState) => void
  onClear: () => void
  idPrefix: string
  categoriesList?: ProductCategory[]
  colorsList?: string[]
}) {
  const set = (key: keyof FilterState, value: FilterState[keyof FilterState]) =>
    setFilters({ ...filters, [key]: value } as FilterState)

  const maxSliderVal = filters.maxPrice === '' ? 500000 : Math.min(1000000, Number(filters.maxPrice))

  return (
    <div className="flex flex-col gap-7">
      <section aria-labelledby={`${idPrefix}-filter-category`}>
        <h3 id={`${idPrefix}-filter-category`} className="mb-3 text-[13px] font-medium text-muted-foreground">
          Kategori
        </h3>
        <div className="flex flex-col gap-2.5">
          {categoriesList.map((category) => (
            <label key={category} className="flex min-h-8 cursor-pointer items-center gap-2.5 text-sm text-ink">
              <input
                type="checkbox"
                checked={filters.categories.includes(category)}
                onChange={() => set('categories', toggleValue(filters.categories, category))}
                className="size-4 accent-flare"
              />
              {category}
            </label>
          ))}
        </div>
      </section>

      <section aria-labelledby={`${idPrefix}-filter-size`}>
        <h3 id={`${idPrefix}-filter-size`} className="mb-3 text-[13px] font-medium text-muted-foreground">
          Ukuran
        </h3>
        <div className="flex flex-wrap gap-2">
          {sizes.map((size) => (
            <button
              key={size}
              type="button"
              aria-pressed={filters.sizes.includes(size)}
              onClick={() => set('sizes', toggleValue(filters.sizes, size))}
              className={`min-h-10 rounded-full border px-3 text-sm transition-colors ${
                filters.sizes.includes(size)
                  ? 'border-ink bg-ink text-chalk'
                  : 'border-line bg-chalk text-ink hover:border-ink'
              }`}
            >
              {size}
            </button>
          ))}
        </div>
      </section>

      {colorsList.length > 0 && (
        <section aria-labelledby={`${idPrefix}-filter-color`}>
          <h3 id={`${idPrefix}-filter-color`} className="mb-3 text-[13px] font-medium text-muted-foreground">
            Warna
          </h3>
          <div className="flex flex-wrap gap-2">
            {colorsList.map((color) => (
              <button
                key={color}
                type="button"
                aria-pressed={filters.colors.includes(color)}
                onClick={() => set('colors', toggleValue(filters.colors, color))}
                className={`min-h-10 rounded-full border px-3 text-sm transition-colors ${
                  filters.colors.includes(color)
                    ? 'border-ink bg-ink text-chalk'
                    : 'border-line bg-chalk text-ink hover:border-ink'
                }`}
              >
                {color}
              </button>
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby={`${idPrefix}-filter-price`}>
        <div className="mb-3 flex items-center justify-between">
          <h3 id={`${idPrefix}-filter-price`} className="text-[13px] font-medium text-muted-foreground">
            Rentang harga
          </h3>
          {filters.maxPrice !== '' && (
            <span className="price-number text-xs font-medium text-ink">
              ≤ {formatRupiah(maxSliderVal)}
            </span>
          )}
        </div>
        <input
          type="range"
          min={50000}
          max={500000}
          step={10000}
          value={maxSliderVal}
          onChange={(e) => set('maxPrice', e.target.value)}
          aria-label="Slider harga maksimum"
          className="mb-3 w-full cursor-pointer accent-flare"
        />
        <div className="grid grid-cols-2 gap-2.5">
          <label className="flex min-w-0 flex-col gap-1 text-[13px] text-muted-foreground">
            Minimum (Rp)
            <input
              aria-label="Harga minimum"
              inputMode="numeric"
              type="number"
              min="0"
              step="10000"
              value={filters.minPrice}
              onChange={(event) => set('minPrice', event.target.value)}
              placeholder="0"
              className="h-11 w-full rounded-[8px] border border-line bg-chalk px-3 text-sm text-ink outline-none focus:border-ink"
            />
          </label>
          <label className="flex min-w-0 flex-col gap-1 text-[13px] text-muted-foreground">
            Maksimum (Rp)
            <input
              aria-label="Harga maksimum"
              inputMode="numeric"
              type="number"
              min="0"
              step="10000"
              value={filters.maxPrice}
              onChange={(event) => set('maxPrice', event.target.value)}
              placeholder="500.000"
              className="h-11 w-full rounded-[8px] border border-line bg-chalk px-3 text-sm text-ink outline-none focus:border-ink"
            />
          </label>
        </div>
      </section>

      <label className="flex min-h-10 cursor-pointer items-center gap-2.5 border-t border-line pt-4 text-sm text-ink">
        <input
          type="checkbox"
          checked={filters.availableOnly}
          onChange={(event) => set('availableOnly', event.target.checked)}
          className="size-4 accent-flare"
        />
        Hanya stok tersedia
      </label>

      <button
        type="button"
        onClick={onClear}
        className="inline-flex min-h-11 items-center gap-2 self-start text-sm font-medium text-muted-foreground underline decoration-line underline-offset-4 hover:text-ink"
      >
        <RotateCcw size={14} strokeWidth={1.5} />
        Atur ulang filter
      </button>
    </div>
  )
}

function productMatches(product: Product, filters: FilterState, debouncedSearch: string) {
  const min = filters.minPrice === '' ? 0 : Number(filters.minPrice)
  const max = filters.maxPrice === '' ? Number.POSITIVE_INFINITY : Number(filters.maxPrice)

  const variantsMatch =
    (filters.sizes.length === 0 ||
      product.variants.some(
        (variant) => filters.sizes.includes(variant.size) && (!filters.availableOnly || variant.stock > 0),
      )) &&
    (filters.colors.length === 0 ||
      product.variants.some(
        (variant) => filters.colors.includes(variant.color) && (!filters.availableOnly || variant.stock > 0),
      ))

  const hasStock = product.variants.some((variant) => variant.stock > 0)
  const q = debouncedSearch.trim().toLowerCase()
  const searchMatch =
    q === '' ||
    product.name.toLowerCase().includes(q) ||
    product.material.toLowerCase().includes(q) ||
    product.category.toLowerCase().includes(q) ||
    product.description.toLowerCase().includes(q)

  return (
    searchMatch &&
    (filters.categories.length === 0 || filters.categories.includes(product.category)) &&
    variantsMatch &&
    product.price >= min &&
    product.price <= max &&
    (!filters.availableOnly || hasStock)
  )
}

function activeFilterCount(filters: FilterState) {
  return (
    filters.categories.length +
    filters.sizes.length +
    filters.colors.length +
    Number(filters.minPrice !== '') +
    Number(filters.maxPrice !== '') +
    Number(filters.availableOnly)
  )
}

export function ProductCatalog({
  initialProducts = [],
  categories = [],
}: {
  initialProducts?: Product[]
  categories?: Category[]
}) {
  const [filters, setFilters] = useState<FilterState>(initialFilters)
  const [sort, setSort] = useState<SortOption>('terbaru')
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)
  const filterTriggerRef = useRef<HTMLButtonElement>(null)
  const wasFiltersOpen = useRef(false)
  const categoriesList = categories.length > 0 ? categories.map((c) => c.name) : defaultCategories

  const colorsList = useMemo(() => {
    const set = new Set<string>()
    initialProducts.forEach((p) => p.variants.forEach((v) => v.color && set.add(v.color)))
    return Array.from(set).sort()
  }, [initialProducts])

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      const q = params.get('search') || ''
      const kat = params.get('kategori') || ''
      if (q) {
        setSearchInput(q)
        setDebouncedSearch(q)
      }
      if (kat) {
        setFilters((prev) => ({
          ...prev,
          categories: [kat],
        }))
      }
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  useEffect(() => {
    if (mobileFiltersOpen) {
      wasFiltersOpen.current = true
    } else if (wasFiltersOpen.current) {
      filterTriggerRef.current?.focus()
      wasFiltersOpen.current = false
    }
  }, [mobileFiltersOpen])

  const matchedProducts = useMemo(() => {
    const filtered = initialProducts.filter((product) =>
      productMatches(product, filters, debouncedSearch),
    )
    return filtered.sort((a, b) => {
      if (sort === 'termurah') return a.price - b.price
      if (sort === 'termahal') return b.price - a.price
      if (sort === 'terpopuler') {
        const pop = Number(b.isBestSeller) - Number(a.isBestSeller)
        return pop || Number(b.isNew) - Number(a.isNew)
      }
      const newestFirst = Number(b.isNew) - Number(a.isNew)
      return newestFirst || Number(b.id.replace(/\D/g, '')) - Number(a.id.replace(/\D/g, ''))
    })
  }, [initialProducts, filters, debouncedSearch, sort])

  const clearFilters = () => {
    setFilters(initialFilters)
    setSearchInput('')
    setDebouncedSearch('')
  }

  return (
    <div className="min-h-screen bg-chalk text-ink">
      <Header active="produk" />

      <main id="top" className="td-wrap pb-24 pt-24 sm:pt-28">
        <div className="mb-8 border-b border-line pb-8">
          <div className="mb-3 flex items-center gap-2.5">
            <span className="inline-flex items-center rounded-full bg-[#C6F24A] px-2.5 py-0.5 text-[11px] font-bold tracking-[0.12em] text-[#111318] uppercase">
              Limited Drop
            </span>
            <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              Katalog Coolwear
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <h1 className="display text-4xl leading-[1.04] tracking-[-0.03em] text-ink sm:text-6xl">
              Semua rilisan
            </h1>
            <p className="max-w-md text-base leading-relaxed text-muted-foreground">
              Kaus heavyweight boxy, jaket taktis, hoodie fleece, dan aksesori streetwear dengan stok real-time per ukuran.
            </p>
          </div>
        </div>

        {/* Search Bar */}
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <label className="flex h-12 flex-1 items-center gap-3 rounded-full border border-line bg-surface px-5 transition-colors focus-within:border-ink focus-within:bg-chalk">
            <Search size={18} className="shrink-0 text-muted-foreground" aria-hidden="true" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari kaus oversize, jaket bomber, hoodie, atau bahan..."
              className="w-full bg-transparent text-base text-ink outline-none placeholder:text-muted-foreground"
            />
            {searchInput ? (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('')
                  setDebouncedSearch('')
                }}
                aria-label="Hapus pencarian"
                className="flex size-8 items-center justify-center rounded-full text-muted-foreground hover:text-ink"
              >
                <X size={16} />
              </button>
            ) : null}
          </label>
        </div>

        {/* Mobile Filter & Sort Bar */}
        <div className="mb-6 flex items-center justify-between gap-3 border-b border-line pb-4 lg:hidden">
          <button
            ref={filterTriggerRef}
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            aria-haspopup="dialog"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-ink px-4 text-sm font-medium text-ink"
          >
            <Filter size={16} strokeWidth={1.5} />
            Filter
            {activeFilterCount(filters) > 0 && (
              <Badge tone="flare">{activeFilterCount(filters)}</Badge>
            )}
          </button>
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            Urutkan
            <select
              aria-label="Urutkan produk"
              value={sort}
              onChange={(event) => setSort(event.target.value as SortOption)}
              className="h-11 rounded-full border border-line bg-chalk px-3 text-sm text-ink"
            >
              <option value="terbaru">Terbaru</option>
              <option value="terpopuler">Terpopuler</option>
              <option value="termurah">Harga terendah</option>
              <option value="termahal">Harga tertinggi</option>
            </select>
          </label>
        </div>

        <div className="grid gap-10 lg:grid-cols-[240px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)]">
          <aside aria-label="Filter produk" className="hidden lg:block">
            <div className="sticky top-24 pr-2">
              <div className="mb-6 flex items-baseline justify-between border-b border-line pb-3">
                <h2 className="text-base font-medium text-ink">Saring produk</h2>
                {activeFilterCount(filters) > 0 ? (
                  <span className="text-xs font-medium text-flare">
                    {activeFilterCount(filters)} aktif
                  </span>
                ) : null}
              </div>
              <FilterControls
                filters={filters}
                setFilters={setFilters}
                onClear={clearFilters}
                idPrefix="desktop"
                categoriesList={categoriesList}
                colorsList={colorsList}
              />
            </div>
          </aside>

          <section aria-label="Daftar produk" className="min-w-0">
            <div className="mb-6 hidden items-center justify-between border-b border-line pb-4 lg:flex">
              <p className="text-sm text-muted-foreground">
                Menampilkan <strong className="font-medium text-ink">{matchedProducts.length}</strong> dari{' '}
                {initialProducts.length} produk
              </p>
              <label className="flex items-center gap-3 text-sm text-muted-foreground">
                Urutkan
                <select
                  aria-label="Urutkan produk"
                  value={sort}
                  onChange={(event) => setSort(event.target.value as SortOption)}
                  className="h-11 min-w-44 rounded-full border border-line bg-chalk px-4 text-sm text-ink"
                >
                  <option value="terbaru">Terbaru</option>
                  <option value="terpopuler">Terpopuler</option>
                  <option value="termurah">Harga terendah</option>
                  <option value="termahal">Harga tertinggi</option>
                </select>
              </label>
            </div>

            <p className="mb-4 text-sm text-muted-foreground lg:hidden">
              Menampilkan <strong className="font-medium text-ink">{matchedProducts.length}</strong> produk
            </p>

            {matchedProducts.length > 0 ? (
              <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
                {matchedProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            ) : (
              <div className="flex min-h-[320px] flex-col items-center justify-center rounded-[16px] bg-surface px-6 text-center">
                <h2 className="display text-2xl text-ink">Tidak ada produk yang cocok.</h2>
                <p className="mt-2 max-w-sm text-base text-muted-foreground">
                  Longgarkan pilihan ukuran, warna, atau rentang harga untuk melihat koleksi lain.
                </p>
                <button type="button" onClick={clearFilters} className="btn btn--primary mt-6">
                  Tampilkan semua produk
                </button>
              </div>
            )}
          </section>
        </div>
      </main>

      <Footer />

      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="presentation">
          <button
            type="button"
            aria-label="Tutup filter"
            onClick={() => setMobileFiltersOpen(false)}
            className="absolute inset-0 size-full bg-black/50"
          />
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-filter-title"
            onKeyDown={(event) => {
              if (event.key === 'Escape') setMobileFiltersOpen(false)
            }}
            className="absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col rounded-t-[20px] bg-chalk text-ink"
          >
            <header className="flex items-center justify-between border-b border-line px-5 py-4">
              <div>
                <p className="text-[13px] text-muted-foreground">Katalog Coolwear</p>
                <h2 id="mobile-filter-title" className="display text-2xl text-ink">
                  Saring produk
                </h2>
              </div>
              <button
                type="button"
                autoFocus
                aria-label="Tutup filter"
                onClick={() => setMobileFiltersOpen(false)}
                className="inline-flex size-11 items-center justify-center rounded-full border border-line text-ink"
              >
                <X size={18} strokeWidth={1.5} />
              </button>
            </header>
            <div className="overflow-y-auto px-5 py-5">
              <FilterControls
                filters={filters}
                setFilters={setFilters}
                onClear={clearFilters}
                idPrefix="mobile"
                categoriesList={categoriesList}
                colorsList={colorsList}
              />
            </div>
            <div className="grid grid-cols-2 gap-3 border-t border-line bg-chalk p-4">
              <button type="button" onClick={clearFilters} className="btn btn--secondary justify-center">
                Atur ulang
              </button>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="btn btn--primary justify-center"
              >
                Tampilkan ({matchedProducts.length})
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
