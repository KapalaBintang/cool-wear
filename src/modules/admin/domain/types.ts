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
