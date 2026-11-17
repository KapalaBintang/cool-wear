/**
 * Admin Module Public API
 * Only export what other modules and application layer require.
 */

export * from './domain/types'
export { requireAdmin } from './application/require-admin'
export {
  createGetDashboardStats,
  zeroFillSalesDaily,
  formatDayLabel,
  formatIsoDateJakarta,
} from './application/get-dashboard-stats'
export { createListAdminOrders } from './application/list-admin-orders'
export { createGetAdminOrderDetail } from './application/get-admin-order-detail'
export {
  createTransitionOrderStatus,
  type TransitionOrderUseCaseInput,
} from './application/transition-order-status'
export { createListManualRefunds } from './application/list-manual-refunds'
export {
  createMarkPaymentRefunded,
  type MarkRefundedUseCaseInput,
} from './application/mark-payment-refunded'
export type { AdminRepository, AuditLogger } from './application/ports'
export { SupabaseAdminRepository } from './infrastructure/supabase-admin-repository'
