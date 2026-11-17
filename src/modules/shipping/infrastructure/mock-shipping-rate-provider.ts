import type { ShippingRateProvider, DestinationSearch } from '../application/ports'
import type { ShippingOption, Destination } from '../domain/types'

/**
 * Deterministic mock provider for local development, testing, and offline modes.
 * Active when SHIPPING_MODE === 'mock'.
 */
export class MockShippingRateProvider implements ShippingRateProvider, DestinationSearch {
  async calculateCost(args: {
    destinationId: number
    weightGram: number
    courier: string
  }): Promise<ShippingOption[]> {
    const { courier, weightGram } = args
    const kg = Math.max(1, Math.ceil(weightGram / 1000))

    const baseRates: Record<string, { name: string; base: number }> = {
      jne: { name: 'JNE', base: 9000 },
      jnt: { name: 'J&T Express', base: 8000 },
      sicepat: { name: 'SiCepat', base: 7500 },
    }

    const info = baseRates[courier.toLowerCase()] ?? { name: courier.toUpperCase(), base: 10000 }

    return [
      {
        courier,
        courierName: info.name,
        service: 'REG',
        description: 'Layanan Reguler',
        cost: info.base * kg,
        etd: '2-3 hari',
      },
      {
        courier,
        courierName: info.name,
        service: 'EXPRESS',
        description: 'Layanan Cepat / Next Day',
        cost: Math.round(info.base * 1.6) * kg,
        etd: '1 hari',
      },
    ]
  }

  async search(query: string): Promise<Destination[]> {
    const term = query.toLowerCase()
    const mockDestinations: Destination[] = [
      {
        id: 17547,
        label: 'GROGOL SELATAN, KEBAYORAN LAMA, JAKARTA SELATAN, DKI JAKARTA, 12220',
        province: 'DKI JAKARTA',
        city: 'JAKARTA SELATAN',
        district: 'KEBAYORAN LAMA',
        subdistrict: 'GROGOL SELATAN',
        zipCode: '12220',
      },
      {
        id: 17473,
        label: 'GROGOL, GROGOL PETAMBURAN, JAKARTA BARAT, DKI JAKARTA, 11450',
        province: 'DKI JAKARTA',
        city: 'JAKARTA BARAT',
        district: 'GROGOL PETAMBURAN',
        subdistrict: 'GROGOL',
        zipCode: '11450',
      },
      {
        id: 21054,
        label: 'COBLONG, KOTA BANDUNG, JAWA BARAT, 40132',
        province: 'JAWA BARAT',
        city: 'KOTA BANDUNG',
        district: 'COBLONG',
        subdistrict: 'DAGO',
        zipCode: '40132',
      },
    ]

    return mockDestinations.filter(
      (d) =>
        d.label.toLowerCase().includes(term) ||
        d.city.toLowerCase().includes(term) ||
        d.district.toLowerCase().includes(term)
    )
  }
}
