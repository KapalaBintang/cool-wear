import { describe, it, expect, vi, beforeEach } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import {
  Weight,
  searchDestinations,
  quoteShipping,
  verifyShippingOption,
  RajaOngkirClient,
} from '@/modules/shipping'
import {
  FakeCache,
  FakeDestinationSearch,
  FakeShippingRateProvider,
  FakeCartWeightReader,
} from '../fakes/in-memory-shipping'
import { ValidationError, NotFoundError, UpstreamError } from '@/shared/errors'

describe('Shipping Module Unit Tests', () => {
  describe('Weight Value Object', () => {
    it('enforces a floor of 100 grams', () => {
      const w1 = Weight.fromGrams(20)
      expect(w1.grams).toBe(100)

      const w2 = Weight.fromGrams(0)
      expect(w2.grams).toBe(100)

      const w3 = Weight.fromGrams(250)
      expect(w3.grams).toBe(250)
    })

    it('adds weights immutably and calculates kilograms for rates', () => {
      const base = Weight.fromGrams(150)
      const added = base.add(200)
      expect(added.grams).toBe(350)
      expect(base.grams).toBe(150) // Immutable
      expect(added.toKilograms()).toBe(1) // 350g -> 1kg

      const heavy = Weight.fromGrams(1200)
      expect(heavy.toKilograms()).toBe(2) // 1200g -> 2kg
    })

    it('rejects negative weight numbers', () => {
      expect(() => Weight.fromGrams(-50)).toThrow(/Invalid weight/)
    })
  })

  describe('searchDestinations Use Case', () => {
    let cache: FakeCache
    let destinationSearch: FakeDestinationSearch

    beforeEach(() => {
      cache = new FakeCache()
      destinationSearch = new FakeDestinationSearch([
        {
          id: 17547,
          label: 'GROGOL SELATAN, KEBAYORAN LAMA, JAKARTA SELATAN, DKI JAKARTA, 12220',
          province: 'DKI JAKARTA',
          city: 'JAKARTA SELATAN',
          district: 'KEBAYORAN LAMA',
          subdistrict: 'GROGOL SELATAN',
          zipCode: '12220',
        },
      ])
    })

    it('validates query string length and characters', async () => {
      await expect(searchDestinations({ destinationSearch, cache }, 'ab')).rejects.toThrow(ValidationError)
      await expect(searchDestinations({ destinationSearch, cache }, '   ')).rejects.toThrow(ValidationError)
      await expect(searchDestinations({ destinationSearch, cache }, '---')).rejects.toThrow(ValidationError)
    })

    it('returns destinations and caches with normalized lowercase key for 1 hour', async () => {
      const results = await searchDestinations({ destinationSearch, cache }, '  Jakarta Selatan  ')
      expect(results.length).toBe(1)
      expect(results[0].id).toBe(17547)

      // Verify cache entry
      const cacheKey = 'loc:jakarta selatan'
      const cached = await cache.get(cacheKey)
      expect(cached).toEqual(results)

      // Next call hits cache
      destinationSearch.destinations = []
      const cachedResults = await searchDestinations({ destinationSearch, cache }, 'JAKARTA SELATAN')
      expect(cachedResults.length).toBe(1)
    })

    it('caches legitimate empty results for 60 seconds (requirement 7)', async () => {
      const results = await searchDestinations({ destinationSearch, cache }, 'papua barat daya')
      expect(results.length).toBe(0)

      const cached = cache.store.get('loc:papua barat daya')
      expect(cached).toBeDefined()
      expect(cached?.value).toEqual([])
      // TTL should be around 60_000 ms
      const diff = cached!.expiresAt - Date.now()
      expect(diff).toBeGreaterThan(50_000)
      expect(diff).toBeLessThanOrEqual(60_000)
    })

    it('never caches upstream search failures', async () => {
      const failingSearch = {
        async search(): Promise<any[]> {
          throw new UpstreamError('Gateway failure', 'Gagal')
        },
      }

      await expect(
        searchDestinations({ destinationSearch: failingSearch, cache }, 'jakarta')
      ).rejects.toThrow(UpstreamError)

      expect(cache.store.size).toBe(0)
    })
  })

  describe('quoteShipping Use Case', () => {
    let cache: FakeCache
    let rateProvider: FakeShippingRateProvider
    let cartWeightReader: FakeCartWeightReader

    const variantId1 = '00000000-0000-0000-0000-000000000001'
    const variantId2 = '00000000-0000-0000-0000-000000000002'

    beforeEach(() => {
      cache = new FakeCache()
      rateProvider = new FakeShippingRateProvider()
      cartWeightReader = new FakeCartWeightReader(
        {
          [variantId1]: { weightGram: 250, isActive: true },
          [variantId2]: { weightGram: 300, isActive: true },
        },
        50 // 50g packaging
      )
    })

    it('computes weight server-side from DB including packaging and floor', async () => {
      // 250g * 2 = 500g + 50g packaging = 550g
      const result = await quoteShipping(
        {
          rateProvider,
          cartWeightReader,
          cache,
          originId: '17547',
          couriers: ['jne'],
        },
        {
          destinationId: 17473,
          items: [{ variantId: variantId1, quantity: 2 }],
        }
      )

      expect(result.weightGram).toBe(550)
      expect(result.options.length).toBe(1)
      expect(result.options[0].courier).toBe('jne')
    })

    it('enforces 100g floor even if items weight is negligible', async () => {
      const lightReader = new FakeCartWeightReader(
        { [variantId1]: { weightGram: 10, isActive: true } },
        0
      )

      const result = await quoteShipping(
        {
          rateProvider,
          cartWeightReader: lightReader,
          cache,
          originId: '17547',
          couriers: ['jne'],
        },
        {
          destinationId: 17473,
          items: [{ variantId: variantId1, quantity: 1 }],
        }
      )

      expect(result.weightGram).toBe(100) // Minimum 100g floor
    })

    it('queries couriers in parallel and returns sorted options', async () => {
      rateProvider.customResponses.set('jne', [
        { courier: 'jne', courierName: 'JNE', service: 'REG', description: 'Reguler', cost: 12000, etd: '2-3' },
      ])
      rateProvider.customResponses.set('sicepat', [
        { courier: 'sicepat', courierName: 'SiCepat', service: 'SIUNT', description: 'SiUntung', cost: 9500, etd: '2-3' },
      ])
      rateProvider.customResponses.set('jnt', [
        { courier: 'jnt', courierName: 'J&T', service: 'EZ', description: 'EZ', cost: 11000, etd: '2-3' },
      ])

      const result = await quoteShipping(
        {
          rateProvider,
          cartWeightReader,
          cache,
          originId: '17547',
          couriers: ['jne', 'sicepat', 'jnt'],
        },
        {
          destinationId: 17473,
          items: [{ variantId: variantId1, quantity: 1 }],
        }
      )

      expect(result.options.length).toBe(3)
      // Sorted by cost ascending: SiCepat (9500) < J&T (11000) < JNE (12000)
      expect(result.options[0].cost).toBe(9500)
      expect(result.options[0].courier).toBe('sicepat')
      expect(result.options[1].cost).toBe(11000)
      expect(result.options[2].cost).toBe(12000)
    })

    it('partial failure resilience: one courier fails, remaining couriers still return options', async () => {
      rateProvider.failCouriers.add('jne') // JNE upstream failure

      rateProvider.customResponses.set('sicepat', [
        { courier: 'sicepat', courierName: 'SiCepat', service: 'SIUNT', description: 'SiUntung', cost: 9500, etd: '2-3' },
      ])

      const result = await quoteShipping(
        {
          rateProvider,
          cartWeightReader,
          cache,
          originId: '17547',
          couriers: ['jne', 'sicepat'],
        },
        {
          destinationId: 17473,
          items: [{ variantId: variantId1, quantity: 1 }],
        }
      )

      expect(result.options.length).toBe(1)
      expect(result.options[0].courier).toBe('sicepat')
    })

    it('422 invalid-courier from one courier is skipped without failing the quote (requirement 5)', async () => {
      rateProvider.invalidCouriers.add('sicepat') // 422 Invalid Courier

      rateProvider.customResponses.set('jne', [
        { courier: 'jne', courierName: 'JNE', service: 'REG', description: 'Reguler', cost: 10000, etd: '2-3' },
      ])

      const result = await quoteShipping(
        {
          rateProvider,
          cartWeightReader,
          cache,
          originId: '17547',
          couriers: ['sicepat', 'jne'],
        },
        {
          destinationId: 17473,
          items: [{ variantId: variantId1, quantity: 1 }],
        }
      )

      expect(result.options.length).toBe(1)
      expect(result.options[0].courier).toBe('jne')
    })

    it('throws UpstreamError when ALL couriers fail', async () => {
      rateProvider.failCouriers.add('jne')
      rateProvider.failCouriers.add('jnt')

      await expect(
        quoteShipping(
          {
            rateProvider,
            cartWeightReader,
            cache,
            originId: '17547',
            couriers: ['jne', 'jnt'],
          },
          {
            destinationId: 17473,
            items: [{ variantId: variantId1, quantity: 1 }],
          }
        )
      ).rejects.toThrow(UpstreamError)
    })

    it('correct cache key: cost:origin:destination:weight:courier', async () => {
      await quoteShipping(
        {
          rateProvider,
          cartWeightReader,
          cache,
          originId: 'ORIGIN123',
          couriers: ['jne'],
        },
        {
          destinationId: 999,
          items: [{ variantId: variantId1, quantity: 1 }],
        }
      )

      // Total weight: 250 + 50 = 300g
      const expectedKey = 'cost:ORIGIN123:999:300:jne'
      const cached = await cache.get(expectedKey)
      expect(cached).toBeDefined()
      expect(Array.isArray(cached)).toBe(true)
    })

    it('throws ValidationError if variant is missing from catalog or inactive', async () => {
      await expect(
        quoteShipping(
          {
            rateProvider,
            cartWeightReader,
            cache,
            originId: '17547',
            couriers: ['jne'],
          },
          {
            destinationId: 17473,
            items: [{ variantId: 'non-existent-uuid', quantity: 1 }],
          }
        )
      ).rejects.toThrow(ValidationError)
    })
  })

  describe('verifyShippingOption Use Case', () => {
    let rateProvider: FakeShippingRateProvider
    let cartWeightReader: FakeCartWeightReader
    const variantId = '00000000-0000-0000-0000-000000000001'

    beforeEach(() => {
      rateProvider = new FakeShippingRateProvider()
      cartWeightReader = new FakeCartWeightReader({
        [variantId]: { weightGram: 300, isActive: true },
      })
    })

    it('re-prices directly with provider and returns authoritative option', async () => {
      rateProvider.customResponses.set('jne', [
        { courier: 'jne', courierName: 'JNE', service: 'REG', description: 'Reguler', cost: 12000, etd: '2-3' },
        { courier: 'jne', courierName: 'JNE', service: 'YES', description: 'Yakin Esok Sampai', cost: 24000, etd: '1' },
      ])

      const verified = await verifyShippingOption(
        { rateProvider, cartWeightReader },
        {
          destinationId: 17473,
          items: [{ variantId, quantity: 1 }],
          courier: 'jne',
          service: 'YES',
        }
      )

      expect(verified.cost).toBe(24000)
      expect(verified.service).toBe('YES')
    })

    it('throws NotFoundError if service is no longer offered by courier', async () => {
      rateProvider.customResponses.set('jne', [
        { courier: 'jne', courierName: 'JNE', service: 'REG', description: 'Reguler', cost: 12000, etd: '2-3' },
      ])

      await expect(
        verifyShippingOption(
          { rateProvider, cartWeightReader },
          {
            destinationId: 17473,
            items: [{ variantId, quantity: 1 }],
            courier: 'jne',
            service: 'DISCONTINUED_SERVICE',
          }
        )
      ).rejects.toThrow(NotFoundError)
    })
  })

  describe('RajaOngkirClient Adapter & Fixtures Tests', () => {
    const fixtureDir = path.resolve(__dirname, '../fixtures/rajaongkir')
    const readFixture = (name: string) => JSON.parse(fs.readFileSync(path.join(fixtureDir, name), 'utf8'))

    it('parses destination-success.json fixture into domain Destination[]', async () => {
      const fixture = readFixture('destination-success.json')
      const client = new RajaOngkirClient({ apiKey: 'mock-key', originId: '17547' })

      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => fixture,
      } as Response)

      const destinations = await client.search('Jakarta Barat')
      expect(destinations.length).toBe(1)
      expect(destinations[0].id).toBe(17473)
      expect(destinations[0].city).toBe('JAKARTA BARAT')
      expect(destinations[0].district).toBe('GROGOL PETAMBURAN')
      expect(destinations[0].zipCode).toBe('11450')
    })

    it('handles destination-empty-404.json fixture returning empty array', async () => {
      const fixture = readFixture('destination-empty-404.json')
      const client = new RajaOngkirClient({ apiKey: 'mock-key', originId: '17547' })

      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: async () => fixture,
      } as Response)

      const destinations = await client.search('NonExistentPlace')
      expect(destinations).toEqual([])
    })

    it('parses cost-success.json fixture into domain ShippingOption[]', async () => {
      const fixture = readFixture('cost-success.json')
      const client = new RajaOngkirClient({ apiKey: 'mock-key', originId: '17547' })

      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => fixture,
      } as Response)

      const options = await client.calculateCost({
        destinationId: 17473,
        weightGram: 500,
        courier: 'jne',
      })

      expect(options.length).toBe(2)
      expect(options[0].service).toBe('REG')
      expect(options[0].cost).toBe(10000)
      expect(options[1].service).toBe('OKE')
      expect(options[1].cost).toBe(8000)
    })

    it('handles cost-not-found-400.json (route not served) returning empty array', async () => {
      const fixture = readFixture('cost-not-found-400.json')
      const client = new RajaOngkirClient({ apiKey: 'mock-key', originId: '17547' })

      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => fixture,
      } as Response)

      const options = await client.calculateCost({
        destinationId: 99999,
        weightGram: 500,
        courier: 'jne',
      })

      expect(options).toEqual([])
    })

    it('handles cost-invalid-courier-422.json throwing ValidationError', async () => {
      const fixture = readFixture('cost-invalid-courier-422.json')
      const client = new RajaOngkirClient({ apiKey: 'mock-key', originId: '17547' })

      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
        ok: false,
        status: 422,
        json: async () => fixture,
      } as Response)

      await expect(
        client.calculateCost({
          destinationId: 17473,
          weightGram: 500,
          courier: 'invalid_courier',
        })
      ).rejects.toThrow(ValidationError)
    })
  })
})
