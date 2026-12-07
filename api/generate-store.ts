import type { IncomingMessage, ServerResponse } from 'http';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const HERO_IMAGE_BY_STYLE: Record<string, string> = {
  'Minimal Luxe': '/src/assets/images/hero_minimal_luxe_1796050236948.jpg',
  'Obsidian Noir': '/src/assets/images/hero_obsidian_noir_1796530551595.jpg',
  'Nordic Studio': '/src/assets/images/hero_nordic_studio_1796530551575.jpg',
  'Cyber Tech': '/src/assets/images/hero_cyber_tech_1796050236676.jpg',
  'Warm Organic': '/src/assets/images/hero_warm_organic_1796050236803.jpg',
  'Matcha Kyoto': '/src/assets/images/hero_matcha_kyoto_1796530552213.jpg',
  'Street Bold': '/src/assets/images/hero_street_bold_1796095325152.jpg',
  'Velvet Crimson': '/src/assets/images/hero_velvet_crimson_1796530552353.jpg',
  'Cobalt Bauhaus': '/src/assets/images/product_tech_device_1796050237684.jpg',
  'Desert Terracotta': '/src/assets/images/hero_desert_terracotta_1796530552957.jpg',
  'Aurora Glass': '/src/assets/images/hero_aurora_glass_1796530553190.jpg',
  'Pastel Boutique': '/src/assets/images/hero_pastel_boutique_1796095326082.jpg',
};

const PRODUCT_IMAGES_BY_SLOT: Record<string, string> = {
  studio_object: '/src/assets/images/product_studio_object_1796050237149.jpg',
  tech_device: '/src/assets/images/product_tech_device_1796050237684.jpg',
  apparel_tote: '/src/assets/images/product_apparel_tote_1796050238137.jpg',
  botanical_skincare: '/src/assets/images/product_botanical_skincare_1796095326610.jpg',
  organic_craft: '/src/assets/images/hero_warm_organic_1796050236803.jpg',
  luxe_interior: '/src/assets/images/hero_minimal_luxe_1796050236948.jpg',
  precision_hardware: '/src/assets/images/hero_cyber_tech_1796050236676.jpg',
  street_lookbook: '/src/assets/images/hero_street_bold_1796095325152.jpg',
  pastel_vanity: '/src/assets/images/hero_pastel_boutique_1796095326082.jpg',
  luxury_watch: '/src/assets/images/hero_obsidian_noir_1796530551595.jpg',
  nordic_lounge: '/src/assets/images/hero_nordic_studio_1796530551575.jpg',
  kyoto_matcha: '/src/assets/images/hero_matcha_kyoto_1796530552213.jpg',
  velvet_parfum: '/src/assets/images/hero_velvet_crimson_1796530552353.jpg',
  terracotta_vessel: '/src/assets/images/hero_desert_terracotta_1796530552957.jpg',
  wearable_audio: '/src/assets/images/hero_aurora_glass_1796530553190.jpg',
};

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

class MissingApiKeyError extends Error {
  code = 'MISSING_API_KEY';
  constructor() {
    super(
      'GEMINI_API_KEY is not configured on this server. Add GEMINI_API_KEY in Vercel Environment Variables or Settings > Secrets.'
    );
  }
}

function getAiClient(): GoogleGenAI {
  const apiKey = (
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.API_KEY ||
    ''
  ).trim();
  if (!apiKey) {
    throw new MissingApiKeyError();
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
    return 'The storefront AI generator is temporarily busy. Please try again in a few seconds.';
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
    msg.includes('deadline_exceeded') ||
    msg.includes('internal') ||
    msg.includes('econnreset') ||
    msg.includes('etimedout') ||
    msg.includes('fetch failed')
  );
}

async function generateWithRetry(
  ai: GoogleGenAI,
  contents: string,
  responseSchema: Record<string, unknown>
) {
  const attempts: Array<{ model: string; thinkingLevel: ThinkingLevel; delayMs: number }> = [
    { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW, delayMs: 0 },
    { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL, delayMs: 450 },
    { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW, delayMs: 900 },
    { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL, delayMs: 1300 },
  ];

  let lastError: unknown;
  for (const attempt of attempts) {
    if (attempt.delayMs > 0) {
      await sleep(attempt.delayMs);
    }
    try {
      return await ai.models.generateContent({
        model: attempt.model,
        contents,
        config: {
          thinkingConfig: { thinkingLevel: attempt.thinkingLevel },
          responseMimeType: 'application/json',
          responseSchema,
        },
      });
    } catch (err) {
      lastError = err;
      if (!isTransientError(err)) {
        throw err;
      }
    }
  }
  throw lastError;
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
    const { brandName, tagline, stylePreset, category, currency, features } = body ?? {};

    if (typeof brandName !== 'string' || !brandName.trim() || brandName.length > 80) {
      sendJson(res, 400, { error: 'Valid brandName (1-80 chars) is required.' });
      return;
    }
    if (typeof tagline !== 'string' || !tagline.trim() || tagline.length > 160) {
      sendJson(res, 400, { error: 'Valid tagline (1-160 chars) is required.' });
      return;
    }
    if (typeof category !== 'string' || category.trim().length < 2 || category.length > 80) {
      sendJson(res, 400, { error: 'Valid store category (2-80 chars) is required.' });
      return;
    }

    const safeStyle =
      typeof stylePreset === 'string' && HERO_IMAGE_BY_STYLE[stylePreset]
        ? stylePreset
        : 'Minimal Luxe';
    const safeCurrency =
      typeof currency === 'string' && currency.trim() ? currency.trim() : 'USD';

    const ai = getAiClient();

    const prompt = [
      `Generate a complete, authentic e-commerce storefront catalog and editorial copy for a retail brand.`,
      `Brand Name: ${brandName.trim()}`,
      `Tagline: ${tagline.trim()}`,
      `Design Style Preset: ${safeStyle}`,
      `Store Category / Niche: ${category.trim()}`,
      `Currency: ${safeCurrency}`,
      `Enabled Features: ${JSON.stringify(features || {})}`,
      `Requirements:`,
      `- Write crisp, realistic retail copy matched to the ${safeStyle} tone (no cliché buzzwords or fake hype).`,
      `- heroTitle: 4 to 8 words, editorial and clear.`,
      `- heroSubtitle: 14 to 28 words describing the brand's offering.`,
      `- heroCta: short 2-3 word button label (e.g. "Shop Collection").`,
      `- announcementText: 1 concise promo or free shipping notice mentioning code WELCOME10 for 10% off (under 85 chars).`,
      `- brandStoryHeadline: 4 to 8 words.`,
      `- brandStoryBody: 2 concise sentences on materials, craft, and ethos.`,
      `- categories: exactly 4 distinct, logical product category names.`,
      `- products: exactly 8 tailored starter products spanning those 4 categories.`,
      `  - Each product must have realistic pricing in ${safeCurrency}, compareAtPrice (either 0 or 15-30% higher than price), realistic stock (8 to 65), clean SKU (e.g., BRD-001), 1-2 sentence description, variants (comma-separated choices appropriate to the item such as "S, M, L, XL" or "Sand, Obsidian" or "50ml, 100ml"), featured boolean (mark 3 items true), optional short badgeText ("New Arrival", "Bestseller", "Limited", or ""), and visualSlot chosen from: "studio_object", "tech_device", "apparel_tote", "botanical_skincare", "organic_craft", "luxe_interior", "precision_hardware", "street_lookbook", "pastel_vanity", "luxury_watch", "nordic_lounge", "kyoto_matcha", "velvet_parfum", "terracotta_vessel", "wearable_audio".`,
    ].join('\n');

    const response = await generateWithRetry(ai, prompt, {
      type: Type.OBJECT,
      properties: {
        heroTitle: { type: Type.STRING },
        heroSubtitle: { type: Type.STRING },
        heroCta: { type: Type.STRING },
        announcementText: { type: Type.STRING },
        brandStoryHeadline: { type: Type.STRING },
        brandStoryBody: { type: Type.STRING },
        categories: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        products: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              description: { type: Type.STRING },
              price: { type: Type.NUMBER },
              compareAtPrice: { type: Type.NUMBER },
              stock: { type: Type.INTEGER },
              sku: { type: Type.STRING },
              category: { type: Type.STRING },
              variants: { type: Type.STRING },
              featured: { type: Type.BOOLEAN },
              badgeText: { type: Type.STRING },
              visualSlot: { type: Type.STRING },
            },
            required: [
              'name',
              'description',
              'price',
              'compareAtPrice',
              'stock',
              'sku',
              'category',
              'variants',
              'featured',
              'badgeText',
              'visualSlot',
            ],
          },
        },
      },
      required: [
        'heroTitle',
        'heroSubtitle',
        'heroCta',
        'announcementText',
        'brandStoryHeadline',
        'brandStoryBody',
        'categories',
        'products',
      ],
    });

    const rawText = response.text;
    if (!rawText) {
      throw new Error('Model returned an empty response.');
    }

    const parsed = JSON.parse(rawText) as {
      heroTitle: string;
      heroSubtitle: string;
      heroCta: string;
      announcementText: string;
      brandStoryHeadline: string;
      brandStoryBody: string;
      categories: string[];
      products: Array<{
        name: string;
        description: string;
        price: number;
        compareAtPrice: number;
        stock: number;
        sku: string;
        category: string;
        variants?: string;
        featured: boolean;
        badgeText: string;
        visualSlot: string;
      }>;
    };

    const rawCategories = Array.isArray(parsed.categories)
      ? parsed.categories.map((c) => String(c || '').trim().slice(0, 60)).filter(Boolean)
      : [];
    const categories =
      rawCategories.length > 0
        ? Array.from(new Set(rawCategories)).slice(0, 8)
        : [category.trim().slice(0, 60)];

    const slotFallbackKeys = Object.keys(PRODUCT_IMAGES_BY_SLOT);
    const products = (parsed.products || []).slice(0, 12).map((item, idx) => {
      const imageKey = PRODUCT_IMAGES_BY_SLOT[item.visualSlot]
        ? item.visualSlot
        : slotFallbackKeys[idx % slotFallbackKeys.length];
      return {
        name:
          String(item.name || `Product ${idx + 1}`)
            .trim()
            .slice(0, 120) || `Product ${idx + 1}`,
        description:
          String(item.description || 'Crafted for everyday utility.')
            .trim()
            .slice(0, 1200) || 'Crafted for everyday utility.',
        price: Math.max(1, Number(item.price) || 49),
        compareAtPrice: Math.max(0, Number(item.compareAtPrice) || 0),
        stock: Math.max(0, Math.round(Number(item.stock) || 20)),
        sku:
          String(item.sku || `SKU-${100 + idx}`)
            .trim()
            .slice(0, 60) || `SKU-${100 + idx}`,
        category:
          String(item.category || categories[0] || category)
            .trim()
            .slice(0, 80) || categories[0],
        variants: String(item.variants || 'Standard').trim().slice(0, 160),
        featured: Boolean(item.featured),
        badgeText: String(item.badgeText || '').trim().slice(0, 40),
        imageUrl: PRODUCT_IMAGES_BY_SLOT[imageKey],
      };
    });

    const cleanHeroTitle = String(parsed.heroTitle || `${brandName.trim()} Collection`)
      .trim()
      .slice(0, 140);
    const cleanHeroSubtitle = String(parsed.heroSubtitle || tagline.trim())
      .trim()
      .slice(0, 320);
    const cleanStoryHeadline = String(
      parsed.brandStoryHeadline || `Crafted by ${brandName.trim()}`
    )
      .trim()
      .slice(0, 140);
    const cleanStoryBody = String(parsed.brandStoryBody || tagline.trim())
      .trim()
      .slice(0, 1200);

    sendJson(res, 200, {
      heroTitle:
        cleanHeroTitle.length >= 2
          ? cleanHeroTitle
          : `${brandName.trim()} Collection`.slice(0, 140),
      heroSubtitle:
        cleanHeroSubtitle.length >= 2
          ? cleanHeroSubtitle
          : `${tagline.trim()} Studio`.slice(0, 320),
      heroCta:
        String(parsed.heroCta || 'Shop Collection')
          .trim()
          .slice(0, 50) || 'Shop Collection',
      heroImage: HERO_IMAGE_BY_STYLE[safeStyle],
      announcementText: String(
        parsed.announcementText || 'Complimentary express shipping on qualifying orders.'
      )
        .trim()
        .slice(0, 160),
      brandStoryHeadline:
        cleanStoryHeadline.length >= 2
          ? cleanStoryHeadline
          : `Crafted by ${brandName.trim()}`.slice(0, 140),
      brandStoryBody:
        cleanStoryBody.length >= 2 ? cleanStoryBody : `${tagline.trim()} Studio`.slice(0, 1200),
      categories,
      products,
    });
  } catch (err: unknown) {
    const isMissingKey =
      err instanceof MissingApiKeyError ||
      (err instanceof Error && err.message.includes('GEMINI_API_KEY'));
    const friendly = extractFriendlyErrorMessage(
      err,
      'Storefront generation failed. Please try again.'
    );
    console.error('Vercel generate-store error:', err instanceof Error ? err.message : err);
    sendJson(res, isMissingKey ? 503 : 502, {
      error: friendly,
      ...(isMissingKey ? { code: 'MISSING_API_KEY' } : {}),
    });
  }
}
