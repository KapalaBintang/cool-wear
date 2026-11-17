/**
 * Utility script to find RajaOngkir domestic-destination IDs for setting RAJAONGKIR_ORIGIN_ID.
 *
 * Usage:
 *   pnpm find-destination "Jakarta Selatan"
 *   node --experimental-strip-types scripts/find-destination-id.ts "Bandung"
 */
// Utility script to find RajaOngkir domestic-destination IDs for setting RAJAONGKIR_ORIGIN_ID.
const https = require('node:https')

// Load .env.local if present
try {
  process.loadEnvFile?.('.env.local')
} catch {
  try {
    process.loadEnvFile?.('.env')
  } catch {
    // Ignore
  }
}

const BASE_HOST = 'rajaongkir.komerce.id'

interface DestinationItem {
  id: number
  label: string
  province_name: string
  city_name: string
  district_name: string
  subdistrict_name: string
  zip_code: string
}

function fetchDestinations(query: string, key: string): Promise<{ code: number; message: string; data: DestinationItem[] }> {
  return new Promise((resolve, reject) => {
    const path = `/api/v1/destination/domestic-destination?search=${encodeURIComponent(query)}&limit=15&offset=0`
    const req = https.request(
      {
        hostname: BASE_HOST,
        port: 443,
        path,
        method: 'GET',
        headers: {
          key,
          'User-Agent': 'curl/8.13.0',
          Accept: 'application/json',
        },
        agent: new https.Agent({ keepAlive: false }),
      },
      (res) => {
        let body = ''
        res.on('data', (chunk) => {
          body += chunk
        })
        res.on('end', () => {
          try {
            const json = JSON.parse(body)
            resolve({
              code: json?.meta?.code ?? res.statusCode ?? 500,
              message: json?.meta?.message ?? res.statusMessage ?? '',
              data: json?.data ?? [],
            })
          } catch {
            reject(new Error(`Failed to parse response (${res.statusCode}): ${body.slice(0, 100)}`))
          }
        })
      }
    )

    req.on('error', reject)
    req.end()
  })
}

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
    const { code, message, data } = await fetchDestinations(cleanQuery, key)

    if (code === 404 || !data || data.length === 0) {
      console.log('⚠️ No destinations found matching that keyword.')
      return
    }

    if (code !== 200) {
      console.error(`❌ API error (${code}): ${message}`)
      process.exit(1)
    }

    console.log(`\n✅ Found ${data.length} match(es):\n`)
    console.log('ID\t| Label')
    console.log('------------------------------------------------------------------------')
    for (const item of data) {
      console.log(`${item.id}\t| ${item.label}`)
    }
    console.log('\n💡 Copy the desired destination ID and set it as RAJAONGKIR_ORIGIN_ID in your .env.local')
  } catch (err) {
    console.error('❌ Network error while searching destination:', err)
    process.exit(1)
  }
}

const queryArg = process.argv.slice(2).join(' ') || 'Jakarta Selatan'
findDestination(queryArg)
