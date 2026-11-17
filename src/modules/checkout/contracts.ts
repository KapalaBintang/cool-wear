export type {
  CheckoutBuyer,
  CheckoutItem,
  CheckoutShipping,
  CreateCheckoutInput,
  CheckoutResult,
  BuyerOrderItemDto,
  BuyerOrderPaymentDto,
  BuyerOrderDto,
  OrderRecord,
} from './domain/types'

export type {
  OrderRepository,
  CreateOrderDbParams,
  ShippingVerifier,
  OrderPaymentCreator,
} from './application/ports'

export type { RegenerateOrderPaymentInput } from './application/regenerate-order-payment'
export type {
  SyncOrderPaymentsInput,
  SyncOrderPaymentsResult,
} from './application/sync-order-payments'
export type {
  ExpireStaleOrdersParams,
  ExpireStaleOrdersResult,
} from './application/expire-stale-orders'

export type CreateCheckoutFn = (
  input: import('./domain/types').CreateCheckoutInput,
  now?: Date,
) => Promise<import('./domain/types').CheckoutResult>

export type RegenerateOrderPaymentFn = (
  input: import('./application/regenerate-order-payment').RegenerateOrderPaymentInput,
  now?: Date,
) => Promise<import('@/modules/payments/contracts').PaymentRecord>

export type GetOrderForBuyerFn = (
  orderNumber: string,
  phone: string,
) => Promise<import('./domain/types').BuyerOrderDto>

export type SyncOrderPaymentsFn = (
  input: import('./application/sync-order-payments').SyncOrderPaymentsInput,
) => Promise<import('./application/sync-order-payments').SyncOrderPaymentsResult>

export type ExpireStaleOrdersFn = (
  params?: import('./application/expire-stale-orders').ExpireStaleOrdersParams,
) => Promise<import('./application/expire-stale-orders').ExpireStaleOrdersResult>
