import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { Plus } from 'lucide-react';
import { auth, googleProvider } from './lib/firebase';
import { getMerchantProfile, subscribeToOwnerStores } from './lib/firestoreService';
import { MerchantProfile, StoreData } from './types/commerce';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingAuthView } from './components/LandingAuthView';
import { OnboardingView } from './components/OnboardingView';
import { AppShell, WorkspaceMode } from './components/AppShell';
import { BuilderStudio } from './components/BuilderStudio';
import { LiveStorefront } from './components/LiveStorefront';
import { AdminDashboard } from './components/AdminDashboard';

type AppRoute =
  | { type: 'studio' }
  | { type: 'store'; slug: string }
  | { type: 'admin'; storeId: string };

function parseLocationRoute(): AppRoute {
  if (typeof window === 'undefined') return { type: 'studio' };

  const searchParams = new URLSearchParams(window.location.search);
  const queryStore = searchParams.get('store')?.trim();
  if (queryStore && /^[a-zA-Z0-9_-]+$/.test(queryStore)) {
    return { type: 'store', slug: queryStore.toLowerCase() };
  }
  const queryAdmin = searchParams.get('admin')?.trim();
  if (queryAdmin && /^[a-zA-Z0-9_-]+$/.test(queryAdmin)) {
    return { type: 'admin', storeId: queryAdmin };
  }

  const hashPath = window.location.hash.replace(/^#/, '').replace(/\/+$/, '');
  if (hashPath) {
    const hashStore = hashPath.match(/^\/?(?:store|s)\/([a-zA-Z0-9_-]+)$/);
    if (hashStore) {
      return { type: 'store', slug: hashStore[1].toLowerCase() };
    }
    const hashAdmin = hashPath.match(/^\/?admin\/([a-zA-Z0-9_-]+)$/);
    if (hashAdmin) {
      return { type: 'admin', storeId: hashAdmin[1] };
    }
  }

  const path = window.location.pathname.replace(/\/+$/, '') || '/';

  const storeMatch = path.match(/^\/(?:store|s)\/([a-zA-Z0-9_-]+)$/);
  if (storeMatch) {
    return { type: 'store', slug: storeMatch[1].toLowerCase() };
  }

  const adminMatch = path.match(/^\/admin\/([a-zA-Z0-9_-]+)$/);
  if (adminMatch) {
    return { type: 'admin', storeId: adminMatch[1] };
  }

  return { type: 'studio' };
}

function AppContent() {
  const [route, setRoute] = useState<AppRoute>(() => parseLocationRoute());
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('studio');
  const [activeStoreId, setActiveStoreId] = useState<string | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  const [merchant, setMerchant] = useState<MerchantProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [stores, setStores] = useState<StoreData[]>([]);

  const navigate = (path: string) => {
    window.history.pushState({}, '', path);
    const parsed = parseLocationRoute();
    setRoute(parsed);
    if (parsed.type === 'admin') {
      setActiveStoreId(parsed.storeId);
      setWorkspaceMode('admin');
    } else if (parsed.type === 'studio') {
      setWorkspaceMode('studio');
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  useEffect(() => {
    const onPopState = () => {
      const parsed = parseLocationRoute();
      setRoute(parsed);
      if (parsed.type === 'admin') {
        setActiveStoreId(parsed.storeId);
        setWorkspaceMode('admin');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (!firebaseUser) {
        setMerchant(null);
        setStores([]);
        setLoadingProfile(false);
        return;
      }

      setLoadingProfile(true);
      try {
        const profile = await getMerchantProfile(firebaseUser.uid);
        setMerchant(profile);
      } catch (err) {
        console.error('Error loading merchant profile:', err);
      } finally {
        setLoadingProfile(false);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    const unsub = subscribeToOwnerStores(user.uid, (ownerStores) => {
      setStores(ownerStores);
      setActiveStoreId((prev) => prev || ownerStores[0]?.id || null);
    });
    return () => unsub();
  }, [authReady, user]);

  const handleSignIn = async () => {
    setAuthError('');
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Sign-in was cancelled or blocked.'
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setEditingProfile(false);
    navigate('/');
  };

  // Public Storefront Route: accessible to anyone without signing in
  if (route.type === 'store') {
    return (
      <LiveStorefront
        slug={route.slug}
        currentUserId={user?.uid}
        onNavigateStudio={() => navigate('/')}
        onNavigateAdmin={(storeId) => navigate(`/admin/${storeId}`)}
      />
    );
  }

  if (!authReady || loadingProfile) {
    return (
      <div className="min-h-screen bg-[#F6F5F1] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#0D1016] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <LandingAuthView
        onSignIn={handleSignIn}
        signingIn={signingIn}
        authError={authError}
      />
    );
  }

  if (!merchant || !merchant.onboardingCompleted || editingProfile) {
    return (
      <OnboardingView
        uid={user.uid}
        initialEmail={user.email || ''}
        initialName={user.displayName || ''}
        existingProfile={merchant}
        onComplete={(saved) => {
          setMerchant(saved);
          setEditingProfile(false);
        }}
        onCancel={editingProfile ? () => setEditingProfile(false) : undefined}
      />
    );
  }

  const effectiveMode: WorkspaceMode =
    route.type === 'admin' ? 'admin' : workspaceMode;

  const effectiveStoreId =
    route.type === 'admin' ? route.storeId : activeStoreId || stores[0]?.id || null;

  const currentStore = stores.find((s) => s.id === effectiveStoreId) || null;

  const pageTitle =
    effectiveMode === 'admin'
      ? `${currentStore?.brandName || 'Store'} · Admin`
      : effectiveMode === 'stores'
        ? 'Storefronts'
        : 'Builder Studio';

  const headerAction =
    effectiveMode !== 'studio' ? (
      <button
        type="button"
        onClick={() => {
          setWorkspaceMode('studio');
          if (route.type === 'admin') {
            window.history.pushState({}, '', '/');
            setRoute({ type: 'studio' });
          }
        }}
        className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0D1016] rounded-xl hover:bg-[#1C222E] whitespace-nowrap cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5" />
        <span>New Store</span>
      </button>
    ) : null;

  return (
    <AppShell
      merchant={merchant}
      stores={stores}
      activeMode={effectiveMode}
      activeStoreId={effectiveStoreId}
      pageTitle={pageTitle}
      headerAction={headerAction}
      onSelectMode={(mode) => {
        setWorkspaceMode(mode);
        if (route.type === 'admin') {
          window.history.pushState({}, '', '/');
          setRoute({ type: 'studio' });
        }
      }}
      onSelectStoreAdmin={(storeId) => {
        setActiveStoreId(storeId);
        navigate(`/admin/${storeId}`);
      }}
      onOpenLiveStore={(slug) => navigate(`/store/${slug}`)}
      onEditProfile={() => setEditingProfile(true)}
      onSignOut={handleSignOut}
    >
      {effectiveMode === 'admin' && effectiveStoreId ? (
        <AdminDashboard
          storeId={effectiveStoreId}
          ownerId={user.uid}
          onBackToStudio={() => {
            setWorkspaceMode('studio');
            navigate('/');
          }}
          onOpenStorefront={(slug) => navigate(`/store/${slug}`)}
        />
      ) : (
        <BuilderStudio
          mode={effectiveMode === 'stores' ? 'stores' : 'studio'}
          merchant={merchant}
          stores={stores}
          onSwitchToStudio={() => setWorkspaceMode('studio')}
          onOpenStorefront={(slug) => navigate(`/store/${slug}`)}
          onOpenAdmin={(storeId) => navigate(`/admin/${storeId}`)}
        />
      )}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
