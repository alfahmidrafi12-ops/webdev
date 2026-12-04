import {
  ChevronDown,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Plus,
  Settings,
  Sparkles,
  Store,
  UserCircle2,
} from 'lucide-react';
import { useState } from 'react';
import { MerchantProfile, StoreData } from '../types/commerce';
import { BrandMark } from './BrandMark';

export type WorkspaceMode = 'studio' | 'stores' | 'admin';

interface AppShellProps {
  merchant: MerchantProfile;
  stores: StoreData[];
  activeMode: WorkspaceMode;
  activeStoreId: string | null;
  pageTitle: string;
  headerAction?: React.ReactNode;
  onSelectMode: (mode: WorkspaceMode) => void;
  onSelectStoreAdmin: (storeId: string) => void;
  onOpenLiveStore: (slug: string) => void;
  onEditProfile: () => void;
  onSignOut: () => void;
  children: React.ReactNode;
}

export function AppShell({
  merchant,
  stores,
  activeMode,
  activeStoreId,
  pageTitle,
  headerAction,
  onSelectMode,
  onSelectStoreAdmin,
  onOpenLiveStore,
  onEditProfile,
  onSignOut,
  children,
}: AppShellProps) {
  const [switcherOpen, setSwitcherOpen] = useState(false);

  const selectedStore =
    stores.find((s) => s.id === activeStoreId) || stores[0] || null;

  return (
    <div className="h-screen overflow-hidden bg-[#F6F5F1] text-[#121417] flex flex-col lg:flex-row">
      {/* Desktop Deep Obsidian Studio Rail */}
      <aside className="hidden lg:flex w-[264px] bg-[#0D1016] text-slate-100 border-r border-white/10 flex-col shrink-0">
        {/* Brand Row */}
        <div className="h-14 px-4 border-b border-white/10 flex items-center justify-between">
          <button
            type="button"
            onClick={() => onSelectMode('studio')}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <img
              src="/assets/aistudio/Metallic_C_and_S_Emblem_88927f2e.png"
              alt="Crecker Studio logo"
              className="w-7 h-7 rounded-lg object-cover bg-black shrink-0 border border-white/15"
            />
            <span className="text-sm font-bold tracking-tight text-white">
              Crecker Studio
            </span>
          </button>
        </div>

        {/* Store Switcher */}
        <div className="p-3 border-b border-white/[0.08] relative">
          <button
            type="button"
            onClick={() => setSwitcherOpen((o) => !o)}
            className="w-full p-2.5 rounded-xl border border-white/10 bg-[#151A24] hover:bg-[#1B2230] flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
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
                  <p className="text-[11px] text-slate-400 truncate">
                    <span className={selectedStore.published ? 'text-emerald-400' : 'text-amber-400'}>
                      {selectedStore.published ? 'Live' : 'Paused'}
                    </span>{' '}
                    · {selectedStore.currency}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-slate-300">
                <Store className="w-4 h-4" />
                <span>No stores yet</span>
              </div>
            )}
            <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          {switcherOpen && (
            <div className="absolute left-3 right-3 top-[66px] z-40 bg-[#171D28] border border-white/15 rounded-xl shadow-2xl p-1.5 space-y-1 max-h-64 overflow-y-auto">
              {stores.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setSwitcherOpen(false);
                    onSelectStoreAdmin(s.id);
                  }}
                  className={`w-full px-2.5 py-2 rounded-lg flex items-center gap-2.5 text-left text-xs transition-colors cursor-pointer ${
                    selectedStore?.id === s.id
                      ? 'bg-white text-[#0D1016] font-semibold'
                      : 'hover:bg-white/10 text-slate-200'
                  }`}
                >
                  <BrandMark
                    logoType={s.logoType}
                    logoIcon={s.logoIcon}
                    logoUrl={s.logoUrl}
                    accentColor={s.accentColor}
                    brandName={s.brandName}
                    size="sm"
                  />
                  <span className="truncate font-medium">{s.brandName}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setSwitcherOpen(false);
                  onSelectMode('studio');
                }}
                className="w-full px-2.5 py-2 rounded-lg flex items-center gap-2 text-xs font-medium text-slate-200 hover:bg-white/10 border-t border-white/10 mt-1 pt-2 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Storefront</span>
              </button>
            </div>
          )}
        </div>

        {/* Workspace Navigation */}
        <nav className="p-3 space-y-1 flex-1 overflow-y-auto">
          <button
            type="button"
            onClick={() => onSelectMode('studio')}
            className={`w-full min-h-[42px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-sm font-medium transition-colors cursor-pointer ${
              activeMode === 'studio'
                ? 'bg-white text-[#0D1016] font-semibold shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-white/[0.07]'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Builder Studio</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectMode('stores')}
            className={`w-full min-h-[42px] px-3 py-2 rounded-xl flex items-center justify-between text-sm font-medium transition-colors cursor-pointer ${
              activeMode === 'stores'
                ? 'bg-white text-[#0D1016] font-semibold shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-white/[0.07]'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Store className="w-4 h-4" />
              <span>Storefronts</span>
            </span>
            <span className="text-xs font-mono-tabular opacity-75">{stores.length}</span>
          </button>

          {selectedStore && (
            <button
              type="button"
              onClick={() => onSelectStoreAdmin(selectedStore.id)}
              className={`w-full min-h-[42px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-sm font-medium transition-colors cursor-pointer ${
                activeMode === 'admin'
                  ? 'bg-white text-[#0D1016] font-semibold shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-white/[0.07]'
              }`}
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>Store Admin</span>
            </button>
          )}

          {selectedStore && (
            <button
              type="button"
              onClick={() => onOpenLiveStore(selectedStore.slug)}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl flex items-center justify-between text-sm font-medium text-slate-300 hover:text-white hover:bg-white/[0.07] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <ExternalLink className="w-4 h-4" />
                <span>Open Live Store</span>
              </span>
            </button>
          )}
        </nav>

        {/* Bottom Merchant Profile Card */}
        <div className="p-3 border-t border-white/10 space-y-1">
          <button
            type="button"
            onClick={onEditProfile}
            className="w-full p-2.5 rounded-xl hover:bg-white/[0.07] flex items-center gap-2.5 text-left transition-colors cursor-pointer"
          >
            <UserCircle2 className="w-8 h-8 text-slate-400 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white truncate">
                {merchant.ownerName}
              </p>
              <p className="text-[11px] text-slate-400 truncate">
                {merchant.businessEmail}
              </p>
            </div>
            <Settings className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </button>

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
        {/* Compact App Top Bar */}
        <header className="h-[52px] lg:h-14 bg-[#F6F5F1]/90 backdrop-blur-md border-b border-[#E4E2DC] px-4 lg:px-6 flex items-center justify-between gap-4 shrink-0 z-20">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/assets/aistudio/Metallic_C_and_S_Emblem_88927f2e.png"
              alt="Crecker Studio logo"
              className="lg:hidden w-7 h-7 rounded-lg object-cover bg-black shrink-0 border border-black/10"
            />
            <h1 className="text-sm sm:text-base font-semibold text-[#121417] truncate">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {headerAction}
            <button
              type="button"
              onClick={onSignOut}
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-600 hover:bg-black/5 cursor-pointer"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <div className="flex-1 overflow-y-auto pb-20 lg:pb-8">
          {children}
        </div>
      </div>

      {/* Mobile Fixed Bottom Tab Bar (60px height, <= 15% aggregate sticky cap) */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[60px] bg-[#0D1016]/95 text-white backdrop-blur-md border-t border-white/10 grid grid-cols-4 items-center px-1"
      >
        <button
          type="button"
          onClick={() => onSelectMode('studio')}
          className={`min-h-[44px] flex flex-col items-center justify-center cursor-pointer transition-colors ${
            activeMode === 'studio' ? 'text-white' : 'text-slate-400'
          }`}
        >
          <Sparkles className="w-5 h-5" />
          <span className="text-[10px] font-medium tracking-tight mt-0.5">Studio</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectMode('stores')}
          className={`min-h-[44px] flex flex-col items-center justify-center cursor-pointer transition-colors ${
            activeMode === 'stores' ? 'text-white' : 'text-slate-400'
          }`}
        >
          <Store className="w-5 h-5" />
          <span className="text-[10px] font-medium tracking-tight mt-0.5">Stores</span>
        </button>

        <button
          type="button"
          disabled={!selectedStore}
          onClick={() => selectedStore && onSelectStoreAdmin(selectedStore.id)}
          className={`min-h-[44px] flex flex-col items-center justify-center disabled:opacity-35 cursor-pointer transition-colors ${
            activeMode === 'admin' ? 'text-white' : 'text-slate-400'
          }`}
        >
          <LayoutDashboard className="w-5 h-5" />
          <span className="text-[10px] font-medium tracking-tight mt-0.5">Admin</span>
        </button>

        <button
          type="button"
          onClick={onEditProfile}
          className="min-h-[44px] flex flex-col items-center justify-center text-slate-400 hover:text-white cursor-pointer transition-colors"
        >
          <UserCircle2 className="w-5 h-5" />
          <span className="text-[10px] font-medium tracking-tight mt-0.5">Account</span>
        </button>
      </nav>
    </div>
  );
}
