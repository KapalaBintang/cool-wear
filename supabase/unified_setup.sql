-- =====================================================================
-- JPSCO STOREFRONT - UNIFIED MASTER SETUP SCRIPT
-- Paste and execute this entire script in Supabase SQL Editor once.
-- Includes: Extensions, Enums, Tables, Functions, Views, RLS, Storage & Seeds
-- =====================================================================

-- ---------- 1. Extensions, Enums & Sequences --------------------------
create extension if not exists pgcrypto;

do $$ begin
  create type order_status as enum (
    'pending_payment', 'paid', 'processing', 'shipped', 'completed', 'cancelled', 'expired'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type payment_status as enum (
    'pending', 'paid', 'failed', 'expired', 'canceled'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type discount_type as enum (
    'percent', 'fixed'
  );
exception when duplicate_object then null; end $$;

create sequence if not exists order_seq;

-- ---------- 2. Base Helper Functions ----------------------------------
create or replace function set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------- 3. Tables -------------------------------------------------

-- Admin profiles
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text not null default 'admin' check (role in ('admin')),
  created_at timestamptz not null default now()
);

-- Categories
create table if not exists categories (
  id serial primary key,
  slug text not null unique,
  name text not null,
  sort_order int not null default 0
);

-- Products
create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category_id int references categories(id),
  description text,
  material text,
  price int not null check (price >= 0),
  compare_price int check (compare_price is null or compare_price >= price),
  weight_gram int not null default 250 check (weight_gram > 0),
  is_active boolean not null default true,
  is_new boolean not null default false,
  is_best_seller boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_products_updated on products;
create trigger trg_products_updated before update on products
  for each row execute function set_updated_at();

create index if not exists idx_products_category_active on products (category_id) where is_active;

-- Product Images
create table if not exists product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  url text not null,
  sort_order int not null default 0
);
create index if not exists idx_product_images_product_sort on product_images (product_id, sort_order);

-- Product Variants
create table if not exists product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  sku text unique,
  size text not null,
  color text not null default 'Default',
  stock int not null default 0 check (stock >= 0),
  unique (product_id, size, color)
);
create index if not exists idx_product_variants_product on product_variants (product_id);

-- Vouchers
create table if not exists vouchers (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = upper(code)),
  type discount_type not null,
  value int not null check (value > 0),
  min_purchase int not null default 0,
  max_discount int,
  quota int,
  used_count int not null default 0,
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean not null default true,
  check (type <> 'percent' or value <= 100)
);

-- Orders
create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique
    default ('JPS' || to_char(now() at time zone 'Asia/Jakarta','YYMMDD')
             || lpad(nextval('order_seq')::text, 4, '0')),
  status order_status not null default 'pending_payment',
  buyer_name text not null,
  buyer_phone text not null,
  buyer_email text,
  address_line text not null,
  province_name text,
  city_name text,
  district_name text,
  subdistrict_name text,
  destination_id text not null,
  destination_label text,
  postal_code text,
  note text,
  courier text not null,
  courier_service text not null,
  shipping_etd text,
  shipping_cost int not null check (shipping_cost >= 0),
  tracking_number text,
  subtotal int not null default 0 check (subtotal >= 0),
  discount int not null default 0 check (discount >= 0),
  total int not null default 0 check (total >= 0),
  voucher_id uuid references vouchers(id),
  idempotency_key uuid unique,
  expires_at timestamptz not null default (now() + interval '24 hours'),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_orders_updated on orders;
create trigger trg_orders_updated before update on orders
  for each row execute function set_updated_at();

create index if not exists idx_orders_lookup on orders (order_number, buyer_phone);
create index if not exists idx_orders_status on orders (status);
create index if not exists idx_orders_expires on orders (expires_at) where status = 'pending_payment';
create index if not exists idx_orders_idempotency on orders (idempotency_key) where idempotency_key is not null;

-- Order Items
create table if not exists order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  variant_id uuid not null references product_variants(id),
  product_name text not null,
  size text not null,
  color text not null,
  unit_price int not null check (unit_price >= 0),
  qty int not null check (qty > 0),
  weight_gram int not null default 250 check (weight_gram > 0)
);
create index if not exists idx_order_items_order on order_items (order_id);

-- Order Status History
create table if not exists order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  from_status order_status,
  to_status order_status not null,
  note text,
  created_at timestamptz not null default now()
);

create or replace function log_order_status_change() returns trigger
language plpgsql as $$
begin
  if (tg_op = 'INSERT') or (old.status is distinct from new.status) then
    insert into order_status_history (order_id, from_status, to_status)
    values (new.id, case when tg_op = 'UPDATE' then old.status else null end, new.status);
  end if;
  return new;
end $$;

drop trigger if exists trg_orders_status_history on orders;
create trigger trg_orders_status_history after insert or update of status on orders
  for each row execute function log_order_status_change();

-- Payments
create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  provider text not null default 'komerce',
  provider_payment_id text not null unique,
  payment_type text not null,
  channel_code text,
  amount int not null check (amount > 0),
  fee int not null default 0,
  payment_url text,
  va_number text,
  qr_string text,
  status payment_status not null default 'pending',
  raw_payload jsonb,
  last_checked_at timestamptz,
  needs_manual_refund boolean not null default false,
  refunded_at timestamptz,
  refund_note text,
  refunded_by uuid references auth.users(id) on delete set null,
  expires_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_payments_updated on payments;
create trigger trg_payments_updated before update on payments
  for each row execute function set_updated_at();

create index if not exists idx_payments_order on payments (order_id);
create index if not exists idx_payments_status_last_checked on payments (status, last_checked_at nulls first);
create index if not exists idx_payments_refunds on payments (needs_manual_refund, refunded_at) where needs_manual_refund = true;

-- Webhook Events
create table if not exists webhook_events (
  id serial primary key,
  provider text not null default 'komerce',
  event_id text not null unique,
  payload jsonb not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  error text
);

-- Audit Logs
create table if not exists audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text,
  detail jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_audit_logs_created_at on audit_logs (created_at desc);
create index if not exists idx_audit_logs_entity on audit_logs (entity, entity_id);

-- Product Reviews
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

create index if not exists idx_product_reviews_product_approved on product_reviews (product_id, created_at desc) where is_approved = true;
create index if not exists idx_product_reviews_order on product_reviews (order_id) where order_id is not null;
create index if not exists idx_product_reviews_rating on product_reviews (product_id, rating);


-- ---------- 4. Helper Admin Checker -----------------------------------
create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;


-- ---------- 5. Views --------------------------------------------------

-- Daily Sales
create or replace view v_sales_daily with (security_invoker = true) as
select (paid_at at time zone 'Asia/Jakarta')::date as day,
       count(*)      as orders,
       sum(subtotal - discount) as revenue
from orders
where status in ('paid','processing','shipped','completed')
group by 1;

-- Product Rating Summary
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

-- Customer Summary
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


-- ---------- 6. Core Business Functions & Stored Procedures ------------

-- 6.1 Calculate Voucher Discount
create or replace function calculate_voucher_discount(
  p_voucher_code text,
  p_subtotal int,
  p_for_update boolean default false
) returns table(
  voucher_id uuid,
  code text,
  discount int,
  subtotal int,
  total int,
  min_purchase int
)
language plpgsql security definer set search_path = public as $$
declare
  v_voucher vouchers%rowtype;
  v_discount int := 0;
  v_clean_code text := upper(trim(p_voucher_code));
begin
  if v_clean_code is null or length(v_clean_code) = 0 then
    raise exception 'VOUCHER_INVALID';
  end if;

  if p_for_update then
    select * into v_voucher from vouchers
      where vouchers.code = v_clean_code and is_active
        and (starts_at is null or starts_at <= now())
        and (ends_at   is null or ends_at   >= now())
        and (quota is null or used_count < quota)
      for update;
  else
    select * into v_voucher from vouchers
      where vouchers.code = v_clean_code and is_active
        and (starts_at is null or starts_at <= now())
        and (ends_at   is null or ends_at   >= now())
        and (quota is null or used_count < quota);
  end if;

  if not found then
    raise exception 'VOUCHER_INVALID';
  end if;

  if p_subtotal < v_voucher.min_purchase then
    raise exception 'VOUCHER_MIN_PURCHASE';
  end if;

  if v_voucher.type = 'percent' then
    v_discount := floor(p_subtotal * v_voucher.value / 100.0)::int;
    if v_voucher.max_discount is not null then
      v_discount := least(v_discount, v_voucher.max_discount);
    end if;
  else
    v_discount := least(v_voucher.value, p_subtotal);
  end if;

  return query select
    v_voucher.id,
    v_voucher.code,
    v_discount,
    p_subtotal,
    p_subtotal - v_discount,
    v_voucher.min_purchase;
end $$;

-- 6.2 Atomic Create Order with Idempotency & Stock Reservation
create or replace function create_order(
  p_buyer jsonb,
  p_items jsonb,
  p_voucher_code text,
  p_shipping jsonb,
  p_idempotency_key uuid default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_order_id uuid := gen_random_uuid();
  v_existing_id uuid;
  v_item jsonb;
  v_var product_variants%rowtype;
  v_prod products%rowtype;
  v_voucher_id uuid;
  v_qty int;
  v_subtotal int := 0;
  v_discount int := 0;
  v_shipping int := (p_shipping->>'cost')::int;
begin
  if p_idempotency_key is not null then
    select id into v_existing_id from orders where idempotency_key = p_idempotency_key;
    if v_existing_id is not null then
      return v_existing_id;
    end if;
  end if;

  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'EMPTY_CART';
  end if;

  begin
    insert into orders (
      id, idempotency_key, buyer_name, buyer_phone, buyer_email, address_line, province_name,
      city_name, district_name, subdistrict_name, destination_id, destination_label,
      postal_code, note,
      courier, courier_service, shipping_etd, shipping_cost
    ) values (
      v_order_id, p_idempotency_key, p_buyer->>'name', p_buyer->>'phone', p_buyer->>'email',
      p_buyer->>'address_line', p_buyer->>'province_name', p_buyer->>'city_name',
      p_buyer->>'district_name', p_buyer->>'subdistrict_name', p_buyer->>'destination_id',
      p_buyer->>'destination_label', p_buyer->>'postal_code',
      p_buyer->>'note', p_shipping->>'courier', p_shipping->>'service',
      p_shipping->>'etd', v_shipping
    );
  exception
    when unique_violation then
      if p_idempotency_key is not null then
        select id into v_existing_id from orders where idempotency_key = p_idempotency_key;
        if v_existing_id is not null then
          return v_existing_id;
        end if;
      end if;
      raise;
  end;

  for v_item in
    select value from jsonb_array_elements(p_items)
    order by value->>'variant_id'
  loop
    v_qty := (v_item->>'qty')::int;
    if v_qty is null or v_qty <= 0 then raise exception 'INVALID_QTY'; end if;

    select * into v_var from product_variants
      where id = (v_item->>'variant_id')::uuid for update;
    if not found then raise exception 'VARIANT_NOT_FOUND'; end if;

    select * into v_prod from products where id = v_var.product_id and is_active;
    if not found then raise exception 'PRODUCT_INACTIVE'; end if;

    if v_var.stock < v_qty then
      raise exception 'OUT_OF_STOCK:%', v_var.id;
    end if;

    update product_variants set stock = stock - v_qty where id = v_var.id;

    insert into order_items (order_id, variant_id, product_name, size, color,
                             unit_price, qty, weight_gram)
    values (v_order_id, v_var.id, v_prod.name, v_var.size, v_var.color,
            v_prod.price, v_qty, v_prod.weight_gram);

    v_subtotal := v_subtotal + v_prod.price * v_qty;
  end loop;

  if p_voucher_code is not null and length(trim(p_voucher_code)) > 0 then
    select v.voucher_id, v.discount into v_voucher_id, v_discount
    from calculate_voucher_discount(p_voucher_code, v_subtotal, true) v;

    update vouchers set used_count = used_count + 1 where id = v_voucher_id;
    update orders set voucher_id = v_voucher_id where id = v_order_id;
  end if;

  update orders
     set subtotal = v_subtotal,
         discount = v_discount,
         total    = v_subtotal - v_discount + v_shipping
   where id = v_order_id;

  return v_order_id;
end $$;

-- 6.3 Mark Order Paid
create or replace function mark_order_paid(p_order_id uuid, p_amount int, p_payment_id uuid default null)
returns boolean
language plpgsql security definer set search_path = public as $$
declare v_order orders%rowtype;
begin
  select * into v_order from orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;

  if v_order.status in ('paid','processing','shipped','completed') then
    return true;
  end if;
  if v_order.status <> 'pending_payment' then
    return false;
  end if;
  if p_amount <> v_order.total then
    raise exception 'AMOUNT_MISMATCH: expected %, got %', v_order.total, p_amount;
  end if;

  update orders set status = 'paid', paid_at = now() where id = p_order_id;
  update payments set status = 'paid', paid_at = now()
   where id = p_payment_id and status = 'pending';
  return true;
end $$;

-- 6.4 Expire Order & Stock Rollback
create or replace function expire_order(p_order_id uuid, p_new_status order_status default 'expired')
returns boolean
language plpgsql security definer set search_path = public as $$
declare v_order orders%rowtype; r record;
begin
  if p_new_status not in ('expired','cancelled') then
    raise exception 'INVALID_STATUS';
  end if;
  select * into v_order from orders where id = p_order_id for update;
  if not found or v_order.status <> 'pending_payment' then return false; end if;

  for r in select variant_id, qty from order_items
           where order_id = p_order_id order by variant_id loop
    update product_variants set stock = stock + r.qty where id = r.variant_id;
  end loop;

  if v_order.voucher_id is not null then
    update vouchers set used_count = greatest(used_count - 1, 0)
     where id = v_order.voucher_id;
  end if;

  update orders set status = p_new_status where id = p_order_id;
  update payments set status = 'expired'
   where order_id = p_order_id and status = 'pending';
  return true;
end $$;

-- 6.5 Expire Stale Orders Cron Procedure
create or replace function expire_stale_orders() returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in select id from orders
           where status = 'pending_payment' and expires_at < now() loop
    if expire_order(r.id) then n := n + 1; end if;
  end loop;
  return n;
end $$;

-- 6.6 Admin Transition Order Status
create or replace function admin_transition_order(
  p_order_id uuid,
  p_expected_status order_status,
  p_new_status order_status,
  p_tracking_number text default null
) returns orders
language plpgsql security definer set search_path = public as $$
declare
  v_order orders%rowtype;
  v_trimmed_tracking text := nullif(trim(p_tracking_number), '');
begin
  select * into v_order from orders where id = p_order_id for update;
  if not found then
    raise exception 'ORDER_NOT_FOUND';
  end if;

  if v_order.status <> p_expected_status then
    raise exception 'ORDER_STATUS_CONFLICT: expected %, got %', p_expected_status, v_order.status;
  end if;

  if v_order.status = 'paid' and p_new_status = 'cancelled' then
    raise exception 'ORDER_PAID_CANNOT_CANCEL';
  end if;

  if v_order.status = 'paid' and p_new_status = 'processing' then
    update orders set status = 'processing' where id = p_order_id returning * into v_order;
  elsif v_order.status = 'processing' and p_new_status = 'shipped' then
    if v_trimmed_tracking is null then
      raise exception 'TRACKING_NUMBER_REQUIRED';
    end if;
    update orders set status = 'shipped', tracking_number = v_trimmed_tracking where id = p_order_id returning * into v_order;
  elsif v_order.status = 'shipped' and p_new_status = 'completed' then
    update orders set status = 'completed' where id = p_order_id returning * into v_order;
  elsif v_order.status = 'shipped' and p_new_status = 'shipped' then
    if v_trimmed_tracking is null then
      raise exception 'TRACKING_NUMBER_REQUIRED';
    end if;
    update orders set tracking_number = v_trimmed_tracking where id = p_order_id returning * into v_order;
  elsif v_order.status = 'pending_payment' and p_new_status = 'cancelled' then
    if not expire_order(p_order_id, 'cancelled') then
      raise exception 'ORDER_CANCEL_FAILED';
    end if;
    select * into v_order from orders where id = p_order_id;
  else
    raise exception 'INVALID_STATUS_TRANSITION: cannot transition from % to %', v_order.status, p_new_status;
  end if;

  return v_order;
end $$;

-- 6.7 Admin Create Product (100 Active Limit)
create or replace function admin_create_product(p_product jsonb)
returns uuid
language plpgsql security definer set search_path = public as $$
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
  lock table products in share row exclusive mode;

  v_is_active := coalesce((p_product->>'isActive')::boolean, true);

  if v_is_active then
    select count(*) into v_active_count from products where is_active = true;
    if v_active_count >= 100 then
      raise exception 'Batas maksimum 100 produk aktif telah tercapai.' using errcode = 'P0001';
    end if;
  end if;

  v_base_slug := trim(both '-' from lower(regexp_replace(coalesce(p_product->>'name', 'produk'), '[^a-z0-9]+', '-', 'gi')));
  if v_base_slug = '' then
    v_base_slug := 'produk';
  end if;
  v_slug := v_base_slug;

  while exists (select 1 from products where slug = v_slug) loop
    v_counter := v_counter + 1;
    v_slug := v_base_slug || '-' || v_counter::text;
  end loop;

  insert into products (
    name, slug, category_id, description, material,
    price, compare_price, weight_gram, is_active, is_new, is_best_seller
  ) values (
    p_product->>'name', v_slug, (p_product->>'categoryId')::int, p_product->>'description', p_product->>'material',
    (p_product->>'price')::int, (p_product->>'comparePrice')::int, coalesce((p_product->>'weightGram')::int, 250),
    v_is_active, coalesce((p_product->>'isNew')::boolean, false), coalesce((p_product->>'isBestSeller')::boolean, false)
  ) returning id into v_product_id;

  if p_product->'variants' is not null and jsonb_array_length(p_product->'variants') > 0 then
    for v_variant in select * from jsonb_array_elements(p_product->'variants') loop
      insert into product_variants (product_id, size, color, stock, sku)
      values (
        v_product_id, v_variant->>'size', coalesce(nullif(v_variant->>'color', ''), 'Default'),
        greatest(0, coalesce((v_variant->>'stock')::int, 0)), nullif(v_variant->>'sku', '')
      );
    end loop;
  else
    insert into product_variants (product_id, size, color, stock)
    values (v_product_id, 'All Size', 'Default', 0);
  end if;

  if p_product->'images' is not null and jsonb_array_length(p_product->'images') > 0 then
    for v_image in select * from jsonb_array_elements(p_product->'images') loop
      insert into product_images (product_id, url, sort_order)
      values (v_product_id, coalesce(v_image->>'url', v_image #>> '{}'), coalesce((v_image->>'sortOrder')::int, 0));
    end loop;
  end if;

  return v_product_id;
end;
$$;

-- 6.8 Admin Update Product (100 Active Limit)
create or replace function admin_update_product(p_product jsonb)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_product_id uuid;
  v_current_active boolean;
  v_new_active boolean;
  v_active_count int;
  v_variant jsonb;
  v_image jsonb;
  v_incoming_vid uuid;
begin
  v_product_id := nullif(p_product->>'id', '')::uuid;
  if v_product_id is null then
    raise exception 'Product ID is required for update.' using errcode = 'P0004';
  end if;

  select is_active into v_current_active from products where id = v_product_id;
  if not found then
    raise exception 'Product not found.' using errcode = 'P0003';
  end if;

  v_new_active := coalesce((p_product->>'isActive')::boolean, v_current_active);

  if v_new_active and not v_current_active then
    lock table products in share row exclusive mode;
    select count(*) into v_active_count from products where is_active = true;
    if v_active_count >= 100 then
      raise exception 'Batas maksimum 100 produk aktif telah tercapai.' using errcode = 'P0001';
    end if;
  end if;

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
      else
        insert into product_variants (product_id, size, color, stock, sku)
        values (
          v_product_id, v_variant->>'size', coalesce(nullif(v_variant->>'color', ''), 'Default'),
          greatest(0, coalesce((v_variant->>'stock')::int, 0)), nullif(v_variant->>'sku', '')
        );
      end if;
    end loop;
  end if;

  if p_product ? 'images' and jsonb_array_length(p_product->'images') > 0 then
    delete from product_images where product_id = v_product_id;
    for v_image in select * from jsonb_array_elements(p_product->'images') loop
      insert into product_images (product_id, url, sort_order)
      values (v_product_id, coalesce(v_image->>'url', v_image #>> '{}'), coalesce((v_image->>'sortOrder')::int, 0));
    end loop;
  end if;

  return v_product_id;
end;
$$;

-- 6.9 Admin Delete Product (Soft-archive if ordered)
create or replace function admin_delete_product(p_product_id uuid)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_has_orders boolean;
begin
  select exists (
    select 1
    from order_items oi
    join product_variants pv on pv.id = oi.variant_id
    where pv.product_id = p_product_id
  ) into v_has_orders;

  if v_has_orders then
    update products set is_active = false, updated_at = now() where id = p_product_id;
    return jsonb_build_object('action', 'archived', 'id', p_product_id);
  else
    delete from products where id = p_product_id;
    return jsonb_build_object('action', 'deleted', 'id', p_product_id);
  end if;
end;
$$;

-- 6.10 Admin Update Variant Stock Concurrency
create or replace function admin_update_variant_stock(p_updates jsonb)
returns boolean
language plpgsql security definer set search_path = public as $$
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

-- 6.11 Admin Delete Voucher
create or replace function admin_delete_voucher(p_voucher_id uuid)
returns jsonb
language plpgsql security definer set search_path = public as $$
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
    update vouchers set is_active = false where id = p_voucher_id;
    return jsonb_build_object('action', 'deactivated', 'id', p_voucher_id);
  else
    delete from vouchers where id = p_voucher_id;
    return jsonb_build_object('action', 'deleted', 'id', p_voucher_id);
  end if;
end;
$$;

-- 6.12 Submit Product Review
create or replace function submit_product_review(
  p_product_id uuid,
  p_buyer_name text,
  p_buyer_phone text,
  p_rating int,
  p_title text default null,
  p_comment text default null,
  p_order_id uuid default null
) returns uuid
language plpgsql security definer set search_path = public as $$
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
    id, product_id, order_id, buyer_name, buyer_phone, rating, title, comment, is_verified_purchase, is_approved
  ) values (
    v_review_id, p_product_id, p_order_id, v_clean_name, v_clean_phone, p_rating,
    nullif(trim(p_title), ''), nullif(trim(p_comment), ''), v_is_verified, true
  );

  return v_review_id;
end;
$$;


-- ---------- 7. Function Grants & Revocations ---------------------------
-- Grant table permissions to roles
grant usage on schema public to anon, authenticated, service_role;
grant select on all tables in schema public to anon, authenticated;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant usage on all sequences in schema public to anon, authenticated;

alter default privileges in schema public grant select on tables to anon, authenticated;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant usage on sequences to anon, authenticated;

revoke all on function create_order(jsonb,jsonb,text,jsonb,uuid) from public, anon, authenticated;
grant execute on function create_order(jsonb,jsonb,text,jsonb,uuid) to service_role;

revoke all on function mark_order_paid(uuid,int,uuid) from public, anon, authenticated;
grant execute on function mark_order_paid(uuid,int,uuid) to service_role;

revoke all on function expire_order(uuid,order_status) from public, anon, authenticated;
grant execute on function expire_order(uuid,order_status) to service_role;

revoke all on function expire_stale_orders() from public, anon, authenticated;
grant execute on function expire_stale_orders() to service_role;

revoke all on function admin_transition_order(uuid,order_status,order_status,text) from public, anon, authenticated;
grant execute on function admin_transition_order(uuid,order_status,order_status,text) to service_role;

revoke all on function admin_create_product(jsonb) from public, anon, authenticated;
grant execute on function admin_create_product(jsonb) to service_role;

revoke all on function admin_update_product(jsonb) from public, anon, authenticated;
grant execute on function admin_update_product(jsonb) to service_role;

revoke all on function admin_delete_product(uuid) from public, anon, authenticated;
grant execute on function admin_delete_product(uuid) to service_role;

revoke all on function admin_update_variant_stock(jsonb) from public, anon, authenticated;
grant execute on function admin_update_variant_stock(jsonb) to service_role;

revoke all on function admin_delete_voucher(uuid) from public, anon, authenticated;
grant execute on function admin_delete_voucher(uuid) to service_role;

revoke all on function submit_product_review(uuid,text,text,int,text,text,uuid) from public;
grant execute on function submit_product_review(uuid,text,text,int,text,text,uuid) to service_role, authenticated, anon;


-- ---------- 8. Row Level Security (RLS) --------------------------------
alter table profiles              enable row level security;
alter table categories            enable row level security;
alter table products              enable row level security;
alter table product_images        enable row level security;
alter table product_variants      enable row level security;
alter table vouchers              enable row level security;
alter table orders                enable row level security;
alter table order_items           enable row level security;
alter table order_status_history  enable row level security;
alter table payments              enable row level security;
alter table webhook_events        enable row level security;
alter table audit_logs            enable row level security;
alter table product_reviews       enable row level security;

-- Public read policies
drop policy if exists "public read categories" on categories;
create policy "public read categories" on categories for select using (true);

drop policy if exists "public read active products" on products;
create policy "public read active products" on products for select using (is_active);

drop policy if exists "public read images" on product_images;
create policy "public read images" on product_images for select
  using (exists (select 1 from products p where p.id = product_id and p.is_active));

drop policy if exists "public read variants" on product_variants;
create policy "public read variants" on product_variants for select
  using (exists (select 1 from products p where p.id = product_id and p.is_active));

drop policy if exists "public read approved reviews" on product_reviews;
create policy "public read approved reviews" on product_reviews for select
  using (is_approved = true and exists (select 1 from products p where p.id = product_id and p.is_active));

-- Admin full access policies
drop policy if exists "admin read own profile" on profiles;
create policy "admin read own profile" on profiles for select using (id = auth.uid());

drop policy if exists "admin all categories" on categories;
create policy "admin all categories" on categories for all using (is_admin()) with check (is_admin());

drop policy if exists "admin all products" on products;
create policy "admin all products" on products for all using (is_admin()) with check (is_admin());

drop policy if exists "admin all images" on product_images;
create policy "admin all images" on product_images for all using (is_admin()) with check (is_admin());

drop policy if exists "admin all variants" on product_variants;
create policy "admin all variants" on product_variants for all using (is_admin()) with check (is_admin());

drop policy if exists "admin all vouchers" on vouchers;
create policy "admin all vouchers" on vouchers for all using (is_admin()) with check (is_admin());

drop policy if exists "admin all orders" on orders;
create policy "admin all orders" on orders for all using (is_admin()) with check (is_admin());

drop policy if exists "admin all order_items" on order_items;
create policy "admin all order_items" on order_items for all using (is_admin()) with check (is_admin());

drop policy if exists "admin read history" on order_status_history;
create policy "admin read history" on order_status_history for select using (is_admin());

drop policy if exists "admin read payments" on payments;
create policy "admin read payments" on payments for select using (is_admin());

drop policy if exists "admin read webhooks" on webhook_events;
create policy "admin read webhooks" on webhook_events for select using (is_admin());

drop policy if exists "admin read audit_logs" on audit_logs;
create policy "admin read audit_logs" on audit_logs for select using (is_admin());

drop policy if exists "admin all reviews" on product_reviews;
create policy "admin all reviews" on product_reviews for all using (is_admin()) with check (is_admin());

drop policy if exists "service_role all reviews" on product_reviews;
create policy "service_role all reviews" on product_reviews for all
  using (auth.role() = 'service_role') with check (auth.role() = 'service_role');


-- ---------- 9. Supabase Storage Setup ---------------------------------
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

drop policy if exists "public read product images" on storage.objects;
create policy "public read product images" on storage.objects for select
  using (bucket_id = 'product-images');

drop policy if exists "admin write product images" on storage.objects;
create policy "admin write product images" on storage.objects for insert
  with check (bucket_id = 'product-images' and is_admin());

drop policy if exists "admin update product images" on storage.objects;
create policy "admin update product images" on storage.objects for update
  using (bucket_id = 'product-images' and is_admin());

drop policy if exists "admin delete product images" on storage.objects;
create policy "admin delete product images" on storage.objects for delete
  using (bucket_id = 'product-images' and is_admin());


-- ---------- 10. Seed Data (Idempotent) --------------------------------

-- Categories
insert into categories (id, slug, name, sort_order) values
  (1, 'seragam-anak', 'Seragam Anak', 1),
  (2, 'jersey', 'Jersey', 2),
  (3, 'baju-sepak-bola', 'Baju Sepak Bola', 3),
  (4, 'futsal', 'Futsal', 4)
on conflict (slug) do nothing;

select setval('categories_id_seq', (select max(id) from categories));

-- Products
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

-- Product Images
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

-- Product Variants
insert into product_variants (product_id, sku, size, color, stock) values
  ('00000000-0000-0000-0000-000000000001', 'GARUDA-4-5', '4-5 th', 'Merah', 8),
  ('00000000-0000-0000-0000-000000000001', 'GARUDA-6-7', '6-7 th', 'Merah', 3),
  ('00000000-0000-0000-0000-000000000001', 'GARUDA-8-9', '8-9 th', 'Merah', 0),
  ('00000000-0000-0000-0000-000000000001', 'GARUDA-10-11', '10-11 th', 'Merah', 9),
  ('00000000-0000-0000-0000-000000000001', 'GARUDA-12-13', '12-13 th', 'Merah', 4),

  ('00000000-0000-0000-0000-000000000002', 'PRODRY-4-5', '4-5 th', 'Hijau', 8),
  ('00000000-0000-0000-0000-000000000002', 'PRODRY-6-7', '6-7 th', 'Hijau', 3),
  ('00000000-0000-0000-0000-000000000002', 'PRODRY-8-9', '8-9 th', 'Hijau', 0),
  ('00000000-0000-0000-0000-000000000002', 'PRODRY-10-11', '10-11 th', 'Hijau', 9),
  ('00000000-0000-0000-0000-000000000002', 'PRODRY-12-13', '12-13 th', 'Hijau', 4),

  ('00000000-0000-0000-0000-000000000003', 'MERDEKA-4-5', '4-5 th', 'Putih', 8),
  ('00000000-0000-0000-0000-000000000003', 'MERDEKA-6-7', '6-7 th', 'Putih', 3),
  ('00000000-0000-0000-0000-000000000003', 'MERDEKA-8-9', '8-9 th', 'Putih', 0),
  ('00000000-0000-0000-0000-000000000003', 'MERDEKA-10-11', '10-11 th', 'Putih', 9),
  ('00000000-0000-0000-0000-000000000003', 'MERDEKA-12-13', '12-13 th', 'Putih', 4),

  ('00000000-0000-0000-0000-000000000004', 'LATIHAN-4-5', '4-5 th', 'Hitam', 8),
  ('00000000-0000-0000-0000-000000000004', 'LATIHAN-6-7', '6-7 th', 'Hitam', 3),
  ('00000000-0000-0000-0000-000000000004', 'LATIHAN-8-9', '8-9 th', 'Hitam', 0),
  ('00000000-0000-0000-0000-000000000004', 'LATIHAN-10-11', '10-11 th', 'Hitam', 9),
  ('00000000-0000-0000-0000-000000000004', 'LATIHAN-12-13', '12-13 th', 'Hitam', 4),

  ('00000000-0000-0000-0000-000000000005', 'SENJA-4-5', '4-5 th', 'Oranye', 8),
  ('00000000-0000-0000-0000-000000000005', 'SENJA-6-7', '6-7 th', 'Oranye', 3),
  ('00000000-0000-0000-0000-000000000005', 'SENJA-8-9', '8-9 th', 'Oranye', 0),
  ('00000000-0000-0000-0000-000000000005', 'SENJA-10-11', '10-11 th', 'Oranye', 9),
  ('00000000-0000-0000-0000-000000000005', 'SENJA-12-13', '12-13 th', 'Oranye', 4),

  ('00000000-0000-0000-0000-000000000006', 'TEMBOK-4-5', '4-5 th', 'Hijau neon', 8),
  ('00000000-0000-0000-0000-000000000006', 'TEMBOK-6-7', '6-7 th', 'Hijau neon', 3),
  ('00000000-0000-0000-0000-000000000006', 'TEMBOK-8-9', '8-9 th', 'Hijau neon', 0),
  ('00000000-0000-0000-0000-000000000006', 'TEMBOK-10-11', '10-11 th', 'Hijau neon', 9),
  ('00000000-0000-0000-0000-000000000006', 'TEMBOK-12-13', '12-13 th', 'Hijau neon', 4),

  ('00000000-0000-0000-0000-000000000007', 'KOTA-S', 'S', 'Hijau', 8),
  ('00000000-0000-0000-0000-000000000007', 'KOTA-M', 'M', 'Hijau', 3),
  ('00000000-0000-0000-0000-000000000007', 'KOTA-L', 'L', 'Hijau', 0),
  ('00000000-0000-0000-0000-000000000007', 'KOTA-XL', 'XL', 'Hijau', 9),
  ('00000000-0000-0000-0000-000000000007', 'KOTA-XXL', 'XXL', 'Hijau', 4),

  ('00000000-0000-0000-0000-000000000008', 'TOP-4-5', '4-5 th', 'Krem', 8),
  ('00000000-0000-0000-0000-000000000008', 'TOP-6-7', '6-7 th', 'Krem', 3),
  ('00000000-0000-0000-0000-000000000008', 'TOP-8-9', '8-9 th', 'Krem', 0),
  ('00000000-0000-0000-0000-000000000008', 'TOP-10-11', '10-11 th', 'Krem', 9),
  ('00000000-0000-0000-0000-000000000008', 'TOP-12-13', '12-13 th', 'Krem', 4),

  ('00000000-0000-0000-0000-000000000009', 'RANTAU-S', 'S', 'Merah marun', 8),
  ('00000000-0000-0000-0000-000000000009', 'RANTAU-M', 'M', 'Merah marun', 3),
  ('00000000-0000-0000-0000-000000000009', 'RANTAU-L', 'L', 'Merah marun', 0),
  ('00000000-0000-0000-0000-000000000009', 'RANTAU-XL', 'XL', 'Merah marun', 9),
  ('00000000-0000-0000-0000-000000000009', 'RANTAU-XXL', 'XXL', 'Merah marun', 4),

  ('00000000-0000-0000-0000-000000000010', 'BEBAS-4-5', '4-5 th', 'Hitam', 8),
  ('00000000-0000-0000-0000-000000000010', 'BEBAS-6-7', '6-7 th', 'Hitam', 3),
  ('00000000-0000-0000-0000-000000000010', 'BEBAS-8-9', '8-9 th', 'Hitam', 0),
  ('00000000-0000-0000-0000-000000000010', 'BEBAS-10-11', '10-11 th', 'Hitam', 9),
  ('00000000-0000-0000-0000-000000000010', 'BEBAS-12-13', '12-13 th', 'Hitam', 4),

  ('00000000-0000-0000-0000-000000000011', 'TIMUR-4-5', '4-5 th', 'Kuning', 8),
  ('00000000-0000-0000-0000-000000000011', 'TIMUR-6-7', '6-7 th', 'Kuning', 3),
  ('00000000-0000-0000-0000-000000000011', 'TIMUR-8-9', '8-9 th', 'Kuning', 0),
  ('00000000-0000-0000-0000-000000000011', 'TIMUR-10-11', '10-11 th', 'Kuning', 9),
  ('00000000-0000-0000-0000-000000000011', 'TIMUR-12-13', '12-13 th', 'Kuning', 4),

  ('00000000-0000-0000-0000-000000000012', 'SKUAD-S', 'S', 'Putih', 8),
  ('00000000-0000-0000-0000-000000000012', 'SKUAD-M', 'M', 'Putih', 3),
  ('00000000-0000-0000-0000-000000000012', 'SKUAD-L', 'L', 'Putih', 0),
  ('00000000-0000-0000-0000-000000000012', 'SKUAD-XL', 'XL', 'Putih', 9),
  ('00000000-0000-0000-0000-000000000012', 'SKUAD-XXL', 'XXL', 'Putih', 4)
on conflict (product_id, size, color) do nothing;

-- Vouchers
insert into vouchers (code, type, value, min_purchase, max_discount, quota, used_count, is_active) values
  ('MAINLAGI15', 'percent', 15, 150000, 50000, 100, 0, true),
  ('SKUAD25000', 'fixed', 25000, 250000, null, 50, 0, true),
  ('ANAKBOLA10', 'percent', 10, 99000, 30000, 200, 0, true),
  ('JPSCO10', 'percent', 10, 100000, 40000, 500, 0, true),
  ('HEMAT20K', 'fixed', 20000, 150000, null, 500, 0, true)
on conflict (code) do nothing;

-- Sample Reviews
insert into product_reviews (product_id, buyer_name, rating, title, comment, is_verified_purchase, is_approved, created_at)
values
  ('00000000-0000-0000-0000-000000000001', 'Budi Santoso', 5, 'Kualitas Luar Biasa!', 'Bahan adem banget dan jahitan rapih. Anak saya suka sekali dipakai latihan SSB sore hari.', true, true, now() - interval '3 days'),
  ('00000000-0000-0000-0000-000000000001', 'Rina Wulandari', 5, 'Sangat Nyaman', 'Pas di badan anak usia 7 tahun, warna merahnya tajam dan sablon emblem mantap.', true, true, now() - interval '5 days'),
  ('00000000-0000-0000-0000-000000000001', 'Hendra Wijaya', 4, 'Bagus', 'Pengiriman cepat sampai, bahan dry-fit nyaman, recommended seller!', true, true, now() - interval '8 days'),
  ('00000000-0000-0000-0000-000000000002', 'Dimas Pratama', 5, 'Warna Emerald Mewah', 'Bahan celana dan bajunya tebal tapi gak gerah. Anak saya langsung semangat main futsal.', true, true, now() - interval '2 days'),
  ('00000000-0000-0000-0000-000000000002', 'Siti Nurhaliza', 5, 'Puas Banget', 'Beli ukuran 10-11 th pas banget. Karet celananya elastis dan kuat.', true, true, now() - interval '6 days'),
  ('00000000-0000-0000-0000-000000000003', 'Agus Setiawan', 5, 'Jersey Keren', 'Putih bersih dengan detail yang rapi. Nyerap keringat cepat.', true, true, now() - interval '4 days'),
  ('00000000-0000-0000-0000-000000000003', 'Dewi Lestari', 4, 'Bagus dan Cepat Sampai', 'Paket sampai dalam 2 hari ke Bandung. Anak senang sekali.', true, true, now() - interval '9 days'),
  ('00000000-0000-0000-0000-000000000004', 'Fajar Ramadhan', 5, 'Cocok Buat Harian', 'Bahan ringan, dicuci cepat kering. Cocok buat latihan rutin 3x seminggu.', true, true, now() - interval '1 day'),
  ('00000000-0000-0000-0000-000000000005', 'Reza Kurnia', 5, 'Warna Unik', 'Gradasi warnanya keren di lapangan, beda dari jersey anak pada umumnya.', true, true, now() - interval '7 days'),
  ('00000000-0000-0000-0000-000000000006', 'Irfan Hakim', 5, 'Bantalan Bagus', 'Ada sedikit bantalan empuk di siku, sangat aman buat anak yang suka diving save.', true, true, now() - interval '10 days')
on conflict do nothing;
