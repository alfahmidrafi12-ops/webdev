import { CurrencyCode, StylePreset } from '../types/commerce';

export interface StyleThemeConfig {
  id: StylePreset;
  label: string;
  subtitle: string;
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
  defaultAccent: string;
  isDark: boolean;
  defaultHeroImage: string;
}

export const STYLE_PRESETS: Record<StylePreset, StyleThemeConfig> = {
  'Minimal Luxe': {
    id: 'Minimal Luxe',
    label: 'Minimal Luxe',
    subtitle: 'Warm travertine canvas & serif editorial typography',
    pageBg: 'bg-[#FAF9F6]',
    surfaceBg: 'bg-[#F2EFE9]',
    cardBg: 'bg-white',
    textPrimary: 'text-[#181715]',
    textMuted: 'text-[#6B665E]',
    border: 'border-[#E6E2D8]',
    headingClass: 'font-serif-editorial tracking-tight',
    bodyClass: 'font-sans',
    radiusCard: 'rounded-sm',
    radiusButton: 'rounded-none',
    defaultAccent: '#181715',
    isDark: false,
    defaultHeroImage: '/src/assets/images/hero_minimal_luxe_1796050236948.jpg',
  },
  'Cyber Tech': {
    id: 'Cyber Tech',
    label: 'Cyber Tech',
    subtitle: 'Precision dark slate, crisp grid lines & tabular specs',
    pageBg: 'bg-[#0B0F17]',
    surfaceBg: 'bg-[#121824]',
    cardBg: 'bg-[#151C2A]',
    textPrimary: 'text-[#F1F5F9]',
    textMuted: 'text-[#94A3B8]',
    border: 'border-[#232D3F]',
    headingClass: 'font-outfit tracking-tight',
    bodyClass: 'font-sans',
    radiusCard: 'rounded-lg',
    radiusButton: 'rounded-md',
    defaultAccent: '#0EA5E9',
    isDark: true,
    defaultHeroImage: '/src/assets/images/hero_cyber_tech_1796050236676.jpg',
  },
  'Warm Organic': {
    id: 'Warm Organic',
    label: 'Warm Organic',
    subtitle: 'Sunlit natural linen, olive tones & artisanal warmth',
    pageBg: 'bg-[#F7F4ED]',
    surfaceBg: 'bg-[#EDE8DC]',
    cardBg: 'bg-[#FCFBF8]',
    textPrimary: 'text-[#28241E]',
    textMuted: 'text-[#6E675C]',
    border: 'border-[#DFD8C8]',
    headingClass: 'font-serif-editorial',
    bodyClass: 'font-sans',
    radiusCard: 'rounded-xl',
    radiusButton: 'rounded-lg',
    defaultAccent: '#4A5D3F',
    isDark: false,
    defaultHeroImage: '/src/assets/images/hero_warm_organic_1796050236803.jpg',
  },
  'Street Bold': {
    id: 'Street Bold',
    label: 'Street Bold',
    subtitle: 'High-contrast architectural concrete & geometric impact',
    pageBg: 'bg-[#F4F4F5]',
    surfaceBg: 'bg-[#E4E4E7]',
    cardBg: 'bg-white',
    textPrimary: 'text-[#09090B]',
    textMuted: 'text-[#52525B]',
    border: 'border-[#D4D4D8]',
    headingClass: 'font-outfit font-bold tracking-tight',
    bodyClass: 'font-sans',
    radiusCard: 'rounded-none',
    radiusButton: 'rounded-none',
    defaultAccent: '#DC2626',
    isDark: false,
    defaultHeroImage: '/src/assets/images/hero_street_bold_1796095325152.jpg',
  },
  'Pastel Boutique': {
    id: 'Pastel Boutique',
    label: 'Pastel Boutique',
    subtitle: 'Soft alabaster blush, delicate borders & graceful spacing',
    pageBg: 'bg-[#FDF9F8]',
    surfaceBg: 'bg-[#F7ECEA]',
    cardBg: 'bg-white',
    textPrimary: 'text-[#2D2225]',
    textMuted: 'text-[#7A686D]',
    border: 'border-[#EEDBDA]',
    headingClass: 'font-serif-editorial',
    bodyClass: 'font-sans',
    radiusCard: 'rounded-2xl',
    radiusButton: 'rounded-xl',
    defaultAccent: '#9D4E5D',
    isDark: false,
    defaultHeroImage: '/src/assets/images/hero_pastel_boutique_1796095326082.jpg',
  },
};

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
