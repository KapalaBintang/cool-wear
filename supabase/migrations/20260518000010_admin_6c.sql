-- =====================================================================
-- Migration 10: Stage 6c Catalog Admin (Products, Stock) & Voucher CRUD
-- Atomic product creation, 30-product limit, soft archive, stock concurrency
-- =====================================================================

-- 1. Function: admin_create_product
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
  -- Lock products table against concurrent creates to enforce 30-product cap reliably
  lock table products in share row exclusive mode;

  v_is_active := coalesce((p_product->>'isActive')::boolean, true);

  -- Enforce 30 active products limit
  if v_is_active then
    select count(*) into v_active_count from products where is_active = true;
    if v_active_count >= 30 then
      raise exception 'Batas maksimum 30 produk aktif telah tercapai.' using errcode = 'P0001';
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

-- 2. Function: admin_update_product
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
    -- Lock products table to prevent race conditions exceeding 30
    lock table products in share row exclusive mode;
    select count(*) into v_active_count from products where is_active = true;
    if v_active_count >= 30 then
      raise exception 'Batas maksimum 30 produk aktif telah tercapai.' using errcode = 'P0001';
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
          and color = coalesce(nullif(v_variant->>'color', ''), 'Default')
        limit 1;
      end if;

      if v_incoming_vid is not null and exists (select 1 from product_variants where id = v_incoming_vid and product_id = v_product_id) then
        update product_variants set
          size = coalesce(v_variant->>'size', size),
          color = coalesce(nullif(v_variant->>'color', ''), color),
          stock = case when v_variant ? 'stock' then greatest(0, (v_variant->>'stock')::int) else stock end,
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

    -- Delete removed variants only if not referenced in order_items
    delete from product_variants
    where product_id = v_product_id
      and not (id = any(v_variant_ids))
      and not exists (select 1 from order_items oi where oi.variant_id = product_variants.id);
  end if;

  -- Reconcile images
  if p_product->'images' is not null then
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

-- 3. Function: admin_delete_product
create or replace function admin_delete_product(p_product_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_has_orders boolean;
begin
  -- Check if any variant is referenced in order_items
  select exists (
    select 1
    from order_items oi
    join product_variants pv on pv.id = oi.variant_id
    where pv.product_id = p_product_id
  ) into v_has_orders;

  if v_has_orders then
    -- Soft-archive product
    update products set is_active = false, updated_at = now() where id = p_product_id;
    return jsonb_build_object('action', 'archived', 'id', p_product_id);
  else
    -- Hard delete (product_images and product_variants cascade)
    delete from products where id = p_product_id;
    return jsonb_build_object('action', 'deleted', 'id', p_product_id);
  end if;
end;
$$;

-- 4. Function: admin_update_variant_stock
create or replace function admin_update_variant_stock(p_updates jsonb)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item jsonb;
  v_variant_id uuid;
  v_expected_stock int;
  v_new_stock int;
  v_rows_updated int;
begin
  for v_item in select * from jsonb_array_elements(p_updates) loop
    v_variant_id := (v_item->>'variantId')::uuid;
    v_expected_stock := (v_item->>'expectedStock')::int;
    v_new_stock := greatest(0, (v_item->>'newStock')::int);

    update product_variants
    set stock = v_new_stock
    where id = v_variant_id and stock = v_expected_stock;

    get diagnostics v_rows_updated = row_count;
    if v_rows_updated = 0 then
      raise exception 'Stok untuk varian % telah diperbarui oleh sesi lain.', v_variant_id
        using errcode = 'P0002';
    end if;
  end loop;

  return true;
end;
$$;

-- 5. Function: admin_delete_voucher
create or replace function admin_delete_voucher(p_voucher_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_used_count int;
  v_has_orders boolean;
begin
  select used_count into v_used_count from vouchers where id = p_voucher_id;
  if not found then
    raise exception 'Voucher tidak ditemukan.' using errcode = 'P0003';
  end if;

  select exists (select 1 from orders where voucher_id = p_voucher_id) into v_has_orders;

  if v_used_count > 0 or v_has_orders then
    -- Deactivate only
    update vouchers set is_active = false where id = p_voucher_id;
    return jsonb_build_object('action', 'deactivated', 'id', p_voucher_id);
  else
    -- Hard delete
    delete from vouchers where id = p_voucher_id;
    return jsonb_build_object('action', 'deleted', 'id', p_voucher_id);
  end if;
end;
$$;

-- Revoke & grant
revoke all on function admin_create_product(jsonb) from public;
grant execute on function admin_create_product(jsonb) to service_role;

revoke all on function admin_update_product(jsonb) from public;
grant execute on function admin_update_product(jsonb) to service_role;

revoke all on function admin_delete_product(uuid) from public;
grant execute on function admin_delete_product(uuid) to service_role;

revoke all on function admin_update_variant_stock(jsonb) from public;
grant execute on function admin_update_variant_stock(jsonb) to service_role;

revoke all on function admin_delete_voucher(uuid) from public;
grant execute on function admin_delete_voucher(uuid) to service_role;
