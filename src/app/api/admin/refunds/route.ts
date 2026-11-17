import { withErrorHandling, jsonAdminOk } from '@/shared/http'
import { createServerSupabaseClient } from '@/shared/infra/supabase/server'
import { container } from '@/container'

export const dynamic = 'force-dynamic'

export const GET = withErrorHandling(async () => {
  const supabase = await createServerSupabaseClient()
  const refunds = await container.admin.listManualRefunds(supabase)

  return jsonAdminOk({ refunds })
})
