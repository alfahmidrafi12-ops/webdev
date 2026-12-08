import {
  Bot,
  Check,
  ChevronDown,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Plus,
  Settings,
  ShieldCheck,
  Sparkles,
  Store,
  UserCircle2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { MerchantProfile, StoreData } from '../types/commerce';
import { BrandMark } from './BrandMark';

export type WorkspaceMode = 'studio' | 'stores' | 'admin' | 'account' | 'platform';

interface AppShellProps {
  merchant: MerchantProfile;
  stores: StoreData[];
  activeMode: WorkspaceMode;
  activeStoreId: string | null;
  pageTitle: string;
  isPlatformAdmin?: boolean;
  headerAction?: React.ReactNode;
  onSelectMode: (mode: WorkspaceMode) => void;
  onSelectStoreAdmin: (storeId: string) => void;
  onOpenLiveStore: (slug: string) => void;
  onEditProfile: () => void;
  onSignOut: () => void;
  onStartGuide?: () => void;
  children: React.ReactNode;
}

export function AppShell({
  merchant,
  stores,
  activeMode,
  activeStoreId,
  pageTitle,
  isPlatformAdmin = false,
  headerAction,
  onSelectMode,
  onSelectStoreAdmin,
  onOpenLiveStore,
  onEditProfile,
  onSignOut,
  onStartGuide,
  children,
}: AppShellProps) {
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [mobileSwitcherOpen, setMobileSwitcherOpen] = useState(false);

  const selectedStore =
    stores.find((s) => s.id === activeStoreId) || stores[0] || null;

  const ownerInitials = (merchant.ownerName || 'CR')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="h-screen overflow-hidden bg-[#F4F3EF] text-[#121417] flex flex-col lg:flex-row">
      {/* Desktop Obsidian Studio Rail */}
      <aside className="hidden lg:flex w-[260px] bg-[#0A0D12] text-slate-100 border-r border-white/[0.08] flex-col shrink-0">
        {/* Brand Row */}
        <div className="h-14 px-4 border-b border-white/[0.07] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onSelectMode('studio')}
            className="flex items-center gap-2.5 cursor-pointer min-w-0 group"
          >
            <img
              src="/assets/aistudio/Metallic_C_and_S_Emblem_88927f2e.png"
              alt="Crecker Studio logo"
              className="w-7 h-7 rounded-lg object-cover bg-black shrink-0 border border-white/15 group-hover:border-amber-300/60 transition-colors"
            />
            <div className="min-w-0 text-left">
              <span className="block text-sm font-bold tracking-tight text-white whitespace-nowrap truncate leading-none">
                Crecker Studio
              </span>
              <span className="block text-[10px] font-mono-tabular text-slate-400 tracking-[0.16em] uppercase mt-1 leading-none">
                Commerce OS
              </span>
            </div>
          </button>
          <button
            type="button"
            onClick={() => onSelectMode('studio')}
            title="New Storefront"
            aria-label="Create new storefront"
            className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-amber-400 hover:text-[#0A0D12] border border-white/10 flex items-center justify-center text-slate-200 transition-all cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Store Switcher */}
        <div className="p-3 border-b border-white/[0.07] relative">
          <div className="rounded-xl border border-white/10 bg-[#121721] p-1.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSwitcherOpen((o) => !o)}
              className="flex-1 min-w-0 p-1.5 rounded-lg hover:bg-white/[0.06] flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
            >
              {selectedStore ? (
                <div className="flex items-center gap-2.5 min-w-0">
                  <BrandMark
                    logoType={selectedStore.logoType}
                    logoIcon={selectedStore.logoIcon}
                    logoUrl={selectedStore.logoUrl}
                    accentColor={selectedStore.accentColor}
                    brandName={selectedStore.brandName}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">
                      {selectedStore.brandName}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate flex items-center gap-1.5">
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          selectedStore.published ? 'bg-emerald-400' : 'bg-amber-400'
                        }`}
                      />
                      <span>
                        {selectedStore.published ? 'Live' : 'Paused'} · {selectedStore.currency}
                      </span>
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs text-slate-300 px-1">
                  <Store className="w-4 h-4 text-slate-400" />
                  <span>No stores yet</span>
                </div>
              )}
              <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            {selectedStore && (
              <button
                type="button"
                onClick={() => onOpenLiveStore(selectedStore.slug)}
                title="Open live storefront"
                aria-label="Open live storefront"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {switcherOpen && (
            <div className="absolute left-3 right-3 top-[74px] z-40 bg-[#151B26] border border-white/15 rounded-xl shadow-2xl p-1.5 space-y-1 max-h-64 overflow-y-auto">
              {stores.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setSwitcherOpen(false);
                    onSelectStoreAdmin(s.id);
                  }}
                  className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 text-left text-xs transition-colors cursor-pointer ${
                    selectedStore?.id === s.id
                      ? 'bg-white text-[#0A0D12] font-semibold'
                      : 'hover:bg-white/10 text-slate-200'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <BrandMark
                      logoType={s.logoType}
                      logoIcon={s.logoIcon}
                      logoUrl={s.logoUrl}
                      accentColor={s.accentColor}
                      brandName={s.brandName}
                      size="sm"
                    />
                    <span className="truncate font-medium">{s.brandName}</span>
                  </span>
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      s.published ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                  />
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setSwitcherOpen(false);
                  onSelectMode('studio');
                }}
                className="w-full px-2.5 py-2 rounded-lg flex items-center gap-2 text-xs font-medium text-amber-300 hover:bg-white/10 border-t border-white/10 mt-1 pt-2 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Storefront</span>
              </button>
            </div>
          )}
        </div>

        {/* Workspace Navigation */}
        <nav className="p-3 space-y-1 flex-1 overflow-y-auto">
          <p className="px-3 pt-1 pb-1.5 text-[10px] font-mono-tabular font-semibold uppercase tracking-[0.2em] text-slate-500">
            Workspace
          </p>

          <button
            type="button"
            onClick={() => onSelectMode('studio')}
            className={`relative w-full min-h-[42px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-sm font-medium transition-all cursor-pointer ${
              activeMode === 'studio'
                ? 'bg-white text-[#0A0D12] font-semibold shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            {activeMode === 'studio' && (
              <span className="w-1 h-4 rounded-full bg-amber-400 shrink-0" />
            )}
            <Sparkles className={`w-4 h-4 ${activeMode === 'studio' ? 'text-[#0A0D12]' : 'text-amber-300'}`} />
            <span>Builder Studio</span>
          </button>

          <button
            type="button"
            data-tour="nav-stores"
            onClick={() => onSelectMode('stores')}
            className={`relative w-full min-h-[42px] px-3 py-2 rounded-xl flex items-center justify-between text-sm font-medium transition-all cursor-pointer ${
              activeMode === 'stores'
                ? 'bg-white text-[#0A0D12] font-semibold shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <span className="flex items-center gap-2.5">
              {activeMode === 'stores' && (
                <span className="w-1 h-4 rounded-full bg-amber-400 shrink-0" />
              )}
              <Store className="w-4 h-4" />
              <span>Storefronts</span>
            </span>
            <span
              className={`text-xs font-mono-tabular px-1.5 py-0.5 rounded-md ${
                activeMode === 'stores'
                  ? 'bg-[#0A0D12]/10 text-[#0A0D12]'
                  : 'bg-white/[0.06] text-slate-400'
              }`}
            >
              {stores.length}
            </span>
          </button>

          {selectedStore && (
            <button
              type="button"
              onClick={() => onSelectStoreAdmin(selectedStore.id)}
              className={`relative w-full min-h-[42px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-sm font-medium transition-all cursor-pointer ${
                activeMode === 'admin'
                  ? 'bg-white text-[#0A0D12] font-semibold shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              {activeMode === 'admin' && (
                <span className="w-1 h-4 rounded-full bg-amber-400 shrink-0" />
              )}
              <LayoutDashboard className="w-4 h-4" />
              <span>Store Admin</span>
            </button>
          )}

          {selectedStore && (
            <button
              type="button"
              onClick={() => onOpenLiveStore(selectedStore.slug)}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl flex items-center justify-between text-sm font-medium text-slate-300 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <ExternalLink className="w-4 h-4" />
                <span>Open Live Store</span>
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onSelectMode('account')}
            className={`relative w-full min-h-[42px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-sm font-medium transition-all cursor-pointer ${
              activeMode === 'account'
                ? 'bg-white text-[#0A0D12] font-semibold shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            {activeMode === 'account' && (
              <span className="w-1 h-4 rounded-full bg-amber-400 shrink-0" />
            )}
            <UserCircle2 className="w-4 h-4" />
            <span>Account Profile</span>
          </button>

          {isPlatformAdmin && (
            <div className="pt-2 mt-2 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={() => onSelectMode('platform')}
                className={`w-full min-h-[42px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-sm font-medium transition-all cursor-pointer ${
                  activeMode === 'platform'
                    ? 'bg-amber-400 text-[#0A0D12] font-semibold shadow-sm'
                    : 'text-amber-300 hover:text-amber-200 hover:bg-white/[0.06]'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Platform Admin</span>
              </button>
            </div>
          )}
        </nav>

        {/* Bottom Merchant Profile Card */}
        <div className="p-3 border-t border-white/[0.08] space-y-1.5 bg-[#080B10]">
          <div className="w-full p-2 rounded-xl bg-white/[0.04] border border-white/[0.07] flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSelectMode('account')}
              className="flex items-center gap-2.5 min-w-0 flex-1 text-left rounded-lg p-0.5 hover:bg-white/[0.04] transition-colors cursor-pointer"
              title="View read-only Account Profile"
            >
              <div className="w-8 h-8 rounded-lg bg-amber-400 text-[#0A0D12] text-xs font-bold flex items-center justify-center shrink-0">
                {ownerInitials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-white truncate">
                  {merchant.ownerName}
                </p>
                <p className="text-[11px] text-slate-400 truncate">
                  {merchant.businessEmail}
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={onEditProfile}
              title="Edit business details"
              aria-label="Edit business details"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="w-full px-3 py-2 rounded-xl flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Viewport Column */}
      <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
        {/* Crisp Architectural Top Bar */}
        <header className="h-14 bg-white/90 backdrop-blur-xl border-b border-[#E4E1D9] px-4 lg:px-8 flex items-center justify-between gap-4 shrink-0 z-20">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/assets/aistudio/Metallic_C_and_S_Emblem_88927f2e.png"
              alt="Crecker Studio logo"
              className="lg:hidden w-7 h-7 rounded-lg object-cover bg-black shrink-0 border border-black/10"
            />
            <div className="min-w-0 flex items-center gap-2">
              <span className="hidden lg:inline text-[11px] font-mono-tabular uppercase tracking-wider text-[#7A7E85] whitespace-nowrap">
                Crecker OS
              </span>
              <span className="hidden lg:inline text-xs text-[#CCC8BE]">/</span>
              <h1 className="text-sm sm:text-[15px] font-semibold text-[#121417] truncate tracking-tight">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {stores.length > 0 && (
              <button
                type="button"
                onClick={() => setMobileSwitcherOpen(true)}
                className="lg:hidden min-h-[36px] max-w-[144px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#F4F3EF] border border-[#DFDCD4] text-xs font-semibold text-[#121417] cursor-pointer"
                aria-label="Switch store"
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: selectedStore?.accentColor || '#18181B' }}
                />
                <span className="truncate">{selectedStore?.brandName || 'Stores'}</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#64686E] shrink-0" />
              </button>
            )}
            {onStartGuide && (
              <button
                type="button"
                onClick={onStartGuide}
                className="min-h-[36px] inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white border border-[#DFDCD4] text-xs font-semibold text-[#121417] hover:bg-[#FAF9F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Open Kiko Studio Guide"
              >
                <Bot className="w-3.5 h-3.5 text-amber-600" />
                <span className="hidden sm:inline">Guide</span>
              </button>
            )}
            {headerAction}
            <button
              type="button"
              onClick={onSignOut}
              className="lg:hidden min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-600 hover:bg-black/5 cursor-pointer"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <div className="flex-1 overflow-y-auto pb-24 lg:pb-10">
          {children}
        </div>
      </div>

      {/* Mobile Store Switcher Bottom Sheet */}
      {mobileSwitcherOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-[2px] flex items-end justify-center"
          onClick={() => setMobileSwitcherOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Switch Storefront"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full bg-[#0A0D12] text-white rounded-t-3xl border-t border-white/15 p-4 pb-7 shadow-2xl max-h-[75vh] flex flex-col"
          >
            <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mb-3" />
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div>
                <h2 className="text-sm font-semibold text-white">Your Storefronts</h2>
                <p className="text-[11px] font-mono-tabular text-slate-400">
                  {stores.length} workspaces available
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileSwitcherOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-300 hover:bg-white/10 cursor-pointer"
                aria-label="Close store switcher"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="py-3 space-y-1.5 overflow-y-auto">
              {stores.map((s) => {
                const isActive = selectedStore?.id === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setMobileSwitcherOpen(false);
                      onSelectStoreAdmin(s.id);
                    }}
                    className={`w-full min-h-[52px] px-3 py-2.5 rounded-2xl flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-white text-[#0A0D12]'
                        : 'bg-white/[0.05] text-white hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <BrandMark
                        logoType={s.logoType}
                        logoIcon={s.logoIcon}
                        logoUrl={s.logoUrl}
                        accentColor={s.accentColor}
                        brandName={s.brandName}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{s.brandName}</p>
                        <p className={`text-[11px] truncate ${isActive ? 'text-slate-600' : 'text-slate-400'}`}>
                          {s.published ? 'Live' : 'Paused'} · {s.currency}
                        </p>
                      </div>
                    </div>
                    {isActive && <Check className="w-4 h-4 text-[#0A0D12] shrink-0" />}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setMobileSwitcherOpen(false);
                onSelectMode('studio');
              }}
              className="mt-1 w-full min-h-[46px] rounded-xl bg-amber-400 text-[#0A0D12] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create New Storefront</span>
            </button>
          </div>
        </div>
      )}

      {/* Mobile Fixed Bottom Tab Bar (60px height) */}
      <nav
        aria-label="Mobile Navigation"
        className={`lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[60px] bg-[#0A0D12]/95 text-white backdrop-blur-xl border-t border-white/10 items-center px-1 grid ${
          isPlatformAdmin ? 'grid-cols-5' : 'grid-cols-4'
        }`}
      >
        <button
          type="button"
          onClick={() => onSelectMode('studio')}
          className={`relative min-h-[48px] flex flex-col items-center justify-center cursor-pointer transition-all active:scale-95 ${
            activeMode === 'studio' ? 'text-white' : 'text-slate-400'
          }`}
        >
          {activeMode === 'studio' && (
            <span className="absolute top-0 w-7 h-0.5 rounded-full bg-amber-400" />
          )}
          <Sparkles className={`w-5 h-5 ${activeMode === 'studio' ? 'text-amber-300' : ''}`} />
          <span className="text-[10px] font-medium tracking-tight mt-0.5">Studio</span>
        </button>

        <button
          type="button"
          data-tour="nav-stores"
          onClick={() => onSelectMode('stores')}
          className={`relative min-h-[48px] flex flex-col items-center justify-center cursor-pointer transition-all active:scale-95 ${
            activeMode === 'stores' ? 'text-white' : 'text-slate-400'
          }`}
        >
          {activeMode === 'stores' && (
            <span className="absolute top-0 w-7 h-0.5 rounded-full bg-amber-400" />
          )}
          <Store className="w-5 h-5" />
          <span className="text-[10px] font-medium tracking-tight mt-0.5">Stores</span>
        </button>

        <button
          type="button"
          disabled={!selectedStore}
          onClick={() => selectedStore && onSelectStoreAdmin(selectedStore.id)}
          className={`relative min-h-[48px] flex flex-col items-center justify-center disabled:opacity-35 cursor-pointer transition-all active:scale-95 ${
            activeMode === 'admin' ? 'text-white' : 'text-slate-400'
          }`}
        >
          {activeMode === 'admin' && (
            <span className="absolute top-0 w-7 h-0.5 rounded-full bg-amber-400" />
          )}
          <LayoutDashboard className="w-5 h-5" />
          <span className="text-[10px] font-medium tracking-tight mt-0.5">Admin</span>
        </button>

        {isPlatformAdmin && (
          <button
            type="button"
            onClick={() => onSelectMode('platform')}
            className={`relative min-h-[48px] flex flex-col items-center justify-center cursor-pointer transition-all active:scale-95 ${
              activeMode === 'platform' ? 'text-amber-300' : 'text-slate-400'
            }`}
          >
            {activeMode === 'platform' && (
              <span className="absolute top-0 w-7 h-0.5 rounded-full bg-amber-400" />
            )}
            <ShieldCheck className="w-5 h-5" />
            <span className="text-[10px] font-medium tracking-tight mt-0.5">Platform</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => onSelectMode('account')}
          className={`relative min-h-[48px] flex flex-col items-center justify-center cursor-pointer transition-all active:scale-95 ${
            activeMode === 'account' ? 'text-white' : 'text-slate-400 hover:text-white'
          }`}
        >
          {activeMode === 'account' && (
            <span className="absolute top-0 w-7 h-0.5 rounded-full bg-amber-400" />
          )}
          <UserCircle2 className="w-5 h-5" />
          <span className="text-[10px] font-medium tracking-tight mt-0.5">Account</span>
        </button>
      </nav>
    </div>
  );
}
