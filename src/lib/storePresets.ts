import {
  CurrencyCode,
  GeneratedStorePayload,
  HeroLayout,
  StoreFontPair,
  StylePreset,
} from '../types/commerce';

export interface FontPairConfig {
  id: StoreFontPair;
  label: string;
  fontNames: string;
  headingClass: string;
  bodyClass: string;
  specimen: string;
}

export const FONT_PAIR_OPTIONS: Record<StoreFontPair, FontPairConfig> = {
  Couture: {
    id: 'Couture',
    label: 'High-Fashion Serif',
    fontNames: 'Cormorant Garamond + Manrope',
    headingClass: 'font-cormorant tracking-[-0.015em]',
    bodyClass: 'font-manrope',
    specimen: 'Atelier',
  },
  Editorial: {
    id: 'Editorial',
    label: 'Literary Boutique',
    fontNames: 'Playfair Display + Lora',
    headingClass: 'font-serif-editorial tracking-tight',
    bodyClass: 'font-lora',
    specimen: 'Maison',
  },
  Organic: {
    id: 'Organic',
    label: 'Warm Artisanal',
    fontNames: 'Fraunces + DM Sans',
    headingClass: 'font-fraunces tracking-tight',
    bodyClass: 'font-sans',
    specimen: 'Botanica',
  },
  Tech: {
    id: 'Tech',
    label: 'Precision Hardware',
    fontNames: 'Space Grotesk + Space Mono',
    headingClass: 'font-space-grotesk tracking-[-0.025em]',
    bodyClass: 'font-manrope',
    specimen: 'MK-IV',
  },
  Brutalist: {
    id: 'Brutalist',
    label: 'Street Impact',
    fontNames: 'Bebas Neue + Syne',
    headingClass: 'font-bebas tracking-[0.04em]',
    bodyClass: 'font-manrope',
    specimen: 'DROP 09',
  },
  Modern: {
    id: 'Modern',
    label: 'Clean Studio',
    fontNames: 'Syne + Plus Jakarta Sans',
    headingClass: 'font-syne tracking-tight',
    bodyClass: 'font-sans',
    specimen: 'Studio',
  },
};

export const HERO_LAYOUT_OPTIONS: Array<{
  id: HeroLayout;
  label: string;
  desc: string;
}> = [
  {
    id: 'Split',
    label: 'Editorial Split',
    desc: '50/50 brand manifesto alongside interactive showcase',
  },
  {
    id: 'Cinematic',
    label: 'Cinematic Full-Bleed',
    desc: 'Edge-to-edge campaign canvas with floating glass spotlight',
  },
  {
    id: 'Minimal',
    label: 'Gallery Minimal',
    desc: 'Centered museum typography over architectural photography',
  },
];

export interface StyleThemeConfig {
  id: StylePreset;
  label: string;
  subtitle: string;
  defaultFontPair: StoreFontPair;
  defaultHeroLayout: HeroLayout;
  pageBg: string;
  surfaceBg: string;
  cardBg: string;
  textPrimary: string;
  textMuted: string;
  border: string;
  headingClass: string;
  bodyClass: string;
  radiusCard: string;
  radiusButton: string;
  cardShadow: string;
  defaultAccent: string;
  isDark: boolean;
  defaultHeroImage: string;
}

export const STYLE_PRESETS: Record<StylePreset, StyleThemeConfig> = {
  'Minimal Luxe': {
    id: 'Minimal Luxe',
    label: 'Minimal Luxe',
    subtitle: 'Warm travertine canvas & couture Cormorant serif typography',
    defaultFontPair: 'Couture',
    defaultHeroLayout: 'Split',
    pageBg: 'bg-[#FAF8F4]',
    surfaceBg: 'bg-[#F1EDE5]',
    cardBg: 'bg-white',
    textPrimary: 'text-[#161513]',
    textMuted: 'text-[#6A645B]',
    border: 'border-[#E5DFD3]',
    headingClass: 'font-cormorant tracking-[-0.015em]',
    bodyClass: 'font-manrope',
    radiusCard: 'rounded-sm',
    radiusButton: 'rounded-none',
    cardShadow: 'shadow-[0_12px_32px_-16px_rgba(22,21,19,0.12)]',
    defaultAccent: '#181715',
    isDark: false,
    defaultHeroImage: '/src/assets/images/hero_minimal_luxe_1796050236948.jpg',
  },
  'Cyber Tech': {
    id: 'Cyber Tech',
    label: 'Cyber Tech',
    subtitle: 'Obsidian blueprint dark slate, Space Grotesk & crisp grid accents',
    defaultFontPair: 'Tech',
    defaultHeroLayout: 'Cinematic',
    pageBg: 'bg-[#090D16]',
    surfaceBg: 'bg-[#101726]',
    cardBg: 'bg-[#141C2E]',
    textPrimary: 'text-[#F1F5F9]',
    textMuted: 'text-[#94A3B8]',
    border: 'border-[#253147]',
    headingClass: 'font-space-grotesk tracking-[-0.025em]',
    bodyClass: 'font-manrope',
    radiusCard: 'rounded-lg',
    radiusButton: 'rounded-md',
    cardShadow: 'shadow-[0_16px_38px_-14px_rgba(14,165,233,0.18)]',
    defaultAccent: '#0EA5E9',
    isDark: true,
    defaultHeroImage: '/src/assets/images/hero_cyber_tech_1796050236676.jpg',
  },
  'Warm Organic': {
    id: 'Warm Organic',
    label: 'Warm Organic',
    subtitle: 'Sunlit natural linen, Fraunces organic curves & olive tones',
    defaultFontPair: 'Organic',
    defaultHeroLayout: 'Split',
    pageBg: 'bg-[#F7F3EA]',
    surfaceBg: 'bg-[#ECE5D7]',
    cardBg: 'bg-[#FDFBF7]',
    textPrimary: 'text-[#28231C]',
    textMuted: 'text-[#6E6659]',
    border: 'border-[#DDD5C4]',
    headingClass: 'font-fraunces tracking-tight',
    bodyClass: 'font-sans',
    radiusCard: 'rounded-2xl',
    radiusButton: 'rounded-xl',
    cardShadow: 'shadow-[0_14px_32px_-18px_rgba(74,93,63,0.18)]',
    defaultAccent: '#4A5D3F',
    isDark: false,
    defaultHeroImage: '/src/assets/images/hero_warm_organic_1796050236803.jpg',
  },
  'Street Bold': {
    id: 'Street Bold',
    label: 'Street Bold',
    subtitle: 'Architectural concrete, Bebas Neue display & brutalist borders',
    defaultFontPair: 'Brutalist',
    defaultHeroLayout: 'Cinematic',
    pageBg: 'bg-[#F3F3F1]',
    surfaceBg: 'bg-[#E5E5E0]',
    cardBg: 'bg-white',
    textPrimary: 'text-[#09090B]',
    textMuted: 'text-[#52525B]',
    border: 'border-[#18181B]/20',
    headingClass: 'font-bebas tracking-[0.04em]',
    bodyClass: 'font-manrope',
    radiusCard: 'rounded-none',
    radiusButton: 'rounded-none',
    cardShadow: 'shadow-[4px_4px_0px_0px_rgba(9,9,11,0.12)]',
    defaultAccent: '#DC2626',
    isDark: false,
    defaultHeroImage: '/src/assets/images/hero_street_bold_1796095325152.jpg',
  },
  'Pastel Boutique': {
    id: 'Pastel Boutique',
    label: 'Pastel Boutique',
    subtitle: 'Soft alabaster rose, Playfair & Lora literary boutique charm',
    defaultFontPair: 'Editorial',
    defaultHeroLayout: 'Minimal',
    pageBg: 'bg-[#FDF8F7]',
    surfaceBg: 'bg-[#F7EAE8]',
    cardBg: 'bg-white',
    textPrimary: 'text-[#2D2124]',
    textMuted: 'text-[#7C676D]',
    border: 'border-[#EED9D8]',
    headingClass: 'font-serif-editorial tracking-tight',
    bodyClass: 'font-manrope',
    radiusCard: 'rounded-2xl',
    radiusButton: 'rounded-full',
    cardShadow: 'shadow-[0_16px_36px_-18px_rgba(157,78,93,0.18)]',
    defaultAccent: '#9D4E5D',
    isDark: false,
    defaultHeroImage: '/src/assets/images/hero_pastel_boutique_1796095326082.jpg',
  },
};

export function resolveStoreTheme(
  stylePreset: StylePreset,
  fontPair?: StoreFontPair,
  heroLayout?: HeroLayout
): StyleThemeConfig & { activeFontPair: StoreFontPair; activeHeroLayout: HeroLayout } {
  const base = STYLE_PRESETS[stylePreset] || STYLE_PRESETS['Minimal Luxe'];
  const activeFontPair =
    fontPair && FONT_PAIR_OPTIONS[fontPair] ? fontPair : base.defaultFontPair;
  const fontCfg = FONT_PAIR_OPTIONS[activeFontPair];
  const activeHeroLayout = heroLayout || base.defaultHeroLayout;

  return {
    ...base,
    headingClass: fontCfg.headingClass,
    bodyClass: fontCfg.bodyClass,
    activeFontPair,
    activeHeroLayout,
  };
}

export const CURRENCY_OPTIONS: Array<{ code: CurrencyCode; symbol: string; label: string }> = [
  { code: 'USD', symbol: '$', label: 'USD ($)' },
  { code: 'EUR', symbol: '€', label: 'EUR (€)' },
  { code: 'GBP', symbol: '£', label: 'GBP (£)' },
  { code: 'CAD', symbol: 'CA$', label: 'CAD (CA$)' },
  { code: 'AUD', symbol: 'A$', label: 'AUD (A$)' },
  { code: 'JPY', symbol: '¥', label: 'JPY (¥)' },
  { code: 'INR', symbol: '₹', label: 'INR (₹)' },
  { code: 'BDT', symbol: '৳', label: 'BDT (৳)' },
  { code: 'AED', symbol: 'AED ', label: 'AED' },
  { code: 'SGD', symbol: 'S$', label: 'SGD (S$)' },
];

export function formatMoney(amount: number, currency: CurrencyCode): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: currency === 'JPY' ? 0 : 2,
    }).format(safeAmount);
  } catch {
    const found = CURRENCY_OPTIONS.find((c) => c.code === currency);
    return `${found?.symbol ?? '$'}${safeAmount.toFixed(2)}`;
  }
}

export function getContrastTextColor(hex: string): string {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return '#FFFFFF';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.65 ? '#0D1016' : '#FFFFFF';
}

export const STUDIO_IMAGE_GALLERY: Array<{ label: string; url: string }> = [
  { label: 'Minimalist Amber Vessel', url: '/src/assets/images/product_studio_object_1796050237149.jpg' },
  { label: 'Anodized Audio Device', url: '/src/assets/images/product_tech_device_1796050237684.jpg' },
  { label: 'Heavyweight Hoodie & Tote', url: '/src/assets/images/product_apparel_tote_1796050238137.jpg' },
  { label: 'Botanical Serum & Cream', url: '/src/assets/images/product_botanical_skincare_1796095326610.jpg' },
  { label: 'Artisanal Stoneware Table', url: '/src/assets/images/hero_warm_organic_1796050236803.jpg' },
  { label: 'Travertine Studio Display', url: '/src/assets/images/hero_minimal_luxe_1796050236948.jpg' },
  { label: 'Precision Desk Hardware', url: '/src/assets/images/hero_cyber_tech_1796050236676.jpg' },
  { label: 'Streetwear Outerwear', url: '/src/assets/images/hero_street_bold_1796095325152.jpg' },
  { label: 'Botanical Vanity Suite', url: '/src/assets/images/hero_pastel_boutique_1796095326082.jpg' },
];

export const BRAND_STARTER_TEMPLATES: Array<{
  label: string;
  brandName: string;
  tagline: string;
  category: string;
  stylePreset: StylePreset;
  logoIcon: string;
}> = [
  {
    label: 'Home & Ceramics',
    brandName: 'Atelier Noor',
    tagline: 'Sculptural stoneware and brushed brass objects for calm living',
    category: 'Home Goods & Ceramics',
    stylePreset: 'Minimal Luxe',
    logoIcon: 'Compass',
  },
  {
    label: 'Audio & Hardware',
    brandName: 'Monolith Audio',
    tagline: 'CNC-machined field monitors, rotary DACs, and desk instruments',
    category: 'Consumer Electronics & Audio',
    stylePreset: 'Cyber Tech',
    logoIcon: 'Cpu',
  },
  {
    label: 'Streetwear & Packs',
    brandName: 'Verve Technical',
    tagline: 'Weatherproof utility outerwear, heavyweight cottons, and bags',
    category: 'Apparel & Streetwear',
    stylePreset: 'Street Bold',
    logoIcon: 'Layers',
  },
  {
    label: 'Botanical Skincare',
    brandName: 'Aura Botanica',
    tagline: 'Cold-pressed botanical serums, mineral creams, and fine fragrance',
    category: 'Beauty & Fragrance',
    stylePreset: 'Pastel Boutique',
    logoIcon: 'Sparkles',
  },
  {
    label: 'Organic Kitchen',
    brandName: 'Solis Pantry',
    tagline: 'Small-batch olivewood serveware, raw linens, and pantry staples',
    category: 'Kitchen & Dining',
    stylePreset: 'Warm Organic',
    logoIcon: 'Leaf',
  },
];

export const LOGO_ICON_OPTIONS = [
  'ShoppingBag',
  'Gem',
  'Cpu',
  'Leaf',
  'Sparkles',
  'Watch',
  'Compass',
  'Flame',
  'Layers',
  'Package',
] as const;

export const ACCENT_SWATCHES = [
  '#18181B',
  '#0F766E',
  '#0369A1',
  '#4A5D3F',
  '#B45309',
  '#BE123C',
  '#6D28D9',
  '#1D4ED8',
];

export function slugifyBrand(input: string): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return cleaned.length >= 2 ? cleaned : 'my-store';
}

export async function compressImageFileToDataUrl(file: File, maxBytes = 180000): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 900;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        let quality = 0.82;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > maxBytes && quality > 0.3) {
          quality -= 0.12;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        if (dataUrl.length > 280000) {
          reject(new Error('Image is still too large after compression. Please choose a smaller image.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

const CURRENCY_PRICE_SCALE: Record<CurrencyCode, number> = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.8,
  CAD: 1.35,
  AUD: 1.5,
  JPY: 150,
  INR: 85,
  BDT: 120,
  AED: 3.67,
  SGD: 1.35,
};

export function buildStarterStorePayload(params: {
  brandName: string;
  tagline: string;
  stylePreset: StylePreset;
  category: string;
  currency: CurrencyCode;
}): GeneratedStorePayload {
  const brand = params.brandName.trim() || 'My Brand';
  const cat = params.category.trim() || 'Signature Collection';
  const scale = CURRENCY_PRICE_SCALE[params.currency] || 1;
  const roundPrice = (usd: number) => {
    const raw = usd * scale;
    if (scale >= 50) return Math.round(raw / 50) * 50;
    return Math.max(5, Math.round(raw));
  };

  const prefix = brand
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 3)
    .padEnd(3, 'X');

  const categories = [
    cat.slice(0, 40),
    'New Arrivals',
    'Everyday Essentials',
    'Limited Editions',
  ];

  const templates = [
    {
      name: `${brand} Signature Edition`,
      desc: `Crafted centerpiece designed for daily use in our ${cat.toLowerCase()} line.`,
      usd: 48,
      compareUsd: 62,
      stock: 32,
      category: categories[0],
      variants: 'Standard, Deluxe',
      featured: true,
      badgeText: 'Bestseller',
      img: STUDIO_IMAGE_GALLERY[0].url,
    },
    {
      name: `${cat.split(' ')[0] || 'Studio'} Essential Kit`,
      desc: `Balanced everyday set paired cleanly with your ${brand} collection.`,
      usd: 64,
      compareUsd: 80,
      stock: 24,
      category: categories[0],
      variants: 'Classic, Matte Black',
      featured: true,
      badgeText: 'New Arrival',
      img: STUDIO_IMAGE_GALLERY[1].url,
    },
    {
      name: 'Everyday Carry Bundle',
      desc: `Lightweight, durable daily carry finished with reinforced stitching and hardware.`,
      usd: 38,
      compareUsd: 0,
      stock: 45,
      category: categories[2],
      variants: 'S, M, L',
      featured: true,
      badgeText: '',
      img: STUDIO_IMAGE_GALLERY[2].url,
    },
    {
      name: 'Botanical Daily Reserve',
      desc: `Small-batch formulation bottled for smooth, consistent performance every day.`,
      usd: 42,
      compareUsd: 54,
      stock: 28,
      category: categories[1],
      variants: '50ml, 100ml',
      featured: false,
      badgeText: 'Limited',
      img: STUDIO_IMAGE_GALLERY[3].url,
    },
    {
      name: `${brand} Artisanal Set`,
      desc: `Tactile starter pieces selected to anchor your core ${cat.toLowerCase()} setup.`,
      usd: 75,
      compareUsd: 95,
      stock: 18,
      category: categories[1],
      variants: 'Natural, Charcoal',
      featured: false,
      badgeText: '',
      img: STUDIO_IMAGE_GALLERY[4].url,
    },
    {
      name: 'Atelier Table Piece',
      desc: `Clean architectural proportions crafted for lasting shelf and countertop presence.`,
      usd: 56,
      compareUsd: 0,
      stock: 22,
      category: categories[2],
      variants: 'Sand, Obsidian',
      featured: false,
      badgeText: '',
      img: STUDIO_IMAGE_GALLERY[5].url,
    },
    {
      name: 'Precision Desk Release',
      desc: `Refined flagship release built with tight tolerances and clean surface finish.`,
      usd: 88,
      compareUsd: 110,
      stock: 14,
      category: categories[3],
      variants: 'Slate, Silver',
      featured: false,
      badgeText: 'Limited',
      img: STUDIO_IMAGE_GALLERY[6].url,
    },
    {
      name: `${brand} Seasonal Drop`,
      desc: `Limited-run seasonal addition crafted to elevate your everyday routine.`,
      usd: 52,
      compareUsd: 68,
      stock: 30,
      category: categories[3],
      variants: 'Standard',
      featured: false,
      badgeText: 'New Arrival',
      img: STUDIO_IMAGE_GALLERY[7].url,
    },
  ];

  return {
    heroTitle: `${brand} · ${cat}`.slice(0, 140),
    heroSubtitle: (
      params.tagline.trim() || `Curated ${cat.toLowerCase()} essentials crafted for modern daily living.`
    ).slice(0, 320),
    heroCta: 'Shop Collection',
    heroImage: STYLE_PRESETS[params.stylePreset].defaultHeroImage,
    announcementText: 'Use code WELCOME10 for 10% off your first order.',
    brandStoryHeadline: `Designed by ${brand}`.slice(0, 140),
    brandStoryBody: `${brand} focuses on reliable quality, clean materials, and thoughtful ${cat.toLowerCase()}. Every product is ready for fast dispatch with full order tracking.`,
    categories,
    products: templates.map((t, idx) => ({
      name: t.name.slice(0, 120),
      description: t.desc,
      price: roundPrice(t.usd),
      compareAtPrice: t.compareUsd > 0 ? roundPrice(t.compareUsd) : 0,
      stock: t.stock,
      sku: `${prefix}-${101 + idx}`,
      category: t.category,
      variants: t.variants,
      featured: t.featured,
      badgeText: t.badgeText,
      imageUrl: t.img,
    })),
  };
}

