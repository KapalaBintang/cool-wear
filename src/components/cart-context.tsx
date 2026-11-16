'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { Product } from '@/modules/catalog/domain/types'

export type CartItem = {
  key: string
  variantId: string
  product: Product
  size: string
  color: string
  quantity: number
}

type CartContextValue = {
  items: CartItem[]
  drawerOpen: boolean
  setDrawerOpen: (open: boolean) => void
  addItem: (product: Product, size: string, color: string, quantity?: number) => void
  updateQuantity: (key: string, quantity: number) => void
  removeItem: (key: string) => void
  clearCart: () => void
  count: number
}

const CartContext = createContext<CartContextValue | null>(null)
const STORAGE_KEY_V2 = 'jpsco-cart-v2'
const STORAGE_KEY_V1 = 'jpsco-cart-v1'

interface StoredCartEntry {
  variantId: string
  quantity: number
  cachedProduct: Product
  size: string
  color: string
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([])
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [loaded, setLoaded] = useState(false)

  // 1. Initial hydration: read v2, discard legacy v1
  useEffect(() => {
    try {
      // Discard legacy v1 entries
      if (window.localStorage.getItem(STORAGE_KEY_V1)) {
        window.localStorage.removeItem(STORAGE_KEY_V1)
      }

      const raw = window.localStorage.getItem(STORAGE_KEY_V2)
      if (raw) {
        const saved = JSON.parse(raw) as StoredCartEntry[]
        if (Array.isArray(saved) && saved.length > 0) {
          const hydrated: CartItem[] = []
          for (const entry of saved) {
            if (!entry.variantId || !entry.cachedProduct) continue
            const variant = entry.cachedProduct.variants?.find((v) => v.id === entry.variantId) ||
              entry.cachedProduct.variants?.find((v) => v.size === entry.size && v.color === entry.color)

            if (variant && variant.stock > 0) {
              hydrated.push({
                key: `${entry.cachedProduct.id}-${entry.size}-${entry.color}`,
                variantId: variant.id || entry.variantId,
                product: entry.cachedProduct,
                size: entry.size,
                color: entry.color,
                quantity: Math.min(entry.quantity, variant.stock),
              })
            }
          }
          setItems(hydrated)

          // Revalidate cart items asynchronously with server to refresh stock & prices
          const variantIds = hydrated.map((h) => h.variantId).filter(Boolean)
          if (variantIds.length > 0) {
            fetch('/api/catalog/cart-items', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ variantIds }),
            })
              .then((res) => (res.ok ? res.json() : null))
              .then((data) => {
                if (data?.items && Array.isArray(data.items)) {
                  const serverItemsMap = new Map(
                    data.items.map((it: { variant: { id: string; stock: number }; product: Product }) => [
                      it.variant.id,
                      it,
                    ])
                  )

                  setItems((current) =>
                    current.flatMap((cItem) => {
                      const match = serverItemsMap.get(cItem.variantId) as
                        | { variant: { id: string; stock: number }; product: Product }
                        | undefined
                      if (!match || match.variant.stock <= 0) return []
                      return [
                        {
                          ...cItem,
                          product: match.product,
                          quantity: Math.min(cItem.quantity, match.variant.stock),
                        },
                      ]
                    })
                  )
                }
              })
              .catch(() => {
                // If offline or network error, fallback stays on cached entries
              })
          }
        }
      }
    } catch {
      window.localStorage.removeItem(STORAGE_KEY_V2)
    }
    setLoaded(true)
  }, [])

  // 2. Persist v2 cart to localStorage
  useEffect(() => {
    if (loaded) {
      const toStore: StoredCartEntry[] = items.map((item) => ({
        variantId: item.variantId,
        quantity: item.quantity,
        cachedProduct: item.product,
        size: item.size,
        color: item.color,
      }))
      window.localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(toStore))
    }
  }, [items, loaded])

  const addItem = useCallback((product: Product, size: string, color: string, quantity = 1) => {
    const variant = product.variants.find((item) => item.size === size && item.color === color)
    if (!variant || variant.stock < 1) return

    const key = `${product.id}-${size}-${color}`
    const variantId = variant.id

    setItems((current) => {
      const existing = current.find((item) => item.key === key)
      if (!existing) {
        return [
          ...current,
          {
            key,
            variantId,
            product,
            size,
            color,
            quantity: Math.min(quantity, variant.stock),
          },
        ]
      }
      return current.map((item) =>
        item.key === key
          ? { ...item, quantity: Math.min(item.quantity + quantity, variant.stock) }
          : item
      )
    })
  }, [])

  const updateQuantity = useCallback((key: string, quantity: number) => {
    setItems((current) =>
      current.map((item) => {
        if (item.key !== key) return item
        const variant = item.product.variants.find(
          (entry) => entry.size === item.size && entry.color === item.color
        )
        return { ...item, quantity: Math.max(1, Math.min(quantity, variant?.stock ?? 1)) }
      })
    )
  }, [])

  const removeItem = useCallback((key: string) => {
    setItems((current) => current.filter((item) => item.key !== key))
  }, [])

  const clearCart = useCallback(() => {
    setItems([])
  }, [])

  const count = items.reduce((total, item) => total + item.quantity, 0)

  const value = useMemo(
    () => ({
      items,
      drawerOpen,
      setDrawerOpen,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      count,
    }),
    [items, drawerOpen, addItem, updateQuantity, removeItem, clearCart, count]
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const context = useContext(CartContext)
  if (!context) throw new Error('useCart harus digunakan di dalam CartProvider')
  return context
}
