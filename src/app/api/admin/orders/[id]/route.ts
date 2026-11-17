import { withErrorHandling, jsonAdminOk } from '@/shared/http'
import { createServerSupabaseClient } from '@/shared/infra/supabase/server'
import { container } from '@/container'

export const dynamic = 'force-dynamic'

export const GET = withErrorHandling(async (_req, context) => {
  const params = await context.params
  const orderId = String(params?.id ?? '')

  const supabase = await createServerSupabaseClient()
  const order = await container.admin.getOrderDetail(supabase, orderId)

  return jsonAdminOk({ order })
})
