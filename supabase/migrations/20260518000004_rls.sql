-- =====================================================================
-- Migration 04: Row Level Security (RLS) & Sales Daily View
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

-- Public catalog (read only active items)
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

-- Admin: full access (checked via is_admin())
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

drop policy if exists "admin read own profile" on profiles;
create policy "admin read own profile" on profiles for select using (id = auth.uid());

-- ---------- Admin sales view (RLS applies via security_invoker) ------
create or replace view v_sales_daily with (security_invoker = true) as
select (paid_at at time zone 'Asia/Jakarta')::date as day,
       count(*)      as orders,
       sum(total)    as revenue
from orders
where status in ('paid','processing','shipped','completed')
group by 1;
