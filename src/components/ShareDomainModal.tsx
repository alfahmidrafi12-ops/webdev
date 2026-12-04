import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Globe,
  RefreshCw,
  Share2,
  X,
} from 'lucide-react';
import { ProductData, StoreData } from '../types/commerce';
import { getStoreProductsForExport, updateStoreDetails } from '../lib/firestoreService';
import { downloadStandaloneStorefront } from '../lib/exportStandaloneHtml';

interface ShareDomainModalProps {
  store: StoreData;
  products?: ProductData[];
  isOpen: boolean;
  justPublished?: boolean;
  onClose: () => void;
  onOpenStorefront?: (slug: string) => void;
}

export function getDevTabStoreUrl(slug: string): string {
  if (typeof window === 'undefined') return `/store/${slug}`;
  return `${window.location.origin}/store/${slug}`;
}

export function getStorePublicUrl(slug: string): string {
  if (typeof window === 'undefined') return `/store/${slug}`;
  const origin = window.location.origin;
  if (origin.includes('://ais-dev-')) {
    return `${origin.replace('://ais-dev-', '://ais-pre-')}/store/${slug}`;
  }
  return `${origin}/store/${slug}`;
}

export function getStoreQueryUrl(slug: string): string {
  return `${getStorePublicUrl(slug).replace(/\/store\/[^?]+$/, '')}/?store=${encodeURIComponent(slug)}`;
}

export function getStoreRoutePath(slug: string): string {
  return `/store/${slug}`;
}

export function ShareDomainModal({
  store,
  products,
  isOpen,
  justPublished = false,
  onClose,
  onOpenStorefront,
}: ShareDomainModalProps) {
  const [domainInput, setDomainInput] = useState(store.customDomain || '');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const [checkingHost, setCheckingHost] = useState(false);
  const [publicHostLive, setPublicHostLive] = useState<boolean | null>(null);
  const [exportingHtml, setExportingHtml] = useState(false);
  const [exportedNotice, setExportedNotice] = useState(false);

  const isDevOrigin =
    typeof window !== 'undefined' && window.location.origin.includes('://ais-dev-');

  const checkHostStatus = async () => {
    if (!isDevOrigin) {
      setPublicHostLive(true);
      return;
    }
    setCheckingHost(true);
    try {
      const res = await fetch(
        `/api/public-host-status?host=${encodeURIComponent(window.location.host)}`
      );
      if (res.ok) {
        const data = (await res.json()) as { live?: boolean };
        setPublicHostLive(Boolean(data.live));
      } else {
        setPublicHostLive(false);
      }
    } catch {
      setPublicHostLive(false);
    } finally {
      setCheckingHost(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setDomainInput(store.customDomain || '');
    checkHostStatus();
  }, [isOpen, store.id]);

  if (!isOpen) return null;

  const liveUrl = getStorePublicUrl(store.slug);
  const devTabUrl = getDevTabStoreUrl(store.slug);
  const queryUrl = getStoreQueryUrl(store.slug);
  const shortUrl = liveUrl.replace('/store/', '/s/');

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setErrorMsg('Clipboard access was denied. Please copy manually.');
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: store.brandName,
          text: store.tagline,
          url: liveUrl,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    await copyText(liveUrl, 'share');
  };

  const handleExportHtml = async () => {
    setErrorMsg('');
    setExportingHtml(true);
    setExportedNotice(false);
    try {
      const list =
        products && products.length > 0
          ? products
          : await getStoreProductsForExport(store.id, store.ownerId);
      await downloadStandaloneStorefront(store, list);
      setExportedNotice(true);
      setTimeout(() => setExportedNotice(false), 5000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not export storefront HTML.');
    } finally {
      setExportingHtml(false);
    }
  };

  const handleSaveDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const cleaned = domainInput
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/\/.*$/, '');

    if (cleaned && !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(cleaned)) {
      setErrorMsg('Enter a valid domain such as shop.yourbrand.com');
      return;
    }

    setSaving(true);
    try {
      await updateStoreDetails(store.id, { customDomain: cleaned });
      setDomainInput(cleaned);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update domain.');
    } finally {
      setSaving(false);
    }
  };

  const dnsTarget =
    typeof window !== 'undefined'
      ? window.location.host.replace(/^ais-dev-/, 'ais-pre-')
      : 'stores.creckerstudio.app';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="domain-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl max-w-xl w-full shadow-xl overflow-hidden">
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto my-2.5" />
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            {justPublished ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            ) : (
              <Globe className="w-5 h-5 text-slate-700" />
            )}
            <h2 id="domain-modal-title" className="text-base font-semibold text-slate-900">
              {justPublished
                ? `${store.brandName} is Published Live`
                : 'Live Storefront Link & Independent Hosting'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[82vh] overflow-y-auto">
          {isDevOrigin && publicHostLive === false && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-950 space-y-1.5 leading-relaxed">
                  <p className="font-semibold">
                    How to view your website outside Crecker Studio right now:
                  </p>
                  <p>
                    1. <strong>New Tab (Instant Preview):</strong> Open <span className="font-mono-tabular">Open in New Tab</span> below in your current logged-in Chrome browser (outside the Studio dashboard).
                  </p>
                  <p>
                    2. <strong>Public Link for Customers (<span className="font-mono-tabular">ais-pre-...</span>):</strong> Currently returns <strong>404</strong> because AI Studio hasn&apos;t published the app yet — click <strong>Share / Deploy App</strong> in AI Studio&apos;s top-right toolbar once to make it public worldwide.
                  </p>
                  <p>
                    3. <strong>100% Independent Host:</strong> Or click <strong>Download Standalone index.html</strong> below and drop it onto <span className="font-mono-tabular">app.netlify.com/drop</span> or Vercel for your own independent public link.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <a
                  href={devTabUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800"
                >
                  <span>Open in New Tab</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => copyText(devTabUrl, 'devtab')}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-950 bg-white border border-amber-300 rounded-lg hover:bg-amber-100/60 cursor-pointer"
                >
                  {copiedKey === 'devtab' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Copied Tab URL</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Tab URL</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={checkingHost}
                  onClick={checkHostStatus}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-900 bg-white border border-amber-300 rounded-lg hover:bg-amber-100/60 disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${checkingHost ? 'animate-spin' : ''}`} />
                  <span>{checkingHost ? 'Checking...' : 'Recheck Public Host'}</span>
                </button>
              </div>
            </div>
          )}

          {publicHostLive === true && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-xs text-emerald-900">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-medium">
                  Public web host is active — external browser links work for everyone.
                </span>
              </div>
              <a
                href={liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold underline underline-offset-2 shrink-0"
              >
                <span>Open</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}

          {/* Standalone Independent Website Export */}
          <div className="bg-slate-900 text-white rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-semibold text-white">
                Host Completely Outside Main App (Standalone Website)
              </p>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Downloads a self-contained <span className="font-mono-tabular text-white">index.html</span> with embedded photos, cart &amp; live order sync to your Admin Dashboard. Upload to Netlify Drop, Vercel, GitHub Pages, or cPanel.
              </p>
              {exportedNotice && (
                <p className="text-[11px] text-emerald-400 font-medium">
                  Downloaded index.html — drag &amp; drop it onto app.netlify.com/drop for a free live URL!
                </p>
              )}
            </div>
            <button
              type="button"
              disabled={exportingHtml}
              onClick={handleExportHtml}
              className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-900 bg-white rounded-xl hover:bg-slate-100 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{exportingHtml ? 'Building HTML...' : 'Download index.html'}</span>
            </button>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-600">
                Public Storefront Link
              </label>
              <span className="text-xs font-medium text-emerald-700">
                {store.published ? 'Published · Accepting Orders' : 'Paused Draft'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={liveUrl}
                className="flex-1 min-h-[44px] px-3 py-2 text-xs sm:text-sm font-mono-tabular bg-slate-50 border border-slate-200 rounded-xl text-slate-800 select-all"
              />
              <button
                type="button"
                onClick={() => copyText(liveUrl, 'live')}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedKey === 'live' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Link</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-xl hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedKey === 'share' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => copyText(queryUrl, 'query')}
                  className="text-xs text-slate-500 hover:text-slate-900 font-mono-tabular truncate cursor-pointer"
                  title="Copy direct query link fallback"
                >
                  {copiedKey === 'query' ? 'Copied direct query link!' : `Direct link: /?store=${store.slug}`}
                </button>
                <span className="text-slate-300">·</span>
                <span className="text-xs text-slate-400 font-mono-tabular truncate">
                  {shortUrl.replace(/^https?:\/\/[^/]+/, '')}
                </span>
              </div>
              {onOpenStorefront && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenStorefront(store.slug);
                  }}
                  className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-xl hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Open Live Storefront</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="border-t border-slate-200 pt-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-1">
              Connect Custom Domain
            </h3>
            <p className="text-xs text-slate-500 mb-4 leading-relaxed">
              Point your own domain or subdomain (for example, <span className="font-mono-tabular text-slate-700">shop.yourbrand.com</span>) to your live storefront.
            </p>

            <form onSubmit={handleSaveDomain} className="flex items-center gap-2 mb-4">
              <input
                type="text"
                value={domainInput}
                onChange={(e) => setDomainInput(e.target.value)}
                placeholder="shop.yourbrand.com"
                className="flex-1 min-h-[44px] px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
              />
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-xl hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Domain'}
              </button>
            </form>

            {errorMsg && (
              <p className="text-xs text-red-600 mb-3">{errorMsg}</p>
            )}
            {savedNotice && (
              <p className="text-xs text-emerald-700 mb-3">
                Custom domain saved. Add the DNS records below at your domain registrar.
              </p>
            )}

            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 text-xs font-medium text-slate-700">
                DNS CNAME Setup Instructions
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="px-4 py-2.5 font-medium">Type</th>
                      <th className="px-4 py-2.5 font-medium">Name / Host</th>
                      <th className="px-4 py-2.5 font-medium">Value / Target</th>
                      <th className="px-4 py-2.5 font-medium text-right">Copy</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono-tabular">
                    <tr>
                      <td className="px-4 py-2.5 text-slate-800 font-medium">CNAME</td>
                      <td className="px-4 py-2.5 text-slate-700">
                        {domainInput ? domainInput.split('.')[0] : 'shop'}
                      </td>
                      <td className="px-4 py-2.5 text-slate-700 break-all">{dnsTarget}</td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => copyText(dnsTarget, 'cname')}
                          className="text-slate-600 hover:text-slate-900 font-sans text-xs font-medium cursor-pointer"
                        >
                          {copiedKey === 'cname' ? 'Copied' : 'Copy'}
                        </button>
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 text-slate-800 font-medium">TXT</td>
                      <td className="px-4 py-2.5 text-slate-700">_crecker-verify</td>
                      <td className="px-4 py-2.5 text-slate-700">store={store.slug}</td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => copyText(`store=${store.slug}`, 'txt')}
                          className="text-slate-600 hover:text-slate-900 font-sans text-xs font-medium cursor-pointer"
                        >
                          {copiedKey === 'txt' ? 'Copied' : 'Copy'}
                        </button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 text-xs text-slate-500">
                DNS propagation typically takes 5 to 30 minutes after saving your CNAME record.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
