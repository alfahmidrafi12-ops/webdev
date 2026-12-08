import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { User } from 'firebase/auth';
import {
  ArrowRight,
  Ban,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Mail,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { ActiveSuspension } from '../types/commerce';
import {
  sendEmailOtp,
  SendEmailOtpResponse,
  verifyEmailOtp,
} from '../lib/emailOtpClient';
import { EmailOtpPanel } from './EmailOtpPanel';

interface CreckerAuthModalProps {
  open: boolean;
  storeBrandName: string;
  currentUser: User | null;
  signingIn: boolean;
  authError: string;
  isAccountSuspended?: boolean;
  suspensionNotice?: ActiveSuspension | null;
  pendingCheckout?: boolean;
  onClose: () => void;
  onGoogleSignIn: () => Promise<void>;
  onAppleSignIn: () => Promise<void>;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailSignUp: (fullName: string, email: string, password: string) => Promise<void>;
  onPasswordReset: (email: string) => Promise<boolean>;
  onSignOut: () => Promise<void>;
  onClearError: () => void;
  onContinueCheckout?: () => void;
}

function GoogleMark() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 5.04c1.94 0 3.51.68 4.74 1.81l3.52-3.52C18.14 1.38 15.3 0 12 0 7.31 0 3.26 2.69 1.29 6.62l4.1 3.18C6.37 6.95 8.95 5.04 12 5.04z"
      />
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.76 2.91c2.2-2.03 3.66-5.02 3.66-8.73z"
      />
      <path
        fill="#FBBC05"
        d="M5.39 14.2c-.24-.72-.38-1.49-.38-2.2s.14-1.48.38-2.2L1.29 6.62C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l4.1-3.18z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.76-2.91c-1.08.72-2.45 1.16-4.17 1.16-3.05 0-5.63-1.91-6.61-4.76l-4.1 3.18C3.26 21.31 7.31 24 12 24z"
      />
    </svg>
  );
}

function AppleMark() {
  return (
    <svg className="w-4 h-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
    </svg>
  );
}

export function CreckerAuthModal({
  open,
  storeBrandName,
  currentUser,
  signingIn,
  authError,
  isAccountSuspended,
  suspensionNotice,
  pendingCheckout,
  onClose,
  onGoogleSignIn,
  onAppleSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onPasswordReset,
  onSignOut,
  onClearError,
  onContinueCheckout,
}: CreckerAuthModalProps) {
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [otpChallenge, setOtpChallenge] = useState<SendEmailOtpResponse | null>(null);
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpResending, setOtpResending] = useState(false);

  const switchMode = (next: 'signin' | 'signup') => {
    setAuthMode(next);
    setLocalError('');
    setResetSent(false);
    setOtpChallenge(null);
    onClearError();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    setResetSent(false);
    onClearError();

    if (!email.trim() || !email.includes('@')) {
      setLocalError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setLocalError('Password must be at least 6 characters.');
      return;
    }
    if (authMode === 'signup') {
      if (fullName.trim().length < 2) {
        setLocalError('Please enter your full name to create an account.');
        return;
      }
      setOtpBusy(true);
      try {
        const challenge = await sendEmailOtp({
          email: email.trim(),
          brandName: storeBrandName || 'Crecker Studio',
          purpose: 'signup',
        });
        setOtpChallenge(challenge);
      } catch (err) {
        setLocalError(err instanceof Error ? err.message : 'Unable to send OTP verification code.');
      } finally {
        setOtpBusy(false);
      }
    } else {
      await onEmailSignIn(email, password);
    }
  };

  const handleVerifySignupOtp = async (otp: string) => {
    if (!otpChallenge) return;
    setLocalError('');
    onClearError();
    setOtpBusy(true);
    try {
      await verifyEmailOtp({
        email: email.trim(),
        otp,
        challengeToken: otpChallenge.challengeToken,
      });
      await onEmailSignUp(fullName, email, password);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'OTP verification failed.');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleResendSignupOtp = async () => {
    setLocalError('');
    onClearError();
    setOtpResending(true);
    try {
      const challenge = await sendEmailOtp({
        email: email.trim(),
        brandName: storeBrandName || 'Crecker Studio',
        purpose: 'signup',
      });
      setOtpChallenge(challenge);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not resend verification OTP.');
    } finally {
      setOtpResending(false);
    }
  };

  const handleForgotPassword = async () => {
    setLocalError('');
    setResetSent(false);
    const ok = await onPasswordReset(email);
    if (ok) {
      setResetSent(true);
    }
  };

  const handleSignOutClick = async () => {
    setSigningOut(true);
    try {
      await onSignOut();
    } finally {
      setSigningOut(false);
    }
  };

  const handleClose = () => {
    setOtpChallenge(null);
    setLocalError('');
    setResetSent(false);
    onClearError();
    onClose();
  };

  const displayedError = localError || authError;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Crecker Studio Checkout Sign In"
        >
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="bg-white text-[#121417] border border-[#E4E2DC] rounded-t-3xl sm:rounded-2xl w-full max-w-md max-h-[92vh] overflow-y-auto shadow-2xl"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-[#ECEAE4] flex items-center justify-between gap-3 sticky top-0 bg-white/95 backdrop-blur-md z-10">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/assets/aistudio/Metallic_C_and_S_Emblem_88927f2e.png"
                  alt="Crecker Studio logo"
                  className="w-8 h-8 rounded-xl object-cover bg-black border border-black/10 shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-bold tracking-tight text-[#121417]">
                      Crecker Studio
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#F2F0EA] text-[#52565C]">
                      Account
                    </span>
                  </div>
                  <p className="text-[11px] text-[#64686E] truncate">
                    Checkout authentication for {storeBrandName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close Crecker Studio sign in"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#64686E] hover:bg-[#F6F5F1] hover:text-[#121417] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4">
              {currentUser && isAccountSuspended ? (
                <div className="space-y-4 text-center py-2">
                  <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
                    <Ban className="w-6 h-6" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-base font-semibold text-[#121417]">
                      Crecker Studio Account Suspended
                    </h3>
                    <p className="text-xs text-[#52565C] leading-relaxed">
                      Signed in as{' '}
                      <span className="font-medium text-[#121417]">
                        {suspensionNotice?.email || currentUser.email}
                      </span>
                      . Suspended accounts cannot place orders.
                    </p>
                  </div>
                  {suspensionNotice?.reason && (
                    <div className="bg-rose-50/70 border border-rose-200 rounded-xl p-3 text-left">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-rose-800">
                        Reason
                      </p>
                      <p className="text-xs text-rose-950 mt-0.5 leading-relaxed">
                        {suspensionNotice.reason}
                      </p>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={handleSignOutClick}
                    disabled={signingOut}
                    className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0D1016] rounded-xl hover:bg-[#1C222E] disabled:opacity-60 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>{signingOut ? 'Signing out...' : 'Sign out & use another account'}</span>
                  </button>
                </div>
              ) : currentUser ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E4E2DC] flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[#121417]">
                        Signed in with Crecker Studio
                      </p>
                      <p className="text-xs text-[#52565C] truncate mt-0.5">
                        {currentUser.displayName ? `${currentUser.displayName} · ` : ''}
                        {currentUser.email || 'Authenticated account'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    {onContinueCheckout && (
                      <button
                        type="button"
                        onClick={onContinueCheckout}
                        className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0D1016] rounded-xl hover:bg-[#1C222E] cursor-pointer"
                      >
                        <span>Continue to Checkout</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleSignOutClick}
                      disabled={signingOut}
                      className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#121417] bg-white border border-[#D8D5CD] rounded-xl hover:bg-[#FAF9F6] disabled:opacity-60 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{signingOut ? 'Signing out...' : 'Switch Account'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="space-y-1">
                    <h2 className="text-lg font-semibold tracking-tight text-[#121417]">
                      Sign in to Crecker Studio to place your order
                    </h2>
                    <p className="text-xs text-[#52565C] leading-relaxed">
                      {pendingCheckout
                        ? `Your bag at ${storeBrandName} is ready. Sign in or create a free Crecker Studio account to complete checkout.`
                        : `Verify your Crecker Studio customer account before placing orders on ${storeBrandName}.`}
                    </p>
                  </div>

                  {/* Segmented Auth Mode Switcher */}
                  <div className="grid grid-cols-2 gap-1 p-1 bg-[#F2F0EA] rounded-xl">
                    <button
                      type="button"
                      onClick={() => switchMode('signin')}
                      className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        authMode === 'signin'
                          ? 'bg-white text-[#121417] shadow-xs'
                          : 'text-[#64686E] hover:text-[#121417]'
                      }`}
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode('signup')}
                      className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        authMode === 'signup'
                          ? 'bg-white text-[#121417] shadow-xs'
                          : 'text-[#64686E] hover:text-[#121417]'
                      }`}
                    >
                      Create Account
                    </button>
                  </div>

                  {/* Federated OAuth Quick Sign-In */}
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={onGoogleSignIn}
                      disabled={signingIn}
                      className="w-full min-h-[42px] inline-flex items-center justify-center gap-2.5 px-4 py-2 text-xs sm:text-sm font-semibold text-[#121417] bg-white border border-[#D8D5CD] rounded-xl hover:bg-[#FAF9F6] disabled:opacity-60 transition-all cursor-pointer"
                    >
                      <GoogleMark />
                      <span>Continue with Google</span>
                    </button>
                    <button
                      type="button"
                      onClick={onAppleSignIn}
                      disabled={signingIn}
                      className="w-full min-h-[42px] inline-flex items-center justify-center gap-2.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#0D1016] border border-[#0D1016] rounded-xl hover:bg-[#1A202C] disabled:opacity-60 transition-all cursor-pointer"
                    >
                      <AppleMark />
                      <span>Continue with Apple</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="flex-1 h-px bg-[#ECEAE4]" />
                    <span className="text-[11px] font-medium text-[#7B7F86]">or with email</span>
                    <span className="flex-1 h-px bg-[#ECEAE4]" />
                  </div>

                  {/* Email / Password Form OR 6-Digit OTP Verification */}
                  {authMode === 'signup' && otpChallenge ? (
                    <EmailOtpPanel
                      email={email}
                      challenge={otpChallenge}
                      verifying={otpBusy || signingIn}
                      resending={otpResending}
                      error={displayedError}
                      submitLabel="Verify OTP & Create Account"
                      onVerify={handleVerifySignupOtp}
                      onResend={handleResendSignupOtp}
                      onBack={() => {
                        setOtpChallenge(null);
                        setLocalError('');
                        onClearError();
                      }}
                      onClearError={() => {
                        setLocalError('');
                        onClearError();
                      }}
                    />
                  ) : (
                    <form onSubmit={handleSubmit} className="space-y-2.5">
                      {authMode === 'signup' && (
                        <div>
                          <label className="block text-[11px] font-medium text-slate-700 mb-1">
                            Full Name
                          </label>
                          <div className="relative">
                            <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="text"
                              required
                              autoComplete="name"
                              value={fullName}
                              onChange={(e) => setFullName(e.target.value)}
                              placeholder="Alex Mercer"
                              className="w-full min-h-[40px] pl-9 pr-3 py-2 text-sm border border-[#E4E2DC] rounded-xl bg-[#FAF9F6] focus:bg-white focus:border-[#0D1016] focus:outline-none"
                            />
                          </div>
                        </div>
                      )}

                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">
                          Email Address
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="email"
                            required
                            autoComplete="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="you@example.com"
                            className="w-full min-h-[40px] pl-9 pr-3 py-2 text-sm border border-[#E4E2DC] rounded-xl bg-[#FAF9F6] focus:bg-white focus:border-[#0D1016] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[11px] font-medium text-slate-700">
                            Password
                          </label>
                          {authMode === 'signin' && (
                            <button
                              type="button"
                              onClick={handleForgotPassword}
                              disabled={signingIn}
                              className="text-[11px] font-medium text-[#52565C] hover:text-[#121417] hover:underline cursor-pointer"
                            >
                              Forgot password?
                            </button>
                          )}
                        </div>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type={showPassword ? 'text' : 'password'}
                            required
                            minLength={6}
                            autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder={authMode === 'signup' ? 'At least 6 characters' : 'Enter password'}
                            className="w-full min-h-[40px] pl-9 pr-10 py-2 text-sm border border-[#E4E2DC] rounded-xl bg-[#FAF9F6] focus:bg-white focus:border-[#0D1016] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((s) => !s)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="w-8 h-8 absolute right-1 top-1/2 -translate-y-1/2 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      {displayedError && (
                        <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2 leading-relaxed">
                          {displayedError}
                        </p>
                      )}

                      {resetSent && (
                        <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 leading-relaxed">
                          Password reset link sent to {email.trim()}.
                        </p>
                      )}

                      <button
                        type="submit"
                        disabled={signingIn || otpBusy}
                        className="group w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0D1016] rounded-xl hover:bg-[#1C222E] disabled:opacity-60 transition-all cursor-pointer"
                      >
                        <span>
                          {otpBusy
                            ? 'Sending verification OTP...'
                            : signingIn
                              ? authMode === 'signup'
                                ? 'Creating Crecker Studio account...'
                                : 'Signing in...'
                              : authMode === 'signup'
                                ? 'Send Verification OTP'
                                : 'Sign In & Continue'}
                        </span>
                        <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                      </button>
                    </form>
                  )}

                  <div className="pt-2 border-t border-[#ECEAE4] flex items-center justify-center gap-1.5 text-[11px] text-[#64686E]">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Protected by Crecker Studio verified order authentication</span>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
