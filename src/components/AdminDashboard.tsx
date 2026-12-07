import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  LayoutDashboard,
  Mail,
  MessageSquare,
  Package,
  Palette,
  Pencil,
  Phone,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Star,
  Tag,
  Trash2,
  Truck,
  Upload,
  X,
} from 'lucide-react';
import {
  CouponData,
  CurrencyCode,
  HeroLayout,
  OrderData,
  OrderStatus,
  ProductData,
  ReviewData,
  StoreArchitecture,
  StoreData,
  StoreFeatures,
  StoreFontPair,
  StylePreset,
  SubscriberData,
} from '../types/commerce';
import {
  ACCENT_SWATCHES,
  compressImageFileToDataUrl,
  CURRENCY_OPTIONS,
  FONT_PAIR_OPTIONS,
  formatMoney,
  HERO_LAYOUT_OPTIONS,
  LOGO_ICON_OPTIONS,
  STORE_ARCHITECTURE_OPTIONS,
  STUDIO_IMAGE_GALLERY,
  STYLE_PRESETS,
} from '../lib/storePresets';
import { formatAppError } from '../lib/firebase';
import {
  createOrUpdateCoupon,
  createProduct,
  deleteCoupon,
  deleteProduct,
  deleteProductReview,
  deleteStoreWithProducts,
  deleteSubscriber,
  fetchMerchantOrdersForPhoneLookup,
  getTimestampMillis,
  subscribeToAdminProducts,
  subscribeToCoupons,
  subscribeToStore,
  subscribeToStoreOrders,
  subscribeToStoreReviews,
  subscribeToSubscribers,
  toggleCouponActive,
  updateOrderStatus,
  updateProduct,
  updateStoreDetails,
} from '../lib/firestoreService';
import { analyzePhoneRealness } from '../lib/phoneIntelligence';
import { BrandMark } from './BrandMark';
import { ProductVisual } from './ProductVisual';
import { PhoneCourierInspector } from './PhoneCourierInspector';
import { getDevTabStoreUrl, getStorePublicUrl, ShareDomainModal } from './ShareDomainModal';
import { downloadStandaloneStorefront } from '../lib/exportStandaloneHtml';

interface AdminDashboardProps {
  storeId: string;
  ownerId: string;
  ownerStores?: StoreData[];
  onBackToStudio: () => void;
  onOpenStorefront: (slug: string) => void;
}

type AdminSection = 'overview' | 'products' | 'orders' | 'courier' | 'marketing' | 'branding';

const ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
];

const STATUS_STYLE: Record<OrderStatus, string> = {
  Pending: 'text-amber-800 bg-amber-50 border-amber-200',
  Processing: 'text-sky-800 bg-sky-50 border-sky-200',
  Shipped: 'text-indigo-800 bg-indigo-50 border-indigo-200',
  Delivered: 'text-emerald-800 bg-emerald-50 border-emerald-200',
  Cancelled: 'text-red-800 bg-red-50 border-red-200',
};

const PIPELINE_BAR_COLOR: Record<OrderStatus, string> = {
  Delivered: 'bg-emerald-500',
  Shipped: 'bg-indigo-500',
  Processing: 'bg-sky-500',
  Pending: 'bg-amber-500',
  Cancelled: 'bg-rose-400',
};

export function AdminDashboard({
  storeId,
  ownerId,
  ownerStores = [],
  onBackToStudio,
  onOpenStorefront,
}: AdminDashboardProps) {
  const [store, setStore] = useState<StoreData | null>(null);
  const [products, setProducts] = useState<ProductData[]>([]);
  const [orders, setOrders] = useState<OrderData[]>([]);
  const [coupons, setCoupons] = useState<CouponData[]>([]);
  const [reviews, setReviews] = useState<ReviewData[]>([]);
  const [subscribers, setSubscribers] = useState<SubscriberData[]>([]);
  const [loading, setLoading] = useState(true);
  const [section, setSection] = useState<AdminSection>('overview');
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const [productSearch, setProductSearch] = useState('');
  const [editingProduct, setEditingProduct] = useState<ProductData | null>(null);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');

  const [orderStatusFilter, setOrderStatusFilter] = useState<OrderStatus | 'All'>('All');
  const [orderSearch, setOrderSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<OrderData | null>(null);

  const [lookupPhone, setLookupPhone] = useState('');
  const [networkOrders, setNetworkOrders] = useState<OrderData[] | null>(null);
  const [loadingMultiStore, setLoadingMultiStore] = useState(false);

  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponType, setNewCouponType] = useState<'percent' | 'fixed'>('percent');
  const [newCouponValue, setNewCouponValue] = useState('15');
  const [newCouponMinOrder, setNewCouponMinOrder] = useState('0');
  const [savingCoupon, setSavingCoupon] = useState(false);

  useEffect(() => {
    setLoading(true);
    const unsubStore = subscribeToStore(storeId, (data) => {
      setStore(data);
      setLoading(false);
    });
    const unsubProducts = subscribeToAdminProducts(storeId, ownerId, setProducts);
    const unsubOrders = subscribeToStoreOrders(storeId, ownerId, setOrders);
    const unsubCoupons = subscribeToCoupons(storeId, ownerId, setCoupons);
    const unsubReviews = subscribeToStoreReviews(storeId, setReviews);
    const unsubSubs = subscribeToSubscribers(storeId, ownerId, setSubscribers);

    return () => {
      unsubStore();
      unsubProducts();
      unsubOrders();
      unsubCoupons();
      unsubReviews();
      unsubSubs();
    };
  }, [storeId, ownerId]);

  const metrics = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== 'Cancelled');
    const revenue = validOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
    const aov = validOrders.length > 0 ? revenue / validOrders.length : 0;
    const pendingCount = orders.filter((o) => o.status === 'Pending' || o.status === 'Processing').length;
    const activeProducts = products.filter((p) => p.active).length;
    const lowStockProducts = products.filter((p) => p.stock <= 5);

    const statusCounts: Record<OrderStatus, number> = {
      Pending: 0,
      Processing: 0,
      Shipped: 0,
      Delivered: 0,
      Cancelled: 0,
    };
    orders.forEach((o) => {
      statusCounts[o.status] = (statusCounts[o.status] || 0) + 1;
    });

    // Real 7-day sales aggregation
    const dayBuckets: Array<{ label: string; key: string; revenue: number; count: number }> = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { weekday: 'short' });
      dayBuckets.push({ label, key, revenue: 0, count: 0 });
    }
    validOrders.forEach((ord) => {
      const ms = getTimestampMillis(ord.createdAt);
      if (!ms) return;
      const d = new Date(ms);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const bucket = dayBuckets.find((b) => b.key === key);
      if (bucket) {
        bucket.revenue += Number(ord.total) || 0;
        bucket.count += 1;
      }
    });
    const maxDailyRevenue = Math.max(1, ...dayBuckets.map((b) => b.revenue));

    return {
      revenue,
      aov,
      orderCount: orders.length,
      activeProducts,
      totalProducts: products.length,
      pendingCount,
      lowStockProducts,
      statusCounts,
      dayBuckets,
      maxDailyRevenue,
    };
  }, [orders, products]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    );
  }, [products, productSearch]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      const matchesStatus = orderStatusFilter === 'All' || o.status === orderStatusFilter;
      const matchesSearch =
        !q ||
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerEmail.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [orders, orderStatusFilter, orderSearch]);

  const storeNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    ownerStores.forEach((s) => {
      map[s.id] = s.brandName;
    });
    if (store) {
      map[store.id] = store.brandName;
    }
    return map;
  }, [ownerStores, store]);

  const activeInspectionOrders = useMemo(() => {
    if (!networkOrders) return orders;
    const seen = new Set<string>();
    const merged: OrderData[] = [];
    // Prioritize live orders for the active store, then add other store orders
    orders.forEach((o) => {
      seen.add(`${o.storeId}:${o.id}`);
      merged.push(o);
    });
    networkOrders.forEach((o) => {
      const key = `${o.storeId}:${o.id}`;
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(o);
      }
    });
    return merged;
  }, [networkOrders, orders]);

  const recentCustomerPhones = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{ phone: string; name: string }> = [];
    for (const o of orders) {
      const p = o.customerPhone.trim();
      if (!p || seen.has(p)) continue;
      seen.add(p);
      list.push({ phone: p, name: o.customerName });
      if (list.length >= 6) break;
    }
    return list;
  }, [orders]);

  const handleLoadMultiStoreOrders = async () => {
    setLoadingMultiStore(true);
    try {
      const knownIds = Array.from(new Set([storeId, ...ownerStores.map((s) => s.id)]));
      const allOrders = await fetchMerchantOrdersForPhoneLookup(ownerId, knownIds);
      setNetworkOrders(allOrders);
    } catch (err) {
      setActionError(formatAppError(err, 'Could not scan other stores.'));
    } finally {
      setLoadingMultiStore(false);
    }
  };

  const handleCopyStoreLink = async () => {
    if (!store) return;
    try {
      await navigator.clipboard.writeText(getStorePublicUrl(store.slug));
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleExportOrdersCsv = () => {
    if (!store || filteredOrders.length === 0) return;
    const escapeCsv = (val: unknown) => {
      const str = String(val ?? '').replace(/"/g, '""');
      return `"${str}"`;
    };
    const headers = [
      'Order Number',
      'Date',
      'Customer Name',
      'Customer Email',
      'Customer Phone',
      'Shipping Address',
      'City',
      'Postal Code',
      'Items',
      'Payment Method',
      'Promo Code',
      'Discount',
      'Status',
      'Subtotal',
      'Shipping Fee',
      'Total',
      'Currency',
    ];
    const rows = filteredOrders.map((ord) => {
      const createdMs = getTimestampMillis(ord.createdAt);
      const dateStr = createdMs ? new Date(createdMs).toISOString() : '';
      const itemsStr = ord.items.map((i) => `${i.quantity}x ${i.name}`).join('; ');
      return [
        ord.orderNumber,
        dateStr,
        ord.customerName,
        ord.customerEmail,
        ord.customerPhone,
        ord.shippingAddress,
        ord.city,
        ord.postalCode,
        itemsStr,
        ord.paymentMethod,
        ord.promoCode || '',
        ord.discountAmount || 0,
        ord.status,
        ord.subtotal,
        ord.shippingFee,
        ord.total,
        ord.currency,
      ]
        .map(escapeCsv)
        .join(',');
    });
    const csv = [headers.map(escapeCsv).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${store.slug}-orders.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportSubscribersCsv = () => {
    if (!store || subscribers.length === 0) return;
    const rows = ['"Email","Joined"'];
    subscribers.forEach((s) => {
      const ms = getTimestampMillis(s.createdAt);
      const dateStr = ms ? new Date(ms).toISOString() : '';
      rows.push(`"${s.email.replace(/"/g, '""')}","${dateStr}"`);
    });
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${store.slug}-subscribers.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const runMutation = async (fn: () => Promise<void>) => {
    setActionError('');
    try {
      await fn();
    } catch (err) {
      setActionError(formatAppError(err, 'Action could not be completed.'));
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store) return;
    setSavingCoupon(true);
    setActionError('');
    try {
      await createOrUpdateCoupon(store.id, ownerId, {
        code: newCouponCode,
        discountType: newCouponType,
        discountValue: Number(newCouponValue) || 10,
        minOrderAmount: Number(newCouponMinOrder) || 0,
      });
      setNewCouponCode('');
    } catch (err) {
      setActionError(formatAppError(err, 'Could not save promo code.'));
    } finally {
      setSavingCoupon(false);
    }
  };

  if (loading) {
    return (
      <div className="p-12 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#0D1016] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!store || store.ownerId !== ownerId) {
    return (
      <div className="p-6 flex items-center justify-center">
        <div className="max-w-md w-full bg-white border border-[#E4E2DC] rounded-2xl p-8 text-center">
          <h2 className="text-lg font-semibold text-[#121417] mb-2">Store not accessible</h2>
          <p className="text-sm text-[#64686E] mb-5">
            This store does not exist or belongs to a different owner account.
          </p>
          <button
            type="button"
            onClick={onBackToStudio}
            className="min-h-[44px] px-5 py-2.5 text-sm font-medium text-white bg-[#0D1016] rounded-xl cursor-pointer"
          >
            Back to Studio
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-5">
      {/* Obsidian Store Command Header */}
      <div className="relative bg-[#0D1016] text-white rounded-2xl overflow-hidden border border-white/10 shadow-md">
        <img
          src={store.heroImage}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-20"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0D1016] via-[#0D1016]/90 to-[#0D1016]/75" />

        <div className="relative p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <BrandMark
              logoType={store.logoType}
              logoIcon={store.logoIcon}
              logoUrl={store.logoUrl}
              accentColor={store.accentColor}
              brandName={store.brandName}
              size="lg"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <h2 className="text-lg sm:text-xl font-semibold text-white truncate">
                  {store.brandName}
                </h2>
                <span className="text-slate-500">·</span>
                <span className={`text-xs font-medium ${store.published ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {store.published ? 'Published' : 'Paused'}
                </span>
              </div>
              <p className="text-xs font-mono-tabular text-slate-400 truncate mt-0.5">
                {getStorePublicUrl(store.slug)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0 w-full lg:w-auto">
            <button
              type="button"
              onClick={async () => {
                if (!store.published) {
                  await runMutation(() => updateStoreDetails(store.id, { published: true }));
                }
                setShareModalOpen(true);
              }}
              className={`col-span-2 sm:col-span-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl cursor-pointer transition-colors ${
                store.published
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 hover:bg-emerald-500/25'
                  : 'bg-emerald-500 text-white hover:bg-emerald-600'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{store.published ? 'Published · Live Link' : 'Publish & Get Link'}</span>
            </button>
            <button
              type="button"
              onClick={handleCopyStoreLink}
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-white/10 border border-white/10 rounded-xl hover:bg-white/15 cursor-pointer"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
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
              onClick={async () => {
                await downloadStandaloneStorefront(store, products);
              }}
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-white/10 border border-white/10 rounded-xl hover:bg-white/15 cursor-pointer"
              title="Download standalone index.html website to host anywhere"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export HTML</span>
            </button>
            <a
              href={getDevTabStoreUrl(store.slug)}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0D1016] bg-white rounded-xl hover:bg-slate-100"
              title="Open standalone storefront in a new browser tab"
            >
              <span>New Tab</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={() => onOpenStorefront(store.slug)}
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-white/10 border border-white/10 rounded-xl hover:bg-white/15 cursor-pointer"
            >
              <span>Preview</span>
            </button>
          </div>
        </div>
      </div>

      {/* Segmented App Sub-Navigation */}
      <div className="flex items-center gap-1 p-1 bg-white border border-[#E4E2DC] rounded-2xl overflow-x-auto scrollbar-none shadow-xs">
        {(
          [
            ['overview', 'Overview', LayoutDashboard],
            ['products', `Products (${products.length})`, Package],
            ['orders', `Orders (${orders.length})`, ShoppingCart],
            ['courier', 'Phone & Courier', ShieldCheck],
            ['marketing', `Promos & Audience (${coupons.length})`, Tag],
            ['branding', 'Theme & Settings', Palette],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSection(id)}
            className={`min-h-[42px] flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              section === id
                ? 'bg-[#0D1016] text-white'
                : 'text-[#64686E] hover:text-[#121417] hover:bg-[#F6F5F1]'
            }`}
          >
            <Icon className="w-4 h-4" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {actionError && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl px-4 py-3 flex items-center justify-between gap-3">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError('')}
            className="text-red-500 hover:text-red-700 cursor-pointer"
            aria-label="Dismiss error"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {section === 'overview' && (
        <div className="space-y-5">
          {/* Architectural 4-Column KPI Grid */}
          <div className="bg-[#ECEAE4] border border-[#E4E2DC] rounded-2xl grid grid-cols-2 lg:grid-cols-4 gap-px overflow-hidden shadow-xs">
            <div className="p-4 sm:p-5 bg-white">
              <p className="text-xs text-[#64686E] mb-1.5">Gross Revenue</p>
              <p className="text-lg sm:text-2xl font-semibold text-[#121417] font-mono-tabular truncate">
                {formatMoney(metrics.revenue, store.currency)}
              </p>
            </div>
            <div className="p-4 sm:p-5 bg-white">
              <p className="text-xs text-[#64686E] mb-1.5">Total Orders</p>
              <p className="text-lg sm:text-2xl font-semibold text-[#121417] font-mono-tabular">
                {metrics.orderCount}
              </p>
            </div>
            <div className="p-4 sm:p-5 bg-white">
              <p className="text-xs text-[#64686E] mb-1.5">Avg Order Value</p>
              <p className="text-lg sm:text-2xl font-semibold text-[#121417] font-mono-tabular truncate">
                {formatMoney(metrics.aov, store.currency)}
              </p>
            </div>
            <div className="p-4 sm:p-5 bg-white">
              <p className="text-xs text-[#64686E] mb-1.5">Active Catalog</p>
              <p className="text-lg sm:text-2xl font-semibold text-[#121417] font-mono-tabular">
                {metrics.activeProducts} / {metrics.totalProducts}
              </p>
            </div>
          </div>

          {/* 7-Day Revenue Pulse + Storefront Availability */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-white border border-[#E4E2DC] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#121417]">
                  7-Day Revenue & Order Activity
                </h3>
                <span className="text-xs font-mono-tabular text-[#64686E]">
                  {orders.length} lifetime orders
                </span>
              </div>

              <div className="grid grid-cols-7 gap-2 items-end h-28 pt-3">
                {metrics.dayBuckets.map((day) => {
                  const pct = day.revenue > 0 ? Math.max(12, Math.round((day.revenue / metrics.maxDailyRevenue) * 100)) : 4;
                  return (
                    <div key={day.key} className="flex flex-col items-center gap-1.5 h-full justify-end">
                      <span className="text-[10px] font-mono-tabular text-[#64686E]">
                        {day.count > 0 ? day.count : '·'}
                      </span>
                      <div className="w-full flex-1 flex items-end">
                        <div
                          className={`w-full rounded-t-md transition-all ${
                            day.revenue > 0 ? 'bg-[#0D1016]' : 'bg-[#ECEAE4]'
                          }`}
                          style={{ height: `${pct}%` }}
                          title={`${day.label}: ${formatMoney(day.revenue, store.currency)} (${day.count} orders)`}
                        />
                      </div>
                      <span className="text-[11px] font-medium text-[#52565C]">
                        {day.label}
                      </span>
                    </div>
                  );
                })}
              </div>

              {orders.length > 0 && (
                <div className="pt-3 border-t border-[#F0EEE9] space-y-2">
                  <div className="h-2 w-full rounded-full bg-[#F2F0EA] overflow-hidden flex">
                    {(['Delivered', 'Shipped', 'Processing', 'Pending', 'Cancelled'] as OrderStatus[]).map((st) => {
                      const count = metrics.statusCounts[st];
                      if (!count) return null;
                      return (
                        <div
                          key={st}
                          style={{ width: `${(count / orders.length) * 100}%` }}
                          className={`h-full ${PIPELINE_BAR_COLOR[st]}`}
                          title={`${st}: ${count}`}
                        />
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#52565C]">
                    {(['Delivered', 'Shipped', 'Processing', 'Pending', 'Cancelled'] as OrderStatus[]).map((st) => (
                      <span key={st} className="inline-flex items-center gap-1.5 font-mono-tabular">
                        <span className={`w-2 h-2 rounded-xs ${PIPELINE_BAR_COLOR[st]}`} />
                        <span className="font-sans">{st}:</span>
                        <span className="font-semibold text-[#121417]">{metrics.statusCounts[st]}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 space-y-4">
              <div className="bg-white border border-[#E4E2DC] rounded-2xl p-5 flex flex-col justify-between gap-4">
                <div>
                  <h3 className="text-sm font-semibold text-[#121417]">
                    Storefront Availability
                  </h3>
                  <p className="text-xs text-[#64686E] mt-1 leading-relaxed">
                    {store.published
                      ? `Live and accepting orders · ${metrics.pendingCount} pending fulfillment.`
                      : 'Paused for public visitors · Publish live to receive orders.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    runMutation(() => updateStoreDetails(store.id, { published: !store.published }))
                  }
                  className={`min-h-[42px] w-full px-4 py-2 text-xs font-semibold rounded-xl cursor-pointer transition-colors ${
                    store.published
                      ? 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                      : 'bg-emerald-600 text-white hover:bg-emerald-700'
                  }`}
                >
                  {store.published ? 'Pause Storefront' : 'Publish Storefront Live'}
                </button>
              </div>

              {metrics.lowStockProducts.length > 0 && (
                <div className="bg-white border border-amber-200 rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-800">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Low Stock Attention ({metrics.lowStockProducts.length})</span>
                  </div>
                  <div className="space-y-1.5">
                    {metrics.lowStockProducts.slice(0, 3).map((item) => (
                      <div key={item.id} className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-[#121417] truncate">
                          {item.name} (<span className="font-mono-tabular text-amber-700">{item.stock} left</span>)
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            runMutation(() =>
                              updateProduct(store.id, item.id, { stock: item.stock + 10 })
                            )
                          }
                          className="px-2.5 py-1 text-[11px] font-medium bg-[#F6F5F1] hover:bg-[#ECEAE4] rounded-lg shrink-0 cursor-pointer"
                        >
                          +10 Stock
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white border border-[#E4E2DC] rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#F0EEE9] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#121417]">Recent Incoming Orders</h3>
              <button
                type="button"
                onClick={() => setSection('orders')}
                className="text-xs font-medium text-[#52565C] hover:text-[#121417] cursor-pointer"
              >
                View all
              </button>
            </div>
            {orders.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#64686E]">
                No customer orders yet. Publish and share your live link to start receiving orders.
              </div>
            ) : (
              <div className="divide-y divide-[#F0EEE9]">
                {orders.slice(0, 5).map((ord) => (
                  <button
                    key={ord.id}
                    type="button"
                    onClick={() => {
                      setSelectedOrder(ord);
                      setSection('orders');
                    }}
                    className="w-full px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-[#FAF9F6] text-left cursor-pointer transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#121417] font-mono-tabular">
                        {ord.orderNumber} · {ord.customerName}
                      </p>
                      <p className="text-xs text-[#64686E] truncate mt-0.5">
                        {ord.items.length} item(s) · {ord.paymentMethod}
                        {ord.promoCode ? ` · Code ${ord.promoCode}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className={`px-2 py-0.5 text-xs font-medium rounded border ${STATUS_STYLE[ord.status]}`}>
                        {ord.status}
                      </span>
                      <span className="font-mono-tabular text-xs font-semibold text-[#121417]">
                        {formatMoney(ord.total, store.currency)}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {section === 'products' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Search products, SKU, category..."
                className="w-full min-h-[44px] pl-10 pr-4 py-2 text-sm bg-white border border-[#E4E2DC] rounded-xl focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingProduct(null);
                setProductModalOpen(true);
              }}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0D1016] rounded-xl hover:bg-[#1C222E] whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Product</span>
            </button>
          </div>

          <div className="bg-white border border-[#E4E2DC] rounded-2xl overflow-hidden">
            {filteredProducts.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-sm font-medium text-[#121417] mb-1">No products found</p>
                <p className="text-xs text-[#64686E] mb-4">
                  Add a product to publish it to your live storefront.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingProduct(null);
                    setProductModalOpen(true);
                  }}
                  className="min-h-[44px] px-4 py-2 text-xs font-semibold text-white bg-[#0D1016] rounded-xl cursor-pointer"
                >
                  Add Product
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#FAF9F6] border-b border-[#E4E2DC] text-xs text-[#64686E]">
                    <tr>
                      <th className="px-5 py-3 font-medium">Product</th>
                      <th className="px-4 py-3 font-medium">Category</th>
                      <th className="px-4 py-3 font-medium text-right">Price</th>
                      <th className="px-4 py-3 font-medium text-right">Stock</th>
                      <th className="px-4 py-3 font-medium text-center">Visible</th>
                      <th className="px-4 py-3 font-medium text-center">Featured</th>
                      <th className="px-5 py-3 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EEE9]">
                    {filteredProducts.map((prod) => (
                      <tr key={prod.id} className="hover:bg-[#FAF9F6] transition-colors">
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3">
                            <div className="w-11 h-9 rounded-lg bg-stone-100 overflow-hidden shrink-0 border border-[#E4E2DC]">
                              <ProductVisual
                                src={prod.imageUrl}
                                alt={prod.name}
                                title={prod.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="font-medium text-[#121417] truncate max-w-[220px]">
                                {prod.name}
                              </p>
                              <p className="text-xs font-mono-tabular text-[#7B7F86] truncate max-w-[220px]">
                                {prod.sku}
                                {prod.variants ? ` · ${prod.variants}` : ''}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#52565C]">{prod.category}</td>
                        <td className="px-4 py-3 text-right font-mono-tabular text-xs font-medium">
                          <div>{formatMoney(prod.price, store.currency)}</div>
                          {prod.compareAtPrice > prod.price && (
                            <div className="text-slate-400 line-through">
                              {formatMoney(prod.compareAtPrice, store.currency)}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-mono-tabular text-xs">
                          <span
                            className={
                              prod.stock <= 0
                                ? 'text-red-600 font-semibold'
                                : prod.stock <= 5
                                  ? 'text-amber-700 font-semibold'
                                  : 'text-[#121417]'
                            }
                          >
                            {prod.stock}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              runMutation(() =>
                                updateProduct(store.id, prod.id, { active: !prod.active })
                              )
                            }
                            className={`min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border cursor-pointer ${
                              prod.active
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-100 text-slate-500 border-slate-200'
                            }`}
                          >
                            {prod.active ? (
                              <>
                                <Eye className="w-3 h-3" />
                                <span>Active</span>
                              </>
                            ) : (
                              <>
                                <EyeOff className="w-3 h-3" />
                                <span>Hidden</span>
                              </>
                            )}
                          </button>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              runMutation(() =>
                                updateProduct(store.id, prod.id, { featured: !prod.featured })
                              )
                            }
                            className={`min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg cursor-pointer ${
                              prod.featured
                                ? 'text-amber-500 bg-amber-50'
                                : 'text-slate-300 hover:text-slate-500'
                            }`}
                          >
                            <Star className="w-4 h-4 fill-current" />
                          </button>
                        </td>
                        <td className="px-5 py-3 text-right">
                          {confirmDeleteId === prod.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  await runMutation(() => deleteProduct(store.id, prod.id));
                                  setConfirmDeleteId(null);
                                }}
                                className="min-h-[32px] px-2.5 py-1 text-[11px] font-semibold bg-red-600 text-white rounded-lg hover:bg-red-700 cursor-pointer"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="min-h-[32px] px-2.5 py-1 text-[11px] font-medium text-[#52565C] border border-[#E4E2DC] rounded-lg hover:bg-[#FAF9F6] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingProduct(prod);
                                  setProductModalOpen(true);
                                }}
                                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-slate-500 hover:text-[#121417] hover:bg-[#F2F0EA] rounded-lg cursor-pointer"
                                aria-label={`Edit ${prod.name}`}
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(prod.id)}
                                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                                aria-label={`Delete ${prod.name}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {section === 'orders' && (
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-white border border-[#E4E2DC] rounded-xl overflow-x-auto">
              {(['All', ...ORDER_STATUSES] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setOrderStatusFilter(status)}
                  className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    orderStatusFilter === status
                      ? 'bg-[#0D1016] text-white'
                      : 'text-[#64686E] hover:text-[#121417]'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto">
              <div className="relative flex-1 md:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Search order # or customer..."
                  className="w-full min-h-[44px] pl-10 pr-4 py-2 text-sm bg-white border border-[#E4E2DC] rounded-xl focus:outline-none"
                />
              </div>
              <button
                type="button"
                disabled={filteredOrders.length === 0}
                onClick={handleExportOrdersCsv}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#121417] bg-white border border-[#E4E2DC] rounded-xl hover:bg-[#FAF9F6] disabled:opacity-40 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 bg-white border border-[#E4E2DC] rounded-2xl overflow-hidden">
              {filteredOrders.length === 0 ? (
                <div className="p-12 text-center text-sm text-[#64686E]">
                  No orders match the selected filter.
                </div>
              ) : (
                <div className="divide-y divide-[#F0EEE9]">
                  {filteredOrders.map((ord) => {
                    const phoneCheck = analyzePhoneRealness(ord.customerPhone);
                    return (
                      <button
                        key={ord.id}
                        type="button"
                        onClick={() => setSelectedOrder(ord)}
                        className={`w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                          selectedOrder?.id === ord.id
                            ? 'bg-[#F2F0EA]'
                            : 'hover:bg-[#FAF9F6]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="font-mono-tabular text-xs font-semibold text-[#121417]">
                              {ord.orderNumber}
                            </p>
                            {!phoneCheck.isLikelyReal && (
                              <span
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold rounded bg-rose-50 text-rose-700 border border-rose-200"
                                title={phoneCheck.flags[0] || 'Suspicious phone number'}
                              >
                                <ShieldAlert className="w-2.5 h-2.5" />
                                <span>Flagged #</span>
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#64686E] truncate mt-0.5">
                            {ord.customerName} · {ord.customerPhone} · {ord.paymentMethod}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className={`px-2 py-0.5 text-xs font-medium rounded border ${STATUS_STYLE[ord.status]}`}>
                            {ord.status}
                          </span>
                          <span className="font-mono-tabular text-xs font-semibold text-[#121417]">
                            {formatMoney(ord.total, store.currency)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 bg-white border border-[#E4E2DC] rounded-2xl p-5 sm:p-6">
              {!selectedOrder ? (
                <div className="py-12 text-center text-sm text-[#64686E]">
                  Select an order to inspect customer details and update fulfillment status.
                </div>
              ) : (
                (() => {
                  const liveOrder =
                    orders.find((o) => o.id === selectedOrder.id) || selectedOrder;
                  const createdMs = getTimestampMillis(liveOrder.createdAt);
                  const isTerminal =
                    liveOrder.status === 'Delivered' || liveOrder.status === 'Cancelled';

                  return (
                    <div className="space-y-5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-base font-semibold text-[#121417] font-mono-tabular">
                            {liveOrder.orderNumber}
                          </h3>
                          <p className="text-xs text-[#64686E] mt-0.5">
                            {createdMs
                              ? new Date(createdMs).toLocaleString()
                              : 'Just placed'}
                          </p>
                        </div>
                        <span className={`px-2.5 py-1 text-xs font-medium rounded border ${STATUS_STYLE[liveOrder.status]}`}>
                          {liveOrder.status}
                        </span>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-2">
                          Fulfillment Status
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          {ORDER_STATUSES.map((status) => (
                            <button
                              key={status}
                              type="button"
                              disabled={isTerminal || liveOrder.status === status}
                              onClick={() =>
                                runMutation(() =>
                                  updateOrderStatus(store.id, liveOrder.id, status, liveOrder.orderNumber)
                                )
                              }
                              className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-xl border transition-colors cursor-pointer disabled:opacity-50 ${
                                liveOrder.status === status
                                  ? 'bg-[#0D1016] text-white border-[#0D1016]'
                                  : 'bg-white text-slate-700 border-[#E4E2DC] hover:bg-[#FAF9F6]'
                              }`}
                            >
                              {status}
                            </button>
                          ))}
                        </div>
                        {isTerminal && (
                          <p className="text-[11px] text-[#64686E] mt-1.5">
                            Order has reached a final state ({liveOrder.status}).
                          </p>
                        )}
                      </div>

                      <div className="border-t border-[#F0EEE9] pt-4 text-xs space-y-1.5">
                        <p className="font-semibold text-[#121417]">Customer & Shipping</p>
                        <p className="text-slate-700">{liveOrder.customerName}</p>
                        <p className="text-[#64686E]">
                          {liveOrder.customerEmail} · {liveOrder.customerPhone}
                        </p>
                        <p className="text-slate-600">
                          {liveOrder.shippingAddress}, {liveOrder.city} {liveOrder.postalCode}
                        </p>
                        {liveOrder.notes && (
                          <p className="text-[#64686E] italic">Note: {liveOrder.notes}</p>
                        )}
                      </div>

                      <div className="border-t border-[#F0EEE9] pt-4">
                        <PhoneCourierInspector
                          compact
                          phone={liveOrder.customerPhone}
                          orders={activeInspectionOrders}
                          storeNameMap={storeNameMap}
                          currency={store.currency}
                          multiStoreLoaded={Boolean(networkOrders)}
                          loadingMultiStore={loadingMultiStore}
                          onLoadMultiStore={handleLoadMultiStoreOrders}
                          onOpenCourierTab={(phone) => {
                            setLookupPhone(phone);
                            setSection('courier');
                          }}
                        />
                      </div>

                      <div className="border-t border-[#F0EEE9] pt-4 space-y-2 text-xs">
                        <p className="font-semibold text-[#121417]">Line Items</p>
                        {liveOrder.items.map((item, idx) => (
                          <div key={idx} className="flex justify-between gap-2">
                            <span className="text-slate-700">
                              {item.quantity} × {item.name}
                            </span>
                            <span className="font-mono-tabular font-medium">
                              {formatMoney(item.price * item.quantity, store.currency)}
                            </span>
                          </div>
                        ))}
                        {Boolean(liveOrder.discountAmount && liveOrder.discountAmount > 0) && (
                          <div className="flex justify-between text-emerald-700">
                            <span>Promo ({liveOrder.promoCode || 'Discount'})</span>
                            <span className="font-mono-tabular">
                              -{formatMoney(liveOrder.discountAmount || 0, store.currency)}
                            </span>
                          </div>
                        )}
                        <div className="pt-2 border-t border-[#F0EEE9] flex justify-between font-semibold text-sm tabular-nums">
                          <span>Total ({liveOrder.paymentMethod})</span>
                          <span>{formatMoney(liveOrder.total, store.currency)}</span>
                        </div>
                      </div>
                    </div>
                  );
                })()
              )}
            </div>
          </div>
        </div>
      )}

      {section === 'courier' && (
        <div className="space-y-5">
          <div className="bg-white border border-[#E4E2DC] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-[#121417] flex items-center gap-2">
                  <Truck className="w-4 h-4 text-[#121417]" />
                  <span>Phone Authenticity &amp; Courier Success Rate Checker</span>
                </h3>
                <p className="text-xs text-[#64686E] mt-1">
                  Detect fake or synthetic numbers (repeated digits, sequences, invalid prefixes) and
                  verify delivery success rate across your stores &amp; courier services before shipping.
                </p>
              </div>
              {!networkOrders && (
                <button
                  type="button"
                  disabled={loadingMultiStore}
                  onClick={handleLoadMultiStoreOrders}
                  className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#121417] bg-[#F6F5F1] border border-[#E4E2DC] rounded-xl hover:bg-[#ECEAE4] shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{loadingMultiStore ? 'Scanning Stores...' : 'Scan All My Stores'}</span>
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  value={lookupPhone}
                  onChange={(e) => setLookupPhone(e.target.value)}
                  placeholder="Enter customer phone (e.g. 01712345678, +88018..., +1415...)"
                  className="w-full min-h-[44px] pl-10 pr-4 py-2 text-sm bg-[#FAF9F6] focus:bg-white border border-[#E4E2DC] rounded-xl font-mono-tabular focus:outline-none"
                />
              </div>
              {lookupPhone && (
                <button
                  type="button"
                  onClick={() => setLookupPhone('')}
                  className="min-h-[44px] px-4 py-2 text-xs font-medium text-[#52565C] bg-white border border-[#E4E2DC] rounded-xl hover:bg-[#FAF9F6] cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            {recentCustomerPhones.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-medium text-[#64686E]">Recent orders:</span>
                {recentCustomerPhones.map((item) => (
                  <button
                    key={item.phone}
                    type="button"
                    onClick={() => setLookupPhone(item.phone)}
                    className={`min-h-[30px] px-2.5 py-1 text-[11px] font-mono-tabular rounded-lg border transition-colors cursor-pointer ${
                      lookupPhone === item.phone
                        ? 'bg-[#0D1016] text-white border-[#0D1016]'
                        : 'bg-[#FAF9F6] text-[#121417] border-[#E4E2DC] hover:bg-[#F0EEE9]'
                    }`}
                  >
                    {item.phone} · <span className="font-sans">{item.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <PhoneCourierInspector
            phone={lookupPhone}
            orders={activeInspectionOrders}
            storeNameMap={storeNameMap}
            currency={store.currency}
            multiStoreLoaded={Boolean(networkOrders)}
            loadingMultiStore={loadingMultiStore}
            onLoadMultiStore={handleLoadMultiStoreOrders}
          />
        </div>
      )}

      {section === 'marketing' && (
        <div className="space-y-5">
          {/* Promo Codes Manager */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <form
              onSubmit={handleCreateCoupon}
              className="lg:col-span-5 bg-white border border-[#E4E2DC] rounded-2xl p-5 space-y-4"
            >
              <div>
                <h3 className="text-sm font-semibold text-[#121417]">Create Promo Code</h3>
                <p className="text-xs text-[#64686E] mt-0.5">
                  Shoppers can apply active codes during storefront checkout.
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Coupon Code</label>
                <input
                  type="text"
                  required
                  value={newCouponCode}
                  onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())}
                  placeholder="SAVE15"
                  maxLength={24}
                  className="w-full min-h-[42px] px-3 py-2 text-sm border border-[#E4E2DC] rounded-xl font-mono-tabular uppercase bg-[#FAF9F6] focus:bg-white"
                />
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Type</label>
                  <select
                    value={newCouponType}
                    onChange={(e) => setNewCouponType(e.target.value as 'percent' | 'fixed')}
                    className="w-full min-h-[42px] px-2.5 py-2 text-xs border border-[#E4E2DC] rounded-xl bg-[#FAF9F6]"
                  >
                    <option value="percent">Percent (%)</option>
                    <option value="fixed">Fixed ({store.currency})</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Value</label>
                  <input
                    type="number"
                    min="1"
                    step="0.5"
                    required
                    value={newCouponValue}
                    onChange={(e) => setNewCouponValue(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 text-xs border border-[#E4E2DC] rounded-xl font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Min Order</label>
                  <input
                    type="number"
                    min="0"
                    value={newCouponMinOrder}
                    onChange={(e) => setNewCouponMinOrder(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 text-xs border border-[#E4E2DC] rounded-xl font-mono-tabular"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={savingCoupon}
                className="w-full min-h-[42px] px-4 py-2 text-xs font-semibold text-white bg-[#0D1016] rounded-xl hover:bg-[#1C222E] disabled:opacity-50 cursor-pointer"
              >
                {savingCoupon ? 'Saving...' : 'Save Promo Code'}
              </button>
            </form>

            <div className="lg:col-span-7 bg-white border border-[#E4E2DC] rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#F0EEE9] flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#121417]">Active & Paused Promo Codes</h3>
                <span className="text-xs font-mono-tabular text-[#64686E]">{coupons.length} codes</span>
              </div>
              {coupons.length === 0 ? (
                <div className="p-10 text-center text-xs text-[#64686E]">
                  No promo codes yet. Create a discount code like WELCOME10 on the left.
                </div>
              ) : (
                <div className="divide-y divide-[#F0EEE9]">
                  {coupons.map((cp) => (
                    <div key={cp.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold font-mono-tabular text-[#121417]">
                          {cp.code}
                        </p>
                        <p className="text-xs text-[#64686E] mt-0.5">
                          {cp.discountType === 'percent'
                            ? `${cp.discountValue}% off`
                            : `${formatMoney(cp.discountValue, store.currency)} off`}
                          {cp.minOrderAmount > 0
                            ? ` · Min ${formatMoney(cp.minOrderAmount, store.currency)}`
                            : ' · No minimum'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            runMutation(() => toggleCouponActive(store.id, cp.id, !cp.active))
                          }
                          className={`min-h-[34px] px-3 py-1 text-xs font-medium rounded-lg border cursor-pointer ${
                            cp.active
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border-slate-200'
                          }`}
                        >
                          {cp.active ? 'Active' : 'Paused'}
                        </button>
                        <button
                          type="button"
                          onClick={() => runMutation(() => deleteCoupon(store.id, cp.id))}
                          aria-label={`Delete ${cp.code}`}
                          className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center text-slate-400 hover:text-red-600 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Newsletter Subscribers + Product Reviews */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-5 bg-white border border-[#E4E2DC] rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#F0EEE9] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#64686E]" />
                  <h3 className="text-sm font-semibold text-[#121417]">
                    Subscribers ({subscribers.length})
                  </h3>
                </div>
                <button
                  type="button"
                  disabled={subscribers.length === 0}
                  onClick={handleExportSubscribersCsv}
                  className="text-xs font-medium text-[#121417] hover:underline disabled:opacity-40 cursor-pointer"
                >
                  Export CSV
                </button>
              </div>
              {subscribers.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#64686E]">
                  Newsletter signups from your storefront footer appear here.
                </div>
              ) : (
                <div className="divide-y divide-[#F0EEE9] max-h-72 overflow-y-auto">
                  {subscribers.map((sub) => (
                    <div key={sub.id} className="px-5 py-3 flex items-center justify-between gap-2 text-xs">
                      <span className="text-[#121417] truncate">{sub.email}</span>
                      <button
                        type="button"
                        onClick={() => runMutation(() => deleteSubscriber(store.id, sub.id))}
                        aria-label={`Remove ${sub.email}`}
                        className="text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-7 bg-white border border-[#E4E2DC] rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#F0EEE9] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-[#64686E]" />
                  <h3 className="text-sm font-semibold text-[#121417]">
                    Product Reviews ({reviews.length})
                  </h3>
                </div>
              </div>
              {reviews.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#64686E]">
                  Customer reviews submitted on storefront products appear here.
                </div>
              ) : (
                <div className="divide-y divide-[#F0EEE9] max-h-72 overflow-y-auto">
                  {reviews.map((rev) => {
                    const prodName =
                      products.find((p) => p.id === rev.productId)?.name || 'Product';
                    return (
                      <div key={rev.id} className="px-5 py-3.5 flex items-start justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[#121417]">{rev.authorName}</span>
                            <span className="text-amber-500 font-mono-tabular">
                              {'★'.repeat(rev.rating)}
                            </span>
                            <span className="text-[#64686E] truncate">· {prodName}</span>
                          </div>
                          <p className="font-medium text-[#121417] mt-0.5">{rev.title}</p>
                          <p className="text-[#64686E] mt-0.5 line-clamp-2">{rev.comment}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => runMutation(() => deleteProductReview(store.id, rev.id))}
                          aria-label="Delete review"
                          className="text-slate-400 hover:text-red-600 shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {section === 'branding' && (
        <StoreBrandingEditor store={store} onDeleted={onBackToStudio} />
      )}

      {productModalOpen && (
        <ProductEditorModal
          store={store}
          ownerId={ownerId}
          existingProduct={editingProduct}
          onClose={() => {
            setProductModalOpen(false);
            setEditingProduct(null);
          }}
        />
      )}

      {shareModalOpen && (
        <ShareDomainModal
          store={store}
          products={products}
          isOpen={shareModalOpen}
          justPublished={store.published}
          onClose={() => setShareModalOpen(false)}
          onOpenStorefront={onOpenStorefront}
        />
      )}
    </div>
  );
}

function StoreBrandingEditor({
  store,
  onDeleted,
}: {
  store: StoreData;
  onDeleted: () => void;
}) {
  const [brandName, setBrandName] = useState(store.brandName);
  const [tagline, setTagline] = useState(store.tagline);
  const [stylePreset, setStylePreset] = useState<StylePreset>(store.stylePreset);
  const [accentColor, setAccentColor] = useState(store.accentColor);
  const [fontPair, setFontPair] = useState<StoreFontPair>(
    store.fontPair || STYLE_PRESETS[store.stylePreset]?.defaultFontPair || 'Couture'
  );
  const [heroLayout, setHeroLayout] = useState<HeroLayout>(
    store.heroLayout || STYLE_PRESETS[store.stylePreset]?.defaultHeroLayout || 'Split'
  );
  const [architecture, setArchitecture] = useState<StoreArchitecture>(
    store.architecture || STYLE_PRESETS[store.stylePreset]?.defaultArchitecture || 'AtelierEditorial'
  );
  const [logoType, setLogoType] = useState<'icon' | 'image'>(store.logoType);
  const [logoIcon, setLogoIcon] = useState(store.logoIcon);
  const [logoUrl, setLogoUrl] = useState(store.logoUrl);
  const [currency, setCurrency] = useState<CurrencyCode>(store.currency);
  const [heroTitle, setHeroTitle] = useState(store.heroTitle);
  const [heroSubtitle, setHeroSubtitle] = useState(store.heroSubtitle);
  const [heroCta, setHeroCta] = useState(store.heroCta);
  const [announcementText, setAnnouncementText] = useState(store.announcementText);
  const [brandStoryHeadline, setBrandStoryHeadline] = useState(store.brandStoryHeadline);
  const [brandStoryBody, setBrandStoryBody] = useState(store.brandStoryBody);
  const [whatsappNumber, setWhatsappNumber] = useState(store.whatsappNumber);
  const [features, setFeatures] = useState<StoreFeatures>(store.features);
  const [published, setPublished] = useState(store.published);

  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmDeleteStore, setConfirmDeleteStore] = useState(false);
  const [deletingStore, setDeletingStore] = useState(false);

  const handleLogoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    try {
      const compressed = await compressImageFileToDataUrl(file, 160000);
      setLogoUrl(compressed);
      setLogoType('image');
    } catch (err) {
      setErrorMsg(formatAppError(err, 'Logo upload failed.'));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg('');
    setErrorMsg('');

    if (
      brandName.trim().length < 1 ||
      heroTitle.trim().length < 2 ||
      heroSubtitle.trim().length < 2 ||
      brandStoryHeadline.trim().length < 2 ||
      brandStoryBody.trim().length < 2
    ) {
      setErrorMsg('Please enter at least 2 characters for hero and brand story fields.');
      return;
    }

    setSaving(true);
    try {
      await updateStoreDetails(store.id, {
        brandName: brandName.trim(),
        tagline: tagline.trim(),
        stylePreset,
        fontPair,
        heroLayout,
        architecture,
        accentColor,
        logoType,
        logoIcon,
        logoUrl,
        currency,
        heroTitle: heroTitle.trim(),
        heroSubtitle: heroSubtitle.trim(),
        heroCta: heroCta.trim(),
        heroImage: STYLE_PRESETS[stylePreset].defaultHeroImage,
        announcementText: announcementText.trim(),
        brandStoryHeadline: brandStoryHeadline.trim(),
        brandStoryBody: brandStoryBody.trim(),
        whatsappNumber: whatsappNumber.trim(),
        features,
        published,
      });
      setSavedMsg('Storefront changes saved and live.');
      setTimeout(() => setSavedMsg(''), 3000);
    } catch (err) {
      setErrorMsg(formatAppError(err, 'Failed to save changes.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteStore = async () => {
    setDeletingStore(true);
    setErrorMsg('');
    try {
      await deleteStoreWithProducts(store.id, store.ownerId);
      onDeleted();
    } catch (err) {
      setErrorMsg(formatAppError(err, 'Could not delete storefront.'));
      setDeletingStore(false);
      setConfirmDeleteStore(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="bg-white border border-[#E4E2DC] rounded-2xl p-5 sm:p-8 space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#F0EEE9] pb-5">
        <div>
          <h2 className="text-base font-semibold text-[#121417]">
            Branding, Theme & Publish Status
          </h2>
          <p className="text-xs text-[#64686E] mt-0.5">
            Changes update your hosted storefront immediately.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={published}
          onClick={() => setPublished((p) => !p)}
          className="inline-flex items-center gap-3 text-xs font-semibold cursor-pointer"
        >
          <span className="text-[#121417]">Storefront Published Live</span>
          <span
            className={`w-10 h-5.5 rounded-full p-0.5 transition-colors flex items-center ${
              published ? 'bg-emerald-600 justify-end' : 'bg-slate-300 justify-start'
            }`}
          >
            <span className="w-4.5 h-4.5 rounded-full bg-white shadow-xs" />
          </span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">Brand Name</label>
          <input
            type="text"
            required
            value={brandName}
            onChange={(e) => setBrandName(e.target.value)}
            className="w-full min-h-[44px] px-3 py-2 text-sm border border-[#E4E2DC] rounded-xl bg-[#FAF9F6] focus:bg-white"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">Design Style Preset</label>
          <select
            value={stylePreset}
            onChange={(e) => {
              const nextPreset = e.target.value as StylePreset;
              setStylePreset(nextPreset);
              setFontPair(STYLE_PRESETS[nextPreset].defaultFontPair);
              setHeroLayout(STYLE_PRESETS[nextPreset].defaultHeroLayout);
              setArchitecture(STYLE_PRESETS[nextPreset].defaultArchitecture);
            }}
            className="w-full min-h-[44px] px-3 py-2 text-sm border border-[#E4E2DC] rounded-xl bg-[#FAF9F6] focus:bg-white"
          >
            {(Object.keys(STYLE_PRESETS) as StylePreset[]).map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">Design Architecture</label>
          <select
            value={architecture}
            onChange={(e) => setArchitecture(e.target.value as StoreArchitecture)}
            className="w-full min-h-[44px] px-3 py-2 text-sm border border-[#E4E2DC] rounded-xl bg-[#FAF9F6] focus:bg-white"
          >
            {(Object.keys(STORE_ARCHITECTURE_OPTIONS) as StoreArchitecture[]).map((archKey) => (
              <option key={archKey} value={archKey}>
                {STORE_ARCHITECTURE_OPTIONS[archKey].label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">Typography &amp; Hero</label>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={fontPair}
              onChange={(e) => setFontPair(e.target.value as StoreFontPair)}
              className="w-full min-h-[44px] px-2.5 py-2 text-xs border border-[#E4E2DC] rounded-xl bg-[#FAF9F6] focus:bg-white"
            >
              {(Object.keys(FONT_PAIR_OPTIONS) as StoreFontPair[]).map((fp) => (
                <option key={fp} value={fp}>
                  {FONT_PAIR_OPTIONS[fp].label}
                </option>
              ))}
            </select>
            <select
              value={heroLayout}
              onChange={(e) => setHeroLayout(e.target.value as HeroLayout)}
              className="w-full min-h-[44px] px-2.5 py-2 text-xs border border-[#E4E2DC] rounded-xl bg-[#FAF9F6] focus:bg-white"
            >
              {HERO_LAYOUT_OPTIONS.map((hl) => (
                <option key={hl.id} value={hl.id}>
                  {hl.label.split(' ')[0]}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">Store Currency</label>
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            className="w-full min-h-[44px] px-3 py-2 text-sm border border-[#E4E2DC] rounded-xl bg-[#FAF9F6] focus:bg-white"
          >
            {CURRENCY_OPTIONS.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-1 lg:col-span-3">
          <label className="block text-xs font-medium text-slate-700 mb-1.5">Architecture Note</label>
          <div className="min-h-[44px] px-3.5 py-2 text-xs text-[#64686E] border border-[#E4E2DC] rounded-xl bg-[#FAF9F6] flex items-center justify-between gap-3">
            <span>{STORE_ARCHITECTURE_OPTIONS[architecture].tagline}</span>
            <span className="font-mono-tabular text-[#121417] shrink-0">
              {STORE_ARCHITECTURE_OPTIONS[architecture].cardAspect}
            </span>
          </div>
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-700 mb-1.5">Tagline</label>
        <input
          type="text"
          required
          value={tagline}
          onChange={(e) => setTagline(e.target.value)}
          className="w-full min-h-[44px] px-3 py-2 text-sm border border-[#E4E2DC] rounded-xl bg-[#FAF9F6] focus:bg-white"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 border-t border-[#F0EEE9] pt-5">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-2">Brand Logo</label>
          <div className="flex items-center gap-3 mb-3">
            <BrandMark
              logoType={logoType}
              logoIcon={logoIcon}
              logoUrl={logoUrl}
              accentColor={accentColor}
              brandName={brandName}
              size="lg"
            />
            <div className="space-y-2">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setLogoType('icon')}
                  className={`px-3 py-1.5 text-xs rounded-lg border cursor-pointer ${
                    logoType === 'icon' ? 'bg-[#0D1016] text-white border-[#0D1016]' : 'border-[#E4E2DC]'
                  }`}
                >
                  Icon
                </button>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-[#E4E2DC] hover:bg-[#FAF9F6] cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload</span>
                  <input type="file" accept="image/*" onChange={handleLogoFile} className="sr-only" />
                </label>
              </div>
              {logoType === 'icon' && (
                <div className="flex flex-wrap gap-1.5">
                  {LOGO_ICON_OPTIONS.map((ic) => (
                    <button
                      key={ic}
                      type="button"
                      onClick={() => setLogoIcon(ic)}
                      className={`px-2 py-0.5 text-[11px] rounded border cursor-pointer ${
                        logoIcon === ic ? 'border-[#0D1016] bg-[#F2F0EA]' : 'border-[#E4E2DC]'
                      }`}
                    >
                      {ic}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-2">Accent Color</label>
          <div className="flex flex-wrap items-center gap-2">
            {ACCENT_SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setAccentColor(hex)}
                className={`w-8 h-8 rounded-full border-2 cursor-pointer ${
                  accentColor.toLowerCase() === hex.toLowerCase()
                    ? 'border-[#0D1016] scale-110'
                    : 'border-white shadow-sm'
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
            <input
              type="color"
              value={accentColor}
              onChange={(e) => setAccentColor(e.target.value)}
              className="w-8 h-8 rounded-lg border border-[#E4E2DC] p-0.5 cursor-pointer"
            />
          </div>
        </div>
      </div>

      <div className="border-t border-[#F0EEE9] pt-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Hero Headline</label>
            <input
              type="text"
              required
              value={heroTitle}
              onChange={(e) => setHeroTitle(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-[#E4E2DC] rounded-xl bg-[#FAF9F6] focus:bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Hero Button Label</label>
            <input
              type="text"
              required
              value={heroCta}
              onChange={(e) => setHeroCta(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-[#E4E2DC] rounded-xl bg-[#FAF9F6] focus:bg-white"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">Hero Subtitle</label>
          <textarea
            rows={2}
            required
            value={heroSubtitle}
            onChange={(e) => setHeroSubtitle(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-[#E4E2DC] rounded-xl bg-[#FAF9F6] focus:bg-white"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Announcement Banner Text</label>
            <input
              type="text"
              value={announcementText}
              onChange={(e) => setAnnouncementText(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-[#E4E2DC] rounded-xl bg-[#FAF9F6] focus:bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">WhatsApp Support Number</label>
            <input
              type="text"
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-[#E4E2DC] rounded-xl bg-[#FAF9F6] focus:bg-white"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">Brand Story Headline</label>
          <input
            type="text"
            required
            value={brandStoryHeadline}
            onChange={(e) => setBrandStoryHeadline(e.target.value)}
            className="w-full min-h-[44px] px-3 py-2 text-sm border border-[#E4E2DC] rounded-xl bg-[#FAF9F6] focus:bg-white"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">Brand Story Body</label>
          <textarea
            rows={3}
            required
            value={brandStoryBody}
            onChange={(e) => setBrandStoryBody(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-[#E4E2DC] rounded-xl bg-[#FAF9F6] focus:bg-white"
          />
        </div>
      </div>

      <div className="border-t border-[#F0EEE9] pt-5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        {(
          [
            ['freeShippingBar', 'Free Shipping Bar'],
            ['flashSaleBanner', 'Flash Sale Banner'],
            ['expressCheckout', 'Express Checkout'],
            ['whatsappSupport', 'WhatsApp Support'],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={features[key]}
              onChange={(e) =>
                setFeatures((prev) => ({ ...prev, [key]: e.target.checked }))
              }
              className="w-4 h-4 rounded border-slate-300"
            />
            <span>{label}</span>
          </label>
        ))}
      </div>

      {errorMsg && <p className="text-xs text-red-600">{errorMsg}</p>}
      {savedMsg && <p className="text-xs text-emerald-700">{savedMsg}</p>}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="min-h-[44px] px-6 py-2.5 text-sm font-semibold text-white bg-[#0D1016] rounded-xl hover:bg-[#1C222E] disabled:opacity-50 cursor-pointer"
        >
          {saving ? 'Saving...' : 'Save Storefront Changes'}
        </button>
      </div>

      <div className="border-t border-[#F0EEE9] pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-red-700">Danger Zone · Delete Storefront</p>
          <p className="text-xs text-[#64686E] mt-0.5">
            Permanently removes this storefront and its catalog from your workspace.
          </p>
        </div>
        {confirmDeleteStore ? (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={deletingStore}
              onClick={handleDeleteStore}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-red-600 rounded-xl hover:bg-red-700 disabled:opacity-50 cursor-pointer"
            >
              {deletingStore ? 'Deleting...' : 'Confirm Delete Store'}
            </button>
            <button
              type="button"
              disabled={deletingStore}
              onClick={() => setConfirmDeleteStore(false)}
              className="min-h-[40px] px-3.5 py-2 text-xs font-medium text-[#52565C] border border-[#E4E2DC] rounded-xl hover:bg-[#FAF9F6] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDeleteStore(true)}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-red-600 border border-red-200 rounded-xl hover:bg-red-50 shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete Storefront</span>
          </button>
        )}
      </div>
    </form>
  );
}

function ProductEditorModal({
  store,
  ownerId,
  existingProduct,
  onClose,
}: {
  store: StoreData;
  ownerId: string;
  existingProduct: ProductData | null;
  onClose: () => void;
}) {
  const [name, setName] = useState(existingProduct?.name || '');
  const [description, setDescription] = useState(existingProduct?.description || '');
  const [price, setPrice] = useState(String(existingProduct?.price ?? 48));
  const [compareAtPrice, setCompareAtPrice] = useState(
    String(existingProduct?.compareAtPrice ?? 0)
  );
  const [stock, setStock] = useState(String(existingProduct?.stock ?? 25));
  const [sku, setSku] = useState(existingProduct?.sku || '');
  const [category, setCategory] = useState(
    existingProduct?.category || store.categories[0] || store.category
  );
  const [variants, setVariants] = useState(existingProduct?.variants || '');
  const [imageUrl, setImageUrl] = useState(
    existingProduct?.imageUrl || STUDIO_IMAGE_GALLERY[0].url
  );
  const [active, setActive] = useState(existingProduct?.active ?? true);
  const [featured, setFeatured] = useState(existingProduct?.featured ?? false);
  const [badgeText, setBadgeText] = useState(existingProduct?.badgeText || '');
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [enhancing, setEnhancing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    setUploadingImage(true);
    try {
      const compressed = await compressImageFileToDataUrl(file, 180000);
      setImageUrl(compressed);
      setUploadedFileName(file.name);
    } catch (err) {
      setErrorMsg(formatAppError(err, 'Image upload failed.'));
    } finally {
      setUploadingImage(false);
    }
  };

  const handleEnhanceCopy = async () => {
    if (!name.trim()) {
      setErrorMsg('Enter a product name first to generate copy.');
      return;
    }
    setEnhancing(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/enhance-product', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          category,
          brandName: store.brandName,
          stylePreset: store.stylePreset,
        }),
      });
      const rawBody = await res.text();
      let data: { description?: string; sku?: string; error?: string } = {};
      if (rawBody) {
        try {
          data = JSON.parse(rawBody) as { description?: string; sku?: string; error?: string };
        } catch {
          throw new Error(
            res.status === 404
              ? 'AI copy helper endpoint (/api/enhance-product) was not found on this deployment.'
              : `AI copy helper returned an unexpected response (HTTP ${res.status}).`
          );
        }
      }
      if (!res.ok) throw new Error(data.error || `Could not generate copy (HTTP ${res.status}).`);
      if (data.description) setDescription(data.description);
      if (data.sku && !sku.trim()) setSku(data.sku);
    } catch (err) {
      setErrorMsg(formatAppError(err, 'AI copy helper failed.'));
    } finally {
      setEnhancing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!name.trim() || !description.trim() || !sku.trim() || !category.trim()) {
      setErrorMsg('Name, description, SKU, and category are required.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim(),
        imageUrl: imageUrl.trim() || STUDIO_IMAGE_GALLERY[0].url,
        price: Math.max(0, Number(price) || 0),
        compareAtPrice: Math.max(0, Number(compareAtPrice) || 0),
        stock: Math.max(0, Math.round(Number(stock) || 0)),
        sku: sku.trim(),
        category: category.trim(),
        variants: variants.trim(),
        active,
        featured,
        badgeText: badgeText.trim(),
      };

      if (existingProduct) {
        await updateProduct(store.id, existingProduct.id, payload);
      } else {
        await createProduct(store.id, ownerId, payload);
      }
      onClose();
    } catch (err) {
      setErrorMsg(formatAppError(err, 'Failed to save product.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white border border-[#E4E2DC] rounded-t-3xl sm:rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden">
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto my-2.5" />
        <div className="px-6 py-4 border-b border-[#F0EEE9] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#121417]">
            {existingProduct ? `Edit ${existingProduct.name}` : 'Add New Product'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Product Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Travertine Candle Vessel"
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-[#E4E2DC] rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
              <input
                type="text"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-[#E4E2DC] rounded-xl"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-slate-700">Description</label>
              <button
                type="button"
                onClick={handleEnhanceCopy}
                disabled={enhancing}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-[#121417] cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{enhancing ? 'Drafting...' : 'Draft with AI'}</span>
              </button>
            </div>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe materials, dimensions, and everyday use..."
              className="w-full px-3 py-2 text-sm border border-[#E4E2DC] rounded-xl"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Price ({store.currency})</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-[#E4E2DC] rounded-xl font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Compare-at</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={compareAtPrice}
                onChange={(e) => setCompareAtPrice(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-[#E4E2DC] rounded-xl font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Stock</label>
              <input
                type="number"
                min="0"
                required
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-[#E4E2DC] rounded-xl font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">SKU</label>
              <input
                type="text"
                required
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="AT-104"
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-[#E4E2DC] rounded-xl font-mono-tabular"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Variants / Options (comma-separated)
              </label>
              <input
                type="text"
                value={variants}
                onChange={(e) => setVariants(e.target.value)}
                placeholder="S, M, L or Matte Sand, Obsidian"
                maxLength={160}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-[#E4E2DC] rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tag Label (Optional)</label>
              <input
                type="text"
                value={badgeText}
                onChange={(e) => setBadgeText(e.target.value)}
                placeholder="Bestseller or Limited Run"
                maxLength={40}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-[#E4E2DC] rounded-xl"
              />
            </div>
          </div>

          <div className="flex items-center gap-6 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300"
              />
              <span>Active on storefront</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300"
              />
              <span>Featured item</span>
            </label>
          </div>

          <div className="border-t border-[#F0EEE9] pt-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">Product Image</label>
                <p className="text-[11px] text-[#64686E]">
                  Upload a photo from your device or choose a studio preset below
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingImage}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#121417] bg-[#FAF9F6] border border-[#E4E2DC] rounded-xl hover:bg-[#F2F0EA] disabled:opacity-50 shrink-0 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingImage ? 'Processing...' : 'Choose File'}</span>
              </button>
            </div>

            {/* Active Selected / Uploaded Image Preview */}
            <div className="flex items-center gap-3.5 p-2.5 rounded-xl border border-[#E4E2DC] bg-[#FAF9F6]">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-24 aspect-[4/3] rounded-lg overflow-hidden border border-[#E4E2DC] bg-white shrink-0 cursor-pointer hover:opacity-90"
                title="Click to upload a product image file"
              >
                <img
                  src={imageUrl}
                  alt={name || 'Selected product image'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </button>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-xs font-semibold text-[#121417] truncate">
                  {imageUrl.startsWith('data:image/')
                    ? uploadedFileName
                      ? `Uploaded: ${uploadedFileName}`
                      : 'Custom uploaded product image'
                    : STUDIO_IMAGE_GALLERY.find((g) => g.url === imageUrl)?.label ||
                      'Current product image'}
                </p>
                <p className="text-[11px] text-[#64686E]">
                  {imageUrl.startsWith('data:image/')
                    ? 'Compressed & ready to save to your storefront'
                    : 'Click the preview or "Choose File" to upload your own photo'}
                </p>
              </div>
              {imageUrl.startsWith('data:image/') && (
                <button
                  type="button"
                  onClick={() => {
                    setImageUrl(STUDIO_IMAGE_GALLERY[0].url);
                    setUploadedFileName('');
                  }}
                  className="min-h-[32px] px-2.5 py-1 text-[11px] font-medium text-slate-600 border border-[#E4E2DC] bg-white rounded-lg hover:bg-slate-50 shrink-0 cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {STUDIO_IMAGE_GALLERY.map((asset) => (
                <button
                  key={asset.url}
                  type="button"
                  onClick={() => {
                    setImageUrl(asset.url);
                    setUploadedFileName('');
                  }}
                  className={`aspect-[4/3] rounded-xl overflow-hidden border-2 cursor-pointer ${
                    imageUrl === asset.url ? 'border-[#0D1016]' : 'border-transparent'
                  }`}
                  title={asset.label}
                >
                  <img
                    src={asset.url}
                    alt={asset.label}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          </div>

          {errorMsg && <p className="text-xs text-red-600">{errorMsg}</p>}

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 text-xs font-medium text-slate-700 border border-[#E4E2DC] rounded-xl hover:bg-[#FAF9F6] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 py-2 text-xs font-semibold text-white bg-[#0D1016] rounded-xl hover:bg-[#1C222E] disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving...' : existingProduct ? 'Save Changes' : 'Create Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
