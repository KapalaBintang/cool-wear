-- =====================================================================
-- Migration 03: Business Functions & Stored Procedures
-- =====================================================================

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

-- Creates an order and RESERVES stock atomically.
-- Prices are read from the DB, never from the client.
-- p_buyer    {name, phone, email, address_line, province_name, city_name,
--             district_name, destination_id, destination_label, postal_code, note}
-- p_items    [{variant_id, qty}]
-- p_shipping {courier, service, cost, etd}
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

  -- Lock variants in a stable order to avoid deadlocks between concurrent checkouts.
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

-- Idempotent. Returns true if order is (now or already) paid.
-- Returns false if order can no longer be paid (expired/cancelled).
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

-- Cancels an unpaid order and returns stock + voucher quota.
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

-- Expires stale pending orders whose 24-hour window has lapsed.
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

-- Only the server (service_role) may run these business-critical functions.
revoke all on function create_order(jsonb,jsonb,text,jsonb) from public, anon, authenticated;
revoke all on function mark_order_paid(uuid,int,uuid)       from public, anon, authenticated;
revoke all on function expire_order(uuid,order_status)      from public, anon, authenticated;
revoke all on function expire_stale_orders()                from public, anon, authenticated;

grant execute on function create_order(jsonb,jsonb,text,jsonb) to service_role;
grant execute on function mark_order_paid(uuid,int,uuid)       to service_role;
grant execute on function expire_order(uuid,order_status)      to service_role;
grant execute on function expire_stale_orders()                to service_role;
