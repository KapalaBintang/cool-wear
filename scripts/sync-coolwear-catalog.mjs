import fs from 'fs'
import path from 'path'
import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://cgeyyrqpdfrlvkouuwzp.supabase.co'
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNnZXl5cnFwZGZybHZrb3V1d3pwIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5NTgzNzI2MCwiZXhwIjoyMTExNDEzMjYwfQ.giAd_9mtfO9gKLuuGqnyLJHdyP3z9qYO9gdmKoytyto'

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY)

const CATEGORIES = [
  { id: 1, slug: 'kaus', name: 'Kaus', sort_order: 1 },
  { id: 2, slug: 'jaket', name: 'Jaket', sort_order: 2 },
  { id: 3, slug: 'hoodie', name: 'Hoodie', sort_order: 3 },
  { id: 4, slug: 'aksesori', name: 'Aksesori', sort_order: 4 },
]

const PRODUCTS = [
  {
    id: '00000000-0000-0000-0000-000000000001',
    slug: 'kaus-oversize-heavy-putih',
    name: 'Kaus Oversize Heavyweight Putih',
    category_id: 1,
    description: 'Kaus potongan boxy dengan bahu turun (drop shoulder) dan kerah rib tebal 2,5 cm yang tidak mudah melar.',
    material: 'Katun combed 20s 240 gsm',
    price: 169000,
    compare_price: 199000,
    weight_gram: 260,
    is_new: true,
    is_best_seller: true,
    is_active: true,
    color: 'Putih',
    skuPrefix: 'CW-TEE-WHT',
    filename: 'coolwear-kaus-oversize-heavy-putih.jpg',
    unsplashUrl: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=1000&q=85',
  },
  {
    id: '00000000-0000-0000-0000-000000000002',
    slug: 'kaus-boxy-statement-hitam',
    name: 'Kaus Boxy Statement Hitam',
    category_id: 1,
    description: 'Kaus hitam pekat dengan sablon plastisol tipografi minimalis di bagian dada dan jahitan rantai ganda.',
    material: 'Katun combed 20s 240 gsm',
    price: 179000,
    compare_price: null,
    weight_gram: 260,
    is_new: true,
    is_best_seller: false,
    is_active: true,
    color: 'Hitam',
    skuPrefix: 'CW-TEE-BLK',
    filename: 'coolwear-kaus-boxy-statement-hitam.jpg',
    unsplashUrl: 'https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=1000&q=85',
  },
  {
    id: '00000000-0000-0000-0000-000000000003',
    slug: 'kaus-grafis-urban-sand',
    name: 'Kaus Grafis Urban Sand',
    category_id: 1,
    description: 'Kaus warna krem pasir dengan ilustrasi grafis kontras tinggi dan tekstur kain yang lembut di kulit.',
    material: 'Katun Australia 230 gsm',
    price: 189000,
    compare_price: 219000,
    weight_gram: 250,
    is_new: false,
    is_best_seller: true,
    is_active: true,
    color: 'Krem Pasir',
    skuPrefix: 'CW-TEE-SND',
    filename: 'coolwear-kaus-grafis-urban-sand.jpg',
    unsplashUrl: 'https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=1000&q=85',
  },
  {
    id: '00000000-0000-0000-0000-000000000004',
    slug: 'kaus-street-peace-hitam',
    name: 'Kaus Street Peace Hitam',
    category_id: 1,
    description: 'Kaus kasual dengan cetakan grafis monokrom di bagian depan dan potongan rileks untuk aktivitas harian.',
    material: 'Katun combed 24s 210 gsm',
    price: 165000,
    compare_price: null,
    weight_gram: 240,
    is_new: false,
    is_best_seller: true,
    is_active: true,
    color: 'Hitam',
    skuPrefix: 'CW-TEE-PCE',
    filename: 'coolwear-kaus-street-peace-hitam.jpg',
    unsplashUrl: 'https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?auto=format&fit=crop&w=1000&q=85',
  },
  {
    id: '00000000-0000-0000-0000-000000000005',
    slug: 'kaus-emblem-705-hitam',
    name: 'Kaus Emblem 705 Hitam',
    category_id: 1,
    description: 'Kaus hitam edisi terbatas dengan cetak emblem angka di dada kiri dan siluet modern yang rapi.',
    material: 'Katun combed 20s 235 gsm',
    price: 175000,
    compare_price: null,
    weight_gram: 250,
    is_new: true,
    is_best_seller: false,
    is_active: true,
    color: 'Hitam',
    skuPrefix: 'CW-TEE-705',
    filename: 'coolwear-kaus-emblem-705-hitam.jpg',
    unsplashUrl: 'https://images.unsplash.com/photo-1618354691373-d851c5c3a990?auto=format&fit=crop&w=1000&q=85',
  },
  {
    id: '00000000-0000-0000-0000-000000000006',
    slug: 'jaket-bomber-taktis-terracotta',
    name: 'Jaket Bomber Taktis Terracotta',
    category_id: 2,
    description: 'Jaket bomber tahan angin dengan ritsleting logam penuh, saku lengan beritsleting, dan manset rib elastis.',
    material: 'Nilon taslan & furing poliester',
    price: 389000,
    compare_price: 429000,
    weight_gram: 550,
    is_new: true,
    is_best_seller: true,
    is_active: true,
    color: 'Terracotta',
    skuPrefix: 'CW-JKT-TER',
    filename: 'coolwear-jaket-bomber-taktis-terracotta.jpg',
    unsplashUrl: 'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=1000&q=85',
  },
  {
    id: '00000000-0000-0000-0000-000000000007',
    slug: 'jaket-field-cargo-olive',
    name: 'Jaket Field Cargo Olive',
    category_id: 2,
    description: 'Jaket lapangan empat saku kargo dengan kancing depan dan potongan longgar yang mudah dipadukan sebagai outer.',
    material: 'Katun twill ripstop 310 gsm',
    price: 419000,
    compare_price: null,
    weight_gram: 620,
    is_new: false,
    is_best_seller: true,
    is_active: true,
    color: 'Olive',
    skuPrefix: 'CW-JKT-OLV',
    filename: 'coolwear-jaket-field-cargo-olive.jpg',
    unsplashUrl: 'https://images.unsplash.com/photo-1544022613-e87ca75a784a?auto=format&fit=crop&w=1000&q=85',
  },
  {
    id: '00000000-0000-0000-0000-000000000008',
    slug: 'jaket-parka-windbreaker-khaki',
    name: 'Jaket Parka Windbreaker Khaki',
    category_id: 2,
    description: 'Jaket parka bertudung dengan penutup ritsleting tersembunyi dan dua saku flap besar untuk perlindungan cuaca.',
    material: 'Kanvas water-repellent',
    price: 449000,
    compare_price: 489000,
    weight_gram: 650,
    is_new: true,
    is_best_seller: false,
    is_active: true,
    color: 'Khaki',
    skuPrefix: 'CW-JKT-KHK',
    filename: 'coolwear-jaket-parka-windbreaker-khaki.jpg',
    unsplashUrl: 'https://images.unsplash.com/photo-1548883354-94bcfe321cbb?auto=format&fit=crop&w=1000&q=85',
  },
  {
    id: '00000000-0000-0000-0000-000000000009',
    slug: 'hoodie-heavyweight-mist-grey',
    name: 'Hoodie Heavyweight Mist Grey',
    category_id: 3,
    description: 'Hoodie pullover berpotongan drop-shoulder dengan tudung dua lapis tanpa tali dan rib pinggang yang kokoh.',
    material: 'Cotton fleece 360 gsm',
    price: 329000,
    compare_price: 369000,
    weight_gram: 580,
    is_new: false,
    is_best_seller: true,
    is_active: true,
    color: 'Abu-abu Mist',
    skuPrefix: 'CW-HD-GRY',
    filename: 'coolwear-hoodie-heavyweight-mist-grey.jpg',
    unsplashUrl: 'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=1000&q=85',
  },
  {
    id: '00000000-0000-0000-0000-000000000010',
    slug: 'crewneck-fleece-essential-putih',
    name: 'Crewneck Fleece Essential Putih',
    category_id: 3,
    description: 'Sweatshirt crewneck bersih tanpa grafis dengan bagian dalam brushed fleece yang hangat dan siluet santai.',
    material: 'French terry 330 gsm',
    price: 289000,
    compare_price: null,
    weight_gram: 480,
    is_new: false,
    is_best_seller: false,
    is_active: true,
    color: 'Putih',
    skuPrefix: 'CW-CRW-WHT',
    filename: 'coolwear-crewneck-fleece-essential-putih.jpg',
    unsplashUrl: 'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=1000&q=85',
  },
  {
    id: '00000000-0000-0000-0000-000000000011',
    slug: 'topi-trucker-mesh-monokrom',
    name: 'Topi Trucker Mesh Monokrom',
    category_id: 4,
    description: 'Topi trucker crown tinggi dengan panel depan berstruktur dan jaring belakang untuk sirkulasi udara maksimal.',
    material: 'Poliester foam & nylon mesh',
    price: 119000,
    compare_price: 139000,
    weight_gram: 150,
    is_new: true,
    is_best_seller: false,
    is_active: true,
    color: 'Putih',
    skuPrefix: 'CW-CAP-WHT',
    filename: 'coolwear-topi-trucker-mesh-monokrom.jpg',
    unsplashUrl: 'https://images.unsplash.com/photo-1588850561407-ed78c282e89b?auto=format&fit=crop&w=1000&q=85',
  },
  {
    id: '00000000-0000-0000-0000-000000000012',
    slug: 'tas-tote-kanvas-utilitas',
    name: 'Tas Tote Kanvas Utilitas',
    category_id: 4,
    description: 'Tas tote berstruktur kotak dengan tali webbing tebal untuk membawa perangkat harian dan perlengkapan esensial.',
    material: 'Kanvas tebal 14 oz',
    price: 149000,
    compare_price: null,
    weight_gram: 280,
    is_new: false,
    is_best_seller: true,
    is_active: true,
    color: 'Cokelat Kraft',
    skuPrefix: 'CW-BAG-KRF',
    filename: 'coolwear-tas-tote-kanvas-utilitas.jpg',
    unsplashUrl: 'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=1000&q=85',
  },
]

const SIZES = ['S', 'M', 'L', 'XL', 'XXL']
const STOCKS = [8, 5, 0, 9, 4]

const REVIEWS = [
  {
    product_id: '00000000-0000-0000-0000-000000000001',
    buyer_name: 'Raka Mahendra',
    rating: 5,
    title: 'Cutting Boxy Pas Banget',
    comment: 'Gramasi kainnya berasa tebal tapi tetap adem dipakai seharian. Kerah rib-nya rapat dan rapi.',
  },
  {
    product_id: '00000000-0000-0000-0000-000000000001',
    buyer_name: 'Nadya Kusuma',
    rating: 5,
    title: 'Putihnya Tidak Menerawang',
    comment: 'Suka banget sama jatuhnya di bahu. Ukuran L pas untuk look oversize.',
  },
  {
    product_id: '00000000-0000-0000-0000-000000000002',
    buyer_name: 'Dimas Pratama',
    rating: 5,
    title: 'Sablon Rapi & Hitam Pekat',
    comment: 'Detail tipografi di dada simpel tapi berkarakter. Sudah dicuci dua kali bentuk kerah tetap kokoh.',
  },
  {
    product_id: '00000000-0000-0000-0000-000000000003',
    buyer_name: 'Fajar Nugroho',
    rating: 5,
    title: 'Warna Sand-nya Keren',
    comment: 'Grafis birunya kontras banget sama warna dasar kaus. Pengiriman ke Bandung cepat.',
  },
  {
    product_id: '00000000-0000-0000-0000-000000000006',
    buyer_name: 'Kevin Wijaya',
    rating: 5,
    title: 'Bomber Andalan Naik Motor',
    comment: 'Warna terracotta-nya unik, ritsleting lancar dan bahan taslan-nya tahan angin malam.',
  },
  {
    product_id: '00000000-0000-0000-0000-000000000007',
    buyer_name: 'Arif Setiawan',
    rating: 4,
    title: 'Saku Kargo Fungsional',
    comment: 'Bahan twill ripstop tebal dan jahitan saku kuat. Enak dipakai buat layering.',
  },
  {
    product_id: '00000000-0000-0000-0000-000000000009',
    buyer_name: 'Reza Kurnia',
    rating: 5,
    title: 'Hoodie Fleece Tebal',
    comment: 'Tudung kepalanya tegak gak letoy, bahan 360 gsm berasa solid dan hangat.',
  },
  {
    product_id: '00000000-0000-0000-0000-000000000012',
    buyer_name: 'Siti Rahma',
    rating: 5,
    title: 'Muat Laptop 14 Inci',
    comment: 'Kanvasnya kaku dan tebal, tali webbing nyaman di bahu buat bawa barang harian.',
  },
]

const VOUCHERS = [
  { code: 'COOLWEAR15', type: 'percent', value: 15, min_purchase: 200000, quota: 100, used_count: 0, is_active: true },
  { code: 'DROP25K', type: 'fixed', value: 25000, min_purchase: 300000, quota: 50, used_count: 0, is_active: true },
  { code: 'STREET10', type: 'percent', value: 10, min_purchase: 150000, quota: 200, used_count: 0, is_active: true },
]

const publicImagesDir = path.resolve('f:/jpsco/public/images/products')

async function run() {
  fs.mkdirSync(publicImagesDir, { recursive: true })

  console.log('1. Updating categories...')
  for (const cat of CATEGORIES) {
    const { error } = await supabase.from('categories').upsert(cat, { onConflict: 'id' })
    if (error) throw new Error(`Category upsert failed (${cat.slug}): ${error.message}`)
  }

  console.log('2. Updating products & variants, downloading + uploading images to Supabase Storage...')
  const uploadedUrls = []

  for (const prod of PRODUCTS) {
    // Download image from Unsplash
    const res = await fetch(prod.unsplashUrl)
    if (!res.ok) throw new Error(`Failed to fetch image for ${prod.slug}: ${res.status}`)
    const buffer = Buffer.from(await res.arrayBuffer())

    // Save locally in public/images/products as well
    const localPath = path.join(publicImagesDir, prod.filename)
    fs.writeFileSync(localPath, buffer)

    // Upload to Supabase Storage
    const { error: upErr } = await supabase.storage
      .from('product-images')
      .upload(prod.filename, buffer, {
        contentType: 'image/jpeg',
        upsert: true,
      })
    if (upErr) throw new Error(`Storage upload failed for ${prod.filename}: ${upErr.message}`)

    const { data: pub } = supabase.storage.from('product-images').getPublicUrl(prod.filename)
    const publicUrl = pub.publicUrl
    uploadedUrls.push({ productId: prod.id, slug: prod.slug, filename: prod.filename, publicUrl })
    console.log(`  Uploaded ${prod.filename} -> ${publicUrl}`)

    // Update product row
    const { error: prodErr } = await supabase.from('products').upsert({
      id: prod.id,
      slug: prod.slug,
      name: prod.name,
      category_id: prod.category_id,
      description: prod.description,
      material: prod.material,
      price: prod.price,
      compare_price: prod.compare_price,
      weight_gram: prod.weight_gram,
      is_new: prod.is_new,
      is_best_seller: prod.is_best_seller,
      is_active: prod.is_active,
    }, { onConflict: 'id' })
    if (prodErr) throw new Error(`Product upsert failed (${prod.slug}): ${prodErr.message}`)

    // Update existing variants in place so foreign keys in order_items never break
    const { data: existingVars, error: varFetchErr } = await supabase
      .from('product_variants')
      .select('id, size')
      .eq('product_id', prod.id)
      .order('id')

    if (varFetchErr) throw new Error(`Variant fetch failed (${prod.slug}): ${varFetchErr.message}`)

    // First clear SKUs/sizes temporarily to avoid unique constraint collisions during rename
    for (let i = 0; i < (existingVars?.length ?? 0); i++) {
      const v = existingVars[i]
      await supabase
        .from('product_variants')
        .update({ size: `TMP-${i}`, color: prod.color, sku: `${prod.skuPrefix}-TMP-${i}` })
        .eq('id', v.id)
    }

    for (let i = 0; i < SIZES.length; i++) {
      const size = SIZES[i]
      const stock = STOCKS[i]
      const sku = `${prod.skuPrefix}-${size}`
      if (existingVars && existingVars[i]) {
        const { error: uErr } = await supabase
          .from('product_variants')
          .update({ size, color: prod.color, stock, sku })
          .eq('id', existingVars[i].id)
        if (uErr) throw new Error(`Variant update failed (${sku}): ${uErr.message}`)
      } else {
        const { error: iErr } = await supabase
          .from('product_variants')
          .insert({ product_id: prod.id, size, color: prod.color, stock, sku })
        if (iErr) throw new Error(`Variant insert failed (${sku}): ${iErr.message}`)
      }
    }

    // Replace product_images row with new Supabase Storage URL
    await supabase.from('product_images').delete().eq('product_id', prod.id)
    const { error: imgInsErr } = await supabase.from('product_images').insert({
      product_id: prod.id,
      url: publicUrl,
      sort_order: 0,
    })
    if (imgInsErr) throw new Error(`product_images insert failed (${prod.slug}): ${imgInsErr.message}`)
  }

  console.log('3. Updating product reviews (if table exists) & vouchers...')
  const { error: revDelErr } = await supabase.from('product_reviews').delete().in('product_id', PRODUCTS.map(p => p.id))
  if (!revDelErr) {
    const { error: revErr } = await supabase.from('product_reviews').insert(
      REVIEWS.map((r, idx) => ({
        ...r,
        is_verified_purchase: true,
        is_approved: true,
        created_at: new Date(Date.now() - (idx + 1) * 86400000).toISOString(),
      }))
    )
    if (revErr) console.warn('  Note: product_reviews insert skipped:', revErr.message)
  } else {
    console.warn('  Note: product_reviews table not active in remote DB yet, skipping reviews seed.')
  }

  for (const v of VOUCHERS) {
    await supabase.from('vouchers').upsert(v, { onConflict: 'code' })
  }

  console.log('4. Verifying every uploaded Supabase Storage image URL returns HTTP 200...')
  for (const item of uploadedUrls) {
    const check = await fetch(item.publicUrl, { method: 'HEAD' })
    if (!check.ok) {
      throw new Error(`Verification failed for ${item.publicUrl}: status ${check.status}`)
    }
    console.log(`  Verified 200 OK: ${item.filename} (${check.headers.get('content-type')})`)
  }

  console.log('\nCoolwear catalog & Supabase Storage sync completed successfully!')
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
