import type {
  AdminOrderDetail,
  AdminOrderSummary,
  DashboardStats,
  ListOrdersQuery,
  ManualRefundItem,
  TransitionOrderInput,
} from '../domain/types'

export interface AdminRepository {
  verifyAdminRole(userId: string): Promise<boolean>
  getDashboardMetrics(): Promise<DashboardStats>
  listOrders(query: ListOrdersQuery): Promise<{ orders: AdminOrderSummary[]; total: number }>
  getOrderDetail(id: string): Promise<AdminOrderDetail | null>
  transitionOrderStatus(input: TransitionOrderInput): Promise<AdminOrderDetail>
  listManualRefunds(): Promise<ManualRefundItem[]>
  markPaymentRefunded(input: { paymentId: string; note: string; actorId: string }): Promise<void>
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
