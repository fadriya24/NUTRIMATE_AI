import type {
  IngredientSubstitution,
  RecipeNutritionEstimate,
} from '../utils/recipeSchema';

export type MealCategory =
  | 'Breakfast'
  | 'Lunch'
  | 'Evening Snack'
  | 'Dinner'
  | 'Snack';

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  dietary_preference: string | null;
  daily_calorie_goal: number | null;
  allergies: string[];
  created_at: string;
  updated_at: string;
}

export interface IngredientRecord {
  id: string;
  user_id: string;
  name: string;
  quantity: string;
  quantity_value: number;
  unit: string;
  category: string;
  expiry_date: string | null;
  photo_path: string | null;
  created_at: string;
  updated_at: string;
}

export interface MealRecord {
  id: string;
  user_id: string;
  name: string;
  meal_type: MealCategory;
  description: string | null;
  calories: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  created_at: string;
  updated_at: string;
}

export interface MealScheduleRecord {
  id: string;
  user_id: string;
  meal_id: string | null;
  meal_name: string;
  meal_type: MealCategory;
  scheduled_date: string;
  scheduled_time: string | null;
  notes: string | null;
  is_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface FoodHistoryRecord {
  id: string;
  user_id: string;
  meal_type: MealCategory;
  food_name: string;
  portion: string;
  calories: number | null;
  carbs_g: number | null;
  protein_g: number | null;
  fat_g: number | null;
  fiber_g: number | null;
  data_source: string | null;
  notes: string | null;
  logged_date: string;
  logged_at: string;
  created_at: string;
}

export interface SavedRecipeRecord {
  id: string;
  user_id: string;
  title: string;
  cuisine: string | null;
  summary: string | null;
  prep_time: string | null;
  ingredients_list: string[];
  instructions: string[];
  nutrition_estimate: RecipeNutritionEstimate | null;
  substitutions: IngredientSubstitution[];
  source: string;
  created_at: string;
  updated_at: string;
}
