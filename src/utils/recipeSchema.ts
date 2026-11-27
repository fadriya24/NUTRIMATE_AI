import { z } from 'zod';

export const RecipeIngredientSchema = z.object({
  item: z.string().trim().min(1, 'Ingredient item is required'),
  quantity: z.string().trim().min(1, 'Quantity is required'),
});

export const IngredientSubstitutionSchema = z.object({
  original: z.string().trim().min(1),
  substitute: z.string().trim().min(1),
  note: z.string().trim().min(1),
});

export const RecipeNutritionEstimateSchema = z.object({
  calories_kcal: z.number().nonnegative().nullable(),
  carbs_g: z.number().nonnegative().nullable(),
  protein_g: z.number().nonnegative().nullable(),
  fat_g: z.number().nonnegative().nullable(),
  fiber_g: z.number().nonnegative().nullable(),
  basis: z.string().trim().min(1).default('Per serving (approximate AI estimate)'),
});

export const GeneratedRecipeSchema = z.object({
  id: z.string().trim().min(1),
  title: z.string().trim().min(2, 'Recipe title is required'),
  cuisine: z.string().trim().min(2).default('South Indian Home Cooking'),
  cooking_time: z.string().trim().min(1, 'Cooking time is required'),
  summary: z.string().trim().min(1),
  ingredients: z
    .array(RecipeIngredientSchema)
    .min(1, 'At least one ingredient is required'),
  steps: z
    .array(z.string().trim().min(1))
    .min(1, 'At least one preparation step is required'),
  nutrition_estimate: RecipeNutritionEstimateSchema,
  substitutions: z.array(IngredientSubstitutionSchema).default([]),
});

export const GenerateRecipesResponseSchema = z.object({
  recipes: z
    .array(GeneratedRecipeSchema)
    .min(1, 'At least one recipe must be returned'),
  model: z.string().trim().min(1),
  disclaimer: z.string().trim().min(1),
});

export const RecipeRequestSchema = z.object({
  ingredients: z
    .array(z.string().trim().min(1))
    .min(1, 'Select or enter at least one available ingredient.')
    .max(30, 'Maximum 30 ingredients per request.'),
  mealType: z
    .enum(['Any', 'Breakfast', 'Lunch', 'Evening Snack', 'Dinner', 'Snack'])
    .default('Any'),
  cuisineFocus: z
    .enum(['Tamil & South Indian', 'South Indian', 'Indian Home Cooking'])
    .default('Tamil & South Indian'),
  dietaryPreference: z.string().trim().max(80).optional(),
  maxCookingTime: z.string().trim().max(40).optional(),
});

export type RecipeIngredient = z.infer<typeof RecipeIngredientSchema>;
export type IngredientSubstitution = z.infer<
  typeof IngredientSubstitutionSchema
>;
export type RecipeNutritionEstimate = z.infer<
  typeof RecipeNutritionEstimateSchema
>;
export type GeneratedRecipe = z.infer<typeof GeneratedRecipeSchema>;
export type GenerateRecipesResponse = z.infer<
  typeof GenerateRecipesResponseSchema
>;
export type RecipeRequestInput = z.infer<typeof RecipeRequestSchema>;

export function parseAndValidateGeminiRecipes(
  rawText: string,
  model: string
):
  | { ok: true; data: GenerateRecipesResponse }
  | { ok: false; error: string } {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  if (!cleaned) {
    return {
      ok: false,
      error: 'Gemini returned an empty response. Please try again.',
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(cleaned);
  } catch {
    return {
      ok: false,
      error:
        'Gemini response was not valid JSON. Please retry generating recipes.',
    };
  }

  // Accept either { recipes: [...] } or a raw array [...] and wrap safely before schema validation
  const candidate = Array.isArray(parsedJson)
    ? {
        recipes: parsedJson,
        model,
        disclaimer:
          'Nutritional values are approximate AI estimates for guidance only, not lab-measured data.',
      }
    : typeof parsedJson === 'object' && parsedJson !== null
      ? {
          ...(parsedJson as Record<string, unknown>),
          model:
            typeof (parsedJson as Record<string, unknown>).model === 'string'
              ? (parsedJson as Record<string, unknown>).model
              : model,
          disclaimer:
            typeof (parsedJson as Record<string, unknown>).disclaimer ===
            'string'
              ? (parsedJson as Record<string, unknown>).disclaimer
              : 'Nutritional values are approximate AI estimates for guidance only, not lab-measured data.',
        }
      : parsedJson;

  const result = GenerateRecipesResponseSchema.safeParse(candidate);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    return {
      ok: false,
      error: `Recipe response failed schema validation (${firstIssue?.path.join('.') || 'payload'}: ${firstIssue?.message ?? 'invalid format'}).`,
    };
  }

  return { ok: true, data: result.data };
}
