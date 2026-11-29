import type {
  AdminOrderDetail,
  AdminOrderSummary,
  AdminProductInput,
  AdminProductItem,
  AdminVariantStockRow,
  AdminVoucherInput,
  AdminVoucherItem,
  CustomerSummary,
  DashboardStats,
  ListOrdersQuery,
  ManualRefundItem,
  SignedUploadUrlResult,
  TransitionOrderInput,
  VariantStockUpdateItem,
} from '../domain/types'

export interface AdminRepository {
  verifyAdminRole(userId: string): Promise<boolean>
  getDashboardMetrics(): Promise<DashboardStats>
  listOrders(query: ListOrdersQuery): Promise<{ orders: AdminOrderSummary[]; total: number }>
  listCustomers(query?: { search?: string }): Promise<CustomerSummary[]>
  getOrderDetail(id: string): Promise<AdminOrderDetail | null>
  transitionOrderStatus(input: TransitionOrderInput): Promise<AdminOrderDetail>
  listManualRefunds(): Promise<ManualRefundItem[]>
  markPaymentRefunded(input: { paymentId: string; note: string; actorId: string }): Promise<void>

  // Products & Stock
  listProducts(query?: { search?: string; category?: string }): Promise<AdminProductItem[]>
  getProduct(id: string): Promise<AdminProductItem | null>
  createProduct(input: AdminProductInput): Promise<{ id: string }>
  updateProduct(input: AdminProductInput & { id: string }): Promise<{ id: string }>
  toggleProductActive(id: string, isActive: boolean): Promise<{ id: string; isActive: boolean }>
  deleteProduct(id: string): Promise<{ id: string; action: 'archived' | 'deleted' }>
  countActiveProducts(): Promise<number>
  updateVariantStock(updates: VariantStockUpdateItem[]): Promise<void>
  listStockRows(query?: { search?: string }): Promise<AdminVariantStockRow[]>

  // Vouchers
  listVouchers(): Promise<AdminVoucherItem[]>
  getVoucher(id: string): Promise<AdminVoucherItem | null>
  createVoucher(input: AdminVoucherInput): Promise<{ id: string }>
  updateVoucher(id: string, input: Partial<AdminVoucherInput>): Promise<{ id: string }>
  toggleVoucherActive(id: string, isActive: boolean): Promise<{ id: string; isActive: boolean }>
  deleteVoucher(id: string): Promise<{ id: string; action: 'deactivated' | 'deleted' }>

  // Storage
  createProductImageUploadUrl(filename: string, contentType: string): Promise<SignedUploadUrlResult>
}

export interface OrderPaymentCanceller {
  cancelPayment(providerRef: string, reason: string): Promise<unknown>
}

export interface AuditLogger {
  log(event: {
    actorId: string
    action: string
    entity: string
    entityId?: string | null
    detail?: Record<string, unknown>
  }): Promise<void>
}
