import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import {
  createUserFoodHistory,
  deleteUserFoodHistory,
  fetchUserFoodHistory,
  updateUserFoodHistory,
  type FoodHistoryCreateInput,
  type FoodHistoryDbClient,
  type FoodHistoryUpdateInput,
} from '../services/foodHistoryRepository';
import {
  createUserIngredient,
  deleteUserIngredient,
  fetchUserIngredients,
  INGREDIENT_PHOTOS_BUCKET,
  updateUserIngredient,
  type IngredientCreateInput,
  type IngredientsDbClient,
  type IngredientUpdateInput,
} from '../services/ingredientsRepository';
import type {
  FoodHistoryRecord,
  IngredientRecord,
  MealCategory,
  MealRecord,
  MealScheduleRecord,
  SavedRecipeRecord,
} from '../types/database';
import { getTodayDateString } from '../utils/date';
import { validateIngredientImage } from '../utils/ingredientsManager';
import type {
  IngredientSubstitution,
  RecipeNutritionEstimate,
} from '../utils/recipeSchema';
import { useAuth } from './AuthContext';

interface NutritionDataContextValue {
  meals: MealRecord[];
  mealSchedules: MealScheduleRecord[];
  ingredients: IngredientRecord[];
  ingredientPhotoUrls: Record<string, string>;
  foodHistory: FoodHistoryRecord[];
  savedRecipes: SavedRecipeRecord[];
  loading: boolean;
  error: string | null;
  refreshAll: () => Promise<void>;
  addMealSchedule: (input: {
    meal_type: MealCategory;
    meal_name: string;
    scheduled_time?: string;
    notes?: string;
    scheduled_date?: string;
    meal_id?: string | null;
  }) => Promise<{ error: string | null }>;
  addMealSchedulesBatch: (
    items: Array<{
      meal_type: MealCategory;
      meal_name: string;
      scheduled_time?: string;
      notes?: string;
      scheduled_date: string;
    }>
  ) => Promise<{ error: string | null }>;
  updateMealSchedule: (
    id: string,
    updates: {
      meal_type: MealCategory;
      meal_name: string;
      scheduled_date: string;
      scheduled_time?: string | null;
      notes?: string | null;
    }
  ) => Promise<{ error: string | null }>;
  toggleMealScheduleCompleted: (
    id: string,
    isCompleted: boolean
  ) => Promise<{ error: string | null }>;
  removeMealSchedule: (id: string) => Promise<{ error: string | null }>;
  addMeal: (input: {
    name: string;
    meal_type: MealCategory;
    description?: string;
  }) => Promise<{ error: string | null }>;
  removeMeal: (id: string) => Promise<{ error: string | null }>;
  addIngredient: (input: IngredientCreateInput) => Promise<{ error: string | null }>;
  updateIngredient: (
    id: string,
    updates: IngredientUpdateInput
  ) => Promise<{ error: string | null }>;
  removeIngredient: (id: string) => Promise<{ error: string | null }>;
  uploadIngredientPhoto: (file: File) => Promise<{
    photoPath: string | null;
    error: string | null;
  }>;
  removeIngredientPhoto: (photoPath: string) => Promise<{ error: string | null }>;
  addFoodHistory: (input: FoodHistoryCreateInput) => Promise<{ error: string | null }>;
  updateFoodHistory: (
    id: string,
    updates: FoodHistoryUpdateInput
  ) => Promise<{ error: string | null }>;
  removeFoodHistory: (id: string) => Promise<{ error: string | null }>;
  addSavedRecipe: (input: {
    title: string;
    cuisine?: string | null;
    summary?: string;
    prep_time?: string;
    ingredients_list?: string[];
    instructions?: string[];
    nutrition_estimate?: RecipeNutritionEstimate | null;
    substitutions?: IngredientSubstitution[];
    source?: string;
  }) => Promise<{ error: string | null }>;
  removeSavedRecipe: (id: string) => Promise<{ error: string | null }>;
}

const NutritionDataContext = createContext<NutritionDataContextValue | null>(
  null
);

function getFileExtension(file: File): string {
  if (file.type === 'image/png') return 'png';
  if (file.type === 'image/webp') return 'webp';
  return 'jpg';
}

export const NutritionDataProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { user } = useAuth();
  const [meals, setMeals] = useState<MealRecord[]>([]);
  const [mealSchedules, setMealSchedules] = useState<MealScheduleRecord[]>([]);
  const [ingredients, setIngredients] = useState<IngredientRecord[]>([]);
  const [ingredientPhotoUrls, setIngredientPhotoUrls] = useState<
    Record<string, string>
  >({});
  const [foodHistory, setFoodHistory] = useState<FoodHistoryRecord[]>([]);
  const [savedRecipes, setSavedRecipes] = useState<SavedRecipeRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearState = () => {
    setMeals([]);
    setMealSchedules([]);
    setIngredients([]);
    setIngredientPhotoUrls({});
    setFoodHistory([]);
    setSavedRecipes([]);
    setError(null);
  };

  const resolveSignedPhotoUrls = useCallback(
    async (items: IngredientRecord[]) => {
      if (!supabase) return;
      const paths = items
        .map((item) => item.photo_path)
        .filter((path): path is string => Boolean(path));

      if (paths.length === 0) {
        setIngredientPhotoUrls({});
        return;
      }

      const { data } = await supabase.storage
        .from(INGREDIENT_PHOTOS_BUCKET)
        .createSignedUrls(paths, 3600);

      if (!data) return;

      const urlMap: Record<string, string> = {};
      for (const entry of data) {
        if (entry.path && entry.signedUrl) {
          urlMap[entry.path] = entry.signedUrl;
        }
      }
      setIngredientPhotoUrls(urlMap);
    },
    []
  );

  const refreshAll = useCallback(async () => {
    if (!supabase || !user) {
      clearState();
      return;
    }

    setLoading(true);
    setError(null);

    const dbClient = supabase as unknown as IngredientsDbClient;
    const foodDbClient = supabase as unknown as FoodHistoryDbClient;
    const [mealsRes, schedulesRes, ingredientsRes, historyRes, recipesRes] =
      await Promise.all([
        supabase
          .from('meals')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('meal_schedules')
          .select('*')
          .eq('user_id', user.id)
          .order('scheduled_date', { ascending: true })
          .order('created_at', { ascending: true }),
        fetchUserIngredients(dbClient, user.id),
        fetchUserFoodHistory(foodDbClient, user.id),
        supabase
          .from('saved_recipes')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false }),
      ]);

    const firstError =
      mealsRes.error?.message ??
      schedulesRes.error?.message ??
      ingredientsRes.error ??
      historyRes.error ??
      recipesRes.error?.message ??
      null;

    if (firstError) {
      setError(firstError);
    }

    if (mealsRes.data) setMeals(mealsRes.data as MealRecord[]);
    if (schedulesRes.data) {
      setMealSchedules(schedulesRes.data as MealScheduleRecord[]);
    }
    setIngredients(ingredientsRes.data);
    void resolveSignedPhotoUrls(ingredientsRes.data);

    setFoodHistory(historyRes.data);
    if (recipesRes.data) {
      setSavedRecipes(recipesRes.data as SavedRecipeRecord[]);
    }

    setLoading(false);
  }, [resolveSignedPhotoUrls, user]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const addMealSchedule = async (input: {
    meal_type: MealCategory;
    meal_name: string;
    scheduled_time?: string;
    notes?: string;
    scheduled_date?: string;
    meal_id?: string | null;
  }) => {
    if (!supabase || !user) {
      return { error: 'You must be signed in to schedule meals.' };
    }

    const { data, error: insertError } = await supabase
      .from('meal_schedules')
      .insert({
        user_id: user.id,
        meal_id: input.meal_id ?? null,
        meal_name: input.meal_name.trim(),
        meal_type: input.meal_type,
        scheduled_date: input.scheduled_date ?? getTodayDateString(),
        scheduled_time: input.scheduled_time?.trim() || null,
        notes: input.notes?.trim() || null,
      })
      .select('*')
      .single();

    if (insertError) return { error: insertError.message };
    setMealSchedules((prev) => [...prev, data as MealScheduleRecord]);
    return { error: null };
  };

  const addMealSchedulesBatch = async (
    items: Array<{
      meal_type: MealCategory;
      meal_name: string;
      scheduled_time?: string;
      notes?: string;
      scheduled_date: string;
    }>
  ) => {
    if (!supabase || !user) {
      return { error: 'You must be signed in to schedule meals.' };
    }
    if (items.length === 0) return { error: null };

    const rows = items.map((item) => ({
      user_id: user.id,
      meal_id: null,
      meal_name: item.meal_name.trim(),
      meal_type: item.meal_type,
      scheduled_date: item.scheduled_date,
      scheduled_time: item.scheduled_time?.trim() || null,
      notes: item.notes?.trim() || null,
    }));

    const { data, error: insertError } = await supabase
      .from('meal_schedules')
      .insert(rows)
      .select('*');

    if (insertError) return { error: insertError.message };
    if (data) {
      setMealSchedules((prev) => [...prev, ...(data as MealScheduleRecord[])]);
    }
    return { error: null };
  };

  const updateMealSchedule = async (
    id: string,
    updates: {
      meal_type: MealCategory;
      meal_name: string;
      scheduled_date: string;
      scheduled_time?: string | null;
      notes?: string | null;
    }
  ) => {
    if (!supabase || !user) {
      return { error: 'You must be signed in to update scheduled meals.' };
    }

    const { data, error: updateError } = await supabase
      .from('meal_schedules')
      .update({
        meal_type: updates.meal_type,
        meal_name: updates.meal_name.trim(),
        scheduled_date: updates.scheduled_date,
        scheduled_time: updates.scheduled_time?.trim() || null,
        notes: updates.notes?.trim() || null,
      })
      .eq('id', id)
      .eq('user_id', user.id)
      .select('*')
      .single();

    if (updateError) return { error: updateError.message };
    setMealSchedules((prev) =>
      prev.map((item) => (item.id === id ? (data as MealScheduleRecord) : item))
    );
    return { error: null };
  };

  const toggleMealScheduleCompleted = async (
    id: string,
    isCompleted: boolean
  ) => {
    if (!supabase || !user) {
      return { error: 'You must be signed in.' };
    }

    const { data, error: updateError } = await supabase
      .from('meal_schedules')
      .update({ is_completed: isCompleted })
      .eq('id', id)
      .eq('user_id', user.id)
      .select('*')
      .single();

    if (updateError) return { error: updateError.message };
    setMealSchedules((prev) =>
      prev.map((item) => (item.id === id ? (data as MealScheduleRecord) : item))
    );
    return { error: null };
  };

  const removeMealSchedule = async (id: string) => {
    if (!supabase || !user) return { error: 'You must be signed in.' };

    const { error: deleteError } = await supabase
      .from('meal_schedules')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id);

    if (deleteError) return { error: deleteError.message };
    setMealSchedules((prev) => prev.filter((item) => item.id !== id));
    return { error: null };
  };

  const addMeal = async (input: {
    name: string;
    meal_type: MealCategory;
    description?: string;
  }) => {
    if (!supabase || !user) return { error: 'You must be signed in.' };

    const { data, error: insertError } = await supabase
      .from('meals')
      .insert({
        user_id: user.id,
        name: input.name.trim(),
        meal_type: input.meal_type,
        description: input.description?.trim() || null,
      })
      .select('*')
      .single();

    if (insertError) return { error: insertError.message };
    setMeals((prev) => [data as MealRecord, ...prev]);
    return { error: null };
  };

  const removeMeal = async (id: string) => {
    if (!supabase || !user) return { error: 'You must be signed in.' };

    const { error: deleteError } = await supabase
      .from('meals')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id);

    if (deleteError) return { error: deleteError.message };
    setMeals((prev) => prev.filter((item) => item.id !== id));
    return { error: null };
  };

  const uploadIngredientPhoto = async (file: File) => {
    if (!supabase || !user) {
      return { photoPath: null, error: 'You must be signed in to upload photos.' };
    }

    const validation = validateIngredientImage(file);
    if (!validation.valid) {
      return {
        photoPath: null,
        error: validation.error ?? 'Invalid image file.',
      };
    }

    const uniqueId =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

    const filePath = `${user.id}/${uniqueId}.${getFileExtension(file)}`;

    const { error: uploadError } = await supabase.storage
      .from(INGREDIENT_PHOTOS_BUCKET)
      .upload(filePath, file, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      return { photoPath: null, error: uploadError.message };
    }

    const { data: signedData } = await supabase.storage
      .from(INGREDIENT_PHOTOS_BUCKET)
      .createSignedUrl(filePath, 3600);

    if (signedData?.signedUrl) {
      setIngredientPhotoUrls((prev) => ({
        ...prev,
        [filePath]: signedData.signedUrl,
      }));
    }

    return { photoPath: filePath, error: null };
  };

  const removeIngredientPhoto = async (photoPath: string) => {
    if (!supabase || !user) return { error: 'You must be signed in.' };
    if (!photoPath.startsWith(`${user.id}/`)) {
      return { error: 'Invalid photo path.' };
    }

    const { error: storageError } = await supabase.storage
      .from(INGREDIENT_PHOTOS_BUCKET)
      .remove([photoPath]);

    if (storageError) return { error: storageError.message };

    setIngredientPhotoUrls((prev) => {
      const next = { ...prev };
      delete next[photoPath];
      return next;
    });

    return { error: null };
  };

  const ensureSignedPhotoUrl = useCallback(async (photoPath: string) => {
    if (!supabase || !photoPath) return;

    const { data: signedData } = await supabase.storage
      .from(INGREDIENT_PHOTOS_BUCKET)
      .createSignedUrl(photoPath, 3600);

    if (signedData?.signedUrl) {
      setIngredientPhotoUrls((prev) => ({
        ...prev,
        [photoPath]: signedData.signedUrl,
      }));
    }
  }, []);

  const addIngredient = async (input: IngredientCreateInput) => {
    if (!supabase || !user) return { error: 'You must be signed in.' };

    const dbClient = supabase as unknown as IngredientsDbClient;
    const { data, error: insertError } = await createUserIngredient(
      dbClient,
      user.id,
      input
    );

    if (insertError || !data) {
      return { error: insertError ?? 'Failed to add ingredient.' };
    }

    setIngredients((prev) => [data, ...prev]);
    if (data.photo_path) {
      void ensureSignedPhotoUrl(data.photo_path);
    }
    return { error: null };
  };

  const updateIngredient = async (
    id: string,
    updates: IngredientUpdateInput
  ) => {
    if (!supabase || !user) return { error: 'You must be signed in.' };

    const dbClient = supabase as unknown as IngredientsDbClient;
    const { data, error: updateError } = await updateUserIngredient(
      dbClient,
      user.id,
      id,
      updates
    );

    if (updateError || !data) {
      return { error: updateError ?? 'Failed to update ingredient.' };
    }

    setIngredients((prev) => prev.map((item) => (item.id === id ? data : item)));
    if (data.photo_path) {
      void ensureSignedPhotoUrl(data.photo_path);
    }
    return { error: null };
  };

  const removeIngredient = async (id: string) => {
    if (!supabase || !user) return { error: 'You must be signed in.' };

    const existing = ingredients.find((item) => item.id === id);
    const dbClient = supabase as unknown as IngredientsDbClient;
    const { error: deleteError } = await deleteUserIngredient(
      dbClient,
      user.id,
      id,
      existing?.photo_path
    );

    if (deleteError) return { error: deleteError };

    setIngredients((prev) => prev.filter((item) => item.id !== id));
    if (existing?.photo_path) {
      const removedPath = existing.photo_path;
      setIngredientPhotoUrls((prev) => {
        const next = { ...prev };
        delete next[removedPath];
        return next;
      });
    }
    return { error: null };
  };

  const addFoodHistory = async (input: FoodHistoryCreateInput) => {
    if (!supabase || !user) return { error: 'You must be signed in.' };

    const foodDbClient = supabase as unknown as FoodHistoryDbClient;
    const { data, error: insertError } = await createUserFoodHistory(
      foodDbClient,
      user.id,
      input
    );

    if (insertError || !data) {
      return { error: insertError ?? 'Failed to save food diary entry.' };
    }
    setFoodHistory((prev) => [data, ...prev]);
    return { error: null };
  };

  const updateFoodHistory = async (
    id: string,
    updates: FoodHistoryUpdateInput
  ) => {
    if (!supabase || !user) return { error: 'You must be signed in.' };

    const foodDbClient = supabase as unknown as FoodHistoryDbClient;
    const { data, error: updateError } = await updateUserFoodHistory(
      foodDbClient,
      user.id,
      id,
      updates
    );

    if (updateError || !data) {
      return { error: updateError ?? 'Failed to update food diary entry.' };
    }
    setFoodHistory((prev) =>
      prev.map((item) => (item.id === id ? data : item))
    );
    return { error: null };
  };

  const removeFoodHistory = async (id: string) => {
    if (!supabase || !user) return { error: 'You must be signed in.' };

    const foodDbClient = supabase as unknown as FoodHistoryDbClient;
    const { error: deleteError } = await deleteUserFoodHistory(
      foodDbClient,
      user.id,
      id
    );

    if (deleteError) return { error: deleteError };
    setFoodHistory((prev) => prev.filter((item) => item.id !== id));
    return { error: null };
  };

  const addSavedRecipe = async (input: {
    title: string;
    cuisine?: string | null;
    summary?: string;
    prep_time?: string;
    ingredients_list?: string[];
    instructions?: string[];
    nutrition_estimate?: RecipeNutritionEstimate | null;
    substitutions?: IngredientSubstitution[];
    source?: string;
  }) => {
    if (!supabase || !user) return { error: 'You must be signed in.' };

    const { data, error: insertError } = await supabase
      .from('saved_recipes')
      .insert({
        user_id: user.id,
        title: input.title.trim(),
        cuisine: input.cuisine?.trim() || null,
        summary: input.summary?.trim() || null,
        prep_time: input.prep_time?.trim() || null,
        ingredients_list: input.ingredients_list ?? [],
        instructions: input.instructions ?? [],
        nutrition_estimate: input.nutrition_estimate ?? null,
        substitutions: input.substitutions ?? [],
        source: input.source ?? 'manual',
      })
      .select('*')
      .single();

    if (insertError) return { error: insertError.message };
    setSavedRecipes((prev) => [data as SavedRecipeRecord, ...prev]);
    return { error: null };
  };

  const removeSavedRecipe = async (id: string) => {
    if (!supabase || !user) return { error: 'You must be signed in.' };

    const { error: deleteError } = await supabase
      .from('saved_recipes')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id);

    if (deleteError) return { error: deleteError.message };
    setSavedRecipes((prev) => prev.filter((item) => item.id !== id));
    return { error: null };
  };

  return (
    <NutritionDataContext.Provider
      value={{
        meals,
        mealSchedules,
        ingredients,
        ingredientPhotoUrls,
        foodHistory,
        savedRecipes,
        loading,
        error,
        refreshAll,
        addMealSchedule,
        addMealSchedulesBatch,
        updateMealSchedule,
        toggleMealScheduleCompleted,
        removeMealSchedule,
        addMeal,
        removeMeal,
        addIngredient,
        updateIngredient,
        removeIngredient,
        uploadIngredientPhoto,
        removeIngredientPhoto,
        addFoodHistory,
        updateFoodHistory,
        removeFoodHistory,
        addSavedRecipe,
        removeSavedRecipe,
      }}
    >
      {children}
    </NutritionDataContext.Provider>
  );
};

export function useNutritionData(): NutritionDataContextValue {
  const ctx = useContext(NutritionDataContext);
  if (!ctx) {
    throw new Error(
      'useNutritionData must be used within a NutritionDataProvider'
    );
  }
  return ctx;
}
