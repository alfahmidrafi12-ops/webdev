import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  Heart,
  LayoutDashboard,
  Loader2,
  Monitor,
  Palette,
  Plus,
  Rocket,
  RotateCcw,
  Search,
  Share2,
  Smartphone,
  Sparkles,
  Store,
  Upload,
  User,
} from 'lucide-react';
import {
  CurrencyCode,
  GeneratedStorePayload,
  HeroLayout,
  MerchantProfile,
  StoreArchitecture,
  StoreData,
  StoreFeatures,
  StoreFontPair,
  StylePreset,
} from '../types/commerce';
import {
  ACCENT_SWATCHES,
  BRAND_STARTER_TEMPLATES,
  buildStarterStorePayload,
  compressImageFileToDataUrl,
  CURRENCY_OPTIONS,
  FONT_PAIR_OPTIONS,
  formatMoney,
  getContrastTextColor,
  HERO_LAYOUT_OPTIONS,
  LOGO_ICON_OPTIONS,
  resolveStoreTheme,
  slugifyBrand,
  STORE_ARCHITECTURE_OPTIONS,
  STYLE_PRESETS,
} from '../lib/storePresets';
import { createStoreWithProducts, updateStoreDetails } from '../lib/firestoreService';
import { formatAppError } from '../lib/firebase';
import { BrandMark } from './BrandMark';
import { getDevTabStoreUrl, getStorePublicUrl, ShareDomainModal } from './ShareDomainModal';

interface BuilderStudioProps {
  mode: 'studio' | 'stores';
  merchant: MerchantProfile;
  stores: StoreData[];
  onSwitchToStudio: () => void;
  onOpenStorefront: (slug: string) => void;
  onOpenAdmin: (storeId: string) => void;
}

function HeroLayoutWireframe({ layout, active }: { layout: HeroLayout; active: boolean }) {
  const stroke = active ? 'bg-[#0D1016]' : 'bg-slate-400';
  const muted = active ? 'bg-slate-300' : 'bg-slate-200';
  const block = active ? 'bg-amber-400/70 border border-amber-500/40' : 'bg-slate-200/80';

  if (layout === 'Cinematic') {
    return (
      <div className="w-full h-11 rounded-lg bg-[#F1EFEA] border border-[#E4E2DC] p-1.5 flex flex-col justify-end items-center gap-1 relative overflow-hidden">
        <div className={`w-10 h-1.5 rounded-full ${stroke}`} />
        <div className={`w-14 h-1 rounded-full ${muted}`} />
      </div>
    );
  }
  if (layout === 'Minimal') {
    return (
      <div className="w-full h-11 rounded-lg bg-white border border-[#E4E2DC] p-1.5 flex flex-col items-center justify-between">
        <div className="flex flex-col items-center gap-0.5">
          <div className={`w-9 h-1 rounded-full ${stroke}`} />
          <div className={`w-12 h-1 rounded-full ${muted}`} />
        </div>
        <div className={`w-full h-4 rounded-sm ${block}`} />
      </div>
    );
  }
  if (layout === 'Lookbook') {
    return (
      <div className="w-full h-11 rounded-lg bg-white border border-[#E4E2DC] p-1.5 grid grid-cols-12 gap-1.5">
        <div className="col-span-5 flex flex-col justify-between py-0.5">
          <div className={`w-full h-1.5 rounded-full ${stroke}`} />
          <div className={`w-3/4 h-1 rounded-full ${muted}`} />
          <div className={`w-2/3 h-1.5 rounded-sm ${stroke}`} />
        </div>
        <div className={`col-span-7 h-full rounded-sm ${block}`} />
      </div>
    );
  }
  if (layout === 'Showcase') {
    return (
      <div className="w-full h-11 rounded-lg bg-white border border-[#E4E2DC] p-1.5 grid grid-cols-12 gap-1.5">
        <div className="col-span-7 flex flex-col justify-between py-0.5">
          <div className={`w-4/5 h-1.5 rounded-full ${stroke}`} />
          <div className="grid grid-cols-3 gap-1">
            <div className={`h-1.5 rounded-xs ${muted}`} />
            <div className={`h-1.5 rounded-xs ${muted}`} />
            <div className={`h-1.5 rounded-xs ${muted}`} />
          </div>
        </div>
        <div className={`col-span-5 h-full rounded-sm ${block}`} />
      </div>
    );
  }
  // Split default
  return (
    <div className="w-full h-11 rounded-lg bg-white border border-[#E4E2DC] p-1.5 grid grid-cols-2 gap-1.5">
      <div className="flex flex-col justify-center gap-1">
        <div className={`w-4/5 h-1.5 rounded-full ${stroke}`} />
        <div className={`w-full h-1 rounded-full ${muted}`} />
        <div className={`w-1/2 h-1.5 rounded-sm ${stroke}`} />
      </div>
      <div className={`h-full rounded-sm ${block}`} />
    </div>
  );
}

function ArchitectureWireframe({ arch, active }: { arch: StoreArchitecture; active: boolean }) {
  const stroke = active ? 'bg-[#0D1016]' : 'bg-slate-400';
  const muted = active ? 'bg-slate-300' : 'bg-slate-200';
  const accent = active ? 'bg-amber-400/75 border border-amber-500/40' : 'bg-slate-200/80';

  if (arch === 'TechBlueprint') {
    return (
      <div className="w-full h-12 rounded-lg bg-white border border-[#E4E2DC] p-1.5 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-1 pb-1 border-b border-[#EFECE6]">
          <div className={`w-4 h-1.5 rounded-xs ${stroke}`} />
          <div className={`flex-1 h-1.5 rounded-xs ${muted}`} />
          <div className={`w-3 h-1.5 rounded-xs ${stroke}`} />
        </div>
        <div className="grid grid-cols-3 gap-1 h-5">
          <div className={`rounded-xs border border-[#E4E2DC] ${accent}`} />
          <div className={`rounded-xs border border-[#E4E2DC] ${accent}`} />
          <div className={`rounded-xs border border-[#E4E2DC] ${accent}`} />
        </div>
      </div>
    );
  }
  if (arch === 'StreetMagazine') {
    return (
      <div className="w-full h-12 rounded-lg bg-white border border-[#E4E2DC] p-1.5 flex flex-col justify-between">
        <div className={`w-full h-3.5 rounded-xs ${accent} flex items-center px-1 gap-1`}>
          <div className={`w-4 h-2 rounded-xs ${stroke}`} />
          <div className={`w-6 h-1 rounded-xs ${muted}`} />
        </div>
        <div className="grid grid-cols-2 gap-1 h-4">
          <div className={`rounded-xs ${muted}`} />
          <div className={`rounded-xs ${muted}`} />
        </div>
      </div>
    );
  }
  if (arch === 'OrganicJournal') {
    return (
      <div className="w-full h-12 rounded-lg bg-[#FAF8F4] border border-[#E4E2DC] p-1.5 flex flex-col justify-between">
        <div className="flex items-center justify-between border-b border-[#E5DFD3] pb-0.5">
          <div className={`w-6 h-1 rounded-full ${stroke}`} />
          <div className="flex gap-0.5">
            <div className={`w-2 h-1 rounded-full ${muted}`} />
            <div className={`w-2 h-1 rounded-full ${muted}`} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <div className="rounded-md border border-[#E5DFD3] p-0.5 bg-white">
            <div className={`w-full h-4 rounded-sm ${accent}`} />
          </div>
          <div className="rounded-md border border-[#E5DFD3] p-0.5 bg-white">
            <div className={`w-full h-4 rounded-sm ${accent}`} />
          </div>
        </div>
      </div>
    );
  }
  if (arch === 'BoutiqueGallery') {
    return (
      <div className="w-full h-12 rounded-lg bg-white border border-[#E4E2DC] p-1.5 flex flex-col justify-between">
        <div className="flex justify-center">
          <div className={`w-7 h-1.5 rounded-full ${stroke}`} />
        </div>
        <div className="grid grid-cols-3 gap-1">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex flex-col items-center gap-0.5">
              <div className={`w-full h-4 rounded-sm ${accent}`} />
              <div className={`w-3/4 h-1 rounded-full ${muted}`} />
            </div>
          ))}
        </div>
      </div>
    );
  }
  // AtelierEditorial
  return (
    <div className="w-full h-12 rounded-lg bg-[#FAF8F4] border border-[#E4E2DC] p-1.5 flex flex-col justify-between">
      <div className="flex items-center justify-between">
        <div className={`w-3 h-1 rounded-full ${muted}`} />
        <div className={`w-6 h-1.5 rounded-full ${stroke}`} />
        <div className={`w-3 h-1 rounded-full ${muted}`} />
      </div>
      <div className="grid grid-cols-2 gap-1">
        <div className={`h-5 rounded-xs ${accent}`} />
        <div className={`h-5 rounded-xs ${accent}`} />
      </div>
    </div>
  );
}

export function BuilderStudio({
  mode,
  merchant,
  stores,
  onSwitchToStudio,
  onOpenStorefront,
  onOpenAdmin,
}: BuilderStudioProps) {
  const [brandName, setBrandName] = useState('');
  const [tagline, setTagline] = useState('');
  const [logoType, setLogoType] = useState<'icon' | 'image'>('icon');
  const [logoIcon, setLogoIcon] = useState<string>('ShoppingBag');
  const [logoUrl, setLogoUrl] = useState<string>('');
  const [accentColor, setAccentColor] = useState<string>('#181715');
  const [stylePreset, setStylePreset] = useState<StylePreset>('Minimal Luxe');
  const [fontPair, setFontPair] = useState<StoreFontPair>('Couture');
  const [heroLayout, setHeroLayout] = useState<HeroLayout>('Split');
  const [architecture, setArchitecture] = useState<StoreArchitecture>('AtelierEditorial');
  const [category, setCategory] = useState(merchant.primaryNiche || 'Home Goods & Ceramics');
  const [currency, setCurrency] = useState<CurrencyCode>(merchant.defaultCurrency || 'USD');
  const [features, setFeatures] = useState<StoreFeatures>({
    freeShippingBar: true,
    flashSaleBanner: false,
    expressCheckout: true,
    whatsappSupport: true,
  });

  const [storeSearch, setStoreSearch] = useState('');
  const [storeStatusFilter, setStoreStatusFilter] = useState<'all' | 'live' | 'paused'>('all');
  const [mobileBuilderPane, setMobileBuilderPane] = useState<'customize' | 'preview'>('customize');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [simBagCount, setSimBagCount] = useState(0);
  const [simSaved, setSimSaved] = useState<Record<string, boolean>>({});
  const simSavedCount = Object.values(simSaved).filter(Boolean).length;
  const [generating, setGenerating] = useState(false);
  const [generationStep, setGenerationStep] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [missingApiKey, setMissingApiKey] = useState(false);
  const [newlyCreatedStore, setNewlyCreatedStore] = useState<StoreData | null>(null);
  const [domainModalStore, setDomainModalStore] = useState<StoreData | null>(null);
  const [domainModalPublished, setDomainModalPublished] = useState(false);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [styleMoodFilter, setStyleMoodFilter] = useState<'all' | 'light' | 'dark'>('all');

  const handleStyleChange = (preset: StylePreset) => {
    const cfg = STYLE_PRESETS[preset];
    setStylePreset(preset);
    setAccentColor(cfg.defaultAccent);
    setFontPair(cfg.defaultFontPair);
    setHeroLayout(cfg.defaultHeroLayout);
    setArchitecture(cfg.defaultArchitecture);
  };

  const applyStarterTemplate = (tpl: (typeof BRAND_STARTER_TEMPLATES)[number]) => {
    const cfg = STYLE_PRESETS[tpl.stylePreset];
    setBrandName(tpl.brandName);
    setTagline(tpl.tagline);
    setCategory(tpl.category);
    setStylePreset(tpl.stylePreset);
    setAccentColor(cfg.defaultAccent);
    setFontPair(cfg.defaultFontPair);
    setHeroLayout(cfg.defaultHeroLayout);
    setArchitecture(cfg.defaultArchitecture);
    setLogoType('icon');
    setLogoIcon(tpl.logoIcon);
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    try {
      const compressed = await compressImageFileToDataUrl(file, 160000);
      setLogoUrl(compressed);
      setLogoType('image');
    } catch (err) {
      setErrorMsg(formatAppError(err, 'Could not process logo image.'));
    }
  };

  const publishStoreFromPayload = async (generated: GeneratedStorePayload) => {
    setGenerationStep('Publishing live storefront & starter promo code...');
    const created = await createStoreWithProducts({
      ownerId: merchant.uid,
      brandName: brandName.trim(),
      tagline: tagline.trim(),
      logoType,
      logoIcon,
      logoUrl,
      accentColor,
      stylePreset,
      fontPair,
      heroLayout,
      architecture,
      category: category.trim(),
      currency,
      features,
      whatsappNumber: merchant.whatsappPhone,
      heroTitle: generated.heroTitle,
      heroSubtitle: generated.heroSubtitle,
      heroCta: generated.heroCta,
      heroImage: generated.heroImage,
      brandStoryHeadline: generated.brandStoryHeadline,
      brandStoryBody: generated.brandStoryBody,
      announcementText: generated.announcementText,
      categories: generated.categories,
      products: generated.products,
    });

    setNewlyCreatedStore(created);
    setDomainModalStore(created);
    setDomainModalPublished(true);
  };

  const handlePublishStarterTemplate = async () => {
    setErrorMsg('');
    setMissingApiKey(false);

    if (!brandName.trim() || !tagline.trim() || category.trim().length < 2) {
      setErrorMsg('Please provide a Brand Name, Tagline, and Store Category (at least 2 characters).');
      return;
    }

    setGenerating(true);
    try {
      const starterPayload = buildStarterStorePayload({
        brandName,
        tagline,
        stylePreset,
        category,
        currency,
      });
      await publishStoreFromPayload(starterPayload);
    } catch (err) {
      setErrorMsg(formatAppError(err, 'Could not publish starter storefront.'));
    } finally {
      setGenerating(false);
      setGenerationStep('');
    }
  };

  const handleGenerateSite = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setMissingApiKey(false);

    if (!brandName.trim() || !tagline.trim() || category.trim().length < 2) {
      setErrorMsg('Please provide a Brand Name, Tagline, and Store Category (at least 2 characters).');
      return;
    }

    setGenerating(true);
    setGenerationStep('Composing brand copy, variants & catalog...');

    try {
      const response = await fetch('/api/generate-store', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brandName: brandName.trim(),
          tagline: tagline.trim(),
          stylePreset,
          category: category.trim(),
          currency,
          features,
        }),
      });

      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      const rawBody = await response.text();
      const trimmedBody = rawBody.trim();
      const looksLikeHtml =
        contentType.includes('text/html') ||
        trimmedBody.startsWith('<!') ||
        trimmedBody.toLowerCase().startsWith('<html');

      if (looksLikeHtml || response.status === 404) {
        // Hosting environment routed /api/generate-store to static SPA HTML or route is unavailable:
        // Seamlessly build & publish a tailored starter storefront instead of blocking with an HTTP 200 error.
        setGenerationStep('Publishing tailored starter catalog & storefront...');
        const starterPayload = buildStarterStorePayload({
          brandName,
          tagline,
          stylePreset,
          category,
          currency,
        });
        await publishStoreFromPayload(starterPayload);
        return;
      }

      let data: Partial<GeneratedStorePayload> & { error?: string; code?: string } = {};
      if (trimmedBody) {
        try {
          data = JSON.parse(trimmedBody) as Partial<GeneratedStorePayload> & {
            error?: string;
            code?: string;
          };
        } catch {
          setMissingApiKey(true);
          throw new Error(
            `Store generator returned an unexpected response (HTTP ${response.status}). You can retry or publish immediately with the Starter Catalog below.`
          );
        }
      }

      if (!response.ok) {
        if (
          data.code === 'MISSING_API_KEY' ||
          response.status >= 500 ||
          (data.error && data.error.includes('GEMINI_API_KEY'))
        ) {
          setMissingApiKey(true);
        }
        throw new Error(
          data.error || `Storefront generation failed (HTTP ${response.status}).`
        );
      }

      if (!Array.isArray(data.products) || data.products.length === 0) {
        setGenerationStep('Publishing tailored starter catalog & storefront...');
        const starterPayload = buildStarterStorePayload({
          brandName,
          tagline,
          stylePreset,
          category,
          currency,
        });
        await publishStoreFromPayload(starterPayload);
        return;
      }

      const generated = data as GeneratedStorePayload;
      await publishStoreFromPayload(generated);
    } catch (err) {
      setMissingApiKey(true);
      setErrorMsg(formatAppError(err, 'Something went wrong while generating your store.'));
    } finally {
      setGenerating(false);
      setGenerationStep('');
    }
  };

  const handlePublishStore = async (store: StoreData) => {
    setPublishingId(store.id);
    try {
      if (!store.published) {
        await updateStoreDetails(store.id, { published: true });
      }
      setDomainModalStore({ ...store, published: true });
      setDomainModalPublished(true);
    } catch (err) {
      setErrorMsg(formatAppError(err, 'Could not publish store.'));
    } finally {
      setPublishingId(null);
    }
  };

  const handleCopyUrl = async (slug: string) => {
    const url = getStorePublicUrl(slug);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedSlug(slug);
      setTimeout(() => setCopiedSlug(null), 2000);
    } catch {
      setErrorMsg('Clipboard access denied.');
    }
  };

  const filteredStores = useMemo(() => {
    const q = storeSearch.trim().toLowerCase();
    return stores.filter((s) => {
      if (storeStatusFilter === 'live' && !s.published) return false;
      if (storeStatusFilter === 'paused' && s.published) return false;
      return (
        !q ||
        s.brandName.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.stylePreset.toLowerCase().includes(q)
      );
    });
  }, [stores, storeSearch, storeStatusFilter]);

  const liveCount = stores.filter((s) => s.published).length;
  const previewTheme = resolveStoreTheme(stylePreset, fontPair, heroLayout, architecture);
  const previewBrand = brandName.trim() || 'Atelier Noor';
  const previewTagline = tagline.trim() || 'Architectural objects for calm living';
  const previewSlug = slugifyBrand(previewBrand);
  const previewBtnText = getContrastTextColor(accentColor);
  const activeFeatureCount = Object.values(features).filter(Boolean).length;
  const setupChecklistDone =
    Number(brandName.trim().length >= 1) +
    Number(category.trim().length >= 2) +
    Number(tagline.trim().length >= 2);

  return (
    <div className="px-4 py-5 sm:px-6 lg:px-8 lg:py-7 max-w-[1440px] mx-auto space-y-6">
      {newlyCreatedStore && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="bg-[#0B0E14] text-white border border-white/10 rounded-2xl p-5 sm:p-6 shadow-md"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-400 mb-1">
                <Check className="w-4 h-4 shrink-0" />
                <span>Storefront Published Live · Code WELCOME10 Active</span>
              </div>
              <h2 className="text-lg font-semibold text-white truncate">
                {newlyCreatedStore.brandName} is ready for shoppers
              </h2>
              <p className="text-xs text-slate-400 mt-0.5 font-mono-tabular truncate">
                {getStorePublicUrl(newlyCreatedStore.slug)}
              </p>
              {typeof window !== 'undefined' && window.location.origin.includes('://ais-dev-') && (
                <p className="text-[11px] text-amber-300/90 mt-1.5 leading-relaxed">
                  Use <strong>Open New Tab</strong> to preview outside Studio, <strong>Share &amp; Export</strong> for standalone HTML, or AI Studio&apos;s top bar <strong>Share App</strong> for public <span className="font-mono-tabular">ais-pre-</span> links.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleCopyUrl(newlyCreatedStore.slug)}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-white/[0.08] border border-white/10 rounded-xl hover:bg-white/[0.14] whitespace-nowrap cursor-pointer transition-colors"
              >
                {copiedSlug === newlyCreatedStore.slug ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Link</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDomainModalStore(newlyCreatedStore);
                  setDomainModalPublished(true);
                }}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-white/[0.08] border border-white/10 rounded-xl hover:bg-white/[0.14] whitespace-nowrap cursor-pointer transition-colors"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Share &amp; Export</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAdmin(newlyCreatedStore.id)}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-white/[0.08] border border-white/10 rounded-xl hover:bg-white/[0.14] whitespace-nowrap cursor-pointer transition-colors"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>Manage Store</span>
              </button>
              <a
                href={getDevTabStoreUrl(newlyCreatedStore.slug)}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0B0E14] bg-white rounded-xl hover:bg-slate-100 whitespace-nowrap transition-colors"
              >
                <span>Open New Tab</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </motion.div>
      )}

      {mode === 'stores' ? (
        <section className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[#E6E4DE]">
            <div>
              <h2 className="text-2xl font-semibold text-[#121417] tracking-tight">
                Your Storefronts
              </h2>
              <p className="text-xs text-[#64686E] mt-1 font-mono-tabular">
                {stores.length} total · {liveCount} published live · {stores.length - liveCount} paused
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {stores.length > 0 && (
                <>
                  <div className="inline-flex p-0.5 rounded-xl bg-[#EAE8E1] border border-[#E0DDD4]">
                    {(
                      [
                        { id: 'all', label: `All (${stores.length})` },
                        { id: 'live', label: `Live (${liveCount})` },
                        { id: 'paused', label: `Paused (${stores.length - liveCount})` },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setStoreStatusFilter(tab.id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                          storeStatusFilter === tab.id
                            ? 'bg-white text-[#121417] shadow-xs'
                            : 'text-[#64686E] hover:text-[#121417]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  <div className="relative w-full sm:w-56">
                    <Search className="w-4 h-4 text-[#7B7F86] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={storeSearch}
                      onChange={(e) => setStoreSearch(e.target.value)}
                      placeholder="Search stores..."
                      className="w-full min-h-[40px] pl-10 pr-3.5 py-1.5 text-xs bg-white border border-[#E4E2DC] rounded-xl focus:outline-none focus:border-[#0B0E14]"
                    />
                  </div>
                </>
              )}
              <button
                type="button"
                onClick={onSwitchToStudio}
                className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0B0E14] rounded-xl hover:bg-[#1A202C] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>New Storefront</span>
              </button>
            </div>
          </div>

          {stores.length > 0 && (
            <div className="grid grid-cols-3 bg-white border border-[#E4E2DC] rounded-2xl divide-x divide-[#ECEAE3]">
              <div className="p-4 sm:p-5">
                <p className="text-xs font-medium text-[#64686E]">Storefronts</p>
                <p className="text-2xl font-semibold text-[#121417] font-mono-tabular mt-1">
                  {stores.length}
                </p>
              </div>
              <div className="p-4 sm:p-5">
                <p className="text-xs font-medium text-[#64686E]">Published Live</p>
                <p className="text-2xl font-semibold text-emerald-700 font-mono-tabular mt-1">
                  {liveCount}
                </p>
              </div>
              <div className="p-4 sm:p-5">
                <p className="text-xs font-medium text-[#64686E]">Draft / Paused</p>
                <p className="text-2xl font-semibold text-[#121417] font-mono-tabular mt-1">
                  {stores.length - liveCount}
                </p>
              </div>
            </div>
          )}

          {stores.length === 0 ? (
            <div className="bg-white border border-[#E4E2DC] rounded-2xl p-12 text-center">
              <Store className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-semibold text-[#121417] mb-1">
                No storefronts yet
              </h3>
              <p className="text-xs text-[#64686E] max-w-sm mx-auto mb-5 leading-relaxed">
                Design and publish your first storefront in Builder Studio to get a shareable live e-commerce link.
              </p>
              <button
                type="button"
                onClick={onSwitchToStudio}
                className="min-h-[44px] px-5 py-2.5 text-xs font-semibold text-white bg-[#0B0E14] hover:bg-[#1A202C] rounded-xl cursor-pointer transition-colors"
              >
                Open Builder Studio
              </button>
            </div>
          ) : filteredStores.length === 0 ? (
            <div className="bg-white border border-[#E4E2DC] rounded-2xl p-10 text-center text-xs text-[#64686E]">
              No stores match the current search or filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredStores.map((store) => (
                <article
                  key={store.id}
                  className="group bg-white border border-[#E4E2DC] hover:border-[#CFCBC0] rounded-2xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5"
                >
                  <div className="h-44 bg-slate-100 relative overflow-hidden">
                    <img
                      src={store.heroImage}
                      alt={store.brandName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                    <div className="absolute bottom-3.5 left-4 right-4 flex items-center justify-between gap-2 text-white">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <BrandMark
                          logoType={store.logoType}
                          logoIcon={store.logoIcon}
                          logoUrl={store.logoUrl}
                          accentColor={store.accentColor}
                          brandName={store.brandName}
                          size="sm"
                        />
                        <span className="font-semibold text-sm truncate">
                          {store.brandName}
                        </span>
                      </div>
                      <span
                        className={`text-[11px] font-semibold shrink-0 ${
                          store.published ? 'text-emerald-300' : 'text-amber-300'
                        }`}
                      >
                        {store.published ? 'Live' : 'Paused'}
                      </span>
                    </div>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <p className="text-xs text-[#64686E] mb-1.5 truncate">
                        {store.stylePreset} · {STORE_ARCHITECTURE_OPTIONS[resolveStoreTheme(store.stylePreset, store.fontPair, store.heroLayout, store.architecture).activeArchitecture].label} · {store.currency}
                      </p>
                      <p className="text-sm text-[#121417] line-clamp-2 leading-snug font-medium">
                        {store.tagline}
                      </p>
                      <div className="mt-3 flex items-center justify-between gap-2 pt-2.5 border-t border-[#F0EEE9]">
                        <p className="text-xs font-mono-tabular text-[#64686E] truncate">
                          /store/{store.slug}
                        </p>
                        <button
                          type="button"
                          onClick={() => handleCopyUrl(store.slug)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#121417] bg-[#F6F5F1] border border-[#E4E2DC] rounded-lg hover:bg-[#EAE8E1] shrink-0 cursor-pointer transition-colors"
                          title="Copy live storefront link"
                        >
                          {copiedSlug === store.slug ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-600" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy URL</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <a
                          href={getDevTabStoreUrl(store.slug)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#0B0E14] rounded-xl hover:bg-[#1A202C] whitespace-nowrap transition-colors"
                        >
                          <span>Open Store</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => onOpenAdmin(store.id)}
                          className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#121417] bg-[#F6F5F1] border border-[#E4E2DC] rounded-xl hover:bg-[#EAE8E1] whitespace-nowrap cursor-pointer transition-colors"
                        >
                          <LayoutDashboard className="w-3.5 h-3.5" />
                          <span>Manage Admin</span>
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={publishingId === store.id}
                          onClick={() => handlePublishStore(store)}
                          className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl hover:bg-emerald-100 whitespace-nowrap cursor-pointer transition-colors"
                        >
                          <Rocket className="w-3.5 h-3.5" />
                          <span>{store.published ? 'Share & Export' : 'Publish Live'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenStorefront(store.slug)}
                          className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#52565C] border border-[#E4E2DC] rounded-xl hover:bg-[#FAF9F6] hover:text-[#121417] whitespace-nowrap cursor-pointer transition-colors"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span>Preview Here</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : (
        <div className="space-y-5">
          {/* Top Studio Workbench Heading */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#E6E4DE]">
            <div>
              <h2 className="text-xl sm:text-2xl font-semibold text-[#121417] tracking-tight">
                Storefront Builder Workbench
              </h2>
              <p className="text-xs sm:text-sm text-[#64686E] mt-0.5">
                Pick a visual theme &amp; structural design architecture, customize brand details, and launch a live store with 8 products.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#64686E] font-mono-tabular shrink-0">
              <span className="px-2.5 py-1 rounded-lg bg-white border border-[#E4E2DC] text-[#121417] font-semibold">
                {STORE_ARCHITECTURE_OPTIONS[architecture].label}
              </span>
              <span>{stylePreset}</span>
              <span aria-hidden="true">·</span>
              <span>{currency}</span>
              <span aria-hidden="true">·</span>
              <span className={setupChecklistDone === 3 ? 'text-emerald-700 font-semibold' : ''}>
                {setupChecklistDone}/3 Ready
              </span>
            </div>
          </div>

          {/* Mobile Builder Mode Toggle (Customize vs Live Simulator) */}
          <div className="xl:hidden grid grid-cols-2 gap-1 p-1 bg-[#EAE8E1] border border-[#E0DDD4] rounded-2xl">
            <button
              type="button"
              onClick={() => setMobileBuilderPane('customize')}
              className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                mobileBuilderPane === 'customize'
                  ? 'bg-[#0B0E14] text-white'
                  : 'text-[#52565C] hover:text-[#121417]'
              }`}
            >
              Customize Brand
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileBuilderPane('preview');
                setPreviewDevice('mobile');
              }}
              className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                mobileBuilderPane === 'preview'
                  ? 'bg-[#0B0E14] text-white'
                  : 'text-[#52565C] hover:text-[#121417]'
              }`}
            >
              Live Preview
            </button>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Left: Structured 3-Panel Studio Inspector */}
            <form
              onSubmit={handleGenerateSite}
              className={`xl:col-span-7 space-y-5 ${
                mobileBuilderPane === 'customize' ? 'block' : 'hidden xl:block'
              }`}
            >
              {/* Panel 01: Brand Identity & Starter Kits */}
              <section className="bg-white border border-[#E4E2DC] rounded-2xl p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-[#EFECE6]">
                  <div>
                    <h3 className="text-base font-semibold text-[#121417] tracking-tight">
                      01. Brand Identity
                    </h3>
                    <p className="text-xs text-[#64686E] mt-0.5">
                      Pick a curated brand starter kit or type your own store details.
                    </p>
                  </div>
                  <span className="text-xs font-mono-tabular text-[#64686E] shrink-0">
                    8 products · Promo ready
                  </span>
                </div>

                {/* Quick Brand Starters */}
                <div data-tour="starter-kits">
                  <p className="text-xs font-medium text-[#52565C] mb-2">Quick-Start Brand Kits</p>
                  <div className="flex overflow-x-auto scrollbar-none sm:flex-wrap gap-2 pb-1">
                    {BRAND_STARTER_TEMPLATES.map((tpl) => {
                      const active = brandName === tpl.brandName && stylePreset === tpl.stylePreset;
                      const tplAccent = STYLE_PRESETS[tpl.stylePreset].defaultAccent;
                      return (
                        <button
                          key={tpl.label}
                          type="button"
                          onClick={() => applyStarterTemplate(tpl)}
                          className={`min-h-[36px] inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-xl border transition-all whitespace-nowrap cursor-pointer ${
                            active
                              ? 'bg-[#0B0E14] text-white border-[#0B0E14] shadow-xs'
                              : 'bg-[#FAF9F6] text-[#3B3F46] border-[#E4E2DC] hover:border-[#BFC4CE] hover:bg-white'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/15"
                            style={{ backgroundColor: tplAccent }}
                          />
                          <span>{tpl.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#3B3F46] mb-1.5">
                      Brand Name
                    </label>
                    <input
                      type="text"
                      required
                      value={brandName}
                      onChange={(e) => setBrandName(e.target.value)}
                      placeholder="Atelier Noor"
                      maxLength={80}
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-[#DFDCD4] rounded-xl bg-[#FAF9F6] focus:bg-white focus:border-[#0B0E14] focus:outline-none transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#3B3F46] mb-1.5">
                      Store Category
                    </label>
                    <input
                      type="text"
                      required
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      placeholder="Ceramic Homeware & Objects"
                      maxLength={80}
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-[#DFDCD4] rounded-xl bg-[#FAF9F6] focus:bg-white focus:border-[#0B0E14] focus:outline-none transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3B3F46] mb-1.5">
                    Brand Tagline
                  </label>
                  <input
                    type="text"
                    required
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                    placeholder="Sculptural stoneware and brass objects crafted for daily rituals"
                    maxLength={160}
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-[#DFDCD4] rounded-xl bg-[#FAF9F6] focus:bg-white focus:border-[#0B0E14] focus:outline-none transition-colors"
                  />
                </div>

                {/* Brand Mark & Accent */}
                <div className="pt-4 border-t border-[#EFECE6] space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-medium text-[#3B3F46] flex items-center gap-1.5">
                      <Palette className="w-3.5 h-3.5 text-[#64686E]" />
                      <span>Brand Mark &amp; Accent Color</span>
                    </label>
                    <div className="inline-flex p-0.5 bg-[#EAE8E1] rounded-xl text-xs">
                      <button
                        type="button"
                        onClick={() => setLogoType('icon')}
                        className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          logoType === 'icon'
                            ? 'bg-white text-[#121417] shadow-xs'
                            : 'text-[#64686E] hover:text-[#121417]'
                        }`}
                      >
                        Icon Mark
                      </button>
                      <button
                        type="button"
                        onClick={() => setLogoType('image')}
                        className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          logoType === 'image'
                            ? 'bg-white text-[#121417] shadow-xs'
                            : 'text-[#64686E] hover:text-[#121417]'
                        }`}
                      >
                        Upload Logo
                      </button>
                    </div>
                  </div>

                  {logoType === 'icon' ? (
                    <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
                      {LOGO_ICON_OPTIONS.map((iconName) => (
                        <button
                          key={iconName}
                          type="button"
                          onClick={() => setLogoIcon(iconName)}
                          className={`min-h-[44px] rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
                            logoIcon === iconName
                              ? 'border-[#0B0E14] ring-2 ring-[#0B0E14]/12 bg-[#FAF9F6] scale-[1.03]'
                              : 'border-[#E4E2DC] hover:border-[#BFC4CE] bg-white'
                          }`}
                          title={iconName}
                        >
                          <BrandMark
                            logoType="icon"
                            logoIcon={iconName}
                            logoUrl=""
                            accentColor={accentColor}
                            brandName={previewBrand}
                            size="sm"
                          />
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="flex items-center gap-4">
                      <BrandMark
                        logoType={logoUrl ? 'image' : 'icon'}
                        logoIcon={logoIcon}
                        logoUrl={logoUrl}
                        accentColor={accentColor}
                        brandName={previewBrand}
                        size="lg"
                      />
                      <label className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#121417] bg-[#FAF9F6] border border-[#E4E2DC] rounded-xl hover:bg-[#EAE8E1] cursor-pointer transition-colors">
                        <Upload className="w-4 h-4" />
                        <span>{logoUrl ? 'Replace Logo' : 'Choose Logo Image'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleLogoUpload}
                          className="sr-only"
                        />
                      </label>
                      {logoUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            setLogoUrl('');
                            setLogoType('icon');
                          }}
                          className="min-h-[44px] px-3 py-2 text-xs font-medium text-[#64686E] hover:text-red-600 cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-[#64686E] mr-1">Accent:</span>
                      {ACCENT_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setAccentColor(hex)}
                          aria-label={`Select color ${hex}`}
                          className={`w-7 h-7 rounded-full border-2 transition-transform cursor-pointer ${
                            accentColor.toLowerCase() === hex.toLowerCase()
                              ? 'border-[#0B0E14] scale-110 ring-2 ring-[#0B0E14]/15'
                              : 'border-white shadow-xs hover:scale-105'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                      <input
                        type="color"
                        value={accentColor}
                        onChange={(e) => setAccentColor(e.target.value)}
                        aria-label="Custom accent color"
                        className="w-7 h-7 rounded-lg border border-[#E4E2DC] cursor-pointer p-0.5 bg-white"
                      />
                    </div>
                    <span className="text-xs font-mono-tabular text-[#64686E] uppercase">
                      {accentColor}
                    </span>
                  </div>
                </div>
              </section>

              {/* Panel 02: Style & Typography System */}
              <section
                data-tour="theme-style"
                className="bg-white border border-[#E4E2DC] rounded-2xl p-5 sm:p-6 space-y-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[#EFECE6]">
                  <div>
                    <h3 className="text-base font-semibold text-[#121417] tracking-tight">
                      02. Theme, Typography &amp; Layout
                    </h3>
                    <p className="text-xs text-[#64686E] mt-0.5">
                      Choose from {Object.keys(STYLE_PRESETS).length} complete theme systems, font pairings, and hero grids.
                    </p>
                  </div>
                  <div className="inline-flex items-center p-0.5 rounded-xl bg-[#EAE8E1] border border-[#E0DDD4]">
                    {(
                      [
                        { id: 'all', label: 'All (12)' },
                        { id: 'light', label: 'Light (8)' },
                        { id: 'dark', label: 'Dark (4)' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setStyleMoodFilter(tab.id)}
                        className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                          styleMoodFilter === tab.id
                            ? 'bg-white text-[#121417] shadow-xs'
                            : 'text-[#64686E] hover:text-[#121417]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Theme Specimen Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
                  {(Object.keys(STYLE_PRESETS) as StylePreset[])
                    .filter((presetKey) => {
                      if (styleMoodFilter === 'light') return !STYLE_PRESETS[presetKey].isDark;
                      if (styleMoodFilter === 'dark') return STYLE_PRESETS[presetKey].isDark;
                      return true;
                    })
                    .map((presetKey) => {
                      const cfg = STYLE_PRESETS[presetKey];
                      const selected = stylePreset === presetKey;
                      return (
                        <button
                          key={presetKey}
                          type="button"
                          onClick={() => handleStyleChange(presetKey)}
                          className={`text-left p-3 rounded-xl border transition-all cursor-pointer flex items-center gap-3 ${
                            selected
                              ? 'border-[#0B0E14] ring-2 ring-[#0B0E14]/12 bg-[#FAF9F6]'
                              : 'border-[#E4E2DC] hover:border-[#BFC4CE] bg-white'
                          }`}
                        >
                          <div
                            className={`w-14 h-12 shrink-0 border ${cfg.border} ${cfg.pageBg} ${cfg.textPrimary} ${cfg.radiusCard} flex flex-col items-center justify-between p-1.5 overflow-hidden`}
                          >
                            <span className={`text-sm font-semibold leading-none mt-0.5 ${cfg.headingClass}`}>
                              Aa
                            </span>
                            <span
                              className="w-full h-1.5 rounded-full"
                              style={{ backgroundColor: cfg.defaultAccent }}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <span className={`text-sm font-semibold text-[#121417] truncate ${cfg.headingClass}`}>
                                {cfg.label}
                              </span>
                              <span className="text-[11px] font-mono-tabular text-[#64686E] shrink-0">
                                {cfg.isDark ? 'Dark' : 'Light'}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#64686E] leading-snug mt-0.5 line-clamp-2">
                              {cfg.subtitle}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                </div>

                {/* Structural Website Architecture Picker */}
                <div className="pt-4 border-t border-[#EFECE6]">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div>
                      <label className="text-xs font-medium text-[#3B3F46] block">
                        Website Design Architecture
                      </label>
                      <p className="text-[11px] text-[#64686E]">
                        Changes navigation bar structure, card anatomy, aspect ratio &amp; page rhythm.
                      </p>
                    </div>
                    <span className="text-[11px] font-mono-tabular text-[#64686E]">
                      {STORE_ARCHITECTURE_OPTIONS[architecture].cardAspect}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                    {(Object.keys(STORE_ARCHITECTURE_OPTIONS) as StoreArchitecture[]).map((archKey) => {
                      const info = STORE_ARCHITECTURE_OPTIONS[archKey];
                      const active = architecture === archKey;
                      return (
                        <button
                          key={archKey}
                          type="button"
                          onClick={() => setArchitecture(archKey)}
                          className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-2 ${
                            active
                              ? 'border-[#0B0E14] ring-2 ring-[#0B0E14]/12 bg-[#FAF9F6]'
                              : 'border-[#E4E2DC] hover:border-[#BFC4CE] bg-white'
                          }`}
                        >
                          <ArchitectureWireframe arch={archKey} active={active} />
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[11px] font-semibold text-[#121417] truncate">
                              {info.label.split(' ')[0]}
                            </span>
                            {active && <Check className="w-3 h-3 text-[#0B0E14] shrink-0" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-[#64686E] mt-2">
                    Active: <strong className="text-[#121417]">{STORE_ARCHITECTURE_OPTIONS[architecture].label}</strong> —{' '}
                    {STORE_ARCHITECTURE_OPTIONS[architecture].tagline}
                  </p>
                </div>

                {/* Typography Pairing Picker */}
                <div className="pt-4 border-t border-[#EFECE6]">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <label className="text-xs font-medium text-[#3B3F46]">
                      Typography Pairing
                    </label>
                    <span className="text-xs text-[#64686E]">
                      {FONT_PAIR_OPTIONS[fontPair].fontNames}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {(Object.keys(FONT_PAIR_OPTIONS) as StoreFontPair[]).map((fpKey) => {
                      const fp = FONT_PAIR_OPTIONS[fpKey];
                      const active = fontPair === fpKey;
                      return (
                        <button
                          key={fpKey}
                          type="button"
                          onClick={() => setFontPair(fpKey)}
                          className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                            active
                              ? 'border-[#0B0E14] ring-2 ring-[#0B0E14]/12 bg-[#FAF9F6]'
                              : 'border-[#E4E2DC] hover:border-[#BFC4CE] bg-white'
                          }`}
                        >
                          <span className={`block text-lg leading-tight text-[#121417] truncate ${fp.headingClass}`}>
                            {fp.specimen}
                          </span>
                          <span className="block text-[11px] font-semibold text-[#121417] mt-1 truncate">
                            {fp.label}
                          </span>
                          <span className="block text-[10px] text-[#64686E] truncate">
                            {fp.fontNames}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Hero Composition Layout with Visual Wireframes */}
                <div className="pt-4 border-t border-[#EFECE6]">
                  <label className="block text-xs font-medium text-[#3B3F46] mb-3">
                    Hero Composition Layout
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                    {HERO_LAYOUT_OPTIONS.map((opt) => {
                      const active = heroLayout === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setHeroLayout(opt.id)}
                          className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-2 ${
                            active
                              ? 'border-[#0B0E14] ring-2 ring-[#0B0E14]/12 bg-[#FAF9F6]'
                              : 'border-[#E4E2DC] hover:border-[#BFC4CE] bg-white'
                          }`}
                        >
                          <HeroLayoutWireframe layout={opt.id} active={active} />
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-semibold text-[#121417] truncate">
                              {opt.label.split(' ')[0]}
                            </span>
                            {active && <Check className="w-3.5 h-3.5 text-[#0B0E14] shrink-0" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-[#64686E] mt-2">
                    Selected: <strong className="text-[#121417]">{HERO_LAYOUT_OPTIONS.find((h) => h.id === heroLayout)?.label}</strong> —{' '}
                    {HERO_LAYOUT_OPTIONS.find((h) => h.id === heroLayout)?.desc}
                  </p>
                </div>
              </section>

              {/* Panel 03: Currency, Modules & Launch */}
              <section className="bg-white border border-[#E4E2DC] rounded-2xl p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-[#EFECE6]">
                  <div>
                    <h3 className="text-base font-semibold text-[#121417] tracking-tight">
                      03. Currency &amp; Storefront Modules
                    </h3>
                    <p className="text-xs text-[#64686E] mt-0.5">
                      Set checkout currency and conversion modules before launching.
                    </p>
                  </div>
                  <span className="text-xs font-mono-tabular text-[#64686E] shrink-0">
                    {activeFeatureCount}/4 enabled
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-xs font-medium text-[#3B3F46] mb-1.5">
                      Store Currency
                    </label>
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-[#DFDCD4] rounded-xl bg-[#FAF9F6] focus:bg-white focus:border-[#0B0E14] focus:outline-none"
                    >
                      {CURRENCY_OPTIONS.map((curr) => (
                        <option key={curr.code} value={curr.code}>
                          {curr.label}
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-[#64686E] mt-2 leading-relaxed">
                      All starter products, cart totals, and promo discounts scale cleanly in {currency}.
                    </p>
                  </div>

                  <div className="space-y-2.5 text-xs">
                    {(
                      [
                        ['freeShippingBar', 'Free Shipping Bar'],
                        ['flashSaleBanner', 'Flash Sale Banner'],
                        ['expressCheckout', 'Express Checkout'],
                        ['whatsappSupport', 'WhatsApp Support'],
                      ] as const
                    ).map(([key, label]) => {
                      const on = features[key];
                      return (
                        <button
                          key={key}
                          type="button"
                          role="switch"
                          aria-checked={on}
                          onClick={() =>
                            setFeatures((prev) => ({ ...prev, [key]: !prev[key] }))
                          }
                          className="w-full flex items-center justify-between py-1.5 px-3 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] hover:border-[#DFDCD4] cursor-pointer text-left transition-colors"
                        >
                          <span className="font-medium text-[#121417]">{label}</span>
                          <span
                            className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                              on ? 'bg-[#0B0E14] justify-end' : 'bg-slate-300 justify-start'
                            }`}
                          >
                            <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {errorMsg && (
                  <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 space-y-2.5">
                    <p className="leading-relaxed">{errorMsg}</p>
                    {missingApiKey && (
                      <div className="pt-2 border-t border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <span className="text-[11px] text-red-800">
                          Want to publish right now without AI?
                        </span>
                        <button
                          type="button"
                          disabled={generating}
                          onClick={handlePublishStarterTemplate}
                          className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#0B0E14] text-white text-xs font-semibold hover:bg-[#1A202C] cursor-pointer whitespace-nowrap"
                        >
                          Publish with Starter Catalog (No AI)
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div data-tour="publish-btn" className="pt-2 grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <button
                    type="submit"
                    disabled={generating}
                    className="sm:col-span-8 min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#0B0E14] rounded-xl hover:bg-[#1A202C] active:scale-[0.99] disabled:opacity-70 transition-all cursor-pointer shadow-xs"
                  >
                    {generating ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{generationStep || 'Generating storefront...'}</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 text-amber-300" />
                        <span>Generate &amp; Publish E-Commerce Site</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={generating}
                    onClick={handlePublishStarterTemplate}
                    className="sm:col-span-4 min-h-[48px] inline-flex items-center justify-center gap-1.5 px-4 py-3 text-xs font-semibold text-[#121417] bg-[#F6F5F1] border border-[#DFDCD4] rounded-xl hover:bg-[#EAE8E1] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Rocket className="w-3.5 h-3.5" />
                    <span>Quick Publish</span>
                  </button>
                </div>
              </section>
            </form>

            {/* Right: Refined Browser & Device Live Canvas */}
            <aside
              className={`xl:col-span-5 xl:sticky xl:top-5 space-y-3 ${
                mobileBuilderPane === 'preview' ? 'block' : 'hidden xl:block'
              }`}
            >
              <div data-tour="live-canvas" className="bg-[#0B0E14] border border-white/10 rounded-2xl overflow-hidden shadow-xl">
                {/* Browser Top Bar */}
                <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                      <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
                      <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
                      <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
                    </div>
                    <div className="min-w-0 flex-1 px-3 py-1 rounded-lg bg-white/[0.06] border border-white/[0.07] text-[11px] font-mono-tabular text-slate-300 truncate">
                      /store/{previewSlug}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {(simBagCount > 0 || simSavedCount > 0) && (
                      <button
                        type="button"
                        onClick={() => {
                          setSimBagCount(0);
                          setSimSaved({});
                        }}
                        title="Reset interactive preview counts"
                        aria-label="Reset preview counts"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <div className="inline-flex p-0.5 bg-white/10 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setPreviewDevice('desktop')}
                        className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                          previewDevice === 'desktop'
                            ? 'bg-white text-[#0B0E14]'
                            : 'text-slate-400 hover:text-white'
                        }`}
                        aria-label="Desktop preview"
                      >
                        <Monitor className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewDevice('mobile')}
                        className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                          previewDevice === 'mobile'
                            ? 'bg-white text-[#0B0E14]'
                            : 'text-slate-400 hover:text-white'
                        }`}
                        aria-label="Mobile preview"
                      >
                        <Smartphone className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Live Canvas Viewport */}
                <div className="p-4 sm:p-5 studio-grid-dark flex justify-center">
                  <div
                    className={`${
                      previewDevice === 'mobile'
                        ? 'w-[300px] rounded-[28px] border-[6px] border-[#252B37] shadow-2xl'
                        : 'w-full rounded-xl border border-white/15 shadow-2xl'
                    } overflow-hidden transition-all duration-200 ${previewTheme.pageBg} ${previewTheme.textPrimary} ${previewTheme.bodyClass}`}
                  >
                    {previewDevice === 'mobile' && (
                      <div className="bg-[#1A202B] py-1.5 flex justify-center">
                        <span className="w-16 h-1.5 rounded-full bg-white/20" />
                      </div>
                    )}

                    {(features.freeShippingBar || features.flashSaleBanner) && (
                      <div
                        className="px-3 py-1.5 text-[10px] text-center font-medium truncate"
                        style={{ backgroundColor: accentColor, color: previewBtnText }}
                      >
                        {features.flashSaleBanner
                          ? 'Flash Drop Active · Code WELCOME10 for 10% Off'
                          : `Complimentary shipping over ${formatMoney(75, currency)} · Code WELCOME10`}
                      </div>
                    )}

                    {/* Architectural Simulator Header */}
                    {architecture === 'AtelierEditorial' || architecture === 'BoutiqueGallery' ? (
                      <div className={`px-3.5 py-2.5 border-b ${previewTheme.border} grid grid-cols-3 items-center gap-2`}>
                        <div className={`flex items-center gap-2 text-[9px] uppercase tracking-wider ${previewTheme.textMuted}`}>
                          <span>Shop</span>
                          <span className="hidden sm:inline">Story</span>
                        </div>
                        <div className="flex items-center justify-center gap-1.5 min-w-0">
                          <BrandMark
                            logoType={logoType}
                            logoIcon={logoIcon}
                            logoUrl={logoUrl}
                            accentColor={accentColor}
                            brandName={previewBrand}
                            size="sm"
                          />
                          <span className={`text-xs font-semibold truncate ${previewTheme.headingClass}`}>
                            {previewBrand}
                          </span>
                        </div>
                        <div className="flex items-center justify-end gap-2 shrink-0">
                          <User className={`w-3 h-3 ${previewTheme.textMuted}`} />
                          <button
                            type="button"
                            onClick={() => setSimSaved({})}
                            title="Reset simulated wishlist"
                            className={`inline-flex items-center gap-1 text-[10px] font-medium cursor-pointer ${
                              simSavedCount > 0 ? 'text-rose-500' : previewTheme.textMuted
                            }`}
                          >
                            <Heart className={`w-3 h-3 ${simSavedCount > 0 ? 'fill-rose-500 text-rose-500' : ''}`} />
                            <span className="font-mono-tabular">{simSavedCount}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setSimBagCount(0)}
                            className={`text-[10px] font-mono-tabular ${previewTheme.textMuted} cursor-pointer`}
                          >
                            Bag ({simBagCount})
                          </button>
                        </div>
                      </div>
                    ) : architecture === 'TechBlueprint' ? (
                      <div className={`px-3.5 py-2.5 border-b ${previewTheme.border} flex items-center justify-between gap-2`}>
                        <div className="flex items-center gap-1.5 min-w-0">
                          <BrandMark
                            logoType={logoType}
                            logoIcon={logoIcon}
                            logoUrl={logoUrl}
                            accentColor={accentColor}
                            brandName={previewBrand}
                            size="sm"
                          />
                          <span className={`text-xs font-semibold truncate ${previewTheme.headingClass}`}>
                            {previewBrand}
                          </span>
                        </div>
                        <div className={`hidden sm:flex items-center gap-1.5 px-2 py-1 rounded border ${previewTheme.border} ${previewTheme.surfaceBg} text-[9px] font-mono-tabular ${previewTheme.textMuted} flex-1 max-w-[140px]`}>
                          <Search className="w-2.5 h-2.5 shrink-0" />
                          <span className="truncate">Search SKU...</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <User className={`w-3 h-3 ${previewTheme.textMuted}`} />
                          <button
                            type="button"
                            onClick={() => setSimSaved({})}
                            className={`inline-flex items-center gap-1 text-[10px] font-mono-tabular cursor-pointer ${simSavedCount > 0 ? 'text-rose-500' : previewTheme.textMuted}`}
                          >
                            <Heart className={`w-3 h-3 ${simSavedCount > 0 ? 'fill-rose-500 text-rose-500' : ''}`} />
                            <span>{simSavedCount}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setSimBagCount(0)}
                            className={`text-[10px] font-mono-tabular ${previewTheme.textMuted} cursor-pointer`}
                          >
                            ({simBagCount})
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className={`border-b ${previewTheme.border}`}>
                        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <BrandMark
                              logoType={logoType}
                              logoIcon={logoIcon}
                              logoUrl={logoUrl}
                              accentColor={accentColor}
                              brandName={previewBrand}
                              size="sm"
                            />
                            <span
                              className={`text-xs font-semibold truncate ${previewTheme.headingClass} ${
                                architecture === 'StreetMagazine' ? 'uppercase tracking-wider' : ''
                              }`}
                            >
                              {previewBrand}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className={`inline-flex items-center gap-1 text-[10px] ${previewTheme.textMuted}`}>
                              <User className="w-3 h-3" />
                              <span className="hidden sm:inline">Account</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => setSimSaved({})}
                              className={`inline-flex items-center gap-1 text-[10px] font-medium cursor-pointer ${
                                simSavedCount > 0 ? 'text-rose-500' : previewTheme.textMuted
                              }`}
                            >
                              <Heart className={`w-3 h-3 ${simSavedCount > 0 ? 'fill-rose-500 text-rose-500' : ''}`} />
                              <span className="font-mono-tabular">{simSavedCount}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setSimBagCount(0)}
                              className={`text-[10px] font-mono-tabular ${previewTheme.textMuted} cursor-pointer`}
                            >
                              Bag ({simBagCount})
                            </button>
                          </div>
                        </div>
                        {architecture === 'OrganicJournal' && (
                          <div className={`px-3.5 py-1 border-t ${previewTheme.border} ${previewTheme.surfaceBg} flex items-center gap-3 text-[9px] ${previewTheme.textMuted}`}>
                            <span className="font-semibold underline">All Craft</span>
                            <span>New Drop</span>
                            <span>Archive</span>
                          </div>
                        )}
                      </div>
                    )}

                    {heroLayout === 'Minimal' ? (
                      <div className="p-4 text-center space-y-2.5">
                        <p className={`text-[9px] uppercase tracking-[0.2em] ${previewTheme.textMuted}`}>
                          {category} · {fontPair}
                        </p>
                        <h3 className={`text-xl font-semibold leading-tight ${previewTheme.headingClass}`}>
                          {previewBrand}
                        </h3>
                        <p className={`text-[11px] line-clamp-2 max-w-[240px] mx-auto ${previewTheme.textMuted}`}>
                          {previewTagline}
                        </p>
                        <span
                          className={`inline-block px-3.5 py-1 text-[10px] font-semibold ${previewTheme.radiusButton}`}
                          style={{ backgroundColor: accentColor, color: previewBtnText }}
                        >
                          Shop Collection
                        </span>
                        <div className={`h-28 overflow-hidden border ${previewTheme.border} ${previewTheme.radiusCard} mt-2`}>
                          <img
                            src={previewTheme.defaultHeroImage}
                            alt="Storefront preview"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      </div>
                    ) : heroLayout === 'Lookbook' ? (
                      <div className="p-3 grid grid-cols-12 gap-2.5 items-stretch">
                        <div className={`col-span-6 p-3 border ${previewTheme.border} ${previewTheme.cardBg} ${previewTheme.radiusCard} flex flex-col justify-between`}>
                          <div>
                            <p className={`text-[8px] uppercase tracking-[0.18em] mb-1.5 ${previewTheme.textMuted}`}>
                              {stylePreset}
                            </p>
                            <h3 className={`text-base font-semibold leading-tight mb-1.5 ${previewTheme.headingClass}`}>
                              {previewBrand}
                            </h3>
                            <p className={`text-[10px] line-clamp-2 ${previewTheme.textMuted}`}>
                              {previewTagline}
                            </p>
                          </div>
                          <span
                            className={`inline-block w-fit mt-2 px-2.5 py-1 text-[9px] font-semibold ${previewTheme.radiusButton}`}
                            style={{ backgroundColor: accentColor, color: previewBtnText }}
                          >
                            Shop Collection
                          </span>
                        </div>
                        <div className={`col-span-6 h-36 overflow-hidden border ${previewTheme.border} ${previewTheme.radiusCard}`}>
                          <img
                            src={previewTheme.defaultHeroImage}
                            alt="Lookbook preview"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      </div>
                    ) : heroLayout === 'Showcase' ? (
                      <div className="p-3">
                        <div className={`border ${previewTheme.border} ${previewTheme.cardBg} ${previewTheme.radiusCard} overflow-hidden grid grid-cols-12`}>
                          <div className="col-span-7 p-3 flex flex-col justify-between">
                            <div>
                              <h3 className={`text-base font-semibold leading-tight mb-1 ${previewTheme.headingClass}`}>
                                {previewBrand}
                              </h3>
                              <p className={`text-[10px] line-clamp-2 mb-2 ${previewTheme.textMuted}`}>
                                {previewTagline}
                              </p>
                              <span
                                className={`inline-block px-2.5 py-1 text-[9px] font-semibold ${previewTheme.radiusButton}`}
                                style={{ backgroundColor: accentColor, color: previewBtnText }}
                              >
                                Shop Collection
                              </span>
                            </div>
                            <div className={`grid grid-cols-3 gap-1 pt-2 mt-2 border-t ${previewTheme.border} text-[8px] font-mono-tabular ${previewTheme.textMuted}`}>
                              <span>8 Items</span>
                              <span>4 Lines</span>
                              <span>Tracked</span>
                            </div>
                          </div>
                          <div className="col-span-5 h-36 overflow-hidden">
                            <img
                              src={previewTheme.defaultHeroImage}
                              alt="Showcase preview"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="relative h-48 overflow-hidden">
                        <AnimatePresence mode="wait">
                          <motion.img
                            key={previewTheme.defaultHeroImage}
                            src={previewTheme.defaultHeroImage}
                            alt="Storefront preview"
                            referrerPolicy="no-referrer"
                            initial={{ opacity: 0.4, scale: 1.04 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0.4 }}
                            transition={{ duration: 0.3 }}
                            className="w-full h-full object-cover"
                          />
                        </AnimatePresence>
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
                        <div
                          className={`absolute bottom-3.5 left-4 right-4 text-white ${
                            heroLayout === 'Cinematic' ? 'text-center flex flex-col items-center' : ''
                          }`}
                        >
                          <h3 className={`text-lg font-semibold leading-tight mb-1 ${previewTheme.headingClass}`}>
                            {previewBrand}
                          </h3>
                          <p className="text-[11px] text-white/85 line-clamp-2 mb-2.5 max-w-[260px]">
                            {previewTagline}
                          </p>
                          <span
                            className={`inline-block px-3 py-1 text-[10px] font-semibold ${previewTheme.radiusButton}`}
                            style={{ backgroundColor: accentColor, color: previewBtnText }}
                          >
                            Shop Collection
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Architectural Sub-Hero Strip */}
                    {architecture === 'AtelierEditorial' ? (
                      <div className={`grid grid-cols-4 border-y ${previewTheme.border} ${previewTheme.surfaceBg} divide-x ${previewTheme.border}`}>
                        {['Editions', 'Materials', 'Craft', 'Dispatch'].map((ch, idx) => (
                          <div key={ch} className="px-2 py-1.5">
                            <p className={`text-[7px] font-mono-tabular ${previewTheme.textMuted}`}>0{idx + 1}</p>
                            <p className="text-[9px] font-semibold truncate">{ch}</p>
                          </div>
                        ))}
                      </div>
                    ) : architecture === 'TechBlueprint' ? (
                      <div className={`grid grid-cols-4 border-y ${previewTheme.border} ${previewTheme.surfaceBg} divide-x ${previewTheme.border}`}>
                        {['SPEC', 'STOCK', 'TRACK', 'CARE'].map((sp, idx) => (
                          <div key={sp} className="px-2 py-1.5 font-mono-tabular">
                            <p className={`text-[7px] ${previewTheme.textMuted}`}>// 0{idx + 1}</p>
                            <p className="text-[8px] font-bold truncate">{sp}</p>
                          </div>
                        ))}
                      </div>
                    ) : architecture === 'BoutiqueGallery' ? (
                      <div className={`grid grid-cols-3 border-y ${previewTheme.border} ${previewTheme.surfaceBg} divide-x ${previewTheme.border} text-center`}>
                        {['Curated', 'Crafted', 'Tracked'].map((pl) => (
                          <div key={pl} className={`py-1.5 text-[9px] font-medium ${previewTheme.headingClass}`}>
                            {pl}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className={`border-y ${previewTheme.border} overflow-hidden py-1.5 select-none`}>
                        <div className="animate-karto-marquee items-center">
                          {[0, 1].map((dup) => (
                            <span
                              key={dup}
                              className={`text-[9px] uppercase tracking-[0.18em] font-medium whitespace-nowrap pr-6 ${previewTheme.textMuted}`}
                            >
                              {previewBrand} · {category} · Code WELCOME10 · Tracked Dispatch ·{' '}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Architectural Product Card Grid */}
                    <div className="p-3.5 grid grid-cols-2 gap-2.5">
                      {[
                        {
                          title: 'Signature Piece',
                          sku: 'CRK-01',
                          price: 128,
                          img: '/src/assets/images/product_studio_object_1796050237149.jpg',
                        },
                        {
                          title: 'Studio Edition',
                          sku: 'CRK-02',
                          price: 215,
                          img: '/src/assets/images/product_botanical_skincare_1796095326610.jpg',
                        },
                      ].map((demo, idx) => {
                        const isStreetFlagship = architecture === 'StreetMagazine' && idx === 0;
                        return (
                          <div
                            key={demo.title}
                            className={`${previewTheme.cardBg} border ${previewTheme.border} ${previewTheme.radiusCard} overflow-hidden relative ${
                              isStreetFlagship ? 'col-span-2 grid grid-cols-2' : ''
                            }`}
                          >
                            {architecture === 'TechBlueprint' && !isStreetFlagship && (
                              <div className={`px-2 py-1 border-b ${previewTheme.border} ${previewTheme.surfaceBg} flex items-center justify-between text-[8px] font-mono-tabular ${previewTheme.textMuted}`}>
                                <span>0{idx + 1} // {demo.sku}</span>
                                <span className="text-emerald-500 font-semibold">IN STOCK</span>
                              </div>
                            )}
                            <div className={architecture === 'OrganicJournal' ? 'p-1.5 pb-0' : ''}>
                              <div
                                className={`${
                                  isStreetFlagship ? 'h-full min-h-[84px]' : previewTheme.cardAspect
                                } overflow-hidden ${previewTheme.surfaceBg} relative ${
                                  architecture === 'OrganicJournal' ? 'rounded-lg' : ''
                                }`}
                              >
                                <img
                                  src={demo.img}
                                  alt={demo.title}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                                <motion.button
                                  type="button"
                                  whileTap={{ scale: 0.82 }}
                                  onClick={() =>
                                    setSimSaved((s) => ({ ...s, [demo.title]: !s[demo.title] }))
                                  }
                                  aria-label={`Save ${demo.title}`}
                                  className={`absolute top-1.5 right-1.5 w-6 h-6 rounded-full border ${previewTheme.border} ${
                                    previewTheme.isDark ? 'bg-[#14171F]/90 text-white' : 'bg-white/90 text-[#121417]'
                                  } flex items-center justify-center shadow-xs cursor-pointer`}
                                >
                                  <motion.span
                                    animate={
                                      simSaved[demo.title]
                                        ? { scale: [1, 1.45, 0.9, 1.1, 1] }
                                        : { scale: 1 }
                                    }
                                    transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
                                    className="inline-flex items-center justify-center"
                                  >
                                    <Heart
                                      className={`w-3 h-3 ${
                                        simSaved[demo.title] ? 'fill-rose-500 text-rose-500' : ''
                                      }`}
                                    />
                                  </motion.span>
                                </motion.button>
                              </div>
                            </div>
                            <div
                              className={`p-2.5 flex ${
                                architecture === 'BoutiqueGallery'
                                  ? 'flex-col items-center text-center gap-1'
                                  : isStreetFlagship
                                    ? 'flex-col justify-between gap-2'
                                    : 'items-center justify-between gap-1.5'
                              }`}
                            >
                              <div className="min-w-0">
                                {isStreetFlagship && (
                                  <p className={`text-[8px] font-mono-tabular uppercase tracking-wider ${previewTheme.textMuted}`}>
                                    Flagship Drop
                                  </p>
                                )}
                                {architecture === 'AtelierEditorial' && (
                                  <p className={`text-[8px] font-mono-tabular ${previewTheme.textMuted}`}>
                                    No. 0{idx + 1}
                                  </p>
                                )}
                                <p className="text-[11px] font-medium truncate">{demo.title}</p>
                                <p className={`text-[11px] font-mono-tabular mt-0.5 ${previewTheme.textMuted}`}>
                                  {formatMoney(demo.price, currency)}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => setSimBagCount((c) => c + 1)}
                                className={`${
                                  isStreetFlagship ? 'w-full h-6 px-2 text-[9px] font-semibold' : 'w-6 h-6 shrink-0'
                                } flex items-center justify-center gap-1 ${previewTheme.radiusButton} cursor-pointer`}
                                style={{ backgroundColor: accentColor, color: previewBtnText }}
                                aria-label={`Simulate adding ${demo.title}`}
                              >
                                <Plus className="w-3 h-3" />
                                {isStreetFlagship && <span>Add Drop</span>}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Live Spec Summary Footer inside Canvas */}
                <div className="px-4 py-2.5 border-t border-white/10 bg-[#090C11] flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span className="truncate">
                    {stylePreset} · {STORE_ARCHITECTURE_OPTIONS[architecture].label} · {heroLayout}
                  </span>
                  <span className="font-mono-tabular text-slate-300 shrink-0">
                    Click heart or + to test
                  </span>
                </div>
              </div>
            </aside>
          </div>
        </div>
      )}

      {domainModalStore && (
        <ShareDomainModal
          store={domainModalStore}
          isOpen={Boolean(domainModalStore)}
          justPublished={domainModalPublished}
          onClose={() => {
            setDomainModalStore(null);
            setDomainModalPublished(false);
          }}
          onOpenStorefront={onOpenStorefront}
        />
      )}
    </div>
  );
}
