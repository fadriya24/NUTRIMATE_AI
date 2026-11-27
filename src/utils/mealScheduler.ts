import { z } from 'zod';
import type { MealCategory, MealScheduleRecord } from '../types/database';

export type ScheduleSlot = 'Breakfast' | 'Lunch' | 'Evening Snack' | 'Dinner';

export const SCHEDULE_SLOTS: ScheduleSlot[] = [
  'Breakfast',
  'Lunch',
  'Evening Snack',
  'Dinner',
];

export const DEFAULT_SLOT_TIMES: Record<ScheduleSlot, string> = {
  Breakfast: '08:30',
  Lunch: '13:00',
  'Evening Snack': '16:30',
  Dinner: '20:00',
};

export function normalizeSlotForDisplay(mealType: MealCategory): ScheduleSlot {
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

function parseUtcDate(dateStr: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

function formatUtcDate(dt: Date): string {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToDateString(dateStr: string, deltaDays: number): string {
  const dt = parseUtcDate(dateStr);
  if (!dt) return dateStr;
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return formatUtcDate(dt);
}

/**
 * Returns the 7 YYYY-MM-DD strings (Monday to Sunday) for the week containing anchorDate.
 */
export function getWeekDates(anchorDate: string): string[] {
  const dt = parseUtcDate(anchorDate);
  if (!dt) return [];

  const utcDay = dt.getUTCDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const offsetFromMonday = utcDay === 0 ? -6 : 1 - utcDay;
  const monday = new Date(dt.getTime());
  monday.setUTCDate(monday.getUTCDate() + offsetFromMonday);

  const days: string[] = [];
  for (let i = 0; i < 7; i += 1) {
    const current = new Date(monday.getTime());
    current.setUTCDate(monday.getUTCDate() + i);
    days.push(formatUtcDate(current));
  }
  return days;
}

export function formatDateHeading(dateStr: string): string {
  const dt = parseUtcDate(dateStr);
  if (!dt) return dateStr;
  return dt.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatShortDayLabel(dateStr: string): {
  weekday: string;
  dayNumber: string;
} {
  const dt = parseUtcDate(dateStr);
  if (!dt) return { weekday: dateStr, dayNumber: '' };
  return {
    weekday: dt.toLocaleDateString(undefined, {
      weekday: 'short',
      timeZone: 'UTC',
    }),
    dayNumber: String(dt.getUTCDate()),
  };
}

export function formatWeekRangeLabel(weekDates: string[]): string {
  if (weekDates.length < 7) return '';
  const start = parseUtcDate(weekDates[0]);
  const end = parseUtcDate(weekDates[6]);
  if (!start || !end) return '';
  const startLabel = start.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
  const endLabel = end.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return `${startLabel} – ${endLabel}`;
}

export function groupSchedulesBySlot(
  schedules: MealScheduleRecord[],
  targetDate: string
): Record<ScheduleSlot, MealScheduleRecord[]> {
  const grouped: Record<ScheduleSlot, MealScheduleRecord[]> = {
    Breakfast: [],
    Lunch: [],
    'Evening Snack': [],
    Dinner: [],
  };

  for (const item of schedules) {
    if (item.scheduled_date !== targetDate) continue;
    const slot = normalizeSlotForDisplay(item.meal_type);
    grouped[slot].push(item);
  }

  return grouped;
}

export interface MealScheduleValidationResult {
  valid: boolean;
  errors: {
    mealName?: string;
    scheduledDate?: string;
  };
}

export function validateMealScheduleInput(input: {
  mealName: string;
  scheduledDate: string;
}): MealScheduleValidationResult {
  const errors: MealScheduleValidationResult['errors'] = {};
  const trimmedName = input.mealName.trim();

  if (!trimmedName) {
    errors.mealName = 'Meal name is required.';
  } else if (trimmedName.length < 2) {
    errors.mealName = 'Enter at least 2 characters for the meal name.';
  } else if (trimmedName.length > 120) {
    errors.mealName = 'Meal name must be 120 characters or fewer.';
  }

  if (!parseUtcDate(input.scheduledDate)) {
    errors.scheduledDate = 'Please select a valid date (YYYY-MM-DD).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

const RESTRICTIVE_PATTERNS = [
  /\bskip\s+(?:a\s+)?(?:breakfast|lunch|dinner|meal|meals)\b/i,
  /\bintermittent\s+fasting\b/i,
  /\bwater\s+fast\b/i,
  /\bcrash\s+diet\b/i,
  /\bextreme\s+(?:deficit|restriction|diet)\b/i,
  /\bunder\s+\d{3,4}\s*kcal\b/i,
  /\b(?:800|900|1000|1100)\s*kcal\s*(?:per\s+day|daily|limit)\b/i,
  /\bno\s+carbs?\s+at\s+all\b/i,
];

export function containsRestrictiveDietLanguage(text: string): boolean {
  return RESTRICTIVE_PATTERNS.some((pattern) => pattern.test(text));
}

export const SuggestedScheduledMealSchema = z.object({
  id: z.string().trim().min(1),
  scheduled_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  meal_type: z.enum(['Breakfast', 'Lunch', 'Evening Snack', 'Dinner']),
  meal_name: z.string().trim().min(2),
  scheduled_time: z.string().trim().min(1),
  notes: z.string().trim().min(1),
});

export const MealSuggestionsResponseSchema = z.object({
  suggestions: z.array(SuggestedScheduledMealSchema).min(1),
  model: z.string().trim().min(1),
  guidance_note: z.string().trim().min(1),
});

export const MealSuggestionRequestSchema = z.object({
  scope: z.enum(['daily', 'weekly']),
  dates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).min(1).max(7),
  availableIngredients: z.array(z.string().trim().min(1)).max(40).default([]),
  dietaryPreference: z.string().trim().max(80).optional(),
  allergies: z.array(z.string().trim().min(1)).max(20).default([]),
});

export type SuggestedScheduledMeal = z.infer<
  typeof SuggestedScheduledMealSchema
>;
export type MealSuggestionsResponse = z.infer<
  typeof MealSuggestionsResponseSchema
>;
export type MealSuggestionRequest = z.infer<typeof MealSuggestionRequestSchema>;

export function parseAndValidateMealSuggestions(
  rawText: string,
  model: string
):
  | { ok: true; data: MealSuggestionsResponse }
  | { ok: false; error: string } {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  if (!cleaned) {
    return {
      ok: false,
      error: 'Gemini returned an empty meal suggestion response.',
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(cleaned);
  } catch {
    return {
      ok: false,
      error: 'Meal suggestion response was not valid JSON. Please retry.',
    };
  }

  const candidate = Array.isArray(parsedJson)
    ? {
        suggestions: parsedJson,
        model,
        guidance_note:
          'Balanced, nourishing meal suggestions aligned with your ingredients and preferences.',
      }
    : typeof parsedJson === 'object' && parsedJson !== null
      ? {
          ...(parsedJson as Record<string, unknown>),
          model:
            typeof (parsedJson as Record<string, unknown>).model === 'string'
              ? (parsedJson as Record<string, unknown>).model
              : model,
          guidance_note:
            typeof (parsedJson as Record<string, unknown>).guidance_note ===
            'string'
              ? (parsedJson as Record<string, unknown>).guidance_note
              : 'Balanced, nourishing meal suggestions aligned with your ingredients and preferences.',
        }
      : parsedJson;

  const validated = MealSuggestionsResponseSchema.safeParse(candidate);
  if (!validated.success) {
    const issue = validated.error.issues[0];
    return {
      ok: false,
      error: `Meal suggestions failed schema validation (${issue?.path.join('.') || 'payload'}: ${issue?.message ?? 'invalid format'}).`,
    };
  }

  const safeSuggestions = validated.data.suggestions.filter(
    (item) =>
      !containsRestrictiveDietLanguage(item.meal_name) &&
      !containsRestrictiveDietLanguage(item.notes)
  );

  if (safeSuggestions.length === 0) {
    return {
      ok: false,
      error:
        'Received suggestions did not meet balanced, non-restrictive nutrition guidelines. Please retry.',
    };
  }

  return {
    ok: true,
    data: {
      ...validated.data,
      suggestions: safeSuggestions,
    },
  };
}
