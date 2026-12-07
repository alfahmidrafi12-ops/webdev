import type { IncomingMessage, ServerResponse } from 'http';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

function sendJson(res: ServerResponse, statusCode: number, payload: unknown) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req: IncomingMessage & { body?: unknown }): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body) as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
}

function getAiClient(): GoogleGenAI {
  const apiKey = (
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.API_KEY ||
    ''
  ).trim();
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on this server. Add GEMINI_API_KEY in Vercel Environment Variables or Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractFriendlyErrorMessage(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string } };
    if (parsed?.error?.message) {
      return parsed.error.message;
    }
  } catch {
    // not JSON
  }
  if (raw.includes('503') || raw.includes('UNAVAILABLE')) {
    return 'AI copy helper is temporarily busy. Please try again in a few seconds.';
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return 'AI request rate limit reached. Please wait a moment and try again.';
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED')) {
    return 'Gemini API key is missing or invalid. Check GEMINI_API_KEY in Settings > Secrets or your hosting environment variables.';
  }
  return raw.length > 220 ? fallback : raw;
}

function isTransientError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err || '')).toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('temporarily') ||
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('econnreset') ||
    msg.includes('etimedout') ||
    msg.includes('fetch failed')
  );
}

export default async function handler(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse
) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed. Use POST.' });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const { name, category, brandName, stylePreset } = body ?? {};
    if (typeof name !== 'string' || !name.trim()) {
      sendJson(res, 400, { error: 'Product name is required.' });
      return;
    }

    const ai = getAiClient();
    const attempts: Array<{ model: string; thinkingLevel: ThinkingLevel; delayMs: number }> = [
      { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW, delayMs: 0 },
      { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL, delayMs: 450 },
      { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW, delayMs: 900 },
    ];

    let response;
    let lastError: unknown;
    for (const attempt of attempts) {
      if (attempt.delayMs > 0) await sleep(attempt.delayMs);
      try {
        response = await ai.models.generateContent({
          model: attempt.model,
          contents: `Write a crisp 2-sentence e-commerce product description and suggest a SKU code for "${name.trim()}" in category "${String(category || 'General')}" for brand "${String(brandName || 'Store')}" (${String(stylePreset || 'Minimal Luxe')} style).`,
          config: {
            thinkingConfig: { thinkingLevel: attempt.thinkingLevel },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                description: { type: Type.STRING },
                sku: { type: Type.STRING },
              },
              required: ['description', 'sku'],
            },
          },
        });
        break;
      } catch (err) {
        lastError = err;
        if (!isTransientError(err)) throw err;
      }
    }

    if (!response) {
      throw lastError || new Error('Empty model response');
    }

    const parsed = JSON.parse(response.text || '{}') as { description?: string; sku?: string };
    sendJson(res, 200, {
      description: String(parsed.description || '').slice(0, 1200),
      sku: String(parsed.sku || '').slice(0, 60),
    });
  } catch (err: unknown) {
    const friendly = extractFriendlyErrorMessage(
      err,
      'Could not draft product copy. Please try again.'
    );
    sendJson(res, 502, { error: friendly });
  }
}
