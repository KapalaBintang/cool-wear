import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/shared/infra/supabase/types'
import { UnauthorizedError, ForbiddenError } from '@/shared/errors'
import type { AdminUser } from '../domain/types'

/**
 * Validates that the active request has an authenticated session AND an admin role in profiles.
 * Strict security requirement: Uses auth.getUser() (NEVER getSession()) to re-verify token validity against Supabase Auth.
 */
export async function requireAdmin(supabase: SupabaseClient<Database>): Promise<AdminUser> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    throw new UnauthorizedError(
      'User session is invalid or expired',
      'Sesi admin telah berakhir atau tidak valid. Silakan masuk kembali.'
    )
  }

  // Profile role check (subject to RLS policy 'admin read own profile' or service client)
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, full_name, role')
    .eq('id', user.id)
    .single()

  if (profileError || !profile || profile.role !== 'admin') {
    throw new ForbiddenError(
      `User ${user.id} is not an authorized administrator`,
      'Akses ditolak. Akun ini tidak memiliki hak akses administrator.'
    )
  }

  return {
    id: user.id,
    email: user.email ?? '',
    fullName: profile.full_name,
    role: 'admin',
  }
}
