import { withErrorHandling, jsonAdminOk } from '@/shared/http'
import { createServerSupabaseClient } from '@/shared/infra/supabase/server'
import { container } from '@/container'

export const dynamic = 'force-dynamic'

export const GET = withErrorHandling(async (req) => {
  const url = new URL(req.url)
  const status = url.searchParams.get('status')
  const search = url.searchParams.get('search')
  const limit = url.searchParams.get('limit') ? Number(url.searchParams.get('limit')) : undefined
  const offset = url.searchParams.get('offset') ? Number(url.searchParams.get('offset')) : undefined

  const supabase = await createServerSupabaseClient()
  const result = await container.admin.listOrders(supabase, {
    status,
    search,
    limit,
    offset,
  })

  return jsonAdminOk(result)
})
