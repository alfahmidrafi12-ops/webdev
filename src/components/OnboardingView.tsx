import { useState } from 'react';
import { ArrowLeft, ArrowRight, Building2, Globe, MessageCircle, Receipt } from 'lucide-react';
import { CurrencyCode, MerchantProfile } from '../types/commerce';
import { CURRENCY_OPTIONS, formatMoney } from '../lib/storePresets';
import { saveMerchantProfile } from '../lib/firestoreService';
import { formatAppError } from '../lib/firebase';

interface OnboardingViewProps {
  uid: string;
  initialEmail: string;
  initialName: string;
  existingProfile?: MerchantProfile | null;
  onComplete: (profile: MerchantProfile) => void;
  onCancel?: () => void;
}

const NICHE_SUGGESTIONS = [
  'Minimalist Skincare & Beauty',
  'Consumer Tech & Audio',
  'Home Goods & Ceramics',
  'Streetwear & Apparel',
  'Artisanal Coffee & Pantry',
  'Watches & Everyday Carry',
];

export function OnboardingView({
  uid,
  initialEmail,
  initialName,
  existingProfile,
  onComplete,
  onCancel,
}: OnboardingViewProps) {
  const [ownerName, setOwnerName] = useState(existingProfile?.ownerName || initialName || '');
  const [businessEmail, setBusinessEmail] = useState(
    existingProfile?.businessEmail || initialEmail || ''
  );
  const [whatsappPhone, setWhatsappPhone] = useState(existingProfile?.whatsappPhone || '');
  const [country, setCountry] = useState(existingProfile?.country || 'United States');
  const [defaultCurrency, setDefaultCurrency] = useState<CurrencyCode>(
    existingProfile?.defaultCurrency || 'USD'
  );
  const [primaryNiche, setPrimaryNiche] = useState(
    existingProfile?.primaryNiche || 'Home Goods & Ceramics'
  );
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (
      !ownerName.trim() ||
      businessEmail.trim().length < 3 ||
      whatsappPhone.trim().length < 3 ||
      country.trim().length < 2 ||
      primaryNiche.trim().length < 2
    ) {
      setErrorMsg('Please fill out all business onboarding fields with valid values.');
      return;
    }

    setSaving(true);
    try {
      const googleEmailClean = initialEmail.trim().toLowerCase();
      const payload = {
        ownerName: ownerName.trim(),
        businessEmail: businessEmail.trim(),
        ...(googleEmailClean.length >= 3 ? { googleEmail: googleEmailClean } : {}),
        whatsappPhone: whatsappPhone.trim(),
        country: country.trim(),
        defaultCurrency,
        primaryNiche: primaryNiche.trim(),
        onboardingCompleted: true,
      };
      await saveMerchantProfile(uid, payload);
      onComplete({
        uid,
        ...payload,
        createdAt: existingProfile?.createdAt,
      });
    } catch (err) {
      setErrorMsg(formatAppError(err, 'Unable to save business profile.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F5F1] text-[#121417] flex flex-col">
      {/* Compact App Top Bar */}
      <header className="h-14 bg-white/90 backdrop-blur-md border-b border-[#E4E2DC] px-4 sm:px-6 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-3">
          {onCancel ? (
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Back to workspace"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          ) : (
            <img
              src="/assets/aistudio/Metallic_C_and_S_Emblem_88927f2e.png"
              alt="Crecker Studio logo"
              className="w-8 h-8 rounded-xl object-cover bg-black shrink-0 shadow-sm border border-black/10"
            />
          )}
          <span className="text-sm font-semibold text-[#121417]">
            {existingProfile ? 'Business Profile' : 'Merchant Onboarding'}
          </span>
        </div>
        <span className="text-xs font-medium text-[#64686E]">Crecker Studio</span>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
          {/* Left on desktop / Second on mobile: Live Merchant Identity Card */}
          <div className="order-2 lg:order-1 lg:col-span-5 bg-[#0D1016] text-white rounded-2xl p-5 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-400 mb-3">
                <Building2 className="w-4 h-4 text-slate-300" />
                <span>Merchant Identity Preview</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-semibold tracking-tight leading-snug mb-1.5 sm:mb-2">
                {ownerName.trim() || 'Your Name'}
              </h2>
              <p className="text-xs text-slate-400">
                {businessEmail.trim() || 'hello@yourbrand.com'} · {country.trim() || 'Country'}
              </p>

              <div className="mt-6 sm:mt-8 pt-5 sm:pt-6 border-t border-white/10 space-y-3.5 sm:space-y-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400 inline-flex items-center gap-2">
                    <Receipt className="w-3.5 h-3.5" />
                    <span>Default Pricing Format</span>
                  </span>
                  <span className="font-mono-tabular font-semibold text-white">
                    {formatMoney(148, defaultCurrency)} ({defaultCurrency})
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400 inline-flex items-center gap-2">
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp Order Care</span>
                  </span>
                  <span className="font-mono-tabular text-slate-200 truncate max-w-[170px]">
                    {whatsappPhone.trim() || 'Not set yet'}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400 inline-flex items-center gap-2">
                    <Globe className="w-3.5 h-3.5" />
                    <span>Primary Category</span>
                  </span>
                  <span className="text-slate-200 truncate max-w-[170px]">
                    {primaryNiche.trim() || 'General Retail'}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 sm:mt-8 pt-4 sm:pt-5 border-t border-white/10 text-xs text-slate-400 leading-relaxed">
              These defaults automatically pre-fill new storefronts you build, including checkout currency formatting and customer support links.
            </div>
          </div>

          {/* Right on desktop / First on mobile: Onboarding Form */}
          <div className="order-1 lg:order-2 lg:col-span-7 bg-white border border-[#E4E2DC] rounded-2xl p-5 sm:p-8 shadow-sm">
            <h1 className="text-xl sm:text-2xl font-semibold text-[#121417] tracking-tight mb-1">
              Configure your business profile
            </h1>
            <p className="text-xs sm:text-sm text-[#64686E] mb-5 sm:mb-6">
              Set your merchant contact details, base currency, and catalog focus.
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Owner Name
                  </label>
                  <input
                    type="text"
                    required
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="Jordan Vance"
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm border border-[#E4E2DC] rounded-xl bg-[#FAF9F6] focus:bg-white transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Business Email
                  </label>
                  <input
                    type="email"
                    required
                    value={businessEmail}
                    onChange={(e) => setBusinessEmail(e.target.value)}
                    placeholder="hello@yourbrand.com"
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm border border-[#E4E2DC] rounded-xl bg-[#FAF9F6] focus:bg-white transition-colors"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Phone / WhatsApp
                  </label>
                  <input
                    type="tel"
                    required
                    value={whatsappPhone}
                    onChange={(e) => setWhatsappPhone(e.target.value)}
                    placeholder="+1 415 555 0198"
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm border border-[#E4E2DC] rounded-xl bg-[#FAF9F6] focus:bg-white transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Country
                  </label>
                  <input
                    type="text"
                    required
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    placeholder="United States"
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm border border-[#E4E2DC] rounded-xl bg-[#FAF9F6] focus:bg-white transition-colors"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Default Currency
                  </label>
                  <select
                    value={defaultCurrency}
                    onChange={(e) => setDefaultCurrency(e.target.value as CurrencyCode)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm border border-[#E4E2DC] rounded-xl bg-[#FAF9F6] focus:bg-white transition-colors"
                  >
                    {CURRENCY_OPTIONS.map((curr) => (
                      <option key={curr.code} value={curr.code}>
                        {curr.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Primary Niche
                  </label>
                  <input
                    type="text"
                    required
                    value={primaryNiche}
                    onChange={(e) => setPrimaryNiche(e.target.value)}
                    placeholder="e.g., Minimalist Skincare"
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm border border-[#E4E2DC] rounded-xl bg-[#FAF9F6] focus:bg-white transition-colors"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs text-slate-500 mb-2">Quick-fill niches</span>
                <div className="flex overflow-x-auto scrollbar-none sm:flex-wrap gap-2 pb-1">
                  {NICHE_SUGGESTIONS.map((niche) => (
                    <button
                      key={niche}
                      type="button"
                      onClick={() => setPrimaryNiche(niche)}
                      className={`min-h-[38px] px-3 py-1.5 text-xs rounded-xl border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        primaryNiche === niche
                          ? 'bg-[#0D1016] text-white border-[#0D1016]'
                          : 'bg-[#FAF9F6] text-slate-700 border-[#E4E2DC] hover:bg-slate-100'
                      }`}
                    >
                      {niche}
                    </button>
                  ))}
                </div>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  {errorMsg}
                </div>
              )}

              <div className="pt-3 flex items-center justify-end gap-3">
                {onCancel && (
                  <button
                    type="button"
                    onClick={onCancel}
                    className="min-h-[44px] px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-[#E4E2DC] rounded-xl hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 sm:flex-none min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-[#0D1016] rounded-xl hover:bg-[#1C222E] active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer"
                >
                  <span>{saving ? 'Saving...' : existingProfile ? 'Save Profile' : 'Enter App Workspace'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
