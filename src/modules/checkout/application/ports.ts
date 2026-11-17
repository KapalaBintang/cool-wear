import type { BuyerOrderDto, OrderRecord } from '../domain/types'
import type { PaymentChoice, PaymentRecord } from '@/modules/payments/contracts'

export interface CreateOrderDbParams {
  buyer: {
    name: string
    phone: string
    email: string
    address_line: string
    province_name?: string | null
    city_name?: string | null
    district_name?: string | null
    subdistrict_name?: string | null
    destination_id: string
    destination_label?: string | null
    postal_code?: string | null
    note?: string | null
  }
  items: Array<{
    variant_id: string
    qty: number
  }>
  voucherCode?: string | null
  shipping: {
    courier: string
    service: string
    cost: number
    etd?: string | null
  }
  idempotencyKey?: string | null
}

export interface OrderRepository {
  createOrderWithStockReservation(params: CreateOrderDbParams): Promise<string>
  findById(orderId: string): Promise<OrderRecord | null>
  findByOrderNumber(orderNumber: string): Promise<OrderRecord | null>
  getBuyerOrder(orderNumber: string): Promise<BuyerOrderDto | null>
  findStaleOrders(limit: number, beforeDate: Date): Promise<OrderRecord[]>
  expireOrder(orderId: string, reason?: 'expired' | 'cancelled'): Promise<boolean>
}

export type ShippingVerifier = (args: {
  destinationId: number
  items: Array<{ variantId: string; quantity: number }>
  courier: string
  service: string
}) => Promise<{
  courier: string
  courierName: string
  service: string
  description: string
  cost: number
  etd: string
}>

export type OrderPaymentCreator = (
  order: {
    orderId: string
    orderNumber: string
    total: number
    expiresAt: string
    buyer: {
      name: string
      phone: string
      email: string
    }
  },
  choice: PaymentChoice,
  now?: Date,
) => Promise<PaymentRecord>
