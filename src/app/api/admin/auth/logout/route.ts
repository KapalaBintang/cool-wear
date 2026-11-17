import { withErrorHandling, verifyOrigin, jsonAdminOk } from '@/shared/http'
import { createServerSupabaseClient } from '@/shared/infra/supabase/server'

export const dynamic = 'force-dynamic'

export const POST = withErrorHandling(async (req) => {
  verifyOrigin(req)

  const supabase = await createServerSupabaseClient()
  await supabase.auth.signOut()

  return jsonAdminOk({ success: true })
})
