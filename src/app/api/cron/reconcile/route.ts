import crypto from 'node:crypto'
import { container } from '@/container'
import { serverEnv } from '@/shared/config/env'
import { UnauthorizedError } from '@/shared/errors'
import { jsonOk, withErrorHandling } from '@/shared/http'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

function verifyCronSecret(authHeader: string | null | undefined): boolean {
  if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ')) {
    return false
  }

  const token = authHeader.slice(7).trim()
  const secret = serverEnv.CRON_SECRET

  if (!secret || secret.length < 32 || !token) {
    return false
  }

  const bufToken = Buffer.from(token)
  const bufSecret = Buffer.from(secret)

  if (bufToken.length !== bufSecret.length) {
    return false
  }

  return crypto.timingSafeEqual(bufToken, bufSecret)
}

export const GET = withErrorHandling(async (req) => {
  const authHeader = req.headers.get('authorization')
  if (!verifyCronSecret(authHeader)) {
    throw new UnauthorizedError('Invalid or missing CRON_SECRET', 'Akses tidak sah.')
  }

  // 1. Reconcile pending payments (source of truth check)
  const reconcileResult = await container.payments.reconcilePendingPayments({
    limit: 30,
    timeBudgetMs: 4000,
  })

  // 2. Expire stale orders that remain unpaid after payment refresh
  const expireResult = await container.checkout.expireStaleOrders({
    limit: 20,
    timeBudgetMs: 4000,
  })

  return jsonOk({
    reconciled: reconcileResult,
    expired: expireResult,
  })
})

export const POST = GET
