import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { Ban, LogOut, Plus } from 'lucide-react';
import { appleProvider, auth, googleProvider } from './lib/firebase';
import {
  checkIsPlatformAdmin,
  getMerchantProfile,
  subscribeToMySuspension,
  subscribeToOwnerStores,
  syncMerchantGoogleEmail,
} from './lib/firestoreService';
import { markEmailOtpVerified } from './lib/emailOtpClient';
import { ActiveSuspension, MerchantProfile, StoreData } from './types/commerce';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingAuthView } from './components/LandingAuthView';
import { OnboardingView } from './components/OnboardingView';
import { AppShell, WorkspaceMode } from './components/AppShell';
import { BuilderStudio } from './components/BuilderStudio';
import { LiveStorefront } from './components/LiveStorefront';
import { AdminDashboard } from './components/AdminDashboard';
import { PlatformAdminView } from './components/PlatformAdminView';
import { OwnerAccessModal } from './components/OwnerAccessModal';
import { AccountProfileView } from './components/AccountProfileView';
import { IntroSplash } from './components/IntroSplash';
import { CuteGuideBot, GUIDE_STORAGE_KEY } from './components/CuteGuideBot';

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

function AppContent({ introDone }: { introDone: boolean }) {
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
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false);
  const [suspension, setSuspension] = useState<ActiveSuspension | null>(null);
  const [ownerModalOpen, setOwnerModalOpen] = useState(false);
  const [ownerSessionToken, setOwnerSessionToken] = useState<string | null>(null);
  const [ownerSessionMode, setOwnerSessionMode] = useState<'env' | 'claimed'>('env');
  const [guideOpen, setGuideOpen] = useState(false);
  const guideCheckedUidRef = useRef<string | null>(null);
  const firstTimeAccountUidRef = useRef<string | null>(null);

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
    const onKeyDown = (e: KeyboardEvent) => {
      const isModifier = e.ctrlKey || e.metaKey;
      const isKeyA = (e.key || '').toLowerCase() === 'a' || e.code === 'KeyA';
      if (isModifier && e.shiftKey && isKeyA) {
        e.preventDefault();
        if (ownerSessionToken && isPlatformAdmin) {
          if (route.type !== 'studio') {
            window.history.pushState({}, '', '/');
            setRoute({ type: 'studio' });
          }
          setWorkspaceMode('platform');
          setOwnerModalOpen(false);
        } else {
          setOwnerModalOpen(true);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [ownerSessionToken, isPlatformAdmin, route.type]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (!firebaseUser) {
        setMerchant(null);
        setStores([]);
        setIsPlatformAdmin(false);
        setSuspension(null);
        setLoadingProfile(false);
        return;
      }

      setLoadingProfile(true);
      try {
        const [profile, adminFlag] = await Promise.all([
          getMerchantProfile(firebaseUser.uid),
          checkIsPlatformAdmin(firebaseUser.uid, firebaseUser.email),
        ]);
        setMerchant(profile);
        setIsPlatformAdmin(adminFlag);
        if (profile && firebaseUser.email && profile.googleEmail !== firebaseUser.email.toLowerCase()) {
          void syncMerchantGoogleEmail(firebaseUser.uid, firebaseUser.email);
        }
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
    const unsubStores = subscribeToOwnerStores(user.uid, (ownerStores) => {
      setStores(ownerStores);
      setActiveStoreId((prev) => prev || ownerStores[0]?.id || null);
    });
    const unsubSuspension = subscribeToMySuspension(user.uid, user.email, (active) => {
      setSuspension(active);
    });
    return () => {
      unsubStores();
      unsubSuspension();
    };
  }, [authReady, user]);

  const guideStorageKey = user ? `${GUIDE_STORAGE_KEY}_${user.uid}` : GUIDE_STORAGE_KEY;

  useEffect(() => {
    if (
      !introDone ||
      route.type !== 'studio' ||
      workspaceMode !== 'studio' ||
      !user ||
      !merchant?.onboardingCompleted ||
      editingProfile
    ) {
      return;
    }
    // Auto-start guide strictly for 1st-time newly created accounts (not returning existing accounts)
    if (firstTimeAccountUidRef.current !== user.uid) {
      return;
    }
    if (guideCheckedUidRef.current === user.uid) {
      return;
    }
    guideCheckedUidRef.current = user.uid;
    firstTimeAccountUidRef.current = null;
    try {
      if (!localStorage.getItem(guideStorageKey)) {
        const timer = window.setTimeout(() => setGuideOpen(true), 450);
        return () => window.clearTimeout(timer);
      }
    } catch {
      setGuideOpen(true);
    }
  }, [
    introDone,
    route.type,
    workspaceMode,
    user,
    merchant?.onboardingCompleted,
    editingProfile,
    guideStorageKey,
  ]);

  const mapFirebaseAuthError = (
    err: unknown,
    providerLabel: 'Google' | 'Apple' | 'Email' = 'Google'
  ): string => {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: string }).code || '')
        : '';
    const msg = err instanceof Error ? err.message : '';

    if (code === 'auth/operation-not-allowed' || msg.includes('operation-not-allowed')) {
      if (providerLabel === 'Apple') {
        return 'Apple Sign-In is not enabled yet in Firebase Console (Authentication → Sign-in method → Apple). Enable it there or continue with Google.';
      }
      return 'Email/Password sign-in is not enabled yet in Firebase Console (Authentication → Sign-in method → Email/Password). Please enable it or use Continue with Google.';
    }
    if (code === 'auth/account-exists-with-different-credential') {
      return 'An account already exists with this email using a different sign-in method. Try signing in with Google or Email instead.';
    }
    if (code === 'auth/email-already-in-use') {
      return 'An account with this email already exists. Switch to Sign In instead.';
    }
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found'
    ) {
      return 'Incorrect email or password. Please check your details and try again.';
    }
    if (code === 'auth/weak-password') {
      return 'Password must be at least 6 characters long.';
    }
    if (code === 'auth/invalid-email') {
      return 'Please enter a valid email address.';
    }
    if (code === 'auth/too-many-requests') {
      return 'Too many attempts. Please wait a moment and try again.';
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return `${providerLabel} sign-in was cancelled. Please try again.`;
    }
    if (code === 'auth/unauthorized-domain') {
      return 'This domain is not yet added under Firebase Authentication → Settings → Authorized domains.';
    }
    return msg || 'Authentication failed. Please try again.';
  };

  const handleSignIn = async () => {
    setAuthError('');
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err, 'Google'));
    } finally {
      setSigningIn(false);
    }
  };

  const handleAppleSignIn = async () => {
    setAuthError('');
    setSigningIn(true);
    try {
      await signInWithPopup(auth, appleProvider);
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err, 'Apple'));
    } finally {
      setSigningIn(false);
    }
  };

  const handleEmailSignIn = async (email: string, password: string) => {
    setAuthError('');
    setSigningIn(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleEmailSignUp = async (fullName: string, email: string, password: string) => {
    setAuthError('');
    setSigningIn(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (fullName.trim()) {
        await updateProfile(cred.user, { displayName: fullName.trim() });
      }
      markEmailOtpVerified(cred.user.uid, email.trim());
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handlePasswordReset = async (email: string): Promise<boolean> => {
    setAuthError('');
    if (!email.trim()) {
      setAuthError('Enter your email address first to reset your password.');
      return false;
    }
    setSigningIn(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      return true;
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
      return false;
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async (stayOnRoute = false) => {
    await signOut(auth);
    setOwnerSessionToken(null);
    setOwnerModalOpen(false);
    setEditingProfile(false);
    if (stayOnRoute !== true) {
      navigate('/');
    }
  };

  const handleOwnerUnlocked = useCallback(
    (token: string, mode: 'env' | 'claimed') => {
      setOwnerSessionToken(token);
      setOwnerSessionMode(mode);
      setOwnerModalOpen(false);
      if (route.type !== 'studio') {
        window.history.pushState({}, '', '/');
        setRoute({ type: 'studio' });
      }
      setWorkspaceMode('platform');
    },
    [route.type]
  );

  const renderMainView = () => {
    // Public Storefront Route: browsing is open to all; checkout prompts Crecker Studio sign-in automatically
    if (route.type === 'store') {
      return (
        <LiveStorefront
          slug={route.slug}
          currentUserId={user?.uid}
          currentUser={user}
          authReady={authReady}
          signingIn={signingIn}
          authError={authError}
          isAccountSuspended={Boolean(suspension && !isPlatformAdmin)}
          suspensionNotice={suspension}
          onGoogleSignIn={handleSignIn}
          onAppleSignIn={handleAppleSignIn}
          onEmailSignIn={handleEmailSignIn}
          onEmailSignUp={handleEmailSignUp}
          onPasswordReset={handlePasswordReset}
          onSignOut={() => handleSignOut(true)}
          onClearAuthError={() => setAuthError('')}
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
          onAppleSignIn={handleAppleSignIn}
          onEmailSignIn={handleEmailSignIn}
          onEmailSignUp={handleEmailSignUp}
          onPasswordReset={handlePasswordReset}
          signingIn={signingIn}
          authError={authError}
          onClearError={() => setAuthError('')}
        />
      );
    }

    if (suspension && !isPlatformAdmin) {
      return (
        <div className="min-h-screen bg-[#F6F5F1] text-[#121417] flex items-center justify-center p-4">
          <div className="bg-white border border-[#E4E2DC] rounded-2xl max-w-md w-full p-8 shadow-sm text-center space-y-5">
            <div className="flex items-center justify-center gap-2.5">
              <img
                src="/assets/aistudio/Metallic_C_and_S_Emblem_88927f2e.png"
                alt="Crecker Studio logo"
                className="w-9 h-9 rounded-xl object-cover bg-black border border-black/10"
              />
              <span className="text-base font-bold tracking-tight">Crecker Studio</span>
            </div>

            <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
              <Ban className="w-6 h-6" />
            </div>

            <div className="space-y-2">
              <h1 className="text-xl font-semibold text-[#121417]">Account Suspended</h1>
              <p className="text-sm text-[#52565C] leading-relaxed">
                Your {suspension.source === 'google' ? 'Google account' : 'Crecker Studio account'}{' '}
                (<span className="font-medium text-[#121417]">{suspension.email || user.email}</span>) has been suspended by the platform administrator.
              </p>
            </div>

            <div className="bg-rose-50/70 border border-rose-200 rounded-xl p-3.5 text-left">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-rose-800">
                Reason
              </p>
              <p className="text-xs text-rose-950 mt-1 leading-relaxed">
                {suspension.reason}
              </p>
            </div>

            <p className="text-xs text-[#64686E]">
              Contact <span className="font-medium text-[#121417]">{suspension.suspendedByEmail}</span> to request reactivation.
            </p>

            <button
              type="button"
              onClick={() => void handleSignOut(false)}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0D1016] rounded-xl hover:bg-[#1C222E] transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      );
    }

    const ownerBypassOnboarding =
      workspaceMode === 'platform' && isPlatformAdmin && Boolean(ownerSessionToken);

    if ((!merchant || !merchant.onboardingCompleted || editingProfile) && !ownerBypassOnboarding) {
      return (
        <OnboardingView
          uid={user.uid}
          initialEmail={user.email || ''}
          initialName={user.displayName || ''}
          existingProfile={merchant}
          onComplete={(saved) => {
            const isFirstTimeAccount = !merchant || !merchant.onboardingCompleted;
            if (isFirstTimeAccount) {
              firstTimeAccountUidRef.current = user.uid;
            }
            setMerchant(saved);
            setEditingProfile(false);
          }}
          onCancel={editingProfile ? () => setEditingProfile(false) : undefined}
        />
      );
    }

    const effectiveMerchant: MerchantProfile = merchant || {
      uid: user.uid,
      ownerName: user.displayName || 'Crecker Studio Owner',
      businessEmail: user.email || '',
      googleEmail: user.email?.toLowerCase() || '',
      whatsappPhone: '',
      country: 'Global',
      defaultCurrency: 'USD',
      primaryNiche: 'Platform Administration',
      onboardingCompleted: true,
    };

    const effectiveMode: WorkspaceMode =
      route.type === 'admin' ? 'admin' : workspaceMode;

    const effectiveStoreId =
      route.type === 'admin' ? route.storeId : activeStoreId || stores[0]?.id || null;

    const currentStore = stores.find((s) => s.id === effectiveStoreId) || null;
    const ownerConsoleActive =
      effectiveMode === 'platform' && isPlatformAdmin && Boolean(ownerSessionToken);

    const pageTitle = ownerConsoleActive
      ? 'Owner Console'
      : effectiveMode === 'admin'
        ? `${currentStore?.brandName || 'Store'} · Admin`
        : effectiveMode === 'stores'
          ? 'Storefronts'
          : effectiveMode === 'account'
            ? 'Account Profile'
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
        merchant={effectiveMerchant}
        stores={stores}
        activeMode={ownerConsoleActive ? 'platform' : effectiveMode === 'platform' ? 'studio' : effectiveMode}
        activeStoreId={effectiveStoreId}
        pageTitle={pageTitle}
        isPlatformAdmin={isPlatformAdmin}
        headerAction={headerAction}
        onSelectMode={(mode) => {
          if (mode === 'platform' && !ownerSessionToken) {
            setOwnerModalOpen(true);
            return;
          }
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
        onSignOut={() => void handleSignOut(false)}
        onStartGuide={
          effectiveMode === 'studio' ? () => setGuideOpen(true) : undefined
        }
      >
        {ownerConsoleActive ? (
          <PlatformAdminView
            adminUid={user.uid}
            adminEmail={user.email || ''}
            ownerSessionMode={ownerSessionMode}
            onLockOwnerSession={() => {
              setOwnerSessionToken(null);
              setWorkspaceMode('studio');
            }}
            onRefreshOwnerToken={(token, mode) => {
              setOwnerSessionToken(token);
              setOwnerSessionMode(mode);
            }}
            onOpenStorefront={(slug) => navigate(`/store/${slug}`)}
          />
        ) : effectiveMode === 'admin' && effectiveStoreId ? (
          <AdminDashboard
            storeId={effectiveStoreId}
            ownerId={user.uid}
            ownerStores={stores}
            onBackToStudio={() => {
              setWorkspaceMode('studio');
              navigate('/');
            }}
            onOpenStorefront={(slug) => navigate(`/store/${slug}`)}
          />
        ) : effectiveMode === 'account' ? (
          <AccountProfileView
            merchant={effectiveMerchant}
            user={user}
            stores={stores}
            onOpenStorefront={(slug) => navigate(`/store/${slug}`)}
            onOpenStoreAdmin={(storeId) => {
              setActiveStoreId(storeId);
              navigate(`/admin/${storeId}`);
            }}
          />
        ) : (
          <BuilderStudio
            mode={effectiveMode === 'stores' ? 'stores' : 'studio'}
            merchant={effectiveMerchant}
            stores={stores}
            onSwitchToStudio={() => setWorkspaceMode('studio')}
            onOpenStorefront={(slug) => navigate(`/store/${slug}`)}
            onOpenAdmin={(storeId) => navigate(`/admin/${storeId}`)}
          />
        )}
      </AppShell>
    );
  };

  return (
    <>
      {renderMainView()}
      <OwnerAccessModal
        open={ownerModalOpen}
        existingToken={ownerSessionToken}
        currentUserEmail={user?.email || null}
        isPlatformAdmin={isPlatformAdmin}
        signingInGoogle={signingIn}
        onClose={() => setOwnerModalOpen(false)}
        onGoogleSignIn={handleSignIn}
        onUnlocked={handleOwnerUnlocked}
      />
      <CuteGuideBot
        open={guideOpen}
        storageKey={guideStorageKey}
        onFinish={() => setGuideOpen(false)}
      />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppWithIntro />
    </ErrorBoundary>
  );
}

function AppWithIntro() {
  const [showIntro, setShowIntro] = useState<boolean>(() => parseLocationRoute().type !== 'store');
  return (
    <>
      <IntroSplash visible={showIntro} onComplete={() => setShowIntro(false)} />
      <AppContent introDone={!showIntro} />
    </>
  );
}
