/**
 * Admin Module Domain Types & Rules
 * Pure TypeScript: No imports from Next, Supabase, fetch, or env.
 */

export type OrderStatus =
  | 'pending_payment'
  | 'paid'
  | 'processing'
  | 'shipped'
  | 'completed'
  | 'cancelled'
  | 'expired'

export type PaymentStatus =
  | 'pending'
  | 'paid'
  | 'failed'
  | 'expired'
  | 'canceled'

export type AdminUser = {
  id: string
  email: string
  fullName: string | null
  role: 'admin'
}

export type CustomerSummary = {
  buyerPhone: string
  buyerName: string
  buyerEmail: string | null
  lastAddress: string | null
  cityName: string | null
  provinceName: string | null
  totalOrders: number
  paidOrders: number
  totalSpend: number
  firstOrderAt: string
  lastOrderAt: string
}

export type AdminOrderSummary = {
  id: string
  orderNumber: string
  buyerName: string
  buyerPhone: string
  total: number
  status: OrderStatus
  statusLabel: string
  paymentStatus: 'Lunas' | 'Menunggu pembayaran' | 'Gagal'
  trackingNumber: string | null
  createdAt: string
  itemCount: number
  courier?: string | null
  courierService?: string | null
  shippingCost?: number | null
  cityName?: string | null
  provinceName?: string | null
}

export type AdminOrderItem = {
  id: string
  variantId: string
  productName: string
  size: string
  color: string
  unitPrice: number
  qty: number
  weightGram: number
  image?: string
}

export type AdminOrderDetail = {
  id: string
  orderNumber: string
  status: OrderStatus
  statusLabel: string
  createdAt: string
  paidAt: string | null
  subtotal: number
  discount: number
  total: number
  buyer: {
    name: string
    phone: string
    email: string | null
    addressLine: string
    provinceName: string | null
    cityName: string | null
    districtName: string | null
    subdistrictName: string | null
    postalCode: string | null
    destinationLabel?: string | null
    note: string | null
  }
  shipping: {
    courier: string
    service: string
    etd: string | null
    cost: number
    trackingNumber: string | null
  }
  payment: {
    id: string
    method: string
    provider: string
    status: PaymentStatus
    isPaid: boolean
    amount: number
    vaNumber: string | null
    qrString: string | null
    paymentUrl: string | null
    providerRef: string | null
    needsManualRefund: boolean
  } | null
  items: AdminOrderItem[]
}

export type DailySalesPoint = {
  day: string // Formatted e.g. "01 Mei"
  rawDate: string // YYYY-MM-DD
  amount: number // Net store revenue: subtotal - discount
  orders: number
}

export type DashboardStats = {
  netRevenue: number
  totalOrders: number
  needsProcessingCount: number
  lowStockCount: number
  salesDaily: DailySalesPoint[]
  topProducts: Array<{
    id: string
    name: string
    category: string
    price: number
    soldCount: number
    image?: string
  }>
  recentOrders: AdminOrderSummary[]
}

export type ManualRefundItem = {
  id: string
  orderId: string
  orderNumber: string
  buyerName: string
  buyerPhone: string
  amount: number
  method: string
  providerRef: string | null
  orderStatus: OrderStatus
  paymentStatus: PaymentStatus
  createdAt: string
  needsManualRefund: boolean
  refundedAt: string | null
  refundNote: string | null
}

export type TransitionOrderInput = {
  orderId: string
  expectedStatus: OrderStatus
  newStatus: OrderStatus
  trackingNumber?: string | null
}

export type MarkRefundedInput = {
  paymentId: string
  note: string
}

export type ListOrdersQuery = {
  status?: string | null
  search?: string | null
  limit?: number
  offset?: number
}

// ---------------------------------------------------------------------------
// Product & Catalog Admin Domain Types
// ---------------------------------------------------------------------------

export const MAX_ACTIVE_PRODUCTS = 30

export type AdminProductVariant = {
  id?: string
  size: string
  color: string
  stock: number
  sku?: string | null
}

export type AdminProductImage = {
  id?: string
  url: string
  sortOrder: number
}

export type AdminProductItem = {
  id: string
  name: string
  slug: string
  categoryId: number | null
  categoryName?: string
  description: string | null
  material: string | null
  price: number
  comparePrice: number | null
  weightGram: number
  isActive: boolean
  isNew: boolean
  isBestSeller: boolean
  images: string[]
  variants: Array<{
    id: string
    size: string
    color: string
    stock: number
    sku: string | null
  }>
  totalStock: number
  createdAt: string
}

export type AdminProductInput = {
  id?: string
  name: string
  slug?: string
  categoryId?: number | null
  category?: string
  description: string
  material: string
  price: number
  comparePrice?: number | null
  weightGram?: number
  isActive?: boolean
  isNew?: boolean
  isBestSeller?: boolean
  images: string[]
  variants: Array<{
    id?: string
    size: string
    color: string
    stock: number
    sku?: string | null
  }>
}

export type VariantStockUpdateItem = {
  variantId: string
  expectedStock: number
  newStock: number
}

export type AdminVariantStockRow = {
  variantId: string
  productId: string
  productName: string
  productImage: string
  size: string
  color: string
  sku: string | null
  stock: number
}

// ---------------------------------------------------------------------------
// Voucher Admin Domain Types & Rules
// ---------------------------------------------------------------------------

export type VoucherDiscountType = 'percent' | 'fixed'

export type AdminVoucherItem = {
  id: string
  code: string
  type: VoucherDiscountType
  typeLabel: 'Persen' | 'Nominal'
  value: number
  minPurchase: number
  maxDiscount: number | null
  quota: number | null
  usedCount: number
  startsAt: string | null
  endsAt: string | null
  isActive: boolean
}

export type AdminVoucherInput = {
  code: string
  type: VoucherDiscountType
  value: number
  minPurchase: number
  maxDiscount?: number | null
  quota?: number | null
  startsAt?: string | null
  endsAt?: string | null
  isActive?: boolean
}

export function validateVoucherInput(input: AdminVoucherInput): { valid: boolean; message?: string } {
  const code = input.code.trim().toUpperCase()
  if (!code || !/^[A-Z0-9_-]+$/.test(code)) {
    return {
      valid: false,
      message: 'Kode voucher hanya boleh berisi huruf kapital, angka, tanda hubung, atau garis bawah.',
    }
  }

  if (input.value <= 0) {
    return { valid: false, message: 'Nilai diskon harus lebih besar dari 0.' }
  }

  if (input.type === 'percent' && input.value > 100) {
    return { valid: false, message: 'Diskon persentase tidak boleh lebih dari 100%.' }
  }

  if (input.type === 'fixed' && input.maxDiscount != null && input.maxDiscount > 0) {
    return { valid: false, message: 'Maksimum diskon hanya berlaku untuk voucher tipe persentase.' }
  }

  if (input.minPurchase < 0) {
    return { valid: false, message: 'Minimum belanja tidak boleh negatif.' }
  }

  if (input.quota != null && input.quota < 1) {
    return { valid: false, message: 'Kuota penggunaan minimal 1 atau tidak terbatas.' }
  }

  if (input.startsAt && input.endsAt) {
    const start = new Date(input.startsAt).getTime()
    const end = new Date(input.endsAt).getTime()
    if (isNaN(start) || isNaN(end) || end < start) {
      return { valid: false, message: 'Tanggal berakhir voucher tidak boleh sebelum tanggal mulai.' }
    }
  }

  return { valid: true }
}

// ---------------------------------------------------------------------------
// Image Upload Domain Types & Rules
// ---------------------------------------------------------------------------

export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
export const MAX_IMAGE_FILE_SIZE_BYTES = 5 * 1024 * 1024 // 5MB

export type SignedUploadUrlResult = {
  signedUrl: string
  token: string
  path: string
  publicUrl: string
}

export function validateImageUploadRequest(
  contentType: string,
  size?: number
): { valid: boolean; message?: string } {
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(contentType as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
    return {
      valid: false,
      message: 'Format gambar tidak didukung. Gunakan format JPG, PNG, atau WebP.',
    }
  }

  if (size != null && size > MAX_IMAGE_FILE_SIZE_BYTES) {
    return {
      valid: false,
      message: 'Ukuran file gambar melebihi batas maksimum 5MB.',
    }
  }

  return { valid: true }
}

/**
 * Validates whether an order status transition is allowed by business rules.
 */
export function validateStatusTransition(
  currentStatus: OrderStatus,
  newStatus: OrderStatus,
  trackingNumber?: string | null
): { allowed: boolean; errorCode?: string; message?: string } {
  // Direct cancellation of paid order is strictly forbidden
  if (currentStatus === 'paid' && newStatus === 'cancelled') {
    return {
      allowed: false,
      errorCode: 'ORDER_PAID_CANNOT_CANCEL',
      message: 'Pesanan yang sudah dibayar tidak dapat dibatalkan langsung. Silakan proses pengembalian dana terlebih dahulu.',
    }
  }

  // 1. paid -> processing
  if (currentStatus === 'paid' && newStatus === 'processing') {
    return { allowed: true }
  }

  // 2. processing -> shipped (tracking number required)
  if (currentStatus === 'processing' && newStatus === 'shipped') {
    const trimmed = trackingNumber?.trim()
    if (!trimmed) {
      return {
        allowed: false,
        errorCode: 'TRACKING_NUMBER_REQUIRED',
        message: 'Nomor resi wajib diisi untuk mengubah status menjadi Dikirim.',
      }
    }
    return { allowed: true }
  }

  // 3. shipped -> completed
  if (currentStatus === 'shipped' && newStatus === 'completed') {
    return { allowed: true }
  }

  // 4. shipped -> shipped (allowed typo fix for tracking number)
  if (currentStatus === 'shipped' && newStatus === 'shipped') {
    const trimmed = trackingNumber?.trim()
    if (!trimmed) {
      return {
        allowed: false,
        errorCode: 'TRACKING_NUMBER_REQUIRED',
        message: 'Nomor resi tidak boleh kosong.',
      }
    }
    return { allowed: true }
  }

  // 5. pending_payment -> cancelled
  if (currentStatus === 'pending_payment' && newStatus === 'cancelled') {
    return { allowed: true }
  }

  return {
    allowed: false,
    errorCode: 'INVALID_STATUS_TRANSITION',
    message: `Transisi status dari '${currentStatus}' ke '${newStatus}' tidak diizinkan.`,
  }
}

/**
 * Maps database order status to Indonesian display label
 */
export function mapOrderStatusLabel(status: OrderStatus): string {
  switch (status) {
    case 'pending_payment':
      return 'Menunggu pembayaran'
    case 'paid':
      return 'Perlu diproses'
    case 'processing':
      return 'Diproses'
    case 'shipped':
      return 'Dikirim'
    case 'completed':
      return 'Selesai'
    case 'cancelled':
      return 'Dibatalkan'
    case 'expired':
      return 'Kedaluwarsa'
    default:
      return status
  }
}
