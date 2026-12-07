import firebaseConfig from '../../firebase-applet-config.json';
import { ProductData, StoreArchitecture, StoreData } from '../types/commerce';
import { getContrastTextColor, resolveStoreTheme } from './storePresets';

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
        border: '#D4D4D8',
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
        border: '#CBD5E1',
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

function getCardAspectCss(arch: StoreArchitecture): string {
  switch (arch) {
    case 'TechBlueprint':
      return '4 / 3';
    case 'StreetMagazine':
      return '1 / 1';
    case 'OrganicJournal':
      return '4 / 5';
    case 'AtelierEditorial':
    case 'BoutiqueGallery':
    default:
      return '3 / 4';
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

  const resolvedTheme = resolveStoreTheme(
    store.stylePreset,
    store.fontPair,
    store.heroLayout,
    store.architecture
  );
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
      heroLayout: resolvedTheme.activeHeroLayout,
      architecture: resolvedTheme.activeArchitecture,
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
      authDomain: firebaseConfig.authDomain,
      projectId: firebaseConfig.projectId,
      appId: firebaseConfig.appId,
      firestoreDatabaseId: firebaseConfig.firestoreDatabaseId,
    },
  };

  const brandSafe = escapeHtml(store.brandName);
  const taglineSafe = escapeHtml(store.tagline);
  const cardAspectCss = getCardAspectCss(resolvedTheme.activeArchitecture);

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
      --card-aspect: ${cardAspectCss};
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html { scroll-behavior: smooth; }
    body {
      background: var(--bg);
      color: var(--text);
      font-family: var(--font-body);
      line-height: 1.5;
      -webkit-font-smoothing: antialiased;
      padding-bottom: 64px;
    }
    @media (min-width: 781px) {
      body { padding-bottom: 0; }
    }
    img { display: block; max-width: 100%; }
    button, input, select { font: inherit; color: inherit; }
    .container { max-width: 1260px; margin: 0 auto; padding: 0 20px; }
    .heading { font-family: var(--font-head); letter-spacing: -0.02em; }
    .mono { font-family: 'JetBrains Mono', monospace; font-variant-numeric: tabular-nums; }
    .announcement {
      background: var(--accent);
      color: var(--accent-text);
      text-align: center;
      padding: 8px 16px;
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.04em;
    }
    header {
      position: sticky;
      top: 0;
      z-index: 40;
      background: var(--bg);
      border-bottom: 1px solid var(--border);
    }
    .nav-bar {
      height: 64px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .nav-bar.centered {
      display: grid;
      grid-template-columns: 1fr auto 1fr;
    }
    .brand-link {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      text-decoration: none;
      color: var(--text);
      font-weight: 700;
      font-size: 18px;
      min-width: 0;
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
    .nav-links { display: flex; gap: 22px; font-size: 12px; color: var(--muted); font-weight: 500; }
    .nav-links a { text-decoration: none; color: inherit; white-space: nowrap; }
    .nav-links a:hover { color: var(--text); }
    .nav-actions { display: flex; align-items: center; justify-content: flex-end; gap: 8px; flex-wrap: nowrap; }
    .nav-cmd-search {
      flex: 1;
      max-width: 340px;
      min-height: 36px;
      padding: 6px 12px;
      border: 1px solid var(--border);
      background: var(--surface);
      border-radius: var(--btn-radius);
      font-size: 12px;
      outline: none;
    }
    .sub-ribbon {
      border-top: 1px solid var(--border);
      background: var(--surface);
      display: flex;
      gap: 18px;
      overflow-x: auto;
      padding: 8px 20px;
      font-size: 11px;
      color: var(--muted);
    }
    .sub-ribbon button {
      background: transparent;
      border: none;
      cursor: pointer;
      white-space: nowrap;
      font-weight: 600;
    }
    .sub-ribbon button.active { color: var(--text); text-decoration: underline; text-underline-offset: 4px; }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      min-height: 38px;
      padding: 7px 14px;
      border-radius: var(--btn-radius);
      border: 1px solid var(--border);
      background: var(--card);
      cursor: pointer;
      font-size: 12px;
      font-weight: 600;
      transition: transform 0.16s ease, opacity 0.16s ease;
      white-space: nowrap;
    }
    .btn:hover { opacity: 0.9; }
    .btn:active { transform: scale(0.97); }
    .btn-accent {
      background: var(--accent);
      color: var(--accent-text);
      border-color: transparent;
    }
    .account-dot {
      width: 7px;
      height: 7px;
      border-radius: 999px;
      background: #10b981;
      display: none;
    }
    .account-dot.on { display: inline-block; }
    .wish-count {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 18px;
      height: 18px;
      padding: 0 5px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 700;
      background: var(--surface);
      color: var(--text);
    }
    .wish-count.active {
      background: #e11d48;
      color: #ffffff;
    }
    @keyframes heartPop {
      0% { transform: scale(1); }
      35% { transform: scale(1.42); }
      65% { transform: scale(0.88); }
      100% { transform: scale(1); }
    }
    .pop-anim { animation: heartPop 0.38s cubic-bezier(0.16, 1, 0.3, 1); }

    /* Hero Layouts */
    .hero {
      padding: 36px 0;
      border-bottom: 1px solid var(--border);
    }
    .hero-split {
      display: grid;
      grid-template-columns: 1.05fr 0.95fr;
      gap: 36px;
      align-items: center;
    }
    .hero-minimal {
      text-align: center;
      max-width: 880px;
      margin: 0 auto;
    }
    .hero-cinematic {
      position: relative;
      border-radius: var(--radius);
      overflow: hidden;
      min-height: 440px;
      display: flex;
      align-items: flex-end;
      border: 1px solid var(--border);
      background: #0b0d12;
    }
    .hero-cinematic img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      opacity: 0.85;
    }
    .hero-cinematic::after {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(to top, rgba(0,0,0,0.82) 8%, rgba(0,0,0,0.28) 55%, rgba(0,0,0,0.12));
    }
    .hero-cinematic-inner {
      position: relative;
      z-index: 2;
      padding: 36px;
      color: #ffffff;
      max-width: 680px;
    }
    .hero h1 {
      font-family: var(--font-head);
      font-size: clamp(2.1rem, 4.8vw, 3.7rem);
      line-height: 1.04;
      margin-bottom: 14px;
    }
    .hero-sub { color: var(--muted); font-size: 15px; max-width: 520px; margin-bottom: 22px; }
    .hero-cinematic-inner .hero-sub { color: rgba(255,255,255,0.84); }
    .hero-media {
      border-radius: var(--radius);
      overflow: hidden;
      border: 1px solid var(--border);
      aspect-ratio: 4/3;
      background: var(--surface);
    }
    .hero-media img { width: 100%; height: 100%; object-fit: cover; }

    /* Distinct Sub-Hero Architecture Strips */
    .arch-strip {
      border-bottom: 1px solid var(--border);
      background: var(--surface);
    }
    .arch-cols-4 {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      border-left: 1px solid var(--border);
    }
    .arch-cols-3 {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .arch-cell {
      padding: 14px 16px;
      border-right: 1px solid var(--border);
    }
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
      color: var(--text);
      font-size: 13px;
      outline: none;
    }

    /* Catalog Grids & Card Anatomies */
    .flagship-drop {
      display: grid;
      grid-template-columns: 1.05fr 0.95fr;
      border: 2px solid var(--border);
      border-radius: var(--radius);
      overflow: hidden;
      background: var(--card);
      margin-bottom: 24px;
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
    .card-spec-bar {
      padding: 8px 12px;
      border-bottom: 1px solid var(--border);
      background: var(--surface);
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 10px;
      color: var(--muted);
    }
    .card-img-wrap { position: relative; }
    .card-img-wrap.organic-inset { padding: 12px 12px 0 12px; }
    .card-img {
      aspect-ratio: var(--card-aspect);
      overflow: hidden;
      background: var(--surface);
      position: relative;
      cursor: pointer;
    }
    .card-img-wrap.organic-inset .card-img {
      border-radius: calc(var(--radius) * 0.8);
      border: 1px solid var(--border);
    }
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
    .card-wish {
      position: absolute;
      top: 10px;
      right: 10px;
      width: 34px;
      height: 34px;
      border-radius: 999px;
      border: 1px solid var(--border);
      background: var(--card);
      color: var(--text);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      box-shadow: 0 2px 8px rgba(0,0,0,0.14);
      z-index: 3;
    }
    .card-wish.saved { color: #e11d48; border-color: rgba(225,29,72,0.4); }
    .card-body { padding: 16px; display: flex; flex-direction: column; flex: 1; gap: 7px; }
    .card-body.centered { text-align: center; align-items: center; }
    .card-cat { font-size: 11px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.08em; }
    .card-title { font-size: 15px; font-weight: 600; cursor: pointer; }
    .card-desc { font-size: 12px; color: var(--muted); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; flex: 1; }
    .card-foot { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding-top: 8px; border-top: 1px solid var(--border); }
    .card-body.centered .card-foot { flex-direction: column; gap: 8px; }
    .price { font-size: 15px; font-weight: 700; }
    .compare { font-size: 12px; color: var(--muted); text-decoration: line-through; margin-left: 6px; }

    /* Story Variants */
    .story {
      background: var(--surface);
      border-top: 1px solid var(--border);
      border-bottom: 1px solid var(--border);
      padding: 52px 0;
    }
    .story.street-poster {
      background: var(--accent);
      color: var(--accent-text);
    }
    .story-split {
      display: grid;
      grid-template-columns: 1fr 1.1fr;
      gap: 32px;
      align-items: center;
    }
    .story-inner { max-width: 720px; margin: 0 auto; text-align: center; }
    .story h2 { font-family: var(--font-head); font-size: clamp(1.7rem, 3.5vw, 2.4rem); margin-bottom: 12px; line-height: 1.1; }
    .story p { color: var(--muted); font-size: 15px; }
    .story.street-poster p { color: inherit; opacity: 0.9; }

    footer { padding: 40px 0; font-size: 12px; color: var(--muted); border-top: 1px solid var(--border); }
    .footer-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 24px; margin-bottom: 24px; }
    .footer-title { font-weight: 700; color: var(--text); margin-bottom: 10px; text-transform: uppercase; font-size: 11px; letter-spacing: 0.08em; }
    .footer-center { text-align: center; max-width: 600px; margin: 0 auto 24px; }

    .backdrop {
      position: fixed;
      inset: 0;
      z-index: 60;
      background: rgba(0,0,0,0.58);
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
    .drawer-tabs { display: grid; grid-template-columns: 1fr 1fr; border-bottom: 1px solid var(--border); }
    .drawer-tab {
      padding: 10px;
      font-size: 12px;
      font-weight: 600;
      background: transparent;
      border: none;
      border-bottom: 2px solid transparent;
      color: var(--muted);
      cursor: pointer;
    }
    .drawer-tab.active { color: var(--text); border-bottom-color: var(--accent); }
    .drawer-body { padding: 20px; flex: 1; overflow-y: auto; }
    .drawer-foot { padding: 16px 20px; border-top: 1px solid var(--border); }
    .progress-bar { height: 6px; background: var(--border); border-radius: 999px; overflow: hidden; margin-top: 6px; }
    .progress-fill { height: 100%; background: var(--accent); transition: width 0.25s ease; }
    .field { margin-bottom: 12px; }
    .field label { display: block; font-size: 11px; color: var(--muted); margin-bottom: 4px; font-weight: 600; }
    .field input { width: 100%; min-height: 38px; padding: 7px 10px; border: 1px solid var(--border); border-radius: var(--btn-radius); background: var(--bg); color: var(--text); font-size: 13px; }
    .row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }

    .mobile-dock {
      display: none;
      position: fixed;
      bottom: 0; left: 0; right: 0;
      z-index: 45;
      height: 58px;
      background: var(--bg);
      border-top: 1px solid var(--border);
      grid-template-columns: repeat(4, 1fr);
      align-items: center;
      padding: 0 6px;
    }
    .mobile-dock button {
      background: transparent;
      border: none;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 2px;
      font-size: 10px;
      font-weight: 600;
      color: var(--muted);
      cursor: pointer;
    }

    @media (max-width: 780px) {
      .hero-split, .flagship-drop, .story-split { grid-template-columns: 1fr; }
      .arch-cols-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .arch-cols-3 { grid-template-columns: 1fr; }
      .nav-bar.centered { display: flex; justify-content: space-between; }
      .nav-links, .nav-cmd-search, .hide-sm { display: none !important; }
      .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
      .card-body { padding: 12px; gap: 6px; }
      .card-title { font-size: 13px; }
      .card-desc { display: none; }
      .card-foot { flex-direction: column; align-items: stretch; gap: 8px; }
      .card-foot .btn { width: 100%; font-size: 11px; min-height: 36px; padding: 6px 10px; }
      .mobile-dock { display: grid; }
    }
  </style>
</head>
<body>
  <div id="announcement" class="announcement"></div>
  <header>
    <div class="container nav-bar" id="navBar">
      <nav class="nav-links" id="navLinksLeft" style="display:none;">
        <a href="#catalog">Collection</a>
        <a href="#story">Atelier</a>
        <a href="#footer">Care</a>
      </nav>
      <a href="#top" class="brand-link" id="brandLink">
        <span class="brand-badge" id="brandBadge"></span>
        <span class="heading" id="brandName"></span>
      </a>
      <nav class="nav-links" id="navLinksCenter">
        <a href="#catalog">Shop All</a>
        <a href="#story">Our Story</a>
        <a href="#footer">Policies</a>
      </nav>
      <input type="search" id="navCmdSearch" class="nav-cmd-search" placeholder="Search catalog, SKUs..." style="display:none;" />
      <div class="nav-actions">
        <button type="button" class="btn hide-sm" id="trackOpenBtn">Track Order</button>
        <button type="button" class="btn" id="wishOpenBtn" aria-label="Wishlist">
          <span>♡</span>
          <span class="wish-count" id="wishCount">0</span>
        </button>
        <button type="button" class="btn" id="accountOpenBtn" aria-label="Customer Account">
          <span class="account-dot" id="accountDot"></span>
          <span id="accountBtnLabel">Account</span>
        </button>
        <button type="button" class="btn btn-accent" id="bagOpenBtn">Bag (<span id="bagCount">0</span>)</button>
      </div>
    </div>
    <div class="sub-ribbon" id="subRibbon" style="display:none;"></div>
  </header>

  <main id="top">
    <section class="hero">
      <div class="container" id="heroContainer"></div>
    </section>

    <div id="subHeroStrip"></div>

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
        <div id="flagshipWrap"></div>
        <div class="grid" id="productGrid"></div>
      </div>
    </section>

    <section class="story" id="story">
      <div class="container" id="storyContainer"></div>
    </section>
  </main>

  <footer id="footer">
    <div class="container" id="footerContainer"></div>
  </footer>

  <!-- Mobile Bottom Quick Dock -->
  <nav class="mobile-dock" aria-label="Storefront Mobile Navigation">
    <button type="button" id="dockSavedBtn">
      <span id="dockWishIcon">♡</span>
      <span id="dockSavedLabel">Saved (0)</span>
    </button>
    <button type="button" id="dockAccountBtn">
      <span>Account</span>
      <span id="dockAccountState" style="font-size:9px;opacity:0.75;">Orders</span>
    </button>
    <button type="button" id="dockTrackBtn">
      <span>Track</span>
      <span style="font-size:9px;opacity:0.75;">ORD-ID</span>
    </button>
    <button type="button" id="dockBagBtn" style="color:var(--accent);">
      <span>Bag</span>
      <span id="dockBagLabel" class="mono">(0)</span>
    </button>
  </nav>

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

  <!-- Customer Account & Order History Modal -->
  <div class="backdrop" id="accountModal">
    <div class="modal" style="max-width:560px;" id="accountContent"></div>
  </div>

  <!-- Slide-Over Shopping Bag, Wishlist & Checkout Drawer -->
  <div class="backdrop drawer" id="bagDrawer">
    <div class="drawer-panel">
      <div class="drawer-head">
        <strong id="drawerTitle">Shopping Bag</strong>
        <button type="button" class="btn" style="min-height:32px;padding:4px 10px;" onclick="closeBag()">Close</button>
      </div>
      <div class="drawer-tabs" id="drawerTabs">
        <button type="button" class="drawer-tab active" id="tabBagBtn">Shopping Bag (<span id="tabBagCount">0</span>)</button>
        <button type="button" class="drawer-tab" id="tabWishBtn">Wishlist (<span id="tabWishCount">0</span>)</button>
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
    let wishlistIds = [];
    let localOrders = [];
    let drawerTab = 'bag'; // 'bag' | 'saved'
    let step = 'bag'; // 'bag' | 'checkout' | 'confirmed'
    let shippingSpeed = 'standard';
    let appliedCoupon = null;
    let confirmedOrder = null;
    let pendingCheckoutAfterSignIn = false;

    let firestoreApi = null;
    let db = null;
    let authApi = null;
    let auth = null;
    let currentUser = null;
    let remoteOrders = [];

    const CURRENCY_SYM = { USD:'$', EUR:'€', GBP:'£', CAD:'CA$', AUD:'A$', JPY:'¥', INR:'₹', BDT:'৳', AED:'AED ', SGD:'S$' };
    function fmt(amount) {
      const sym = CURRENCY_SYM[store.currency] || (store.currency + ' ');
      const n = Number(amount || 0);
      return store.currency === 'JPY' ? sym + Math.round(n).toLocaleString() : sym + n.toFixed(2);
    }

    function esc(s) {
      return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }

    try {
      const saved = localStorage.getItem('karto_standalone_cart_' + store.id);
      if (saved) cart = JSON.parse(saved);
      const savedWish = localStorage.getItem('karto_wishlist_' + store.id);
      if (savedWish) wishlistIds = JSON.parse(savedWish);
      const savedLocalOrders = localStorage.getItem('karto_standalone_orders_' + store.id);
      if (savedLocalOrders) localOrders = JSON.parse(savedLocalOrders);
    } catch {}

    function saveCart() {
      try { localStorage.setItem('karto_standalone_cart_' + store.id, JSON.stringify(cart)); } catch {}
    }

    function saveWishlist() {
      try { localStorage.setItem('karto_wishlist_' + store.id, JSON.stringify(wishlistIds)); } catch {}
    }

    function getSavedProfile() {
      try {
        return JSON.parse(localStorage.getItem('karto_customer_profile') || '{}');
      } catch {
        return {};
      }
    }

    function saveProfile(p) {
      try { localStorage.setItem('karto_customer_profile', JSON.stringify(p)); } catch {}
    }

    function updateWishlistUI(popHeader) {
      const count = wishlistIds.length;
      const wc = document.getElementById('wishCount');
      wc.textContent = String(count);
      wc.classList.toggle('active', count > 0);
      document.getElementById('tabWishCount').textContent = String(count);
      document.getElementById('dockSavedLabel').textContent = 'Saved (' + count + ')';
      document.getElementById('dockWishIcon').textContent = count > 0 ? '♥' : '♡';
      if (popHeader) {
        const btn = document.getElementById('wishOpenBtn');
        btn.classList.remove('pop-anim');
        void btn.offsetWidth;
        btn.classList.add('pop-anim');
      }
    }

    function toggleWishlist(productId, btnEl) {
      const idx = wishlistIds.indexOf(productId);
      if (idx >= 0) {
        wishlistIds.splice(idx, 1);
      } else {
        wishlistIds.unshift(productId);
      }
      saveWishlist();
      updateWishlistUI(true);
      if (btnEl) {
        btnEl.classList.toggle('saved', idx < 0);
        btnEl.textContent = idx < 0 ? '♥' : '♡';
        btnEl.classList.remove('pop-anim');
        void btnEl.offsetWidth;
        btnEl.classList.add('pop-anim');
      }
      if (document.getElementById('bagDrawer').classList.contains('open') && drawerTab === 'saved') {
        renderDrawer();
      }
    }

    function updateAccountHeaderUI() {
      const dot = document.getElementById('accountDot');
      const label = document.getElementById('accountBtnLabel');
      const dockState = document.getElementById('dockAccountState');
      if (currentUser) {
        dot.classList.add('on');
        const first = (currentUser.displayName || currentUser.email || 'Account').split(/[\\s@]/)[0];
        label.textContent = first.slice(0, 12);
        dockState.textContent = first.slice(0, 10);
      } else {
        dot.classList.remove('on');
        label.textContent = 'Account';
        dockState.textContent = 'Orders';
      }
    }

    async function fetchRemoteCustomerOrders() {
      if (!db || !firestoreApi || !currentUser) {
        remoteOrders = [];
        return;
      }
      try {
        const q = firestoreApi.query(
          firestoreApi.collection(db, 'stores', store.id, 'orders'),
          firestoreApi.where('customerUid', '==', currentUser.uid)
        );
        const snap = await firestoreApi.getDocs(q);
        remoteOrders = snap.docs
          .map(d => d.data())
          .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      } catch (e) {
        console.warn('Could not load remote orders:', e);
      }
    }

    async function initLiveFirestore() {
      if (location.protocol === 'file:') return;
      try {
        const appMod = await import('https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js');
        const fsMod = await import('https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js');
        const auMod = await import('https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js');
        const app = appMod.initializeApp(boot.firebaseConfig);
        db = fsMod.getFirestore(app, boot.firebaseConfig.firestoreDatabaseId);
        firestoreApi = fsMod;
        auth = auMod.getAuth(app);
        authApi = auMod;

        auMod.onAuthStateChanged(auth, async (user) => {
          currentUser = user;
          updateAccountHeaderUI();
          if (user) {
            await fetchRemoteCustomerOrders();
            if (pendingCheckoutAfterSignIn) {
              pendingCheckoutAfterSignIn = false;
              document.getElementById('accountModal').classList.remove('open');
              drawerTab = 'bag';
              step = 'checkout';
              window.openBag();
            }
          } else {
            remoteOrders = [];
          }
          if (document.getElementById('accountModal').classList.contains('open')) {
            renderAccountModal();
          }
        });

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
              heroLayout: liveStore.heroLayout || store.heroLayout,
              architecture: liveStore.architecture || store.architecture,
              announcementText: liveStore.announcementText || store.announcementText,
              brandStoryHeadline: liveStore.brandStoryHeadline || store.brandStoryHeadline,
              brandStoryBody: liveStore.brandStoryBody || store.brandStoryBody,
              categories: liveStore.categories || store.categories,
              whatsappNumber: liveStore.whatsappNumber ?? store.whatsappNumber,
              features: liveStore.features || store.features,
              currency: liveStore.currency || store.currency,
            };
            renderArchitectureShell();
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

    function renderArchitectureShell() {
      const arch = store.architecture || 'AtelierEditorial';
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

      // Header structure by Architecture
      const navBar = document.getElementById('navBar');
      const leftLinks = document.getElementById('navLinksLeft');
      const centerLinks = document.getElementById('navLinksCenter');
      const cmdSearch = document.getElementById('navCmdSearch');
      const subRibbon = document.getElementById('subRibbon');

      navBar.classList.remove('centered');
      leftLinks.style.display = 'none';
      centerLinks.style.display = 'flex';
      cmdSearch.style.display = 'none';
      subRibbon.style.display = 'none';

      if (arch === 'AtelierEditorial' || arch === 'BoutiqueGallery') {
        navBar.classList.add('centered');
        leftLinks.style.display = 'flex';
        centerLinks.style.display = 'none';
      } else if (arch === 'TechBlueprint') {
        centerLinks.style.display = 'none';
        cmdSearch.style.display = 'block';
      } else if (arch === 'OrganicJournal') {
        subRibbon.style.display = 'flex';
        const cats = ['All', ...Array.from(new Set(products.map(p => p.category).filter(Boolean)))];
        subRibbon.innerHTML = '<div class="container" style="display:flex;gap:18px;align-items:center;">' +
          cats.map(c => '<button type="button" class="' + (activeCategory === c ? 'active' : '') + '" data-rib-cat="' + esc(c) + '">' + esc(c) + '</button>').join('') +
          '</div>';
        subRibbon.querySelectorAll('[data-rib-cat]').forEach(btn => {
          btn.onclick = () => {
            activeCategory = btn.getAttribute('data-rib-cat');
            renderArchitectureShell();
            renderCategories();
            renderProducts();
            document.getElementById('catalog').scrollIntoView({ behavior: 'smooth' });
          };
        });
      }

      // Hero by HeroLayout
      const heroWrap = document.getElementById('heroContainer');
      const layout = store.heroLayout || 'Split';
      if (layout === 'Cinematic') {
        heroWrap.innerHTML = \`
          <div class="hero-cinematic">
            <img src="\${esc(store.heroImage)}" alt="\${esc(store.brandName)}" />
            <div class="hero-cinematic-inner">
              <p class="mono" style="font-size:11px;text-transform:uppercase;letter-spacing:0.16em;opacity:0.8;margin-bottom:10px;">\${esc(store.stylePreset)} · \${esc(store.category)}</p>
              <h1>\${esc(store.heroTitle)}</h1>
              <p class="hero-sub">\${esc(store.heroSubtitle)}</p>
              <div style="display:flex;flex-wrap:wrap;gap:10px;">
                <a href="#catalog" class="btn btn-accent" style="text-decoration:none;padding:12px 24px;">\${esc(store.heroCta || 'Shop Collection')}</a>
                <a href="#story" class="btn" style="text-decoration:none;background:rgba(255,255,255,0.14);color:#fff;border-color:rgba(255,255,255,0.28);">Our Story</a>
              </div>
            </div>
          </div>
        \`;
      } else if (layout === 'Minimal') {
        heroWrap.innerHTML = \`
          <div class="hero-minimal">
            <p class="mono" style="font-size:11px;text-transform:uppercase;letter-spacing:0.18em;color:var(--muted);margin-bottom:10px;">\${esc(store.category)}</p>
            <h1>\${esc(store.heroTitle)}</h1>
            <p class="hero-sub" style="margin:0 auto 22px;">\${esc(store.heroSubtitle)}</p>
            <div style="display:flex;justify-content:center;gap:12px;margin-bottom:26px;">
              <a href="#catalog" class="btn btn-accent" style="text-decoration:none;padding:12px 24px;">\${esc(store.heroCta || 'Shop Collection')}</a>
              <a href="#story" class="btn" style="text-decoration:none;">Philosophy</a>
            </div>
            <div class="hero-media" style="aspect-ratio:16/9;"><img src="\${esc(store.heroImage)}" alt="\${esc(store.brandName)}" /></div>
          </div>
        \`;
      } else {
        heroWrap.innerHTML = \`
          <div class="hero-split">
            <div>
              <p class="mono" style="font-size:11px;text-transform:uppercase;letter-spacing:0.14em;color:var(--muted);margin-bottom:10px;">\${esc(store.stylePreset)} · \${esc(store.category)}</p>
              <h1>\${esc(store.heroTitle)}</h1>
              <p class="hero-sub">\${esc(store.heroSubtitle)}</p>
              <div style="display:flex;flex-wrap:wrap;gap:12px;">
                <a href="#catalog" class="btn btn-accent" style="text-decoration:none;padding:12px 24px;">\${esc(store.heroCta || 'Shop Collection')}</a>
                <a href="#story" class="btn" style="text-decoration:none;padding:12px 20px;">Brand Story</a>
              </div>
              \${layout === 'Showcase' ? '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:22px;padding-top:16px;border-top:1px solid var(--border);"><div class="mono"><strong style="font-size:15px;">' + products.length + '</strong><div style="font-size:10px;color:var(--muted);">CURATED</div></div><div class="mono"><strong style="font-size:15px;">24-48H</strong><div style="font-size:10px;color:var(--muted);">DISPATCH</div></div><div class="mono"><strong style="font-size:15px;">WELCOME10</strong><div style="font-size:10px;color:var(--muted);">10% CODE</div></div></div>' : ''}
            </div>
            <div class="hero-media"><img src="\${esc(store.heroImage)}" alt="\${esc(store.brandName)}" /></div>
          </div>
        \`;
      }

      // Sub-Hero Strip by Architecture
      const strip = document.getElementById('subHeroStrip');
      if (arch === 'AtelierEditorial') {
        const chapters = ['Private Editions', 'Natural Materials', 'Numbered Craft', '24h Dispatch'];
        strip.innerHTML = '<div class="arch-strip"><div class="container arch-cols-4">' +
          chapters.map((c, idx) => '<div class="arch-cell"><div class="mono" style="font-size:10px;color:var(--muted);">0' + (idx + 1) + '</div><div style="font-size:12px;font-weight:600;margin-top:2px;">' + c + '</div></div>').join('') +
          '</div></div>';
      } else if (arch === 'TechBlueprint') {
        const specs = [
          ['BUILD', 'Precision Spec'],
          ['STOCK', 'Live Ledger'],
          ['DISPATCH', 'Tracked Express'],
          ['WARRANTY', '14-Day Return'],
        ];
        strip.innerHTML = '<div class="arch-strip"><div class="container arch-cols-4">' +
          specs.map(([k, v], idx) => '<div class="arch-cell mono"><div style="font-size:10px;color:var(--muted);">SPEC // 0' + (idx + 1) + ' · ' + k + '</div><div style="font-size:12px;font-weight:700;margin-top:2px;">' + v + '</div></div>').join('') +
          '</div></div>';
      } else if (arch === 'BoutiqueGallery') {
        const plinths = ['Curated Drop', 'Verified Craftsmanship', 'Complimentary Care'];
        strip.innerHTML = '<div class="arch-strip"><div class="container arch-cols-3">' +
          plinths.map((p) => '<div class="arch-cell" style="text-align:center;"><span class="heading" style="font-size:15px;font-weight:600;">' + p + '</span></div>').join('') +
          '</div></div>';
      } else {
        const items = [store.brandName, store.category, 'Use Code WELCOME10 · 10% Off', 'Express Delivery Available', ...(store.categories || [])];
        const trackHtml = [...items, ...items].map(x => '<span>✦ ' + esc(x) + '</span>').join('');
        strip.innerHTML = '<div class="marquee-wrap"><div class="marquee-track">' + trackHtml + '</div></div>';
      }

      // Story section by Architecture
      const storyContainer = document.getElementById('storyContainer');
      const storySection = document.getElementById('story');
      storySection.classList.toggle('street-poster', arch === 'StreetMagazine');
      if (arch === 'BoutiqueGallery' || arch === 'OrganicJournal' || arch === 'StreetMagazine') {
        storyContainer.innerHTML = \`
          <div class="story-inner">
            <p class="mono" style="font-size:11px;text-transform:uppercase;letter-spacing:0.16em;margin-bottom:8px;opacity:0.78;">\${arch === 'StreetMagazine' ? 'DROP MANIFESTO' : 'Our Philosophy'}</p>
            <h2>\${esc(store.brandStoryHeadline)}</h2>
            <p>\${esc(store.brandStoryBody)}</p>
          </div>
        \`;
      } else {
        storyContainer.innerHTML = \`
          <div class="story-split">
            <div>
              <p class="mono" style="font-size:11px;text-transform:uppercase;letter-spacing:0.16em;color:var(--muted);margin-bottom:8px;">\${arch === 'TechBlueprint' ? 'DESIGN SPECIFICATION' : 'HOUSE CHAPTER'}</p>
              <h2>\${esc(store.brandStoryHeadline)}</h2>
            </div>
            <div>
              <p>\${esc(store.brandStoryBody)}</p>
              <a href="#catalog" class="btn" style="text-decoration:none;margin-top:16px;">Explore Catalog</a>
            </div>
          </div>
        \`;
      }

      // Footer by Architecture
      const waNum = store.features?.whatsappSupport && store.whatsappNumber ? store.whatsappNumber.replace(/[^0-9]/g, '') : '';
      const waHtml = waNum ? '<p style="margin-top:6px;"><a href="https://wa.me/' + waNum + '" target="_blank" rel="noopener noreferrer" style="color:var(--text);font-weight:600;">Chat on WhatsApp Support ↗</a></p>' : '';
      const footerContainer = document.getElementById('footerContainer');
      if (arch === 'BoutiqueGallery' || arch === 'OrganicJournal') {
        footerContainer.innerHTML = \`
          <div class="footer-center">
            <div class="heading" style="font-size:24px;color:var(--text);margin-bottom:6px;">\${esc(store.brandName)}</div>
            <p>\${esc(store.tagline)}</p>
            <div style="display:flex;justify-content:center;gap:14px;flex-wrap:wrap;margin-top:14px;">
              <button type="button" class="btn" onclick="openAccountModal()">Customer Account</button>
              <button type="button" class="btn" onclick="document.getElementById('trackModal').classList.add('open')">Track Order</button>
            </div>
            \${waHtml}
          </div>
          <div style="border-top:1px solid var(--border);padding-top:16px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;">
            <span>© \${new Date().getFullYear()} \${esc(store.brandName)}. All rights reserved.</span>
            <span>Independent Storefront</span>
          </div>
        \`;
      } else {
        footerContainer.innerHTML = \`
          <div class="footer-grid">
            <div>
              <div class="footer-title">\${esc(store.brandName)}</div>
              <p>\${esc(store.tagline)}</p>
            </div>
            <div>
              <div class="footer-title">Customer Care</div>
              <p>24-48h Dispatched Orders · 14-Day Return Guarantee</p>
              \${waHtml}
            </div>
            <div>
              <div class="footer-title">Customer Portal</div>
              <p style="margin-bottom:8px;">Check saved details and live order history.</p>
              <button type="button" class="btn" onclick="openAccountModal()">Open Account</button>
            </div>
          </div>
          <div style="border-top:1px solid var(--border);padding-top:16px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;">
            <span>© \${new Date().getFullYear()} \${esc(store.brandName)}. All rights reserved.</span>
            <span>Independent Storefront</span>
          </div>
        \`;
      }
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
          renderArchitectureShell();
          renderCategories();
          renderProducts();
        });
      });
    }

    function renderProducts() {
      const arch = store.architecture || 'AtelierEditorial';
      const q = searchQuery.trim().toLowerCase();
      let list = products.filter(p => {
        if (activeCategory !== 'All' && p.category !== activeCategory) return false;
        if (q && !p.name.toLowerCase().includes(q) && !p.description.toLowerCase().includes(q)) return false;
        return true;
      });
      if (sortMode === 'price-asc') list = [...list].sort((a,b) => a.price - b.price);
      else if (sortMode === 'price-desc') list = [...list].sort((a,b) => b.price - a.price);
      else list = [...list].sort((a,b) => Number(b.featured) - Number(a.featured));

      const flagshipWrap = document.getElementById('flagshipWrap');
      const grid = document.getElementById('productGrid');
      if (list.length === 0) {
        flagshipWrap.innerHTML = '';
        grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:48px;color:var(--muted);border:1px solid var(--border);border-radius:var(--radius);">No products match your filter.</div>';
        return;
      }

      let gridItems = list;
      if (arch === 'StreetMagazine' && list.length >= 2) {
        const lead = list[0];
        gridItems = list.slice(1);
        const leadSaved = wishlistIds.includes(lead.id);
        flagshipWrap.innerHTML = \`
          <article class="flagship-drop">
            <div class="card-img" style="aspect-ratio:16/10;" data-open="\${esc(lead.id)}">
              <img src="\${esc(lead.imageUrl)}" alt="\${esc(lead.name)}" />
              <span class="badge">FLAGSHIP DROP</span>
              <button type="button" class="card-wish \${leadSaved ? 'saved' : ''}" data-wish="\${esc(lead.id)}" aria-label="Wishlist">\${leadSaved ? '♥' : '♡'}</button>
            </div>
            <div class="card-body" style="padding:28px;justify-content:center;">
              <span class="card-cat">\${esc(lead.category)} · \${esc(lead.sku)}</span>
              <h3 class="heading" style="font-size:32px;line-height:1.08;cursor:pointer;" data-open="\${esc(lead.id)}">\${esc(lead.name)}</h3>
              <p style="font-size:14px;color:var(--muted);margin:6px 0 12px;">\${esc(lead.description)}</p>
              <div class="mono" style="font-size:20px;font-weight:700;margin-bottom:14px;">\${fmt(lead.price)}</div>
              <div style="display:flex;gap:10px;flex-wrap:wrap;">
                <button type="button" class="btn btn-accent" style="padding:10px 22px;" \${lead.stock <= 0 ? 'disabled' : ''} data-add="\${esc(lead.id)}">\${lead.stock > 0 ? 'Add Drop to Bag' : 'Sold Out'}</button>
                <button type="button" class="btn" data-open="\${esc(lead.id)}">Inspect Specs</button>
              </div>
            </div>
          </article>
        \`;
      } else {
        flagshipWrap.innerHTML = '';
      }

      grid.innerHTML = gridItems.map((p, idx) => {
        const badge = p.badgeText || (p.compareAtPrice > p.price ? Math.round((1 - p.price / p.compareAtPrice) * 100) + '% Off' : '');
        const isSaved = wishlistIds.includes(p.id);
        const idxCode = String(idx + 1).padStart(2, '0');
        return \`
          <article class="card">
            \${arch === 'TechBlueprint' ? '<div class="card-spec-bar mono"><span>' + idxCode + ' // ' + esc(p.sku) + '</span><span>' + (p.stock > 0 ? 'IN STOCK' : 'OUT') + '</span></div>' : ''}
            <div class="card-img-wrap \${arch === 'OrganicJournal' ? 'organic-inset' : ''}">
              <div class="card-img" data-open="\${esc(p.id)}">
                <img src="\${esc(p.imageUrl)}" alt="\${esc(p.name)}" loading="lazy" />
                \${badge ? '<span class="badge">' + esc(badge) + '</span>' : ''}
                <button type="button" class="card-wish \${isSaved ? 'saved' : ''}" data-wish="\${esc(p.id)}" aria-label="Save to wishlist">\${isSaved ? '♥' : '♡'}</button>
              </div>
            </div>
            <div class="card-body \${arch === 'BoutiqueGallery' ? 'centered' : ''}">
              <span class="card-cat">\${arch === 'AtelierEditorial' ? 'No. ' + idxCode + ' · ' : ''}\${esc(p.category)}</span>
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

      document.querySelectorAll('#catalog [data-wish]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          toggleWishlist(btn.getAttribute('data-wish'), btn);
        });
      });
      document.querySelectorAll('#catalog [data-open]').forEach(el => {
        el.addEventListener('click', () => openPdp(el.getAttribute('data-open')));
      });
      document.querySelectorAll('#catalog [data-add]').forEach(el => {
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
      const saved = wishlistIds.includes(p.id);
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
            <div style="display:flex;gap:10px;">
              <button type="button" class="btn btn-accent" style="flex:1;min-height:44px;" id="pdpAddBtn" \${p.stock <= 0 ? 'disabled' : ''}>\${p.stock > 0 ? 'Add to Shopping Bag' : 'Out of Stock'}</button>
              <button type="button" class="btn" style="min-height:44px;" id="pdpWishBtn">\${saved ? '♥ Saved' : '♡ Save'}</button>
            </div>
          </div>
        </div>
      \`;
      modal.classList.add('open');
      box.querySelector('#closePdpBtn').onclick = () => modal.classList.remove('open');
      box.querySelector('#pdpWishBtn').onclick = () => {
        toggleWishlist(p.id);
        const nowSaved = wishlistIds.includes(p.id);
        box.querySelector('#pdpWishBtn').textContent = nowSaved ? '♥ Saved' : '♡ Save';
        renderProducts();
      };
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
      document.getElementById('tabBagCount').textContent = String(count);
      document.getElementById('dockBagLabel').textContent = '(' + count + ')';
    }

    function addToCart(product, qty = 1, variant = '') {
      const v = variant || String(product.variants || '').split(',')[0]?.trim() || '';
      const key = product.id + '__' + v;
      const existing = cart.find(i => i.key === key);
      if (existing) existing.quantity = Math.min(product.stock || 99, existing.quantity + qty);
      else cart.push({ key, product, variant: v, quantity: qty });
      saveCart();
      updateBagCount();
      drawerTab = 'bag';
      step = 'bag';
      window.openBag();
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
    window.openAccountModal = async function() {
      document.getElementById('accountModal').classList.add('open');
      renderAccountModal();
      if (currentUser && db && firestoreApi) {
        await fetchRemoteCustomerOrders();
        renderAccountModal();
      }
    };
    window.closeAccountModal = function() {
      pendingCheckoutAfterSignIn = false;
      document.getElementById('accountModal').classList.remove('open');
    };

    function renderAccountModal() {
      const box = document.getElementById('accountContent');
      const profile = getSavedProfile();
      const online = location.protocol !== 'file:';
      const mergedOrders = [];
      const seen = new Set();
      [...remoteOrders, ...localOrders].forEach(o => {
        if (o && o.orderNumber && !seen.has(o.orderNumber)) {
          seen.add(o.orderNumber);
          mergedOrders.push(o);
        }
      });

      const authSection = !online ? \`
        <div style="border:1px solid var(--border);background:var(--surface);border-radius:var(--radius);padding:14px;margin-bottom:16px;font-size:12px;">
          <strong>Offline Export Mode</strong>
          <p style="color:var(--muted);margin-top:4px;">Host this file online to sync live Crecker Studio sign-in &amp; cloud order history. Saved local profile &amp; receipts work offline below.</p>
        </div>
      \` : currentUser ? \`
        <div style="border:1px solid var(--border);background:var(--surface);border-radius:var(--radius);padding:14px;margin-bottom:16px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
          <div>
            <div style="font-size:11px;color:#059669;font-weight:700;">CRECKER STUDIO ACCOUNT ACTIVE</div>
            <div style="font-size:15px;font-weight:700;margin-top:2px;">\${esc(currentUser.displayName || profile.customerName || 'Customer')}</div>
            <div class="mono" style="font-size:12px;color:var(--muted);">\${esc(currentUser.email || '')}</div>
          </div>
          <button type="button" class="btn" id="acctSignOutBtn">Sign Out</button>
        </div>
      \` : \`
        <div style="border:1px solid var(--border);background:var(--surface);border-radius:var(--radius);padding:16px;margin-bottom:16px;">
          <div style="font-size:13px;font-weight:700;margin-bottom:4px;">\${pendingCheckoutAfterSignIn ? 'Sign in with Crecker Studio to Complete Order' : 'Sign in to Your Crecker Studio Account'}</div>
          <p style="font-size:12px;color:var(--muted);margin-bottom:12px;">Sync saved delivery details and view your live order history across devices.</p>
          <button type="button" class="btn btn-accent" style="width:100%;margin-bottom:10px;" id="acctGoogleBtn">Continue with Google</button>
          <form id="acctEmailForm" style="display:grid;gap:8px;">
            <input type="email" id="acctEmailIn" class="input" placeholder="Email address" required />
            <input type="password" id="acctPassIn" class="input" placeholder="Password (6+ chars)" minlength="6" required />
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <button type="submit" class="btn" data-mode="signin">Sign In</button>
              <button type="submit" class="btn" data-mode="signup">Create Account</button>
            </div>
            <div id="acctAuthErr" style="font-size:11px;color:#e11d48;"></div>
          </form>
        </div>
      \`;

      const ordersHtml = mergedOrders.length === 0 ? \`
        <div style="text-align:center;padding:24px;border:1px solid var(--border);border-radius:var(--radius);color:var(--muted);font-size:12px;">
          No orders recorded yet for this storefront.
        </div>
      \` : mergedOrders.map(o => \`
        <div style="border:1px solid var(--border);background:var(--surface);border-radius:var(--radius);padding:12px;margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <span class="mono" style="font-weight:700;font-size:13px;">\${esc(o.orderNumber)}</span>
            <span style="font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:var(--card);border:1px solid var(--border);">\${esc(o.status || 'Pending')}</span>
          </div>
          <div class="mono" style="font-size:12px;color:var(--muted);margin-top:4px;display:flex;justify-content:space-between;">
            <span>\${(o.items || []).length} items</span>
            <strong style="color:var(--text);">\${fmt(o.total)}</strong>
          </div>
          <div style="margin-top:8px;display:flex;gap:8px;">
            <button type="button" class="btn" style="min-height:30px;padding:4px 10px;font-size:11px;" data-jump-track="\${esc(o.orderNumber)}">Track Status</button>
          </div>
        </div>
      \`).join('');

      box.innerHTML = \`
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
          <div>
            <h3 class="heading" style="font-size:22px;">Customer Account</h3>
            <p style="font-size:11px;color:var(--muted);">\${esc(store.brandName)} · Profile &amp; Orders</p>
          </div>
          <button type="button" class="btn" style="min-height:32px;padding:4px 10px;" onclick="closeAccountModal()">Close</button>
        </div>
        \${authSection}
        <div style="margin-bottom:16px;">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:var(--muted);margin-bottom:8px;">Saved Delivery Info</div>
          <div style="border:1px solid var(--border);border-radius:var(--radius);padding:12px;font-size:12px;display:flex;justify-content:space-between;align-items:center;gap:10px;">
            <div style="min-width:0;">
              <div><strong>\${esc(profile.customerName || currentUser?.displayName || 'Not saved yet')}</strong></div>
              <div style="color:var(--muted);">\${esc(profile.shippingAddress ? (profile.shippingAddress + ', ' + (profile.city || '')) : 'Address auto-saves on checkout')}</div>
            </div>
            \${profile.shippingAddress ? '<button type="button" class="btn" style="min-height:30px;padding:4px 10px;font-size:11px;" id="clearAddrBtn">Clear</button>' : ''}
          </div>
        </div>
        <div>
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:var(--muted);margin-bottom:8px;">Order History (\${mergedOrders.length})</div>
          \${ordersHtml}
        </div>
      \`;

      const signOutBtn = box.querySelector('#acctSignOutBtn');
      if (signOutBtn && auth && authApi) {
        signOutBtn.onclick = () => authApi.signOut(auth);
      }
      const gBtn = box.querySelector('#acctGoogleBtn');
      if (gBtn && auth && authApi) {
        gBtn.onclick = async () => {
          try {
            const prov = new authApi.GoogleAuthProvider();
            await authApi.signInWithPopup(auth, prov);
          } catch (err) {
            const errBox = box.querySelector('#acctAuthErr');
            if (errBox) errBox.textContent = err?.code === 'auth/unauthorized-domain'
              ? 'Domain not authorized for Google Popup. Please sign in with Email & Password below.'
              : (err?.message || 'Could not sign in.');
          }
        };
      }
      const emailForm = box.querySelector('#acctEmailForm');
      if (emailForm && auth && authApi) {
        let submitMode = 'signin';
        emailForm.querySelectorAll('button[type="submit"]').forEach(b => {
          b.onclick = () => { submitMode = b.getAttribute('data-mode') || 'signin'; };
        });
        emailForm.onsubmit = async (e) => {
          e.preventDefault();
          const em = box.querySelector('#acctEmailIn').value.trim();
          const pw = box.querySelector('#acctPassIn').value;
          const errBox = box.querySelector('#acctAuthErr');
          try {
            if (submitMode === 'signup') await authApi.createUserWithEmailAndPassword(auth, em, pw);
            else await authApi.signInWithEmailAndPassword(auth, em, pw);
          } catch (err) {
            if (errBox) errBox.textContent = err?.message || 'Authentication failed.';
          }
        };
      }
      const clearBtn = box.querySelector('#clearAddrBtn');
      if (clearBtn) {
        clearBtn.onclick = () => {
          localStorage.removeItem('karto_customer_profile');
          renderAccountModal();
        };
      }
      box.querySelectorAll('[data-jump-track]').forEach(b => {
        b.onclick = () => {
          const code = b.getAttribute('data-jump-track');
          window.closeAccountModal();
          document.getElementById('trackCodeInput').value = code;
          document.getElementById('trackModal').classList.add('open');
          document.getElementById('trackForm').dispatchEvent(new Event('submit'));
        };
      });
    }

    function analyzeStandalonePhone(raw) {
      const ascii = String(raw || '').trim()
        .replace(/[০-৯]/g, c => String(c.charCodeAt(0) - 0x09e6))
        .replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 0x0660));
      const digits = ascii.replace(/\\D/g, '');
      if (!digits) return { valid: false, reason: 'Enter a valid mobile number.', label: '' };
      const stripped = digits.startsWith('00') ? digits.slice(2) : digits;
      let isBd = false, local = stripped, carrier = 'International Carrier';
      if (stripped.startsWith('880') && stripped.length >= 4) {
        isBd = true;
        local = stripped.slice(3).startsWith('0') ? stripped.slice(3) : '0' + stripped.slice(3);
      } else if (!ascii.startsWith('+') && /^01\\d{6,11}$/.test(stripped)) {
        isBd = true;
        local = stripped;
      }
      const ops = { '013': 'Grameenphone (Skitto)', '014': 'Banglalink', '015': 'Teletalk', '016': 'Airtel (Robi)', '017': 'Grameenphone', '018': 'Robi', '019': 'Banglalink' };
      let body = stripped.slice(-8);
      if (isBd) {
        if (!/^01[3-9]/.test(local)) return { valid: false, reason: 'Invalid BD operator prefix (' + local.slice(0, 3) + '). Must be 013–019.', label: '' };
        if (local.length !== 11) return { valid: false, reason: 'Bangladesh number must be 11 digits (currently ' + local.length + ').', label: '' };
        carrier = ops[local.slice(0, 3)] || 'Bangladesh Mobile';
        body = local.slice(3);
      } else if (digits.length < 8 || digits.length > 15) {
        return { valid: false, reason: 'Phone length must be 8–15 digits.', label: '' };
      }
      if (/(\\d)\\1{4,}/.test(body) || /(\\d)\\1{5,}/.test(local)) {
        return { valid: false, reason: 'Repeated fake digit pattern detected.', label: '' };
      }
      let asc = 1, desc = 1;
      for (let i = 1; i < body.length; i++) {
        const p = Number(body[i - 1]), cur = Number(body[i]);
        asc = cur === p + 1 ? asc + 1 : 1;
        desc = cur === p - 1 ? desc + 1 : 1;
        if (asc >= 5 || desc >= 5) return { valid: false, reason: 'Sequential dummy digit run detected (e.g. 12345).', label: '' };
      }
      if (/(\\d{2})\\1{2,}/.test(body) || /(\\d{3})\\1{1,}/.test(body) || /(\\d{4})\\1/.test(body)) {
        return { valid: false, reason: 'Synthetic repeating block pattern detected.', label: '' };
      }
      if (body.length >= 7 && new Set(body.split('')).size <= 2) {
        return { valid: false, reason: 'Too few unique digits — looks like a dummy number.', label: '' };
      }
      return { valid: true, reason: '', label: 'Verified · ' + carrier };
    }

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
      const tabsEl = document.getElementById('drawerTabs');
      const bar = document.getElementById('shippingBarWrap');
      const body = document.getElementById('drawerBody');
      const foot = document.getElementById('drawerFoot');
      const { subtotal, discount, shipping, total } = calcTotals();

      document.getElementById('tabBagBtn').classList.toggle('active', drawerTab === 'bag');
      document.getElementById('tabWishBtn').classList.toggle('active', drawerTab === 'saved');

      if (drawerTab === 'saved') {
        tabsEl.style.display = 'grid';
        title.textContent = 'Saved Wishlist (' + wishlistIds.length + ')';
        bar.style.display = 'none';
        foot.innerHTML = '';
        const savedList = wishlistIds.map(id => products.find(p => p.id === id)).filter(Boolean);
        if (savedList.length === 0) {
          body.innerHTML = '<div style="text-align:center;padding:48px 16px;color:var(--muted);font-size:13px;">Tap the heart icon on any product to save it here.</div>';
          return;
        }
        body.innerHTML = savedList.map(p => \`
          <div style="display:flex;gap:12px;padding-bottom:12px;margin-bottom:12px;border-bottom:1px solid var(--border);align-items:center;">
            <img src="\${esc(p.imageUrl)}" style="width:64px;height:64px;object-fit:cover;border-radius:8px;flex-shrink:0;" />
            <div style="flex:1;min-width:0;">
              <div style="font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">\${esc(p.name)}</div>
              <div class="mono" style="font-size:12px;color:var(--muted);margin:2px 0 8px;">\${fmt(p.price)}</div>
              <div style="display:flex;gap:6px;">
                <button type="button" class="btn btn-accent" style="min-height:30px;padding:4px 10px;font-size:11px;" data-wish-add="\${esc(p.id)}" \${p.stock <= 0 ? 'disabled' : ''}>Move to Bag</button>
                <button type="button" class="btn" style="min-height:30px;padding:4px 10px;font-size:11px;" data-wish-rem="\${esc(p.id)}">Remove</button>
              </div>
            </div>
          </div>
        \`).join('');
        body.querySelectorAll('[data-wish-add]').forEach(b => {
          b.onclick = () => {
            const p = products.find(x => x.id === b.getAttribute('data-wish-add'));
            if (p) addToCart(p, 1);
          };
        });
        body.querySelectorAll('[data-wish-rem]').forEach(b => {
          b.onclick = () => {
            toggleWishlist(b.getAttribute('data-wish-rem'));
            renderProducts();
            renderDrawer();
          };
        });
        return;
      }

      if (step === 'confirmed' && confirmedOrder) {
        tabsEl.style.display = 'none';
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

      tabsEl.style.display = step === 'bag' ? 'grid' : 'none';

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
        foot.querySelector('#goCheckoutBtn').onclick = () => {
          if (location.protocol !== 'file:' && authApi && !currentUser) {
            pendingCheckoutAfterSignIn = true;
            closeBag();
            window.openAccountModal();
            return;
          }
          step = 'checkout';
          renderDrawer();
        };
      } else if (step === 'checkout') {
        const profile = getSavedProfile();
        title.textContent = 'Delivery & Checkout';
        body.innerHTML = \`
          <form id="checkoutForm">
            <div class="field"><label>Full Name</label><input required id="cName" value="\${esc(profile.customerName || currentUser?.displayName || '')}" placeholder="Alex Mercer" /></div>
            <div class="row2">
              <div class="field"><label>Email</label><input type="email" required id="cEmail" value="\${esc(profile.customerEmail || currentUser?.email || '')}" placeholder="alex@example.com" /></div>
              <div class="field">
                <label>Phone</label>
                <input required id="cPhone" value="\${esc(profile.customerPhone || '')}" placeholder="017XXXXXXXX or +1 415 555 0140" />
                <div id="cPhoneHint" style="font-size:11px;margin-top:4px;"></div>
              </div>
            </div>
            <div class="field"><label>Street Address</label><input required minlength="4" id="cAddr" value="\${esc(profile.shippingAddress || '')}" placeholder="420 Market Street, Apt 5B" /></div>
            <div class="row2">
              <div class="field"><label>City</label><input required id="cCity" value="\${esc(profile.city || '')}" placeholder="Dhaka / New York" /></div>
              <div class="field"><label>Postal Code</label><input required id="cZip" value="\${esc(profile.postalCode || '')}" placeholder="1205" /></div>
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
            <div id="checkoutErr" style="color:#e11d48;font-size:12px;"></div>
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
        const phoneInputEl = body.querySelector('#cPhone');
        const phoneHintEl = body.querySelector('#cPhoneHint');
        const updatePhoneHint = () => {
          const val = phoneInputEl.value.trim();
          if (val.length < 3) { phoneHintEl.textContent = ''; return; }
          const check = analyzeStandalonePhone(val);
          phoneHintEl.style.color = check.valid ? '#059669' : '#e11d48';
          phoneHintEl.textContent = check.valid ? check.label : check.reason;
        };
        phoneInputEl.addEventListener('input', updatePhoneHint);
        updatePhoneHint();

        foot.querySelector('#backBagBtn').onclick = () => { step = 'bag'; renderDrawer(); };
        body.querySelector('#checkoutForm').onsubmit = async (e) => {
          e.preventDefault();
          if (location.protocol !== 'file:' && authApi && !currentUser) {
            pendingCheckoutAfterSignIn = true;
            closeBag();
            window.openAccountModal();
            return;
          }
          const customerName = body.querySelector('#cName').value.trim();
          const customerEmail = body.querySelector('#cEmail').value.trim();
          const customerPhone = body.querySelector('#cPhone').value.trim();
          const phoneCheck = analyzeStandalonePhone(customerPhone);
          const errOut = body.querySelector('#checkoutErr');
          if (!phoneCheck.valid) {
            if (errOut) errOut.textContent = 'Please enter a real mobile number: ' + phoneCheck.reason;
            updatePhoneHint();
            return;
          }
          if (errOut) errOut.textContent = '';
          const btn = foot.querySelector('#placeOrderBtn');
          btn.disabled = true;
          btn.textContent = 'Submitting...';
          const orderNum = 'ORD-' + Math.floor(1000 + Math.random() * 9000);
          const { subtotal: sub, discount: disc, shipping: shipFee, total: grand } = calcTotals();
          const shippingAddress = body.querySelector('#cAddr').value.trim();
          const city = body.querySelector('#cCity').value.trim();
          const postalCode = body.querySelector('#cZip').value.trim();
          const paymentMethod = body.querySelector('#cPay').value;
          const notes = body.querySelector('#cNotes').value.trim();

          saveProfile({ customerName, customerEmail, customerPhone, shippingAddress, city, postalCode });

          const cleanItems = cart.map(c => ({
            productId: String(c.product.id).slice(0, 128),
            name: String(c.variant ? c.product.name + ' (' + c.variant + ')' : c.product.name).slice(0, 120),
            price: Number(c.product.price),
            quantity: Math.min(99, Math.max(1, Number(c.quantity))),
            sku: String(c.product.sku || '').slice(0, 60),
            imageUrl: String(c.product.rawImageUrl || '').slice(0, 290000),
          }));

          try {
            if (db && firestoreApi && currentUser) {
              const orderId = 'ord-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
              const batch = firestoreApi.writeBatch(db);
              batch.set(firestoreApi.doc(db, 'stores', store.id, 'orders', orderId), {
                id: orderId,
                orderNumber: orderNum,
                storeId: store.id,
                ownerId: store.ownerId,
                customerUid: currentUser.uid,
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
            const receipt = { orderNumber: orderNum, customerName, customerEmail, total: grand, status: 'Pending', items: cleanItems };
            localOrders.unshift(receipt);
            try { localStorage.setItem('karto_standalone_orders_' + store.id, JSON.stringify(localOrders.slice(0, 20))); } catch {}
            confirmedOrder = receipt;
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
    document.getElementById('navCmdSearch').addEventListener('input', (e) => {
      searchQuery = e.target.value;
      document.getElementById('searchInput').value = searchQuery;
      renderProducts();
    });
    document.getElementById('sortSelect').addEventListener('change', (e) => {
      sortMode = e.target.value;
      renderProducts();
    });
    document.getElementById('bagOpenBtn').addEventListener('click', () => {
      drawerTab = 'bag'; step = 'bag'; window.openBag();
    });
    document.getElementById('wishOpenBtn').addEventListener('click', () => {
      drawerTab = 'saved'; step = 'bag'; window.openBag();
    });
    document.getElementById('tabBagBtn').addEventListener('click', () => {
      drawerTab = 'bag'; step = 'bag'; renderDrawer();
    });
    document.getElementById('tabWishBtn').addEventListener('click', () => {
      drawerTab = 'saved'; renderDrawer();
    });
    document.getElementById('accountOpenBtn').addEventListener('click', () => window.openAccountModal());
    document.getElementById('trackOpenBtn').addEventListener('click', () => {
      document.getElementById('trackModal').classList.add('open');
    });

    // Mobile dock triggers
    document.getElementById('dockSavedBtn').addEventListener('click', () => {
      drawerTab = 'saved'; step = 'bag'; window.openBag();
    });
    document.getElementById('dockAccountBtn').addEventListener('click', () => window.openAccountModal());
    document.getElementById('dockTrackBtn').addEventListener('click', () => {
      document.getElementById('trackModal').classList.add('open');
    });
    document.getElementById('dockBagBtn').addEventListener('click', () => {
      drawerTab = 'bag'; step = 'bag'; window.openBag();
    });

    // Backdrop click-to-close + Escape key
    ['pdpModal', 'trackModal', 'accountModal', 'bagDrawer'].forEach(id => {
      document.getElementById(id).addEventListener('click', (e) => {
        if (e.target.id === id) document.getElementById(id).classList.remove('open');
      });
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        ['pdpModal', 'trackModal', 'accountModal', 'bagDrawer'].forEach(id => {
          document.getElementById(id).classList.remove('open');
        });
      }
    });

    document.getElementById('trackForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = document.getElementById('trackCodeInput').value.trim().toUpperCase();
      const resBox = document.getElementById('trackResult');
      const localMatch = localOrders.find(o => o.orderNumber === code);
      if (!db || !firestoreApi) {
        resBox.innerHTML = localMatch
          ? '<strong>' + esc(localMatch.orderNumber) + '</strong> · Status: <strong>' + esc(localMatch.status || 'Pending') + '</strong> · Total: <span class="mono">' + fmt(localMatch.total) + '</span>'
          : 'Live order tracking requires hosting this file over HTTP/HTTPS.';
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

    renderArchitectureShell();
    renderCategories();
    renderProducts();
    updateBagCount();
    updateWishlistUI(false);
    updateAccountHeaderUI();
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
