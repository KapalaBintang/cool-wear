import { z } from 'zod'
import { withErrorHandling, parseBody, verifyOrigin, jsonAdminOk } from '@/shared/http'
import { createServerSupabaseClient } from '@/shared/infra/supabase/server'
import { container } from '@/container'
import { UnauthorizedError } from '@/shared/errors'

export const dynamic = 'force-dynamic'

const loginSchema = z.object({
  email: z.string().email('Format email tidak valid'),
  password: z.string().min(1, 'Kata sandi wajib diisi'),
})

export const POST = withErrorHandling(async (req) => {
  // 1. Verify Origin for mutating request
  verifyOrigin(req)

  // 2. Parse and validate body
  const body = await parseBody(req, loginSchema)

  // 3. Supabase Auth sign in with password using SSR cookie client
  const supabase = await createServerSupabaseClient()
  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email: body.email,
    password: body.password,
  })

  // Generic error to prevent username/email enumeration
  const genericAuthError = new UnauthorizedError(
    'Invalid credentials or not authorized',
    'Email atau kata sandi tidak valid.'
  )

  if (authError || !authData.user) {
    throw genericAuthError
  }

  // 4. Verify profile role is 'admin' via container
  const isAdmin = await container.admin.verifyAdminRole(authData.user.id)

  if (!isAdmin) {
    // Force sign out non-admin session
    await supabase.auth.signOut()
    throw genericAuthError
  }

  return jsonAdminOk({
    success: true,
    user: {
      id: authData.user.id,
      email: authData.user.email,
    },
  })
})
