import {
  validateIngredientImage,
  type AiIngredientSuggestion,
} from '../utils/ingredientsManager';

export interface IdentifyIngredientsResponse {
  suggestions: AiIngredientSuggestion[];
  disclaimer: string;
}

const MAX_VERCEL_VISION_RAW_BYTES = 2.5 * 1024 * 1024; // Keep base64 payload safely under Vercel's 4.5 MB body limit

function readFileAsBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Unable to read image file.'));
        return;
      }
      const commaIndex = result.indexOf(',');
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => {
      reject(new Error('Failed to read the selected image file.'));
    };
    reader.readAsDataURL(file);
  });
}

async function prepareVisionPayload(
  file: File
): Promise<{ base64: string; mimeType: string }> {
  if (
    file.size <= MAX_VERCEL_VISION_RAW_BYTES ||
    typeof document === 'undefined'
  ) {
    return {
      base64: await readFileAsBase64(file),
      mimeType: file.type,
    };
  }

  // Downscale oversized images before sending JSON to Vercel serverless limits
  const imageUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () =>
        reject(new Error('Unable to process image for AI analysis.'));
      el.src = imageUrl;
    });

    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return {
        base64: await readFileAsBase64(file),
        mimeType: file.type,
      };
    }

    ctx.drawImage(img, 0, 0, width, height);
    const resizedBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.85)
    );

    if (!resizedBlob) {
      return {
        base64: await readFileAsBase64(file),
        mimeType: file.type,
      };
    }

    return {
      base64: await readFileAsBase64(resizedBlob),
      mimeType: 'image/jpeg',
    };
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

export async function identifyIngredientsFromPhoto(
  file: File,
  accessToken: string | undefined,
  signal?: AbortSignal
): Promise<IdentifyIngredientsResponse> {
  if (!accessToken) {
    throw new Error('You must be signed in to identify ingredients with AI.');
  }

  const imageValidation = validateIngredientImage(file);
  if (!imageValidation.valid) {
    throw new Error(imageValidation.error ?? 'Invalid image file.');
  }

  const { base64: imageBase64, mimeType } = await prepareVisionPayload(file);

  let response: Response;
  try {
    response = await fetch('/api/identify-ingredients', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        imageBase64,
        mimeType,
      }),
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new Error(
      'Unable to reach the AI ingredient identification service. Check your connection and try again.'
    );
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      'AI ingredient identification requires the /api/identify-ingredients serverless endpoint (run via Vercel dev/deploy with GEMINI_API_KEY configured). You can still upload photos and add ingredients manually.'
    );
  }

  const payload = (await response.json()) as Partial<IdentifyIngredientsResponse> & {
    error?: string;
  };

  if (!response.ok) {
    throw new Error(
      payload.error ??
        `AI identification returned status ${response.status}. Please try again.`
    );
  }

  return {
    suggestions: Array.isArray(payload.suggestions) ? payload.suggestions : [],
    disclaimer:
      payload.disclaimer ??
      'AI suggestions only. Confirm ingredient names and quantities before saving.',
  };
}
