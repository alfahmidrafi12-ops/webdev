import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Globe,
  Layers,
  Lock,
  Mail,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import { STYLE_PRESETS, getContrastTextColor } from '../lib/storePresets';
import { StylePreset } from '../types/commerce';
import {
  sendEmailOtp,
  SendEmailOtpResponse,
  verifyEmailOtp,
} from '../lib/emailOtpClient';
import { EmailOtpPanel } from './EmailOtpPanel';

interface LandingAuthViewProps {
  onSignIn: () => void;
  onAppleSignIn: () => void;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailSignUp: (fullName: string, email: string, password: string) => Promise<void>;
  onPasswordReset: (email: string) => Promise<boolean>;
  signingIn: boolean;
  authError: string;
  onClearError: () => void;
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
  onAppleSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onPasswordReset,
  signingIn,
  authError,
  onClearError,
}: LandingAuthViewProps) {
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [otpChallenge, setOtpChallenge] = useState<SendEmailOtpResponse | null>(null);
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpResending, setOtpResending] = useState(false);

  const [activeShowcaseIdx, setActiveShowcaseIdx] = useState(0);
  const [showcaseSurface, setShowcaseSurface] = useState<'storefront' | 'checkout'>('storefront');
  const [demoBagCount, setDemoBagCount] = useState(2);
  const [justAddedDemo, setJustAddedDemo] = useState<string | null>(null);

  const current = SHOWCASE_MODES[activeShowcaseIdx];
  const theme = STYLE_PRESETS[current.preset];
  const btnText = getContrastTextColor(theme.defaultAccent);

  const switchAuthMode = (next: 'signin' | 'signup') => {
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
          brandName: 'Crecker Studio',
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
        brandName: 'Crecker Studio',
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

  const handleDemoAdd = (itemName: string) => {
    setDemoBagCount((c) => c + 1);
    setJustAddedDemo(itemName);
    setTimeout(() => setJustAddedDemo((prev) => (prev === itemName ? null : prev)), 1100);
  };

  const displayedError = localError || authError;

  return (
    <div className="min-h-[100dvh] lg:h-screen lg:overflow-hidden bg-[#F6F5F1] text-[#121417] grid grid-cols-1 lg:grid-cols-12">
      {/* Left: Editorial Sign-In & Create Account Atelier */}
      <div className="lg:col-span-5 bg-[#F6F5F1] sm:bg-white border-b lg:border-b-0 lg:border-r border-[#E4E2DC] flex flex-col justify-between px-4 py-4 sm:p-8 lg:p-10 lg:overflow-y-auto">
        {/* Top Brand Row */}
        <div className="flex items-center justify-between gap-3 max-w-[400px] sm:max-w-none w-full mx-auto lg:mx-0">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src="/assets/aistudio/Metallic_C_and_S_Emblem_88927f2e.png"
              alt="Crecker Studio logo"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl object-cover bg-black shrink-0 shadow-xs border border-black/10"
            />
            <span className="text-[15px] sm:text-base font-bold tracking-tight text-[#121417] whitespace-nowrap">
              Crecker Studio
            </span>
          </div>
          <span className="text-[11px] sm:text-xs font-medium text-[#64686E] whitespace-nowrap shrink-0">
            Commerce Studio
          </span>
        </div>

        {/* Center Hero & Auth Card (Crisp Framed Mobile Card, Full Atelier on Desktop) */}
        <div className="my-3.5 sm:my-6 max-w-[400px] sm:max-w-md w-full mx-auto lg:mx-0 bg-white sm:bg-transparent border border-[#E4E2DC] sm:border-0 rounded-2xl sm:rounded-none p-4 sm:p-0 shadow-xs sm:shadow-none">
          <p className="hidden sm:block text-xs font-medium text-[#64686E] mb-2">
            Storefront Builder · Checkout &amp; Coupons · Merchant Admin
          </p>
          <h1
            className="text-[1.35rem] sm:text-[2.15rem] font-semibold text-[#121417] tracking-tight leading-[1.12] mb-1.5 sm:mb-2"
            style={{ textWrap: 'balance' }}
          >
            Build a{' '}
            <span className="font-serif-editorial italic font-normal">
              flagship
            </span>{' '}
            storefront ready to sell today.
          </h1>
          <p className="text-xs sm:text-sm text-[#52565C] leading-relaxed mb-3.5 sm:mb-5">
            Sign in or create a merchant account to launch your live storefront.
          </p>

          {/* Segmented Auth Mode Switcher: Sign In | Create Account */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F2F0EA] rounded-xl mb-3.5 sm:mb-4">
            <button
              type="button"
              onClick={() => switchAuthMode('signin')}
              className={`min-h-[38px] sm:min-h-[42px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                authMode === 'signin'
                  ? 'bg-white text-[#121417] shadow-xs'
                  : 'text-[#64686E] hover:text-[#121417]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchAuthMode('signup')}
              className={`min-h-[38px] sm:min-h-[42px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                authMode === 'signup'
                  ? 'bg-white text-[#121417] shadow-xs'
                  : 'text-[#64686E] hover:text-[#121417]'
              }`}
            >
              Create Account
            </button>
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
            <form onSubmit={handleSubmit} className="space-y-2.5 sm:space-y-3">
              {authMode === 'signup' && (
                <div>
                  <label className="block text-[11px] sm:text-xs font-medium text-slate-700 mb-1">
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
                      placeholder="Jordan Vance"
                      className="w-full min-h-[42px] sm:min-h-[46px] pl-9 sm:pl-10 pr-3.5 py-2 text-sm border border-[#E4E2DC] rounded-xl bg-[#FAF9F6] focus:bg-white focus:border-[#0D1016] focus:outline-none transition-colors"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] sm:text-xs font-medium text-slate-700 mb-1">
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
                    placeholder="you@brand.com"
                    className="w-full min-h-[42px] sm:min-h-[46px] pl-9 sm:pl-10 pr-3.5 py-2 text-sm border border-[#E4E2DC] rounded-xl bg-[#FAF9F6] focus:bg-white focus:border-[#0D1016] focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] sm:text-xs font-medium text-slate-700">
                    Password
                  </label>
                  {authMode === 'signin' && (
                    <button
                      type="button"
                      onClick={handleForgotPassword}
                      disabled={signingIn}
                      className="text-[11px] font-medium text-[#52565C] hover:text-[#121417] underline-offset-2 hover:underline cursor-pointer"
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
                    placeholder={authMode === 'signup' ? 'At least 6 characters' : 'Enter your password'}
                    className="w-full min-h-[42px] sm:min-h-[46px] pl-9 sm:pl-10 pr-10 py-2 text-sm border border-[#E4E2DC] rounded-xl bg-[#FAF9F6] focus:bg-white focus:border-[#0D1016] focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="w-9 h-9 absolute right-1 top-1/2 -translate-y-1/2 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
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
                  Password reset link sent to {email.trim()}. Check your inbox.
                </p>
              )}

              <button
                type="submit"
                disabled={signingIn || otpBusy}
                className="group w-full min-h-[44px] sm:min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0D1016] rounded-xl hover:bg-[#1C222E] active:scale-[0.99] disabled:opacity-60 transition-all cursor-pointer shadow-xs"
              >
                <span>
                  {otpBusy
                    ? 'Sending verification OTP...'
                    : signingIn
                      ? authMode === 'signup'
                        ? 'Creating account...'
                        : 'Signing in...'
                      : authMode === 'signup'
                        ? 'Send Verification OTP'
                        : 'Sign In'}
                </span>
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </button>
            </form>
          )}

          {/* Hairline Divider */}
          <div className="my-3.5 sm:my-4 flex items-center gap-3">
            <span className="flex-1 h-px bg-[#ECEAE4]" />
            <span className="text-[11px] font-medium text-[#7B7F86]">or continue with</span>
            <span className="flex-1 h-px bg-[#ECEAE4]" />
          </div>

          {/* Federated OAuth Providers: Google & Apple */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="w-full min-h-[43px] sm:min-h-[46px] inline-flex items-center justify-center gap-2.5 px-4 py-2 text-[13px] sm:text-sm font-semibold text-[#121417] bg-white border border-[#D8D5CD] rounded-xl hover:bg-[#FAF9F6] active:scale-[0.99] disabled:opacity-60 transition-all cursor-pointer"
            >
              <GoogleMark />
              <span>Continue with Google</span>
            </button>

            <button
              type="button"
              onClick={onAppleSignIn}
              disabled={signingIn}
              className="w-full min-h-[43px] sm:min-h-[46px] inline-flex items-center justify-center gap-2.5 px-4 py-2 text-[13px] sm:text-sm font-semibold text-white bg-[#0D1016] border border-[#0D1016] rounded-xl hover:bg-[#1A202C] active:scale-[0.99] disabled:opacity-60 transition-all cursor-pointer"
            >
              <AppleMark />
              <span>Continue with Apple</span>
            </button>
          </div>

          {/* Mobile Compact Capability Strip */}
          <div className="mt-4 pt-3.5 border-t border-[#ECEAE4] grid grid-cols-3 gap-1.5 sm:hidden">
            <div className="p-2 rounded-lg bg-[#FAF9F6] border border-[#ECEAE4]">
              <Sparkles className="w-3.5 h-3.5 text-[#121417] mb-1" />
              <p className="text-[10px] font-semibold text-[#121417] leading-tight">
                5 Themes
              </p>
              <p className="text-[9px] text-[#64686E] mt-0.5 leading-tight">
                AI catalog
              </p>
            </div>
            <div className="p-2 rounded-lg bg-[#FAF9F6] border border-[#ECEAE4]">
              <Globe className="w-3.5 h-3.5 text-[#121417] mb-1" />
              <p className="text-[10px] font-semibold text-[#121417] leading-tight">
                Live Link
              </p>
              <p className="text-[9px] text-[#64686E] mt-0.5 leading-tight">
                Fast checkout
              </p>
            </div>
            <div className="p-2 rounded-lg bg-[#FAF9F6] border border-[#ECEAE4]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#121417] mb-1" />
              <p className="text-[10px] font-semibold text-[#121417] leading-tight">
                Admin App
              </p>
              <p className="text-[9px] text-[#64686E] mt-0.5 leading-tight">
                Orders &amp; CSV
              </p>
            </div>
          </div>

          {/* Tablet/Desktop Compact Capability Summary */}
          <div className="hidden sm:grid grid-cols-3 gap-3 mt-6 pt-5 border-t border-[#ECEAE4]">
            <div>
              <p className="text-xs font-semibold text-[#121417]">5 Store Systems</p>
              <p className="text-[11px] text-[#64686E] mt-0.5 leading-snug">
                Catalog, variants &amp; promos
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-[#121417]">Live Store Link</p>
              <p className="text-[11px] text-[#64686E] mt-0.5 leading-snug">
                Checkout &amp; custom DNS
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-[#121417]">Merchant Console</p>
              <p className="text-[11px] text-[#64686E] mt-0.5 leading-snug">
                Analytics &amp; CSV export
              </p>
            </div>
          </div>
        </div>

        <div className="hidden sm:flex text-xs text-[#7B7F86] items-center justify-between pt-3 border-t border-[#F0EEE9]">
          <span>Crecker Studio</span>
          <span>Web &amp; Mobile Commerce</span>
        </div>
      </div>

      {/* Right: Interactive Obsidian Architectural Showcase Stage */}
      <div className="lg:col-span-7 studio-grid-dark p-4 sm:p-10 lg:p-12 flex flex-col items-center justify-center overflow-hidden">
        <div className="w-full max-w-2xl space-y-3.5 sm:space-y-4">
          <div className="flex items-center justify-between lg:hidden px-0.5">
            <span className="text-xs font-semibold text-white">Interactive Store Preview</span>
            <span className="text-[11px] text-slate-400">Tap themes to explore</span>
          </div>

          {/* Interactive Theme & Mode Switcher */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.06] border border-white/10 overflow-x-auto scrollbar-none">
              {SHOWCASE_MODES.map((item, idx) => {
                const isActive = idx === activeShowcaseIdx;
                return (
                  <button
                    key={item.preset}
                    type="button"
                    onClick={() => setActiveShowcaseIdx(idx)}
                    className={`min-h-[38px] sm:min-h-[34px] px-3 sm:px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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

            <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-white/[0.06] border border-white/10 shrink-0">
              <button
                type="button"
                onClick={() => setShowcaseSurface('storefront')}
                className={`min-h-[36px] sm:min-h-[30px] px-3 sm:px-2.5 py-1 rounded-lg text-xs sm:text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  showcaseSurface === 'storefront' ? 'bg-white text-[#0D1016]' : 'text-slate-300 hover:text-white'
                }`}
              >
                Storefront
              </button>
              <button
                type="button"
                onClick={() => setShowcaseSurface('checkout')}
                className={`min-h-[36px] sm:min-h-[30px] px-3 sm:px-2.5 py-1 rounded-lg text-xs sm:text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  showcaseSurface === 'checkout' ? 'bg-white text-[#0D1016]' : 'text-slate-300 hover:text-white'
                }`}
              >
                Cart &amp; Track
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
              <div className="h-11 px-3.5 sm:px-4 border-b border-white/10 bg-[#0F131A] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Layers className="w-4 h-4 text-slate-300 shrink-0" />
                  <span className="text-xs font-semibold text-white truncate">
                    {current.brand} · {current.promo}
                  </span>
                </div>
                <span className="text-[11px] sm:text-xs font-mono-tabular text-slate-400 shrink-0">
                  {current.slug}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12">
                {/* Mobile Compact Metrics Strip */}
                <div className="sm:hidden px-3.5 py-2.5 border-b border-white/10 bg-[#10151D] flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] text-slate-400">Gross Volume</p>
                    <p className="text-sm font-semibold text-white font-mono-tabular">
                      {current.revenue}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-emerald-400">Published · Live Checkout</p>
                    <p className="text-[11px] text-slate-300 font-mono-tabular">
                      {current.orders} orders active
                    </p>
                  </div>
                </div>

                {/* Desktop Embedded Admin Rail */}
                <div className="hidden sm:flex sm:col-span-4 border-r border-white/10 p-4 flex-col justify-between bg-[#10151D]">
                  <div className="space-y-1.5">
                    <div className="px-3 py-2 rounded-lg bg-white text-[#0D1016] text-xs font-semibold">
                      Overview
                    </div>
                    <div className="px-3 py-2 rounded-lg text-slate-300 text-xs font-medium">
                      Catalog &amp; Variants
                    </div>
                    <div className="px-3 py-2 rounded-lg text-slate-300 text-xs font-medium">
                      Orders ({current.orders})
                    </div>
                    <div className="px-3 py-2 rounded-lg text-slate-300 text-xs font-medium">
                      Promos &amp; Subscribers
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
                <div className={`sm:col-span-8 p-3.5 sm:p-5 space-y-3.5 sm:space-y-4 ${theme.pageBg} ${theme.textPrimary}`}>
                  <div className={`pb-2.5 border-b ${theme.border} flex items-center justify-between`}>
                    <span className={`text-sm font-semibold ${theme.headingClass}`}>
                      {current.brand}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setShowcaseSurface((s) => (s === 'storefront' ? 'checkout' : 'storefront'))
                      }
                      className={`min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-semibold cursor-pointer ${theme.radiusButton}`}
                      style={{ backgroundColor: theme.defaultAccent, color: btnText }}
                    >
                      <ShoppingBag className="w-3 h-3" />
                      <span className="font-mono-tabular">Bag ({demoBagCount})</span>
                    </button>
                  </div>

                  {showcaseSurface === 'storefront' ? (
                    <>
                      <div className={`h-32 sm:h-36 ${theme.radiusCard} overflow-hidden relative border ${theme.border}`}>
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

                      <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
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
                                  className={`w-9 h-9 sm:w-7 sm:h-7 shrink-0 flex items-center justify-center ${theme.radiusButton} cursor-pointer`}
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
