import type { PaymentChoice, PaymentRecord } from '@/modules/payments/contracts'

export interface CheckoutBuyer {
  name: string
  phone: string
  email: string
  addressLine: string
  provinceName?: string | null
  cityName?: string | null
  districtName?: string | null
  subdistrictName?: string | null
  destinationId: number
  destinationLabel?: string | null
  postalCode?: string | null
  note?: string | null
}

export interface CheckoutItem {
  variantId: string
  quantity: number
}

export interface CheckoutShipping {
  courier: string
  service: string
}

export interface CreateCheckoutInput {
  idempotencyKey?: string | null
  buyer: CheckoutBuyer
  items: CheckoutItem[]
  shipping: CheckoutShipping
  voucherCode?: string | null
  paymentChoice: PaymentChoice
}

export interface CheckoutResult {
  orderId: string
  orderNumber: string
  total: number
  status: string
  expiresAt: string
  payment: PaymentRecord
}

export interface BuyerOrderItemDto {
  productName: string
  size: string
  color: string
  unitPrice: number
  qty: number
  weightGram: number
}

export interface BuyerOrderPaymentDto {
  method: string
  amount: number
  status: string
  vaNumber?: string | null
  qrString?: string | null
  paymentUrl?: string | null
  expiresAt?: string | null
  needsManualRefund?: boolean
}

export interface BuyerOrderDto {
  orderNumber: string
  status: string
  buyerName: string
  buyerEmail: string | null
  addressLine: string
  destinationLabel: string | null
  postalCode: string | null
  note: string | null
  courier: string
  courierService: string
  shippingCost: number
  subtotal: number
  discount: number
  total: number
  expiresAt: string
  createdAt: string
  serverNow: string
  paymentNeedsAttention?: boolean
  trackingNumber?: string | null
  items: BuyerOrderItemDto[]
  payment?: BuyerOrderPaymentDto | null
}

export interface OrderRecord {
  id: string
  orderNumber: string
  status: string
  buyerName: string
  buyerPhone: string
  buyerEmail: string | null
  addressLine: string
  destinationId: string
  destinationLabel: string | null
  postalCode: string | null
  note: string | null
  courier: string
  courierService: string
  shippingCost: number
  subtotal: number
  discount: number
  total: number
  expiresAt: string
  paidAt: string | null
  createdAt: string
  updatedAt: string
}
