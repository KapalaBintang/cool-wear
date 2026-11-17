import type { DashboardStats, DailySalesPoint } from '../domain/types'
import type { AdminRepository } from './ports'

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'
]

/**
 * Formats a Date object in 'Asia/Jakarta' into 'DD Mon' (e.g., '01 Mei')
 */
export function formatDayLabel(date: Date): string {
  const parts = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
  }).formatToParts(date)

  const day = parts.find((p) => p.type === 'day')?.value ?? String(date.getDate()).padStart(2, '0')
  const month = parts.find((p) => p.type === 'month')?.value ?? MONTH_NAMES[date.getMonth()]
  return `${day} ${month}`
}

/**
 * Returns 'YYYY-MM-DD' formatted in 'Asia/Jakarta'
 */
export function formatIsoDateJakarta(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

/**
 * Zero-fills daily sales data for the last 30 consecutive calendar days.
 * Pure application logic: guarantees 30 data points even if sales data has gaps.
 */
export function zeroFillSalesDaily(
  rawPoints: Array<{ day: string; revenue: number; orders: number }>,
  referenceDate = new Date()
): DailySalesPoint[] {
  const resultMap = new Map<string, { revenue: number; orders: number }>()

  for (const point of rawPoints) {
    resultMap.set(point.day, {
      revenue: point.revenue ?? 0,
      orders: point.orders ?? 0,
    })
  }

  const result: DailySalesPoint[] = []

  // Generate 30 days up to referenceDate
  for (let i = 29; i >= 0; i--) {
    const d = new Date(referenceDate)
    d.setDate(d.getDate() - i)

    const rawDate = formatIsoDateJakarta(d)
    const dayLabel = formatDayLabel(d)

    const existing = resultMap.get(rawDate)
    result.push({
      day: dayLabel,
      rawDate,
      amount: existing?.revenue ?? 0,
      orders: existing?.orders ?? 0,
    })
  }

  return result
}

export function createGetDashboardStats(repo: AdminRepository) {
  return async (): Promise<DashboardStats> => {
    return repo.getDashboardMetrics()
  }
}
