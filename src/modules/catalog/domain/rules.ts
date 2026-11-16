import type { Product, ProductVariant } from './types'

/**
 * A product is purchasable if it is actively listed and has available inventory.
 * If a specific variant is queried, that variant must have stock > 0.
 */
export function isPurchasable(product: Product, variant?: ProductVariant): boolean {
  if (!product.isActive) return false

  if (variant) {
    return variant.stock > 0
  }

  return product.variants.some((v) => v.stock > 0)
}

/**
 * Low stock alert rule: stock <= 3 and > 0
 */
export function isLowStock(stock: number): boolean {
  return stock > 0 && stock <= 3
}

/**
 * Out of stock rule
 */
export function isOutOfStock(stock: number): boolean {
  return stock <= 0
}

/**
 * A product is sold out if all its variants have 0 stock or it has no variants.
 */
export function isSoldOut(product: Product): boolean {
  return product.variants.length === 0 || product.variants.every((v) => v.stock <= 0)
}

/**
 * Calculate percentage discount from original comparePrice.
 */
export function calculateDiscount(price: number, comparePrice: number | null): number {
  if (!comparePrice || comparePrice <= price) return 0
  return Math.round((1 - price / comparePrice) * 100)
}
