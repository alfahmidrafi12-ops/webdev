import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  Globe,
  Layers,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { STYLE_PRESETS, getContrastTextColor } from '../lib/storePresets';
import { StylePreset } from '../types/commerce';

interface LandingAuthViewProps {
  onSignIn: () => void;
  signingIn: boolean;
  authError: string;
}

const SHOWCASE_MODES: Array<{
  preset: StylePreset;
  brand: string;
  tagline: string;
  slug: string;
  revenue: string;
  orders: number;
  promo: string;
  items: Array<{ name: string; price: string; compare?: string; variant: string; img: string }>;
}> = [
  {
    preset: 'Minimal Luxe',
    brand: 'Atelier Noor',
    tagline: 'Sculptural stoneware & brushed brass objects for calm living',
    slug: '/store/atelier-noor',
    revenue: '$4,820.00',
    orders: 38,
    promo: 'WELCOME10 · 10% Off',
    items: [
      {
        name: 'Amber Glass Vessel',
        price: '$68.00',
        compare: '$85.00',
        variant: 'Warm Sand',
        img: '/src/assets/images/product_studio_object_1796050237149.jpg',
      },
      {
        name: 'Travertine Incense Tray',
        price: '$94.00',
        variant: 'Raw Limestone',
        img: '/src/assets/images/hero_warm_organic_1796050236803.jpg',
      },
    ],
  },
  {
    preset: 'Cyber Tech',
    brand: 'Monolith Audio',
    tagline: 'Precision CNC-machined acoustic instruments & desk hardware',
    slug: '/store/monolith-audio',
    revenue: '$12,490.00',
    orders: 64,
    promo: 'STUDIO15 · 15% Off',
    items: [
      {
        name: 'Anodized Field Monitor',
        price: '$245.00',
        compare: '$290.00',
        variant: 'Space Slate',
        img: '/src/assets/images/product_tech_device_1796050237684.jpg',
      },
      {
        name: 'Rotary DAC Controller',
        price: '$180.00',
        variant: 'Brushed Alloy',
        img: '/src/assets/images/hero_cyber_tech_1796050236676.jpg',
      },
    ],
  },
  {
    preset: 'Street Bold',
    brand: 'Verve Technical',
    tagline: 'Weatherproof utility outerwear & heavyweight architectural gear',
    slug: '/store/verve-technical',
    revenue: '$9,640.00',
    orders: 51,
    promo: 'DROP04 · Express Ship',
    items: [
      {
        name: 'Heavyweight Field Jacket',
        price: '$210.00',
        compare: '$250.00',
        variant: 'Charcoal · M/L',
        img: '/src/assets/images/hero_street_bold_1796095325152.jpg',
      },
      {
        name: 'Canvas Utility Tote',
        price: '$64.00',
        variant: 'Matte Black',
        img: '/src/assets/images/product_apparel_tote_1796050238137.jpg',
      },
    ],
  },
  {
    preset: 'Warm Organic',
    brand: 'Solis Pantry',
    tagline: 'Small-batch botanicals, raw stoneware & sunlit table linens',
    slug: '/store/solis-pantry',
    revenue: '$3,190.00',
    orders: 29,
    promo: 'HARVEST · Free Ship',
    items: [
      {
        name: 'Botanical Elixir Trio',
        price: '$72.00',
        compare: '$88.00',
        variant: '100ml Set',
        img: '/src/assets/images/product_botanical_skincare_1796095326610.jpg',
      },
      {
        name: 'Olivewood Serving Set',
        price: '$78.00',
        variant: 'Natural Grain',
        img: '/src/assets/images/hero_minimal_luxe_1796050236948.jpg',
      },
    ],
  },
  {
    preset: 'Pastel Boutique',
    brand: 'Aura Maison',
    tagline: 'Botanical extrait perfumes & sculptural stone vanity objects',
    slug: '/store/aura-maison',
    revenue: '$6,410.00',
    orders: 43,
    promo: 'ATELIER · Gift Box',
    items: [
      {
        name: 'Solstice Eau de Parfum',
        price: '$135.00',
        compare: '$160.00',
        variant: '50ml Flacon',
        img: '/src/assets/images/hero_pastel_boutique_1796095326082.jpg',
      },
      {
        name: 'Calendula Face Cream',
        price: '$58.00',
        variant: '50ml Jar',
        img: '/src/assets/images/product_botanical_skincare_1796095326610.jpg',
      },
    ],
  },
];

export function LandingAuthView({
  onSignIn,
  signingIn,
  authError,
}: LandingAuthViewProps) {
  const [activeShowcaseIdx, setActiveShowcaseIdx] = useState(0);
  const [showcaseSurface, setShowcaseSurface] = useState<'storefront' | 'checkout'>('storefront');
  const [demoBagCount, setDemoBagCount] = useState(2);
  const [justAddedDemo, setJustAddedDemo] = useState<string | null>(null);

  const current = SHOWCASE_MODES[activeShowcaseIdx];
  const theme = STYLE_PRESETS[current.preset];
  const btnText = getContrastTextColor(theme.defaultAccent);

  const handleDemoAdd = (itemName: string) => {
    setDemoBagCount((c) => c + 1);
    setJustAddedDemo(itemName);
    setTimeout(() => setJustAddedDemo((prev) => (prev === itemName ? null : prev)), 1100);
  };

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-[#F6F5F1] text-[#121417] grid grid-cols-1 lg:grid-cols-12">
      {/* Left: Editorial Sign-In Atelier */}
      <div className="lg:col-span-5 bg-white border-b lg:border-b-0 lg:border-r border-[#E4E2DC] flex flex-col justify-between p-6 sm:p-10 lg:p-12">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/aistudio/Metallic_C_and_S_Emblem_88927f2e.png"
              alt="Crecker Studio logo"
              className="w-9 h-9 rounded-xl object-cover bg-black shrink-0 shadow-sm border border-black/10"
            />
            <span className="text-base font-bold tracking-tight text-[#121417]">
              Crecker Studio
            </span>
          </div>
          <span className="text-xs font-medium text-[#64686E]">
            Commerce Platform
          </span>
        </div>

        <div className="my-10 lg:my-0 max-w-md">
          <p className="text-xs font-medium text-[#64686E] mb-3">
            Storefront Builder · Checkout & Coupons · Merchant Admin
          </p>
          <h1
            className="text-3xl sm:text-[2.65rem] font-semibold text-[#121417] tracking-tight leading-[1.06] mb-4"
            style={{ textWrap: 'balance' }}
          >
            Build a{' '}
            <span className="font-serif-editorial italic font-normal">
              flagship
            </span>{' '}
            storefront ready to sell today.
          </h1>
          <p className="text-[15px] text-[#52565C] leading-relaxed mb-7">
            Design your brand identity, generate tailored products with variants and reviews, publish an instant storefront link with promo codes and order tracking, and run fulfillment from one clean console.
          </p>

          <button
            type="button"
            onClick={onSignIn}
            disabled={signingIn}
            className="group w-full min-h-[50px] inline-flex items-center justify-center gap-3 px-6 py-3.5 text-sm font-semibold text-white bg-[#0D1016] rounded-xl hover:bg-[#1C222E] active:scale-[0.99] disabled:opacity-60 transition-all cursor-pointer shadow-sm"
          >
            <span>{signingIn ? 'Connecting workspace...' : 'Continue with Google'}</span>
            <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </button>

          {authError && (
            <p className="mt-4 text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
              {authError}
            </p>
          )}

          <div className="mt-8 pt-6 border-t border-[#ECEAE4] space-y-4">
            <div className="flex items-start gap-3">
              <Sparkles className="w-4 h-4 text-[#121417] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-[#121417]">5 Complete Design Systems & 8-Item Catalogs</p>
                <p className="text-xs text-[#64686E] mt-0.5">
                  Tailored variants, compare-at pricing, customer reviews, wishlists, and promo codes out of the box.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Globe className="w-4 h-4 text-[#121417] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-[#121417]">Live Store Link, Order Tracking & Custom DNS</p>
                <p className="text-xs text-[#64686E] mt-0.5">
                  Instant shareable checkout link with Express Checkout, Cash on Delivery, and CNAME routing.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-[#121417] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-[#121417]">Commercial Merchant Console</p>
                <p className="text-xs text-[#64686E] mt-0.5">
                  Revenue analytics, low-stock alerts, coupon rules, CSV order exports, and subscriber management.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="text-xs text-[#7B7F86] flex items-center justify-between pt-4 border-t border-[#F0EEE9]">
          <span>Crecker Studio</span>
          <span>Web & Mobile Commerce</span>
        </div>
      </div>

      {/* Right: Interactive Obsidian Architectural Showcase Stage */}
      <div className="lg:col-span-7 studio-grid-dark p-6 sm:p-10 lg:p-12 flex flex-col items-center justify-center overflow-hidden">
        <div className="w-full max-w-2xl space-y-4">
          {/* Interactive Theme & Mode Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white/[0.06] border border-white/10">
              {SHOWCASE_MODES.map((item, idx) => {
                const isActive = idx === activeShowcaseIdx;
                return (
                  <button
                    key={item.preset}
                    type="button"
                    onClick={() => setActiveShowcaseIdx(idx)}
                    className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'bg-white text-[#0D1016]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {item.preset}
                  </button>
                );
              })}
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/[0.06] border border-white/10">
              <button
                type="button"
                onClick={() => setShowcaseSurface('storefront')}
                className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  showcaseSurface === 'storefront' ? 'bg-white text-[#0D1016]' : 'text-slate-300 hover:text-white'
                }`}
              >
                Storefront
              </button>
              <button
                type="button"
                onClick={() => setShowcaseSurface('checkout')}
                className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  showcaseSurface === 'checkout' ? 'bg-white text-[#0D1016]' : 'text-slate-300 hover:text-white'
                }`}
              >
                Cart & Track
              </button>
            </div>
          </div>

          {/* Floating App Frame */}
          <AnimatePresence mode="wait">
            <motion.div
              key={`${current.preset}-${showcaseSurface}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="bg-[#141922] border border-white/12 rounded-2xl shadow-2xl overflow-hidden"
            >
              {/* App Window Chrome */}
              <div className="h-11 px-4 border-b border-white/10 bg-[#0F131A] flex items-center justify-between">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Layers className="w-4 h-4 text-slate-300 shrink-0" />
                  <span className="text-xs font-semibold text-white truncate">
                    {current.brand} · {current.promo}
                  </span>
                </div>
                <span className="text-xs font-mono-tabular text-slate-400 shrink-0">
                  {current.slug}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12">
                {/* Embedded Admin Rail */}
                <div className="sm:col-span-4 border-b sm:border-b-0 sm:border-r border-white/10 p-4 flex flex-col justify-between bg-[#10151D]">
                  <div className="space-y-1.5">
                    <div className="px-3 py-2 rounded-lg bg-white text-[#0D1016] text-xs font-semibold">
                      Overview
                    </div>
                    <div className="px-3 py-2 rounded-lg text-slate-300 text-xs font-medium">
                      Catalog & Variants
                    </div>
                    <div className="px-3 py-2 rounded-lg text-slate-300 text-xs font-medium">
                      Orders ({current.orders})
                    </div>
                    <div className="px-3 py-2 rounded-lg text-slate-300 text-xs font-medium">
                      Promos & Subscribers
                    </div>
                  </div>

                  <div className="pt-5 mt-5 border-t border-white/10">
                    <p className="text-[11px] text-slate-400 mb-1">Gross Volume</p>
                    <p className="text-lg font-semibold text-white font-mono-tabular">
                      {current.revenue}
                    </p>
                    <p className="text-[11px] text-emerald-400 mt-1">
                      Published · Live Checkout
                    </p>
                  </div>
                </div>

                {/* Live Interactive Storefront / Checkout Surface */}
                <div className={`sm:col-span-8 p-5 space-y-4 ${theme.pageBg} ${theme.textPrimary}`}>
                  <div className={`pb-2.5 border-b ${theme.border} flex items-center justify-between`}>
                    <span className={`text-sm font-semibold ${theme.headingClass}`}>
                      {current.brand}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setShowcaseSurface((s) => (s === 'storefront' ? 'checkout' : 'storefront'))
                      }
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${theme.radiusButton}`}
                      style={{ backgroundColor: theme.defaultAccent, color: btnText }}
                    >
                      <ShoppingBag className="w-3 h-3" />
                      <span className="font-mono-tabular">Bag ({demoBagCount})</span>
                    </button>
                  </div>

                  {showcaseSurface === 'storefront' ? (
                    <>
                      <div className={`h-36 ${theme.radiusCard} overflow-hidden relative border ${theme.border}`}>
                        <img
                          src={theme.defaultHeroImage}
                          alt={current.brand}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                        <div className="absolute bottom-3 left-3.5 right-3.5 text-white">
                          <p className={`text-base font-semibold leading-tight ${theme.headingClass}`}>
                            {current.brand}
                          </p>
                          <p className="text-[11px] text-white/85 line-clamp-1 mt-0.5">
                            {current.tagline}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        {current.items.map((item) => {
                          const added = justAddedDemo === item.name;
                          return (
                            <div
                              key={item.name}
                              className={`${theme.cardBg} border ${theme.border} ${theme.radiusCard} overflow-hidden`}
                            >
                              <div className="aspect-[4/3] bg-stone-200 overflow-hidden">
                                <img
                                  src={item.img}
                                  alt={item.name}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="p-2.5 flex items-center justify-between gap-2 text-xs">
                                <div className="min-w-0">
                                  <span className="font-semibold truncate block">{item.name}</span>
                                  <div className="flex items-center gap-1.5 font-mono-tabular text-[11px]">
                                    <span>{item.price}</span>
                                    {item.compare && (
                                      <span className={`line-through ${theme.textMuted}`}>
                                        {item.compare}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleDemoAdd(item.name)}
                                  aria-label={`Add ${item.name} to demo bag`}
                                  className={`w-7 h-7 shrink-0 flex items-center justify-center ${theme.radiusButton} cursor-pointer`}
                                  style={{ backgroundColor: theme.defaultAccent, color: btnText }}
                                >
                                  {added ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    <div className="space-y-3">
                      <div className={`${theme.cardBg} border ${theme.border} ${theme.radiusCard} p-3.5 space-y-2.5 text-xs`}>
                        <div className="flex items-center justify-between">
                          <span className="font-semibold">Express Checkout · Order Review</span>
                          <span className={`font-mono-tabular ${theme.textMuted}`}>Code: WELCOME10</span>
                        </div>
                        <div className={`pt-2 border-t ${theme.border} space-y-1.5`}>
                          <div className="flex justify-between">
                            <span className={theme.textMuted}>Items ({demoBagCount})</span>
                            <span className="font-mono-tabular">{current.items[0].price}</span>
                          </div>
                          <div className="flex justify-between text-emerald-600">
                            <span>Promo (WELCOME10)</span>
                            <span className="font-mono-tabular">-10%</span>
                          </div>
                          <div className="flex justify-between font-semibold">
                            <span>Shipping</span>
                            <span>Complimentary</span>
                          </div>
                        </div>
                      </div>

                      <div className={`${theme.surfaceBg} border ${theme.border} ${theme.radiusCard} p-3.5 text-xs space-y-2`}>
                        <div className="flex items-center justify-between">
                          <span className="font-semibold">Live Order Tracking · ORD-4821</span>
                          <span className="font-medium text-emerald-600">Shipped</span>
                        </div>
                        <div className="grid grid-cols-4 gap-1.5 pt-1">
                          {['Pending', 'Processing', 'Shipped', 'Delivered'].map((stage, sIdx) => (
                            <div key={stage} className="space-y-1">
                              <div
                                className="h-1.5 rounded-full"
                                style={{
                                  backgroundColor:
                                    sIdx <= 2 ? theme.defaultAccent : 'rgba(120,120,120,0.2)',
                                }}
                              />
                              <span className={`text-[10px] block truncate ${theme.textMuted}`}>
                                {stage}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
