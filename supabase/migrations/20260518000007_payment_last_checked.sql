-- =====================================================================
-- Migration 07: Payment Last Checked Timestamp for DB-backed Throttling
-- =====================================================================

alter table payments
  add column if not exists last_checked_at timestamptz;

-- Index to quickly query pending payments rotating by last_checked_at ascending
create index if not exists idx_payments_status_last_checked
  on payments (status, last_checked_at nulls first);
