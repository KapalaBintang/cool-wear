-- =====================================================================
-- Migration 08: Shared Voucher Discount Calculation Function
-- =====================================================================

-- 1. Create calculate_voucher_discount as single source of truth for discount rules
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

-- 2. Update create_order to delegate voucher discount computation to calculate_voucher_discount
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
  -- If idempotency key is provided and already exists, return the existing order
  if p_idempotency_key is not null then
    select id into v_existing_id from orders where idempotency_key = p_idempotency_key;
    if v_existing_id is not null then
      return v_existing_id;
    end if;
  end if;

  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'EMPTY_CART';
  end if;

  -- Insert order row. Catch concurrent insert on unique_violation of idempotency_key.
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

  -- Apply voucher using single source of truth function
  if p_voucher_code is not null and length(trim(p_voucher_code)) > 0 then
    select c.voucher_id, c.discount into v_voucher_id, v_discount
      from calculate_voucher_discount(p_voucher_code, v_subtotal, true) as c;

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

-- 3. Re-apply permissions: only service_role may execute create_order & calculate_voucher_discount
revoke all on function create_order(jsonb, jsonb, text, jsonb, uuid) from public, anon, authenticated;
grant execute on function create_order(jsonb, jsonb, text, jsonb, uuid) to service_role;

revoke all on function calculate_voucher_discount(text, int, boolean) from public, anon, authenticated;
grant execute on function calculate_voucher_discount(text, int, boolean) to service_role;
