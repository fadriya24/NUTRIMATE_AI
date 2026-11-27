import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_INGREDIENT_IMAGE_BYTES,
  parseGeminiIngredientSuggestions,
  type AiIngredientSuggestion,
} from '../src/utils/ingredientsManager';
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

interface IdentifyRequestBody {
  imageBase64?: unknown;
  mimeType?: unknown;
}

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

  const body = (
    typeof req.body === 'string'
      ? (() => {
          try {
            return JSON.parse(req.body);
          } catch {
            return {};
          }
        })()
      : req.body ?? {}
  ) as IdentifyRequestBody;

  const mimeType =
    typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
  const imageBase64 =
    typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';

  if (
    !ALLOWED_IMAGE_MIME_TYPES.includes(
      mimeType as (typeof ALLOWED_IMAGE_MIME_TYPES)[number]
    )
  ) {
    res.status(400).json({
      error: 'Unsupported image MIME type. Allowed: image/jpeg, image/png, image/webp.',
    });
    return;
  }

  if (!imageBase64) {
    res.status(400).json({ error: 'Missing image payload.' });
    return;
  }

  // Approximate decoded byte count from base64 length
  const estimatedBytes = Math.ceil((imageBase64.length * 3) / 4);
  if (estimatedBytes > MAX_INGREDIENT_IMAGE_BYTES) {
    res.status(400).json({
      error: 'Image exceeds maximum allowed size of 5 MB.',
    });
    return;
  }

  const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
  if (!geminiApiKey) {
    res.status(503).json({
      error:
        'Gemini Vision is not configured on the server yet. Add GEMINI_API_KEY to your server environment variables (never expose it in VITE_ frontend variables).',
    });
    return;
  }

  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(geminiApiKey)}`;

    const prompt = [
      'Inspect this photo and list ONLY food ingredients that are clearly visible.',
      'Return ONLY a JSON array of objects, with no markdown or extra prose.',
      'Each object must have:',
      '- "name": concise ingredient name (e.g. "Spinach", "Red Bell Pepper")',
      '- "quantity": estimated numeric count or amount (positive number, e.g. 2 or 250)',
      '- "unit": one of "unit", "piece", "g", "kg", "oz", "lb", "ml", "l", "cup", "tbsp", "tsp", "pack", "bunch"',
      '- "category": one of "Produce", "Proteins", "Grains & Legumes", "Dairy & Alternatives", "Pantry & Spices"',
      '- "note": brief visual certainty note (e.g. "Partially visible in bag")',
      'If no food ingredients are clearly visible, return [].',
    ].join('\n');

    const geminiResponse = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType,
                  data: imageBase64,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!geminiResponse.ok) {
      res.status(502).json({
        error: `Gemini Vision returned status ${geminiResponse.status}. Please try again.`,
      });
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

    const suggestions: AiIngredientSuggestion[] =
      parseGeminiIngredientSuggestions(rawText);

    res.status(200).json({
      suggestions,
      disclaimer:
        'AI suggestions only. Confirm ingredient names and quantities before saving.',
    });
  } catch {
    res.status(502).json({
      error: 'Gemini Vision identification failed due to a network or timeout error.',
    });
  }
}
