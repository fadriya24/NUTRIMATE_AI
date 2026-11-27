import {
  parseAndValidateGeminiRecipes,
  RecipeRequestSchema,
} from '../src/utils/recipeSchema';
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

const GEMINI_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  required: ['recipes'],
  properties: {
    recipes: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: [
          'id',
          'title',
          'cuisine',
          'cooking_time',
          'summary',
          'ingredients',
          'steps',
          'nutrition_estimate',
          'substitutions',
        ],
        properties: {
          id: { type: 'STRING' },
          title: { type: 'STRING' },
          cuisine: { type: 'STRING' },
          cooking_time: { type: 'STRING' },
          summary: { type: 'STRING' },
          ingredients: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              required: ['item', 'quantity'],
              properties: {
                item: { type: 'STRING' },
                quantity: { type: 'STRING' },
              },
            },
          },
          steps: {
            type: 'ARRAY',
            items: { type: 'STRING' },
          },
          nutrition_estimate: {
            type: 'OBJECT',
            required: [
              'calories_kcal',
              'carbs_g',
              'protein_g',
              'fat_g',
              'fiber_g',
              'basis',
            ],
            properties: {
              calories_kcal: { type: 'NUMBER', nullable: true },
              carbs_g: { type: 'NUMBER', nullable: true },
              protein_g: { type: 'NUMBER', nullable: true },
              fat_g: { type: 'NUMBER', nullable: true },
              fiber_g: { type: 'NUMBER', nullable: true },
              basis: { type: 'STRING' },
            },
          },
          substitutions: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              required: ['original', 'substitute', 'note'],
              properties: {
                original: { type: 'STRING' },
                substitute: { type: 'STRING' },
                note: { type: 'STRING' },
              },
            },
          },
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

  const parsedRequest = RecipeRequestSchema.safeParse(rawBody);
  if (!parsedRequest.success) {
    const issue = parsedRequest.error.issues[0];
    res.status(400).json({
      error: issue?.message ?? 'Invalid recipe generation request.',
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
  const {
    ingredients,
    mealType,
    cuisineFocus,
    dietaryPreference,
    maxCookingTime,
  } = parsedRequest.data;

  const prompt = [
    'You are NutriMate AI, an experienced South Indian and Tamil home-cooking nutrition assistant.',
    'Generate 2 practical, authentic home-cooked recipes prioritizing Tamil, South Indian, and Indian home cooking (such as poriyal, kootu, sambar, rasam, adai, dosa/idli pairings, millet/rice bowls, stir-fries, or light curries).',
    '',
    `Available user ingredients: ${ingredients.join(', ')}`,
    `Cuisine priority: ${cuisineFocus}`,
    `Meal slot: ${mealType}`,
    dietaryPreference ? `Dietary preference: ${dietaryPreference}` : '',
    maxCookingTime ? `Target cooking time: ${maxCookingTime}` : '',
    '',
    'Rules:',
    '- Rely primarily on the available ingredients plus common Indian kitchen tempering staples (like mustard seeds, curry leaves, turmeric, cumin, oil, salt) when needed, and clearly list any swaps in "substitutions".',
    '- Provide clear, beginner-friendly step-by-step preparation steps.',
    '- Provide approximate per-serving nutritional values in "nutrition_estimate" and set "basis" to "Per serving (approximate AI estimate)". Use null if an estimate cannot be made reasonably.',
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
      signal: AbortSignal.timeout(20000),
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          temperature: 0.5,
          responseMimeType: 'application/json',
          responseSchema: GEMINI_RESPONSE_SCHEMA,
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
        // Ignore secondary JSON parse failure
      }
      res.status(502).json({ error: apiErrorMsg });
      return;
    }

    const payload = (await geminiResponse.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };

    const rawText =
      payload.candidates?.[0]?.content?.parts
        ?.map((part) => part.text ?? '')
        .join('') ?? '';

    const validated = parseAndValidateGeminiRecipes(rawText, model);
    if (!validated.ok) {
      res.status(502).json({ error: validated.error });
      return;
    }

    res.status(200).json(validated.data);
  } catch {
    res.status(502).json({
      error:
        'Recipe generation failed due to a network or timeout error reaching Gemini API.',
    });
  }
}
