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
export { createListCustomers } from './application/list-customers'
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
export { createListAdminProducts } from './application/list-admin-products'
export { createCreateAdminProduct } from './application/create-admin-product'
export { createUpdateAdminProduct } from './application/update-admin-product'
export { createToggleProductActive } from './application/toggle-product-active'
export { createDeleteAdminProduct } from './application/delete-admin-product'
export { createUpdateVariantStock } from './application/update-variant-stock'
export { createListAdminVouchers } from './application/list-admin-vouchers'
export { createCreateAdminVoucher } from './application/create-admin-voucher'
export { createUpdateAdminVoucher } from './application/update-admin-voucher'
export { createToggleVoucherActive } from './application/toggle-voucher-active'
export { createDeleteAdminVoucher } from './application/delete-admin-voucher'
export { createCreateProductImageUploadUrl } from './application/create-product-image-upload-url'
export type { AdminRepository, AuditLogger } from './application/ports'
export { SupabaseAdminRepository } from './infrastructure/supabase-admin-repository'
