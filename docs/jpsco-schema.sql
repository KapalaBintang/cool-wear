-- =====================================================================
-- JPSCO store: Supabase / PostgreSQL schema
-- Run in Supabase SQL Editor. Idempotent enough for a fresh project.
-- Amounts are integers in Rupiah (no decimals).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Enums ----------------------------------------------------
create type order_status as enum
  ('pending_payment','paid','processing','shipped','completed','cancelled','expired');
create type payment_status as enum ('pending','paid','failed','expired','canceled');
create type discount_type as enum ('percent','fixed');

-- ---------- Helpers --------------------------------------------------
create or replace function set_updated_at() returns trigger
language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

create sequence if not exists order_seq;

-- ---------- Admin profiles -------------------------------------------
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text not null default 'admin' check (role in ('admin')),
  created_at timestamptz not null default now()
);

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

-- ---------- Catalog --------------------------------------------------
create table categories (
  id serial primary key,
  slug text not null unique,
  name text not null,
  sort_order int not null default 0
);

create table products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category_id int references categories(id),
  description text,
  material text,
  price int not null check (price >= 0),
  compare_price int check (compare_price is null or compare_price >= price),
  weight_gram int not null default 250 check (weight_gram > 0), -- used for shipping cost
  is_active boolean not null default true,
  is_new boolean not null default false,
  is_best_seller boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_products_updated before update on products
  for each row execute function set_updated_at();
create index on products (category_id) where is_active;

create table product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  url text not null,
  sort_order int not null default 0
);
create index on product_images (product_id, sort_order);

create table product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  sku text unique,
  size text not null,          -- e.g. '6-7 th', 'M'
  color text not null default 'Default',
  stock int not null default 0 check (stock >= 0),
  unique (product_id, size, color)
);
create index on product_variants (product_id);

-- ---------- Vouchers -------------------------------------------------
create table vouchers (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = upper(code)),
  type discount_type not null,
  value int not null check (value > 0),
  min_purchase int not null default 0,
  max_discount int,                     -- cap for percent vouchers
  quota int,                            -- null = unlimited
  used_count int not null default 0,
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean not null default true,
  check (type <> 'percent' or value <= 100)
);

-- ---------- Orders ---------------------------------------------------
create table orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique
    default ('JPS' || to_char(now() at time zone 'Asia/Jakarta','YYMMDD')
             || lpad(nextval('order_seq')::text, 4, '0')),
  status order_status not null default 'pending_payment',

  buyer_name text not null,
  buyer_phone text not null,
  buyer_email text,

  -- destination ids come from the RajaOngkir location lookup
  address_line text not null,
  province_name text, city_name text, district_name text, subdistrict_name text,
  destination_id text not null,   -- RajaOngkir domestic-destination id
  destination_label text,         -- full label returned by the search
  postal_code text,
  note text,

  courier text not null,
  courier_service text not null,
  shipping_etd text,
  shipping_cost int not null check (shipping_cost >= 0),
  tracking_number text,

  voucher_id uuid references vouchers(id),
  subtotal int not null default 0,
  discount int not null default 0,
  total int not null default 0,

  expires_at timestamptz not null default (now() + interval '24 hours'),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_orders_updated before update on orders
  for each row execute function set_updated_at();
create index on orders (status, expires_at);
create index on orders (buyer_phone);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  variant_id uuid not null references product_variants(id),
  -- snapshots: order history must survive product edits/deletes
  product_name text not null,
  size text not null,
  color text not null,
  unit_price int not null,
  qty int not null check (qty > 0),
  weight_gram int not null
);
create index on order_items (order_id);

create table order_status_history (
  id bigserial primary key,
  order_id uuid not null references orders(id) on delete cascade,
  status order_status not null,
  created_at timestamptz not null default now()
);

create or replace function log_order_status() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into order_status_history (order_id, status) values (new.id, new.status);
  end if;
  return new;
end $$;
create trigger trg_orders_history after insert or update on orders
  for each row execute function log_order_status();

-- ---------- Payments -------------------------------------------------
create table payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  provider text not null default 'komerce',
  method text not null,                 -- 'va_bca','va_bni','qris',...
  provider_ref text,                    -- payment_id returned by the gateway
  amount int not null,
  status payment_status not null default 'pending',
  va_number text,
  qr_string text,
  payment_url text,                     -- hosted payment page (has the sandbox "Simulate Payment" button)
  expires_at timestamptz,
  paid_at timestamptz,
  needs_manual_refund boolean not null default false, -- paid twice, or paid after the order expired
  raw_response jsonb,
  created_at timestamptz not null default now(),
  unique (provider, provider_ref)
);
create index on payments (order_id);

-- Every webhook delivery is stored once: idempotency + audit trail.
create table webhook_events (
  id bigserial primary key,
  provider text not null,
  event_id text not null,               -- gateway event id, or hash(raw body) if none
  payload jsonb not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  error text,
  unique (provider, event_id)
);

-- =====================================================================
-- Business functions (server only: called with service_role)
-- =====================================================================

-- Creates an order and RESERVES stock atomically.
-- Prices are read from the DB, never from the client.
-- p_buyer    {name, phone, email, address_line, province_name, city_name,
--             district_name, destination_id, postal_code, note}
-- p_items    [{variant_id, qty}]
-- p_shipping {courier, service, cost, etd}  (cost verified by the server)
create or replace function create_order(
  p_buyer jsonb, p_items jsonb, p_voucher_code text, p_shipping jsonb
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_order_id uuid := gen_random_uuid();
  v_item jsonb;
  v_var product_variants%rowtype;
  v_prod products%rowtype;
  v_voucher vouchers%rowtype;
  v_qty int;
  v_subtotal int := 0;
  v_discount int := 0;
  v_shipping int := (p_shipping->>'cost')::int;
begin
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'EMPTY_CART';
  end if;

  insert into orders (
    id, buyer_name, buyer_phone, buyer_email, address_line, province_name,
    city_name, district_name, subdistrict_name, destination_id, destination_label,
    postal_code, note,
    courier, courier_service, shipping_etd, shipping_cost
  ) values (
    v_order_id, p_buyer->>'name', p_buyer->>'phone', p_buyer->>'email',
    p_buyer->>'address_line', p_buyer->>'province_name', p_buyer->>'city_name',
    p_buyer->>'district_name', p_buyer->>'subdistrict_name', p_buyer->>'destination_id',
    p_buyer->>'destination_label', p_buyer->>'postal_code',
    p_buyer->>'note', p_shipping->>'courier', p_shipping->>'service',
    p_shipping->>'etd', v_shipping
  );

  -- Lock variants in a stable order to avoid deadlocks between checkouts.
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
    select * into v_voucher from vouchers
      where code = upper(trim(p_voucher_code)) and is_active
        and (starts_at is null or starts_at <= now())
        and (ends_at   is null or ends_at   >= now())
        and (quota is null or used_count < quota)
      for update;
    if not found then raise exception 'VOUCHER_INVALID'; end if;
    if v_subtotal < v_voucher.min_purchase then raise exception 'VOUCHER_MIN_PURCHASE'; end if;

    if v_voucher.type = 'percent' then
      v_discount := floor(v_subtotal * v_voucher.value / 100.0)::int;
      if v_voucher.max_discount is not null then
        v_discount := least(v_discount, v_voucher.max_discount);
      end if;
    else
      v_discount := least(v_voucher.value, v_subtotal);
    end if;

    update vouchers set used_count = used_count + 1 where id = v_voucher.id;
    update orders set voucher_id = v_voucher.id where id = v_order_id;
  end if;

  update orders
     set subtotal = v_subtotal,
         discount = v_discount,
         total    = v_subtotal - v_discount + v_shipping
   where id = v_order_id;

  return v_order_id;
end $$;

-- Idempotent. Returns true if the order is (now or already) paid.
-- Returns false if it can no longer be paid (expired/cancelled): the caller
-- must flag it for manual refund.
create or replace function mark_order_paid(p_order_id uuid, p_amount int, p_payment_id uuid default null)
returns boolean
language plpgsql security definer set search_path = public as $$
declare v_order orders%rowtype;
begin
  select * into v_order from orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;

  if v_order.status in ('paid','processing','shipped','completed') then
    return true;                                   -- duplicate webhook
  end if;
  if v_order.status <> 'pending_payment' then
    return false;                                  -- expired/cancelled
  end if;
  if p_amount <> v_order.total then
    raise exception 'AMOUNT_MISMATCH: expected %, got %', v_order.total, p_amount;
  end if;

  update orders set status = 'paid', paid_at = now() where id = p_order_id;
  update payments set status = 'paid', paid_at = now()
   where id = p_payment_id and status = 'pending';
  return true;
end $$;

-- Cancels an unpaid order and gives stock + voucher quota back.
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

-- Run by pg_cron every few minutes.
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

-- Only the server (service_role) may run these.
revoke all on function create_order(jsonb,jsonb,text,jsonb) from public, anon, authenticated;
revoke all on function mark_order_paid(uuid,int,uuid)       from public, anon, authenticated;
revoke all on function expire_order(uuid,order_status)      from public, anon, authenticated;
revoke all on function expire_stale_orders()                from public, anon, authenticated;
grant execute on function create_order(jsonb,jsonb,text,jsonb) to service_role;
grant execute on function mark_order_paid(uuid,int,uuid)       to service_role;
grant execute on function expire_order(uuid,order_status)      to service_role;
grant execute on function expire_stale_orders()                to service_role;

-- =====================================================================
-- Row Level Security
-- Rule: the browser may only READ the public catalog.
-- Orders/payments/customers are touched only by server (service_role
-- bypasses RLS) or by an authenticated admin.
-- =====================================================================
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

-- Public catalog (read)
create policy "public read categories" on categories for select using (true);
create policy "public read active products" on products for select using (is_active);
create policy "public read images" on product_images for select
  using (exists (select 1 from products p where p.id = product_id and p.is_active));
create policy "public read variants" on product_variants for select
  using (exists (select 1 from products p where p.id = product_id and p.is_active));

-- Admin: full access
create policy "admin all categories" on categories for all using (is_admin()) with check (is_admin());
create policy "admin all products" on products for all using (is_admin()) with check (is_admin());
create policy "admin all images" on product_images for all using (is_admin()) with check (is_admin());
create policy "admin all variants" on product_variants for all using (is_admin()) with check (is_admin());
create policy "admin all vouchers" on vouchers for all using (is_admin()) with check (is_admin());
create policy "admin all orders" on orders for all using (is_admin()) with check (is_admin());
create policy "admin all order_items" on order_items for all using (is_admin()) with check (is_admin());
create policy "admin read history" on order_status_history for select using (is_admin());
create policy "admin read payments" on payments for select using (is_admin());
create policy "admin read webhooks" on webhook_events for select using (is_admin());
create policy "admin read own profile" on profiles for select using (id = auth.uid());
-- No anon policies on vouchers/orders/payments/webhook_events:
-- voucher validation and order lookup go through server API routes.

-- ---------- Admin sales view (RLS applies via security_invoker) ------
create view v_sales_daily with (security_invoker = true) as
select (paid_at at time zone 'Asia/Jakarta')::date as day,
       count(*)      as orders,
       sum(total)    as revenue
from orders
where status in ('paid','processing','shipped','completed')
group by 1;

-- ---------- Storage: product photos ----------------------------------
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

create policy "public read product images" on storage.objects for select
  using (bucket_id = 'product-images');
create policy "admin write product images" on storage.objects for insert
  with check (bucket_id = 'product-images' and is_admin());
create policy "admin update product images" on storage.objects for update
  using (bucket_id = 'product-images' and is_admin());
create policy "admin delete product images" on storage.objects for delete
  using (bucket_id = 'product-images' and is_admin());

-- ---------- Seed -----------------------------------------------------
insert into categories (slug, name, sort_order) values
  ('seragam-anak','Seragam Anak',1),
  ('jersey','Jersey',2),
  ('baju-sepak-bola','Baju Sepak Bola',3),
  ('futsal','Futsal',4)
on conflict (slug) do nothing;

-- Optional: expire unpaid orders every 5 minutes (enable pg_cron first)
-- select cron.schedule('expire-stale-orders','*/5 * * * *','select expire_stale_orders()');

-- After creating your admin user in Supabase Auth, promote it:
-- insert into profiles (id, full_name) values ('<auth-user-uuid>', 'Admin JPSCO');
