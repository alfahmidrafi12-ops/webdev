import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { User } from 'firebase/auth';
import {
  Check,
  Clock,
  Copy,
  Heart,
  LogOut,
  Mail,
  MapPin,
  Package,
  Phone,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { CurrencyCode, OrderData, OrderStatus, StoreData } from '../types/commerce';
import { formatMoney, StyleThemeConfig } from '../lib/storePresets';
import { getTimestampMillis, subscribeToCustomerOrders } from '../lib/firestoreService';
import { ProductVisual } from './ProductVisual';

interface CustomerAccountModalProps {
  open: boolean;
  store: StoreData;
  theme: StyleThemeConfig;
  accentText: string;
  currentUser: User | null;
  wishlistCount: number;
  savedProfile: {
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    shippingAddress: string;
    city: string;
    postalCode: string;
  };
  onClose: () => void;
  onOpenSignIn: () => void;
  onSignOut: () => Promise<void>;
  onTrackOrder: (orderNumber: string) => void;
  onOpenWishlist: () => void;
  onClearSavedAddress: () => void;
}

const STATUS_BADGE: Record<OrderStatus, string> = {
  Pending: 'bg-amber-500/15 text-amber-600 border-amber-500/30',
  Processing: 'bg-sky-500/15 text-sky-600 border-sky-500/30',
  Shipped: 'bg-indigo-500/15 text-indigo-600 border-indigo-500/30',
  Delivered: 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30',
  Cancelled: 'bg-rose-500/15 text-rose-600 border-rose-500/30',
};

function formatOrderDate(ts: unknown): string {
  const ms = getTimestampMillis(ts);
  if (!ms) return 'Just now';
  return new Date(ms).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getProviderLabel(user: User): string {
  const providerId = user.providerData?.[0]?.providerId || '';
  if (providerId === 'google.com') return 'Google Account';
  if (providerId === 'apple.com') return 'Apple ID';
  return 'Crecker Studio Email';
}

export function CustomerAccountModal({
  open,
  store,
  theme,
  accentText,
  currentUser,
  wishlistCount,
  savedProfile,
  onClose,
  onOpenSignIn,
  onSignOut,
  onTrackOrder,
  onOpenWishlist,
  onClearSavedAddress,
}: CustomerAccountModalProps) {
  const [activeTab, setActiveTab] = useState<'orders' | 'profile'>('orders');
  const [orders, setOrders] = useState<OrderData[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [ordersError, setOrdersError] = useState('');
  const [copiedOrderNum, setCopiedOrderNum] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (!open || !currentUser?.uid) {
      setOrders([]);
      setOrdersError('');
      setLoadingOrders(false);
      return;
    }

    setLoadingOrders(true);
    setOrdersError('');
    const unsub = subscribeToCustomerOrders(
      store.id,
      currentUser.uid,
      (list) => {
        setOrders(list);
        setLoadingOrders(false);
      },
      () => {
        setOrdersError('Could not load your order history right now.');
        setLoadingOrders(false);
      }
    );

    return () => unsub();
  }, [open, store.id, currentUser?.uid]);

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

  const totalSpent = useMemo(
    () =>
      orders
        .filter((o) => o.status !== 'Cancelled')
        .reduce((sum, o) => sum + (Number(o.total) || 0), 0),
    [orders]
  );

  const initials = useMemo(() => {
    const src =
      currentUser?.displayName ||
      savedProfile.customerName ||
      currentUser?.email ||
      'CS';
    const parts = src.trim().split(/\s+/);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return src.slice(0, 2).toUpperCase();
  }, [currentUser?.displayName, currentUser?.email, savedProfile.customerName]);

  const handleCopyOrder = async (orderNum: string) => {
    try {
      await navigator.clipboard.writeText(orderNum);
      setCopiedOrderNum(orderNum);
      window.setTimeout(
        () => setCopiedOrderNum((prev) => (prev === orderNum ? null : prev)),
        1800
      );
    } catch {
      // ignore clipboard errors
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

  const hasSavedAddress = Boolean(
    savedProfile.shippingAddress.trim() ||
      savedProfile.city.trim() ||
      savedProfile.customerPhone.trim()
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Customer Account & Order History"
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className={`${theme.cardBg} ${theme.textPrimary} border ${theme.border} rounded-t-3xl sm:rounded-2xl max-w-2xl w-full max-h-[88vh] flex flex-col shadow-2xl overflow-hidden`}
          >
            {/* Header */}
            <div className={`px-6 py-4 border-b ${theme.border} flex items-center justify-between gap-3 shrink-0`}>
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold shrink-0"
                  style={{ backgroundColor: store.accentColor, color: accentText }}
                >
                  {currentUser ? initials : <UserIcon className="w-4 h-4" />}
                </div>
                <div className="min-w-0">
                  <h2 className={`text-base font-semibold truncate ${theme.headingClass}`}>
                    {currentUser
                      ? currentUser.displayName || savedProfile.customerName || 'My Account'
                      : 'Customer Account'}
                  </h2>
                  <p className={`text-[11px] truncate ${theme.textMuted}`}>
                    {currentUser
                      ? `${currentUser.email || 'Verified Crecker Studio Account'} · ${store.brandName}`
                      : `Sign in with Crecker Studio to view orders at ${store.brandName}`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close account modal"
                className={`min-h-[38px] min-w-[38px] flex items-center justify-center ${theme.textMuted} hover:opacity-75 cursor-pointer`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!currentUser ? (
              <div className="p-6 sm:p-8 text-center space-y-5 overflow-y-auto">
                <div className={`w-14 h-14 mx-auto rounded-2xl border ${theme.border} ${theme.surfaceBg} flex items-center justify-center`}>
                  <img
                    src="/assets/aistudio/Metallic_C_and_S_Emblem_88927f2e.png"
                    alt="Crecker Studio"
                    className="w-9 h-9 rounded-lg object-cover bg-black"
                  />
                </div>
                <div className="space-y-1.5 max-w-sm mx-auto">
                  <h3 className={`text-lg font-semibold ${theme.headingClass}`}>
                    Sign in to view your Account &amp; Orders
                  </h3>
                  <p className={`text-xs leading-relaxed ${theme.textMuted}`}>
                    Connect your Crecker Studio account to check your profile details, saved delivery
                    preferences, and real-time order history on {store.brandName}.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={onOpenSignIn}
                    className={`w-full sm:w-auto min-h-[44px] px-6 py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer ${theme.radiusButton}`}
                    style={{ backgroundColor: store.accentColor, color: accentText }}
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>Sign In with Crecker Studio</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenWishlist}
                    className={`w-full sm:w-auto min-h-[44px] px-5 py-2.5 text-xs font-medium border ${theme.border} inline-flex items-center justify-center gap-1.5 hover:opacity-80 cursor-pointer ${theme.radiusButton}`}
                  >
                    <Heart className="w-3.5 h-3.5 text-rose-500" />
                    <span>Wishlist ({wishlistCount})</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Tabs */}
                <div className={`grid grid-cols-2 border-b ${theme.border} text-xs font-medium shrink-0`}>
                  <button
                    type="button"
                    onClick={() => setActiveTab('orders')}
                    className={`py-3 border-b-2 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      activeTab === 'orders'
                        ? 'border-current font-semibold'
                        : `border-transparent ${theme.textMuted}`
                    }`}
                  >
                    <Package className="w-3.5 h-3.5" />
                    <span>Order History ({orders.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('profile')}
                    className={`py-3 border-b-2 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      activeTab === 'profile'
                        ? 'border-current font-semibold'
                        : `border-transparent ${theme.textMuted}`
                    }`}
                  >
                    <UserIcon className="w-3.5 h-3.5" />
                    <span>Account Info</span>
                  </button>
                </div>

                {/* Body */}
                <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
                  {activeTab === 'orders' ? (
                    loadingOrders ? (
                      <div className="space-y-3">
                        {[1, 2].map((n) => (
                          <div
                            key={n}
                            className={`h-28 rounded-xl border ${theme.border} ${theme.surfaceBg} animate-pulse`}
                          />
                        ))}
                      </div>
                    ) : ordersError ? (
                      <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/10 text-xs text-rose-600">
                        {ordersError}
                      </div>
                    ) : orders.length === 0 ? (
                      <div className="py-10 text-center space-y-3">
                        <div className={`w-12 h-12 mx-auto rounded-2xl border ${theme.border} ${theme.surfaceBg} flex items-center justify-center`}>
                          <ShoppingBag className={`w-5 h-5 ${theme.textMuted}`} />
                        </div>
                        <div>
                          <p className="text-sm font-semibold">No orders placed yet</p>
                          <p className={`text-xs mt-1 max-w-xs mx-auto ${theme.textMuted}`}>
                            Orders you place on {store.brandName} while signed into this Crecker Studio
                            account will appear here with live fulfillment updates.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={onClose}
                          className={`min-h-[40px] px-5 py-2 text-xs font-semibold cursor-pointer ${theme.radiusButton}`}
                          style={{ backgroundColor: store.accentColor, color: accentText }}
                        >
                          Continue Shopping
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3.5">
                        {orders.map((order) => {
                          const badgeCls =
                            STATUS_BADGE[order.status] ||
                            'bg-slate-500/15 text-slate-600 border-slate-500/30';
                          const orderCurrency = (order.currency || store.currency) as CurrencyCode;
                          return (
                            <div
                              key={order.id}
                              className={`border ${theme.border} ${theme.surfaceBg} ${theme.radiusCard} p-4 space-y-3 text-xs`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-current/10">
                                <div>
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono-tabular font-semibold text-sm">
                                      {order.orderNumber}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleCopyOrder(order.orderNumber)}
                                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border ${theme.border} text-[10px] hover:opacity-80 cursor-pointer`}
                                      title="Copy order number"
                                    >
                                      {copiedOrderNum === order.orderNumber ? (
                                        <>
                                          <Check className="w-2.5 h-2.5 text-emerald-600" />
                                          <span>Copied</span>
                                        </>
                                      ) : (
                                        <>
                                          <Copy className="w-2.5 h-2.5" />
                                          <span>Copy</span>
                                        </>
                                      )}
                                    </button>
                                  </div>
                                  <p className={`text-[11px] mt-0.5 inline-flex items-center gap-1 ${theme.textMuted}`}>
                                    <Clock className="w-3 h-3" />
                                    <span>{formatOrderDate(order.createdAt)}</span>
                                  </p>
                                </div>

                                <span
                                  className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold border ${badgeCls}`}
                                >
                                  {order.status}
                                </span>
                              </div>

                              <div className="space-y-2">
                                {order.items.map((item, idx) => (
                                  <div key={idx} className="flex items-center gap-3">
                                    <div className={`w-11 h-9 rounded-lg overflow-hidden ${theme.cardBg} shrink-0 border ${theme.border}`}>
                                      <ProductVisual
                                        src={item.imageUrl || ''}
                                        alt={item.name}
                                        title={item.name}
                                        isDark={theme.isDark}
                                        className="w-full h-full object-cover"
                                      />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <p className="font-medium truncate">{item.name}</p>
                                      <p className={`text-[11px] ${theme.textMuted}`}>
                                        Qty {item.quantity} × {formatMoney(item.price, orderCurrency)}
                                      </p>
                                    </div>
                                    <span className="font-mono-tabular font-medium shrink-0">
                                      {formatMoney(item.price * item.quantity, orderCurrency)}
                                    </span>
                                  </div>
                                ))}
                              </div>

                              <div className="pt-2.5 border-t border-current/10 flex flex-wrap items-center justify-between gap-2">
                                <div className={`text-[11px] ${theme.textMuted}`}>
                                  <span className="truncate block">
                                    Ship to: {order.shippingAddress}, {order.city} {order.postalCode}
                                  </span>
                                  <span className="font-medium">
                                    Total: {formatMoney(order.total, orderCurrency)} · {order.paymentMethod}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => onTrackOrder(order.orderNumber)}
                                  className={`min-h-[34px] px-3 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${theme.radiusButton}`}
                                  style={{ backgroundColor: store.accentColor, color: accentText }}
                                >
                                  <Package className="w-3.5 h-3.5" />
                                  <span>Track Live</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )
                  ) : (
                    <div className="space-y-4">
                      {/* Stats strip */}
                      <div className="grid grid-cols-3 gap-2.5">
                        <div className={`p-3.5 border ${theme.border} ${theme.surfaceBg} ${theme.radiusCard}`}>
                          <p className={`text-[10px] uppercase tracking-wider ${theme.textMuted}`}>
                            Orders
                          </p>
                          <p className="text-lg font-semibold font-mono-tabular mt-0.5">
                            {orders.length}
                          </p>
                        </div>
                        <div className={`p-3.5 border ${theme.border} ${theme.surfaceBg} ${theme.radiusCard}`}>
                          <p className={`text-[10px] uppercase tracking-wider ${theme.textMuted}`}>
                            Total Spent
                          </p>
                          <p className="text-lg font-semibold font-mono-tabular mt-0.5 truncate">
                            {formatMoney(totalSpent, store.currency)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={onOpenWishlist}
                          className={`p-3.5 border ${theme.border} ${theme.surfaceBg} ${theme.radiusCard} text-left hover:opacity-85 cursor-pointer`}
                        >
                          <p className={`text-[10px] uppercase tracking-wider ${theme.textMuted}`}>
                            Wishlist
                          </p>
                          <p className="text-lg font-semibold font-mono-tabular mt-0.5 inline-flex items-center gap-1.5">
                            <span>{wishlistCount}</span>
                            <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
                          </p>
                        </button>
                      </div>

                      {/* Crecker Studio Identity Card */}
                      <div className={`p-4 border ${theme.border} ${theme.surfaceBg} ${theme.radiusCard} space-y-3 text-xs`}>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <img
                              src="/assets/aistudio/Metallic_C_and_S_Emblem_88927f2e.png"
                              alt="Crecker Studio"
                              className="w-6 h-6 rounded-lg object-cover bg-black shrink-0"
                            />
                            <span className="font-semibold">Crecker Studio Account</span>
                          </div>
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>{getProviderLabel(currentUser)}</span>
                          </span>
                        </div>

                        <div className="space-y-2 pt-1">
                          <div className="flex items-center gap-2">
                            <UserIcon className={`w-3.5 h-3.5 shrink-0 ${theme.textMuted}`} />
                            <span className={theme.textMuted}>Name:</span>
                            <span className="font-medium truncate">
                              {currentUser.displayName || savedProfile.customerName || 'Not set'}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Mail className={`w-3.5 h-3.5 shrink-0 ${theme.textMuted}`} />
                            <span className={theme.textMuted}>Email:</span>
                            <span className="font-medium truncate">
                              {currentUser.email || savedProfile.customerEmail || 'Not set'}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Package className={`w-3.5 h-3.5 shrink-0 ${theme.textMuted}`} />
                            <span className={theme.textMuted}>Account ID:</span>
                            <span className="font-mono-tabular text-[11px] truncate opacity-80">
                              {currentUser.uid.slice(0, 12)}…
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Saved Delivery Address Card */}
                      <div className={`p-4 border ${theme.border} ${theme.surfaceBg} ${theme.radiusCard} space-y-2.5 text-xs`}>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 font-semibold">
                            <MapPin className="w-3.5 h-3.5" />
                            <span>Saved Delivery Info</span>
                          </div>
                          {hasSavedAddress && (
                            <button
                              type="button"
                              onClick={onClearSavedAddress}
                              className={`inline-flex items-center gap-1 text-[11px] ${theme.textMuted} hover:text-rose-600 cursor-pointer`}
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Clear</span>
                            </button>
                          )}
                        </div>
                        {hasSavedAddress ? (
                          <div className={`space-y-1 ${theme.textMuted}`}>
                            {savedProfile.customerPhone && (
                              <p className="inline-flex items-center gap-1.5">
                                <Phone className="w-3 h-3" />
                                <span>{savedProfile.customerPhone}</span>
                              </p>
                            )}
                            {savedProfile.shippingAddress && (
                              <p>
                                {savedProfile.shippingAddress}
                                {savedProfile.city ? `, ${savedProfile.city}` : ''}
                                {savedProfile.postalCode ? ` ${savedProfile.postalCode}` : ''}
                              </p>
                            )}
                          </div>
                        ) : (
                          <p className={theme.textMuted}>
                            Your delivery details will save here automatically when you complete an
                            order.
                          </p>
                        )}
                      </div>

                      {/* Account Actions */}
                      <div className="flex flex-col sm:flex-row gap-2 pt-1">
                        <button
                          type="button"
                          onClick={onOpenSignIn}
                          className={`flex-1 min-h-[42px] px-4 py-2 text-xs font-semibold border ${theme.border} hover:opacity-80 cursor-pointer ${theme.radiusButton}`}
                        >
                          Switch Crecker Studio Account
                        </button>
                        <button
                          type="button"
                          onClick={handleSignOutClick}
                          disabled={signingOut}
                          className={`min-h-[42px] px-4 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 border border-rose-500/30 text-rose-600 hover:bg-rose-500/10 disabled:opacity-50 cursor-pointer ${theme.radiusButton}`}
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          <span>{signingOut ? 'Signing out...' : 'Sign Out'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
