import {
  MealSuggestionsResponseSchema,
  type MealSuggestionRequest,
  type MealSuggestionsResponse,
} from '../utils/mealScheduler';

export async function generateBalancedMealSuggestions(
  input: MealSuggestionRequest,
  accessToken: string | undefined,
  signal?: AbortSignal
): Promise<MealSuggestionsResponse> {
  if (!accessToken) {
    throw new Error('You must be signed in to generate meal suggestions.');
  }

  let response: Response;
  try {
    response = await fetch('/api/suggest-meal-plan', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(input),
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new Error(
      'Unable to reach the meal suggestion service. Check your connection and try again.'
    );
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      'Balanced AI meal suggestions require the /api/suggest-meal-plan serverless endpoint (run via Vercel dev/deploy with GEMINI_API_KEY configured). You can still add and edit meals manually.'
    );
  }

  const payload = (await response.json()) as unknown;

  if (!response.ok) {
    const errMsg =
      typeof payload === 'object' &&
      payload !== null &&
      typeof (payload as { error?: unknown }).error === 'string'
        ? (payload as { error: string }).error
        : `Meal suggestion API returned status ${response.status}. Please try again.`;
    throw new Error(errMsg);
  }

  const validated = MealSuggestionsResponseSchema.safeParse(payload);
  if (!validated.success) {
    throw new Error(
      'Received an unexpected meal suggestion format. Please retry.'
    );
  }

  return validated.data;
}
