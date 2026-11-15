'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { products, type Product } from '@/lib/mock-data'

type CartItem = { key: string; product: Product; size: string; color: string; quantity: number }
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
const STORAGE_KEY = 'jpsco-cart-v1'

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([])
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const saved = JSON.parse(raw) as Array<{ productId: string; size: string; color: string; quantity: number }>
        const productsById = new Map(products.map(product => [product.id, product]))
        setItems(saved.flatMap(entry => {
          const product = productsById.get(entry.productId)
          const variant = product?.variants.find(item => item.size === entry.size && item.color === entry.color)
          return product && variant && variant.stock > 0 ? [{ key: `${product.id}-${entry.size}-${entry.color}`, product, size: entry.size, color: entry.color, quantity: Math.min(entry.quantity, variant.stock) }] : []
        }))
      }
    } catch {
      window.localStorage.removeItem(STORAGE_KEY)
    }
    setLoaded(true)
  }, [])

  useEffect(() => {
    if (loaded) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.map(({ product, size, color, quantity }) => ({ productId: product.id, size, color, quantity }))))
  }, [items, loaded])

  const addItem = useCallback((product: Product, size: string, color: string, quantity = 1) => {
    const variant = product.variants.find(item => item.size === size && item.color === color)
    if (!variant || variant.stock < 1) return
    const key = `${product.id}-${size}-${color}`
    setItems(current => {
      const existing = current.find(item => item.key === key)
      if (!existing) return [...current, { key, product, size, color, quantity: Math.min(quantity, variant.stock) }]
      return current.map(item => item.key === key ? { ...item, quantity: Math.min(item.quantity + quantity, variant.stock) } : item)
    })
    setDrawerOpen(true)
  }, [])

  const updateQuantity = useCallback((key: string, quantity: number) => setItems(current => current.map(item => {
    if (item.key !== key) return item
    const variant = item.product.variants.find(entry => entry.size === item.size && entry.color === item.color)
    return { ...item, quantity: Math.max(1, Math.min(quantity, variant?.stock ?? 1)) }
  })), [])
  const removeItem = useCallback((key: string) => setItems(current => current.filter(item => item.key !== key)), [])
  const clearCart = useCallback(() => setItems([]), [])
  const count = items.reduce((total, item) => total + item.quantity, 0)
  const value = useMemo(() => ({ items, drawerOpen, setDrawerOpen, addItem, updateQuantity, removeItem, clearCart, count }), [items, drawerOpen, addItem, updateQuantity, removeItem, clearCart, count])
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const context = useContext(CartContext)
  if (!context) throw new Error('useCart harus digunakan di dalam CartProvider')
  return context
}
