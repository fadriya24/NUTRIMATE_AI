import {
  MealSuggestionRequestSchema,
  parseAndValidateMealSuggestions,
} from '../src/utils/mealScheduler';
import { verifySupabaseBearerToken } from './_auth';

declare const process: {
  env: Record<string, string | undefined>;
};

interface VercelRequestLike {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface VercelResponseLike {
  status: (code: number) => VercelResponseLike;
  json: (body: unknown) => void;
}

const GEMINI_SUGGESTIONS_SCHEMA = {
  type: 'OBJECT',
  required: ['suggestions', 'guidance_note'],
  properties: {
    guidance_note: { type: 'STRING' },
    suggestions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: [
          'id',
          'scheduled_date',
          'meal_type',
          'meal_name',
          'scheduled_time',
          'notes',
        ],
        properties: {
          id: { type: 'STRING' },
          scheduled_date: { type: 'STRING' },
          meal_type: {
            type: 'STRING',
            enum: ['Breakfast', 'Lunch', 'Evening Snack', 'Dinner'],
          },
          meal_name: { type: 'STRING' },
          scheduled_time: { type: 'STRING' },
          notes: { type: 'STRING' },
        },
      },
    },
  },
};

export default async function handler(
  req: VercelRequestLike,
  res: VercelResponseLike
): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const auth = await verifySupabaseBearerToken(req.headers?.authorization);
  if (!auth.ok) {
    res.status(auth.status).json({ error: auth.error });
    return;
  }

  const rawBody =
    typeof req.body === 'string'
      ? (() => {
          try {
            return JSON.parse(req.body);
          } catch {
            return null;
          }
        })()
      : req.body;

  const parsedReq = MealSuggestionRequestSchema.safeParse(rawBody);
  if (!parsedReq.success) {
    const issue = parsedReq.error.issues[0];
    res.status(400).json({
      error: issue?.message ?? 'Invalid meal plan suggestion request.',
    });
    return;
  }

  const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
  if (!geminiApiKey) {
    res.status(503).json({
      error:
        'Gemini API key is not configured on the server. Add GEMINI_API_KEY in your server environment variables (never expose it in VITE_ frontend variables).',
    });
    return;
  }

  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
  const { scope, dates, availableIngredients, dietaryPreference, allergies } =
    parsedReq.data;

  const prompt = [
    'You are NutriMate AI, a supportive nutrition and meal-planning companion.',
    'Generate balanced, nourishing meal schedule suggestions prioritizing Tamil, South Indian, and Indian home cooking alongside practical everyday meals.',
    '',
    `Scope: ${scope === 'weekly' ? '7-day weekly plan' : 'Single-day plan'}`,
    `Target dates (YYYY-MM-DD): ${dates.join(', ')}`,
    'For EVERY target date, suggest all 4 meal slots: "Breakfast", "Lunch", "Evening Snack", and "Dinner".',
    availableIngredients.length > 0
      ? `Available ingredients on hand: ${availableIngredients.join(', ')}`
      : 'Available ingredients on hand: none listed yet (suggest wholesome everyday ingredients).',
    dietaryPreference ? `Dietary preference: ${dietaryPreference}` : '',
    allergies.length > 0 ? `Allergies / foods to avoid: ${allergies.join(', ')}` : '',
    '',
    'Important Nutrition Guardrails:',
    '- NEVER recommend restrictive calorie targets, skipping meals, fasting, crash diets, or extreme diets.',
    '- Always fill all 4 nourishing slots (Breakfast, Lunch, Evening Snack, Dinner) with balanced protein, fiber, and wholesome carbohydrates.',
    '- Use HH:MM 24-hour format for "scheduled_time" (e.g., "08:30", "13:00", "16:30", "20:00").',
    '- Keep "notes" concise and supportive (highlighting balanced food groups or prep ease, never calorie-restriction rules).',
    '- Return valid JSON matching the schema.',
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(geminiApiKey)}`;

    const geminiResponse = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(25000),
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.5,
          responseMimeType: 'application/json',
          responseSchema: GEMINI_SUGGESTIONS_SCHEMA,
        },
      }),
    });

    if (!geminiResponse.ok) {
      let apiErrorMsg = `Gemini API returned status ${geminiResponse.status}.`;
      try {
        const errPayload = (await geminiResponse.json()) as {
          error?: { message?: string };
        };
        if (errPayload.error?.message) {
          apiErrorMsg = `Gemini API error (${geminiResponse.status}): ${errPayload.error.message}`;
        }
      } catch {
        // Ignore parse error
      }
      res.status(502).json({ error: apiErrorMsg });
      return;
    }

    const payload = (await geminiResponse.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const rawText =
      payload.candidates?.[0]?.content?.parts
        ?.map((part) => part.text ?? '')
        .join('') ?? '';

    const validated = parseAndValidateMealSuggestions(rawText, model);
    if (!validated.ok) {
      res.status(502).json({ error: validated.error });
      return;
    }

    res.status(200).json(validated.data);
  } catch {
    res.status(502).json({
      error:
        'Unable to generate meal schedule suggestions due to a network or timeout error.',
    });
  }
}
