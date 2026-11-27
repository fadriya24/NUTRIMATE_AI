export type MeasurementUnit =
  | 'g'
  | 'oz'
  | 'kg'
  | 'lb'
  | 'serving'
  | 'cup'
  | 'tbsp'
  | 'tsp'
  | 'ml';

export interface NutrientProfile {
  calories: number | null;
  carbs_g: number | null;
  protein_g: number | null;
  fat_g: number | null;
  fiber_g: number | null;
}

export interface NutritionFoodMatch {
  id: string;
  name: string;
  brand: string | null;
  source: string;
  servingSizeLabel: string | null;
  servingWeightGrams: number | null;
  per100g: NutrientProfile;
}

export interface UnitOption {
  value: MeasurementUnit;
  label: string;
  kind: 'weight' | 'serving' | 'volume';
}

export const MEASUREMENT_UNITS: UnitOption[] = [
  { value: 'g', label: 'Grams (g)', kind: 'weight' },
  { value: 'oz', label: 'Ounces (oz)', kind: 'weight' },
  { value: 'kg', label: 'Kilograms (kg)', kind: 'weight' },
  { value: 'lb', label: 'Pounds (lb)', kind: 'weight' },
  { value: 'serving', label: 'Serving', kind: 'serving' },
  { value: 'cup', label: 'Cup (approx. 240 ml)', kind: 'volume' },
  { value: 'tbsp', label: 'Tablespoon (approx. 15 ml)', kind: 'volume' },
  { value: 'tsp', label: 'Teaspoon (approx. 5 ml)', kind: 'volume' },
  { value: 'ml', label: 'Milliliters (approx. g)', kind: 'volume' },
];

export interface ValidationResult {
  valid: boolean;
  foodNameError?: string;
  quantityError?: string;
  parsedQuantity?: number;
}

export interface GramConversionResult {
  grams: number | null;
  isApproximate: boolean;
  basisLabel: string;
  unavailableReason?: string;
}

const WEIGHT_TO_GRAMS: Record<'g' | 'kg' | 'oz' | 'lb', number> = {
  g: 1,
  kg: 1000,
  oz: 28.3495,
  lb: 453.592,
};

const VOLUME_APPROX_GRAMS: Record<'cup' | 'tbsp' | 'tsp' | 'ml', number> = {
  cup: 240,
  tbsp: 15,
  tsp: 5,
  ml: 1,
};

export function validateCalculatorInput(
  foodName: string,
  quantityInput: string
): ValidationResult {
  const trimmedName = foodName.trim();
  const parsedQuantity = Number(quantityInput);

  let foodNameError: string | undefined;
  let quantityError: string | undefined;

  if (!trimmedName) {
    foodNameError = 'Please enter a food name to search.';
  } else if (trimmedName.length < 2) {
    foodNameError = 'Enter at least 2 characters for the food name.';
  }

  if (!quantityInput.trim()) {
    quantityError = 'Please enter a serving quantity.';
  } else if (!Number.isFinite(parsedQuantity) || parsedQuantity <= 0) {
    quantityError = 'Quantity must be a positive number greater than 0.';
  } else if (parsedQuantity > 10000) {
    quantityError = 'Quantity must be 10,000 or less.';
  }

  return {
    valid: !foodNameError && !quantityError,
    foodNameError,
    quantityError,
    parsedQuantity: !quantityError ? parsedQuantity : undefined,
  };
}

export function convertToGrams(
  quantity: number,
  unit: MeasurementUnit,
  servingWeightGrams: number | null
): GramConversionResult {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    return {
      grams: null,
      isApproximate: false,
      basisLabel: 'Invalid quantity',
      unavailableReason: 'Quantity must be greater than 0.',
    };
  }

  if (unit === 'g' || unit === 'kg' || unit === 'oz' || unit === 'lb') {
    const grams = Math.round(quantity * WEIGHT_TO_GRAMS[unit] * 100) / 100;
    return {
      grams,
      isApproximate: false,
      basisLabel: `${quantity} ${unit} (${grams} g)`,
    };
  }

  if (unit === 'serving') {
    if (servingWeightGrams && servingWeightGrams > 0) {
      const grams = Math.round(quantity * servingWeightGrams * 100) / 100;
      return {
        grams,
        isApproximate: true,
        basisLabel: `${quantity} serving${quantity === 1 ? '' : 's'} (~${grams} g from source serving size)`,
      };
    }

    return {
      grams: null,
      isApproximate: true,
      basisLabel: `${quantity} serving${quantity === 1 ? '' : 's'}`,
      unavailableReason:
        'This food entry does not specify a gram weight per serving. Select grams (g) or ounces (oz) for an estimate.',
    };
  }

  const approxGrams =
    Math.round(quantity * VOLUME_APPROX_GRAMS[unit] * 100) / 100;
  return {
    grams: approxGrams,
    isApproximate: true,
    basisLabel: `${quantity} ${unit} (~${approxGrams} g water-equivalent volume estimate)`,
  };
}

function scaleNutrient(
  valuePer100g: number | null,
  grams: number | null,
  decimals: number
): number | null {
  if (valuePer100g === null || !Number.isFinite(valuePer100g)) {
    return null;
  }
  if (grams === null || !Number.isFinite(grams) || grams <= 0) {
    return null;
  }
  const factor = Math.pow(10, decimals);
  return Math.round(((valuePer100g * grams) / 100) * factor) / factor;
}

export function calculateScaledNutrients(
  per100g: NutrientProfile,
  grams: number | null
): NutrientProfile {
  return {
    calories: scaleNutrient(per100g.calories, grams, 0),
    carbs_g: scaleNutrient(per100g.carbs_g, grams, 1),
    protein_g: scaleNutrient(per100g.protein_g, grams, 1),
    fat_g: scaleNutrient(per100g.fat_g, grams, 1),
    fiber_g: scaleNutrient(per100g.fiber_g, grams, 1),
  };
}

function toNullableNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
    return value;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return parsed;
    }
  }
  return null;
}

export interface RawOpenFoodFactsProduct {
  code?: string;
  product_name?: string;
  brands?: string;
  serving_size?: string;
  serving_quantity?: number | string;
  nutriments?: Record<string, unknown>;
}

export function normalizeOpenFoodFactsProducts(
  products: RawOpenFoodFactsProduct[]
): NutritionFoodMatch[] {
  const results: NutritionFoodMatch[] = [];

  for (const product of products) {
    const name = product.product_name?.trim();
    if (!name) continue;

    const nutriments = product.nutriments ?? {};
    const per100g: NutrientProfile = {
      calories: toNullableNumber(nutriments['energy-kcal_100g']),
      carbs_g: toNullableNumber(nutriments['carbohydrates_100g']),
      protein_g: toNullableNumber(nutriments['proteins_100g']),
      fat_g: toNullableNumber(nutriments['fat_100g']),
      fiber_g: toNullableNumber(nutriments['fiber_100g']),
    };

    const hasAnyNutrient = Object.values(per100g).some((val) => val !== null);
    if (!hasAnyNutrient) continue;

    const servingQty = toNullableNumber(product.serving_quantity);

    results.push({
      id: product.code || name,
      name,
      brand: product.brands?.trim() || null,
      source: 'Open Food Facts',
      servingSizeLabel: product.serving_size?.trim() || null,
      servingWeightGrams: servingQty && servingQty > 0 ? servingQty : null,
      per100g,
    });
  }

  return results;
}
