'use client'

import { useEffect, useState } from 'react'
import { Moon, Sun } from 'lucide-react'

export function ThemeToggle() {
  const [isDark, setIsDark] = useState(false)

  useEffect(() => {
    const savedTheme = document.cookie.split('; ').find(value => value.startsWith('jpsco-theme='))?.split('=')[1]
    const shouldUseDark = savedTheme === 'dark'
    document.documentElement.classList.toggle('dark', shouldUseDark)
    setIsDark(shouldUseDark)
  }, [])

  const toggleTheme = () => {
    const nextIsDark = !document.documentElement.classList.contains('dark')
    document.documentElement.classList.toggle('dark', nextIsDark)
    document.cookie = `jpsco-theme=${nextIsDark ? 'dark' : 'light'}; Path=/; Max-Age=31536000; SameSite=Lax`
    setIsDark(nextIsDark)
  }

  return <button type="button" onClick={toggleTheme} aria-label={`Aktifkan tema ${isDark ? 'terang' : 'gelap'}`} aria-pressed={isDark} className="inline-flex size-10 items-center justify-center" title={isDark ? 'Gunakan tema terang' : 'Gunakan tema gelap'}>
    {isDark ? <Sun size={19} strokeWidth={1.5} /> : <Moon size={19} strokeWidth={1.5} />}
  </button>
}
