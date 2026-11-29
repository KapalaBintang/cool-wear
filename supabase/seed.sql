-- =====================================================================
-- Coolwear Seed Data (Idempotent: ON CONFLICT DO UPDATE)
-- =====================================================================

-- ---------- 1. Categories --------------------------------------------
insert into categories (id, slug, name, sort_order) values
  (1, 'kaus', 'Kaus', 1),
  (2, 'jaket', 'Jaket', 2),
  (3, 'hoodie', 'Hoodie', 3),
  (4, 'aksesori', 'Aksesori', 4)
on conflict (id) do update set
  slug = excluded.slug,
  name = excluded.name,
  sort_order = excluded.sort_order;

select setval('categories_id_seq', (select max(id) from categories));

-- ---------- 2. Products ----------------------------------------------
insert into products (id, slug, name, category_id, description, material, price, compare_price, weight_gram, is_new, is_best_seller, is_active) values
  ('00000000-0000-0000-0000-000000000001', 'kaus-oversize-heavy-putih', 'Kaus Oversize Heavyweight Putih', 1, 'Kaus potongan boxy dengan bahu turun (drop shoulder) dan kerah rib tebal 2,5 cm yang tidak mudah melar.', 'Katun combed 20s 240 gsm', 169000, 199000, 260, true, true, true),
  ('00000000-0000-0000-0000-000000000002', 'kaus-boxy-statement-hitam', 'Kaus Boxy Statement Hitam', 1, 'Kaus hitam pekat dengan sablon plastisol tipografi minimalis di bagian dada dan jahitan rantai ganda.', 'Katun combed 20s 240 gsm', 179000, null, 260, true, false, true),
  ('00000000-0000-0000-0000-000000000003', 'kaus-grafis-urban-sand', 'Kaus Grafis Urban Sand', 1, 'Kaus warna krem pasir dengan ilustrasi grafis kontras tinggi dan tekstur kain yang lembut di kulit.', 'Katun Australia 230 gsm', 189000, 219000, 250, false, true, true),
  ('00000000-0000-0000-0000-000000000004', 'kaus-street-peace-hitam', 'Kaus Street Peace Hitam', 1, 'Kaus kasual dengan cetakan grafis monokrom di bagian depan dan potongan rileks untuk aktivitas harian.', 'Katun combed 24s 210 gsm', 165000, null, 240, false, true, true),
  ('00000000-0000-0000-0000-000000000005', 'kaus-emblem-705-hitam', 'Kaus Emblem 705 Hitam', 1, 'Kaus hitam edisi terbatas dengan cetak emblem angka di dada kiri dan siluet modern yang rapi.', 'Katun combed 20s 235 gsm', 175000, null, 250, true, false, true),
  ('00000000-0000-0000-0000-000000000006', 'jaket-bomber-taktis-terracotta', 'Jaket Bomber Taktis Terracotta', 2, 'Jaket bomber tahan angin dengan ritsleting logam penuh, saku lengan beritsleting, dan manset rib elastis.', 'Nilon taslan & furing poliester', 389000, 429000, 550, true, true, true),
  ('00000000-0000-0000-0000-000000000007', 'jaket-field-cargo-olive', 'Jaket Field Cargo Olive', 2, 'Jaket lapangan empat saku kargo dengan kancing depan dan potongan longgar yang mudah dipadukan sebagai outer.', 'Katun twill ripstop 310 gsm', 419000, null, 620, false, true, true),
  ('00000000-0000-0000-0000-000000000008', 'jaket-parka-windbreaker-khaki', 'Jaket Parka Windbreaker Khaki', 2, 'Jaket parka bertudung dengan penutup ritsleting tersembunyi dan dua saku flap besar untuk perlindungan cuaca.', 'Kanvas water-repellent', 449000, 489000, 650, true, false, true),
  ('00000000-0000-0000-0000-000000000009', 'hoodie-heavyweight-mist-grey', 'Hoodie Heavyweight Mist Grey', 3, 'Hoodie pullover berpotongan drop-shoulder dengan tudung dua lapis tanpa tali dan rib pinggang yang kokoh.', 'Cotton fleece 360 gsm', 329000, 369000, 580, false, true, true),
  ('00000000-0000-0000-0000-000000000010', 'crewneck-fleece-essential-putih', 'Crewneck Fleece Essential Putih', 3, 'Sweatshirt crewneck bersih tanpa grafis dengan bagian dalam brushed fleece yang hangat dan siluet santai.', 'French terry 330 gsm', 289000, null, 480, false, false, true),
  ('00000000-0000-0000-0000-000000000011', 'topi-trucker-mesh-monokrom', 'Topi Trucker Mesh Monokrom', 4, 'Topi trucker crown tinggi dengan panel depan berstruktur dan jaring belakang untuk sirkulasi udara maksimal.', 'Poliester foam & nylon mesh', 119000, 139000, 150, true, false, true),
  ('00000000-0000-0000-0000-000000000012', 'tas-tote-kanvas-utilitas', 'Tas Tote Kanvas Utilitas', 4, 'Tas tote berstruktur kotak dengan tali webbing tebal untuk membawa perangkat harian dan perlengkapan esensial.', 'Kanvas tebal 14 oz', 149000, null, 280, false, true, true)
on conflict (id) do update set
  slug = excluded.slug,
  name = excluded.name,
  category_id = excluded.category_id,
  description = excluded.description,
  material = excluded.material,
  price = excluded.price,
  compare_price = excluded.compare_price,
  weight_gram = excluded.weight_gram,
  is_new = excluded.is_new,
  is_best_seller = excluded.is_best_seller,
  is_active = excluded.is_active;

-- ---------- 3. Product Images ----------------------------------------
delete from product_images where product_id in (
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

insert into product_images (product_id, url, sort_order) values
  ('00000000-0000-0000-0000-000000000001', 'https://zilmjwuuoabdmesatzks.supabase.co/storage/v1/object/public/product-images/coolwear-kaus-oversize-heavy-putih.jpg', 0),
  ('00000000-0000-0000-0000-000000000002', 'https://zilmjwuuoabdmesatzks.supabase.co/storage/v1/object/public/product-images/coolwear-kaus-boxy-statement-hitam.jpg', 0),
  ('00000000-0000-0000-0000-000000000003', 'https://zilmjwuuoabdmesatzks.supabase.co/storage/v1/object/public/product-images/coolwear-kaus-grafis-urban-sand.jpg', 0),
  ('00000000-0000-0000-0000-000000000004', 'https://zilmjwuuoabdmesatzks.supabase.co/storage/v1/object/public/product-images/coolwear-kaus-street-peace-hitam.jpg', 0),
  ('00000000-0000-0000-0000-000000000005', 'https://zilmjwuuoabdmesatzks.supabase.co/storage/v1/object/public/product-images/coolwear-kaus-emblem-705-hitam.jpg', 0),
  ('00000000-0000-0000-0000-000000000006', 'https://zilmjwuuoabdmesatzks.supabase.co/storage/v1/object/public/product-images/coolwear-jaket-bomber-taktis-terracotta.jpg', 0),
  ('00000000-0000-0000-0000-000000000007', 'https://zilmjwuuoabdmesatzks.supabase.co/storage/v1/object/public/product-images/coolwear-jaket-field-cargo-olive.jpg', 0),
  ('00000000-0000-0000-0000-000000000008', 'https://zilmjwuuoabdmesatzks.supabase.co/storage/v1/object/public/product-images/coolwear-jaket-parka-windbreaker-khaki.jpg', 0),
  ('00000000-0000-0000-0000-000000000009', 'https://zilmjwuuoabdmesatzks.supabase.co/storage/v1/object/public/product-images/coolwear-hoodie-heavyweight-mist-grey.jpg', 0),
  ('00000000-0000-0000-0000-000000000010', 'https://zilmjwuuoabdmesatzks.supabase.co/storage/v1/object/public/product-images/coolwear-crewneck-fleece-essential-putih.jpg', 0),
  ('00000000-0000-0000-0000-000000000011', 'https://zilmjwuuoabdmesatzks.supabase.co/storage/v1/object/public/product-images/coolwear-topi-trucker-mesh-monokrom.jpg', 0),
  ('00000000-0000-0000-0000-000000000012', 'https://zilmjwuuoabdmesatzks.supabase.co/storage/v1/object/public/product-images/coolwear-tas-tote-kanvas-utilitas.jpg', 0);

-- ---------- 4. Vouchers ----------------------------------------------
insert into vouchers (code, type, value, min_purchase, quota, used_count, is_active) values
  ('COOLWEAR15', 'percent', 15, 200000, 100, 0, true),
  ('DROP25K', 'fixed', 25000, 300000, 50, 0, true),
  ('STREET10', 'percent', 10, 150000, 200, 0, true)
on conflict (code) do nothing;
