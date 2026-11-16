'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Filter, RotateCcw, X } from 'lucide-react'
import type { Product, ProductCategory, Category } from '@/modules/catalog/domain/types'
import { Badge, Footer, Header, ProductCard } from '@/components/storefront'

const defaultCategories: ProductCategory[] = ['Seragam Anak', 'Jersey', 'Baju Sepak Bola', 'Futsal']
const sizes = ['4-5 th', '6-7 th', '8-9 th', '10-11 th', '12-13 th', 'S', 'M', 'L', 'XL', 'XXL']
type SortOption = 'terbaru' | 'termurah' | 'termahal'
type FilterState = { categories: ProductCategory[]; sizes: string[]; minPrice: string; maxPrice: string; availableOnly: boolean }
const initialFilters: FilterState = { categories: [], sizes: [], minPrice: '', maxPrice: '', availableOnly: false }

function toggleValue<T extends string>(values: T[], value: T) {
  return values.includes(value) ? values.filter(item => item !== value) : [...values, value]
}

function FilterControls({
  filters,
  setFilters,
  onClear,
  idPrefix,
  categoriesList = defaultCategories,
}: {
  filters: FilterState
  setFilters: (next: FilterState) => void
  onClear: () => void
  idPrefix: string
  categoriesList?: ProductCategory[]
}) {
  const set = (key: keyof FilterState, value: FilterState[keyof FilterState]) => setFilters({ ...filters, [key]: value } as FilterState)
  return <div className="flex flex-col gap-7">
    <section aria-labelledby={`${idPrefix}-filter-category`}><h3 id={`${idPrefix}-filter-category`} className="mb-3 text-[10px] font-semibold uppercase tracking-[.17em]">Kategori</h3><div className="flex flex-col gap-2.5">{categoriesList.map(category => <label key={category} className="flex cursor-pointer items-center gap-2.5 text-sm"><input type="checkbox" checked={filters.categories.includes(category)} onChange={() => set('categories', toggleValue(filters.categories, category))} className="size-4 accent-pitch" />{category}</label>)}</div></section>
    <section aria-labelledby={`${idPrefix}-filter-size`}><h3 id={`${idPrefix}-filter-size`} className="mb-3 text-[10px] font-semibold uppercase tracking-[.17em]">Ukuran</h3><div className="flex flex-wrap gap-1.5">{sizes.map(size => <button key={size} type="button" aria-pressed={filters.sizes.includes(size)} onClick={() => set('sizes', toggleValue(filters.sizes, size))} className={`min-h-9 border px-2.5 text-xs transition-colors ${filters.sizes.includes(size) ? 'border-ink bg-ink text-chalk' : 'border-line bg-surface hover:border-ink'}`}>{size}</button>)}</div></section>
    <section aria-labelledby={`${idPrefix}-filter-price`}><h3 id={`${idPrefix}-filter-price`} className="mb-3 text-[10px] font-semibold uppercase tracking-[.17em]">Rentang harga</h3><div className="grid grid-cols-2 gap-2"><label className="flex min-w-0 flex-col gap-1 text-[10px] uppercase tracking-wider text-ink/60">Minimum (Rp)<input aria-label="Harga minimum" inputMode="numeric" type="number" min="0" step="10000" value={filters.minPrice} onChange={event => set('minPrice', event.target.value)} placeholder="0" className="h-10 w-full border border-line bg-surface px-2 text-sm text-ink outline-none focus:border-ink" /></label><label className="flex min-w-0 flex-col gap-1 text-[10px] uppercase tracking-wider text-ink/60">Maksimum (Rp)<input aria-label="Harga maksimum" inputMode="numeric" type="number" min="0" step="10000" value={filters.maxPrice} onChange={event => set('maxPrice', event.target.value)} placeholder="500.000" className="h-10 w-full border border-line bg-surface px-2 text-sm text-ink outline-none focus:border-ink" /></label></div></section>
    <label className="flex cursor-pointer items-center gap-2.5 border-t border-line pt-4 text-sm"><input type="checkbox" checked={filters.availableOnly} onChange={event => set('availableOnly', event.target.checked)} className="size-4 accent-pitch" />Tersedia saja</label>
    <button onClick={onClear} className="inline-flex min-h-10 items-center gap-2 self-start text-xs font-semibold uppercase tracking-[.12em] text-ink/65 underline decoration-line underline-offset-4 hover:text-ink"><RotateCcw size={14} strokeWidth={1.5} />Hapus semua filter</button>
  </div>
}

function productMatches(product: Product, filters: FilterState) {
  const min = filters.minPrice === '' ? 0 : Number(filters.minPrice)
  const max = filters.maxPrice === '' ? Number.POSITIVE_INFINITY : Number(filters.maxPrice)
  const variantsMatch = filters.sizes.length === 0 || product.variants.some(variant => filters.sizes.includes(variant.size) && (!filters.availableOnly || variant.stock > 0))
  const hasStock = product.variants.some(variant => variant.stock > 0)
  return (filters.categories.length === 0 || filters.categories.includes(product.category)) && variantsMatch && product.price >= min && product.price <= max && (!filters.availableOnly || hasStock)
}

function activeFilterCount(filters: FilterState) {
  return filters.categories.length + filters.sizes.length + Number(filters.minPrice !== '') + Number(filters.maxPrice !== '') + Number(filters.availableOnly)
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
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)
  const filterTriggerRef = useRef<HTMLButtonElement>(null)
  const wasFiltersOpen = useRef(false)
  const categoriesList = categories.length > 0 ? categories.map(c => c.name) : defaultCategories

  useEffect(() => {
    if (mobileFiltersOpen) {
      wasFiltersOpen.current = true
    } else if (wasFiltersOpen.current) {
      filterTriggerRef.current?.focus()
      wasFiltersOpen.current = false
    }
  }, [mobileFiltersOpen])

  const matchedProducts = useMemo(() => {
    const filtered = initialProducts.filter(product => productMatches(product, filters))
    return filtered.sort((a, b) => {
      if (sort === 'termurah') return a.price - b.price
      if (sort === 'termahal') return b.price - a.price
      const newestFirst = Number(b.isNew) - Number(a.isNew)
      return newestFirst || Number(b.id.replace(/\D/g, '')) - Number(a.id.replace(/\D/g, ''))
    })
  }, [initialProducts, filters, sort])

  const clearFilters = () => setFilters(initialFilters)
  const sidebarFilters = <FilterControls filters={filters} setFilters={setFilters} onClear={clearFilters} idPrefix="desktop" categoriesList={categoriesList} />
  const mobileFilterControls = <FilterControls filters={filters} setFilters={setFilters} onClear={clearFilters} idPrefix="mobile" categoriesList={categoriesList} />

  return <div className="min-h-screen bg-chalk">
    <Header sectionPrefix="/" />
    <main className="mx-auto max-w-[1440px] px-4 pb-20 pt-8 sm:px-8 sm:pt-12">
      <div className="mb-8 border-b border-ink pb-5 sm:mb-10 sm:pb-7">
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[.2em] text-pitch">JPSCO · Katalog lapangan</p>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><h1 className="display text-6xl leading-[.82] sm:text-8xl">Semua produk</h1><p className="max-w-sm text-sm leading-5 text-ink/65">Perlengkapan skuad muda dari sesi latihan sampai peluit akhir.</p></div>
      </div>
      <div className="mb-5 flex items-center justify-between gap-3 border-b border-line pb-4 lg:hidden">
        <button ref={filterTriggerRef} onClick={() => setMobileFiltersOpen(true)} aria-haspopup="dialog" className="inline-flex min-h-11 items-center gap-2 border border-ink px-4 text-xs font-semibold uppercase tracking-[.12em]"><Filter size={16} strokeWidth={1.5} />Filter{activeFilterCount(filters) > 0 && <Badge tone="flare">{activeFilterCount(filters)}</Badge>}</button>
        <label className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.12em]">Urutkan<select aria-label="Urutkan produk" value={sort} onChange={event => setSort(event.target.value as SortOption)} className="h-10 max-w-[150px] border border-line bg-surface px-2 text-xs normal-case tracking-normal"><option value="terbaru">Terbaru</option><option value="termurah">Termurah</option><option value="termahal">Termahal</option></select></label>
      </div>
      <div className="grid gap-7 lg:grid-cols-[220px_minmax(0,1fr)] xl:grid-cols-[250px_minmax(0,1fr)] lg:gap-10">
        <aside aria-label="Filter produk" className="hidden lg:block"><div className="sticky top-28 max-h-[calc(100vh-8rem)] overflow-y-auto border-t border-ink pt-4"><div className="mb-6 flex items-center justify-between"><h2 className="display text-2xl">Saring</h2><span className="text-[10px] uppercase tracking-[.12em] text-ink/55">Pilihan</span></div>{sidebarFilters}</div></aside>
        <section aria-label="Daftar produk" className="min-w-0">
          <div className="mb-5 hidden items-center justify-between border-b border-ink pb-4 lg:flex"><p className="text-sm"><span className="font-semibold">{matchedProducts.length} produk</span><span className="text-ink/55"> · dari {initialProducts.length} pilihan</span></p><label className="flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[.12em]">Urutkan<select aria-label="Urutkan produk" value={sort} onChange={event => setSort(event.target.value as SortOption)} className="h-10 min-w-36 border border-line bg-surface px-3 text-xs normal-case tracking-normal"><option value="terbaru">Terbaru</option><option value="termurah">Termurah</option><option value="termahal">Termahal</option></select></label></div>
          <p className="mb-4 text-xs text-ink/60 lg:hidden">Menampilkan <span className="font-semibold text-ink">{matchedProducts.length} produk</span></p>
          {matchedProducts.length > 0 ? <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-5 sm:gap-y-9 md:grid-cols-3 xl:grid-cols-4">{matchedProducts.map((product, index) => <ProductCard key={product.id} product={product} index={index} compact />)}</div> : <div className="flex min-h-[340px] flex-col items-center justify-center border border-dashed border-line bg-surface px-6 text-center"><span className="display mb-4 text-6xl text-pitch">0</span><h2 className="display text-3xl">Belum ada yang cocok.</h2><p className="mt-2 max-w-sm text-sm leading-6 text-ink/60">Coba longgarkan ukuran atau rentang harga, atau tampilkan semua produk lagi.</p><button onClick={clearFilters} className="mt-6 min-h-11 bg-ink px-5 text-xs font-semibold uppercase tracking-[.12em] text-chalk transition-colors hover:bg-pitch">Tampilkan semua produk</button></div>}
        </section>
      </div>
    </main>
    <Footer sectionPrefix="/" />
    {mobileFiltersOpen && <div className="fixed inset-0 z-40 lg:hidden" role="presentation"><button aria-label="Tutup filter" onClick={() => setMobileFiltersOpen(false)} className="absolute inset-0 size-full bg-ink/50" /><section role="dialog" aria-modal="true" aria-labelledby="mobile-filter-title" onKeyDown={event => { if (event.key === 'Escape') setMobileFiltersOpen(false) }} className="absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col border-t border-ink bg-chalk"><header className="flex items-center justify-between border-b border-line px-5 py-4"><div><p className="text-[10px] uppercase tracking-[.16em] text-pitch">Katalog JPSCO</p><h2 id="mobile-filter-title" className="display text-3xl">Filter produk</h2></div><button autoFocus aria-label="Tutup filter" onClick={() => setMobileFiltersOpen(false)} className="inline-flex size-10 items-center justify-center border border-line"><X size={18} strokeWidth={1.5} /></button></header><div className="overflow-y-auto px-5 py-5">{mobileFilterControls}</div><div className="grid grid-cols-2 gap-2 border-t border-line bg-chalk p-4"><button onClick={clearFilters} className="min-h-12 border border-ink text-xs font-semibold uppercase tracking-[.12em]">Atur ulang</button><button onClick={() => setMobileFiltersOpen(false)} className="min-h-12 bg-ink text-xs font-semibold uppercase tracking-[.12em] text-chalk">Tampilkan {matchedProducts.length} produk</button></div></section></div>}
  </div>
}
