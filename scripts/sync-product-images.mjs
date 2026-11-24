import fs from 'fs'
import path from 'path'
import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://zilmjwuuoabdmesatzks.supabase.co'
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InppbG1qd3V1b2FiZG1lc2F0emtzIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5NDc5MzA1OSwiZXhwIjoyMTEwMzY5MDU5fQ.50a0gyxykpwrTiA6kbjG4IVdSpst623REz_MHrZxtSw'

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY)

const products = [
  { id: '00000000-0000-0000-0000-000000000001', slug: 'jersey-home-garuda-muda-kids', ext: 'jpg' },
  { id: '00000000-0000-0000-0000-000000000002', slug: 'setelan-futsal-pro-dry', ext: 'svg' },
  { id: '00000000-0000-0000-0000-000000000003', slug: 'kit-tandang-merdeka-junior', ext: 'jpg' },
  { id: '00000000-0000-0000-0000-000000000004', slug: 'seragam-latihan-lapang-anak', ext: 'jpg' },
  { id: '00000000-0000-0000-0000-000000000005', slug: 'jersey-away-senja-junior', ext: 'svg' },
  { id: '00000000-0000-0000-0000-000000000006', slug: 'kit-kiper-tembok-muda', ext: 'svg' },
  { id: '00000000-0000-0000-0000-000000000007', slug: 'jersey-futsal-garis-kota', ext: 'svg' },
  { id: '00000000-0000-0000-0000-000000000008', slug: 'training-top-junior-01', ext: 'svg' },
  { id: '00000000-0000-0000-0000-000000000009', slug: 'jersey-home-klub-rantau', ext: 'svg' },
  { id: '00000000-0000-0000-0000-000000000010', slug: 'celana-futsal-gerak-bebas', ext: 'svg' },
  { id: '00000000-0000-0000-0000-000000000011', slug: 'kit-home-bintang-timur', ext: 'svg' },
  { id: '00000000-0000-0000-0000-000000000012', slug: 'jersey-latihan-skuad-12', ext: 'svg' },
]

const publicDir = 'd:\\porto\\jpsco\\public\\images\\products'

async function run() {
  const updates = []

  for (const prod of products) {
    const filename = `${prod.slug}.${prod.ext}`
    const localFilePath = path.join(publicDir, filename)

    if (!fs.existsSync(localFilePath)) {
      console.warn(`File not found: ${localFilePath}`)
      continue
    }

    const buffer = fs.readFileSync(localFilePath)
    const mimeType = prod.ext === 'svg' ? 'image/svg+xml' : 'image/jpeg'

    const { data, error } = await supabase.storage.from('product-images').upload(filename, buffer, {
      contentType: mimeType,
      upsert: true
    })

    if (error) {
      console.error(`Error uploading ${filename}:`, error.message)
    } else {
      const { data: pub } = supabase.storage.from('product-images').getPublicUrl(filename)
      console.log(`Uploaded ${filename} -> ${pub.publicUrl}`)
      updates.push({
        productId: prod.id,
        slug: prod.slug,
        filename,
        publicUrl: pub.publicUrl
      })
    }
  }

  // Update Supabase DB product_images
  console.log('\nUpdating product_images in database...')
  for (const item of updates) {
    // Delete old images for this product and insert new
    await supabase.from('product_images').delete().eq('product_id', item.productId)
    const { error: insErr } = await supabase.from('product_images').insert({
      product_id: item.productId,
      url: item.publicUrl,
      sort_order: 0
    })

    if (insErr) {
      console.error(`DB error for ${item.slug}:`, insErr.message)
    } else {
      console.log(`DB updated for ${item.slug}`)
    }
  }

  // Generate SQL migration file
  let sql = `-- =====================================================================
-- Migration: Update Product Images with Custom Sportswear Artwork
-- Executed on: ${new Date().toISOString()}
-- =====================================================================

-- 1. Clear existing placeholder images for seeded products
DELETE FROM product_images WHERE product_id IN (
  '00000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000002',
  '00000000-0000-0000-0000-000000000003',
  '00000000-0000-0000-0000-000000000004',
  '00000000-0000-0000-0000-000000000005',
  '00000000-0000-0000-0000-000000000006',
  '00000000-0000-0000-0000-000000000007',
  '00000000-0000-0000-0000-000000000008',
  '00000000-0000-0000-0000-000000000009',
  '00000000-0000-0000-0000-000000000010',
  '00000000-0000-0000-0000-000000000011',
  '00000000-0000-0000-0000-000000000012'
);

-- 2. Insert new Supabase Storage image URLs
INSERT INTO product_images (product_id, url, sort_order) VALUES
`

  const sqlValues = updates.map((u, i) => `  ('${u.productId}', '${u.publicUrl}', 0)`).join(',\n')
  sql += sqlValues + ';\n'

  const migrationPath = path.join('d:\\porto\\jpsco\\supabase\\migrations', '20260518000015_update_product_images.sql')
  fs.writeFileSync(migrationPath, sql)
  console.log(`\nSQL migration written to ${migrationPath}`)
}

run().catch(console.error)
