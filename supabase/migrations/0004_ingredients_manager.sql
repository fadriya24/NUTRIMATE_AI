-- Phase 6: Home Ingredients Manager schema & private photo storage RLS

-- 1. Extend public.ingredients with structured quantity_value, unit, expiry_date, and photo_path
alter table public.ingredients
  add column if not exists quantity_value numeric(10, 2) not null default 1 check (quantity_value > 0),
  add column if not exists unit text not null default 'unit',
  add column if not exists expiry_date date,
  add column if not exists photo_path text;

create index if not exists idx_ingredients_user_expiry
  on public.ingredients (user_id, expiry_date);

-- 2. Private Storage bucket for ingredient photos (5 MB max, JPEG/PNG/WebP only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ingredient-photos',
  'ingredient-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

-- 3. Storage RLS policies: users may only access files under <auth.uid()>/...
create policy "Users can view their own ingredient photos"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'ingredient-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can upload their own ingredient photos"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'ingredient-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can update their own ingredient photos"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'ingredient-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'ingredient-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can delete their own ingredient photos"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'ingredient-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
