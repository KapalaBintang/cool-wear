export type {
  PaymentMethod,
  PaymentMethodType,
  PaymentStatus,
  PaymentChoice,
  PaymentOrderDto,
  PaymentRecord,
} from './domain/types'

export {
  canPay,
  canCreateVaPayment,
  getRemainingOrderSeconds,
  isSufficientAmount,
  MAX_PAYMENT_ATTEMPTS,
  MIN_PAYMENT_AMOUNT,
  QRIS_EXPIRY_SECONDS,
  VA_MIN_EXPIRY_SECONDS,
} from './domain/types'

export type {
  PaymentGateway,
  PaymentRepository,
  OrderSettlement,
  OrderState,
  WebhookEventRepository,
  WebhookEventRecord,
  GatewayCreatePaymentResult,
  GatewayPaymentStatus,
} from './application/ports'

export type {
  ApplyPaymentStatusOpts,
  ApplyPaymentStatusResult,
} from './application/apply-payment-status'

export type {
  WebhookHandlerResult,
} from './application/handle-webhook'

export type {
  ReconcileParams,
  ReconcileResult,
} from './application/reconcile-pending-payments'

export type {
  SyncPaymentsForOrderResult,
} from './application/sync-payments-for-order'

export type ListPaymentMethodsFn = () => Promise<import('./domain/types').PaymentMethod[]>

export type CreatePaymentForOrderFn = (
  order: import('./domain/types').PaymentOrderDto,
  choice: import('./domain/types').PaymentChoice,
  now?: Date,
) => Promise<import('./domain/types').PaymentRecord>

export type ApplyPaymentStatusFn = (
  paymentRef: string,
  opts?: import('./application/apply-payment-status').ApplyPaymentStatusOpts,
) => Promise<import('./application/apply-payment-status').ApplyPaymentStatusResult>

export type HandleWebhookFn = (
  rawBody: string,
  signatureHeader?: string | null,
) => Promise<import('./application/handle-webhook').WebhookHandlerResult>

export type ReconcilePendingPaymentsFn = (
  params?: import('./application/reconcile-pending-payments').ReconcileParams,
) => Promise<import('./application/reconcile-pending-payments').ReconcileResult>

export type SyncPaymentsForOrderFn = (
  orderId: string,
  opts?: { now?: Date },
) => Promise<import('./application/sync-payments-for-order').SyncPaymentsForOrderResult>

export type RefreshPaymentsForOrderFn = (
  orderId: string,
  opts?: { now?: Date },
) => Promise<void>
