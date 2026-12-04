import { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  ExternalLink,
  Mail,
  PauseCircle,
  PlayCircle,
  Search,
  ShieldAlert,
  ShieldCheck,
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
  onOpenStorefront: (slug: string) => void;
}

export function PlatformAdminView({
  adminUid,
  adminEmail,
  onOpenStorefront,
}: PlatformAdminViewProps) {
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
    if (!q) return allStores;
    return allStores.filter((st) => {
      const owner = merchantByUid.get(st.ownerId);
      return (
        st.brandName.toLowerCase().includes(q) ||
        st.slug.toLowerCase().includes(q) ||
        st.ownerId.toLowerCase().includes(q) ||
        (owner?.googleEmail || '').toLowerCase().includes(q) ||
        (owner?.businessEmail || '').toLowerCase().includes(q)
      );
    });
  }, [allStores, merchantByUid, searchQuery]);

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
      {/* Admin Hero Strip */}
      <section className="bg-[#0D1016] text-white rounded-2xl p-6 border border-white/10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs text-amber-300 font-medium mb-1.5">
            <ShieldCheck className="w-4 h-4" />
            <span>Platform Control · {adminEmail}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
            Account &amp; Google Suspension Console
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            Suspend or reactivate any merchant account, pre-block any Google email before sign-in, and moderate live storefronts in real time.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
          <div className="bg-white/[0.06] border border-white/10 rounded-xl px-4 py-3">
            <p className="text-[11px] text-slate-400">Accounts</p>
            <p className="text-lg font-semibold font-mono-tabular mt-0.5">{merchants.length}</p>
          </div>
          <div className="bg-white/[0.06] border border-white/10 rounded-xl px-4 py-3">
            <p className="text-[11px] text-slate-400">Storefronts</p>
            <p className="text-lg font-semibold font-mono-tabular mt-0.5">{allStores.length}</p>
          </div>
          <div className="bg-white/[0.06] border border-white/10 rounded-xl px-4 py-3">
            <p className="text-[11px] text-slate-400">Suspended UIDs</p>
            <p className="text-lg font-semibold font-mono-tabular text-rose-300 mt-0.5">
              {suspendedUsers.length}
            </p>
          </div>
          <div className="bg-white/[0.06] border border-white/10 rounded-xl px-4 py-3">
            <p className="text-[11px] text-slate-400">Blocked Google</p>
            <p className="text-lg font-semibold font-mono-tabular text-amber-300 mt-0.5">
              {suspendedEmails.length}
            </p>
          </div>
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

      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-[#64686E] absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search merchants by name, Google email, UID, or store slug..."
          className="w-full min-h-[44px] pl-10 pr-4 py-2 text-xs sm:text-sm bg-white border border-[#E4E2DC] rounded-xl focus:outline-none focus:border-[#0D1016]"
        />
      </div>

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

      {/* Platform Storefronts Moderation */}
      <section className="bg-white border border-[#E4E2DC] rounded-2xl overflow-hidden shadow-xs">
        <div className="px-6 py-4 border-b border-[#E4E2DC] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Store className="w-4 h-4 text-[#121417]" />
            <h3 className="text-sm font-semibold text-[#121417]">
              All Platform Storefronts ({filteredStores.length})
            </h3>
          </div>
        </div>

        {filteredStores.length === 0 ? (
          <p className="p-6 text-xs text-center text-[#64686E]">
            No storefronts match your search.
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
                    <p className="text-xs text-[#64686E] mt-0.5 truncate">
                      /{st.slug} · Owner: {owner?.googleEmail || owner?.businessEmail || st.ownerId}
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
    </div>
  );
}
