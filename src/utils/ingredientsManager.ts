export const INGREDIENT_CATEGORIES = [
  'Produce',
  'Proteins',
  'Grains & Legumes',
  'Dairy & Alternatives',
  'Pantry & Spices',
] as const;

export const INGREDIENT_UNITS = [
  'unit',
  'piece',
  'g',
  'kg',
  'oz',
  'lb',
  'ml',
  'l',
  'cup',
  'tbsp',
  'tsp',
  'pack',
  'bunch',
] as const;

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const MAX_INGREDIENT_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export interface IngredientFormValues {
  name: string;
  quantityValue: string;
  unit: string;
  category: string;
  expiryDate: string;
}

export interface IngredientValidationResult {
  valid: boolean;
  errors: {
    name?: string;
    quantityValue?: string;
    unit?: string;
    expiryDate?: string;
  };
  parsedQuantityValue?: number;
}

export interface ImageValidationResult {
  valid: boolean;
  error?: string;
}

export interface AiIngredientSuggestion {
  id: string;
  name: string;
  suggestedQuantity: number;
  suggestedUnit: string;
  suggestedCategory: string;
  note: string | null;
}

export type ExpiryStatus = 'none' | 'expired' | 'expiring-soon' | 'fresh';

export function validateIngredientInput(
  values: IngredientFormValues
): IngredientValidationResult {
  const errors: IngredientValidationResult['errors'] = {};

  const trimmedName = values.name.trim();
  if (!trimmedName) {
    errors.name = 'Ingredient name is required.';
  } else if (trimmedName.length < 2) {
    errors.name = 'Enter at least 2 characters for the ingredient name.';
  } else if (trimmedName.length > 100) {
    errors.name = 'Ingredient name must be 100 characters or fewer.';
  }

  const parsedQty = Number(values.quantityValue);
  if (!values.quantityValue.trim()) {
    errors.quantityValue = 'Quantity is required.';
  } else if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
    errors.quantityValue = 'Quantity must be greater than 0.';
  } else if (parsedQty > 100000) {
    errors.quantityValue = 'Quantity must be 100,000 or less.';
  }

  const trimmedUnit = values.unit.trim();
  if (!trimmedUnit) {
    errors.unit = 'Please select a measurement unit.';
  }

  const trimmedDate = values.expiryDate.trim();
  if (trimmedDate) {
    const match = /^\d{4}-\d{2}-\d{2}$/.test(trimmedDate);
    if (!match || Number.isNaN(Date.parse(`${trimmedDate}T00:00:00Z`))) {
      errors.expiryDate = 'Expiry date must be a valid YYYY-MM-DD date.';
    }
  }

  const valid = Object.keys(errors).length === 0;
  return {
    valid,
    errors,
    parsedQuantityValue: valid ? Math.round(parsedQty * 100) / 100 : undefined,
  };
}

export function validateIngredientImage(file: {
  type: string;
  size: number;
  name?: string;
}): ImageValidationResult {
  const normalizedType = file.type.trim().toLowerCase();
  if (
    !ALLOWED_IMAGE_MIME_TYPES.includes(
      normalizedType as (typeof ALLOWED_IMAGE_MIME_TYPES)[number]
    )
  ) {
    return {
      valid: false,
      error:
        'Unsupported image type. Please upload a JPEG, PNG, or WebP photo.',
    };
  }

  if (!Number.isFinite(file.size) || file.size <= 0) {
    return {
      valid: false,
      error: 'The selected image file is empty.',
    };
  }

  if (file.size > MAX_INGREDIENT_IMAGE_BYTES) {
    return {
      valid: false,
      error: 'Image file is too large. Maximum allowed size is 5 MB.',
    };
  }

  return { valid: true };
}

export function getExpiryStatus(
  expiryDate: string | null,
  todayDateString: string
): ExpiryStatus {
  if (!expiryDate) return 'none';
  const expMs = Date.parse(`${expiryDate}T00:00:00Z`);
  const todayMs = Date.parse(`${todayDateString}T00:00:00Z`);
  if (Number.isNaN(expMs) || Number.isNaN(todayMs)) return 'none';

  const diffDays = Math.floor((expMs - todayMs) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return 'expired';
  if (diffDays <= 3) return 'expiring-soon';
  return 'fresh';
}

export function formatIngredientQuantity(
  quantityValue: number,
  unit: string
): string {
  return `${quantityValue} ${unit}`.trim();
}

function normalizeUnit(rawUnit: unknown): string {
  if (typeof rawUnit !== 'string') return 'unit';
  const cleaned = rawUnit.trim().toLowerCase();
  if (
    INGREDIENT_UNITS.includes(cleaned as (typeof INGREDIENT_UNITS)[number])
  ) {
    return cleaned;
  }
  return 'unit';
}

function normalizeCategory(rawCategory: unknown): string {
  if (typeof rawCategory !== 'string') return 'Produce';
  const cleaned = rawCategory.trim();
  const matched = INGREDIENT_CATEGORIES.find(
    (c) => c.toLowerCase() === cleaned.toLowerCase()
  );
  return matched ?? 'Produce';
}

export function parseGeminiIngredientSuggestions(
  rawText: string
): AiIngredientSuggestion[] {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  if (!cleaned) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return [];
  }

  const items = Array.isArray(parsed)
    ? parsed
    : typeof parsed === 'object' &&
        parsed !== null &&
        Array.isArray((parsed as { ingredients?: unknown }).ingredients)
      ? (parsed as { ingredients: unknown[] }).ingredients
      : [];

  const suggestions: AiIngredientSuggestion[] = [];

  items.forEach((entry, index) => {
    if (typeof entry !== 'object' || entry === null) return;
    const obj = entry as Record<string, unknown>;
    const rawName = typeof obj.name === 'string' ? obj.name.trim() : '';
    if (rawName.length < 2) return;

    const rawQty = Number(obj.quantity ?? obj.suggestedQuantity);
    const suggestedQuantity =
      Number.isFinite(rawQty) && rawQty > 0 ? Math.round(rawQty * 100) / 100 : 1;

    suggestions.push({
      id: `ai-suggestion-${index}-${rawName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      name: rawName.slice(0, 100),
      suggestedQuantity,
      suggestedUnit: normalizeUnit(obj.unit ?? obj.suggestedUnit),
      suggestedCategory: normalizeCategory(obj.category ?? obj.suggestedCategory),
      note: typeof obj.note === 'string' && obj.note.trim() ? obj.note.trim() : null,
    });
  });

  return suggestions.slice(0, 15);
}
