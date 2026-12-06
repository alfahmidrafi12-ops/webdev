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
  Plus,
  Rocket,
  Search,
  Share2,
  Smartphone,
  Sparkles,
  Store,
  Upload,
} from 'lucide-react';
import {
  CurrencyCode,
  GeneratedStorePayload,
  HeroLayout,
  MerchantProfile,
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
  const [accentColor, setAccentColor] = useState<string>('#18181B');
  const [stylePreset, setStylePreset] = useState<StylePreset>('Minimal Luxe');
  const [fontPair, setFontPair] = useState<StoreFontPair>('Couture');
  const [heroLayout, setHeroLayout] = useState<HeroLayout>('Split');
  const [category, setCategory] = useState(merchant.primaryNiche || 'Home Goods & Ceramics');
  const [currency, setCurrency] = useState<CurrencyCode>(merchant.defaultCurrency || 'USD');
  const [features, setFeatures] = useState<StoreFeatures>({
    freeShippingBar: true,
    flashSaleBanner: false,
    expressCheckout: true,
    whatsappSupport: true,
  });

  const [storeSearch, setStoreSearch] = useState('');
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
    setLogoType('icon');
    setLogoIcon(tpl.logoIcon);
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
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

      const rawBody = await response.text();
      let data: Partial<GeneratedStorePayload> & { error?: string; code?: string } = {};
      if (rawBody) {
        try {
          data = JSON.parse(rawBody) as Partial<GeneratedStorePayload> & {
            error?: string;
            code?: string;
          };
        } catch {
          if (response.status === 404) {
            setMissingApiKey(true);
            throw new Error(
              'Store generator API route (/api/generate-store) was not found. Redeploy with the /api folder and GEMINI_API_KEY configured.'
            );
          }
          throw new Error(
            `Store generator returned an unexpected response (HTTP ${response.status}). Please verify GEMINI_API_KEY in your hosting environment.`
          );
        }
      }

      if (!response.ok) {
        if (
          data.code === 'MISSING_API_KEY' ||
          (data.error && data.error.includes('GEMINI_API_KEY'))
        ) {
          setMissingApiKey(true);
        }
        throw new Error(
          data.error || `Storefront generation failed (HTTP ${response.status}).`
        );
      }

      const generated = data as GeneratedStorePayload;
      await publishStoreFromPayload(generated);
    } catch (err) {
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
    return stores.filter(
      (s) =>
        !q ||
        s.brandName.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.stylePreset.toLowerCase().includes(q)
    );
  }, [stores, storeSearch]);

  const liveCount = stores.filter((s) => s.published).length;
  const previewTheme = resolveStoreTheme(stylePreset, fontPair, heroLayout);
  const previewBrand = brandName.trim() || 'Atelier Noor';
  const previewTagline = tagline.trim() || 'Architectural objects for calm living';
  const previewSlug = slugifyBrand(previewBrand);
  const previewBtnText = getContrastTextColor(accentColor);

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      {newlyCreatedStore && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="bg-[#0D1016] text-white border border-white/10 rounded-2xl p-5 sm:p-6 shadow-md"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-400 mb-1">
                <Check className="w-4 h-4" />
                <span>Storefront Published Live · Code WELCOME10 Active</span>
              </div>
              <h2 className="text-lg font-semibold text-white truncate">
                {newlyCreatedStore.brandName} is ready for shoppers
              </h2>
              <p className="text-xs text-slate-400 mt-0.5 font-mono-tabular truncate">
                {getStorePublicUrl(newlyCreatedStore.slug)}
              </p>
              {typeof window !== 'undefined' && window.location.origin.includes('://ais-dev-') && (
                <p className="text-[11px] text-amber-300/90 mt-1">
                  Use <strong>New Tab</strong> to open outside Studio, click <strong>Share &amp; Export</strong> to download standalone HTML, or click <strong>Share App</strong> in AI Studio&apos;s top bar for public <span className="font-mono-tabular">ais-pre-</span> links.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleCopyUrl(newlyCreatedStore.slug)}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-white/10 border border-white/10 rounded-xl hover:bg-white/15 cursor-pointer"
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
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-white/10 border border-white/10 rounded-xl hover:bg-white/15 cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Share &amp; Export</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAdmin(newlyCreatedStore.id)}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-white/10 border border-white/10 rounded-xl hover:bg-white/15 cursor-pointer"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>Manage Store</span>
              </button>
              <a
                href={getDevTabStoreUrl(newlyCreatedStore.slug)}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0D1016] bg-white rounded-xl hover:bg-slate-100"
              >
                <span>Open New Tab</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </motion.div>
      )}

      {mode === 'stores' ? (
        <section className="space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-[#121417] tracking-tight">
                Your Storefronts
              </h2>
              <p className="text-xs text-[#64686E] mt-0.5 font-mono-tabular">
                {stores.length} total · {liveCount} live · {stores.length - liveCount} paused
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              {stores.length > 0 && (
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={storeSearch}
                    onChange={(e) => setStoreSearch(e.target.value)}
                    placeholder="Filter stores..."
                    className="w-full min-h-[42px] pl-10 pr-3.5 py-2 text-xs bg-white border border-[#E4E2DC] rounded-xl focus:outline-none"
                  />
                </div>
              )}
              <button
                type="button"
                onClick={onSwitchToStudio}
                className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0D1016] rounded-xl hover:bg-[#1C222E] cursor-pointer shrink-0"
              >
                <Sparkles className="w-4 h-4" />
                <span>New Storefront</span>
              </button>
            </div>
          </div>

          {stores.length > 0 && (
            <div className="grid grid-cols-3 gap-3 sm:gap-4">
              <div className="bg-white border border-[#E4E2DC] rounded-2xl p-4">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#64686E]">
                  Storefronts
                </p>
                <p className="text-xl sm:text-2xl font-semibold text-[#121417] font-mono-tabular mt-1">
                  {stores.length}
                </p>
              </div>
              <div className="bg-white border border-[#E4E2DC] rounded-2xl p-4">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#64686E]">
                  Published Live
                </p>
                <p className="text-xl sm:text-2xl font-semibold text-emerald-700 font-mono-tabular mt-1">
                  {liveCount}
                </p>
              </div>
              <div className="bg-white border border-[#E4E2DC] rounded-2xl p-4">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#64686E]">
                  Draft / Paused
                </p>
                <p className="text-xl sm:text-2xl font-semibold text-[#121417] font-mono-tabular mt-1">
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
              <p className="text-xs text-[#64686E] max-w-sm mx-auto mb-5">
                Create your first storefront in Builder Studio to publish a live e-commerce link.
              </p>
              <button
                type="button"
                onClick={onSwitchToStudio}
                className="min-h-[44px] px-5 py-2.5 text-xs font-semibold text-white bg-[#0D1016] rounded-xl cursor-pointer"
              >
                Open Builder Studio
              </button>
            </div>
          ) : filteredStores.length === 0 ? (
            <div className="bg-white border border-[#E4E2DC] rounded-2xl p-10 text-center text-xs text-[#64686E]">
              No stores match &ldquo;{storeSearch}&rdquo;.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredStores.map((store) => (
                <article
                  key={store.id}
                  className="group bg-white border border-[#E4E2DC] rounded-2xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 shadow-xs"
                >
                  <div className="h-40 bg-slate-100 relative overflow-hidden">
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
                      <span className="text-[11px] font-medium text-white/90 shrink-0">
                        {store.published ? 'Live' : 'Draft'}
                      </span>
                    </div>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <p className="text-xs text-[#64686E] mb-1">
                        {store.stylePreset} · {store.category} · {store.currency}
                      </p>
                      <p className="text-sm text-[#121417] line-clamp-2 leading-snug">
                        {store.tagline}
                      </p>
                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <p className="text-xs font-mono-tabular text-[#7B7F86] truncate">
                          /store/{store.slug}
                        </p>
                        <button
                          type="button"
                          onClick={() => handleCopyUrl(store.slug)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#52565C] bg-[#FAF9F6] border border-[#E4E2DC] rounded-lg hover:bg-[#ECEAE4] shrink-0 cursor-pointer"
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
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-3 border-t border-[#F0EEE9]">
                      <button
                        type="button"
                        onClick={() => onOpenAdmin(store.id)}
                        className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#121417] bg-[#F6F5F1] rounded-xl hover:bg-[#ECEAE4] cursor-pointer"
                      >
                        <LayoutDashboard className="w-3.5 h-3.5" />
                        <span>Admin</span>
                      </button>
                      <a
                        href={getDevTabStoreUrl(store.slug)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#0D1016] rounded-xl hover:bg-[#1C222E]"
                      >
                        <span>New Tab</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <button
                        type="button"
                        disabled={publishingId === store.id}
                        onClick={() => handlePublishStore(store)}
                        className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl hover:bg-emerald-100 cursor-pointer"
                      >
                        <Rocket className="w-3.5 h-3.5" />
                        <span>{store.published ? 'Publish / Export' : 'Publish Live'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenStorefront(store.slug)}
                        className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#52565C] border border-[#E4E2DC] rounded-xl hover:bg-[#FAF9F6] cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>In-App View</span>
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : (
        <div className="space-y-4">
          {/* Mobile Builder Mode Toggle (Customize vs Live Simulator) */}
          <div className="xl:hidden grid grid-cols-2 gap-1 p-1 bg-white border border-[#E4E2DC] rounded-2xl shadow-xs">
            <button
              type="button"
              onClick={() => setMobileBuilderPane('customize')}
              className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                mobileBuilderPane === 'customize'
                  ? 'bg-[#0D1016] text-white'
                  : 'text-[#64686E] hover:text-[#121417]'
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
                  ? 'bg-[#0D1016] text-white'
                  : 'text-[#64686E] hover:text-[#121417]'
              }`}
            >
              Live Preview
            </button>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left: Tactile Studio Inspector Form */}
          <form
            onSubmit={handleGenerateSite}
            className={`xl:col-span-7 bg-white border border-[#E4E2DC] rounded-2xl p-5 sm:p-7 space-y-6 shadow-xs ${
              mobileBuilderPane === 'customize' ? 'block' : 'hidden xl:block'
            }`}
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#F0EEE9]">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7B7F86] mb-1">
                  01 · Brand Identity &amp; Starter Kits
                </p>
                <h2 className="text-lg sm:text-xl font-semibold text-[#121417] tracking-tight">
                  Create a Flagship Storefront
                </h2>
                <p className="text-xs text-[#64686E] mt-0.5">
                  Start from a curated brand blueprint or enter your own identity.
                </p>
              </div>
              <span className="text-xs font-mono-tabular text-[#7B7F86] shrink-0">
                8 items + promo
              </span>
            </div>

            {/* Quick Brand Starters */}
            <div data-tour="starter-kits">
              <p className="text-xs font-medium text-[#64686E] mb-2">Quick-Start Brand Kits</p>
              <div className="flex overflow-x-auto scrollbar-none sm:flex-wrap gap-2 pb-1">
                {BRAND_STARTER_TEMPLATES.map((tpl) => {
                  const active = brandName === tpl.brandName && stylePreset === tpl.stylePreset;
                  return (
                    <button
                      key={tpl.label}
                      type="button"
                      onClick={() => applyStarterTemplate(tpl)}
                      className={`min-h-[34px] px-3 py-1.5 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#0D1016] text-white border-[#0D1016]'
                          : 'bg-[#FAF9F6] text-[#52565C] border-[#E4E2DC] hover:border-slate-300 hover:text-[#121417]'
                      }`}
                    >
                      {tpl.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Brand Name
                </label>
                <input
                  type="text"
                  required
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  placeholder="Atelier Noor"
                  maxLength={80}
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-[#E4E2DC] rounded-xl bg-[#FAF9F6] focus:bg-white transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Store Category
                </label>
                <input
                  type="text"
                  required
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Ceramic Homeware & Objects"
                  maxLength={80}
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-[#E4E2DC] rounded-xl bg-[#FAF9F6] focus:bg-white transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Brand Tagline
              </label>
              <input
                type="text"
                required
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="Sculptural stoneware and brass objects crafted for daily rituals"
                maxLength={160}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-[#E4E2DC] rounded-xl bg-[#FAF9F6] focus:bg-white transition-colors"
              />
            </div>

            {/* Brand Logo & Accent */}
            <div className="border-t border-[#F0EEE9] pt-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-slate-700">
                  Brand Mark & Accent Color
                </label>
                <div className="inline-flex p-0.5 bg-[#F2F0EA] rounded-xl text-xs">
                  <button
                    type="button"
                    onClick={() => setLogoType('icon')}
                    className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
                      logoType === 'icon'
                        ? 'bg-white text-[#121417] shadow-xs'
                        : 'text-slate-600 hover:text-[#121417]'
                    }`}
                  >
                    Icon
                  </button>
                  <button
                    type="button"
                    onClick={() => setLogoType('image')}
                    className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
                      logoType === 'image'
                        ? 'bg-white text-[#121417] shadow-xs'
                        : 'text-slate-600 hover:text-[#121417]'
                    }`}
                  >
                    Upload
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
                          ? 'border-[#0D1016] ring-2 ring-[#0D1016]/15 bg-[#FAF9F6]'
                          : 'border-[#E4E2DC] hover:border-slate-300'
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
                  <label className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-[#FAF9F6] border border-[#E4E2DC] rounded-xl hover:bg-slate-100 cursor-pointer">
                    <Upload className="w-4 h-4" />
                    <span>Choose Logo Image</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      className="sr-only"
                    />
                  </label>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <span className="text-xs text-[#64686E] mr-1">Accent:</span>
                {ACCENT_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setAccentColor(hex)}
                    aria-label={`Select color ${hex}`}
                    className={`w-8 h-8 rounded-full border-2 transition-transform cursor-pointer ${
                      accentColor.toLowerCase() === hex.toLowerCase()
                        ? 'border-[#0D1016] scale-110'
                        : 'border-white shadow-sm'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  aria-label="Custom accent color"
                  className="w-8 h-8 rounded-lg border border-[#E4E2DC] cursor-pointer p-0.5 bg-white"
                />
              </div>
            </div>

            {/* Tactile Design Style Specimen Cards */}
            <div data-tour="theme-style" className="border-t border-[#F0EEE9] pt-5 space-y-5">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7B7F86] mb-1">
                      02 · Style &amp; Typography System
                    </p>
                    <label className="block text-xs font-medium text-slate-700">
                      Design Style System ({Object.keys(STYLE_PRESETS).length} Themes)
                    </label>
                  </div>
                  <div className="inline-flex items-center p-0.5 rounded-lg bg-[#F1EFEA] border border-[#E4E2DC]">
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
                        className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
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
                          className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer flex items-center gap-3 ${
                            selected
                              ? 'border-[#0D1016] ring-2 ring-[#0D1016]/12 bg-[#FAF9F6]'
                              : 'border-[#E4E2DC] hover:border-slate-300 bg-white'
                          }`}
                        >
                          <div
                            className={`w-13 h-11 shrink-0 border ${cfg.border} ${cfg.pageBg} ${cfg.textPrimary} ${cfg.radiusCard} flex flex-col items-center justify-between p-1.5 overflow-hidden`}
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
                              <span className="text-[10px] text-[#7B7F86] shrink-0">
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
              </div>

              {/* Typography Pairing Picker */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <label className="text-xs font-medium text-slate-700">
                    Typography Font Pairing
                  </label>
                  <span className="text-[11px] text-[#64686E]">
                    {FONT_PAIR_OPTIONS[fontPair].fontNames}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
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
                            ? 'border-[#0D1016] ring-2 ring-[#0D1016]/12 bg-[#FAF9F6]'
                            : 'border-[#E4E2DC] hover:border-slate-300 bg-white'
                        }`}
                      >
                        <span className={`block text-lg leading-tight text-[#121417] ${fp.headingClass}`}>
                          {fp.specimen}
                        </span>
                        <span className="block text-[11px] font-semibold text-[#121417] mt-1">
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

              {/* Hero Composition Layout */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-2.5">
                  Hero Composition Layout
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {HERO_LAYOUT_OPTIONS.map((opt) => {
                    const active = heroLayout === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setHeroLayout(opt.id)}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          active
                            ? 'border-[#0D1016] ring-2 ring-[#0D1016]/12 bg-[#FAF9F6]'
                            : 'border-[#E4E2DC] hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-semibold text-[#121417]">{opt.label}</span>
                          {active && <Check className="w-3.5 h-3.5 text-[#0D1016] shrink-0" />}
                        </div>
                        <p className="text-[11px] text-[#64686E] leading-snug">{opt.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Currency & Tactile Feature Switches */}
            <div className="border-t border-[#F0EEE9] pt-5 space-y-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7B7F86]">
                03 · Currency &amp; Storefront Modules
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Store Currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-[#E4E2DC] rounded-xl bg-[#FAF9F6] focus:bg-white"
                >
                  {CURRENCY_OPTIONS.map((curr) => (
                    <option key={curr.code} value={curr.code}>
                      {curr.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-2">
                  Storefront Modules
                </label>
                <div className="space-y-2.5 text-xs text-slate-700">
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
                        className="w-full flex items-center justify-between py-1 cursor-pointer text-left"
                      >
                        <span className="font-medium text-[#121417]">{label}</span>
                        <span
                          className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                            on ? 'bg-[#0D1016] justify-end' : 'bg-slate-300 justify-start'
                          }`}
                        >
                          <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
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
                      className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#0D1016] text-white text-xs font-semibold hover:bg-[#1C222E] cursor-pointer whitespace-nowrap"
                    >
                      Publish with Starter Catalog (No AI)
                    </button>
                  </div>
                )}
              </div>
            )}

            <div data-tour="publish-btn" className="space-y-2.5">
              <button
                type="submit"
                disabled={generating}
                className="w-full min-h-[50px] inline-flex items-center justify-center gap-2.5 px-6 py-3.5 text-sm font-semibold text-white bg-[#0D1016] rounded-xl hover:bg-[#1C222E] active:scale-[0.99] disabled:opacity-70 transition-all cursor-pointer shadow-sm"
              >
                {generating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{generationStep || 'Generating storefront...'}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Generate & Publish E-Commerce Site</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={generating}
                onClick={handlePublishStarterTemplate}
                className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-[#52565C] bg-[#FAF9F6] border border-[#E4E2DC] rounded-xl hover:bg-[#F2F0EA] hover:text-[#121417] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <Rocket className="w-3.5 h-3.5" />
                <span>Quick Publish with Starter Catalog (Without AI)</span>
              </button>
            </div>
          </form>

          {/* Right: Obsidian Hardware & Browser Simulator */}
          <aside
            className={`xl:col-span-5 xl:sticky xl:top-4 space-y-4 ${
              mobileBuilderPane === 'preview' ? 'block' : 'hidden xl:block'
            }`}
          >
            <div data-tour="live-canvas" className="bg-[#0D1016] border border-white/10 rounded-2xl overflow-hidden shadow-xl">
              <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                <div className="min-w-0">
                  <span className="text-xs font-semibold text-white block truncate">
                    Live Canvas · {stylePreset}
                  </span>
                  <span className="text-[11px] font-mono-tabular text-slate-400 truncate block">
                    /store/{previewSlug}
                  </span>
                </div>
                <div className="inline-flex p-0.5 bg-white/10 rounded-lg shrink-0">
                  <button
                    type="button"
                    onClick={() => setPreviewDevice('desktop')}
                    className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                      previewDevice === 'desktop'
                        ? 'bg-white text-[#0D1016]'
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
                        ? 'bg-white text-[#0D1016]'
                        : 'text-slate-400 hover:text-white'
                    }`}
                    aria-label="Mobile preview"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="p-4 studio-grid-dark flex justify-center">
                  <div
                    className={`${
                      previewDevice === 'mobile'
                        ? 'w-[292px] rounded-[28px] border-[6px] border-[#262C38] shadow-2xl'
                        : 'w-full rounded-xl border border-white/15 shadow-2xl'
                    } overflow-hidden transition-all duration-200 ${previewTheme.pageBg} ${previewTheme.textPrimary} ${previewTheme.bodyClass}`}
                  >
                    {previewDevice === 'mobile' && (
                      <div className="bg-[#1B202B] py-1.5 flex justify-center">
                        <span className="w-16 h-1.5 rounded-full bg-white/20" />
                      </div>
                    )}

                    {(features.freeShippingBar || features.flashSaleBanner) && (
                      <div
                        className="px-3 py-1 text-[10px] text-center font-medium truncate"
                        style={{ backgroundColor: accentColor, color: previewBtnText }}
                      >
                        {features.flashSaleBanner
                          ? 'Flash Drop Active · Code WELCOME10 for 10% Off'
                          : `Complimentary shipping over ${formatMoney(75, currency)} · Code WELCOME10`}
                      </div>
                    )}

                    <div className={`px-4 py-3 border-b ${previewTheme.border} flex items-center justify-between`}>
                      <div className="flex items-center gap-2 min-w-0">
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
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setSimSaved({})}
                          title="Click to reset simulated wishlist"
                          className={`inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer transition-colors ${
                            simSavedCount > 0 ? 'text-rose-500' : previewTheme.textMuted
                          }`}
                        >
                          <Heart
                            className={`w-3 h-3 ${
                              simSavedCount > 0 ? 'fill-rose-500 text-rose-500' : ''
                            }`}
                          />
                          <span className="hidden sm:inline">Wishlist</span>
                          <motion.span
                            key={`sim-wish-count-${simSavedCount}`}
                            initial={{ scale: 1.28 }}
                            animate={{ scale: 1 }}
                            transition={{ type: 'spring', stiffness: 500, damping: 20 }}
                            className={`inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full font-mono-tabular text-[10px] font-semibold ${
                              simSavedCount > 0
                                ? 'bg-rose-600 text-white'
                                : previewTheme.isDark
                                  ? 'bg-white/12 text-white/80'
                                  : 'bg-black/8 text-current'
                            }`}
                          >
                            {simSavedCount}
                          </motion.span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSimBagCount(0)}
                          title="Click to reset simulated bag"
                          className={`text-[11px] font-mono-tabular ${previewTheme.textMuted} shrink-0 cursor-pointer`}
                        >
                          Bag ({simBagCount})
                        </button>
                      </div>
                    </div>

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
                      <div className="relative h-44 overflow-hidden">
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

                  <div className="p-3.5 grid grid-cols-2 gap-2.5">
                    {[
                      {
                        title: 'Signature Piece',
                        price: 128,
                        compare: 160,
                        img: '/src/assets/images/product_studio_object_1796050237149.jpg',
                      },
                      {
                        title: 'Studio Edition',
                        price: 215,
                        compare: 0,
                        img: '/src/assets/images/product_botanical_skincare_1796095326610.jpg',
                      },
                    ].map((demo) => (
                      <div
                        key={demo.title}
                        className={`${previewTheme.cardBg} border ${previewTheme.border} ${previewTheme.radiusCard} overflow-hidden relative`}
                      >
                        <div className="aspect-[4/3] overflow-hidden bg-stone-100 relative">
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
                            className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-white/90 text-[#121417] flex items-center justify-center shadow-xs cursor-pointer"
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
                        <div className="p-2.5 flex items-center justify-between gap-1.5">
                          <div className="min-w-0">
                            <p className="text-[11px] font-medium truncate">{demo.title}</p>
                            <p className={`text-[11px] font-mono-tabular mt-0.5 ${previewTheme.textMuted}`}>
                              {formatMoney(demo.price, currency)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSimBagCount((c) => c + 1)}
                            className={`w-6 h-6 shrink-0 flex items-center justify-center ${previewTheme.radiusButton} cursor-pointer`}
                            style={{ backgroundColor: accentColor, color: previewBtnText }}
                            aria-label={`Simulate adding ${demo.title}`}
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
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
