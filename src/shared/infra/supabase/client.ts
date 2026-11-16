import { createBrowserClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './types'

let browserClient: SupabaseClient<Database> | null = null

/**
 * Browser-safe Supabase client using public URL and Anon Key.
 * Subject to RLS policies (e.g. read active catalog).
 */
export function createClient(): SupabaseClient<Database> {
  if (browserClient) return browserClient

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co'
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-anon-key'

  browserClient = createBrowserClient<Database>(url, anonKey)
  return browserClient
}
