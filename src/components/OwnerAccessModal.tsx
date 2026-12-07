import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { auth } from '../lib/firebase';

interface OwnerAccessModalProps {
  open: boolean;
  existingToken: string | null;
  currentUserEmail: string | null;
  isPlatformAdmin: boolean;
  signingInGoogle: boolean;
  onClose: () => void;
  onGoogleSignIn: () => Promise<void>;
  onUnlocked: (token: string, mode: 'env' | 'claimed') => void;
}

type ServerMode = 'env' | 'claimed' | 'unconfigured';

export function OwnerAccessModal({
  open,
  existingToken,
  currentUserEmail,
  isPlatformAdmin,
  signingInGoogle,
  onClose,
  onGoogleSignIn,
  onUnlocked,
}: OwnerAccessModalProps) {
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [serverMode, setServerMode] = useState<ServerMode>('unconfigured');
  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [resetMode, setResetMode] = useState(false);
  const [newPasscode, setNewPasscode] = useState('');
  const [confirmNewPasscode, setConfirmNewPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [verifiedToken, setVerifiedToken] = useState<string | null>(null);
  const [verifiedMode, setVerifiedMode] = useState<'env' | 'claimed'>('env');

  useEffect(() => {
    if (!open) return;
    setErrorText('');
    setPasscodeInput('');
    setConfirmPasscode('');
    setNewPasscode('');
    setConfirmNewPasscode('');
    setResetMode(false);
    setShowPasscode(false);
    setVerifiedToken(null);

    let cancelled = false;
    const checkStatus = async () => {
      setLoadingStatus(true);
      try {
        const headers: Record<string, string> = {};
        if (existingToken) {
          headers.Authorization = `Bearer ${existingToken}`;
        }
        const resp = await fetch('/api/owner-access', { headers });
        const data = (await resp.json().catch(() => ({}))) as {
          mode?: ServerMode;
          verified?: boolean;
        };
        if (cancelled) return;
        const resolvedMode: ServerMode = data.mode || 'unconfigured';
        setServerMode(resolvedMode);
        if (data.verified && existingToken) {
          setVerifiedToken(existingToken);
          setVerifiedMode(resolvedMode === 'claimed' ? 'claimed' : 'env');
          if (isPlatformAdmin) {
            onUnlocked(existingToken, resolvedMode === 'claimed' ? 'claimed' : 'env');
          }
        } else {
          setVerifiedToken(null);
        }
      } catch {
        if (!cancelled) {
          setErrorText('Could not reach owner authentication endpoint.');
        }
      } finally {
        if (!cancelled) setLoadingStatus(false);
      }
    };

    void checkStatus();
    return () => {
      cancelled = true;
    };
  }, [open, existingToken, isPlatformAdmin, onUnlocked]);

  useEffect(() => {
    if (!open) return;
    if (verifiedToken && isPlatformAdmin) {
      onUnlocked(verifiedToken, verifiedMode);
    }
  }, [open, verifiedToken, verifiedMode, isPlatformAdmin, onUnlocked]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmitPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorText('');

    const cleanPass = passcodeInput.trim();
    if (cleanPass.length < 6) {
      setErrorText('Passcode must be at least 6 characters.');
      return;
    }

    if (serverMode === 'unconfigured' && cleanPass !== confirmPasscode.trim()) {
      setErrorText('Passcode confirmation does not match.');
      return;
    }

    setSubmitting(true);
    try {
      const resp = await fetch('/api/owner-access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: serverMode === 'unconfigured' ? 'claim' : 'verify',
          passcode: cleanPass,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        token?: string;
        mode?: 'env' | 'claimed';
        error?: string;
      };

      if (!resp.ok || !data.ok || !data.token) {
        setErrorText(data.error || 'Owner verification failed.');
        return;
      }

      const modeOut = data.mode === 'claimed' ? 'claimed' : 'env';
      setVerifiedToken(data.token);
      setVerifiedMode(modeOut);
      setPasscodeInput('');
      setConfirmPasscode('');

      if (isPlatformAdmin) {
        onUnlocked(data.token, modeOut);
      }
    } catch {
      setErrorText('Network error while verifying owner passcode.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorText('');

    const cleanNew = newPasscode.trim();
    if (cleanNew.length < 6) {
      setErrorText('New passcode must be at least 6 characters.');
      return;
    }

    if (cleanNew !== confirmNewPasscode.trim()) {
      setErrorText('New passcode confirmation does not match.');
      return;
    }

    if (!isPlatformAdmin || !auth.currentUser) {
      setErrorText('Sign in with your verified Owner Google Account first.');
      return;
    }

    setSubmitting(true);
    try {
      const firebaseIdToken = await auth.currentUser.getIdToken(true);
      const resp = await fetch('/api/owner-access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reset',
          newPasscode: cleanNew,
          firebaseIdToken,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        token?: string;
        mode?: 'env' | 'claimed';
        error?: string;
      };

      if (!resp.ok || !data.ok || !data.token) {
        setErrorText(data.error || 'Could not update owner passcode.');
        return;
      }

      const modeOut = data.mode === 'claimed' ? 'claimed' : 'env';
      setVerifiedToken(data.token);
      setVerifiedMode(modeOut);
      setNewPasscode('');
      setConfirmNewPasscode('');
      setResetMode(false);
      onUnlocked(data.token, modeOut);
    } catch {
      setErrorText('Network error while setting new owner passcode.');
    } finally {
      setSubmitting(false);
    }
  };

  const enterResetMode = () => {
    setErrorText('');
    setNewPasscode('');
    setConfirmNewPasscode('');
    setResetMode(true);
  };

  const passcodePassed = Boolean(verifiedToken);

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Crecker Studio Owner Console Unlock"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#0D1016] text-white border border-white/15 rounded-2xl shadow-2xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-300 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">App Owner Control Access</h2>
              <p className="text-[11px] text-slate-400 font-mono-tabular">Shortcut: Ctrl + Shift + A</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close owner access modal"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {loadingStatus ? (
            <div className="py-8 flex flex-col items-center justify-center gap-3">
              <div className="w-6 h-6 border-2 border-amber-300 border-t-transparent rounded-full animate-spin" />
              <p className="text-xs text-slate-400">Checking security gate...</p>
            </div>
          ) : !passcodePassed && resetMode ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setResetMode(false);
                    setErrorText('');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Passcode</span>
                </button>
                <span className="text-[11px] text-amber-300 font-medium">Reset Passcode</span>
              </div>

              {!isPlatformAdmin ? (
                <div className="space-y-3">
                  <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3.5 text-xs text-slate-300 leading-relaxed space-y-1.5">
                    <p className="font-semibold text-white">Verify Owner Google Account First</p>
                    <p>
                      To set a new Owner Passcode, sign in with your verified platform owner Google account.
                    </p>
                    {currentUserEmail && (
                      <p className="text-[11px] text-amber-300 font-mono-tabular">
                        Signed in as: {currentUserEmail}
                      </p>
                    )}
                  </div>
                  {errorText && (
                    <div className="rounded-xl bg-rose-500/15 border border-rose-400/30 px-3.5 py-2.5 text-xs text-rose-200 flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4 text-rose-300 shrink-0" />
                      <span>{errorText}</span>
                    </div>
                  )}
                  <button
                    type="button"
                    disabled={signingInGoogle}
                    onClick={onGoogleSignIn}
                    className="w-full min-h-[44px] px-4 py-2.5 text-xs font-semibold bg-white text-[#0D1016] hover:bg-slate-100 disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
                  >
                    {signingInGoogle ? 'Opening Google Sign-In...' : 'Sign In as Owner Google Account'}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleResetPasscode} className="space-y-4">
                  <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/25 px-3.5 py-2.5 text-xs text-emerald-200 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                    <span className="truncate">Owner verified: {currentUserEmail}</span>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-300 mb-1.5">
                      New Owner Passcode
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPasscode ? 'text' : 'password'}
                        autoFocus
                        required
                        minLength={6}
                        maxLength={128}
                        value={newPasscode}
                        onChange={(e) => setNewPasscode(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="w-full min-h-[44px] pl-10 pr-10 py-2 text-sm bg-[#141923] border border-white/15 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasscode((v) => !v)}
                        aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                      >
                        {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-300 mb-1.5">
                      Confirm New Passcode
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPasscode ? 'text' : 'password'}
                        required
                        minLength={6}
                        maxLength={128}
                        value={confirmNewPasscode}
                        onChange={(e) => setConfirmNewPasscode(e.target.value)}
                        placeholder="Re-enter new passcode"
                        className="w-full min-h-[44px] pl-10 pr-4 py-2 text-sm bg-[#141923] border border-white/15 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                      />
                    </div>
                  </div>

                  {errorText && (
                    <div className="rounded-xl bg-rose-500/15 border border-rose-400/30 px-3.5 py-2.5 text-xs text-rose-200 flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4 text-rose-300 shrink-0" />
                      <span>{errorText}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-amber-400 text-[#0D1016] hover:bg-amber-300 disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${submitting ? 'animate-spin' : ''}`} />
                    <span>{submitting ? 'Saving Passcode...' : 'Save New Passcode & Unlock'}</span>
                  </button>
                </form>
              )}
            </div>
          ) : !passcodePassed ? (
            <form onSubmit={handleSubmitPasscode} className="space-y-4">
              <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3.5 text-xs text-slate-300 leading-relaxed">
                {serverMode === 'unconfigured' ? (
                  <span>
                    First-time setup: create the Owner Passcode for this session, or set{' '}
                    <code className="text-amber-300 font-mono-tabular">OWNER_ADMIN_PASSCODE</code>{' '}
                    in Vercel Environment Variables / Secrets.
                  </span>
                ) : (
                  <span>
                    Enter the server-configured Owner Passcode to unlock the full Crecker Studio Owner Admin Console.
                  </span>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="block text-[11px] font-medium text-slate-300">
                    {serverMode === 'unconfigured' ? 'Create Owner Passcode' : 'Owner Passcode'}
                  </label>
                  {serverMode !== 'unconfigured' && (
                    <button
                      type="button"
                      onClick={enterResetMode}
                      className="text-[11px] font-medium text-amber-300 hover:text-amber-200 cursor-pointer"
                    >
                      Set New Passcode
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPasscode ? 'text' : 'password'}
                    autoFocus
                    required
                    minLength={6}
                    maxLength={128}
                    value={passcodeInput}
                    onChange={(e) => setPasscodeInput(e.target.value)}
                    placeholder="Enter owner passcode"
                    className="w-full min-h-[44px] pl-10 pr-10 py-2 text-sm bg-[#141923] border border-white/15 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasscode((v) => !v)}
                    aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                  >
                    {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {serverMode === 'unconfigured' && (
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1.5">
                    Confirm Owner Passcode
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPasscode ? 'text' : 'password'}
                      required
                      minLength={6}
                      maxLength={128}
                      value={confirmPasscode}
                      onChange={(e) => setConfirmPasscode(e.target.value)}
                      placeholder="Re-enter passcode"
                      className="w-full min-h-[44px] pl-10 pr-4 py-2 text-sm bg-[#141923] border border-white/15 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>
              )}

              {errorText && (
                <div className="rounded-xl bg-rose-500/15 border border-rose-400/30 px-3.5 py-2.5 text-xs text-rose-200 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <ShieldAlert className="w-4 h-4 text-rose-300 shrink-0" />
                    <span>{errorText}</span>
                  </div>
                  {serverMode !== 'unconfigured' && (
                    <button
                      type="button"
                      onClick={enterResetMode}
                      className="shrink-0 px-2.5 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-amber-200 font-semibold text-[11px] cursor-pointer"
                    >
                      Set New Pass
                    </button>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[44px] px-4 py-2.5 text-xs font-semibold bg-amber-400 text-[#0D1016] hover:bg-amber-300 disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
              >
                {submitting
                  ? 'Verifying...'
                  : serverMode === 'unconfigured'
                    ? 'Set Passcode & Unlock'
                    : 'Verify & Unlock Console'}
              </button>

              {serverMode !== 'unconfigured' && (
                <button
                  type="button"
                  onClick={enterResetMode}
                  className="w-full py-1.5 text-[11px] font-medium text-slate-400 hover:text-amber-300 transition-colors cursor-pointer"
                >
                  Forgot passcode? Set a new passcode
                </button>
              )}
            </form>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/25 px-3.5 py-2.5 text-xs text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>Passcode verified for this session.</span>
              </div>

              <div className="rounded-xl bg-white/[0.04] border border-white/10 p-4 space-y-2">
                <p className="text-xs font-semibold text-white">
                  Step 2: Verify Owner Google Account
                </p>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Database security rules require your verified owner Google account to read and moderate all merchants, storefronts, and suspensions.
                </p>
                {currentUserEmail && (
                  <p className="text-[11px] text-amber-300 font-mono-tabular">
                    Signed in currently as: {currentUserEmail}
                  </p>
                )}
              </div>

              <button
                type="button"
                disabled={signingInGoogle}
                onClick={onGoogleSignIn}
                className="w-full min-h-[44px] px-4 py-2.5 text-xs font-semibold bg-white text-[#0D1016] hover:bg-slate-100 disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
              >
                {signingInGoogle ? 'Opening Google Sign-In...' : 'Sign In as Owner Google Account'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
