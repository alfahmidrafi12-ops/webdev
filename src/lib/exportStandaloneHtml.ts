import firebaseConfig from '../../firebase-applet-config.json';
import { ProductData, StoreData } from '../types/commerce';
import { getContrastTextColor } from './storePresets';

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonForScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

async function inlineImageAsset(url: string, maxWidth = 960): Promise<string> {
  if (!url) return '';
  if (url.startsWith('data:')) return url;

  try {
    const resolvedUrl =
      url.startsWith('/') && typeof window !== 'undefined'
        ? `${window.location.origin}${url}`
        : url;
    const response = await fetch(resolvedUrl);
    if (!response.ok) return url;
    const blob = await response.blob();

    return await new Promise<string>((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      const objectUrl = URL.createObjectURL(blob);

      img.onload = () => {
        try {
          const scale = img.width > maxWidth ? maxWidth / img.width : 1;
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            URL.revokeObjectURL(objectUrl);
            resolve(url);
            return;
          }
          ctx.drawImage(img, 0, 0, w, h);
          const dataUri = canvas.toDataURL('image/jpeg', 0.82);
          URL.revokeObjectURL(objectUrl);
          resolve(dataUri);
        } catch {
          URL.revokeObjectURL(objectUrl);
          resolve(url);
        }
      };

      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        resolve(url);
      };

      img.src = objectUrl;
    });
  } catch {
    return url;
  }
}

interface PresetPalette {
  pageBg: string;
  surfaceBg: string;
  cardBg: string;
  textPrimary: string;
  textMuted: string;
  border: string;
  radius: string;
  btnRadius: string;
  headingFont: string;
  bodyFont: string;
  isDark: boolean;
}

function getStandalonePalette(
  stylePreset: StoreData['stylePreset'],
  fontPair?: StoreData['fontPair']
): PresetPalette {
  const fontLookup: Record<string, { heading: string; body: string }> = {
    Couture: { heading: "'Cormorant Garamond', Georgia, serif", body: "'Manrope', system-ui, sans-serif" },
    Editorial: { heading: "'Playfair Display', Georgia, serif", body: "'Lora', Georgia, serif" },
    Organic: { heading: "'Fraunces', Georgia, serif", body: "'DM Sans', system-ui, sans-serif" },
    Tech: { heading: "'Space Grotesk', system-ui, sans-serif", body: "'Manrope', system-ui, sans-serif" },
    Brutalist: { heading: "'Bebas Neue', Impact, sans-serif", body: "'Manrope', system-ui, sans-serif" },
    Modern: { heading: "'Syne', system-ui, sans-serif", body: "'Plus Jakarta Sans', system-ui, sans-serif" },
    Geometric: { heading: "'Outfit', system-ui, sans-serif", body: "'Plus Jakarta Sans', system-ui, sans-serif" },
    Monograph: { heading: "'Cormorant Garamond', Georgia, serif", body: "'Manrope', system-ui, sans-serif" },
  };
  const customFont = fontPair ? fontLookup[fontPair] : undefined;

  switch (stylePreset) {
    case 'Obsidian Noir':
      return {
        pageBg: '#08090C',
        surfaceBg: '#101218',
        cardBg: '#14171F',
        textPrimary: '#F6F3EC',
        textMuted: '#A39E93',
        border: '#272B36',
        radius: '4px',
        btnRadius: '2px',
        headingFont: customFont?.heading || "'Cormorant Garamond', Georgia, serif",
        bodyFont: customFont?.body || "'Manrope', system-ui, sans-serif",
        isDark: true,
      };
    case 'Nordic Studio':
      return {
        pageBg: '#F4F6F9',
        surfaceBg: '#E7EBF1',
        cardBg: '#FFFFFF',
        textPrimary: '#0F172A',
        textMuted: '#526075',
        border: '#DCE2EC',
        radius: '12px',
        btnRadius: '8px',
        headingFont: customFont?.heading || "'Outfit', system-ui, sans-serif",
        bodyFont: customFont?.body || "'Plus Jakarta Sans', system-ui, sans-serif",
        isDark: false,
      };
    case 'Cyber Tech':
      return {
        pageBg: '#090D16',
        surfaceBg: '#101726',
        cardBg: '#141C2E',
        textPrimary: '#F1F5F9',
        textMuted: '#94A3B8',
        border: '#253147',
        radius: '12px',
        btnRadius: '8px',
        headingFont: customFont?.heading || "'Space Grotesk', system-ui, sans-serif",
        bodyFont: customFont?.body || "'Manrope', system-ui, sans-serif",
        isDark: true,
      };
    case 'Warm Organic':
      return {
        pageBg: '#F7F3EA',
        surfaceBg: '#ECE5D7',
        cardBg: '#FDFBF7',
        textPrimary: '#28231C',
        textMuted: '#6E6659',
        border: '#DDD5C4',
        radius: '18px',
        btnRadius: '14px',
        headingFont: customFont?.heading || "'Fraunces', Georgia, serif",
        bodyFont: customFont?.body || "'DM Sans', system-ui, sans-serif",
        isDark: false,
      };
    case 'Matcha Kyoto':
      return {
        pageBg: '#F3F5EF',
        surfaceBg: '#E6ECDF',
        cardBg: '#FAFBF8',
        textPrimary: '#1D2920',
        textMuted: '#5A6B5D',
        border: '#D5DEC9',
        radius: '16px',
        btnRadius: '10px',
        headingFont: customFont?.heading || "'Fraunces', Georgia, serif",
        bodyFont: customFont?.body || "'DM Sans', system-ui, sans-serif",
        isDark: false,
      };
    case 'Street Bold':
      return {
        pageBg: '#F3F3F1',
        surfaceBg: '#E5E5E0',
        cardBg: '#FFFFFF',
        textPrimary: '#09090B',
        textMuted: '#52525B',
        border: 'rgba(24,24,27,0.2)',
        radius: '2px',
        btnRadius: '2px',
        headingFont: customFont?.heading || "'Bebas Neue', Impact, sans-serif",
        bodyFont: customFont?.body || "'Manrope', system-ui, sans-serif",
        isDark: false,
      };
    case 'Velvet Crimson':
      return {
        pageBg: '#140B0E',
        surfaceBg: '#1E1015',
        cardBg: '#26141A',
        textPrimary: '#FDF4F5',
        textMuted: '#C6A7AF',
        border: '#3E222B',
        radius: '10px',
        btnRadius: '4px',
        headingFont: customFont?.heading || "'Playfair Display', Georgia, serif",
        bodyFont: customFont?.body || "'Lora', Georgia, serif",
        isDark: true,
      };
    case 'Cobalt Bauhaus':
      return {
        pageBg: '#F5F6F8',
        surfaceBg: '#E8EBEF',
        cardBg: '#FFFFFF',
        textPrimary: '#0B1220',
        textMuted: '#4B5565',
        border: 'rgba(11,18,32,0.2)',
        radius: '2px',
        btnRadius: '2px',
        headingFont: customFont?.heading || "'Space Grotesk', system-ui, sans-serif",
        bodyFont: customFont?.body || "'Manrope', system-ui, sans-serif",
        isDark: false,
      };
    case 'Desert Terracotta':
      return {
        pageBg: '#FAF1E8',
        surfaceBg: '#F1E1D2',
        cardBg: '#FFFBF7',
        textPrimary: '#2C1B14',
        textMuted: '#785E52',
        border: '#E6CEBC',
        radius: '18px',
        btnRadius: '999px',
        headingFont: customFont?.heading || "'Playfair Display', Georgia, serif",
        bodyFont: customFont?.body || "'DM Sans', system-ui, sans-serif",
        isDark: false,
      };
    case 'Aurora Glass':
      return {
        pageBg: '#070B19',
        surfaceBg: '#0E152B',
        cardBg: '#131C38',
        textPrimary: '#F4F6FF',
        textMuted: '#9CA8CC',
        border: '#273561',
        radius: '18px',
        btnRadius: '999px',
        headingFont: customFont?.heading || "'Syne', system-ui, sans-serif",
        bodyFont: customFont?.body || "'Plus Jakarta Sans', system-ui, sans-serif",
        isDark: true,
      };
    case 'Pastel Boutique':
      return {
        pageBg: '#FDF8F7',
        surfaceBg: '#F7EAE8',
        cardBg: '#FFFFFF',
        textPrimary: '#2D2124',
        textMuted: '#7C676D',
        border: '#EED9D8',
        radius: '20px',
        btnRadius: '999px',
        headingFont: customFont?.heading || "'Playfair Display', Georgia, serif",
        bodyFont: customFont?.body || "'Manrope', system-ui, sans-serif",
        isDark: false,
      };
    case 'Minimal Luxe':
    default:
      return {
        pageBg: '#FAF8F4',
        surfaceBg: '#F1EDE5',
        cardBg: '#FFFFFF',
        textPrimary: '#161513',
        textMuted: '#6A645B',
        border: '#E5DFD3',
        radius: '4px',
        btnRadius: '2px',
        headingFont: customFont?.heading || "'Cormorant Garamond', Georgia, serif",
        bodyFont: customFont?.body || "'Manrope', system-ui, sans-serif",
        isDark: false,
      };
  }
}

export async function buildStandaloneStorefrontHtml(
  store: StoreData,
  products: ProductData[]
): Promise<string> {
  const activeProducts = products.filter((p) => p.active);

  const [inlinedHero, inlinedLogo, inlinedProducts] = await Promise.all([
    inlineImageAsset(store.heroImage, 1280),
    store.logoType === 'image' && store.logoUrl ? inlineImageAsset(store.logoUrl, 240) : Promise.resolve(''),
    Promise.all(
      activeProducts.map(async (p) => ({
        id: p.id,
        name: p.name,
        description: p.description,
        imageUrl: await inlineImageAsset(p.imageUrl, 760),
        rawImageUrl: p.imageUrl,
        price: Number(p.price) || 0,
        compareAtPrice: Number(p.compareAtPrice) || 0,
        stock: Number(p.stock) || 0,
        sku: p.sku,
        category: p.category,
        variants: p.variants || 'Standard',
        featured: Boolean(p.featured),
        badgeText: p.badgeText || '',
      }))
    ),
  ]);

  const palette = getStandalonePalette(store.stylePreset, store.fontPair);
  const accentText = getContrastTextColor(store.accentColor);
  const freeShippingThreshold =
    store.currency === 'JPY'
      ? 12000
      : store.currency === 'INR' || store.currency === 'BDT'
        ? 4500
        : 95;

  const initialPayload = {
    store: {
      id: store.id,
      slug: store.slug,
      ownerId: store.ownerId,
      brandName: store.brandName,
      tagline: store.tagline,
      logoType: store.logoType,
      logoUrl: inlinedLogo || store.logoUrl,
      accentColor: store.accentColor,
      accentText,
      stylePreset: store.stylePreset,
      category: store.category,
      currency: store.currency,
      features: store.features,
      whatsappNumber: store.whatsappNumber || '',
      heroTitle: store.heroTitle,
      heroSubtitle: store.heroSubtitle,
      heroCta: store.heroCta || 'Shop Collection',
      heroImage: inlinedHero || store.heroImage,
      brandStoryHeadline: store.brandStoryHeadline,
      brandStoryBody: store.brandStoryBody,
      announcementText: store.announcementText,
      categories: store.categories,
      freeShippingThreshold,
    },
    products: inlinedProducts,
    firebaseConfig: {
      apiKey: firebaseConfig.apiKey,
      projectId: firebaseConfig.projectId,
      appId: firebaseConfig.appId,
      firestoreDatabaseId: firebaseConfig.firestoreDatabaseId,
    },
  };

  const brandSafe = escapeHtml(store.brandName);
  const taglineSafe = escapeHtml(store.tagline);

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${brandSafe} — ${taglineSafe}</title>
  <meta name="description" content="${taglineSafe}" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500&family=DM+Sans:wght@400;500;700&family=Fraunces:opsz,wght@9..144,500..700&family=JetBrains+Mono:wght@400;500&family=Lora:wght@400;500;600&family=Manrope:wght@400;500;600;700&family=Playfair+Display:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&family=Syne:wght@600;700&display=swap" rel="stylesheet" />
  <style>
    :root {
      --bg: ${palette.pageBg};
      --surface: ${palette.surfaceBg};
      --card: ${palette.cardBg};
      --text: ${palette.textPrimary};
      --muted: ${palette.textMuted};
      --border: ${palette.border};
      --accent: ${store.accentColor};
      --accent-text: ${accentText};
      --radius: ${palette.radius};
      --btn-radius: ${palette.btnRadius};
      --font-head: ${palette.headingFont};
      --font-body: ${palette.bodyFont};
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html { scroll-behavior: smooth; }
    body {
      background: var(--bg);
      color: var(--text);
      font-family: var(--font-body);
      line-height: 1.5;
      -webkit-font-smoothing: antialiased;
    }
    img { display: block; max-width: 100%; }
    button, input, select { font: inherit; color: inherit; }
    .container { max-width: 1240px; margin: 0 auto; padding: 0 20px; }
    .heading { font-family: var(--font-head); letter-spacing: -0.02em; }
    .mono { font-family: 'JetBrains Mono', monospace; font-variant-numeric: tabular-nums; }
    .announcement {
      background: var(--accent);
      color: var(--accent-text);
      text-align: center;
      padding: 8px 16px;
      font-size: 12px;
      font-weight: 500;
    }
    header {
      position: sticky;
      top: 0;
      z-index: 40;
      background: color-mix(in srgb, var(--bg) 92%, transparent);
      backdrop-filter: blur(12px);
      border-bottom: 1px solid var(--border);
    }
    .nav-bar {
      height: 64px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }
    .brand-link {
      display: flex;
      align-items: center;
      gap: 10px;
      text-decoration: none;
      color: var(--text);
      font-weight: 600;
      font-size: 18px;
    }
    .brand-badge {
      width: 34px;
      height: 34px;
      border-radius: 10px;
      background: var(--accent);
      color: var(--accent-text);
      display: grid;
      place-items: center;
      font-weight: 700;
      font-size: 14px;
      overflow: hidden;
      flex-shrink: 0;
    }
    .brand-badge img { width: 100%; height: 100%; object-fit: cover; }
    .nav-links { display: flex; gap: 24px; font-size: 13px; color: var(--muted); }
    .nav-links a { text-decoration: none; color: inherit; }
    .nav-links a:hover { color: var(--text); }
    .nav-actions { display: flex; align-items: center; gap: 10px; }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      min-height: 40px;
      padding: 8px 16px;
      border-radius: var(--btn-radius);
      border: 1px solid var(--border);
      background: var(--card);
      cursor: pointer;
      font-size: 13px;
      font-weight: 600;
      transition: transform 0.16s ease, opacity 0.16s ease;
    }
    .btn:hover { opacity: 0.9; }
    .btn:active { transform: scale(0.98); }
    .btn-accent {
      background: var(--accent);
      color: var(--accent-text);
      border-color: transparent;
    }
    .hero {
      padding: 40px 0 32px;
      border-bottom: 1px solid var(--border);
    }
    .hero-grid {
      display: grid;
      grid-template-columns: 1.05fr 0.95fr;
      gap: 36px;
      align-items: center;
    }
    .hero h1 {
      font-family: var(--font-head);
      font-size: clamp(2.2rem, 5vw, 3.8rem);
      line-height: 1.05;
      margin-bottom: 14px;
    }
    .hero p { color: var(--muted); font-size: 15px; max-width: 520px; margin-bottom: 24px; }
    .hero-media {
      border-radius: var(--radius);
      overflow: hidden;
      border: 1px solid var(--border);
      aspect-ratio: 4/3;
      background: var(--surface);
    }
    .hero-media img { width: 100%; height: 100%; object-fit: cover; }
    .marquee-wrap {
      overflow: hidden;
      border-bottom: 1px solid var(--border);
      background: var(--surface);
      padding: 10px 0;
      white-space: nowrap;
      font-size: 11px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: var(--muted);
    }
    .marquee-track {
      display: inline-flex;
      gap: 40px;
      animation: marquee 28s linear infinite;
    }
    @keyframes marquee { from { transform: translateX(0); } to { transform: translateX(-50%); } }
    .section { padding: 48px 0; }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 24px;
    }
    .pills { display: flex; flex-wrap: wrap; gap: 8px; }
    .pill {
      padding: 7px 14px;
      border-radius: 999px;
      border: 1px solid var(--border);
      background: var(--card);
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
    }
    .pill.active {
      background: var(--accent);
      color: var(--accent-text);
      border-color: transparent;
    }
    .controls { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
    .input {
      min-height: 38px;
      padding: 7px 12px;
      border: 1px solid var(--border);
      border-radius: var(--btn-radius);
      background: var(--card);
      font-size: 13px;
      outline: none;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
      gap: 22px;
    }
    .card {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      overflow: hidden;
      display: flex;
      flex-direction: column;
      transition: transform 0.2s ease, box-shadow 0.2s ease;
    }
    .card:hover { transform: translateY(-3px); box-shadow: 0 12px 28px rgba(0,0,0,0.08); }
    .card-img { aspect-ratio: 4/3; overflow: hidden; background: var(--surface); position: relative; cursor: pointer; }
    .card-img img { width: 100%; height: 100%; object-fit: cover; transition: transform 0.35s ease; }
    .card:hover .card-img img { transform: scale(1.04); }
    .badge {
      position: absolute;
      top: 10px;
      left: 10px;
      padding: 3px 9px;
      border-radius: 6px;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      background: var(--accent);
      color: var(--accent-text);
    }
    .card-body { padding: 16px; display: flex; flex-direction: column; flex: 1; gap: 8px; }
    .card-cat { font-size: 11px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.08em; }
    .card-title { font-size: 15px; font-weight: 600; cursor: pointer; }
    .card-desc { font-size: 12px; color: var(--muted); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; flex: 1; }
    .card-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding-top: 8px; border-top: 1px solid var(--border); }
    .price { font-size: 15px; font-weight: 700; }
    .compare { font-size: 12px; color: var(--muted); text-decoration: line-through; margin-left: 6px; }
    .story {
      background: var(--surface);
      border-top: 1px solid var(--border);
      border-bottom: 1px solid var(--border);
      padding: 48px 0;
    }
    .story-inner { max-width: 720px; margin: 0 auto; text-align: center; }
    .story-inner h2 { font-family: var(--font-head); font-size: 2rem; margin-bottom: 12px; }
    .story-inner p { color: var(--muted); font-size: 15px; }
    footer { padding: 40px 0; font-size: 12px; color: var(--muted); border-top: 1px solid var(--border); }
    .footer-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 24px; margin-bottom: 24px; }
    .footer-title { font-weight: 700; color: var(--text); margin-bottom: 10px; text-transform: uppercase; font-size: 11px; letter-spacing: 0.08em; }
    .backdrop {
      position: fixed;
      inset: 0;
      z-index: 60;
      background: rgba(0,0,0,0.55);
      backdrop-filter: blur(3px);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }
    .backdrop.open { display: flex; }
    .backdrop.drawer { justify-content: flex-end; padding: 0; }
    .modal {
      background: var(--card);
      color: var(--text);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      max-width: 760px;
      width: 100%;
      max-height: 92vh;
      overflow-y: auto;
      padding: 24px;
    }
    .drawer-panel {
      background: var(--card);
      color: var(--text);
      border-left: 1px solid var(--border);
      width: 100%;
      max-width: 440px;
      height: 100%;
      display: flex;
      flex-direction: column;
    }
    .drawer-head { padding: 16px 20px; border-bottom: 1px solid var(--border); display: flex; justify-content: space-between; align-items: center; }
    .drawer-body { padding: 20px; flex: 1; overflow-y: auto; }
    .drawer-foot { padding: 16px 20px; border-top: 1px solid var(--border); }
    .progress-bar { height: 6px; background: var(--border); border-radius: 999px; overflow: hidden; margin-top: 6px; }
    .progress-fill { height: 100%; background: var(--accent); transition: width 0.25s ease; }
    .field { margin-bottom: 12px; }
    .field label { display: block; font-size: 11px; color: var(--muted); margin-bottom: 4px; font-weight: 600; }
    .field input { width: 100%; min-height: 38px; padding: 7px 10px; border: 1px solid var(--border); border-radius: var(--btn-radius); background: var(--bg); font-size: 13px; }
    .row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    @media (max-width: 780px) {
      .hero-grid { grid-template-columns: 1fr; }
      .nav-links { display: none; }
      .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
      .card-body { padding: 12px; gap: 6px; }
      .card-title { font-size: 13px; }
      .card-desc { display: none; }
      .card-foot { flex-direction: column; align-items: stretch; gap: 8px; }
      .card-foot .btn { width: 100%; font-size: 11px; min-height: 36px; padding: 6px 10px; }
    }
  </style>
</head>
<body>
  <div id="announcement" class="announcement"></div>
  <header>
    <div class="container nav-bar">
      <a href="#top" class="brand-link">
        <span class="brand-badge" id="brandBadge"></span>
        <span class="heading" id="brandName"></span>
      </a>
      <nav class="nav-links">
        <a href="#catalog">Shop All</a>
        <a href="#story">Our Story</a>
        <a href="#footer">Policies</a>
      </nav>
      <div class="nav-actions">
        <button type="button" class="btn" id="trackOpenBtn">Track Order</button>
        <button type="button" class="btn btn-accent" id="bagOpenBtn">Bag (<span id="bagCount">0</span>)</button>
      </div>
    </div>
  </header>

  <main id="top">
    <section class="hero">
      <div class="container hero-grid">
        <div>
          <p class="mono" style="font-size:11px;text-transform:uppercase;letter-spacing:0.14em;color:var(--muted);margin-bottom:10px;" id="heroKicker"></p>
          <h1 id="heroTitle"></h1>
          <p id="heroSubtitle"></p>
          <div style="display:flex;flex-wrap:wrap;gap:12px;">
            <a href="#catalog" class="btn btn-accent" style="text-decoration:none;padding:12px 24px;" id="heroCta"></a>
            <a href="#story" class="btn" style="text-decoration:none;padding:12px 20px;">Brand Story</a>
          </div>
        </div>
        <div class="hero-media">
          <img id="heroImg" alt="${brandSafe}" />
        </div>
      </div>
    </section>

    <div class="marquee-wrap">
      <div class="marquee-track" id="marqueeTrack"></div>
    </div>

    <section class="section" id="catalog">
      <div class="container">
        <div class="toolbar">
          <div class="pills" id="categoryPills"></div>
          <div class="controls">
            <input type="search" id="searchInput" class="input" placeholder="Search products..." />
            <select id="sortSelect" class="input">
              <option value="featured">Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </div>
        </div>
        <div class="grid" id="productGrid"></div>
      </div>
    </section>

    <section class="story" id="story">
      <div class="container story-inner">
        <p class="mono" style="font-size:11px;text-transform:uppercase;letter-spacing:0.16em;color:var(--muted);margin-bottom:8px;">Our Philosophy</p>
        <h2 id="storyHeadline"></h2>
        <p id="storyBody"></p>
      </div>
    </section>
  </main>

  <footer id="footer">
    <div class="container">
      <div class="footer-grid">
        <div>
          <div class="footer-title" id="footerBrand"></div>
          <p id="footerTagline"></p>
        </div>
        <div>
          <div class="footer-title">Customer Care</div>
          <p>24-48h Dispatched Orders · 14-Day Return Guarantee</p>
          <p id="waFooterLine" style="margin-top:6px;"></p>
        </div>
        <div>
          <div class="footer-title">Checkout &amp; Payment</div>
          <p>Express Checkout · Major Cards · Cash on Delivery</p>
        </div>
      </div>
      <div style="border-top:1px solid var(--border);padding-top:16px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;">
        <span id="copyrightLine"></span>
        <span>Independent Storefront</span>
      </div>
    </div>
  </footer>

  <!-- Product Detail Modal -->
  <div class="backdrop" id="pdpModal">
    <div class="modal" id="pdpContent"></div>
  </div>

  <!-- Order Tracking Modal -->
  <div class="backdrop" id="trackModal">
    <div class="modal" style="max-width:460px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <h3 class="heading" style="font-size:20px;">Track Your Order</h3>
        <button type="button" class="btn" style="min-height:32px;padding:4px 10px;" onclick="closeTrackModal()">Close</button>
      </div>
      <form id="trackForm" style="display:flex;gap:8px;margin-bottom:14px;">
        <input type="text" id="trackCodeInput" class="input mono" style="flex:1;text-transform:uppercase;" placeholder="ORD-4821" required />
        <button type="submit" class="btn btn-accent">Check</button>
      </form>
      <div id="trackResult" style="font-size:13px;color:var(--muted);">Enter your order confirmation code above.</div>
    </div>
  </div>

  <!-- Slide-Over Shopping Bag & Checkout Drawer -->
  <div class="backdrop drawer" id="bagDrawer">
    <div class="drawer-panel">
      <div class="drawer-head">
        <strong id="drawerTitle">Shopping Bag</strong>
        <button type="button" class="btn" style="min-height:32px;padding:4px 10px;" onclick="closeBag()">Close</button>
      </div>
      <div id="shippingBarWrap" style="padding:12px 20px;background:var(--surface);border-bottom:1px solid var(--border);font-size:12px;"></div>
      <div class="drawer-body" id="drawerBody"></div>
      <div class="drawer-foot" id="drawerFoot"></div>
    </div>
  </div>

  <script id="store-bootstrap" type="application/json">${safeJsonForScript(initialPayload)}</script>

  <script type="module">
    const boot = JSON.parse(document.getElementById('store-bootstrap').textContent);
    let store = boot.store;
    let products = boot.products || [];
    let activeCategory = 'All';
    let searchQuery = '';
    let sortMode = 'featured';
    let cart = [];
    let step = 'bag'; // 'bag' | 'checkout' | 'confirmed'
    let shippingSpeed = 'standard';
    let appliedCoupon = null;
    let confirmedOrder = null;
    let firestoreApi = null;
    let db = null;

    const CURRENCY_SYM = { USD:'$', EUR:'€', GBP:'£', CAD:'CA$', AUD:'A$', JPY:'¥', INR:'₹', BDT:'৳', AED:'AED ', SGD:'S$' };
    function fmt(amount) {
      const sym = CURRENCY_SYM[store.currency] || (store.currency + ' ');
      const n = Number(amount || 0);
      return store.currency === 'JPY' ? sym + Math.round(n).toLocaleString() : sym + n.toFixed(2);
    }

    function esc(s) {
      return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }

    // Try loading persisted cart
    try {
      const saved = localStorage.getItem('karto_standalone_cart_' + store.id);
      if (saved) cart = JSON.parse(saved);
    } catch {}

    function saveCart() {
      try { localStorage.setItem('karto_standalone_cart_' + store.id, JSON.stringify(cart)); } catch {}
    }

    // Connect live Firestore for real-time catalog & direct order submission when served online
    async function initLiveFirestore() {
      if (location.protocol === 'file:') return;
      try {
        const appMod = await import('https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js');
        const fsMod = await import('https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js');
        const app = appMod.initializeApp(boot.firebaseConfig);
        db = fsMod.getFirestore(app, boot.firebaseConfig.firestoreDatabaseId);
        firestoreApi = fsMod;

        // Sync published store metadata & active products live
        const storeSnap = await fsMod.getDoc(fsMod.doc(db, 'stores', store.id));
        if (storeSnap.exists()) {
          const liveStore = storeSnap.data();
          if (liveStore.published) {
            store = {
              ...store,
              brandName: liveStore.brandName || store.brandName,
              tagline: liveStore.tagline || store.tagline,
              heroTitle: liveStore.heroTitle || store.heroTitle,
              heroSubtitle: liveStore.heroSubtitle || store.heroSubtitle,
              heroCta: liveStore.heroCta || store.heroCta,
              announcementText: liveStore.announcementText || store.announcementText,
              brandStoryHeadline: liveStore.brandStoryHeadline || store.brandStoryHeadline,
              brandStoryBody: liveStore.brandStoryBody || store.brandStoryBody,
              categories: liveStore.categories || store.categories,
              whatsappNumber: liveStore.whatsappNumber ?? store.whatsappNumber,
              features: liveStore.features || store.features,
              currency: liveStore.currency || store.currency,
            };
            renderStaticHeader();
          }
        }

        const prodQuery = fsMod.query(
          fsMod.collection(db, 'stores', store.id, 'products'),
          fsMod.where('active', '==', true)
        );
        const prodSnap = await fsMod.getDocs(prodQuery);
        if (!prodSnap.empty) {
          const bakedById = new Map(products.map(p => [p.id, p.imageUrl]));
          products = prodSnap.docs.map(d => {
            const p = d.data();
            const img = (p.imageUrl && p.imageUrl.startsWith('http') || (p.imageUrl && p.imageUrl.startsWith('data:')))
              ? p.imageUrl
              : (bakedById.get(p.id) || p.imageUrl);
            return { ...p, imageUrl: img };
          });
          renderCategories();
          renderProducts();
        }
      } catch (e) {
        console.warn('Standalone fallback catalog mode active:', e);
      }
    }

    function renderStaticHeader() {
      document.title = store.brandName + ' — ' + store.tagline;
      const ann = document.getElementById('announcement');
      if (store.features?.flashSaleBanner) {
        ann.textContent = store.announcementText || 'Limited Release · Use Code WELCOME10 for 10% Off';
      } else {
        ann.textContent = 'Complimentary shipping over ' + fmt(store.freeShippingThreshold) + ' · Code WELCOME10';
      }
      const badge = document.getElementById('brandBadge');
      if (store.logoType === 'image' && store.logoUrl) {
        badge.innerHTML = '<img src="' + esc(store.logoUrl) + '" alt="' + esc(store.brandName) + '"/>';
      } else {
        badge.textContent = (store.brandName || 'S').slice(0, 1).toUpperCase();
      }
      document.getElementById('brandName').textContent = store.brandName;
      document.getElementById('heroKicker').textContent = store.stylePreset + ' · ' + store.category;
      document.getElementById('heroTitle').textContent = store.heroTitle;
      document.getElementById('heroSubtitle').textContent = store.heroSubtitle;
      document.getElementById('heroCta').textContent = store.heroCta || 'Shop Collection';
      document.getElementById('heroImg').src = store.heroImage;
      document.getElementById('storyHeadline').textContent = store.brandStoryHeadline;
      document.getElementById('storyBody').textContent = store.brandStoryBody;
      document.getElementById('footerBrand').textContent = store.brandName;
      document.getElementById('footerTagline').textContent = store.tagline;
      document.getElementById('copyrightLine').textContent = '© ' + new Date().getFullYear() + ' ' + store.brandName + '. All rights reserved.';

      const waEl = document.getElementById('waFooterLine');
      if (store.features?.whatsappSupport && store.whatsappNumber) {
        const cleanWa = store.whatsappNumber.replace(/[^0-9]/g, '');
        waEl.innerHTML = '<a href="https://wa.me/' + cleanWa + '" target="_blank" rel="noopener noreferrer" style="color:var(--text);font-weight:600;">Chat on WhatsApp Support ↗</a>';
      } else {
        waEl.textContent = '';
      }

      const items = [store.brandName, store.category, 'Use Code WELCOME10 · 10% Off', 'Express Delivery Available', ...(store.categories || [])];
      const trackHtml = [...items, ...items].map(x => '<span>✦ ' + esc(x) + '</span>').join('');
      document.getElementById('marqueeTrack').innerHTML = trackHtml;
    }

    function renderCategories() {
      const cats = ['All', ...Array.from(new Set(products.map(p => p.category).filter(Boolean)))];
      const wrap = document.getElementById('categoryPills');
      wrap.innerHTML = cats.map(c =>
        '<button type="button" class="pill ' + (activeCategory === c ? 'active' : '') + '" data-cat="' + esc(c) + '">' + esc(c) + '</button>'
      ).join('');
      wrap.querySelectorAll('button').forEach(btn => {
        btn.addEventListener('click', () => {
          activeCategory = btn.getAttribute('data-cat');
          renderCategories();
          renderProducts();
        });
      });
    }

    function renderProducts() {
      const q = searchQuery.trim().toLowerCase();
      let list = products.filter(p => {
        if (activeCategory !== 'All' && p.category !== activeCategory) return false;
        if (q && !p.name.toLowerCase().includes(q) && !p.description.toLowerCase().includes(q)) return false;
        return true;
      });
      if (sortMode === 'price-asc') list = [...list].sort((a,b) => a.price - b.price);
      else if (sortMode === 'price-desc') list = [...list].sort((a,b) => b.price - a.price);
      else list = [...list].sort((a,b) => Number(b.featured) - Number(a.featured));

      const grid = document.getElementById('productGrid');
      if (list.length === 0) {
        grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:48px;color:var(--muted);border:1px solid var(--border);border-radius:var(--radius);">No products match your filter.</div>';
        return;
      }

      grid.innerHTML = list.map(p => {
        const badge = p.badgeText || (p.compareAtPrice > p.price ? Math.round((1 - p.price / p.compareAtPrice) * 100) + '% Off' : '');
        return \`
          <article class="card">
            <div class="card-img" data-open="\${esc(p.id)}">
              <img src="\${esc(p.imageUrl)}" alt="\${esc(p.name)}" loading="lazy" />
              \${badge ? '<span class="badge">' + esc(badge) + '</span>' : ''}
            </div>
            <div class="card-body">
              <span class="card-cat">\${esc(p.category)}</span>
              <div class="card-title" data-open="\${esc(p.id)}">\${esc(p.name)}</div>
              <div class="card-desc">\${esc(p.description)}</div>
              <div class="card-foot">
                <div class="mono">
                  <span class="price">\${fmt(p.price)}</span>
                  \${p.compareAtPrice > p.price ? '<span class="compare">' + fmt(p.compareAtPrice) + '</span>' : ''}
                </div>
                <button type="button" class="btn btn-accent" style="min-height:34px;padding:6px 12px;font-size:12px;" \${p.stock <= 0 ? 'disabled' : ''} data-add="\${esc(p.id)}">
                  \${p.stock > 0 ? 'Add' : 'Sold Out'}
                </button>
              </div>
            </div>
          </article>
        \`;
      }).join('');

      grid.querySelectorAll('[data-open]').forEach(el => {
        el.addEventListener('click', () => openPdp(el.getAttribute('data-open')));
      });
      grid.querySelectorAll('[data-add]').forEach(el => {
        el.addEventListener('click', () => {
          const prod = products.find(p => p.id === el.getAttribute('data-add'));
          if (prod) addToCart(prod, 1);
        });
      });
    }

    function openPdp(productId) {
      const p = products.find(item => item.id === productId);
      if (!p) return;
      const variants = String(p.variants || '').split(',').map(v => v.trim()).filter(Boolean);
      let chosenVar = variants[0] || '';
      const modal = document.getElementById('pdpModal');
      const box = document.getElementById('pdpContent');
      box.innerHTML = \`
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:24px;align-items:start;">
          <div style="border-radius:var(--radius);overflow:hidden;border:1px solid var(--border);background:var(--surface);aspect-ratio:4/3;">
            <img src="\${esc(p.imageUrl)}" alt="\${esc(p.name)}" style="width:100%;height:100%;object-fit:cover;" />
          </div>
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
              <span class="mono" style="font-size:11px;color:var(--muted);text-transform:uppercase;">\${esc(p.category)} · \${esc(p.sku)}</span>
              <button type="button" class="btn" style="min-height:32px;padding:4px 10px;" id="closePdpBtn">Close</button>
            </div>
            <h2 class="heading" style="font-size:28px;margin-bottom:8px;">\${esc(p.name)}</h2>
            <div class="mono" style="font-size:18px;font-weight:700;margin-bottom:12px;">
              \${fmt(p.price)}
              \${p.compareAtPrice > p.price ? '<span class="compare">' + fmt(p.compareAtPrice) + '</span>' : ''}
            </div>
            <p style="font-size:14px;color:var(--muted);margin-bottom:16px;">\${esc(p.description)}</p>
            \${variants.length > 0 ? '<div style="margin-bottom:16px;"><div style="font-size:11px;font-weight:600;color:var(--muted);margin-bottom:6px;">OPTION</div><div class="pills" id="pdpVars">' + variants.map((v,i) => '<button type="button" class="pill ' + (i===0?'active':'') + '" data-var="' + esc(v) + '">' + esc(v) + '</button>').join('') + '</div></div>' : ''}
            <button type="button" class="btn btn-accent" style="width:100%;min-height:44px;" id="pdpAddBtn" \${p.stock <= 0 ? 'disabled' : ''}>\${p.stock > 0 ? 'Add to Shopping Bag' : 'Out of Stock'}</button>
          </div>
        </div>
      \`;
      modal.classList.add('open');
      box.querySelector('#closePdpBtn').onclick = () => modal.classList.remove('open');
      box.querySelectorAll('[data-var]').forEach(btn => {
        btn.onclick = () => {
          chosenVar = btn.getAttribute('data-var');
          box.querySelectorAll('[data-var]').forEach(b => b.classList.toggle('active', b === btn));
        };
      });
      box.querySelector('#pdpAddBtn').onclick = () => {
        addToCart(p, 1, chosenVar);
        modal.classList.remove('open');
        openBag();
      };
    }

    function updateBagCount() {
      const count = cart.reduce((s, i) => s + i.quantity, 0);
      document.getElementById('bagCount').textContent = String(count);
    }

    function addToCart(product, qty = 1, variant = '') {
      const v = variant || String(product.variants || '').split(',')[0]?.trim() || '';
      const key = product.id + '__' + v;
      const existing = cart.find(i => i.key === key);
      if (existing) existing.quantity = Math.min(product.stock || 99, existing.quantity + qty);
      else cart.push({ key, product, variant: v, quantity: qty });
      saveCart();
      updateBagCount();
      openBag();
    }

    window.openBag = function() {
      document.getElementById('bagDrawer').classList.add('open');
      renderDrawer();
    };
    window.closeBag = function() {
      document.getElementById('bagDrawer').classList.remove('open');
    };
    window.closeTrackModal = function() {
      document.getElementById('trackModal').classList.remove('open');
    };

    function calcTotals() {
      const subtotal = cart.reduce((s, i) => s + i.product.price * i.quantity, 0);
      let discount = 0;
      if (appliedCoupon && subtotal >= (appliedCoupon.minOrderAmount || 0)) {
        discount = appliedCoupon.discountType === 'percent'
          ? (subtotal * appliedCoupon.discountValue) / 100
          : appliedCoupon.discountValue;
        discount = Math.min(subtotal, Math.round(discount * 100) / 100);
      }
      const shipping = cart.length === 0 ? 0 : (shippingSpeed === 'express' ? 18 : (store.features?.freeShippingBar && subtotal >= store.freeShippingThreshold ? 0 : 8));
      return { subtotal, discount, shipping, total: Math.max(0, subtotal - discount + shipping) };
    }

    function renderDrawer() {
      const title = document.getElementById('drawerTitle');
      const bar = document.getElementById('shippingBarWrap');
      const body = document.getElementById('drawerBody');
      const foot = document.getElementById('drawerFoot');
      const { subtotal, discount, shipping, total } = calcTotals();

      if (step === 'confirmed' && confirmedOrder) {
        title.textContent = 'Order Confirmed';
        bar.style.display = 'none';
        const waNum = (store.whatsappNumber || '').replace(/[^0-9]/g, '');
        const waMsg = encodeURIComponent('Hi ' + store.brandName + ', I placed order ' + confirmedOrder.orderNumber + ' (' + fmt(confirmedOrder.total) + ')');
        body.innerHTML = \`
          <div style="border:1px solid var(--border);background:var(--surface);border-radius:var(--radius);padding:18px;margin-bottom:16px;">
            <div style="font-size:12px;color:#059669;font-weight:700;margin-bottom:4px;">ORDER CONFIRMED</div>
            <div class="heading" style="font-size:22px;margin-bottom:6px;">\${esc(confirmedOrder.orderNumber)}</div>
            <p style="font-size:12px;color:var(--muted);">Preparing dispatch for \${esc(confirmedOrder.customerName)} (\${esc(confirmedOrder.customerEmail)})</p>
            <div style="border-top:1px solid var(--border);margin-top:12px;padding-top:12px;font-size:13px;" class="mono">
              <div style="display:flex;justify-content:space-between;"><span>Total</span><strong>\${fmt(confirmedOrder.total)}</strong></div>
            </div>
          </div>
          \${waNum ? '<a href="https://wa.me/' + waNum + '?text=' + waMsg + '" target="_blank" rel="noopener noreferrer" class="btn" style="width:100%;text-decoration:none;margin-bottom:10px;">Confirm via WhatsApp ↗</a>' : ''}
          <button type="button" class="btn btn-accent" style="width:100%;" id="doneOrderBtn">Continue Shopping</button>
        \`;
        foot.innerHTML = '';
        body.querySelector('#doneOrderBtn').onclick = () => { step = 'bag'; closeBag(); };
        return;
      }

      if (cart.length === 0) {
        title.textContent = 'Shopping Bag (0)';
        bar.style.display = 'none';
        body.innerHTML = '<div style="text-align:center;padding:48px 16px;color:var(--muted);font-size:13px;">Your shopping bag is currently empty.</div>';
        foot.innerHTML = '';
        return;
      }

      bar.style.display = store.features?.freeShippingBar && step === 'bag' ? 'block' : 'none';
      if (bar.style.display === 'block') {
        const rem = Math.max(0, store.freeShippingThreshold - subtotal);
        const pct = Math.min(100, Math.round((subtotal / store.freeShippingThreshold) * 100));
        bar.innerHTML = (rem > 0 ? 'Add <strong>' + fmt(rem) + '</strong> more for complimentary shipping' : '<span style="color:#059669;font-weight:600;">Complimentary shipping unlocked</span>')
          + '<div class="progress-bar"><div class="progress-fill" style="width:' + pct + '%"></div></div>';
      }

      if (step === 'bag') {
        title.textContent = 'Shopping Bag (' + cart.reduce((s,i) => s + i.quantity, 0) + ')';
        body.innerHTML = cart.map((item, idx) => \`
          <div style="display:flex;gap:12px;padding-bottom:14px;margin-bottom:14px;border-bottom:1px solid var(--border);">
            <img src="\${esc(item.product.imageUrl)}" style="width:72px;height:60px;object-fit:cover;border-radius:8px;flex-shrink:0;" />
            <div style="flex:1;min-width:0;">
              <div style="font-size:13px;font-weight:600;">\${esc(item.product.name)}</div>
              \${item.variant ? '<div style="font-size:11px;color:var(--muted);">Option: ' + esc(item.variant) + '</div>' : ''}
              <div class="mono" style="font-size:12px;color:var(--muted);margin:3px 0 8px;">\${fmt(item.product.price)}</div>
              <div style="display:flex;align-items:center;gap:8px;">
                <button type="button" class="btn" style="min-height:28px;padding:2px 10px;" data-qty-minus="\${idx}">-</button>
                <span class="mono" style="font-size:12px;">\${item.quantity}</span>
                <button type="button" class="btn" style="min-height:28px;padding:2px 10px;" data-qty-plus="\${idx}">+</button>
              </div>
            </div>
          </div>
        \`).join('') + \`
          <form id="promoForm" style="display:flex;gap:8px;margin-top:8px;">
            <input type="text" id="promoCodeInput" class="input mono" style="flex:1;text-transform:uppercase;" placeholder="Promo code (try WELCOME10)" value="\${appliedCoupon ? esc(appliedCoupon.code) : ''}" />
            <button type="submit" class="btn">Apply</button>
          </form>
          <div id="promoMsg" style="font-size:11px;margin-top:6px;color:var(--muted);">\${appliedCoupon ? esc(appliedCoupon.code) + ' applied!' : ''}</div>
        \`;

        body.querySelectorAll('[data-qty-minus]').forEach(b => b.onclick = () => {
          const i = Number(b.getAttribute('data-qty-minus'));
          cart[i].quantity -= 1;
          if (cart[i].quantity <= 0) cart.splice(i, 1);
          saveCart(); updateBagCount(); renderDrawer();
        });
        body.querySelectorAll('[data-qty-plus]').forEach(b => b.onclick = () => {
          const i = Number(b.getAttribute('data-qty-plus'));
          cart[i].quantity = Math.min(99, cart[i].quantity + 1);
          saveCart(); updateBagCount(); renderDrawer();
        });
        body.querySelector('#promoForm').onsubmit = async (e) => {
          e.preventDefault();
          const code = body.querySelector('#promoCodeInput').value.trim().toUpperCase();
          if (!code) return;
          if (code === 'WELCOME10') {
            appliedCoupon = { code: 'WELCOME10', discountType: 'percent', discountValue: 10, minOrderAmount: 0 };
            renderDrawer();
            return;
          }
          if (db && firestoreApi) {
            try {
              const snap = await firestoreApi.getDoc(firestoreApi.doc(db, 'stores', store.id, 'coupons', code));
              if (snap.exists() && snap.data().active) {
                appliedCoupon = snap.data();
                renderDrawer();
                return;
              }
            } catch {}
          }
          body.querySelector('#promoMsg').textContent = 'Invalid or expired promo code.';
        };

        foot.innerHTML = \`
          <div class="mono" style="font-size:12px;margin-bottom:12px;display:flex;flex-direction:column;gap:4px;">
            <div style="display:flex;justify-content:space-between;"><span>Subtotal</span><span>\${fmt(subtotal)}</span></div>
            \${discount > 0 ? '<div style="display:flex;justify-content:space-between;color:#059669;"><span>Discount</span><span>-' + fmt(discount) + '</span></div>' : ''}
            <div style="display:flex;justify-content:space-between;"><span>Shipping</span><span>\${shipping === 0 ? 'Complimentary' : fmt(shipping)}</span></div>
            <div style="display:flex;justify-content:space-between;font-weight:700;font-size:14px;padding-top:6px;border-top:1px solid var(--border);"><span>Total</span><span>\${fmt(total)}</span></div>
          </div>
          <button type="button" class="btn btn-accent" style="width:100%;min-height:44px;" id="goCheckoutBtn">Proceed to Checkout</button>
        \`;
        foot.querySelector('#goCheckoutBtn').onclick = () => { step = 'checkout'; renderDrawer(); };
      } else if (step === 'checkout') {
        title.textContent = 'Delivery & Checkout';
        body.innerHTML = \`
          <form id="checkoutForm">
            <div class="field"><label>Full Name</label><input required id="cName" placeholder="Alex Mercer" /></div>
            <div class="row2">
              <div class="field"><label>Email</label><input type="email" required id="cEmail" placeholder="alex@example.com" /></div>
              <div class="field"><label>Phone</label><input required id="cPhone" placeholder="+1 415 555 0140" /></div>
            </div>
            <div class="field"><label>Street Address</label><input required minlength="4" id="cAddr" placeholder="420 Market Street, Apt 5B" /></div>
            <div class="row2">
              <div class="field"><label>City</label><input required id="cCity" placeholder="Dhaka / New York" /></div>
              <div class="field"><label>Postal Code</label><input required id="cZip" placeholder="1205" /></div>
            </div>
            <div class="field">
              <label>Shipping Method</label>
              <div style="display:flex;gap:8px;">
                <label style="flex:1;display:flex;gap:6px;align-items:center;border:1px solid var(--border);padding:8px;border-radius:8px;font-size:12px;cursor:pointer;">
                  <input type="radio" name="ship" value="standard" \${shippingSpeed==='standard'?'checked':''} /> Standard
                </label>
                <label style="flex:1;display:flex;gap:6px;align-items:center;border:1px solid var(--border);padding:8px;border-radius:8px;font-size:12px;cursor:pointer;">
                  <input type="radio" name="ship" value="express" \${shippingSpeed==='express'?'checked':''} /> Express (+\${fmt(18)})
                </label>
              </div>
            </div>
            <div class="field">
              <label>Payment</label>
              <select id="cPay" class="input" style="width:100%;">
                \${store.features?.expressCheckout ? '<option value="Express Checkout">Express Checkout</option>' : ''}
                <option value="Card">Card</option>
                <option value="Cash on Delivery">Cash on Delivery</option>
              </select>
            </div>
            <div class="field"><label>Notes (Optional)</label><input id="cNotes" placeholder="Gift wrap or delivery instructions" /></div>
            <div id="checkoutErr" style="color:#dc2626;font-size:12px;"></div>
          </form>
        \`;

        body.querySelectorAll('input[name="ship"]').forEach(r => r.onchange = () => {
          shippingSpeed = r.value;
          const next = calcTotals();
          foot.querySelector('#placeOrderBtn').textContent = 'Place Order · ' + fmt(next.total);
        });

        foot.innerHTML = \`
          <div style="display:flex;gap:8px;">
            <button type="button" class="btn" id="backBagBtn">Back</button>
            <button type="submit" form="checkoutForm" class="btn btn-accent" style="flex:1;min-height:44px;" id="placeOrderBtn">Place Order · \${fmt(total)}</button>
          </div>
        \`;
        foot.querySelector('#backBagBtn').onclick = () => { step = 'bag'; renderDrawer(); };
        body.querySelector('#checkoutForm').onsubmit = async (e) => {
          e.preventDefault();
          const btn = foot.querySelector('#placeOrderBtn');
          btn.disabled = true;
          btn.textContent = 'Submitting...';
          const orderNum = 'ORD-' + Math.floor(1000 + Math.random() * 9000);
          const { subtotal: sub, discount: disc, shipping: shipFee, total: grand } = calcTotals();
          const customerName = body.querySelector('#cName').value.trim();
          const customerEmail = body.querySelector('#cEmail').value.trim();
          const customerPhone = body.querySelector('#cPhone').value.trim();
          const shippingAddress = body.querySelector('#cAddr').value.trim();
          const city = body.querySelector('#cCity').value.trim();
          const postalCode = body.querySelector('#cZip').value.trim();
          const paymentMethod = body.querySelector('#cPay').value;
          const notes = body.querySelector('#cNotes').value.trim();

          try {
            if (db && firestoreApi) {
              const orderId = 'ord-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
              const batch = firestoreApi.writeBatch(db);
              const cleanItems = cart.map(c => ({
                productId: String(c.product.id).slice(0, 128),
                name: String(c.variant ? c.product.name + ' (' + c.variant + ')' : c.product.name).slice(0, 120),
                price: Number(c.product.price),
                quantity: Math.min(99, Math.max(1, Number(c.quantity))),
                sku: String(c.product.sku || '').slice(0, 60),
                imageUrl: String(c.product.rawImageUrl || '').slice(0, 290000),
              }));
              batch.set(firestoreApi.doc(db, 'stores', store.id, 'orders', orderId), {
                id: orderId,
                orderNumber: orderNum,
                storeId: store.id,
                ownerId: store.ownerId,
                customerName,
                customerEmail,
                customerPhone,
                shippingAddress,
                city,
                postalCode,
                paymentMethod,
                items: cleanItems,
                subtotal: sub,
                discountAmount: disc,
                promoCode: appliedCoupon ? appliedCoupon.code : '',
                shippingFee: shipFee,
                total: grand,
                currency: store.currency,
                status: 'Pending',
                notes: (shippingSpeed === 'express' ? '[Express] ' : '') + notes,
                createdAt: firestoreApi.serverTimestamp(),
                updatedAt: firestoreApi.serverTimestamp(),
              });
              batch.set(firestoreApi.doc(db, 'stores', store.id, 'orderStatus', orderNum), {
                id: orderNum,
                orderNumber: orderNum,
                storeId: store.id,
                ownerId: store.ownerId,
                status: 'Pending',
                itemCount: cleanItems.reduce((s, i) => s + i.quantity, 0),
                total: grand,
                currency: store.currency,
                updatedAt: firestoreApi.serverTimestamp(),
              });
              await batch.commit();
            }
            confirmedOrder = { orderNumber: orderNum, customerName, customerEmail, total: grand };
            cart = [];
            appliedCoupon = null;
            saveCart();
            updateBagCount();
            step = 'confirmed';
            renderDrawer();
          } catch (err) {
            body.querySelector('#checkoutErr').textContent = 'Could not submit order: ' + (err.message || err);
            btn.disabled = false;
            btn.textContent = 'Place Order · ' + fmt(grand);
          }
        };
      }
    }

    document.getElementById('searchInput').addEventListener('input', (e) => {
      searchQuery = e.target.value;
      renderProducts();
    });
    document.getElementById('sortSelect').addEventListener('change', (e) => {
      sortMode = e.target.value;
      renderProducts();
    });
    document.getElementById('bagOpenBtn').addEventListener('click', () => {
      step = 'bag';
      window.openBag();
    });
    document.getElementById('trackOpenBtn').addEventListener('click', () => {
      document.getElementById('trackModal').classList.add('open');
    });
    document.getElementById('trackForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = document.getElementById('trackCodeInput').value.trim().toUpperCase();
      const resBox = document.getElementById('trackResult');
      if (!db || !firestoreApi) {
        resBox.textContent = 'Live order tracking requires hosting this file over HTTP/HTTPS.';
        return;
      }
      resBox.textContent = 'Checking...';
      try {
        const snap = await firestoreApi.getDoc(firestoreApi.doc(db, 'stores', store.id, 'orderStatus', code));
        if (!snap.exists()) resBox.textContent = 'No order found for ' + code;
        else {
          const d = snap.data();
          resBox.innerHTML = '<strong>' + esc(d.orderNumber) + '</strong> · Status: <strong>' + esc(d.status) + '</strong> · Total: <span class="mono">' + fmt(d.total) + '</span>';
        }
      } catch {
        resBox.textContent = 'Could not look up order status.';
      }
    });

    renderStaticHeader();
    renderCategories();
    renderProducts();
    updateBagCount();
    initLiveFirestore();
  </script>
</body>
</html>`;
}

export async function downloadStandaloneStorefront(
  store: StoreData,
  products: ProductData[]
): Promise<void> {
  const html = await buildStandaloneStorefrontHtml(store, products);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'index.html';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
