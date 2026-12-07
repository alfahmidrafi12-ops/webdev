import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Phone,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Store,
  Truck,
} from 'lucide-react';
import { CurrencyCode, OrderData } from '../types/commerce';
import { formatMoney } from '../lib/storePresets';
import { auth, formatAppError } from '../lib/firebase';
import {
  analyzePhoneRealness,
  computeOrderPhoneSuccessStats,
  CustomerRiskTier,
  PhoneRealnessReport,
} from '../lib/phoneIntelligence';

export interface ExternalCourierProviderStat {
  name: string;
  totalParcel: number;
  successParcel: number;
  cancelParcel: number;
  successRatio: number;
}

export interface ExternalCourierCheckResponse {
  ok: boolean;
  externalConfigured: boolean;
  unsupportedPhone?: boolean;
  message?: string;
  externalError?: string;
  providers: ExternalCourierProviderStat[];
  summary: ExternalCourierProviderStat | null;
  phoneAnalysis?: PhoneRealnessReport;
}

interface PhoneCourierInspectorProps {
  phone: string;
  orders: OrderData[];
  storeNameMap: Record<string, string>;
  currency: CurrencyCode;
  multiStoreLoaded: boolean;
  loadingMultiStore: boolean;
  onLoadMultiStore?: () => void;
  compact?: boolean;
  onOpenCourierTab?: (phone: string) => void;
}

function getRiskStyles(tier: CustomerRiskTier) {
  switch (tier) {
    case 'Trusted':
      return {
        badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        bar: 'bg-emerald-500',
        text: 'text-emerald-700',
      };
    case 'Moderate':
      return {
        badge: 'bg-amber-50 text-amber-800 border-amber-200',
        bar: 'bg-amber-500',
        text: 'text-amber-700',
      };
    case 'High Risk':
      return {
        badge: 'bg-rose-50 text-rose-800 border-rose-200',
        bar: 'bg-rose-500',
        text: 'text-rose-700',
      };
    case 'New / In Progress':
      return {
        badge: 'bg-sky-50 text-sky-800 border-sky-200',
        bar: 'bg-sky-500',
        text: 'text-sky-700',
      };
    default:
      return {
        badge: 'bg-slate-50 text-slate-700 border-slate-200',
        bar: 'bg-slate-400',
        text: 'text-slate-600',
      };
  }
}

export function PhoneCourierInspector({
  phone,
  orders,
  storeNameMap,
  currency,
  multiStoreLoaded,
  loadingMultiStore,
  onLoadMultiStore,
  compact = false,
  onOpenCourierTab,
}: PhoneCourierInspectorProps) {
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [courierLoading, setCourierLoading] = useState(false);
  const [courierError, setCourierError] = useState('');
  const [courierResult, setCourierResult] = useState<ExternalCourierCheckResponse | null>(null);
  const [checkedKey, setCheckedKey] = useState('');

  const phoneReport = useMemo(() => analyzePhoneRealness(phone), [phone]);
  const orderStats = useMemo(
    () => computeOrderPhoneSuccessStats(orders, phone, storeNameMap),
    [orders, phone, storeNameMap]
  );

  const normalizedKey = phoneReport.normalized.localKey || phoneReport.normalized.digitsOnly;

  useEffect(() => {
    if (checkedKey && checkedKey !== normalizedKey) {
      setCourierResult(null);
      setCourierError('');
    }
  }, [normalizedKey, checkedKey]);

  const handleCopyPhone = async () => {
    const val = phoneReport.normalized.localKey || phone.trim();
    if (!val) return;
    try {
      await navigator.clipboard.writeText(val);
      setCopiedPhone(true);
      setTimeout(() => setCopiedPhone(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCheckCourierApi = async () => {
    if (!phone.trim()) return;
    setCourierLoading(true);
    setCourierError('');
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        setCourierError('Sign in required to run courier lookup.');
        return;
      }
      const resp = await fetch('/api/courier-check', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ phone: phone.trim() }),
      });
      const json = (await resp.json()) as ExternalCourierCheckResponse & { error?: string };
      if (!resp.ok) {
        throw new Error(json.error || `Courier check failed (${resp.status}).`);
      }
      setCourierResult(json);
      setCheckedKey(normalizedKey);
    } catch (err) {
      setCourierError(formatAppError(err, 'Could not query courier status.'));
    } finally {
      setCourierLoading(false);
    }
  };

  const riskStyle = getRiskStyles(orderStats.riskTier);
  const scoreColor =
    phoneReport.trustScore >= 75
      ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
      : phoneReport.trustScore >= 50
        ? 'text-amber-800 bg-amber-50 border-amber-200'
        : 'text-rose-700 bg-rose-50 border-rose-200';

  if (!phone.trim()) {
    return (
      <div className="rounded-xl border border-[#E4E2DC] bg-[#FAF9F6] p-4 text-xs text-[#64686E]">
        Enter a phone number to analyze telecom authenticity and courier delivery success rate.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Telecom Authenticity & Anti-Fake Card */}
      <div
        className={`rounded-xl border p-4 space-y-3 ${
          phoneReport.isLikelyReal
            ? 'border-[#E4E2DC] bg-[#FAF9F6]'
            : 'border-rose-200 bg-rose-50/50'
        }`}
      >
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#52565C]">
              {phoneReport.isLikelyReal ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-rose-600 shrink-0" />
              )}
              <span>Phone Authenticity Check</span>
            </div>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <span className="font-mono-tabular text-sm font-semibold text-[#121417]">
                {phoneReport.normalized.displayFormatted || phone}
              </span>
              <button
                type="button"
                onClick={handleCopyPhone}
                className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-[#52565C] bg-white border border-[#E4E2DC] rounded-md hover:bg-[#F2F0EA] cursor-pointer"
                title="Copy normalized phone"
              >
                {copiedPhone ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-600" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className={`px-2.5 py-1 rounded-lg border text-right shrink-0 ${scoreColor}`}>
            <p className="font-mono-tabular text-xs font-bold leading-none">
              {phoneReport.trustScore}/100
            </p>
            <p className="text-[10px] font-medium mt-0.5 leading-none">
              {phoneReport.verdict}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="bg-white border border-[#E4E2DC] rounded-lg px-3 py-2">
            <p className="text-[10px] text-[#64686E]">Carrier / Operator</p>
            <p className="font-medium text-[#121417] truncate mt-0.5">{phoneReport.carrier}</p>
          </div>
          <div className="bg-white border border-[#E4E2DC] rounded-lg px-3 py-2">
            <p className="text-[10px] text-[#64686E]">Region / Format</p>
            <p className="font-medium text-[#121417] truncate mt-0.5">
              {phoneReport.countryLabel}
            </p>
          </div>
        </div>

        {phoneReport.flags.length > 0 && (
          <div className="rounded-lg border border-rose-200 bg-white px-3 py-2.5 space-y-1">
            <p className="text-[11px] font-semibold text-rose-700 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>Detected Anomaly Signals</span>
            </p>
            <ul className="space-y-0.5 text-[11px] text-rose-800 list-disc list-inside">
              {phoneReport.flags.map((flag, i) => (
                <li key={i}>{flag}</li>
              ))}
            </ul>
          </div>
        )}

        {!compact && (
          <div className="space-y-1.5 pt-1">
            <p className="text-[11px] font-semibold text-[#52565C]">Signal Breakdown</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {phoneReport.checks.map((chk) => (
                <div
                  key={chk.id}
                  className="flex items-start gap-2 bg-white border border-[#E4E2DC] rounded-lg px-2.5 py-2 text-[11px]"
                >
                  {chk.passed ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <p className="font-medium text-[#121417]">{chk.label}</p>
                    <p className="text-[#64686E] leading-snug">{chk.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Store-Network Order Delivery Success Rate */}
      <div className="rounded-xl border border-[#E4E2DC] bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[#121417] flex items-center gap-1.5">
              <Store className="w-3.5 h-3.5 text-[#52565C]" />
              <span>Store-Network Order Success Rate</span>
            </p>
            <p className="text-[11px] text-[#64686E] mt-0.5">
              {multiStoreLoaded
                ? 'Combined history across all your Crecker Studio stores'
                : 'Showing this store · Scan all stores for full network history'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {!multiStoreLoaded && onLoadMultiStore && (
              <button
                type="button"
                disabled={loadingMultiStore}
                onClick={onLoadMultiStore}
                className="min-h-[32px] inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#121417] bg-[#F6F5F1] border border-[#E4E2DC] rounded-lg hover:bg-[#ECEAE4] cursor-pointer disabled:opacity-50"
              >
                {loadingMultiStore ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <RefreshCw className="w-3 h-3" />
                )}
                <span>Scan All Stores</span>
              </button>
            )}
            <span className={`px-2 py-0.5 text-[11px] font-semibold rounded border ${riskStyle.badge}`}>
              {orderStats.riskTier}
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between text-xs">
            <span className="text-[#52565C]">
              Delivery Success Ratio{' '}
              <span className="text-[11px] text-[#64686E]">
                ({orderStats.decidedOrders} completed/cancelled)
              </span>
            </span>
            <span className={`font-mono-tabular text-base font-bold ${riskStyle.text}`}>
              {orderStats.successRatePct !== null ? `${orderStats.successRatePct}%` : '—'}
            </span>
          </div>
          <div className="h-2 rounded-full bg-[#ECEAE4] overflow-hidden">
            <div
              className={`h-full transition-all ${riskStyle.bar}`}
              style={{
                width: `${
                  orderStats.successRatePct !== null ? Math.max(4, orderStats.successRatePct) : 0
                }%`,
              }}
            />
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2 text-center">
          <div className="rounded-lg bg-[#FAF9F6] border border-[#F0EEE9] py-2 px-1">
            <p className="font-mono-tabular text-sm font-bold text-[#121417]">
              {orderStats.totalOrders}
            </p>
            <p className="text-[10px] text-[#64686E]">Orders</p>
          </div>
          <div className="rounded-lg bg-emerald-50/60 border border-emerald-100 py-2 px-1">
            <p className="font-mono-tabular text-sm font-bold text-emerald-700">
              {orderStats.deliveredOrders}
            </p>
            <p className="text-[10px] text-emerald-700">Delivered</p>
          </div>
          <div className="rounded-lg bg-rose-50/60 border border-rose-100 py-2 px-1">
            <p className="font-mono-tabular text-sm font-bold text-rose-700">
              {orderStats.cancelledOrders}
            </p>
            <p className="text-[10px] text-rose-700">Cancelled</p>
          </div>
          <div className="rounded-lg bg-amber-50/60 border border-amber-100 py-2 px-1">
            <p className="font-mono-tabular text-sm font-bold text-amber-800">
              {orderStats.inTransitOrders}
            </p>
            <p className="text-[10px] text-amber-800">Pending</p>
          </div>
        </div>

        {orderStats.codOrders > 0 && (
          <div className="flex items-center justify-between text-[11px] bg-[#FAF9F6] border border-[#E4E2DC] rounded-lg px-3 py-2">
            <span className="text-[#52565C]">
              Cash on Delivery History ({orderStats.codOrders} COD orders)
            </span>
            <span className="font-mono-tabular font-semibold text-[#121417]">
              {orderStats.codDelivered} Delivered · {orderStats.codCancelled} Cancelled
              {orderStats.codSuccessRatePct !== null ? ` (${orderStats.codSuccessRatePct}%)` : ''}
            </span>
          </div>
        )}

        {!compact && orderStats.recentMatches.length > 0 && (
          <div className="pt-1 space-y-1.5">
            <p className="text-[11px] font-semibold text-[#52565C]">
              Matched Orders ({orderStats.recentMatches.length})
            </p>
            <div className="divide-y divide-[#F0EEE9] border border-[#E4E2DC] rounded-lg overflow-hidden">
              {orderStats.recentMatches.map((m) => (
                <div
                  key={`${m.storeId}-${m.id}`}
                  className="px-3 py-2 flex items-center justify-between gap-2 text-xs bg-white"
                >
                  <div className="min-w-0">
                    <p className="font-mono-tabular font-semibold text-[#121417] truncate">
                      {m.orderNumber} · {m.storeName}
                    </p>
                    <p className="text-[11px] text-[#64686E] truncate">
                      {m.customerName} · {m.paymentMethod}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded border border-[#E4E2DC] bg-[#FAF9F6]">
                      {m.status}
                    </span>
                    <span className="font-mono-tabular font-semibold text-[#121417]">
                      {formatMoney(m.total, m.currency || currency)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* National Courier Service Success Check (Steadfast / Pathao / RedX via Server Proxy) */}
      <div className="rounded-xl border border-[#E4E2DC] bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[#121417] flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5 text-[#52565C]" />
              <span>National Courier Ratio (Steadfast · Pathao · RedX)</span>
            </p>
            <p className="text-[11px] text-[#64686E] mt-0.5">
              Live external parcel delivery history via authenticated server check
            </p>
          </div>
          <div className="flex items-center gap-2">
            {compact && onOpenCourierTab && (
              <button
                type="button"
                onClick={() => onOpenCourierTab(phone)}
                className="min-h-[36px] px-2.5 py-1.5 text-[11px] font-medium text-[#52565C] border border-[#E4E2DC] rounded-lg hover:bg-[#FAF9F6] cursor-pointer"
              >
                Full Report
              </button>
            )}
            <button
              type="button"
              disabled={courierLoading}
              onClick={handleCheckCourierApi}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0D1016] rounded-xl hover:bg-[#1C222E] disabled:opacity-50 cursor-pointer"
            >
              {courierLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Checking...</span>
                </>
              ) : (
                <>
                  <Phone className="w-3.5 h-3.5" />
                  <span>{courierResult ? 'Refresh Courier' : 'Check Courier History'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {courierError && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {courierError}
          </div>
        )}

        {courierResult && !courierResult.externalConfigured && (
          <div className="rounded-lg border border-[#E4E2DC] bg-[#FAF9F6] px-3 py-2.5 text-[11px] text-[#52565C] leading-relaxed">
            <strong className="text-[#121417]">External Courier API Key Not Configured:</strong>{' '}
            Your store-network success stats above reflect real Crecker Studio orders. To also query
            third-party Steadfast, Pathao, and RedX national parcel ratios, add{' '}
            <code className="px-1 py-0.5 bg-white border border-[#E4E2DC] rounded font-mono-tabular">
              BDCOURIER_API_KEY
            </code>{' '}
            in AI Studio Settings &gt; Secrets.
          </div>
        )}

        {courierResult && courierResult.externalConfigured && courierResult.unsupportedPhone && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            {courierResult.message}
          </div>
        )}

        {courierResult && courierResult.externalError && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            {courierResult.externalError}
          </div>
        )}

        {courierResult && courierResult.providers.length > 0 && (
          <div className="space-y-2.5">
            {courierResult.summary && (
              <div className="rounded-lg bg-[#0D1016] text-white px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                <div>
                  <p className="text-[11px] text-slate-300">Combined National Courier Ratio</p>
                  <p className="font-mono-tabular text-xs mt-0.5">
                    {courierResult.summary.successParcel} Delivered ·{' '}
                    {courierResult.summary.cancelParcel} Returned (
                    {courierResult.summary.totalParcel} Total)
                  </p>
                </div>
                <span className="font-mono-tabular text-lg font-bold text-emerald-400">
                  {courierResult.summary.successRatio}%
                </span>
              </div>
            )}

            <div className="space-y-2">
              {courierResult.providers.map((prov) => {
                const ratioColor =
                  prov.successRatio >= 80
                    ? 'bg-emerald-500'
                    : prov.successRatio >= 50
                      ? 'bg-amber-500'
                      : 'bg-rose-500';
                return (
                  <div
                    key={prov.name}
                    className="rounded-lg border border-[#E4E2DC] bg-[#FAF9F6] px-3 py-2 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#121417]">{prov.name}</span>
                      <div className="flex items-center gap-3 font-mono-tabular text-[11px]">
                        <span className="text-emerald-700">{prov.successParcel} OK</span>
                        <span className="text-rose-700">{prov.cancelParcel} Cancel</span>
                        <span className="font-bold text-[#121417]">{prov.successRatio}%</span>
                      </div>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#ECEAE4] overflow-hidden">
                      <div
                        className={`h-full ${ratioColor}`}
                        style={{ width: `${Math.max(4, prov.successRatio)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
