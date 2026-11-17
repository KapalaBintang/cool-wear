import type { DestinationSearch, Cache } from './ports'
import type { Destination } from '../domain/types'
import { ValidationError } from '@/shared/errors'

export interface SearchDestinationsOptions {
  destinationSearch: DestinationSearch
  cache: Cache
}

const DESTINATION_TTL_MS = 60 * 60 * 1000 // 1 hour for positive matches
const EMPTY_RESULT_TTL_MS = 60 * 1000 // 60 seconds for legitimate empty results

/**
 * Searches domestic destinations with caching and query sanitization.
 */
export async function searchDestinations(
  deps: SearchDestinationsOptions,
  query: string
): Promise<Destination[]> {
  const clean = (query || '').trim()
  const normalized = clean.toLowerCase()

  if (normalized.length < 3 || normalized.length > 60 || !/[a-z0-9]/i.test(normalized)) {
    throw new ValidationError(
      'Search query must be between 3 and 60 alphanumeric characters',
      'Kata kunci pencarian lokasi minimal 3 karakter alfanumerik.'
    )
  }

  const cacheKey = `loc:${normalized}`
  const cached = await deps.cache.get<Destination[]>(cacheKey)
  if (cached !== null) {
    return cached
  }

  const results = await deps.destinationSearch.search(clean)

  if (results.length > 0) {
    await deps.cache.set(cacheKey, results, DESTINATION_TTL_MS)
  } else {
    // Cache legitimate empty results for at most 60 seconds (per requirement 7)
    await deps.cache.set(cacheKey, [], EMPTY_RESULT_TTL_MS)
  }

  return results
}
