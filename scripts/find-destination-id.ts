/**
 * Utility script to find RajaOngkir domestic-destination IDs for setting RAJAONGKIR_ORIGIN_ID.
 *
 * Usage:
 *   pnpm tsx scripts/find-destination-id.ts "Jakarta Selatan"
 *   npx ts-node scripts/find-destination-id.ts "Bandung"
 */

const BASE = 'https://rajaongkir.komerce.id/api/v1'

async function findDestination(query: string) {
  const key = process.env.RAJAONGKIR_SHIPPING_KEY
  if (!key) {
    console.error('❌ Error: RAJAONGKIR_SHIPPING_KEY is not set in environment or .env.local.')
    process.exit(1)
  }

  const cleanQuery = query.trim()
  if (cleanQuery.length < 3) {
    console.error('❌ Error: Query must be at least 3 characters.')
    process.exit(1)
  }

  console.log(`🔍 Searching domestic destinations for: "${cleanQuery}"...`)

  try {
    const res = await fetch(
      `${BASE}/destination/domestic-destination?search=${encodeURIComponent(cleanQuery)}&limit=10&offset=0`,
      {
        headers: { key },
      }
    )

    const json = await res.json().catch(() => null)
    const code = json?.meta?.code ?? res.status

    if (code === 404 || !json?.data || !Array.isArray(json.data) || json.data.length === 0) {
      console.log('⚠️ No destinations found matching that keyword.')
      return
    }

    if (code !== 200) {
      console.error(`❌ API error (${code}): ${json?.meta?.message || res.statusText}`)
      process.exit(1)
    }

    console.log(`\n✅ Found ${json.data.length} match(es):\n`)
    console.log('ID\t| Label')
    console.log('------------------------------------------------------------------------')
    for (const item of json.data) {
      console.log(`${item.id}\t| ${item.label}`)
    }
    console.log('\n💡 Copy the desired destination ID and set it as RAJAONGKIR_ORIGIN_ID in your .env.local')
  } catch (err) {
    console.error('❌ Network error while searching destination:', err)
    process.exit(1)
  }
}

const queryArg = process.argv.slice(2).join(' ')
if (!queryArg) {
  console.log('Usage: npx ts-node scripts/find-destination-id.ts <city or district name>')
  process.exit(1)
}

findDestination(queryArg)
