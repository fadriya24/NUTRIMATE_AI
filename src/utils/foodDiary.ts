import type { FoodHistoryRecord, MealCategory } from '../types/database';

export type DiaryMealSlot = 'Breakfast' | 'Lunch' | 'Evening Snack' | 'Dinner';

export const DIARY_SLOTS: DiaryMealSlot[] = [
  'Breakfast',
  'Lunch',
  'Evening Snack',
  'Dinner',
];

export function normalizeDiarySlot(mealType: MealCategory): DiaryMealSlot {
  if (mealType === 'Snack') return 'Evening Snack';
  if (
    mealType === 'Breakfast' ||
    mealType === 'Lunch' ||
    mealType === 'Evening Snack' ||
    mealType === 'Dinner'
  ) {
    return mealType;
  }
  return 'Breakfast';
}

export interface FoodDiaryFormValues {
  foodName: string;
  portion: string;
  loggedDate: string;
  calories: string;
  carbsG: string;
  proteinG: string;
  fatG: string;
  fiberG: string;
}

export interface FoodDiaryValidationResult {
  valid: boolean;
  errors: {
    foodName?: string;
    portion?: string;
    loggedDate?: string;
    calories?: string;
    carbsG?: string;
    proteinG?: string;
    fatG?: string;
    fiberG?: string;
  };
  parsedValues?: {
    calories: number | null;
    carbs_g: number | null;
    protein_g: number | null;
    fat_g: number | null;
    fiber_g: number | null;
  };
}

function isValidDateString(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function parseOptionalNutrient(
  raw: string,
  label: string,
  decimals: number
): { value: number | null; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { value: null };
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return { value: null, error: `${label} must be 0 or greater.` };
  }
  if (parsed > 50000) {
    return { value: null, error: `${label} is unrealistically high.` };
  }
  const factor = Math.pow(10, decimals);
  return { value: Math.round(parsed * factor) / factor };
}

export function validateFoodDiaryInput(
  values: FoodDiaryFormValues
): FoodDiaryValidationResult {
  const errors: FoodDiaryValidationResult['errors'] = {};

  const trimmedName = values.foodName.trim();
  if (!trimmedName) {
    errors.foodName = 'Food name is required.';
  } else if (trimmedName.length < 2) {
    errors.foodName = 'Enter at least 2 characters for the food name.';
  } else if (trimmedName.length > 140) {
    errors.foodName = 'Food name must be 140 characters or fewer.';
  }

  const trimmedPortion = values.portion.trim();
  if (!trimmedPortion) {
    errors.portion = 'Serving quantity is required (e.g., 1 bowl, 150 g).';
  } else if (trimmedPortion.length > 100) {
    errors.portion = 'Serving quantity must be 100 characters or fewer.';
  }

  if (!isValidDateString(values.loggedDate.trim())) {
    errors.loggedDate = 'Please select a valid date (YYYY-MM-DD).';
  }

  const cal = parseOptionalNutrient(values.calories, 'Calories', 0);
  if (cal.error) errors.calories = cal.error;

  const carbs = parseOptionalNutrient(values.carbsG, 'Carbohydrates', 1);
  if (carbs.error) errors.carbsG = carbs.error;

  const protein = parseOptionalNutrient(values.proteinG, 'Protein', 1);
  if (protein.error) errors.proteinG = protein.error;

  const fat = parseOptionalNutrient(values.fatG, 'Fat', 1);
  if (fat.error) errors.fatG = fat.error;

  const fiber = parseOptionalNutrient(values.fiberG, 'Fiber', 1);
  if (fiber.error) errors.fiberG = fiber.error;

  const valid = Object.keys(errors).length === 0;
  return {
    valid,
    errors,
    parsedValues: valid
      ? {
          calories: cal.value,
          carbs_g: carbs.value,
          protein_g: protein.value,
          fat_g: fat.value,
          fiber_g: fiber.value,
        }
      : undefined,
  };
}

export function filterFoodHistoryByDate(
  entries: FoodHistoryRecord[],
  dateFilter: string | 'all'
): FoodHistoryRecord[] {
  if (dateFilter === 'all') return entries;
  return entries.filter((entry) => entry.logged_date === dateFilter);
}

export interface RecordedNutritionSummary {
  entryCount: number;
  caloriesTotal: number | null;
  carbsTotal: number | null;
  proteinTotal: number | null;
  fatTotal: number | null;
  fiberTotal: number | null;
}

function sumAvailable(values: Array<number | null>): number | null {
  let sum = 0;
  let hasAny = false;
  for (const val of values) {
    if (typeof val === 'number' && Number.isFinite(val)) {
      sum += val;
      hasAny = true;
    }
  }
  return hasAny ? Math.round(sum * 10) / 10 : null;
}

export function summarizeRecordedNutrition(
  entries: FoodHistoryRecord[]
): RecordedNutritionSummary {
  const caloriesSum = sumAvailable(entries.map((e) => e.calories));
  return {
    entryCount: entries.length,
    caloriesTotal: caloriesSum !== null ? Math.round(caloriesSum) : null,
    carbsTotal: sumAvailable(entries.map((e) => e.carbs_g)),
    proteinTotal: sumAvailable(entries.map((e) => e.protein_g)),
    fatTotal: sumAvailable(entries.map((e) => e.fat_g)),
    fiberTotal: sumAvailable(entries.map((e) => e.fiber_g)),
  };
}
