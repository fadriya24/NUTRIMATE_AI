import type { FoodHistoryRecord, MealCategory } from '../types/database';
import { getTodayDateString } from '../utils/date.ts';

export interface FoodHistoryCreateInput {
  meal_type: MealCategory;
  food_name: string;
  portion: string;
  calories?: number | null;
  carbs_g?: number | null;
  protein_g?: number | null;
  fat_g?: number | null;
  fiber_g?: number | null;
  data_source?: string | null;
  notes?: string | null;
  logged_date?: string;
}

export interface FoodHistoryUpdateInput {
  meal_type: MealCategory;
  food_name: string;
  portion: string;
  calories?: number | null;
  carbs_g?: number | null;
  protein_g?: number | null;
  fat_g?: number | null;
  fiber_g?: number | null;
  notes?: string | null;
  logged_date: string;
}

export interface FoodHistoryDbClient {
  from: (table: 'food_history') => {
    select: (columns: string) => {
      eq: (col: string, val: string) => {
        order: (
          col1: string,
          opts1: { ascending: boolean }
        ) => {
          order: (
            col2: string,
            opts2: { ascending: boolean }
          ) => Promise<{
            data: FoodHistoryRecord[] | null;
            error: { message: string } | null;
          }>;
        };
      };
    };
    insert: (payload: Record<string, unknown>) => {
      select: (columns: string) => {
        single: () => Promise<{
          data: FoodHistoryRecord | null;
          error: { message: string } | null;
        }>;
      };
    };
    update: (payload: Record<string, unknown>) => {
      eq: (col1: string, val1: string) => {
        eq: (col2: string, val2: string) => {
          select: (columns: string) => {
            single: () => Promise<{
              data: FoodHistoryRecord | null;
              error: { message: string } | null;
            }>;
          };
        };
      };
    };
    delete: () => {
      eq: (col1: string, val1: string) => {
        eq: (
          col2: string,
          val2: string
        ) => Promise<{ error: { message: string } | null }>;
      };
    };
  };
}

export async function fetchUserFoodHistory(
  client: FoodHistoryDbClient,
  userId: string
): Promise<{ data: FoodHistoryRecord[]; error: string | null }> {
  const { data, error } = await client
    .from('food_history')
    .select('*')
    .eq('user_id', userId)
    .order('logged_date', { ascending: false })
    .order('logged_at', { ascending: false });

  if (error) {
    return { data: [], error: error.message };
  }
  return { data: data ?? [], error: null };
}

export async function createUserFoodHistory(
  client: FoodHistoryDbClient,
  userId: string,
  input: FoodHistoryCreateInput
): Promise<{ data: FoodHistoryRecord | null; error: string | null }> {
  const payload = {
    user_id: userId,
    meal_type: input.meal_type,
    food_name: input.food_name.trim(),
    portion: input.portion.trim() || '1 serving',
    calories: input.calories ?? null,
    carbs_g: input.carbs_g ?? null,
    protein_g: input.protein_g ?? null,
    fat_g: input.fat_g ?? null,
    fiber_g: input.fiber_g ?? null,
    data_source: input.data_source ?? null,
    notes: input.notes?.trim() || null,
    logged_date: input.logged_date ?? getTodayDateString(),
  };

  const { data, error } = await client
    .from('food_history')
    .insert(payload)
    .select('*')
    .single();

  if (error) {
    return { data: null, error: error.message };
  }
  return { data, error: null };
}

export async function updateUserFoodHistory(
  client: FoodHistoryDbClient,
  userId: string,
  entryId: string,
  updates: FoodHistoryUpdateInput
): Promise<{ data: FoodHistoryRecord | null; error: string | null }> {
  const payload = {
    meal_type: updates.meal_type,
    food_name: updates.food_name.trim(),
    portion: updates.portion.trim() || '1 serving',
    calories: updates.calories ?? null,
    carbs_g: updates.carbs_g ?? null,
    protein_g: updates.protein_g ?? null,
    fat_g: updates.fat_g ?? null,
    fiber_g: updates.fiber_g ?? null,
    notes: updates.notes?.trim() || null,
    logged_date: updates.logged_date,
  };

  const { data, error } = await client
    .from('food_history')
    .update(payload)
    .eq('id', entryId)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error) {
    return { data: null, error: error.message };
  }
  return { data, error: null };
}

export async function deleteUserFoodHistory(
  client: FoodHistoryDbClient,
  userId: string,
  entryId: string
): Promise<{ error: string | null }> {
  const { error } = await client
    .from('food_history')
    .delete()
    .eq('id', entryId)
    .eq('user_id', userId);

  if (error) {
    return { error: error.message };
  }
  return { error: null };
}
