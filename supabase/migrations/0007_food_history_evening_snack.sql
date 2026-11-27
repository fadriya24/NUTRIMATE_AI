-- Phase 9: Support 'Evening Snack' slot in food_history while retaining 'Snack' compatibility.

alter table public.food_history
  drop constraint if exists food_history_meal_type_check;

alter table public.food_history
  add constraint food_history_meal_type_check
  check (meal_type in ('Breakfast', 'Lunch', 'Evening Snack', 'Dinner', 'Snack'));
