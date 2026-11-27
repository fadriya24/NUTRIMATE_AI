import {
  normalizeOpenFoodFactsProducts,
  type NutritionFoodMatch,
  type RawOpenFoodFactsProduct,
} from '../utils/nutritionCalculator';

export interface NutritionLookupResponse {
  matches: NutritionFoodMatch[];
  provider: string;
}

export async function searchNutritionDatabase(
  foodQuery: string,
  accessToken?: string,
  signal?: AbortSignal
): Promise<NutritionLookupResponse> {
  const trimmed = foodQuery.trim();

  // 1. Try authenticated serverless endpoint first (supports USDA FoodData Central when configured on Vercel)
  if (accessToken) {
    try {
      const apiResponse = await fetch(
        `/api/nutrition?q=${encodeURIComponent(trimmed)}`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          signal,
        }
      );
      const contentType = apiResponse.headers.get('content-type') ?? '';

      if (contentType.includes('application/json')) {
        const data = (await apiResponse.json()) as Partial<NutritionLookupResponse> & {
          error?: string;
        };

        if (apiResponse.ok && Array.isArray(data.matches)) {
          return {
            matches: data.matches,
            provider: data.provider ?? 'Nutrition API',
          };
        }

        if (
          (apiResponse.status === 400 || apiResponse.status === 401) &&
          data.error
        ) {
          throw new Error(data.error);
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      if (
        err instanceof Error &&
        (err.message.includes('Query parameter') ||
          err.message.includes('Unauthorized') ||
          err.message.includes('Session expired'))
      ) {
        throw err;
      }
      // Fall through to direct Open Food Facts lookup when /api/nutrition is unavailable locally
    }
  }

  // 2. Direct Open Food Facts query (no API key required)
  const offUrl = new URL('https://world.openfoodfacts.org/cgi/search.pl');
  offUrl.searchParams.set('search_terms', trimmed);
  offUrl.searchParams.set('search_simple', '1');
  offUrl.searchParams.set('action', 'process');
  offUrl.searchParams.set('json', '1');
  offUrl.searchParams.set('page_size', '12');
  offUrl.searchParams.set(
    'fields',
    'code,product_name,brands,nutriments,serving_quantity,serving_size'
  );

  let response: Response;
  try {
    response = await fetch(offUrl.toString(), { signal });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new Error(
      'Unable to reach the nutrition database. Please check your connection and try again.'
    );
  }

  if (!response.ok) {
    throw new Error(
      `Nutrition database returned status ${response.status}. Please try again.`
    );
  }

  const payload = (await response.json()) as {
    products?: RawOpenFoodFactsProduct[];
  };
  const matches = normalizeOpenFoodFactsProducts(
    Array.isArray(payload.products) ? payload.products : []
  ).slice(0, 8);

  return {
    matches,
    provider: 'Open Food Facts',
  };
}
