// lib/shipping.ts  (SERVER ONLY)
import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { COURIERS, calculateDomesticCost, ShippingError, type ShippingOption } from './rajaongkir'

export const supabaseAdmin = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  })

export type CartItem = { variantId: string; qty: number }

// Weight comes from the DB, never from the client.
export async function getCartWeightGram(items: CartItem[]): Promise<number> {
  const ids = items.map((i) => i.variantId)
  const { data, error } = await supabaseAdmin()
    .from('product_variants')
    .select('id, products!inner(weight_gram, is_active)')
    .in('id', ids)
  if (error) throw new ShippingError('Database error', 'UPSTREAM')
  if (!data || data.length !== new Set(ids).size) throw new ShippingError('Item not found', 'INVALID')

  const w = new Map<string, number>()
  for (const row of data as any[]) {
    if (!row.products.is_active) throw new ShippingError('Item not available', 'INVALID')
    w.set(row.id, row.products.weight_gram)
  }
  const total = items.reduce((sum, i) => sum + w.get(i.variantId)! * i.qty, 0)
  return Math.max(total, 100) // add packaging weight here if JPSCO wants
}

// All couriers in parallel. One courier failing must not kill the checkout.
export async function quoteAll(destinationId: number, weightGram: number): Promise<ShippingOption[]> {
  const results = await Promise.allSettled(
    COURIERS.map((courier) => calculateDomesticCost({ destinationId, weightGram, courier })),
  )
  const options = results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
  if (options.length === 0 && results.every((r) => r.status === 'rejected')) {
    throw new ShippingError('Shipping provider unavailable', 'UPSTREAM')
  }
  return options.sort((a, b) => a.cost - b.cost)
}

// Used by /api/checkout: recompute the price of the courier+service the buyer
// picked. Never trust the cost sent by the browser.
export async function verifyShippingOption(args: {
  destinationId: number
  items: CartItem[]
  courier: string
  service: string
}): Promise<ShippingOption> {
  const weight = await getCartWeightGram(args.items)
  const options = await calculateDomesticCost({
    destinationId: args.destinationId,
    weightGram: weight,
    courier: args.courier,
  })
  const match = options.find((o) => o.service === args.service)
  if (!match) throw new ShippingError('Selected shipping option is no longer available', 'UNAVAILABLE')
  return match
}
