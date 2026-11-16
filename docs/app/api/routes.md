# Route handlers

Save each block as the file named in its heading.

## app/api/shipping/cost/route.ts

```ts
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getCartWeightGram, quoteAll } from '@/lib/shipping'
import { ShippingError } from '@/lib/rajaongkir'

const Body = z.object({
  destinationId: z.number().int().positive(),
  items: z.array(z.object({
    variantId: z.string().uuid(),
    qty: z.number().int().min(1).max(50),
  })).min(1).max(50),
})

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Data tidak valid' }, { status: 400 })
  }
  try {
    const weight = await getCartWeightGram(parsed.data.items)
    const options = await quoteAll(parsed.data.destinationId, weight)
    return NextResponse.json({ weightGram: weight, options })
    // options may be [] -> UI shows "rute/kurir tidak didukung"
  } catch (e) {
    if (e instanceof ShippingError && e.code === 'INVALID') {
      return NextResponse.json({ error: 'Data tidak valid' }, { status: 400 })
    }
    console.error('shipping/cost', e)
    return NextResponse.json(
      { error: 'Ongkir sementara tidak tersedia, coba lagi.' },
      { status: 502 },
    )
  }
}
```

## app/api/location/search/route.ts

```ts
import { NextResponse } from 'next/server'
import { authHeaders, cached } from '@/lib/rajaongkir'

const BASE = 'https://rajaongkir.komerce.id/api/v1'

type Destination = {
  id: number
  label: string
  provinceName: string
  cityName: string
  districtName: string
  subdistrictName: string
  zipCode: string
}

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get('q')?.trim().toLowerCase() ?? ''
  // Docs: avoid empty / symbol-only input. Require 3+ chars with a letter or digit.
  if (q.length < 3 || q.length > 60 || !/[a-z0-9]/.test(q)) {
    return NextResponse.json({ results: [] })
  }

  try {
    const results = await cached<Destination[]>(`loc:${q}`, 60 * 60_000, async () => {
      const res = await fetch(
        `${BASE}/destination/domestic-destination?search=${encodeURIComponent(q)}&limit=10&offset=0`,
        { headers: authHeaders(), signal: AbortSignal.timeout(8000), cache: 'no-store' },
      )
      const json = await res.json().catch(() => null)
      const code = json?.meta?.code ?? res.status

      if (code === 404) return []                       // docs: "not found" = no match
      if (code !== 200 || !Array.isArray(json?.data)) {
        throw new Error(`location search failed: ${code}`)
      }
      return json.data.map((d: any): Destination => ({
        id: Number(d.id),
        label: String(d.label),
        provinceName: String(d.province_name ?? ''),
        cityName: String(d.city_name ?? ''),
        districtName: String(d.district_name ?? ''),
        subdistrictName: String(d.subdistrict_name ?? ''),
        zipCode: String(d.zip_code ?? ''),
      }))
    })
    return NextResponse.json({ results })
  } catch (e) {
    console.error('location/search', e)
    return NextResponse.json({ error: 'Pencarian lokasi gagal' }, { status: 502 })
  }
}
```

Note: the docs say "Send a POST request" in the intro but their curl example
and the endpoint table both use GET. This uses GET. If you get 405, switch to POST.

## Env

```
RAJAONGKIR_SHIPPING_KEY=
RAJAONGKIR_ORIGIN_ID=      # id of JPSCO's warehouse from destination search
SHIPPING_MODE=mock         # remove for real calls
SUPABASE_SERVICE_ROLE_KEY= # server only
```

Dependencies: `npm i zod server-only @supabase/supabase-js`
