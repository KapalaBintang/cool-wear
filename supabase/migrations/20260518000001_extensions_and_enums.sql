-- =====================================================================
-- Migration 01: Extensions, Enums & Sequences
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Enums ----------------------------------------------------
create type order_status as enum
  ('pending_payment','paid','processing','shipped','completed','cancelled','expired');

create type payment_status as enum
  ('pending','paid','failed','expired','canceled');

create type discount_type as enum
  ('percent','fixed');

-- ---------- Sequence for Order Numbers --------------------------------
create sequence if not exists order_seq;
