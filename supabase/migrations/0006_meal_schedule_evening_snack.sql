-- Phase 8: Support 'Evening Snack' slot in meal_schedules and meals while retaining 'Snack' compatibility.

alter table public.meal_schedules
  drop constraint if exists meal_schedules_meal_type_check;

alter table public.meal_schedules
  add constraint meal_schedules_meal_type_check
  check (meal_type in ('Breakfast', 'Lunch', 'Evening Snack', 'Dinner', 'Snack'));

alter table public.meals
  drop constraint if exists meals_meal_type_check;

alter table public.meals
  add constraint meals_meal_type_check
  check (meal_type in ('Breakfast', 'Lunch', 'Evening Snack', 'Dinner', 'Snack'));
