import {
  AssistantResponseSchema,
  type AssistantRequest,
  type AssistantResponse,
} from '../utils/assistantSchema';

export async function askNutriMateAssistant(
  input: AssistantRequest,
  accessToken: string | undefined,
  signal?: AbortSignal
): Promise<AssistantResponse> {
  if (!accessToken) {
    throw new Error(
      'You must be signed in to ask the NutriMate AI assistant.'
    );
  }

  let response: Response;
  try {
    response = await fetch('/api/assistant', {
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
      'Unable to reach the NutriMate AI assistant endpoint. Check your connection and try again.'
    );
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      'The NutriMate AI assistant requires the /api/assistant serverless endpoint (run via Vercel dev/deploy with GEMINI_API_KEY and Supabase config). No fake responses will be returned.'
    );
  }

  const payload = (await response.json()) as unknown;

  if (!response.ok) {
    const errMsg =
      typeof payload === 'object' &&
      payload !== null &&
      typeof (payload as { error?: unknown }).error === 'string'
        ? (payload as { error: string }).error
        : `Assistant returned status ${response.status}. Please try again.`;
    throw new Error(errMsg);
  }

  const validated = AssistantResponseSchema.safeParse(payload);
  if (!validated.success) {
    throw new Error(
      'Assistant returned a response that did not match the expected schema. Please retry.'
    );
  }

  return validated.data;
}
