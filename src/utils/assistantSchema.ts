import { z } from 'zod';

export const AssistantHistoryMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(2000),
});

export const AssistantRequestSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, 'Please enter a question or request.')
    .max(1500, 'Message must be 1,500 characters or fewer.'),
  todayDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'todayDate must be YYYY-MM-DD'),
  tomorrowDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'tomorrowDate must be YYYY-MM-DD'),
  history: z.array(AssistantHistoryMessageSchema).max(12).default([]),
});

export const ProposedScheduleMealActionSchema = z.object({
  id: z.string().trim().min(1),
  type: z.literal('schedule_meal'),
  meal_type: z.enum(['Breakfast', 'Lunch', 'Evening Snack', 'Dinner']),
  meal_name: z.string().trim().min(2).max(120),
  scheduled_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  scheduled_time: z.string().trim().min(1),
  notes: z.string().trim().default(''),
});

export const ProposedAddIngredientActionSchema = z.object({
  id: z.string().trim().min(1),
  type: z.literal('add_ingredient'),
  name: z.string().trim().min(2).max(100),
  quantity_value: z.number().positive().max(100000),
  unit: z.string().trim().min(1),
  category: z.enum([
    'Produce',
    'Proteins',
    'Grains & Legumes',
    'Dairy & Alternatives',
    'Pantry & Spices',
  ]),
  expiry_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .default(null),
});

export const ProposedLogFoodActionSchema = z.object({
  id: z.string().trim().min(1),
  type: z.literal('log_food_history'),
  meal_type: z.enum(['Breakfast', 'Lunch', 'Evening Snack', 'Dinner']),
  food_name: z.string().trim().min(2).max(140),
  portion: z.string().trim().min(1).max(100),
  logged_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  calories: z.number().nonnegative().nullable().default(null),
  notes: z.string().trim().default(''),
});

export const ProposedSaveRecipeActionSchema = z.object({
  id: z.string().trim().min(1),
  type: z.literal('save_recipe'),
  title: z.string().trim().min(2).max(140),
  cuisine: z.string().trim().min(2).default('Tamil & South Indian'),
  prep_time: z.string().trim().min(1),
  summary: z.string().trim().min(1),
  ingredients_list: z.array(z.string().trim().min(1)).min(1),
  instructions: z.array(z.string().trim().min(1)).min(1),
});

export const ProposedAssistantActionSchema = z.discriminatedUnion('type', [
  ProposedScheduleMealActionSchema,
  ProposedAddIngredientActionSchema,
  ProposedLogFoodActionSchema,
  ProposedSaveRecipeActionSchema,
]);

export const AssistantResponseSchema = z.object({
  reply: z.string().trim().min(1),
  category: z.enum([
    'cooking_ideas',
    'meal_suggestion',
    'pantry_lookup',
    'schedule_planning',
    'nutrition_explanation',
    'general_guidance',
  ]),
  highlights: z.array(z.string().trim().min(1)).max(8).default([]),
  proposed_actions: z
    .array(ProposedAssistantActionSchema)
    .max(8)
    .default([]),
  disclaimer: z
    .string()
    .trim()
    .min(1)
    .default(
      'Nutritional details are approximate estimates for guidance only. Confirm proposed actions to save them to your database.'
    ),
  model: z.string().trim().min(1),
});

export type AssistantHistoryMessage = z.infer<
  typeof AssistantHistoryMessageSchema
>;
export type AssistantRequest = z.infer<typeof AssistantRequestSchema>;
export type ProposedAssistantAction = z.infer<
  typeof ProposedAssistantActionSchema
>;
export type AssistantResponse = z.infer<typeof AssistantResponseSchema>;

export function extractBearerToken(
  authorizationHeader: string | string[] | undefined
): string | null {
  const raw = Array.isArray(authorizationHeader)
    ? authorizationHeader[0]
    : authorizationHeader;
  if (!raw) return null;
  const match = /^Bearer\s+(.+)$/i.exec(raw.trim());
  if (!match) return null;
  const token = match[1].trim();
  return token.length > 0 ? token : null;
}

export function parseAndValidateAssistantResponse(
  rawText: string,
  model: string
): { ok: true; data: AssistantResponse } | { ok: false; error: string } {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  if (!cleaned) {
    return {
      ok: false,
      error: 'Gemini returned an empty assistant response. Please retry.',
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(cleaned);
  } catch {
    return {
      ok: false,
      error: 'Assistant response was not valid JSON. Please retry.',
    };
  }

  const candidate =
    typeof parsedJson === 'object' && parsedJson !== null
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
            : 'Nutritional details are approximate estimates for guidance only. Confirm proposed actions to save them to your database.',
      }
      : parsedJson;

  const validated = AssistantResponseSchema.safeParse(candidate);
  if (!validated.success) {
    const issue = validated.error.issues[0];
    return {
      ok: false,
      error: `Assistant response failed schema validation (${issue?.path.join('.') || 'payload'}: ${issue?.message ?? 'invalid format'}).`,
    };
  }

  return { ok: true, data: validated.data };
}
