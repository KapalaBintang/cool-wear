import { logger } from '@/shared/lib/logger'
import type { OrderRepository } from './ports'

export interface ExpireStaleOrdersDeps {
  orderRepo: OrderRepository
  refreshPaymentsForOrder: (orderId: string, opts?: { now?: Date }) => Promise<void>
}

export interface ExpireStaleOrdersParams {
  limit?: number
  timeBudgetMs?: number
  now?: Date
}

export interface ExpireStaleOrdersResult {
  checkedCount: number
  expiredCount: number
}

export function createExpireStaleOrders({
  orderRepo,
  refreshPaymentsForOrder,
}: ExpireStaleOrdersDeps) {
  return async function expireStaleOrders(
    params: ExpireStaleOrdersParams = {},
  ): Promise<ExpireStaleOrdersResult> {
    const limit = params.limit ?? 20
    const timeBudgetMs = params.timeBudgetMs ?? 8000
    const now = params.now ?? new Date()
    const startTime = Date.now()

    const staleOrders = await orderRepo.findStaleOrders(limit, now)
    let checkedCount = 0
    let expiredCount = 0

    for (const order of staleOrders) {
      if (Date.now() - startTime >= timeBudgetMs) {
        break
      }

      checkedCount++
      try {
        // Refresh payment status from gateway first (source of truth)
        await refreshPaymentsForOrder(order.id, { now })

        // Check if order remains pending_payment after refreshing payments
        const refreshed = await orderRepo.findById(order.id)
        if (refreshed && refreshed.status === 'pending_payment') {
          const expired = await orderRepo.expireOrder(order.id, 'expired')
          if (expired) {
            expiredCount++
          }
        }
      } catch (err) {
        logger.error('Failed to process stale order during expiry cycle', {
          orderId: order.id,
          orderNumber: order.orderNumber,
          error: String(err),
        })
      }
    }

    return { checkedCount, expiredCount }
  }
}
