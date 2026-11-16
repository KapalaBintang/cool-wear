-- =====================================================================
-- Migration 02: Tables & Triggers
-- =====================================================================

-- ---------- Helper function for updated_at ---------------------------
create or replace function set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------- Admin profiles -------------------------------------------
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text not null default 'admin' check (role in ('admin')),
  created_at timestamptz not null default now()
);

-- ---------- Catalog --------------------------------------------------
create table if not exists categories (
  id serial primary key,
  slug text not null unique,
  name text not null,
  sort_order int not null default 0
);

create table if not exists products (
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

drop trigger if exists trg_products_updated on products;
create trigger trg_products_updated before update on products
  for each row execute function set_updated_at();

create index if not exists idx_products_category_active on products (category_id) where is_active;

create table if not exists product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  url text not null,
  sort_order int not null default 0
);
create index if not exists idx_product_images_product_sort on product_images (product_id, sort_order);

create table if not exists product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  sku text unique,
  size text not null,          -- e.g. '6-7 th', 'M'
  color text not null default 'Default',
  stock int not null default 0 check (stock >= 0),
  unique (product_id, size, color)
);
create index if not exists idx_product_variants_product on product_variants (product_id);

-- ---------- Vouchers -------------------------------------------------
create table if not exists vouchers (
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
create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique
    default ('JPS' || to_char(now() at time zone 'Asia/Jakarta','YYMMDD')
             || lpad(nextval('order_seq')::text, 4, '0')),
  status order_status not null default 'pending_payment',

  buyer_name text not null,
  buyer_phone text not null,
  buyer_email text,

  -- destination ids come from RajaOngkir domestic-destination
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

  voucher_id uuid references vouchers(id),
  subtotal int not null default 0,
  discount int not null default 0,
  total int not null default 0,

  expires_at timestamptz not null default (now() + interval '24 hours'),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_orders_updated on orders;
create trigger trg_orders_updated before update on orders
  for each row execute function set_updated_at();

create index if not exists idx_orders_status_expires on orders (status, expires_at);
create index if not exists idx_orders_buyer_phone on orders (buyer_phone);

create table if not exists order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  variant_id uuid not null references product_variants(id),
  -- snapshots: order history survives product edits/deletes
  product_name text not null,
  size text not null,
  color text not null,
  unit_price int not null,
  qty int not null check (qty > 0),
  weight_gram int not null
);
create index if not exists idx_order_items_order on order_items (order_id);

create table if not exists order_status_history (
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

drop trigger if exists trg_orders_history on orders;
create trigger trg_orders_history after insert or update on orders
  for each row execute function log_order_status();

-- ---------- Payments -------------------------------------------------
create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  provider text not null default 'komerce',
  method text not null,                 -- 'va_bca','va_bni','qris',...
  provider_ref text,                    -- payment_id returned by gateway
  amount int not null,
  status payment_status not null default 'pending',
  va_number text,
  qr_string text,
  payment_url text,                     -- hosted payment page
  expires_at timestamptz,
  paid_at timestamptz,
  needs_manual_refund boolean not null default false, -- paid twice or after order expired
  raw_response jsonb,
  created_at timestamptz not null default now(),
  unique (provider, provider_ref)
);
create index if not exists idx_payments_order on payments (order_id);

-- Every webhook delivery is stored once: idempotency + audit trail.
create table if not exists webhook_events (
  id bigserial primary key,
  provider text not null,
  event_id text not null,               -- gateway event id, or hash(raw body)
  payload jsonb not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  error text,
  unique (provider, event_id)
);
