import type {
  NutritionFoodMatch,
  RawOpenFoodFactsProduct,
} from '../src/utils/nutritionCalculator';
import { normalizeOpenFoodFactsProducts } from '../src/utils/nutritionCalculator';
import { verifySupabaseBearerToken } from './_auth';

declare const process: {
  env: Record<string, string | undefined>;
};

interface VercelRequestLike {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  query?: Record<string, string | string[] | undefined>;
}

interface VercelResponseLike {
  status: (code: number) => VercelResponseLike;
  json: (body: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

interface UsdaFoodNutrient {
  nutrientId?: number;
  nutrientName?: string;
  unitName?: string;
  value?: number;
}

interface UsdaFoodItem {
  fdcId: number;
  description: string;
  brandOwner?: string;
  brandName?: string;
  servingSize?: number;
  servingSizeUnit?: string;
  foodNutrients?: UsdaFoodNutrient[];
}

function findUsdaNutrient(
  nutrients: UsdaFoodNutrient[],
  ids: number[]
): number | null {
  for (const id of ids) {
    const match = nutrients.find((n) => n.nutrientId === id);
    if (
      match &&
      typeof match.value === 'number' &&
      Number.isFinite(match.value) &&
      match.value >= 0
    ) {
      return match.value;
    }
  }
  return null;
}

export default async function handler(
  req: VercelRequestLike,
  res: VercelResponseLike
): Promise<void> {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const auth = await verifySupabaseBearerToken(req.headers?.authorization);
  if (!auth.ok) {
    res.status(auth.status).json({ error: auth.error });
    return;
  }

  const rawQuery = req.query?.q;
  const query = Array.isArray(rawQuery) ? rawQuery[0] : rawQuery;
  const trimmed = query?.trim() ?? '';

  if (trimmed.length < 2) {
    res
      .status(400)
      .json({ error: 'Query parameter "q" must be at least 2 characters.' });
    return;
  }

  if (trimmed.length > 120) {
    res
      .status(400)
      .json({ error: 'Query parameter "q" must be 120 characters or fewer.' });
    return;
  }

  const usdaApiKey = process.env.USDA_FDC_API_KEY?.trim();

  try {
    if (usdaApiKey) {
      const usdaUrl = new URL(
        'https://api.nal.usda.gov/fdc/v1/foods/search'
      );
      usdaUrl.searchParams.set('api_key', usdaApiKey);
      usdaUrl.searchParams.set('query', trimmed);
      usdaUrl.searchParams.set('pageSize', '8');

      const usdaResponse = await fetch(usdaUrl.toString(), {
        signal: AbortSignal.timeout(10000),
      });

      if (usdaResponse.ok) {
        const payload = (await usdaResponse.json()) as {
          foods?: UsdaFoodItem[];
        };
        const matches: NutritionFoodMatch[] = (payload.foods ?? []).map(
          (item) => {
            const nutrients = item.foodNutrients ?? [];
            const servingWeightGrams =
              item.servingSize &&
              item.servingSize > 0 &&
              item.servingSizeUnit?.toLowerCase() === 'g'
                ? item.servingSize
                : null;

            return {
              id: `usda-${item.fdcId}`,
              name: item.description,
              brand: item.brandName || item.brandOwner || null,
              source: 'USDA FoodData Central',
              servingSizeLabel:
                item.servingSize && item.servingSizeUnit
                  ? `${item.servingSize} ${item.servingSizeUnit}`
                  : null,
              servingWeightGrams,
              per100g: {
                // 1008 = Energy (kcal), 2047/2048 = Atwater General/Specific kcal
                calories: findUsdaNutrient(nutrients, [1008, 2047, 2048]),
                protein_g: findUsdaNutrient(nutrients, [1003]),
                fat_g: findUsdaNutrient(nutrients, [1004]),
                carbs_g: findUsdaNutrient(nutrients, [1005]),
                fiber_g: findUsdaNutrient(nutrients, [1079]),
              },
            };
          }
        );

        res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate');
        res.status(200).json({ matches, provider: 'USDA FoodData Central' });
        return;
      }
    }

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

    const offResponse = await fetch(offUrl.toString(), {
      headers: {
        'User-Agent': 'NutriMateAI/1.0 (https://github.com/nutrimate-ai)',
      },
      signal: AbortSignal.timeout(10000),
    });

    if (!offResponse.ok) {
      res.status(502).json({
        error: 'Unable to reach the nutrition database right now.',
      });
      return;
    }

    const offPayload = (await offResponse.json()) as {
      products?: RawOpenFoodFactsProduct[];
    };
    const matches = normalizeOpenFoodFactsProducts(
      Array.isArray(offPayload.products) ? offPayload.products : []
    ).slice(0, 8);

    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate');
    res.status(200).json({ matches, provider: 'Open Food Facts' });
  } catch {
    res.status(502).json({
      error: 'Nutrition lookup failed due to a network or timeout error.',
    });
  }
}
