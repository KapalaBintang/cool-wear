export type PaymentMethodType = 'va' | 'qris';

export type PaymentStatus = 'pending' | 'paid' | 'expired' | 'canceled';

export interface PaymentMethod {
  type: PaymentMethodType;
  displayName: string;
  bankCode?: string;
  logoUrl?: string;
  minAmount: number;
  maxAmount?: number;
}

export type PaymentChoice =
  | { type: 'qris' }
  | { type: 'va'; channelCode: string };

export interface PaymentOrderDto {
  orderId: string;
  orderNumber: string;
  total: number;
  expiresAt: string;
  buyer: {
    name: string;
    phone: string;
    email: string;
  };
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  provider: string;
  method: string;
  providerRef: string;
  amount: number;
  status: PaymentStatus;
  vaNumber?: string | null;
  qrString?: string | null;
  paymentUrl?: string | null;
  expiresAt?: string | null;
  createdAt: string;
  paidAt?: string | null;
  lastCheckedAt?: string | null;
  needsManualRefund?: boolean;
}

export const MIN_PAYMENT_AMOUNT = 10000;
export const QRIS_EXPIRY_SECONDS = 300;
export const VA_MIN_EXPIRY_SECONDS = 3600;
export const MAX_PAYMENT_ATTEMPTS = 5;

/**
 * Checks if the order is still within its payable time window.
 * Explicitly requires `now: Date` for purity and deterministic testing.
 */
export function canPay(order: { expiresAt: string }, now: Date): boolean {
  const expiry = new Date(order.expiresAt).getTime();
  if (Number.isNaN(expiry)) return false;
  return now.getTime() < expiry;
}

/**
 * Returns remaining seconds until order expiration.
 */
export function getRemainingOrderSeconds(order: { expiresAt: string }, now: Date): number {
  const expiry = new Date(order.expiresAt).getTime();
  if (Number.isNaN(expiry)) return 0;
  return Math.floor((expiry - now.getTime()) / 1000);
}

/**
 * VA expiry must be at least 3600s (1 hour).
 * If remaining order duration is less than 3600s, VA cannot be created.
 */
export function canCreateVaPayment(order: { expiresAt: string }, now: Date): boolean {
  return getRemainingOrderSeconds(order, now) >= VA_MIN_EXPIRY_SECONDS;
}

/**
 * Checks if the payment amount satisfies minimum threshold (10,000 IDR).
 */
export function isSufficientAmount(amount: number, minRequired = MIN_PAYMENT_AMOUNT): boolean {
  return Number.isInteger(amount) && amount >= minRequired;
}
