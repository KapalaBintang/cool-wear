-- =====================================================================
-- Migration 16: Paket Smart - Phase 1 Foundation
-- 1. Scale product capacity from 30 to 100 products (admin_create_product & admin_update_product)
-- 2. Customer reviews & rating system (product_reviews, RLS, indexes, triggers)
-- 3. Product rating aggregate view (v_product_rating_summary)
-- 4. Customer data management view (v_customers_summary)
-- 5. RPC function: submit_product_review
-- 6. Initial verified customer reviews seed
-- =====================================================================

-- ---------- 1. Scale Product Capacity Limit (100 Active Products) ------

create or replace function admin_create_product(p_product jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product_id uuid;
  v_slug text;
  v_base_slug text;
  v_active_count int;
  v_is_active boolean;
  v_counter int := 1;
  v_variant jsonb;
  v_image jsonb;
begin
  -- Lock products table against concurrent creates to enforce 100-product cap reliably
  lock table products in share row exclusive mode;

  v_is_active := coalesce((p_product->>'isActive')::boolean, true);

  -- Enforce 100 active products limit (Paket Smart capacity)
  if v_is_active then
    select count(*) into v_active_count from products where is_active = true;
    if v_active_count >= 100 then
      raise exception 'Batas maksimum 100 produk aktif telah tercapai.' using errcode = 'P0001';
    end if;
  end if;

  -- Slug generation and conflict resolution
  v_base_slug := trim(both '-' from lower(regexp_replace(coalesce(p_product->>'name', 'produk'), '[^a-z0-9]+', '-', 'gi')));
  if v_base_slug = '' then
    v_base_slug := 'produk';
  end if;
  v_slug := v_base_slug;

  while exists (select 1 from products where slug = v_slug) loop
    v_counter := v_counter + 1;
    v_slug := v_base_slug || '-' || v_counter::text;
  end loop;

  -- Insert product
  insert into products (
    name,
    slug,
    category_id,
    description,
    material,
    price,
    compare_price,
    weight_gram,
    is_active,
    is_new,
    is_best_seller
  ) values (
    p_product->>'name',
    v_slug,
    (p_product->>'categoryId')::int,
    p_product->>'description',
    p_product->>'material',
    (p_product->>'price')::int,
    (p_product->>'comparePrice')::int,
    coalesce((p_product->>'weightGram')::int, 250),
    v_is_active,
    coalesce((p_product->>'isNew')::boolean, false),
    coalesce((p_product->>'isBestSeller')::boolean, false)
  ) returning id into v_product_id;

  -- Insert variants
  if p_product->'variants' is not null and jsonb_array_length(p_product->'variants') > 0 then
    for v_variant in select * from jsonb_array_elements(p_product->'variants') loop
      insert into product_variants (
        product_id,
        size,
        color,
        stock,
        sku
      ) values (
        v_product_id,
        v_variant->>'size',
        coalesce(nullif(v_variant->>'color', ''), 'Default'),
        greatest(0, coalesce((v_variant->>'stock')::int, 0)),
        nullif(v_variant->>'sku', '')
      );
    end loop;
  else
    -- Fallback default variant
    insert into product_variants (product_id, size, color, stock)
    values (v_product_id, 'All Size', 'Default', 0);
  end if;

  -- Insert images
  if p_product->'images' is not null and jsonb_array_length(p_product->'images') > 0 then
    for v_image in select * from jsonb_array_elements(p_product->'images') loop
      insert into product_images (
        product_id,
        url,
        sort_order
      ) values (
        v_product_id,
        coalesce(v_image->>'url', v_image #>> '{}'),
        coalesce((v_image->>'sortOrder')::int, 0)
      );
    end loop;
  end if;

  return v_product_id;
end;
$$;

create or replace function admin_update_product(p_product jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product_id uuid;
  v_current_active boolean;
  v_new_active boolean;
  v_active_count int;
  v_variant jsonb;
  v_image jsonb;
  v_variant_ids uuid[] := array[]::uuid[];
  v_incoming_vid uuid;
begin
  v_product_id := nullif(p_product->>'id', '')::uuid;
  if v_product_id is null then
    raise exception 'Product ID is required for update.' using errcode = 'P0004';
  end if;

  -- Check active status and limit
  select is_active into v_current_active from products where id = v_product_id;
  if not found then
    raise exception 'Product not found.' using errcode = 'P0003';
  end if;

  v_new_active := coalesce((p_product->>'isActive')::boolean, v_current_active);

  if v_new_active and not v_current_active then
    -- Lock products table to prevent race conditions exceeding 100
    lock table products in share row exclusive mode;
    select count(*) into v_active_count from products where is_active = true;
    if v_active_count >= 100 then
      raise exception 'Batas maksimum 100 produk aktif telah tercapai.' using errcode = 'P0001';
    end if;
  end if;

  -- Update product fields
  update products set
    name = coalesce(p_product->>'name', name),
    category_id = case when p_product ? 'categoryId' then (p_product->>'categoryId')::int else category_id end,
    description = case when p_product ? 'description' then p_product->>'description' else description end,
    material = case when p_product ? 'material' then p_product->>'material' else material end,
    price = case when p_product ? 'price' then (p_product->>'price')::int else price end,
    compare_price = case when p_product ? 'comparePrice' then (p_product->>'comparePrice')::int else compare_price end,
    weight_gram = case when p_product ? 'weightGram' then (p_product->>'weightGram')::int else weight_gram end,
    is_active = v_new_active,
    is_new = case when p_product ? 'isNew' then (p_product->>'isNew')::boolean else is_new end,
    is_best_seller = case when p_product ? 'isBestSeller' then (p_product->>'isBestSeller')::boolean else is_best_seller end,
    updated_at = now()
  where id = v_product_id;

  -- Upsert variants
  if p_product->'variants' is not null and jsonb_array_length(p_product->'variants') > 0 then
    for v_variant in select * from jsonb_array_elements(p_product->'variants') loop
      v_incoming_vid := nullif(v_variant->>'id', '')::uuid;

      if v_incoming_vid is null then
        select id into v_incoming_vid
        from product_variants
        where product_id = v_product_id
          and size = v_variant->>'size'
          and color = coalesce(nullif(v_variant->>'color', ''), 'Default');
      end if;

      if v_incoming_vid is not null then
        update product_variants set
          size = coalesce(v_variant->>'size', size),
          color = coalesce(nullif(v_variant->>'color', ''), color),
          stock = greatest(0, coalesce((v_variant->>'stock')::int, stock)),
          sku = case when v_variant ? 'sku' then nullif(v_variant->>'sku', '') else sku end
        where id = v_incoming_vid;
        v_variant_ids := array_append(v_variant_ids, v_incoming_vid);
      else
        insert into product_variants (
          product_id,
          size,
          color,
          stock,
          sku
        ) values (
          v_product_id,
          v_variant->>'size',
          coalesce(nullif(v_variant->>'color', ''), 'Default'),
          greatest(0, coalesce((v_variant->>'stock')::int, 0)),
          nullif(v_variant->>'sku', '')
        ) returning id into v_incoming_vid;
        v_variant_ids := array_append(v_variant_ids, v_incoming_vid);
      end if;
    end loop;
  end if;

  -- Update images if provided
  if p_product ? 'images' and jsonb_array_length(p_product->'images') > 0 then
    delete from product_images where product_id = v_product_id;
    for v_image in select * from jsonb_array_elements(p_product->'images') loop
      insert into product_images (
        product_id,
        url,
        sort_order
      ) values (
        v_product_id,
        coalesce(v_image->>'url', v_image #>> '{}'),
        coalesce((v_image->>'sortOrder')::int, 0)
      );
    end loop;
  end if;

  return v_product_id;
end;
$$;

revoke all on function admin_create_product(jsonb) from public, anon, authenticated;
grant execute on function admin_create_product(jsonb) to service_role;

revoke all on function admin_update_product(jsonb) from public, anon, authenticated;
grant execute on function admin_update_product(jsonb) to service_role;


-- ---------- 2. Product Reviews Table -----------------------------------

create table if not exists product_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  order_id uuid references orders(id) on delete set null,
  buyer_name text not null,
  buyer_phone text,
  rating int not null check (rating >= 1 and rating <= 5),
  title text,
  comment text,
  is_verified_purchase boolean not null default false,
  is_approved boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_product_reviews_updated on product_reviews;
create trigger trg_product_reviews_updated before update on product_reviews
  for each row execute function set_updated_at();

-- Indexes for performance
create index if not exists idx_product_reviews_product_approved
  on product_reviews (product_id, created_at desc)
  where is_approved = true;

create index if not exists idx_product_reviews_order
  on product_reviews (order_id)
  where order_id is not null;

create index if not exists idx_product_reviews_rating
  on product_reviews (product_id, rating);

-- Row Level Security (RLS)
alter table product_reviews enable row level security;

drop policy if exists "public read approved reviews" on product_reviews;
create policy "public read approved reviews" on product_reviews
  for select
  using (
    is_approved = true
    and exists (select 1 from products p where p.id = product_id and p.is_active = true)
  );

drop policy if exists "admin all reviews" on product_reviews;
create policy "admin all reviews" on product_reviews
  for all
  using (is_admin())
  with check (is_admin());

drop policy if exists "service_role all reviews" on product_reviews;
create policy "service_role all reviews" on product_reviews
  for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');


-- ---------- 3. Product Rating Summary View ----------------------------

create or replace view v_product_rating_summary with (security_invoker = true) as
select
  product_id,
  count(*)::int as total_reviews,
  coalesce(round(avg(rating)::numeric, 1), 5.0) as average_rating,
  count(*) filter (where rating = 5)::int as star_5,
  count(*) filter (where rating = 4)::int as star_4,
  count(*) filter (where rating = 3)::int as star_3,
  count(*) filter (where rating = 2)::int as star_2,
  count(*) filter (where rating = 1)::int as star_1
from product_reviews
where is_approved = true
group by product_id;


-- ---------- 4. Customer Data Management View --------------------------

create or replace view v_customers_summary with (security_invoker = true) as
select
  buyer_phone,
  max(buyer_name) as buyer_name,
  max(buyer_email) as buyer_email,
  max(address_line) as last_address,
  max(city_name) as city_name,
  max(province_name) as province_name,
  count(*)::int as total_orders,
  count(*) filter (where status in ('paid','processing','shipped','completed'))::int as paid_orders,
  coalesce(sum(case when status in ('paid','processing','shipped','completed') then total else 0 end), 0)::bigint as total_spend,
  min(created_at) as first_order_at,
  max(created_at) as last_order_at
from orders
group by buyer_phone;


-- ---------- 5. Function: Submit Product Review -------------------------

create or replace function submit_product_review(
  p_product_id uuid,
  p_buyer_name text,
  p_buyer_phone text,
  p_rating int,
  p_title text default null,
  p_comment text default null,
  p_order_id uuid default null
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_review_id uuid := gen_random_uuid();
  v_is_verified boolean := false;
  v_clean_phone text := nullif(trim(p_buyer_phone), '');
  v_clean_name text := trim(p_buyer_name);
begin
  if p_rating < 1 or p_rating > 5 then
    raise exception 'RATING_INVALID: Rating harus bernilai antara 1 sampai 5.';
  end if;

  if v_clean_name is null or length(v_clean_name) < 2 then
    raise exception 'NAME_INVALID: Nama pengulas wajib diisi minimal 2 karakter.';
  end if;

  -- Verify purchase if order_id is provided
  if p_order_id is not null then
    select exists (
      select 1
      from orders o
      join order_items oi on oi.order_id = o.id
      join product_variants pv on pv.id = oi.variant_id
      where o.id = p_order_id
        and pv.product_id = p_product_id
        and o.status in ('paid', 'processing', 'shipped', 'completed')
        and (v_clean_phone is null or o.buyer_phone like '%' || right(v_clean_phone, 8))
    ) into v_is_verified;
  end if;

  insert into product_reviews (
    id,
    product_id,
    order_id,
    buyer_name,
    buyer_phone,
    rating,
    title,
    comment,
    is_verified_purchase,
    is_approved
  ) values (
    v_review_id,
    p_product_id,
    p_order_id,
    v_clean_name,
    v_clean_phone,
    p_rating,
    nullif(trim(p_title), ''),
    nullif(trim(p_comment), ''),
    v_is_verified,
    true -- Auto-approve by default for instant feedback
  );

  return v_review_id;
end;
$$;

revoke all on function submit_product_review(uuid, text, text, int, text, text, uuid) from public, anon;
grant execute on function submit_product_review(uuid, text, text, int, text, text, uuid) to service_role, authenticated, anon;


-- ---------- 6. Seed Sample Customer Reviews ----------------------------

insert into product_reviews (product_id, buyer_name, rating, title, comment, is_verified_purchase, is_approved, created_at)
values
  -- Jersey Home Garuda Muda Kids
  ('00000000-0000-0000-0000-000000000001', 'Budi Santoso', 5, 'Kualitas Luar Biasa!', 'Bahan adem banget dan jahitan rapih. Anak saya suka sekali dipakai latihan SSB sore hari.', true, true, now() - interval '3 days'),
  ('00000000-0000-0000-0000-000000000001', 'Rina Wulandari', 5, 'Sangat Nyaman', 'Pas di badan anak usia 7 tahun, warna merahnya tajam dan sablon emblem mantap.', true, true, now() - interval '5 days'),
  ('00000000-0000-0000-0000-000000000001', 'Hendra Wijaya', 4, 'Bagus', 'Pengiriman cepat sampai, bahan dry-fit nyaman, recommended seller!', true, true, now() - interval '8 days'),

  -- Setelan Futsal Pro Dry
  ('00000000-0000-0000-0000-000000000002', 'Dimas Pratama', 5, 'Warna Emerald Mewah', 'Bahan celana dan bajunya tebal tapi gak gerah. Anak saya langsung semangat main futsal.', true, true, now() - interval '2 days'),
  ('00000000-0000-0000-0000-000000000002', 'Siti Nurhaliza', 5, 'Puas Banget', 'Beli ukuran 10-11 th pas banget. Karet celananya elastis dan kuat.', true, true, now() - interval '6 days'),

  -- Kit Tandang Merdeka Junior
  ('00000000-0000-0000-0000-000000000003', 'Agus Setiawan', 5, 'Jersey Keren', 'Putih bersih dengan detail yang rapi. Nyerap keringat cepat.', true, true, now() - interval '4 days'),
  ('00000000-0000-0000-0000-000000000003', 'Dewi Lestari', 4, 'Bagus dan Cepat Sampai', 'Paket sampai dalam 2 hari ke Bandung. Anak senang sekali.', true, true, now() - interval '9 days'),

  -- Seragam Latihan Lapang Anak
  ('00000000-0000-0000-0000-000000000004', 'Fajar Ramadhan', 5, 'Cocok Buat Harian', 'Bahan ringan, dicuci cepat kering. Cocok buat latihan rutin 3x seminggu.', true, true, now() - interval '1 day'),

  -- Jersey Away Senja Junior
  ('00000000-0000-0000-0000-000000000005', 'Reza Kurnia', 5, 'Warna Unik', 'Gradasi warnanya keren di lapangan, beda dari jersey anak pada umumnya.', true, true, now() - interval '7 days'),

  -- Kit Kiper Tembok Muda
  ('00000000-0000-0000-0000-000000000006', 'Irfan Hakim', 5, 'Bantalan Bagus', 'Ada sedikit bantalan empuk di siku, sangat aman buat anak yang suka diving save.', true, true, now() - interval '10 days')
on conflict do nothing;
