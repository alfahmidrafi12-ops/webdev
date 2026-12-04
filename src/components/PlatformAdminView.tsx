import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Ban,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Lock,
  Mail,
  Palette,
  PauseCircle,
  PlayCircle,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Store,
  Unlock,
  Users,
} from 'lucide-react';
import {
  adminSetStorePublished,
  emailToSuspensionKey,
  getTimestampMillis,
  isPlatformAdminEmail,
  subscribeToAllMerchants,
  subscribeToAllStoresForAdmin,
  subscribeToSuspendedEmails,
  subscribeToSuspendedUsers,
  suspendAccountOrGoogleEmail,
  unsuspendAccount,
} from '../lib/firestoreService';
import { formatAppError } from '../lib/firebase';
import {
  MerchantProfile,
  StoreData,
  SuspendedEmailRecord,
  SuspendedUserRecord,
} from '../types/commerce';
import { getDevTabStoreUrl } from './ShareDomainModal';

interface PlatformAdminViewProps {
  adminUid: string;
  adminEmail: string;
  ownerSessionMode?: 'env' | 'claimed';
  onLockOwnerSession?: () => void;
  onRefreshOwnerToken?: (token: string, mode: 'env' | 'claimed') => void;
  onOpenStorefront: (slug: string) => void;
}

type OwnerTab = 'overview' | 'accounts' | 'stores' | 'security';
type StoreStatusFilter = 'all' | 'live' | 'paused';

export function PlatformAdminView({
  adminUid,
  adminEmail,
  ownerSessionMode = 'env',
  onLockOwnerSession,
  onRefreshOwnerToken,
  onOpenStorefront,
}: PlatformAdminViewProps) {
  const [activeTab, setActiveTab] = useState<OwnerTab>('overview');
  const [storeFilter, setStoreFilter] = useState<StoreStatusFilter>('all');

  const [merchants, setMerchants] = useState<MerchantProfile[]>([]);
  const [allStores, setAllStores] = useState<StoreData[]>([]);
  const [suspendedUsers, setSuspendedUsers] = useState<SuspendedUserRecord[]>([]);
  const [suspendedEmails, setSuspendedEmails] = useState<SuspendedEmailRecord[]>([]);

  const [emailInput, setEmailInput] = useState('');
  const [uidInput, setUidInput] = useState('');
  const [reasonInput, setReasonInput] = useState('Policy violation or restricted account activity');
  const [pauseOwnedStores, setPauseOwnedStores] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Security passcode rotation state (active when mode === 'claimed')
  const [currentPassInput, setCurrentPassInput] = useState('');
  const [nextPassInput, setNextPassInput] = useState('');
  const [rotatingPass, setRotatingPass] = useState(false);

  useEffect(() => {
    const unsubMerchants = subscribeToAllMerchants(setMerchants);
    const unsubStores = subscribeToAllStoresForAdmin(setAllStores);
    const unsubUsers = subscribeToSuspendedUsers(setSuspendedUsers);
    const unsubEmails = subscribeToSuspendedEmails(setSuspendedEmails);
    return () => {
      unsubMerchants();
      unsubStores();
      unsubUsers();
      unsubEmails();
    };
  }, []);

  const suspendedUserMap = useMemo(() => {
    const map = new Map<string, SuspendedUserRecord>();
    suspendedUsers.forEach((rec) => map.set(rec.uid, rec));
    return map;
  }, [suspendedUsers]);

  const suspendedEmailMap = useMemo(() => {
    const map = new Map<string, SuspendedEmailRecord>();
    suspendedEmails.forEach((rec) => map.set(rec.email.toLowerCase(), rec));
    return map;
  }, [suspendedEmails]);

  const storeCountByOwner = useMemo(() => {
    const map = new Map<string, number>();
    allStores.forEach((st) => {
      map.set(st.ownerId, (map.get(st.ownerId) || 0) + 1);
    });
    return map;
  }, [allStores]);

  const merchantByUid = useMemo(() => {
    const map = new Map<string, MerchantProfile>();
    merchants.forEach((m) => map.set(m.uid, m));
    return map;
  }, [merchants]);

  const filteredMerchants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return merchants;
    return merchants.filter(
      (m) =>
        m.ownerName.toLowerCase().includes(q) ||
        m.businessEmail.toLowerCase().includes(q) ||
        (m.googleEmail || '').toLowerCase().includes(q) ||
        m.uid.toLowerCase().includes(q)
    );
  }, [merchants, searchQuery]);

  const filteredStores = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allStores.filter((st) => {
      if (storeFilter === 'live' && !st.published) return false;
      if (storeFilter === 'paused' && st.published) return false;
      if (!q) return true;
      const owner = merchantByUid.get(st.ownerId);
      return (
        st.brandName.toLowerCase().includes(q) ||
        st.slug.toLowerCase().includes(q) ||
        st.stylePreset.toLowerCase().includes(q) ||
        st.ownerId.toLowerCase().includes(q) ||
        (owner?.googleEmail || '').toLowerCase().includes(q) ||
        (owner?.businessEmail || '').toLowerCase().includes(q)
      );
    });
  }, [allStores, merchantByUid, searchQuery, storeFilter]);

  const analytics = useMemo(() => {
    const liveStores = allStores.filter((s) => s.published).length;
    const pausedStores = allStores.length - liveStores;
    const styleCounts = new Map<string, number>();
    const fontCounts = new Map<string, number>();
    const currencyCounts = new Map<string, number>();

    allStores.forEach((st) => {
      styleCounts.set(st.stylePreset, (styleCounts.get(st.stylePreset) || 0) + 1);
      const fontName = st.fontPair || 'Preset Default';
      fontCounts.set(fontName, (fontCounts.get(fontName) || 0) + 1);
      currencyCounts.set(st.currency, (currencyCounts.get(st.currency) || 0) + 1);
    });

    const activeMerchants = merchants.filter((m) => {
      const gEmail = (m.googleEmail || m.businessEmail || '').trim().toLowerCase();
      return !suspendedUserMap.has(m.uid) && !(gEmail && suspendedEmailMap.has(gEmail));
    }).length;

    return {
      liveStores,
      pausedStores,
      activeMerchants,
      styleBreakdown: Array.from(styleCounts.entries()).sort((a, b) => b[1] - a[1]),
      fontBreakdown: Array.from(fontCounts.entries()).sort((a, b) => b[1] - a[1]),
      currencyBreakdown: Array.from(currencyCounts.entries()).sort((a, b) => b[1] - a[1]),
    };
  }, [allStores, merchants, suspendedUserMap, suspendedEmailMap]);

  const handleManualSuspend = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const cleanEmail = emailInput.trim().toLowerCase();
    let cleanUid = uidInput.trim();

    if (!cleanUid && cleanEmail) {
      const matched = merchants.find(
        (m) =>
          (m.googleEmail || '').toLowerCase() === cleanEmail ||
          m.businessEmail.toLowerCase() === cleanEmail
      );
      if (matched) {
        cleanUid = matched.uid;
      }
    }

    setBusyKey('manual');
    try {
      await suspendAccountOrGoogleEmail({
        targetUid: cleanUid || undefined,
        targetEmail: cleanEmail || undefined,
        reason: reasonInput,
        adminUid,
        adminEmail,
        pauseOwnedStores,
      });
      setEmailInput('');
      setUidInput('');
      setFeedback({
        type: 'ok',
        text: `Suspended ${cleanEmail || cleanUid}. Access and database writes are blocked immediately.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: formatAppError(err, 'Unable to suspend account.'),
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleSuspendMerchant = async (m: MerchantProfile) => {
    setFeedback(null);
    setBusyKey(`suspend-${m.uid}`);
    try {
      const primaryGoogleEmail = (m.googleEmail || m.businessEmail || '').trim().toLowerCase();
      await suspendAccountOrGoogleEmail({
        targetUid: m.uid,
        targetEmail: primaryGoogleEmail || undefined,
        reason: reasonInput.trim() || 'Suspended by platform administrator.',
        adminUid,
        adminEmail,
        pauseOwnedStores,
      });
      setFeedback({
        type: 'ok',
        text: `${m.ownerName} (${primaryGoogleEmail || m.uid}) has been suspended.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: formatAppError(err, 'Could not suspend merchant account.'),
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleReactivateMerchant = async (m: MerchantProfile) => {
    setFeedback(null);
    setBusyKey(`unsuspend-${m.uid}`);
    try {
      const candidateEmails = [m.googleEmail, m.businessEmail].filter(
        (v): v is string => Boolean(v && v.includes('@'))
      );
      await unsuspendAccount({
        uid: m.uid,
        emails: candidateEmails,
      });
      setFeedback({
        type: 'ok',
        text: `${m.ownerName} has been reactivated and can sign in again.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: formatAppError(err, 'Could not reactivate account.'),
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleUnblockEmailRecord = async (rec: SuspendedEmailRecord) => {
    setFeedback(null);
    setBusyKey(`email-${rec.id}`);
    try {
      const matched = merchants.find(
        (m) =>
          (m.googleEmail || '').toLowerCase() === rec.email.toLowerCase() ||
          m.businessEmail.toLowerCase() === rec.email.toLowerCase()
      );
      await unsuspendAccount({
        emailKey: rec.id,
        uid: matched?.uid,
      });
      setFeedback({
        type: 'ok',
        text: `Unblocked Google account ${rec.email}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: formatAppError(err, 'Could not unblock Google email.'),
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleStore = async (st: StoreData) => {
    setFeedback(null);
    setBusyKey(`store-${st.id}`);
    try {
      await adminSetStorePublished(st.id, !st.published);
      setFeedback({
        type: 'ok',
        text: `${st.brandName} is now ${!st.published ? 'Live' : 'Paused'}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: formatAppError(err, 'Unable to update store status.'),
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleRotatePasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (nextPassInput.trim().length < 6) {
      setFeedback({ type: 'err', text: 'New passcode must be at least 6 characters.' });
      return;
    }
    setRotatingPass(true);
    try {
      const resp = await fetch('/api/owner-access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'rotate',
          passcode: currentPassInput.trim(),
          newPasscode: nextPassInput.trim(),
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        token?: string;
        mode?: 'env' | 'claimed';
        error?: string;
      };
      if (!resp.ok || !data.ok || !data.token) {
        setFeedback({ type: 'err', text: data.error || 'Could not rotate passcode.' });
        return;
      }
      onRefreshOwnerToken?.(data.token, data.mode === 'claimed' ? 'claimed' : 'env');
      setCurrentPassInput('');
      setNextPassInput('');
      setFeedback({ type: 'ok', text: 'Owner passcode rotated and session token refreshed.' });
    } catch {
      setFeedback({ type: 'err', text: 'Network error while updating passcode.' });
    } finally {
      setRotatingPass(false);
    }
  };

  const formatDateLabel = (ts: unknown) => {
    const ms = getTimestampMillis(ts);
    if (!ms) return 'Just now';
    return new Date(ms).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Full App Owner Console Header */}
      <section className="bg-[#0D1016] text-white rounded-2xl p-6 border border-white/10 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-amber-300 font-medium mb-1.5">
              <ShieldCheck className="w-4 h-4" />
              <span>Full App Owner Console · {adminEmail}</span>
              <span className="px-2 py-0.5 rounded bg-white/10 text-[10px] font-mono-tabular text-slate-200">
                Ctrl + Shift + A
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
              Crecker Studio Master Command Center
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              Full platform oversight across every merchant workspace, live storefront, theme telemetry, and Google account suspension.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onLockOwnerSession && (
              <button
                type="button"
                onClick={onLockOwnerSession}
                className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5 text-amber-300" />
                <span>Lock Console</span>
              </button>
            )}
          </div>
        </div>

        {/* KPI Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-white/[0.06] border border-white/10 rounded-xl px-4 py-3">
            <p className="text-[11px] text-slate-400">Merchants</p>
            <p className="text-lg font-semibold font-mono-tabular mt-0.5">{merchants.length}</p>
          </div>
          <div className="bg-white/[0.06] border border-white/10 rounded-xl px-4 py-3">
            <p className="text-[11px] text-slate-400">Active Accounts</p>
            <p className="text-lg font-semibold font-mono-tabular text-emerald-300 mt-0.5">
              {analytics.activeMerchants}
            </p>
          </div>
          <div className="bg-white/[0.06] border border-white/10 rounded-xl px-4 py-3">
            <p className="text-[11px] text-slate-400">Live Stores</p>
            <p className="text-lg font-semibold font-mono-tabular text-emerald-300 mt-0.5">
              {analytics.liveStores}
            </p>
          </div>
          <div className="bg-white/[0.06] border border-white/10 rounded-xl px-4 py-3">
            <p className="text-[11px] text-slate-400">Paused Stores</p>
            <p className="text-lg font-semibold font-mono-tabular text-amber-300 mt-0.5">
              {analytics.pausedStores}
            </p>
          </div>
          <div className="bg-white/[0.06] border border-white/10 rounded-xl px-4 py-3">
            <p className="text-[11px] text-slate-400">Suspended UIDs</p>
            <p className="text-lg font-semibold font-mono-tabular text-rose-300 mt-0.5">
              {suspendedUsers.length}
            </p>
          </div>
          <div className="bg-white/[0.06] border border-white/10 rounded-xl px-4 py-3">
            <p className="text-[11px] text-slate-400">Blocked Google</p>
            <p className="text-lg font-semibold font-mono-tabular text-rose-300 mt-0.5">
              {suspendedEmails.length}
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/10">
          {(
            [
              { id: 'overview', label: 'Overview & Ecosystem', icon: Activity },
              { id: 'accounts', label: `Accounts (${merchants.length})`, icon: Users },
              { id: 'stores', label: `Storefronts (${allStores.length})`, icon: Store },
              { id: 'security', label: 'Owner Security', icon: KeyRound },
            ] as Array<{ id: OwnerTab; label: string; icon: typeof Activity }>
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[38px] inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-400 text-[#0D1016]'
                    : 'bg-white/[0.06] text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 text-xs font-medium flex items-center gap-2 border ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {(activeTab === 'accounts' || activeTab === 'stores') && (
        <div className="relative">
          <Search className="w-4 h-4 text-[#64686E] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search merchants by name, Google email, UID, theme, or store slug..."
            className="w-full min-h-[44px] pl-10 pr-4 py-2 text-xs sm:text-sm bg-white border border-[#E4E2DC] rounded-xl focus:outline-none focus:border-[#0D1016]"
          />
        </div>
      )}

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Theme Popularity */}
            <div className="bg-white border border-[#E4E2DC] rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-[#121417]" />
                <h3 className="text-sm font-semibold text-[#121417]">Style Presets Across Platform</h3>
              </div>
              {analytics.styleBreakdown.length === 0 ? (
                <p className="text-xs text-[#64686E]">No storefronts created yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {analytics.styleBreakdown.map(([style, count]) => {
                    const pct = allStores.length ? Math.round((count / allStores.length) * 100) : 0;
                    return (
                      <div key={style} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-[#121417]">{style}</span>
                          <span className="font-mono-tabular text-[#64686E]">
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[#F1EFE9] overflow-hidden">
                          <div
                            className="h-full bg-[#0D1016] rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Typography Pairings */}
            <div className="bg-white border border-[#E4E2DC] rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#121417]" />
                <h3 className="text-sm font-semibold text-[#121417]">Typography Pairings</h3>
              </div>
              {analytics.fontBreakdown.length === 0 ? (
                <p className="text-xs text-[#64686E]">No storefronts created yet.</p>
              ) : (
                <div className="space-y-2">
                  {analytics.fontBreakdown.map(([font, count]) => (
                    <div
                      key={font}
                      className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#ECEAE4] text-xs"
                    >
                      <span className="font-medium text-[#121417]">{font}</span>
                      <span className="font-mono-tabular text-[#64686E]">{count} stores</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Regional Currencies */}
            <div className="bg-white border border-[#E4E2DC] rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Store className="w-4 h-4 text-[#121417]" />
                <h3 className="text-sm font-semibold text-[#121417]">Currencies &amp; Quick Jump</h3>
              </div>
              <div className="flex flex-wrap gap-2">
                {analytics.currencyBreakdown.map(([currency, count]) => (
                  <div
                    key={currency}
                    className="px-3 py-1.5 rounded-xl bg-[#FAF9F6] border border-[#E4E2DC] text-xs font-mono-tabular"
                  >
                    <span className="font-semibold text-[#121417]">{currency}</span> · {count}
                  </div>
                ))}
              </div>
              <div className="pt-2 border-t border-[#ECEAE4] flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('accounts')}
                  className="px-3 py-2 rounded-xl bg-[#0D1016] text-white text-xs font-semibold hover:bg-[#1C222E] cursor-pointer"
                >
                  Manage Accounts
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('stores')}
                  className="px-3 py-2 rounded-xl border border-[#E4E2DC] text-[#121417] text-xs font-semibold hover:bg-[#FAF9F6] cursor-pointer"
                >
                  Moderate Storefronts
                </button>
              </div>
            </div>
          </div>

          {/* Latest Storefronts Snapshot */}
          <section className="bg-white border border-[#E4E2DC] rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E4E2DC] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#121417]">Recent Platform Storefronts</h3>
              <button
                type="button"
                onClick={() => setActiveTab('stores')}
                className="text-xs font-semibold text-[#0D1016] hover:underline cursor-pointer"
              >
                View all ({allStores.length})
              </button>
            </div>
            <div className="divide-y divide-[#ECEAE4]">
              {allStores.slice(0, 6).map((st) => {
                const owner = merchantByUid.get(st.ownerId);
                return (
                  <div
                    key={st.id}
                    className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#121417] truncate">
                          {st.brandName}
                        </span>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-semibold rounded-md ${
                            st.published
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {st.published ? 'Live' : 'Paused'}
                        </span>
                      </div>
                      <p className="text-xs text-[#64686E] truncate">
                        /{st.slug} · {st.stylePreset}
                        {st.fontPair ? ` · ${st.fontPair}` : ''}
                        {st.heroLayout ? ` · ${st.heroLayout}` : ''} ·{' '}
                        {owner?.googleEmail || owner?.businessEmail || st.ownerId}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={getDevTabStoreUrl(st.slug)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => {
                          if (window.self === window.top) return;
                          e.preventDefault();
                          onOpenStorefront(st.slug);
                        }}
                        className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-[#121417] bg-[#F6F5F1] hover:bg-[#ECE9E0] rounded-xl"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open</span>
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {activeTab === 'accounts' && (
        <div className="space-y-6">
          {/* Quick Suspend Any Google Account / UID */}
          <section className="bg-white border border-[#E4E2DC] rounded-2xl p-6 shadow-xs">
            <div className="flex items-center gap-2.5 mb-4">
              <Ban className="w-4 h-4 text-rose-600" />
              <h3 className="text-sm font-semibold text-[#121417]">
                Suspend Any Google Account or User ID
              </h3>
            </div>

            <form onSubmit={handleManualSuspend} className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-4">
                <label className="block text-[11px] font-medium text-[#64686E] mb-1">
                  Google Account Email
                </label>
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="user@gmail.com"
                  className="w-full min-h-[42px] px-3.5 py-2 text-xs bg-[#F9F8F5] border border-[#E4E2DC] rounded-xl focus:outline-none focus:border-[#0D1016]"
                />
              </div>

              <div className="md:col-span-3">
                <label className="block text-[11px] font-medium text-[#64686E] mb-1">
                  User UID (optional)
                </label>
                <input
                  type="text"
                  value={uidInput}
                  onChange={(e) => setUidInput(e.target.value)}
                  placeholder="Auto-matched if registered"
                  className="w-full min-h-[42px] px-3.5 py-2 text-xs font-mono-tabular bg-[#F9F8F5] border border-[#E4E2DC] rounded-xl focus:outline-none focus:border-[#0D1016]"
                />
              </div>

              <div className="md:col-span-3">
                <label className="block text-[11px] font-medium text-[#64686E] mb-1">
                  Suspension Reason
                </label>
                <input
                  type="text"
                  value={reasonInput}
                  onChange={(e) => setReasonInput(e.target.value)}
                  maxLength={300}
                  required
                  placeholder="Reason shown to user"
                  className="w-full min-h-[42px] px-3.5 py-2 text-xs bg-[#F9F8F5] border border-[#E4E2DC] rounded-xl focus:outline-none focus:border-[#0D1016]"
                />
              </div>

              <div className="md:col-span-2 flex items-end">
                <button
                  type="submit"
                  disabled={busyKey === 'manual'}
                  className="w-full min-h-[42px] px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                >
                  {busyKey === 'manual' ? 'Suspending...' : 'Suspend Account'}
                </button>
              </div>
            </form>

            <label className="mt-3 inline-flex items-center gap-2 text-xs text-[#52565C] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={pauseOwnedStores}
                onChange={(e) => setPauseOwnedStores(e.target.checked)}
                className="rounded border-slate-300 text-[#0D1016] focus:ring-0"
              />
              <span>Automatically pause all live storefronts owned by the suspended account</span>
            </label>
          </section>

          {/* Registered Accounts Directory */}
          <section className="bg-white border border-[#E4E2DC] rounded-2xl overflow-hidden shadow-xs">
            <div className="px-6 py-4 border-b border-[#E4E2DC] flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#121417]" />
                <h3 className="text-sm font-semibold text-[#121417]">
                  Registered Accounts ({filteredMerchants.length})
                </h3>
              </div>
            </div>

            {filteredMerchants.length === 0 ? (
              <p className="p-8 text-xs text-center text-[#64686E]">
                No registered merchant accounts match your search.
              </p>
            ) : (
              <div className="divide-y divide-[#ECEAE4]">
                {filteredMerchants.map((m) => {
                  const gEmail = (m.googleEmail || m.businessEmail || '').trim().toLowerCase();
                  const isSelfAdmin = m.uid === adminUid || isPlatformAdminEmail(gEmail);
                  const uidRec = suspendedUserMap.get(m.uid);
                  const emailRec = gEmail ? suspendedEmailMap.get(gEmail) : undefined;
                  const isSuspended = Boolean(uidRec || emailRec);
                  const suspReason = uidRec?.reason || emailRec?.reason || '';
                  const storeTotal = storeCountByOwner.get(m.uid) || 0;
                  const isBusy =
                    busyKey === `suspend-${m.uid}` || busyKey === `unsuspend-${m.uid}`;

                  return (
                    <div
                      key={m.uid}
                      className="p-4 sm:px-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4 hover:bg-[#FAF9F6] transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[#121417] truncate">
                            {m.ownerName}
                          </span>
                          {isSelfAdmin ? (
                            <span className="px-2 py-0.5 text-[10px] font-semibold bg-[#0D1016] text-white rounded-md">
                              Main Admin
                            </span>
                          ) : isSuspended ? (
                            <span className="px-2 py-0.5 text-[10px] font-semibold bg-rose-100 text-rose-800 rounded-md">
                              Suspended
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 text-[10px] font-semibold bg-emerald-100 text-emerald-800 rounded-md">
                              Active
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#52565C]">
                          <span>Google: {m.googleEmail || m.businessEmail}</span>
                          {m.googleEmail && m.businessEmail && m.googleEmail !== m.businessEmail && (
                            <span>Business: {m.businessEmail}</span>
                          )}
                          <span>
                            {storeTotal} {storeTotal === 1 ? 'store' : 'stores'}
                          </span>
                          <span className="font-mono-tabular text-[11px] text-[#7B7F86]">
                            UID: {m.uid}
                          </span>
                        </div>

                        {isSuspended && suspReason && (
                          <p className="text-xs text-rose-700 font-medium">
                            Reason: {suspReason}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {!isSelfAdmin && (
                          isSuspended ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleReactivateMerchant(m)}
                              className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl disabled:opacity-50 transition-colors cursor-pointer"
                            >
                              <Unlock className="w-3.5 h-3.5" />
                              <span>{isBusy ? 'Updating...' : 'Reactivate'}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSuspendMerchant(m)}
                              className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl disabled:opacity-50 transition-colors cursor-pointer"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              <span>{isBusy ? 'Suspending...' : 'Suspend'}</span>
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Suspended Google Accounts List */}
          <section className="bg-white border border-[#E4E2DC] rounded-2xl overflow-hidden shadow-xs">
            <div className="px-6 py-4 border-b border-[#E4E2DC] flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-rose-600" />
                <h3 className="text-sm font-semibold text-[#121417]">
                  Suspended Google Accounts ({suspendedEmails.length})
                </h3>
              </div>
            </div>

            {suspendedEmails.length === 0 ? (
              <p className="p-6 text-xs text-center text-[#64686E]">
                No Google accounts are currently suspended.
              </p>
            ) : (
              <div className="divide-y divide-[#ECEAE4]">
                {suspendedEmails.map((rec) => {
                  const isBusy = busyKey === `email-${rec.id}`;
                  return (
                    <div
                      key={rec.id || emailToSuspensionKey(rec.email)}
                      className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#121417] truncate">
                          {rec.email}
                        </p>
                        <p className="text-xs text-[#64686E] mt-0.5">
                          {rec.reason} · Updated {formatDateLabel(rec.updatedAt)}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleUnblockEmailRecord(rec)}
                        className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl disabled:opacity-50 transition-colors cursor-pointer shrink-0"
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        <span>{isBusy ? 'Removing...' : 'Remove Suspension'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {activeTab === 'stores' && (
        <section className="bg-white border border-[#E4E2DC] rounded-2xl overflow-hidden shadow-xs">
          <div className="px-6 py-4 border-b border-[#E4E2DC] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Store className="w-4 h-4 text-[#121417]" />
              <h3 className="text-sm font-semibold text-[#121417]">
                All Platform Storefronts ({filteredStores.length})
              </h3>
            </div>
            <div className="flex items-center gap-1.5">
              {(['all', 'live', 'paused'] as StoreStatusFilter[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setStoreFilter(f)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                    storeFilter === f
                      ? 'bg-[#0D1016] text-white'
                      : 'bg-[#F6F5F1] text-[#64686E] hover:text-[#121417]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {filteredStores.length === 0 ? (
            <p className="p-6 text-xs text-center text-[#64686E]">
              No storefronts match your filter.
            </p>
          ) : (
            <div className="divide-y divide-[#ECEAE4]">
              {filteredStores.map((st) => {
                const owner = merchantByUid.get(st.ownerId);
                const isBusy = busyKey === `store-${st.id}`;
                return (
                  <div
                    key={st.id}
                    className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[#121417] truncate">
                          {st.brandName}
                        </span>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-semibold rounded-md ${
                            st.published
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {st.published ? 'Live' : 'Paused'}
                        </span>
                        <span className="px-2 py-0.5 text-[10px] font-medium bg-[#F6F5F1] text-[#52565C] rounded-md">
                          {st.stylePreset}
                          {st.fontPair ? ` · ${st.fontPair}` : ''}
                        </span>
                      </div>
                      <p className="text-xs text-[#64686E] mt-0.5 truncate">
                        /{st.slug} · {st.currency} · Owner:{' '}
                        {owner?.googleEmail || owner?.businessEmail || st.ownerId}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={getDevTabStoreUrl(st.slug)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => {
                          if (window.self === window.top) return;
                          e.preventDefault();
                          onOpenStorefront(st.slug);
                        }}
                        className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#121417] bg-[#F6F5F1] hover:bg-[#ECE9E0] rounded-xl transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>View</span>
                      </a>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleStore(st)}
                        className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border disabled:opacity-50 transition-colors cursor-pointer ${
                          st.published
                            ? 'text-amber-800 bg-amber-50 hover:bg-amber-100 border-amber-200'
                            : 'text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border-emerald-200'
                        }`}
                      >
                        {st.published ? (
                          <>
                            <PauseCircle className="w-3.5 h-3.5" />
                            <span>{isBusy ? 'Saving...' : 'Pause'}</span>
                          </>
                        ) : (
                          <>
                            <PlayCircle className="w-3.5 h-3.5" />
                            <span>{isBusy ? 'Saving...' : 'Resume'}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab === 'security' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-white border border-[#E4E2DC] rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#121417]" />
              <h3 className="text-sm font-semibold text-[#121417]">Owner Console Session</h3>
            </div>
            <div className="space-y-2 text-xs text-[#52565C]">
              <p>
                <strong className="text-[#121417]">Keyboard Shortcut:</strong> Press{' '}
                <code className="px-1.5 py-0.5 rounded bg-[#F6F5F1] border border-[#E4E2DC] font-mono-tabular">
                  Ctrl + Shift + A
                </code>{' '}
                (or Cmd + Shift + A on Mac) anywhere in Crecker Studio to open or unlock this console.
              </p>
              <p>
                <strong className="text-[#121417]">Passcode Source:</strong>{' '}
                {ownerSessionMode === 'env'
                  ? 'Environment Variable (OWNER_ADMIN_PASSCODE)'
                  : 'First-Run Server Passcode Hash'}
              </p>
              <p>
                <strong className="text-[#121417]">Verified Owner Account:</strong> {adminEmail}
              </p>
            </div>
            {onLockOwnerSession && (
              <button
                type="button"
                onClick={onLockOwnerSession}
                className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#0D1016] text-white rounded-xl hover:bg-[#1C222E] cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Lock Owner Console Session</span>
              </button>
            )}
          </section>

          <section className="bg-white border border-[#E4E2DC] rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#121417]" />
              <h3 className="text-sm font-semibold text-[#121417]">Owner Passcode Management</h3>
            </div>
            {ownerSessionMode === 'env' ? (
              <p className="text-xs text-[#52565C] leading-relaxed">
                Your owner passcode is managed via the server{' '}
                <code className="px-1 py-0.5 rounded bg-[#F6F5F1] border border-[#E4E2DC] font-mono-tabular">
                  OWNER_ADMIN_PASSCODE
                </code>{' '}
                secret. Update it in Vercel Environment Variables or Settings &gt; Secrets to rotate it across deployments.
              </p>
            ) : (
              <form onSubmit={handleRotatePasscode} className="space-y-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#64686E] mb-1">
                    Current Passcode
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={currentPassInput}
                    onChange={(e) => setCurrentPassInput(e.target.value)}
                    placeholder="Enter current passcode"
                    className="w-full min-h-[40px] px-3.5 py-2 text-xs bg-[#F9F8F5] border border-[#E4E2DC] rounded-xl focus:outline-none focus:border-[#0D1016]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#64686E] mb-1">
                    New Passcode
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={nextPassInput}
                    onChange={(e) => setNextPassInput(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full min-h-[40px] px-3.5 py-2 text-xs bg-[#F9F8F5] border border-[#E4E2DC] rounded-xl focus:outline-none focus:border-[#0D1016]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={rotatingPass}
                  className="min-h-[40px] px-4 py-2 text-xs font-semibold bg-[#0D1016] text-white rounded-xl hover:bg-[#1C222E] disabled:opacity-50 cursor-pointer"
                >
                  {rotatingPass ? 'Updating...' : 'Update Owner Passcode'}
                </button>
              </form>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
