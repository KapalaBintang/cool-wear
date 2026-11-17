/**
 * Standard Indonesian Phone Normalizer.
 * Strips non-digit formatting and converts +62/62/8 prefixes to canonical '08...' format.
 * Used for both persisting buyer phone and performing order lookup verification.
 */
export function normalizePhone(raw: string): string {
  if (!raw) return ''
  const digits = raw.replace(/\D/g, '')

  if (digits.startsWith('62')) {
    return '0' + digits.slice(2)
  }

  if (digits.startsWith('8')) {
    return '0' + digits
  }

  return digits
}

/**
 * Validates Indonesian mobile phone number format.
 * Standard format starts with 08 and has 10 to 13 digits.
 */
export function isValidIndonesianPhone(phone: string): boolean {
  const normalized = normalizePhone(phone)
  return /^08[1-9][0-9]{7,10}$/.test(normalized)
}
