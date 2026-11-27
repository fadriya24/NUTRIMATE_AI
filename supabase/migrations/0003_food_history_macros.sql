-- Add macro and data source columns to food_history for Nutrition Calculator entries

alter table public.food_history
  add column if not exists carbs_g numeric(6, 1) check (carbs_g is null or carbs_g >= 0),
  add column if not exists protein_g numeric(6, 1) check (protein_g is null or protein_g >= 0),
  add column if not exists fat_g numeric(6, 1) check (fat_g is null or fat_g >= 0),
  add column if not exists fiber_g numeric(6, 1) check (fiber_g is null or fiber_g >= 0),
  add column if not exists data_source text;
