-- NutriMate AI Row Level Security (RLS) Policies
-- Ensures every personal record belongs strictly to the authenticated user.

-- Enable RLS on all required tables
alter table public.profiles enable row level security;
alter table public.ingredients enable row level security;
alter table public.meals enable row level security;
alter table public.meal_schedules enable row level security;
alter table public.food_history enable row level security;
alter table public.saved_recipes enable row level security;

-- 1. profiles (user owns row where id = auth.uid())
create policy "Users can view their own profile"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

create policy "Users can insert their own profile"
  on public.profiles
  for insert
  to authenticated
  with check (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Users can delete their own profile"
  on public.profiles
  for delete
  to authenticated
  using (auth.uid() = id);

-- 2. ingredients
create policy "Users can view their own ingredients"
  on public.ingredients
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users can insert their own ingredients"
  on public.ingredients
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can update their own ingredients"
  on public.ingredients
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own ingredients"
  on public.ingredients
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- 3. meals
create policy "Users can view their own meals"
  on public.meals
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users can insert their own meals"
  on public.meals
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can update their own meals"
  on public.meals
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own meals"
  on public.meals
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- 4. meal_schedules (also guarantees linked meal_id belongs to the same user)
create policy "Users can view their own meal schedules"
  on public.meal_schedules
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users can insert their own meal schedules"
  on public.meal_schedules
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and (
      meal_id is null
      or exists (
        select 1
        from public.meals m
        where m.id = meal_id
          and m.user_id = auth.uid()
      )
    )
  );

create policy "Users can update their own meal schedules"
  on public.meal_schedules
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and (
      meal_id is null
      or exists (
        select 1
        from public.meals m
        where m.id = meal_id
          and m.user_id = auth.uid()
      )
    )
  );

create policy "Users can delete their own meal schedules"
  on public.meal_schedules
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- 5. food_history
create policy "Users can view their own food history"
  on public.food_history
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users can insert their own food history"
  on public.food_history
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can update their own food history"
  on public.food_history
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own food history"
  on public.food_history
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- 6. saved_recipes
create policy "Users can view their own saved recipes"
  on public.saved_recipes
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users can insert their own saved recipes"
  on public.saved_recipes
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can update their own saved recipes"
  on public.saved_recipes
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own saved recipes"
  on public.saved_recipes
  for delete
  to authenticated
  using (auth.uid() = user_id);
