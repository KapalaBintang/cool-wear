-- =====================================================================
-- JPSCO Seed Data (Idempotent: ON CONFLICT DO NOTHING)
-- =====================================================================

-- ---------- 1. Categories --------------------------------------------
insert into categories (id, slug, name, sort_order) values
  (1, 'seragam-anak', 'Seragam Anak', 1),
  (2, 'jersey', 'Jersey', 2),
  (3, 'baju-sepak-bola', 'Baju Sepak Bola', 3),
  (4, 'futsal', 'Futsal', 4)
on conflict (slug) do nothing;

select setval('categories_id_seq', (select max(id) from categories));

-- ---------- 2. Products ----------------------------------------------
insert into products (id, slug, name, category_id, description, material, price, compare_price, weight_gram, is_new, is_best_seller, is_active) values
  ('00000000-0000-0000-0000-000000000001', 'jersey-home-garuda-muda-kids', 'Jersey Home Garuda Muda Kids', 2, 'Jersey kandang untuk dukung skuad muda di setiap pertandingan.', 'Dry-fit ringan', 129000, 159000, 250, true, true, true),
  ('00000000-0000-0000-0000-000000000002', 'setelan-futsal-pro-dry', 'Setelan Futsal Pro Dry', 4, 'Setelan latihan yang siap menemani sesi futsal berikutnya.', 'Polyester breathable', 179000, null, 300, true, false, true),
  ('00000000-0000-0000-0000-000000000003', 'kit-tandang-merdeka-junior', 'Kit Tandang Merdeka Junior', 3, 'Satu set jersey dan celana dengan potongan nyaman untuk bergerak.', 'Microfiber', 199000, 229000, 350, false, true, true),
  ('00000000-0000-0000-0000-000000000004', 'seragam-latihan-lapang-anak', 'Seragam Latihan Lapang Anak', 1, 'Seragam latihan harian dengan bahan ringan dan cepat kering.', 'Dry-fit', 99000, null, 250, false, true, true),
  ('00000000-0000-0000-0000-000000000005', 'jersey-away-senja-junior', 'Jersey Away Senja Junior', 2, 'Warna berani untuk laga tandang maupun main sore.', 'Polyester interlock', 139000, null, 250, true, false, true),
  ('00000000-0000-0000-0000-000000000006', 'kit-kiper-tembok-muda', 'Kit Kiper Tembok Muda', 3, 'Kit kiper fleksibel untuk jaga gawang tanpa ragu.', 'Dry-fit stretch', 219000, 249000, 350, false, false, true),
  ('00000000-0000-0000-0000-000000000007', 'jersey-futsal-garis-kota', 'Jersey Futsal Garis Kota', 4, 'Jersey futsal dengan fit reguler untuk pertandingan malam.', 'Polyester breathable', 119000, null, 250, false, true, true),
  ('00000000-0000-0000-0000-000000000008', 'training-top-junior-01', 'Training Top Junior 01', 1, 'Atasan latihan serbaguna, dari pemanasan sampai peluit akhir.', 'Dry-fit', 109000, null, 250, false, false, true),
  ('00000000-0000-0000-0000-000000000009', 'jersey-home-klub-rantau', 'Jersey Home Klub Rantau', 2, 'Jersey supporter dengan detail garis klasik.', 'Polyester interlock', 149000, 169000, 250, false, false, true),
  ('00000000-0000-0000-0000-000000000010', 'celana-futsal-gerak-bebas', 'Celana Futsal Gerak Bebas', 4, 'Celana pendek ringan dengan ruang gerak leluasa.', 'Polyester', 79000, null, 200, false, true, true),
  ('00000000-0000-0000-0000-000000000011', 'kit-home-bintang-timur', 'Kit Home Bintang Timur', 3, 'Paket jersey dan celana untuk calon bintang lapangan.', 'Dry-fit', 189000, null, 350, true, false, true),
  ('00000000-0000-0000-0000-000000000012', 'jersey-latihan-skuad-12', 'Jersey Latihan Skuad 12', 1, 'Jersey latihan ringan dengan nomor punggung ikonik.', 'Polyester breathable', 89000, 109000, 250, false, false, true)
on conflict (slug) do nothing;

-- ---------- 3. Product Images ----------------------------------------
insert into product_images (product_id, url, sort_order) values
  ('00000000-0000-0000-0000-000000000001', 'https://zilmjwuuoabdmesatzks.supabase.co/storage/v1/object/public/product-images/jersey-home-garuda-muda-kids.jpg', 0),
  ('00000000-0000-0000-0000-000000000002', 'https://zilmjwuuoabdmesatzks.supabase.co/storage/v1/object/public/product-images/setelan-futsal-pro-dry.svg', 0),
  ('00000000-0000-0000-0000-000000000003', 'https://zilmjwuuoabdmesatzks.supabase.co/storage/v1/object/public/product-images/kit-tandang-merdeka-junior.jpg', 0),
  ('00000000-0000-0000-0000-000000000004', 'https://zilmjwuuoabdmesatzks.supabase.co/storage/v1/object/public/product-images/seragam-latihan-lapang-anak.jpg', 0),
  ('00000000-0000-0000-0000-000000000005', 'https://zilmjwuuoabdmesatzks.supabase.co/storage/v1/object/public/product-images/jersey-away-senja-junior.svg', 0),
  ('00000000-0000-0000-0000-000000000006', 'https://zilmjwuuoabdmesatzks.supabase.co/storage/v1/object/public/product-images/kit-kiper-tembok-muda.svg', 0),
  ('00000000-0000-0000-0000-000000000007', 'https://zilmjwuuoabdmesatzks.supabase.co/storage/v1/object/public/product-images/jersey-futsal-garis-kota.svg', 0),
  ('00000000-0000-0000-0000-000000000008', 'https://zilmjwuuoabdmesatzks.supabase.co/storage/v1/object/public/product-images/training-top-junior-01.svg', 0),
  ('00000000-0000-0000-0000-000000000009', 'https://zilmjwuuoabdmesatzks.supabase.co/storage/v1/object/public/product-images/jersey-home-klub-rantau.svg', 0),
  ('00000000-0000-0000-0000-000000000010', 'https://zilmjwuuoabdmesatzks.supabase.co/storage/v1/object/public/product-images/celana-futsal-gerak-bebas.svg', 0),
  ('00000000-0000-0000-0000-000000000011', 'https://zilmjwuuoabdmesatzks.supabase.co/storage/v1/object/public/product-images/kit-home-bintang-timur.svg', 0),
  ('00000000-0000-0000-0000-000000000012', 'https://zilmjwuuoabdmesatzks.supabase.co/storage/v1/object/public/product-images/jersey-latihan-skuad-12.svg', 0)
on conflict do nothing;

-- ---------- 4. Product Variants (kids: 4-5th to 12-13th, adult: S to XXL) -
insert into product_variants (product_id, sku, size, color, stock) values
  -- p01: Garuda Muda (Merah)
  ('00000000-0000-0000-0000-000000000001', 'GARUDA-4-5', '4-5 th', 'Merah', 8),
  ('00000000-0000-0000-0000-000000000001', 'GARUDA-6-7', '6-7 th', 'Merah', 3),
  ('00000000-0000-0000-0000-000000000001', 'GARUDA-8-9', '8-9 th', 'Merah', 0),
  ('00000000-0000-0000-0000-000000000001', 'GARUDA-10-11', '10-11 th', 'Merah', 9),
  ('00000000-0000-0000-0000-000000000001', 'GARUDA-12-13', '12-13 th', 'Merah', 4),

  -- p02: Pro Dry (Hijau)
  ('00000000-0000-0000-0000-000000000002', 'PRODRY-4-5', '4-5 th', 'Hijau', 8),
  ('00000000-0000-0000-0000-000000000002', 'PRODRY-6-7', '6-7 th', 'Hijau', 3),
  ('00000000-0000-0000-0000-000000000002', 'PRODRY-8-9', '8-9 th', 'Hijau', 0),
  ('00000000-0000-0000-0000-000000000002', 'PRODRY-10-11', '10-11 th', 'Hijau', 9),
  ('00000000-0000-0000-0000-000000000002', 'PRODRY-12-13', '12-13 th', 'Hijau', 4),

  -- p03: Merdeka Junior (Putih)
  ('00000000-0000-0000-0000-000000000003', 'MERDEKA-4-5', '4-5 th', 'Putih', 8),
  ('00000000-0000-0000-0000-000000000003', 'MERDEKA-6-7', '6-7 th', 'Putih', 3),
  ('00000000-0000-0000-0000-000000000003', 'MERDEKA-8-9', '8-9 th', 'Putih', 0),
  ('00000000-0000-0000-0000-000000000003', 'MERDEKA-10-11', '10-11 th', 'Putih', 9),
  ('00000000-0000-0000-0000-000000000003', 'MERDEKA-12-13', '12-13 th', 'Putih', 4),

  -- p04: Latihan Lapang Anak (Hitam)
  ('00000000-0000-0000-0000-000000000004', 'LATIHAN-4-5', '4-5 th', 'Hitam', 8),
  ('00000000-0000-0000-0000-000000000004', 'LATIHAN-6-7', '6-7 th', 'Hitam', 3),
  ('00000000-0000-0000-0000-000000000004', 'LATIHAN-8-9', '8-9 th', 'Hitam', 0),
  ('00000000-0000-0000-0000-000000000004', 'LATIHAN-10-11', '10-11 th', 'Hitam', 9),
  ('00000000-0000-0000-0000-000000000004', 'LATIHAN-12-13', '12-13 th', 'Hitam', 4),

  -- p05: Away Senja (Oranye)
  ('00000000-0000-0000-0000-000000000005', 'SENJA-4-5', '4-5 th', 'Oranye', 8),
  ('00000000-0000-0000-0000-000000000005', 'SENJA-6-7', '6-7 th', 'Oranye', 3),
  ('00000000-0000-0000-0000-000000000005', 'SENJA-8-9', '8-9 th', 'Oranye', 0),
  ('00000000-0000-0000-0000-000000000005', 'SENJA-10-11', '10-11 th', 'Oranye', 9),
  ('00000000-0000-0000-0000-000000000005', 'SENJA-12-13', '12-13 th', 'Oranye', 4),

  -- p06: Tembok Muda (Hijau neon)
  ('00000000-0000-0000-0000-000000000006', 'TEMBOK-4-5', '4-5 th', 'Hijau neon', 8),
  ('00000000-0000-0000-0000-000000000006', 'TEMBOK-6-7', '6-7 th', 'Hijau neon', 3),
  ('00000000-0000-0000-0000-000000000006', 'TEMBOK-8-9', '8-9 th', 'Hijau neon', 0),
  ('00000000-0000-0000-0000-000000000006', 'TEMBOK-10-11', '10-11 th', 'Hijau neon', 9),
  ('00000000-0000-0000-0000-000000000006', 'TEMBOK-12-13', '12-13 th', 'Hijau neon', 4),

  -- p07: Garis Kota (Hijau, Adult)
  ('00000000-0000-0000-0000-000000000007', 'KOTA-S', 'S', 'Hijau', 8),
  ('00000000-0000-0000-0000-000000000007', 'KOTA-M', 'M', 'Hijau', 3),
  ('00000000-0000-0000-0000-000000000007', 'KOTA-L', 'L', 'Hijau', 0),
  ('00000000-0000-0000-0000-000000000007', 'KOTA-XL', 'XL', 'Hijau', 9),
  ('00000000-0000-0000-0000-000000000007', 'KOTA-XXL', 'XXL', 'Hijau', 4),

  -- p08: Training Top (Krem)
  ('00000000-0000-0000-0000-000000000008', 'TOP-4-5', '4-5 th', 'Krem', 8),
  ('00000000-0000-0000-0000-000000000008', 'TOP-6-7', '6-7 th', 'Krem', 3),
  ('00000000-0000-0000-0000-000000000008', 'TOP-8-9', '8-9 th', 'Krem', 0),
  ('00000000-0000-0000-0000-000000000008', 'TOP-10-11', '10-11 th', 'Krem', 9),
  ('00000000-0000-0000-0000-000000000008', 'TOP-12-13', '12-13 th', 'Krem', 4),

  -- p09: Klub Rantau (Merah marun, Adult)
  ('00000000-0000-0000-0000-000000000009', 'RANTAU-S', 'S', 'Merah marun', 8),
  ('00000000-0000-0000-0000-000000000009', 'RANTAU-M', 'M', 'Merah marun', 3),
  ('00000000-0000-0000-0000-000000000009', 'RANTAU-L', 'L', 'Merah marun', 0),
  ('00000000-0000-0000-0000-000000000009', 'RANTAU-XL', 'XL', 'Merah marun', 9),
  ('00000000-0000-0000-0000-000000000009', 'RANTAU-XXL', 'XXL', 'Merah marun', 4),

  -- p10: Gerak Bebas (Hitam)
  ('00000000-0000-0000-0000-000000000010', 'BEBAS-4-5', '4-5 th', 'Hitam', 8),
  ('00000000-0000-0000-0000-000000000010', 'BEBAS-6-7', '6-7 th', 'Hitam', 3),
  ('00000000-0000-0000-0000-000000000010', 'BEBAS-8-9', '8-9 th', 'Hitam', 0),
  ('00000000-0000-0000-0000-000000000010', 'BEBAS-10-11', '10-11 th', 'Hitam', 9),
  ('00000000-0000-0000-0000-000000000010', 'BEBAS-12-13', '12-13 th', 'Hitam', 4),

  -- p11: Bintang Timur (Kuning)
  ('00000000-0000-0000-0000-000000000011', 'TIMUR-4-5', '4-5 th', 'Kuning', 8),
  ('00000000-0000-0000-0000-000000000011', 'TIMUR-6-7', '6-7 th', 'Kuning', 3),
  ('00000000-0000-0000-0000-000000000011', 'TIMUR-8-9', '8-9 th', 'Kuning', 0),
  ('00000000-0000-0000-0000-000000000011', 'TIMUR-10-11', '10-11 th', 'Kuning', 9),
  ('00000000-0000-0000-0000-000000000011', 'TIMUR-12-13', '12-13 th', 'Kuning', 4),

  -- p12: Skuad 12 (Putih, Adult)
  ('00000000-0000-0000-0000-000000000012', 'SKUAD-S', 'S', 'Putih', 8),
  ('00000000-0000-0000-0000-000000000012', 'SKUAD-M', 'M', 'Putih', 3),
  ('00000000-0000-0000-0000-000000000012', 'SKUAD-L', 'L', 'Putih', 0),
  ('00000000-0000-0000-0000-000000000012', 'SKUAD-XL', 'XL', 'Putih', 9),
  ('00000000-0000-0000-0000-000000000012', 'SKUAD-XXL', 'XXL', 'Putih', 4)
on conflict (product_id, size, color) do nothing;

-- ---------- 5. Vouchers ----------------------------------------------
insert into vouchers (code, type, value, min_purchase, quota, used_count, is_active) values
  ('MAINLAGI15', 'percent', 15, 150000, 100, 0, true),
  ('SKUAD25000', 'fixed', 25000, 250000, 50, 0, true),
  ('ANAKBOLA10', 'percent', 10, 99000, 200, 0, true)
on conflict (code) do nothing;
