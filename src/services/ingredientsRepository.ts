import type { IngredientRecord } from '../types/database';
import { formatIngredientQuantity } from '../utils/ingredientsManager.ts';

export interface IngredientCreateInput {
  name: string;
  quantity_value: number;
  unit: string;
  category: string;
  expiry_date?: string | null;
  photo_path?: string | null;
}

export interface IngredientUpdateInput {
  name?: string;
  quantity_value?: number;
  unit?: string;
  category?: string;
  expiry_date?: string | null;
  photo_path?: string | null;
}

export interface IngredientsDbClient {
  from: (table: 'ingredients') => {
    select: (columns: string) => {
      eq: (col: string, val: string) => {
        order: (
          col: string,
          opts: { ascending: boolean }
        ) => Promise<{ data: IngredientRecord[] | null; error: { message: string } | null }>;
      };
    };
    insert: (payload: Record<string, unknown>) => {
      select: (columns: string) => {
        single: () => Promise<{
          data: IngredientRecord | null;
          error: { message: string } | null;
        }>;
      };
    };
    update: (payload: Record<string, unknown>) => {
      eq: (col: string, val: string) => {
        eq: (col2: string, val2: string) => {
          select: (columns: string) => {
            single: () => Promise<{
              data: IngredientRecord | null;
              error: { message: string } | null;
            }>;
          };
        };
      };
    };
    delete: () => {
      eq: (col: string, val: string) => {
        eq: (
          col2: string,
          val2: string
        ) => Promise<{ error: { message: string } | null }>;
      };
    };
  };
  storage?: {
    from: (bucket: string) => {
      remove: (
        paths: string[]
      ) => Promise<{ error: { message: string } | null }>;
    };
  };
}

export const INGREDIENT_PHOTOS_BUCKET = 'ingredient-photos';

export async function fetchUserIngredients(
  client: IngredientsDbClient,
  userId: string
): Promise<{ data: IngredientRecord[]; error: string | null }> {
  const { data, error } = await client
    .from('ingredients')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    return { data: [], error: error.message };
  }
  return { data: data ?? [], error: null };
}

export async function createUserIngredient(
  client: IngredientsDbClient,
  userId: string,
  input: IngredientCreateInput
): Promise<{ data: IngredientRecord | null; error: string | null }> {
  const payload = {
    user_id: userId,
    name: input.name.trim(),
    quantity_value: input.quantity_value,
    unit: input.unit.trim() || 'unit',
    quantity: formatIngredientQuantity(input.quantity_value, input.unit),
    category: input.category,
    expiry_date: input.expiry_date || null,
    photo_path: input.photo_path || null,
  };

  const { data, error } = await client
    .from('ingredients')
    .insert(payload)
    .select('*')
    .single();

  if (error) {
    return { data: null, error: error.message };
  }
  return { data, error: null };
}

export async function updateUserIngredient(
  client: IngredientsDbClient,
  userId: string,
  ingredientId: string,
  updates: IngredientUpdateInput
): Promise<{ data: IngredientRecord | null; error: string | null }> {
  const payload: Record<string, unknown> = {};

  if (updates.name !== undefined) payload.name = updates.name.trim();
  if (updates.category !== undefined) payload.category = updates.category;
  if (updates.expiry_date !== undefined) {
    payload.expiry_date = updates.expiry_date || null;
  }
  if (updates.photo_path !== undefined) {
    payload.photo_path = updates.photo_path || null;
  }
  if (updates.quantity_value !== undefined && updates.unit !== undefined) {
    payload.quantity_value = updates.quantity_value;
    payload.unit = updates.unit.trim() || 'unit';
    payload.quantity = formatIngredientQuantity(
      updates.quantity_value,
      updates.unit
    );
  }

  const { data, error } = await client
    .from('ingredients')
    .update(payload)
    .eq('id', ingredientId)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error) {
    return { data: null, error: error.message };
  }
  return { data, error: null };
}

export async function deleteUserIngredient(
  client: IngredientsDbClient,
  userId: string,
  ingredientId: string,
  photoPath?: string | null
): Promise<{ error: string | null }> {
  const { error } = await client
    .from('ingredients')
    .delete()
    .eq('id', ingredientId)
    .eq('user_id', userId);

  if (error) {
    return { error: error.message };
  }

  if (photoPath && client.storage) {
    await client.storage.from(INGREDIENT_PHOTOS_BUCKET).remove([photoPath]);
  }

  return { error: null };
}
