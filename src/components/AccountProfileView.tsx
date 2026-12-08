import { useState } from 'react';
import { User } from 'firebase/auth';
import {
  Building2,
  Calendar,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  Hash,
  LayoutDashboard,
  Lock,
  Mail,
  MessageCircle,
  Receipt,
  ShieldCheck,
  Store,
  User as UserIcon,
} from 'lucide-react';
import { MerchantProfile, StoreData } from '../types/commerce';
import { getTimestampMillis } from '../lib/firestoreService';
import { CURRENCY_OPTIONS } from '../lib/storePresets';
import { BrandMark } from './BrandMark';
import {
  isEmailOtpVerifiedLocally,
  markEmailOtpVerified,
  sendEmailOtp,
  SendEmailOtpResponse,
  verifyEmailOtp,
} from '../lib/emailOtpClient';
import { EmailOtpPanel } from './EmailOtpPanel';

interface AccountProfileViewProps {
  merchant: MerchantProfile;
  user: User;
  stores: StoreData[];
  onOpenStorefront: (slug: string) => void;
  onOpenStoreAdmin: (storeId: string) => void;
}

function resolveRegistrationMs(merchant: MerchantProfile, user: User): number {
  const firestoreMs = getTimestampMillis(merchant.createdAt);
  if (firestoreMs > 0) return firestoreMs;
  if (user.metadata?.creationTime) {
    const parsed = Date.parse(user.metadata.creationTime);
    if (!Number.isNaN(parsed) && parsed > 0) return parsed;
  }
  return 0;
}

function formatDateLong(ms: number): string {
  if (!ms) return 'Recorded at signup';
  return new Date(ms).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function formatDateTime(ms: number): string {
  if (!ms) return 'Not available';
  return new Date(ms).toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function resolveSignInProvider(user: User): string {
  const providerId = user.providerData?.[0]?.providerId || '';
  if (providerId === 'google.com') return 'Google Account';
  if (providerId === 'apple.com') return 'Apple ID';
  if (providerId === 'password') return 'Email & Password';
  return 'Crecker Studio Auth';
}

export function AccountProfileView({
  merchant,
  user,
  stores,
  onOpenStorefront,
  onOpenStoreAdmin,
}: AccountProfileViewProps) {
  const [copiedKey, setCopiedKey] = useState<'email' | 'uid' | null>(null);
  const [otpChallenge, setOtpChallenge] = useState<SendEmailOtpResponse | null>(null);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [otpVerifiedNow, setOtpVerifiedNow] = useState(false);

  const registrationMs = resolveRegistrationMs(merchant, user);
  const updatedMs = getTimestampMillis(merchant.updatedAt);
  const lastSignInMs = user.metadata?.lastSignInTime
    ? Date.parse(user.metadata.lastSignInTime) || 0
    : 0;

  const currencyMeta = CURRENCY_OPTIONS.find((c) => c.code === merchant.defaultCurrency);
  const primaryAuthEmail = merchant.googleEmail || user.email || merchant.businessEmail;
  const verificationTargetEmail = (user.email || primaryAuthEmail || '').trim();
  const signInMethod = resolveSignInProvider(user);
  const providerId = user.providerData?.[0]?.providerId || '';
  const isEmailVerified = Boolean(
    user.emailVerified ||
      otpVerifiedNow ||
      isEmailOtpVerifiedLocally(user.uid, verificationTargetEmail) ||
      (providerId && providerId !== 'password')
  );

  const initials = (merchant.ownerName || 'CR')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const liveStoresCount = stores.filter((s) => s.published).length;

  const handleCopy = async (value: string, key: 'email' | 'uid') => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  const handleStartEmailOtp = async () => {
    if (!verificationTargetEmail) return;
    setOtpError('');
    setOtpSending(true);
    try {
      const challenge = await sendEmailOtp({
        email: verificationTargetEmail,
        brandName: 'Crecker Studio',
        purpose: 'verify_email',
      });
      setOtpChallenge(challenge);
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : 'Unable to send OTP verification code.');
    } finally {
      setOtpSending(false);
    }
  };

  const handleConfirmEmailOtp = async (otp: string) => {
    if (!otpChallenge || !verificationTargetEmail) return;
    setOtpError('');
    setOtpVerifying(true);
    try {
      await verifyEmailOtp({
        email: verificationTargetEmail,
        otp,
        challengeToken: otpChallenge.challengeToken,
      });
      markEmailOtpVerified(user.uid, verificationTargetEmail);
      setOtpVerifiedNow(true);
      setOtpChallenge(null);
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : 'OTP verification failed.');
    } finally {
      setOtpVerifying(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Read-Only Merchant Identity Hero Card */}
      <section className="bg-[#0D1016] text-white rounded-2xl p-5 sm:p-7 border border-white/10 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-amber-400 text-[#0D1016] font-bold text-lg sm:text-xl flex items-center justify-center shrink-0 shadow-sm">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-white truncate">
                  {merchant.ownerName}
                </h2>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-white/10 text-slate-200 border border-white/15">
                  <Lock className="w-3 h-3 text-amber-300" />
                  <span>Read-Only Profile</span>
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 truncate mt-1">
                {merchant.businessEmail}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-amber-300" />
                  <span>Registered {formatDateLong(registrationMs)}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{merchant.onboardingCompleted ? 'Verified Merchant' : 'Setup Pending'}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:w-auto shrink-0">
            <div className="rounded-xl bg-white/[0.06] border border-white/10 px-4 py-3 text-left">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">Storefronts</p>
              <p className="text-lg font-semibold font-mono-tabular text-white mt-0.5">
                {stores.length}
              </p>
            </div>
            <div className="rounded-xl bg-white/[0.06] border border-white/10 px-4 py-3 text-left">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">Live</p>
              <p className="text-lg font-semibold font-mono-tabular text-emerald-400 mt-0.5">
                {liveStoresCount}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Two-Column Read-Only Reference Details */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Business Details Card */}
        <section className="bg-white border border-[#E4E2DC] rounded-2xl p-5 sm:p-6 shadow-xs space-y-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EFECE6]">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#F6F5F1] border border-[#E4E2DC] flex items-center justify-center text-[#121417]">
                <Building2 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#121417]">Business Details</h3>
                <p className="text-[11px] text-[#64686E]">Current merchant profile reference</p>
              </div>
            </div>
            <span className="text-[11px] font-medium text-[#64686E] bg-[#F6F5F1] border border-[#E4E2DC] px-2.5 py-1 rounded-lg">
              Reference Only
            </span>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] p-3.5">
              <dt className="flex items-center gap-1.5 text-[11px] font-medium text-[#64686E]">
                <UserIcon className="w-3.5 h-3.5 text-[#7B7F86]" />
                <span>Owner / Contact Name</span>
              </dt>
              <dd className="text-sm font-semibold text-[#121417] mt-1 break-words">
                {merchant.ownerName || 'Not provided'}
              </dd>
            </div>

            <div className="rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] p-3.5">
              <dt className="flex items-center gap-1.5 text-[11px] font-medium text-[#64686E]">
                <Store className="w-3.5 h-3.5 text-[#7B7F86]" />
                <span>Primary Business Niche</span>
              </dt>
              <dd className="text-sm font-semibold text-[#121417] mt-1 break-words">
                {merchant.primaryNiche || 'General Retail'}
              </dd>
            </div>

            <div className="rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] p-3.5">
              <dt className="flex items-center gap-1.5 text-[11px] font-medium text-[#64686E]">
                <Globe className="w-3.5 h-3.5 text-[#7B7F86]" />
                <span>Country / Region</span>
              </dt>
              <dd className="text-sm font-semibold text-[#121417] mt-1 break-words">
                {merchant.country || 'Not provided'}
              </dd>
            </div>

            <div className="rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] p-3.5">
              <dt className="flex items-center gap-1.5 text-[11px] font-medium text-[#64686E]">
                <Receipt className="w-3.5 h-3.5 text-[#7B7F86]" />
                <span>Default Store Currency</span>
              </dt>
              <dd className="text-sm font-semibold text-[#121417] mt-1 font-mono-tabular">
                {currencyMeta ? currencyMeta.label : merchant.defaultCurrency}
              </dd>
            </div>

            <div className="sm:col-span-2 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] p-3.5">
              <dt className="flex items-center gap-1.5 text-[11px] font-medium text-[#64686E]">
                <MessageCircle className="w-3.5 h-3.5 text-[#7B7F86]" />
                <span>WhatsApp Business Phone</span>
              </dt>
              <dd className="text-sm font-semibold text-[#121417] mt-1 font-mono-tabular break-all">
                {merchant.whatsappPhone || 'Not provided'}
              </dd>
            </div>
          </dl>
        </section>

        {/* Email & Registration Card */}
        <section className="bg-white border border-[#E4E2DC] rounded-2xl p-5 sm:p-6 shadow-xs space-y-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EFECE6]">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#F6F5F1] border border-[#E4E2DC] flex items-center justify-center text-[#121417]">
                <Mail className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#121417]">Email & Registration</h3>
                <p className="text-[11px] text-[#64686E]">Verified contact and account timestamps</p>
              </div>
            </div>
            <span className="text-[11px] font-medium text-[#64686E] bg-[#F6F5F1] border border-[#E4E2DC] px-2.5 py-1 rounded-lg">
              {signInMethod}
            </span>
          </div>

          <dl className="space-y-3.5">
            <div className="rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] p-3.5 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <dt className="flex items-center gap-1.5 text-[11px] font-medium text-[#64686E]">
                  <Mail className="w-3.5 h-3.5 text-[#7B7F86]" />
                  <span>Business Contact Email</span>
                </dt>
                <dd className="text-sm font-semibold text-[#121417] mt-1 break-all">
                  {merchant.businessEmail || 'Not provided'}
                </dd>
              </div>
              {merchant.businessEmail && (
                <button
                  type="button"
                  onClick={() => void handleCopy(merchant.businessEmail, 'email')}
                  aria-label="Copy business email"
                  className="shrink-0 min-h-[32px] px-2.5 py-1 rounded-lg bg-white border border-[#E4E2DC] hover:bg-[#F6F5F1] text-[11px] font-medium text-[#121417] inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedKey === 'email' ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3 text-[#64686E]" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] p-3.5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <dt className="flex items-center gap-1.5 text-[11px] font-medium text-[#64686E]">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#7B7F86]" />
                    <span>Sign-In Account Email</span>
                  </dt>
                  <dd className="text-sm font-semibold text-[#121417] mt-1 break-all">
                    {primaryAuthEmail || 'Not available'}
                  </dd>
                </div>

                {verificationTargetEmail && (
                  <div className="flex items-center gap-2 shrink-0">
                    {isEmailVerified ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/12 border border-emerald-500/25 text-emerald-700 text-[11px] font-semibold">
                        <Check className="w-3 h-3" />
                        <span>OTP Verified</span>
                      </span>
                    ) : (
                      !otpChallenge && (
                        <button
                          type="button"
                          onClick={() => void handleStartEmailOtp()}
                          disabled={otpSending}
                          className="min-h-[32px] px-3 py-1 rounded-lg bg-[#0D1016] text-white hover:bg-[#1C222E] disabled:opacity-60 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Mail className="w-3 h-3 text-amber-300" />
                          <span>{otpSending ? 'Sending OTP...' : 'Verify via OTP'}</span>
                        </button>
                      )
                    )}
                  </div>
                )}
              </div>

              {!otpChallenge && otpError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2 leading-relaxed">
                  {otpError}
                </p>
              )}

              {otpChallenge && !isEmailVerified && (
                <div className="pt-2 border-t border-[#E6E3DA]">
                  <EmailOtpPanel
                    email={verificationTargetEmail}
                    challenge={otpChallenge}
                    verifying={otpVerifying}
                    resending={otpSending}
                    error={otpError}
                    submitLabel="Confirm Email OTP"
                    backLabel="Cancel"
                    onVerify={handleConfirmEmailOtp}
                    onResend={handleStartEmailOtp}
                    onBack={() => {
                      setOtpChallenge(null);
                      setOtpError('');
                    }}
                    onClearError={() => setOtpError('')}
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] p-3.5">
                <dt className="flex items-center gap-1.5 text-[11px] font-medium text-[#64686E]">
                  <Calendar className="w-3.5 h-3.5 text-[#7B7F86]" />
                  <span>Registration Date</span>
                </dt>
                <dd className="text-xs sm:text-sm font-semibold text-[#121417] mt-1 font-mono-tabular">
                  {formatDateTime(registrationMs)}
                </dd>
              </div>

              <div className="rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] p-3.5">
                <dt className="flex items-center gap-1.5 text-[11px] font-medium text-[#64686E]">
                  <Clock className="w-3.5 h-3.5 text-[#7B7F86]" />
                  <span>Last Profile Update</span>
                </dt>
                <dd className="text-xs sm:text-sm font-semibold text-[#121417] mt-1 font-mono-tabular">
                  {updatedMs ? formatDateTime(updatedMs) : formatDateTime(lastSignInMs)}
                </dd>
              </div>
            </div>

            <div className="rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] p-3.5 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <dt className="flex items-center gap-1.5 text-[11px] font-medium text-[#64686E]">
                  <Hash className="w-3.5 h-3.5 text-[#7B7F86]" />
                  <span>Merchant Account ID</span>
                </dt>
                <dd className="text-xs font-mono-tabular text-[#52565C] mt-1 break-all">
                  {merchant.uid}
                </dd>
              </div>
              <button
                type="button"
                onClick={() => void handleCopy(merchant.uid, 'uid')}
                aria-label="Copy merchant account ID"
                className="shrink-0 min-h-[32px] px-2.5 py-1 rounded-lg bg-white border border-[#E4E2DC] hover:bg-[#F6F5F1] text-[11px] font-medium text-[#121417] inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedKey === 'uid' ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-600" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3 text-[#64686E]" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </dl>
        </section>
      </div>

      {/* Associated Storefronts Summary Reference */}
      <section className="bg-white border border-[#E4E2DC] rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#121417]">Registered Storefronts</h3>
            <p className="text-[11px] text-[#64686E]">
              Active brands linked to your merchant account
            </p>
          </div>
          <span className="text-xs font-mono-tabular text-[#52565C]">
            {stores.length} {stores.length === 1 ? 'store' : 'stores'}
          </span>
        </div>

        {stores.length === 0 ? (
          <div className="rounded-xl bg-[#FAF9F6] border border-dashed border-[#DFDCD4] p-6 text-center text-xs text-[#64686E]">
            No storefronts created under this account yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {stores.map((store) => (
              <div
                key={store.id}
                className="rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] p-3.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <BrandMark
                    logoType={store.logoType}
                    logoIcon={store.logoIcon}
                    logoUrl={store.logoUrl}
                    accentColor={store.accentColor}
                    brandName={store.brandName}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-semibold text-[#121417] truncate">
                        {store.brandName}
                      </p>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                          store.published
                            ? 'bg-emerald-500/15 text-emerald-700'
                            : 'bg-amber-500/15 text-amber-700'
                        }`}
                      >
                        {store.published ? 'Live' : 'Paused'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#64686E] truncate mt-0.5 font-mono-tabular">
                      /store/{store.slug} · {store.currency} · {store.stylePreset}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenStoreAdmin(store.id)}
                    title="Open Store Admin"
                    className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white border border-[#E4E2DC] hover:bg-[#F6F5F1] text-[11px] font-medium text-[#121417] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <LayoutDashboard className="w-3 h-3" />
                    <span className="hidden sm:inline">Admin</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenStorefront(store.slug)}
                    title="Open Live Storefront"
                    className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg bg-[#0D1016] text-white hover:bg-[#1C222E] cursor-pointer"
                    aria-label={`Open ${store.brandName} storefront`}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
