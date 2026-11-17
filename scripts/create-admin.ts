/**
 * Admin Creation Script
 *
 * Security Requirements:
 * - Uses supabase.auth.admin.createUser (NEVER inserts directly into auth.users).
 * - Reads credentials interactively from terminal (NEVER from hardcoded files or CLI flags).
 * - Sets profile role to 'admin'.
 *
 * Usage:
 *   node --experimental-strip-types scripts/create-admin.ts
 */

import * as readline from 'node:readline/promises'
import { stdin as input, stdout as output } from 'node:process'
import { createClient } from '@supabase/supabase-js'

// Load .env.local if present
try {
  process.loadEnvFile?.('.env.local')
} catch {
  try {
    process.loadEnvFile?.('.env')
  } catch {
    // Ignore
  }
}

async function main() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !serviceRoleKey) {
    console.error('Error: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in env.')
    process.exit(1)
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })

  const rl = readline.createInterface({ input, output })

  try {
    console.log('--- JPSCO Admin User Creation ---')
    const email = (await rl.question('Email admin: ')).trim()
    if (!email || !email.includes('@')) {
      console.error('Error: Format email tidak valid.')
      process.exit(1)
    }

    const fullName = (await rl.question('Nama lengkap (opsional): ')).trim() || null

    const password = (await rl.question('Password admin (min. 8 karakter): ')).trim()
    if (!password || password.length < 8) {
      console.error('Error: Password minimal 8 karakter.')
      process.exit(1)
    }

    console.log('\nCreating user in Supabase Auth...')

    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName,
      },
    })

    if (authError || !authData.user) {
      console.error(`Gagal membuat akun admin di Supabase Auth: ${authError?.message}`)
      process.exit(1)
    }

    const userId = authData.user.id

    console.log(`User auth created (ID: ${userId}). Assigning admin role in public.profiles...`)

    const { error: profileError } = await supabase.from('profiles').upsert({
      id: userId,
      full_name: fullName,
      role: 'admin',
    })

    if (profileError) {
      console.error(`Gagal menetapkan profil admin: ${profileError.message}`)
      process.exit(1)
    }

    console.log(`\nSukses! Admin dengan email ${email} berhasil dibuat dan diaktifkan.`)
  } finally {
    rl.close()
  }
}

main().catch((err) => {
  console.error('Fatal error:', err)
  process.exit(1)
})
