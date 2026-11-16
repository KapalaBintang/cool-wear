/**
 * Formats an integer Rupiah amount into Indonesian currency representation.
 * Money is always integer Rupiah. Never floats.
 *
 * Example: 129000 -> "Rp129.000"
 */
export function formatRupiah(value: number): string {
  const rounded = Math.round(value)
  return `Rp${new Intl.NumberFormat('id-ID').format(rounded)}`
}
