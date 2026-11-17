import type { DestinationSearch, ShippingRateProvider } from '../application/ports'
import type { Destination, ShippingOption } from '../domain/types'
import {
  RajaOngkirDestinationResponseSchema,
  RajaOngkirCostResponseSchema,
  type RajaOngkirDestinationItem,
  type RajaOngkirCostItem,
} from './rajaongkir-schemas'
import { UpstreamError, ValidationError } from '@/shared/errors'

export interface RajaOngkirClientConfig {
  apiKey: string
  originId: string
  baseUrl?: string
  timeoutMs?: number
}

const DEFAULT_BASE_URL = 'https://rajaongkir.komerce.id/api/v1'
const DEFAULT_TIMEOUT_MS = 8000

/**
 * RajaOngkir / Komerce Shipping API Adapter.
 * Implements DestinationSearch and ShippingRateProvider ports.
 */
export class RajaOngkirClient implements DestinationSearch, ShippingRateProvider {
  private apiKey: string
  private originId: string
  private baseUrl: string
  private timeoutMs: number

  constructor(config: RajaOngkirClientConfig) {
    this.apiKey = config.apiKey
    this.originId = config.originId
    this.baseUrl = config.baseUrl || DEFAULT_BASE_URL
    this.timeoutMs = config.timeoutMs || DEFAULT_TIMEOUT_MS
  }

  /**
   * Constructs request headers in ONE centralized function.
   *
   * NOTE ON CLOUDFLARE WAF & USER-AGENT:
   * Cloudflare protects rajaongkir.komerce.id and immediately terminates TLS sockets (ECONNRESET)
   * if the User-Agent header is missing, empty, or identifies as the default undici/node agent.
   * Setting an explicit application identifier ('jpsco-store/1.0') allows Cloudflare's WAF
   * to accept the HTTP connection without impersonating a browser.
   * If RajaOngkir docs switch from header `key` to `Authorization: Bearer <key>`,
   * update this single function.
   */
  private buildHeaders(contentType?: string): Record<string, string> {
    const headers: Record<string, string> = {
      key: this.apiKey,
      'User-Agent': 'jpsco-store/1.0',
      Accept: 'application/json',
    }

    if (contentType) {
      headers['Content-Type'] = contentType
    }

    return headers
  }

  /**
   * Search domestic destination by keyword (city, district, subdistrict, zip code).
   */
  async search(query: string): Promise<Destination[]> {
    const cleanQuery = query.trim()
    const url = `${this.baseUrl}/destination/domestic-destination?search=${encodeURIComponent(cleanQuery)}&limit=10&offset=0`

    let res: Response
    try {
      res = await fetch(url, {
        method: 'GET',
        headers: this.buildHeaders(),
        signal: AbortSignal.timeout(this.timeoutMs),
        cache: 'no-store',
      })
    } catch (err: unknown) {
      console.error('[RajaOngkirClient] Network error during destination search:', err)
      throw new UpstreamError(
        'RajaOngkir network failure on destination search',
        'Pencarian lokasi sementara tidak dapat dihubungi. Silakan coba lagi.'
      )
    }

    const rawJson = await res.json().catch(() => null)
    const code = rawJson?.meta?.code ?? res.status

    // 404 = legitimately no destination found matching keyword
    if (code === 404) {
      return []
    }

    if (!res.ok && code !== 200) {
      const message = rawJson?.meta?.message || `HTTP ${res.status}`
      throw new UpstreamError(
        `RajaOngkir destination search error (${code}): ${message}`,
        'Terjadi kendala saat mencari alamat tujuan.'
      )
    }

    const parsed = RajaOngkirDestinationResponseSchema.safeParse(rawJson)
    if (!parsed.success || !Array.isArray(parsed.data.data)) {
      console.error('[RajaOngkirClient] Unexpected destination response schema:', parsed.error)
      throw new UpstreamError(
        'RajaOngkir invalid response format for destination search',
        'Format data lokasi dari server pengiriman tidak valid.'
      )
    }

    return parsed.data.data.map((item: RajaOngkirDestinationItem): Destination => ({
      id: item.id,
      label: item.label,
      province: item.province_name ?? '',
      city: item.city_name ?? '',
      district: item.district_name ?? '',
      subdistrict: item.subdistrict_name ?? '',
      zipCode: item.zip_code ?? '',
    }))
  }

  /**
   * Calculate domestic shipping cost for a single courier.
   */
  async calculateCost(args: {
    destinationId: number
    weightGram: number
    courier: string
  }): Promise<ShippingOption[]> {
    const { destinationId, weightGram, courier } = args
    const url = `${this.baseUrl}/calculate/domestic-cost`

    const body = new URLSearchParams({
      origin: this.originId,
      destination: String(destinationId),
      weight: String(weightGram),
      courier,
    })

    let res: Response
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: this.buildHeaders('application/x-www-form-urlencoded'),
        body: body.toString(),
        signal: AbortSignal.timeout(this.timeoutMs),
        cache: 'no-store',
      })
    } catch (err: unknown) {
      console.error(`[RajaOngkirClient] Network error during cost calculation for ${courier}:`, err)
      throw new UpstreamError(
        `RajaOngkir network failure on cost calculation for ${courier}`,
        'Kalkulasi tarif pengiriman sementara tidak dapat dihubungi.'
      )
    }

    const rawJson = await res.json().catch(() => null)
    const code = rawJson?.meta?.code ?? res.status

    // 400 with "not found" / "cannot deliver": courier cannot serve this route
    if (code === 400 && /not found|cannot deliver|tidak ditemukan/i.test(rawJson?.meta?.message ?? '')) {
      return []
    }

    // 422: Invalid courier code
    if (code === 422) {
      throw new ValidationError(
        `Invalid courier: ${courier}`,
        `Kurir ${courier} tidak didukung atau tidak valid.`
      )
    }

    if (!res.ok && code !== 200) {
      const message = rawJson?.meta?.message || `HTTP ${res.status}`
      throw new UpstreamError(
        `RajaOngkir cost calculation error (${code}): ${message}`,
        'Terjadi kendala saat memeriksa tarif kurir pengiriman.'
      )
    }

    const parsed = RajaOngkirCostResponseSchema.safeParse(rawJson)
    if (!parsed.success || !Array.isArray(parsed.data.data)) {
      console.error(`[RajaOngkirClient] Unexpected cost response schema for ${courier}:`, parsed.error)
      throw new UpstreamError(
        'RajaOngkir invalid response format for cost calculation',
        'Format tarif kurir tidak sesuai format yang diharapkan.'
      )
    }

    return parsed.data.data
      .map((item: RajaOngkirCostItem): ShippingOption => ({
        courier: item.code || courier,
        courierName: item.name || courier.toUpperCase(),
        service: item.service,
        description: item.description ?? '',
        cost: Math.round(item.cost),
        etd: item.etd ?? '',
      }))
      .filter((opt) => Number.isFinite(opt.cost) && opt.cost >= 0)
  }
}
