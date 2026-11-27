import {
  AssistantRequestSchema,
  parseAndValidateAssistantResponse,
} from '../src/utils/assistantSchema';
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

const GEMINI_ASSISTANT_SCHEMA = {
  type: 'OBJECT',
  required: ['reply', 'category', 'highlights', 'proposed_actions', 'disclaimer'],
  properties: {
    reply: { type: 'STRING' },
    category: {
      type: 'STRING',
      enum: [
        'cooking_ideas',
        'meal_suggestion',
        'pantry_lookup',
        'schedule_planning',
        'nutrition_explanation',
        'general_guidance',
      ],
    },
    highlights: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
    disclaimer: { type: 'STRING' },
    proposed_actions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['id', 'type'],
        properties: {
          id: { type: 'STRING' },
          type: {
            type: 'STRING',
            enum: [
              'schedule_meal',
              'add_ingredient',
              'log_food_history',
              'save_recipe',
            ],
          },
          meal_type: {
            type: 'STRING',
            enum: ['Breakfast', 'Lunch', 'Evening Snack', 'Dinner'],
          },
          meal_name: { type: 'STRING' },
          scheduled_date: { type: 'STRING' },
          scheduled_time: { type: 'STRING' },
          notes: { type: 'STRING' },
          name: { type: 'STRING' },
          quantity_value: { type: 'NUMBER' },
          unit: { type: 'STRING' },
          category: {
            type: 'STRING',
            enum: [
              'Produce',
              'Proteins',
              'Grains & Legumes',
              'Dairy & Alternatives',
              'Pantry & Spices',
            ],
          },
          expiry_date: { type: 'STRING', nullable: true },
          food_name: { type: 'STRING' },
          portion: { type: 'STRING' },
          logged_date: { type: 'STRING' },
          calories: { type: 'NUMBER', nullable: true },
          title: { type: 'STRING' },
          cuisine: { type: 'STRING' },
          prep_time: { type: 'STRING' },
          summary: { type: 'STRING' },
          ingredients_list: {
            type: 'ARRAY',
            items: { type: 'STRING' },
          },
          instructions: {
            type: 'ARRAY',
            items: { type: 'STRING' },
          },
        },
      },
    },
  },
};

async function fetchUserTable(
  supabaseUrl: string,
  anonKey: string,
  accessToken: string,
  path: string
): Promise<unknown[]> {
  const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) {
    throw new Error(`Supabase query failed (${response.status}) for ${path}`);
  }

  const data = (await response.json()) as unknown;
  return Array.isArray(data) ? data : [];
}

export default async function handler(
  req: VercelRequestLike,
  res: VercelResponseLike
): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  // 1. Authorization: verify Supabase Bearer token
  const auth = await verifySupabaseBearerToken(req.headers?.authorization);
  if (!auth.ok) {
    res.status(auth.status).json({ error: auth.error });
    return;
  }
  const { userId: rawUserId, accessToken, supabaseUrl, supabaseAnonKey } = auth;

  const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
  if (!geminiApiKey) {
    res.status(503).json({
      error:
        'Gemini API key is not configured on the server. Add GEMINI_API_KEY in server environment variables (never expose it in VITE_ frontend variables).',
    });
    return;
  }

  // 2. Validate request body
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

  const parsedRequest = AssistantRequestSchema.safeParse(rawBody);
  if (!parsedRequest.success) {
    const issue = parsedRequest.error.issues[0];
    res.status(400).json({
      error: issue?.message ?? 'Invalid assistant request.',
    });
    return;
  }

  try {
    // 3. Load the authenticated user's REAL records via PostgREST (RLS enforced by user JWT)
    const userId = encodeURIComponent(rawUserId);
    const [profiles, ingredients, recipes, schedules, foodHistory] =
      await Promise.all([
        fetchUserTable(
          supabaseUrl,
          supabaseAnonKey,
          accessToken,
          `profiles?id=eq.${userId}&select=full_name,dietary_preference,allergies`
        ),
        fetchUserTable(
          supabaseUrl,
          supabaseAnonKey,
          accessToken,
          `ingredients?user_id=eq.${userId}&select=name,quantity,category,expiry_date&order=created_at.desc&limit=40`
        ),
        fetchUserTable(
          supabaseUrl,
          supabaseAnonKey,
          accessToken,
          `saved_recipes?user_id=eq.${userId}&select=title,cuisine,prep_time,summary&order=created_at.desc&limit=20`
        ),
        fetchUserTable(
          supabaseUrl,
          supabaseAnonKey,
          accessToken,
          `meal_schedules?user_id=eq.${userId}&select=meal_type,meal_name,scheduled_date,scheduled_time,is_completed,notes&order=scheduled_date.desc&limit=30`
        ),
        fetchUserTable(
          supabaseUrl,
          supabaseAnonKey,
          accessToken,
          `food_history?user_id=eq.${userId}&select=meal_type,food_name,portion,calories,carbs_g,protein_g,fat_g,fiber_g,logged_date&order=logged_date.desc&limit=25`
        ),
      ]);

    const { message, todayDate, tomorrowDate, history } = parsedRequest.data;
    const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';

    const userContext = {
      profile: profiles[0] ?? null,
      todayDate,
      tomorrowDate,
      homeIngredients: ingredients,
      savedRecipes: recipes,
      mealSchedules: schedules,
      recentFoodHistory: foodHistory,
    };

    const systemPrompt = [
      'You are NutriMate AI, a warm, practical nutrition and home-cooking assistant prioritizing Tamil, South Indian, and Indian home cooking alongside balanced everyday meals.',
      'You are grounded strictly in the authenticated user context provided below (JSON).',
      '',
      'Strict Grounding & Honesty Rules:',
      '- NEVER invent ingredients, recipes, schedules, or food history records as belonging to the user if they are not in the userContext JSON.',
      '- If homeIngredients is empty and the user asks what is available at home, state honestly that their home ingredients list is currently empty.',
      '- NEVER claim that you have saved, added, edited, or scheduled anything in the database yet. Instead, return structured items in "proposed_actions" and tell the user they can click to confirm & save them.',
      '- NEVER recommend restrictive calorie targets, skipping meals, fasting, or extreme diets.',
      '- When explaining nutrition, clearly state values are approximate estimates and suggest the Nutrition Calculator for database lookups.',
      '- For "proposed_actions", choose only from: schedule_meal, add_ingredient, log_food_history, save_recipe. If no database write is requested or helpful, return "proposed_actions": [].',
      '- Use YYYY-MM-DD dates ("todayDate" or "tomorrowDate" when appropriate) and HH:MM 24-hour times.',
      '',
      `Authenticated User Context:\n${JSON.stringify(userContext)}`,
    ].join('\n');

    const contents = [
      ...history.map((turn) => ({
        role: turn.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: turn.content }],
      })),
      {
        role: 'user',
        parts: [{ text: message }],
      },
    ];

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(geminiApiKey)}`;

    const geminiResponse = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(25000),
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemPrompt }],
        },
        contents,
        generationConfig: {
          temperature: 0.4,
          responseMimeType: 'application/json',
          responseSchema: GEMINI_ASSISTANT_SCHEMA,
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

    const geminiPayload = (await geminiResponse.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const rawText =
      geminiPayload.candidates?.[0]?.content?.parts
        ?.map((part) => part.text ?? '')
        .join('') ?? '';

    const validated = parseAndValidateAssistantResponse(rawText, model);
    if (!validated.ok) {
      res.status(502).json({ error: validated.error });
      return;
    }

    res.status(200).json(validated.data);
  } catch (err) {
    res.status(502).json({
      error:
        err instanceof Error
          ? err.message
          : 'Assistant request failed due to a network or server error.',
    });
  }
}
