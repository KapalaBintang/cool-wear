import type { Cache } from '@/shared/ports/cache'

interface CacheEntry {
  expiresAt: number
  value: unknown
}

/**
 * In-memory TTL cache adapter.
 * Useful for local execution, dev, and single-instance environments.
 * Evicts expired keys on read.
 */
export class MemoryCache implements Cache {
  private store = new Map<string, CacheEntry>()

  async get<T>(key: string): Promise<T | null> {
    const entry = this.store.get(key)
    if (!entry) return null

    if (Date.now() > entry.expiresAt) {
      this.store.delete(key)
      return null
    }

    return entry.value as T
  }

  async set<T>(key: string, value: T, ttlMs: number): Promise<void> {
    this.store.set(key, {
      expiresAt: Date.now() + ttlMs,
      value,
    })
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key)
  }

  async clear(): Promise<void> {
    this.store.clear()
  }

  size(): number {
    return this.store.size
  }
}
