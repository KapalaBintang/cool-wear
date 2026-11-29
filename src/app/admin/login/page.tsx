'use client'

import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { Lock, ArrowRight, AlertCircle, Loader2 } from 'lucide-react'

export default function AdminLoginPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const redirectTo = searchParams.get('redirectTo') || '/admin'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)
    setLoading(true)

    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      })

      const data = await res.json()

      if (!res.ok) {
        setErrorMessage(data?.error?.userMessage || 'Email atau kata sandi tidak valid.')
        return
      }

      router.push(redirectTo)
      router.refresh()
    } catch {
      setErrorMessage('Terjadi kendala jaringan. Silakan coba beberapa saat lagi.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-chalk px-4 text-ink">
      <div className="w-full max-w-md border border-line bg-surface p-6 shadow-xl sm:p-8">
        <div className="mb-6 text-center">
          <Link href="/" className="display inline-flex items-center gap-2.5 text-2xl">
            <span className="mark mark--initial" aria-hidden="true">C</span>
            <span>Coolwear</span>
          </Link>
          <div className="mt-2 inline-flex items-center gap-1.5 border border-line px-2 py-0.5 text-[9px] font-bold uppercase tracking-[.14em] text-ink/60">
            <Lock size={11} /> Admin Panel
          </div>
          <h1 className="display mt-4 text-2xl font-bold tracking-tight">Masuk Panel Toko</h1>
          <p className="mt-1 text-xs text-ink/55">
            Gunakan akun administrator terdaftar untuk mengakses panel admin Coolwear.
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 border border-flare/30 bg-flare/5 p-3 text-xs text-flare"
          >
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-[.12em] text-ink/65">
              Email Administrator
            </label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@coolwear.example"
              className="min-h-10 w-full border border-line bg-chalk px-3 text-sm outline-none transition focus:border-pitch focus:ring-2 focus:ring-pitch/10"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-[.12em] text-ink/65">
              Kata Sandi
            </label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="min-h-10 w-full border border-line bg-chalk px-3 text-sm outline-none transition focus:border-pitch focus:ring-2 focus:ring-pitch/10"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-10 w-full items-center justify-center gap-2 border border-ink bg-ink px-4 text-xs font-bold uppercase tracking-[.12em] text-chalk transition hover:border-pitch hover:bg-pitch disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 size={14} className="animate-spin" /> Memeriksa...
              </>
            ) : (
              <>
                Masuk ke Panel <ArrowRight size={14} />
              </>
            )}
          </button>
        </form>

        <div className="mt-6 border-t border-line pt-4 text-center">
          <Link href="/" className="text-[11px] text-ink/45 hover:text-ink">
            ← Kembali ke Toko Storefront
          </Link>
        </div>
      </div>
    </div>
  )
}
