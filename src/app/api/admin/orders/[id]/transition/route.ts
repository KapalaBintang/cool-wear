import { z } from 'zod'
import { withErrorHandling, parseBody, verifyOrigin, jsonAdminOk } from '@/shared/http'
import { createServerSupabaseClient } from '@/shared/infra/supabase/server'
import { container } from '@/container'
import type { OrderStatus } from '@/modules/admin'

export const dynamic = 'force-dynamic'

const orderStatusEnum = z.enum([
  'pending_payment',
  'paid',
  'processing',
  'shipped',
  'completed',
  'cancelled',
  'expired',
])

const transitionSchema = z.object({
  expectedStatus: orderStatusEnum,
  newStatus: orderStatusEnum,
  trackingNumber: z.string().optional().nullable(),
})

export const POST = withErrorHandling(async (req, context) => {
  verifyOrigin(req)

  const params = await context.params
  const orderId = String(params?.id ?? '')

  const body = await parseBody(req, transitionSchema)
  const supabase = await createServerSupabaseClient()

  const updatedOrder = await container.admin.transitionOrderStatus(supabase, {
    orderId,
    expectedStatus: body.expectedStatus as OrderStatus,
    newStatus: body.newStatus as OrderStatus,
    trackingNumber: body.trackingNumber,
  })

  return jsonAdminOk({ order: updatedOrder })
})
