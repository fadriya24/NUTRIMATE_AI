-- NutriMate AI Initial PostgreSQL Schema
-- Tables: profiles, ingredients, meals, meal_schedules, food_history, saved_recipes

create extension if not exists pgcrypto;

-- Automatically keep updated_at current on row updates
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 1. User profiles (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  dietary_preference text,
  daily_calorie_goal integer check (daily_calorie_goal is null or daily_calorie_goal > 0),
  allergies text[] not null default '{}',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger on_profiles_updated
  before update on public.profiles
  for each row
  execute function public.handle_updated_at();

-- Automatically create a profile row when a new user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- 2. Ingredients
create table if not exists public.ingredients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null,
  quantity text not null default '1 unit',
  category text not null default 'Produce',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_ingredients_user_created
  on public.ingredients (user_id, created_at desc);

create trigger on_ingredients_updated
  before update on public.ingredients
  for each row
  execute function public.handle_updated_at();

-- 3. Meals (reusable user meal definitions)
create table if not exists public.meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null,
  meal_type text not null check (meal_type in ('Breakfast', 'Lunch', 'Dinner', 'Snack')),
  description text,
  calories integer check (calories is null or calories >= 0),
  protein_g numeric(6, 1) check (protein_g is null or protein_g >= 0),
  carbs_g numeric(6, 1) check (carbs_g is null or carbs_g >= 0),
  fat_g numeric(6, 1) check (fat_g is null or fat_g >= 0),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_meals_user_created
  on public.meals (user_id, created_at desc);

create trigger on_meals_updated
  before update on public.meals
  for each row
  execute function public.handle_updated_at();

-- 4. Meal Schedules (daily scheduled slots)
create table if not exists public.meal_schedules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  meal_id uuid references public.meals(id) on delete set null,
  meal_name text not null,
  meal_type text not null check (meal_type in ('Breakfast', 'Lunch', 'Dinner', 'Snack')),
  scheduled_date date not null default current_date,
  scheduled_time text,
  notes text,
  is_completed boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_meal_schedules_user_date
  on public.meal_schedules (user_id, scheduled_date);

create trigger on_meal_schedules_updated
  before update on public.meal_schedules
  for each row
  execute function public.handle_updated_at();

-- 5. Food History (food diary entries)
create table if not exists public.food_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  meal_type text not null check (meal_type in ('Breakfast', 'Lunch', 'Dinner', 'Snack')),
  food_name text not null,
  portion text not null default '1 serving',
  calories integer check (calories is null or calories >= 0),
  notes text,
  logged_date date not null default current_date,
  logged_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_food_history_user_date
  on public.food_history (user_id, logged_date desc, logged_at desc);

-- 6. Saved Recipes
create table if not exists public.saved_recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  title text not null,
  summary text,
  prep_time text,
  ingredients_list jsonb not null default '[]'::jsonb,
  instructions text[] not null default '{}',
  source text not null default 'manual',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_saved_recipes_user_created
  on public.saved_recipes (user_id, created_at desc);

create trigger on_saved_recipes_updated
  before update on public.saved_recipes
  for each row
  execute function public.handle_updated_at();
