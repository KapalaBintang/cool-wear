-- =====================================================================
-- Migration: Update Product Images with Custom Sportswear Artwork
-- Executed on: 2026-11-24T07:07:17.405Z
-- =====================================================================

-- 1. Clear existing placeholder images for seeded products
DELETE FROM product_images WHERE product_id IN (
  '00000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000002',
  '00000000-0000-0000-0000-000000000003',
  '00000000-0000-0000-0000-000000000004',
  '00000000-0000-0000-0000-000000000005',
  '00000000-0000-0000-0000-000000000006',
  '00000000-0000-0000-0000-000000000007',
  '00000000-0000-0000-0000-000000000008',
  '00000000-0000-0000-0000-000000000009',
  '00000000-0000-0000-0000-000000000010',
  '00000000-0000-0000-0000-000000000011',
  '00000000-0000-0000-0000-000000000012'
);

-- 2. Insert new Supabase Storage image URLs
INSERT INTO product_images (product_id, url, sort_order) VALUES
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
  ('00000000-0000-0000-0000-000000000012', 'https://zilmjwuuoabdmesatzks.supabase.co/storage/v1/object/public/product-images/jersey-latihan-skuad-12.svg', 0);
