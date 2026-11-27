import type { LucideIcon } from 'lucide-react';

export type MealCategory = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';

export interface ScheduledMeal {
  id: string;
  category: MealCategory;
  name: string;
  time: string;
  notes?: string;
  date: string; // YYYY-MM-DD
}

export interface IngredientItem {
  id: string;
  name: string;
  quantity: string;
  category: string;
  addedAt: string;
}

export interface FoodDiaryEntry {
  id: string;
  category: MealCategory;
  item: string;
  portion: string;
  loggedAt: string;
  date: string; // YYYY-MM-DD
}

export interface RecipeSuggestion {
  id: string;
  title: string;
  prepTime: string;
  summary: string;
}

export interface DashboardNavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  end?: boolean;
}
