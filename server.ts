import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import ownerAccessHandler from './api/owner-access.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const HERO_IMAGE_BY_STYLE: Record<string, string> = {
  'Minimal Luxe': '/src/assets/images/hero_minimal_luxe_1796050236948.jpg',
  'Cyber Tech': '/src/assets/images/hero_cyber_tech_1796050236676.jpg',
  'Warm Organic': '/src/assets/images/hero_warm_organic_1796050236803.jpg',
  'Street Bold': '/src/assets/images/hero_street_bold_1796095325152.jpg',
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
};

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
    const parsed = JSON.parse(raw) as { error?: { message?: string; code?: number; status?: string } };
    if (parsed?.error?.message) {
      return parsed.error.message;
    }
  } catch {
    // not plain JSON
  }
  if (raw.includes('503') || raw.includes('UNAVAILABLE')) {
    return 'The storefront AI generator is temporarily busy. Please try again in a few seconds.';
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return 'AI request rate limit reached. Please wait a moment and try again.';
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED')) {
    return 'Gemini API key is missing or invalid in Settings > Secrets.';
  }
  return raw.length > 220 ? fallback : raw;
}

function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('ECONNRESET') ||
    msg.includes('ETIMEDOUT') ||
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
    { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW, delayMs: 650 },
    { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL, delayMs: 900 },
    { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL, delayMs: 1400 },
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.all('/api/owner-access', (req, res) => {
    void ownerAccessHandler(req, res);
  });

  app.get('/api/public-host-status', async (req, res) => {
    const rawHost = String(req.query.host || req.headers.host || '').trim();
    const cleanHost = rawHost.replace(/^https?:\/\//, '').split('/')[0];
    if (!cleanHost) {
      res.json({ live: false, isDevPreview: false });
      return;
    }

    const isDevPreview = cleanHost.startsWith('ais-dev-');
    const publicHost = isDevPreview ? cleanHost.replace(/^ais-dev-/, 'ais-pre-') : cleanHost;

    if (!isDevPreview) {
      res.json({ live: true, isDevPreview: false, publicHost });
      return;
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2000);
      const probe = await fetch(`https://${publicHost}/`, {
        method: 'GET',
        signal: controller.signal,
      });
      clearTimeout(timer);
      res.json({
        live: probe.status >= 200 && probe.status < 400,
        status: probe.status,
        isDevPreview: true,
        publicHost,
      });
    } catch {
      res.json({
        live: false,
        status: 404,
        isDevPreview: true,
        publicHost,
      });
    }
  });

  app.post('/api/generate-store', async (req, res) => {
    try {
      const { brandName, tagline, stylePreset, category, currency, features } = req.body ?? {};

      if (typeof brandName !== 'string' || !brandName.trim() || brandName.length > 80) {
        res.status(400).json({ error: 'Valid brandName (1-80 chars) is required.' });
        return;
      }
      if (typeof tagline !== 'string' || !tagline.trim() || tagline.length > 160) {
        res.status(400).json({ error: 'Valid tagline (1-160 chars) is required.' });
        return;
      }
      if (typeof category !== 'string' || category.trim().length < 2 || category.length > 80) {
        res.status(400).json({ error: 'Valid store category (2-80 chars) is required.' });
        return;
      }

      const safeStyle = typeof stylePreset === 'string' && HERO_IMAGE_BY_STYLE[stylePreset]
        ? stylePreset
        : 'Minimal Luxe';
      const safeCurrency = typeof currency === 'string' && currency.trim() ? currency.trim() : 'USD';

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
        `  - Each product must have realistic pricing in ${safeCurrency}, compareAtPrice (either 0 or 15-30% higher than price), realistic stock (8 to 65), clean SKU (e.g., BRD-001), 1-2 sentence description, variants (comma-separated choices appropriate to the item such as "S, M, L, XL" or "Sand, Obsidian" or "50ml, 100ml"), featured boolean (mark 3 items true), optional short badgeText ("New Arrival", "Bestseller", "Limited", or ""), and visualSlot chosen from: "studio_object", "tech_device", "apparel_tote", "botanical_skincare", "organic_craft", "luxe_interior", "precision_hardware", "street_lookbook", "pastel_vanity".`,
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
          featured: boolean;
          badgeText: string;
          visualSlot: string;
        }>;
      };

      const rawCategories = Array.isArray(parsed.categories)
        ? parsed.categories.map((c) => String(c || '').trim().slice(0, 60)).filter(Boolean)
        : [];
      const categories = rawCategories.length > 0
        ? Array.from(new Set(rawCategories)).slice(0, 8)
        : [category.trim().slice(0, 60)];

      const slotFallbackKeys = Object.keys(PRODUCT_IMAGES_BY_SLOT);
      const products = (parsed.products || []).slice(0, 12).map((item, idx) => {
        const imageKey = PRODUCT_IMAGES_BY_SLOT[item.visualSlot]
          ? item.visualSlot
          : slotFallbackKeys[idx % slotFallbackKeys.length];
        return {
          name: String(item.name || `Product ${idx + 1}`).trim().slice(0, 120) || `Product ${idx + 1}`,
          description:
            String(item.description || 'Crafted for everyday utility.').trim().slice(0, 1200) ||
            'Crafted for everyday utility.',
          price: Math.max(1, Number(item.price) || 49),
          compareAtPrice: Math.max(0, Number(item.compareAtPrice) || 0),
          stock: Math.max(0, Math.round(Number(item.stock) || 20)),
          sku: String(item.sku || `SKU-${100 + idx}`).trim().slice(0, 60) || `SKU-${100 + idx}`,
          category:
            String(item.category || categories[0] || category).trim().slice(0, 80) || categories[0],
          variants: String((item as { variants?: string }).variants || 'Standard').trim().slice(0, 160),
          featured: Boolean(item.featured),
          badgeText: String(item.badgeText || '').trim().slice(0, 40),
          imageUrl: PRODUCT_IMAGES_BY_SLOT[imageKey],
        };
      });

      const cleanHeroTitle = String(parsed.heroTitle || `${brandName.trim()} Collection`).trim().slice(0, 140);
      const cleanHeroSubtitle = String(parsed.heroSubtitle || tagline.trim()).trim().slice(0, 320);
      const cleanStoryHeadline = String(parsed.brandStoryHeadline || `Crafted by ${brandName.trim()}`).trim().slice(0, 140);
      const cleanStoryBody = String(parsed.brandStoryBody || tagline.trim()).trim().slice(0, 1200);

      res.json({
        heroTitle: cleanHeroTitle.length >= 2 ? cleanHeroTitle : `${brandName.trim()} Collection`.slice(0, 140),
        heroSubtitle: cleanHeroSubtitle.length >= 2 ? cleanHeroSubtitle : `${tagline.trim()} Studio`.slice(0, 320),
        heroCta: String(parsed.heroCta || 'Shop Collection').trim().slice(0, 50) || 'Shop Collection',
        heroImage: HERO_IMAGE_BY_STYLE[safeStyle],
        announcementText: String(parsed.announcementText || 'Complimentary express shipping on qualifying orders.').trim().slice(0, 160),
        brandStoryHeadline: cleanStoryHeadline.length >= 2 ? cleanStoryHeadline : `Crafted by ${brandName.trim()}`.slice(0, 140),
        brandStoryBody: cleanStoryBody.length >= 2 ? cleanStoryBody : `${tagline.trim()} Studio`.slice(0, 1200),
        categories,
        products,
      });
    } catch (err: unknown) {
      const friendly = extractFriendlyErrorMessage(err, 'Storefront generation failed. Please try again.');
      console.error('Storefront generation error:', err instanceof Error ? err.message : err);
      res.status(502).json({ error: friendly });
    }
  });

  app.post('/api/enhance-product', async (req, res) => {
    try {
      const { name, category, brandName, stylePreset } = req.body ?? {};
      if (typeof name !== 'string' || !name.trim()) {
        res.status(400).json({ error: 'Product name is required.' });
        return;
      }

      const ai = getAiClient();
      const response = await generateWithRetry(
        ai,
        `Write a crisp 2-sentence e-commerce product description and suggest a SKU code for "${name.trim()}" in category "${String(category || 'General')}" for brand "${String(brandName || 'Store')}" (${String(stylePreset || 'Minimal Luxe')} style).`,
        {
          type: Type.OBJECT,
          properties: {
            description: { type: Type.STRING },
            sku: { type: Type.STRING },
          },
          required: ['description', 'sku'],
        }
      );

      const parsed = JSON.parse(response.text || '{}') as { description?: string; sku?: string };
      res.json({
        description: String(parsed.description || '').slice(0, 1200),
        sku: String(parsed.sku || '').slice(0, 60),
      });
    } catch (err: unknown) {
      const friendly = extractFriendlyErrorMessage(err, 'Could not draft product copy. Please try again.');
      res.status(502).json({ error: friendly });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get(['/', '/store/:slug', '/s/:slug', '/admin/:storeId', '*'], (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Crecker Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
