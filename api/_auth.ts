import { extractBearerToken } from '../src/utils/assistantSchema';

declare const process: {
  env: Record<string, string | undefined>;
};

export interface VerifiedAuthResult {
  ok: true;
  userId: string;
  accessToken: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
}

export interface FailedAuthResult {
  ok: false;
  status: 401 | 503;
  error: string;
}

export async function verifySupabaseBearerToken(
  authorizationHeader: string | string[] | undefined
): Promise<VerifiedAuthResult | FailedAuthResult> {
  const accessToken = extractBearerToken(authorizationHeader);
  if (!accessToken) {
    return {
      ok: false,
      status: 401,
      error: 'Unauthorized. Please log in to use NutriMate AI features.',
    };
  }

  const supabaseUrl = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');
  const supabaseAnonKey = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();

  if (!supabaseUrl || !supabaseAnonKey) {
    return {
      ok: false,
      status: 503,
      error:
        'Supabase server configuration is missing. Set SUPABASE_URL and SUPABASE_ANON_KEY (or VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY) in environment variables.',
    };
  }

  try {
    const authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${accessToken}`,
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!authResponse.ok) {
      return {
        ok: false,
        status: 401,
        error: 'Session expired or invalid. Please log in again.',
      };
    }

    const authUser = (await authResponse.json()) as { id?: string };
    if (!authUser.id) {
      return {
        ok: false,
        status: 401,
        error: 'Unable to verify authenticated user.',
      };
    }

    return {
      ok: true,
      userId: authUser.id,
      accessToken,
      supabaseUrl,
      supabaseAnonKey,
    };
  } catch {
    return {
      ok: false,
      status: 503,
      error: 'Unable to reach Supabase authentication service.',
    };
  }
}
