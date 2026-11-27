import {
  GenerateRecipesResponseSchema,
  type GenerateRecipesResponse,
  type RecipeRequestInput,
} from '../utils/recipeSchema';

export async function generateAiRecipes(
  input: RecipeRequestInput,
  accessToken: string | undefined,
  signal?: AbortSignal
): Promise<GenerateRecipesResponse> {
  if (!accessToken) {
    throw new Error('You must be signed in to generate AI recipes.');
  }

  let response: Response;
  try {
    response = await fetch('/api/generate-recipes', {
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
      'Unable to reach the AI recipe service. Check your internet connection and try again.'
    );
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      'AI recipe generation requires the /api/generate-recipes serverless endpoint (run via Vercel dev/deploy with GEMINI_API_KEY configured). No fake recipes will be shown.'
    );
  }

  const payload = (await response.json()) as unknown;

  if (!response.ok) {
    const errMsg =
      typeof payload === 'object' &&
      payload !== null &&
      typeof (payload as { error?: unknown }).error === 'string'
        ? (payload as { error: string }).error
        : `Recipe generator returned status ${response.status}. Please try again.`;
    throw new Error(errMsg);
  }

  const validated = GenerateRecipesResponseSchema.safeParse(payload);
  if (!validated.success) {
    throw new Error(
      'Received an unexpected response format from the recipe generator. Please retry.'
    );
  }

  return validated.data;
}
