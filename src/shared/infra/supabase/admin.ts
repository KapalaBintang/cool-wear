import 'server-only'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { publicEnv, serverEnv } from '@/shared/config/env'
import type { Database } from './types'

let cachedAdmin: SupabaseClient<Database> | null = null

/**
 * Server-only Supabase client initialized with the SERVICE_ROLE key.
 * Bypasses RLS. Used ONLY in server infrastructure code (repositories, webhook handlers).
 */
export function supabaseAdmin(): SupabaseClient<Database> {
  if (cachedAdmin) return cachedAdmin

  cachedAdmin = createClient<Database>(
    publicEnv.NEXT_PUBLIC_SUPABASE_URL,
    serverEnv.SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }
  )

  return cachedAdmin
}
