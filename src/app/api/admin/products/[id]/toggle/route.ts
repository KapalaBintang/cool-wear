import { z } from 'zod'
import { withErrorHandling, parseBody, verifyOrigin, jsonAdminOk } from '@/shared/http'
import { createServerSupabaseClient } from '@/shared/infra/supabase/server'
import { container } from '@/container'

export const dynamic = 'force-dynamic'

const toggleSchema = z.object({
  isActive: z.boolean(),
})

export const POST = withErrorHandling(async (req, context) => {
  verifyOrigin(req)
  const params = await context.params
  const id = String(params?.id ?? '')
  const body = await parseBody(req, toggleSchema)

  const supabase = await createServerSupabaseClient()
  const result = await container.admin.toggleProductActive(supabase, id, body.isActive)

  return jsonAdminOk(result)
})
