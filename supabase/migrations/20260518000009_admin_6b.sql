-- =====================================================================
-- Migration 09: Admin 6b - Audit Logs, Refunds, and Order Transitions
-- =====================================================================

-- ---------- Audit Logs -----------------------------------------------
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

alter table audit_logs enable row level security;
drop policy if exists "admin read audit_logs" on audit_logs;
create policy "admin read audit_logs" on audit_logs for select using (is_admin());

-- ---------- Payments: Manual Refund Tracking -------------------------
alter table payments
  add column if not exists refunded_at timestamptz,
  add column if not exists refund_note text,
  add column if not exists refunded_by uuid references auth.users(id) on delete set null;

create index if not exists idx_payments_refunds
  on payments (needs_manual_refund, refunded_at)
  where needs_manual_refund = true;

-- ---------- Admin Order Status Transition Function -------------------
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
  -- Lock order row for update
  select * into v_order from orders where id = p_order_id for update;
  if not found then
    raise exception 'ORDER_NOT_FOUND';
  end if;

  -- Optimistic concurrency check against race conditions
  if v_order.status <> p_expected_status then
    raise exception 'ORDER_STATUS_CONFLICT: expected %, got %', p_expected_status, v_order.status;
  end if;

  -- Strictly forbid direct cancellation of paid orders (requires manual refund flow)
  if v_order.status = 'paid' and p_new_status = 'cancelled' then
    raise exception 'ORDER_PAID_CANNOT_CANCEL';
  end if;

  -- 1. paid -> processing
  if v_order.status = 'paid' and p_new_status = 'processing' then
    update orders set status = 'processing' where id = p_order_id returning * into v_order;

  -- 2. processing -> shipped (requires tracking number)
  elsif v_order.status = 'processing' and p_new_status = 'shipped' then
    if v_trimmed_tracking is null then
      raise exception 'TRACKING_NUMBER_REQUIRED';
    end if;
    update orders set status = 'shipped', tracking_number = v_trimmed_tracking where id = p_order_id returning * into v_order;

  -- 3. shipped -> completed
  elsif v_order.status = 'shipped' and p_new_status = 'completed' then
    update orders set status = 'completed' where id = p_order_id returning * into v_order;

  -- 4. shipped -> shipped (allowed typo fix for tracking number)
  elsif v_order.status = 'shipped' and p_new_status = 'shipped' then
    if v_trimmed_tracking is null then
      raise exception 'TRACKING_NUMBER_REQUIRED';
    end if;
    update orders set tracking_number = v_trimmed_tracking where id = p_order_id returning * into v_order;

  -- 5. pending_payment -> cancelled (calls expire_order to restore stock & voucher quota)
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

revoke all on function admin_transition_order(uuid, order_status, order_status, text) from public, anon, authenticated;
grant execute on function admin_transition_order(uuid, order_status, order_status, text) to service_role;

-- ---------- Daily Sales View (Net Store Revenue = subtotal - discount) -
create or replace view v_sales_daily with (security_invoker = true) as
select (paid_at at time zone 'Asia/Jakarta')::date as day,
       count(*) as orders,
       sum(subtotal - discount) as revenue
from orders
where status in ('paid','processing','shipped','completed')
group by 1;
