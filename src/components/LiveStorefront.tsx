import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Heart,
  Mail,
  MessageCircle,
  Minus,
  Package,
  PackageCheck,
  Plus,
  Search,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Star,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import {
  CouponData,
  OrderData,
  OrderStatusRecord,
  PaymentMethod,
  ProductData,
  ReviewData,
  StoreData,
} from '../types/commerce';
import { formatMoney, getContrastTextColor, STYLE_PRESETS } from '../lib/storePresets';
import { formatAppError } from '../lib/firebase';
import {
  lookupCoupon,
  lookupOrderStatus,
  placeCustomerOrder,
  subscribeToPublicProducts,
  subscribeToStore,
  subscribeToStoreReviews,
  submitProductReview,
  subscribeToNewsletter,
  updateStoreDetails,
} from '../lib/firestoreService';
import { BrandMark } from './BrandMark';
import { ProductVisual } from './ProductVisual';
import { getStorePublicUrl } from './ShareDomainModal';

interface LiveStorefrontProps {
  slug: string;
  currentUserId?: string | null;
  onNavigateStudio: () => void;
  onNavigateAdmin: (storeId: string) => void;
}

interface CartEntry {
  key: string;
  product: ProductData;
  variant?: string;
  quantity: number;
}

type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'name';
type PolicyTab = 'shipping' | 'returns' | 'privacy';

function parseVariants(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((v) => v.trim())
    .filter((v) => v.length > 0 && v.toLowerCase() !== 'standard');
}

function makeCartKey(productId: string, variant?: string): string {
  return variant ? `${productId}::${variant}` : productId;
}

export function LiveStorefront({
  slug,
  currentUserId,
  onNavigateStudio,
  onNavigateAdmin,
}: LiveStorefrontProps) {
  const [store, setStore] = useState<StoreData | null>(null);
  const [loadingStore, setLoadingStore] = useState(true);
  const [notFoundOrPaused, setNotFoundOrPaused] = useState(false);

  const [products, setProducts] = useState<ProductData[]>([]);
  const [reviews, setReviews] = useState<ReviewData[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const [selectedProduct, setSelectedProduct] = useState<ProductData | null>(null);
  const [pdpVariant, setPdpVariant] = useState<string>('');
  const [pdpQuantity, setPdpQuantity] = useState(1);
  const [copiedProductLink, setCopiedProductLink] = useState(false);

  // Review composer inside PDP
  const [reviewFormOpen, setReviewFormOpen] = useState(false);
  const [reviewAuthor, setReviewAuthor] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewNotice, setReviewNotice] = useState('');

  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const [copiedOwnerLink, setCopiedOwnerLink] = useState(false);

  const [cart, setCart] = useState<CartEntry[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [recentOrders, setRecentOrders] = useState<string[]>([]);
  const [storageHydratedFor, setStorageHydratedFor] = useState<string | null>(null);

  const [cartOpen, setCartOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'bag' | 'saved'>('bag');
  const [checkoutStep, setCheckoutStep] = useState<'bag' | 'checkout' | 'confirmed'>('bag');

  // Promo code state
  const [promoInput, setPromoInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<CouponData | null>(null);
  const [promoFeedback, setPromoFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [checkingPromo, setCheckingPromo] = useState(false);

  // Checkout state
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Card');
  const [notes, setNotes] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<OrderData | null>(null);
  const [publishingLive, setPublishingLive] = useState(false);
  const [copiedOrderNumber, setCopiedOrderNumber] = useState(false);

  // Track Order modal
  const [trackOpen, setTrackOpen] = useState(false);
  const [trackInput, setTrackInput] = useState('');
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackedRecord, setTrackedRecord] = useState<OrderStatusRecord | null>(null);
  const [trackError, setTrackError] = useState('');

  // Newsletter & FAQ & Policy modal
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterBusy, setNewsletterBusy] = useState(false);
  const [newsletterState, setNewsletterState] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [policyModalTab, setPolicyModalTab] = useState<PolicyTab | null>(null);

  useEffect(() => {
    setLoadingStore(true);
    setNotFoundOrPaused(false);

    const unsubStore = subscribeToStore(
      slug,
      (data) => {
        if (!data) {
          setStore(null);
          setNotFoundOrPaused(true);
        } else {
          setStore(data);
          setNotFoundOrPaused(false);
          if (data.features.expressCheckout) {
            setPaymentMethod('Express Checkout');
          }
        }
        setLoadingStore(false);
      },
      () => {
        setStore(null);
        setNotFoundOrPaused(true);
        setLoadingStore(false);
      }
    );

    return () => unsubStore();
  }, [slug]);

  useEffect(() => {
    if (!store) return;
    const unsubProducts = subscribeToPublicProducts(store.id, (items) => {
      setProducts(items);
    });
    const unsubReviews = subscribeToStoreReviews(store.id, (list) => {
      setReviews(list);
    });
    return () => {
      unsubProducts();
      unsubReviews();
    };
  }, [store?.id]);

  // Hydrate persistent bag, wishlist & recent order receipts from localStorage
  useEffect(() => {
    if (!store?.id) return;
    try {
      const savedCartRaw = localStorage.getItem(`karto_bag_${store.id}`);
      if (savedCartRaw) {
        const parsed = JSON.parse(savedCartRaw);
        if (Array.isArray(parsed)) setCart(parsed);
      } else {
        setCart([]);
      }
      const savedWishRaw = localStorage.getItem(`karto_wish_${store.id}`);
      if (savedWishRaw) {
        const parsedWish = JSON.parse(savedWishRaw);
        if (Array.isArray(parsedWish)) setWishlistIds(parsedWish);
      } else {
        setWishlistIds([]);
      }
      const savedOrdersRaw = localStorage.getItem(`karto_orders_${store.id}`);
      if (savedOrdersRaw) {
        const parsedOrders = JSON.parse(savedOrdersRaw);
        if (Array.isArray(parsedOrders)) setRecentOrders(parsedOrders);
      } else {
        setRecentOrders([]);
      }
    } catch {
      // ignore storage errors
    }
    setStorageHydratedFor(store.id);
  }, [store?.id]);

  useEffect(() => {
    if (!store?.id || storageHydratedFor !== store.id) return;
    try {
      localStorage.setItem(`karto_bag_${store.id}`, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart, store?.id, storageHydratedFor]);

  useEffect(() => {
    if (!store?.id || storageHydratedFor !== store.id) return;
    try {
      localStorage.setItem(`karto_wish_${store.id}`, JSON.stringify(wishlistIds));
    } catch {
      // ignore
    }
  }, [wishlistIds, store?.id, storageHydratedFor]);

  // Support deep link ?product=<id>
  useEffect(() => {
    if (products.length === 0 || selectedProduct) return;
    const params = new URLSearchParams(window.location.search);
    const prodId = params.get('product');
    if (prodId) {
      const matched = products.find((p) => p.id === prodId);
      if (matched) {
        openProductModal(matched);
      }
    }
  }, [products]);

  const openProductModal = (product: ProductData) => {
    const vars = parseVariants(product.variants);
    setSelectedProduct(product);
    setPdpVariant(vars[0] || '');
    setPdpQuantity(1);
    setReviewFormOpen(false);
    setReviewNotice('');
    setCopiedProductLink(false);
  };

  const toggleWishlist = (productId: string) => {
    setWishlistIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [productId, ...prev]
    );
  };

  const categories = useMemo(() => {
    const set = new Set<string>(store?.categories || []);
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return ['All', ...Array.from(set)];
  }, [store?.categories, products]);

  const ratingByProduct = useMemo(() => {
    const map = new Map<string, { sum: number; count: number }>();
    reviews.forEach((r) => {
      const prev = map.get(r.productId) || { sum: 0, count: 0 };
      map.set(r.productId, { sum: prev.sum + r.rating, count: prev.count + 1 });
    });
    return map;
  }, [reviews]);

  const wishlistProducts = useMemo(
    () => products.filter((p) => wishlistIds.includes(p.id)),
    [products, wishlistIds]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (showSavedOnly && !wishlistIds.includes(p.id)) return false;
      const matchesCat = selectedCategory === 'All' || p.category === selectedCategory;
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });

    const sorted = [...list];
    if (sortBy === 'price-asc') {
      sorted.sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price-desc') {
      sorted.sort((a, b) => b.price - a.price);
    } else if (sortBy === 'name') {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
    } else {
      sorted.sort((a, b) => Number(b.featured) - Number(a.featured));
    }
    return sorted;
  }, [products, selectedCategory, showSavedOnly, wishlistIds, searchQuery, sortBy]);

  const addToCart = (
    product: ProductData,
    qty = 1,
    openCheckoutImmediately = false,
    chosenVariant?: string
  ) => {
    if (product.stock <= 0) return;
    const defaultVars = parseVariants(product.variants);
    const finalVariant = chosenVariant ?? (defaultVars[0] || undefined);
    const key = makeCartKey(product.id, finalVariant);

    setCart((prev) => {
      const idx = prev.findIndex((entry) => entry.key === key);
      if (idx >= 0) {
        const next = [...prev];
        const newQty = Math.min(product.stock, next[idx].quantity + qty);
        next[idx] = { ...next[idx], quantity: newQty };
        return next;
      }
      return [...prev, { key, product, variant: finalVariant, quantity: Math.min(product.stock, qty) }];
    });
    setJustAddedId(product.id);
    setTimeout(() => setJustAddedId((curr) => (curr === product.id ? null : curr)), 1200);
    setDrawerTab('bag');
    setCheckoutStep(openCheckoutImmediately ? 'checkout' : 'bag');
    setCartOpen(true);
  };

  const updateCartQty = (entryKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((entry) => {
          if (entry.key !== entryKey) return entry;
          const nextQty = entry.quantity + delta;
          if (nextQty <= 0) return null;
          return { ...entry, quantity: Math.min(entry.product.stock || 99, nextQty) };
        })
        .filter((x): x is CartEntry => x !== null)
    );
  };

  const removeFromCart = (entryKey: string) => {
    setCart((prev) => prev.filter((e) => e.key !== entryKey));
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const freeShippingThreshold = 75;
  const remainingForFreeShipping = Math.max(0, freeShippingThreshold - subtotal);
  const freeShippingPct = Math.min(100, Math.round((subtotal / freeShippingThreshold) * 100));

  const discountAmount = useMemo(() => {
    if (!appliedCoupon || subtotal <= 0) return 0;
    if (subtotal < appliedCoupon.minOrderAmount) return 0;
    const rawDiscount =
      appliedCoupon.discountType === 'percent'
        ? (subtotal * appliedCoupon.discountValue) / 100
        : appliedCoupon.discountValue;
    return Math.min(subtotal, Math.round(rawDiscount * 100) / 100);
  }, [appliedCoupon, subtotal]);

  const shippingFee =
    store?.features.freeShippingBar && subtotal >= freeShippingThreshold
      ? 0
      : cart.length > 0
        ? 8
        : 0;
  const orderTotal = Math.max(0, subtotal - discountAmount + shippingFee);

  const handleApplyPromo = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!store || !promoInput.trim()) return;
    setCheckingPromo(true);
    setPromoFeedback(null);
    try {
      const coupon = await lookupCoupon(store.id, promoInput);
      if (!coupon) {
        setAppliedCoupon(null);
        setPromoFeedback({ type: 'err', text: 'Promo code is invalid or expired.' });
        return;
      }
      if (subtotal < coupon.minOrderAmount) {
        setAppliedCoupon(null);
        setPromoFeedback({
          type: 'err',
          text: `Requires a minimum order of ${formatMoney(coupon.minOrderAmount, store.currency)}.`,
        });
        return;
      }
      setAppliedCoupon(coupon);
      setPromoFeedback({
        type: 'ok',
        text: `${coupon.code} applied (${
          coupon.discountType === 'percent'
            ? `${coupon.discountValue}% off`
            : `${formatMoney(coupon.discountValue, store.currency)} off`
        })`,
      });
    } finally {
      setCheckingPromo(false);
    }
  };

  const handleQuickPublish = async () => {
    if (!store || store.published) return;
    setPublishingLive(true);
    setCheckoutError('');
    try {
      await updateStoreDetails(store.id, { published: true });
    } catch (err) {
      setCheckoutError(formatAppError(err, 'Could not publish storefront.'));
    } finally {
      setPublishingLive(false);
    }
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store || cart.length === 0) return;
    setCheckoutError('');

    if (!store.published) {
      setCheckoutError('This storefront is currently in Draft/Paused mode. Publish it live to accept orders.');
      return;
    }

    if (
      customerName.trim().length < 1 ||
      customerEmail.trim().length < 3 ||
      !customerEmail.includes('@') ||
      customerPhone.trim().length < 3 ||
      shippingAddress.trim().length < 4 ||
      city.trim().length < 1 ||
      postalCode.trim().length < 1
    ) {
      setCheckoutError(
        'Please complete all required delivery details (including a valid email, phone, and street address of at least 4 characters).'
      );
      return;
    }

    setSubmittingOrder(true);
    try {
      const order = await placeCustomerOrder({
        storeId: store.id,
        ownerId: store.ownerId,
        currency: store.currency,
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
        shippingAddress: shippingAddress.trim(),
        city: city.trim(),
        postalCode: postalCode.trim(),
        paymentMethod,
        items: cart.map((entry) => ({
          productId: entry.product.id,
          name: (entry.variant
            ? `${entry.product.name} (${entry.variant})`
            : entry.product.name
          ).slice(0, 120),
          price: entry.product.price,
          quantity: entry.quantity,
          sku: entry.product.sku,
          imageUrl: entry.product.imageUrl,
        })),
        subtotal,
        discountAmount,
        promoCode: discountAmount > 0 && appliedCoupon ? appliedCoupon.code : '',
        shippingFee,
        total: orderTotal,
        notes: notes.trim(),
      });

      setConfirmedOrder(order);
      setCart([]);
      setAppliedCoupon(null);
      setPromoInput('');
      setPromoFeedback(null);
      setCheckoutStep('confirmed');

      setRecentOrders((prev) => {
        const next = [order.orderNumber, ...prev.filter((n) => n !== order.orderNumber)].slice(0, 5);
        try {
          localStorage.setItem(`karto_orders_${store.id}`, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    } catch (err) {
      setCheckoutError(formatAppError(err, 'Unable to place your order. Please try again.'));
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleTrackLookup = async (orderNum?: string) => {
    if (!store) return;
    const target = (orderNum ?? trackInput).trim().toUpperCase();
    if (orderNum) setTrackInput(target);
    if (!target) {
      setTrackError('Enter your order number (e.g. ORD-4821).');
      return;
    }
    setTrackingLoading(true);
    setTrackError('');
    try {
      const record = await lookupOrderStatus(store.id, target);
      if (!record) {
        setTrackedRecord(null);
        setTrackError(`No order found matching "${target}". Double-check your receipt number.`);
      } else {
        setTrackedRecord(record);
      }
    } finally {
      setTrackingLoading(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store || !selectedProduct) return;
    setSubmittingReview(true);
    setReviewNotice('');
    try {
      await submitProductReview(store.id, {
        productId: selectedProduct.id,
        authorName: reviewAuthor,
        rating: reviewRating,
        title: reviewTitle,
        comment: reviewComment,
      });
      setReviewAuthor('');
      setReviewTitle('');
      setReviewComment('');
      setReviewRating(5);
      setReviewFormOpen(false);
      setReviewNotice('Thank you! Your review is now live.');
    } catch (err) {
      setReviewNotice(formatAppError(err, 'Could not submit review.'));
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store) return;
    setNewsletterBusy(true);
    setNewsletterState(null);
    try {
      await subscribeToNewsletter(store.id, store.ownerId, newsletterEmail);
      setNewsletterEmail('');
      setNewsletterState({
        type: 'ok',
        text: 'Subscribed! Watch your inbox for drops and early promo codes.',
      });
    } catch (err) {
      setNewsletterState({
        type: 'err',
        text: formatAppError(err, 'Please enter a valid email address.'),
      });
    } finally {
      setNewsletterBusy(false);
    }
  };

  if (loadingStore) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-6">
        <div className="space-y-3 text-center">
          <div className="w-8 h-8 border-2 border-[#0D1016] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-stone-600">Loading storefront...</p>
        </div>
      </div>
    );
  }

  if (notFoundOrPaused || !store) {
    return (
      <div className="min-h-screen bg-[#F6F5F1] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E4E2DC] rounded-2xl p-8 text-center shadow-sm">
          <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h1 className="text-xl font-semibold text-[#121417] mb-2">
            Storefront unavailable
          </h1>
          <p className="text-sm text-[#64686E] mb-6">
            This storefront is either paused by the merchant or does not exist at this URL.
          </p>
          <button
            type="button"
            onClick={onNavigateStudio}
            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#0D1016] rounded-xl hover:bg-[#1C222E] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Karto Studio</span>
          </button>
        </div>
      </div>
    );
  }

  const theme = STYLE_PRESETS[store.stylePreset] || STYLE_PRESETS['Minimal Luxe'];
  const accentText = getContrastTextColor(store.accentColor);
  const isOwner = Boolean(currentUserId && currentUserId === store.ownerId);
  const showBanner =
    !bannerDismissed && (store.features.freeShippingBar || store.features.flashSaleBanner);

  const whatsappHref = store.whatsappNumber
    ? `https://wa.me/${store.whatsappNumber.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
        `Hi ${store.brandName}, I have a question about a product.`
      )}`
    : '';

  const selectedProductReviews = selectedProduct
    ? reviews.filter((r) => r.productId === selectedProduct.id)
    : [];
  const selectedProductStats = selectedProduct
    ? ratingByProduct.get(selectedProduct.id)
    : undefined;
  const selectedProductVariants = selectedProduct
    ? parseVariants(selectedProduct.variants)
    : [];

  const faqs = [
    {
      q: 'How fast do orders ship and arrive?',
      a: `In-stock items dispatch from ${store.brandName} within 24–48 business hours with tracked courier delivery. Complimentary shipping applies automatically to orders over ${formatMoney(freeShippingThreshold, store.currency)}.`,
    },
    {
      q: 'What is your return & exchange window?',
      a: 'Unused items in original packaging are eligible for a 14-day exchange or refund. Share your order number via Track Order or support to initiate a quick return label.',
    },
    {
      q: 'Which payment methods are accepted?',
      a: store.features.expressCheckout
        ? 'We support Express Checkout, major cards, and Cash on Delivery where available.'
        : 'We support major cards and Cash on Delivery where available, with promo codes applied right inside your shopping bag.',
    },
  ];

  const trackingSteps: Array<'Pending' | 'Processing' | 'Shipped' | 'Delivered'> = [
    'Pending',
    'Processing',
    'Shipped',
    'Delivered',
  ];
  const currentStepIdx =
    trackedRecord && trackedRecord.status !== 'Cancelled'
      ? trackingSteps.indexOf(trackedRecord.status as 'Pending' | 'Processing' | 'Shipped' | 'Delivered')
      : -1;

  return (
    <div className={`min-h-screen ${theme.pageBg} ${theme.textPrimary} ${theme.bodyClass}`}>
      {/* Owner Workspace Control Bar */}
      {isOwner && (
        <div className="bg-[#0D1016] text-white px-4 sm:px-6 py-2 text-xs flex flex-wrap items-center justify-between gap-3 border-b border-white/10">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onNavigateStudio}
              className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Studio</span>
            </button>
            <span className="text-slate-600">|</span>
            <span className="font-medium text-emerald-400 whitespace-nowrap">
              {store.published ? 'Live Storefront' : 'Draft Preview'}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {!store.published && (
              <button
                type="button"
                disabled={publishingLive}
                onClick={handleQuickPublish}
                className="px-2.5 py-1 rounded-md bg-emerald-500 text-white font-semibold hover:bg-emerald-600 disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                {publishingLive ? 'Publishing...' : 'Publish Live'}
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(getStorePublicUrl(store.slug));
                  setCopiedOwnerLink(true);
                  setTimeout(() => setCopiedOwnerLink(false), 2000);
                } catch {
                  // ignore
                }
              }}
              className="inline-flex items-center gap-1 text-slate-300 hover:text-white cursor-pointer whitespace-nowrap"
            >
              {copiedOwnerLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedOwnerLink ? 'Copied' : 'Copy Link'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateAdmin(store.id)}
              className="px-2.5 py-1 rounded-md bg-white text-[#0D1016] font-semibold hover:bg-slate-100 cursor-pointer whitespace-nowrap"
            >
              Manage in Admin
            </button>
          </div>
        </div>
      )}

      {/* Slim Dismissible Announcement Bar (<= 36px) */}
      {showBanner && (
        <div
          className="h-9 px-4 flex items-center justify-center relative text-xs font-medium"
          style={{ backgroundColor: store.accentColor, color: accentText }}
        >
          <span className="truncate max-w-[85vw]">
            {store.features.flashSaleBanner
              ? store.announcementText || 'Limited Release · Code WELCOME10 for 10% off'
              : `Complimentary shipping on orders over ${formatMoney(freeShippingThreshold, store.currency)} · Code WELCOME10`}
          </span>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="absolute right-3 p-1 opacity-75 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 3-Zone Top Bar Contract */}
      <header className={`sticky top-0 z-30 border-b ${theme.border} ${theme.pageBg}/95 backdrop-blur-md`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-6">
          <a
            href={`/store/${store.slug}`}
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <BrandMark
              logoType={store.logoType}
              logoIcon={store.logoIcon}
              logoUrl={store.logoUrl}
              accentColor={store.accentColor}
              brandName={store.brandName}
              size="sm"
            />
            <span className={`text-base sm:text-lg font-semibold ${theme.headingClass}`}>
              {store.brandName}
            </span>
          </a>

          <nav className={`hidden md:flex items-center gap-6 text-sm font-medium ${theme.textMuted}`}>
            <a href="#catalog" className="hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              Shop All
            </a>
            <a href="#featured" className="hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              Collections
            </a>
            <a href="#story" className="hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              Our Story
            </a>
            <button
              type="button"
              onClick={() => {
                setTrackError('');
                setTrackOpen(true);
              }}
              className="hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Track Order
            </button>
            {store.features.whatsappSupport && whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                Support
              </a>
            )}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setDrawerTab('bag');
                setCheckoutStep('bag');
                setCartOpen(true);
              }}
              className={`min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer ${theme.radiusButton}`}
              style={{ backgroundColor: store.accentColor, color: accentText }}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span className="tabular-nums">Bag ({cartCount})</span>
            </button>
          </div>
        </div>
      </header>

      {/* Editorial Hero Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-8">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className={`grid grid-cols-1 lg:grid-cols-12 overflow-hidden border ${theme.border} ${theme.cardBg} ${theme.radiusCard} items-stretch shadow-sm`}
        >
          <div className="lg:col-span-6 p-7 sm:p-12 lg:p-16 flex flex-col justify-center">
            <p className={`text-xs uppercase tracking-widest mb-3 ${theme.textMuted}`}>
              {store.category}
            </p>
            <h1
              className={`text-3xl sm:text-4xl lg:text-5xl font-semibold leading-[1.06] mb-4 ${theme.headingClass}`}
              style={{ textWrap: 'balance' }}
            >
              {store.heroTitle}
            </h1>
            <p className={`text-sm sm:text-base leading-relaxed mb-8 max-w-lg ${theme.textMuted}`}>
              {store.heroSubtitle}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href="#catalog"
                className={`min-h-[46px] inline-flex items-center justify-center px-6 py-3 text-sm font-semibold transition-opacity hover:opacity-90 whitespace-nowrap ${theme.radiusButton}`}
                style={{ backgroundColor: store.accentColor, color: accentText }}
              >
                {store.heroCta || 'Shop Collection'}
              </a>
              <button
                type="button"
                onClick={() => {
                  setTrackError('');
                  setTrackOpen(true);
                }}
                className={`min-h-[46px] inline-flex items-center justify-center px-5 py-3 text-sm font-medium border ${theme.border} hover:opacity-75 transition-opacity whitespace-nowrap cursor-pointer ${theme.radiusButton}`}
              >
                Track Order
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 min-h-[290px] lg:min-h-[480px] relative overflow-hidden">
            <ProductVisual
              src={store.heroImage}
              alt={store.brandName}
              title={store.brandName}
              isDark={theme.isDark}
              className="w-full h-full object-cover"
            />
          </div>
        </motion.div>

        {/* Store Trust Strip */}
        <div className={`grid grid-cols-2 lg:grid-cols-4 gap-4 py-6 mt-6 border-y ${theme.border} text-xs`}>
          <div className="flex items-center gap-3">
            <Truck className={`w-4 h-4 shrink-0 ${theme.textMuted}`} />
            <div>
              <p className="font-semibold">Tracked Dispatch</p>
              <p className={theme.textMuted}>Ships within 24–48 hours</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <PackageCheck className={`w-4 h-4 shrink-0 ${theme.textMuted}`} />
            <div>
              <p className="font-semibold">Inspected Quality</p>
              <p className={theme.textMuted}>Direct from {store.brandName}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ShieldCheck className={`w-4 h-4 shrink-0 ${theme.textMuted}`} />
            <div>
              <p className="font-semibold">Secure Checkout</p>
              <p className={theme.textMuted}>Card, Promo Codes & COD</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <MessageCircle className={`w-4 h-4 shrink-0 ${theme.textMuted}`} />
            <div>
              <p className="font-semibold">Direct Support</p>
              <p className={theme.textMuted}>14-day return assurance</p>
            </div>
          </div>
        </div>
      </section>

      {/* Catalog Section with Filter, Saved Toggle, Search, and Sort */}
      <section id="catalog" className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-8">
          <div id="featured" className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {categories.map((cat) => {
              const active = !showSavedOnly && selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setShowSavedOnly(false);
                    setSelectedCategory(cat);
                  }}
                  className={`min-h-[40px] px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${theme.radiusButton} ${
                    active ? '' : `${theme.surfaceBg} ${theme.textMuted} hover:opacity-80`
                  }`}
                  style={
                    active ? { backgroundColor: store.accentColor, color: accentText } : undefined
                  }
                >
                  {cat}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setShowSavedOnly((v) => !v)}
              className={`min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${theme.radiusButton} ${
                showSavedOnly ? '' : `${theme.surfaceBg} ${theme.textMuted} hover:opacity-80`
              }`}
              style={
                showSavedOnly
                  ? { backgroundColor: store.accentColor, color: accentText }
                  : undefined
              }
            >
              <Heart className={`w-3.5 h-3.5 ${showSavedOnly ? 'fill-current' : ''}`} />
              <span className="tabular-nums">Saved ({wishlistProducts.length})</span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative w-full sm:w-64">
              <Search className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${theme.textMuted}`} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products..."
                className={`w-full min-h-[40px] pl-9 pr-8 py-2 text-sm border ${theme.border} ${theme.cardBg} ${theme.radiusButton} focus:outline-none`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-1 ${theme.textMuted} hover:opacity-80 cursor-pointer`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort products"
              className={`min-h-[40px] px-3.5 py-2 text-xs font-medium border ${theme.border} ${theme.cardBg} ${theme.radiusButton} focus:outline-none`}
            >
              <option value="featured">Sort: Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="name">Name: A to Z</option>
            </select>
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <div className={`border ${theme.border} ${theme.cardBg} ${theme.radiusCard} p-12 text-center`}>
            <p className={`text-base font-medium mb-1 ${theme.headingClass}`}>
              {showSavedOnly ? 'No saved items yet' : 'No matching products found'}
            </p>
            <p className={`text-sm mb-4 ${theme.textMuted}`}>
              {showSavedOnly
                ? 'Tap the heart icon on any product to bookmark favorites for later.'
                : 'Try clearing your search filter or choosing another category.'}
            </p>
            {(showSavedOnly || searchQuery || selectedCategory !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setShowSavedOnly(false);
                  setSelectedCategory('All');
                  setSearchQuery('');
                }}
                className={`min-h-[40px] px-4 py-2 text-xs font-medium border ${theme.border} ${theme.radiusButton} cursor-pointer`}
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
            {filteredProducts.map((product) => {
              const discountPct =
                product.compareAtPrice > product.price
                  ? Math.round(
                      ((product.compareAtPrice - product.price) / product.compareAtPrice) * 100
                    )
                  : 0;
              const isJustAdded = justAddedId === product.id;
              const isSaved = wishlistIds.includes(product.id);
              const stats = ratingByProduct.get(product.id);
              const avgRating = stats ? (stats.sum / stats.count).toFixed(1) : null;
              const variants = parseVariants(product.variants);

              return (
                <article
                  key={product.id}
                  className={`group border ${theme.border} ${theme.cardBg} ${theme.radiusCard} overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5`}
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-stone-100 relative">
                    <button
                      type="button"
                      onClick={() => openProductModal(product)}
                      className="w-full h-full block text-left cursor-pointer"
                    >
                      <ProductVisual
                        src={product.imageUrl}
                        alt={product.name}
                        title={product.name}
                        isDark={theme.isDark}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleWishlist(product.id)}
                      aria-label={isSaved ? 'Remove from saved' : 'Save product'}
                      className={`absolute top-3 right-3 w-9 h-9 rounded-full flex items-center justify-center border transition-colors cursor-pointer ${
                        isSaved
                          ? 'bg-rose-600 border-rose-600 text-white'
                          : 'bg-white/90 border-black/10 text-[#181715] hover:bg-white'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                    </button>

                    <button
                      type="button"
                      onClick={() => openProductModal(product)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-3 right-3 px-3 py-1.5 text-[11px] font-medium bg-black/80 text-white rounded-lg cursor-pointer"
                    >
                      Quick View
                    </button>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                        <span className={`uppercase tracking-wider ${theme.textMuted}`}>
                          {product.category}
                        </span>
                        {avgRating ? (
                          <span className="inline-flex items-center gap-1 font-medium tabular-nums">
                            <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                            <span>{avgRating}</span>
                            <span className={theme.textMuted}>({stats?.count})</span>
                          </span>
                        ) : product.badgeText ? (
                          <span className={`font-medium ${theme.textMuted}`}>
                            {product.badgeText}
                          </span>
                        ) : null}
                      </div>

                      <button
                        type="button"
                        onClick={() => openProductModal(product)}
                        className="text-left w-full cursor-pointer"
                      >
                        <h3 className={`text-base font-semibold leading-snug mb-1.5 ${theme.headingClass}`}>
                          {product.name}
                        </h3>
                      </button>

                      <p className={`text-xs leading-relaxed line-clamp-2 ${theme.textMuted}`}>
                        {product.description}
                      </p>

                      {(variants.length > 1 || (product.stock > 0 && product.stock <= 5)) && (
                        <div className={`flex items-center gap-3 text-[11px] mt-2.5 ${theme.textMuted}`}>
                          {variants.length > 1 && <span>{variants.length} options</span>}
                          {product.stock > 0 && product.stock <= 5 && (
                            <span className="text-amber-600 font-medium">
                              Only {product.stock} left
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-3 border-t border-black/5">
                      <div className="tabular-nums">
                        <div className="flex items-baseline gap-2">
                          <span className="text-[15px] font-semibold">
                            {formatMoney(product.price, store.currency)}
                          </span>
                          {product.compareAtPrice > product.price && (
                            <span className={`text-xs line-through ${theme.textMuted}`}>
                              {formatMoney(product.compareAtPrice, store.currency)}
                            </span>
                          )}
                        </div>
                        {discountPct > 0 && (
                          <span className="text-[11px] text-emerald-600 font-medium">
                            Save {discountPct}%
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={product.stock <= 0}
                        onClick={() => addToCart(product, 1)}
                        className={`min-h-[40px] px-4 py-2 text-xs font-medium disabled:opacity-40 transition-opacity hover:opacity-90 whitespace-nowrap cursor-pointer ${theme.radiusButton}`}
                        style={{ backgroundColor: store.accentColor, color: accentText }}
                      >
                        {product.stock <= 0
                          ? 'Sold Out'
                          : isJustAdded
                            ? 'Added ✓'
                            : 'Add to Bag'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Brand Story / Craftsmanship Section */}
      <section id="story" className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className={`border ${theme.border} ${theme.surfaceBg} ${theme.radiusCard} p-8 sm:p-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center`}>
          <div className="lg:col-span-5">
            <p className={`text-xs uppercase tracking-wider mb-2 ${theme.textMuted}`}>
              Brand Story
            </p>
            <h2
              className={`text-2xl sm:text-3xl font-semibold leading-tight ${theme.headingClass}`}
              style={{ textWrap: 'balance' }}
            >
              {store.brandStoryHeadline}
            </h2>
          </div>
          <div className="lg:col-span-7">
            <p className={`text-base leading-relaxed ${theme.textMuted}`}>
              {store.brandStoryBody}
            </p>
          </div>
        </div>

        {/* Newsletter & Store FAQ */}
        <div id="faq" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className={`lg:col-span-5 border ${theme.border} ${theme.cardBg} ${theme.radiusCard} p-7 flex flex-col justify-between`}>
            <div>
              <p className={`text-xs uppercase tracking-wider mb-2 ${theme.textMuted}`}>
                Private Releases & Offers
              </p>
              <h3 className={`text-xl font-semibold mb-2 ${theme.headingClass}`}>
                Join the {store.brandName} list
              </h3>
              <p className={`text-sm leading-relaxed mb-5 ${theme.textMuted}`}>
                Receive restock notices, seasonal drops, and subscriber codes including{' '}
                <span className="font-mono-tabular font-semibold">WELCOME10</span> for 10% off your first order.
              </p>
            </div>

            <form onSubmit={handleNewsletterSubmit} className="space-y-2.5">
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Mail className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${theme.textMuted}`} />
                  <input
                    type="email"
                    required
                    value={newsletterEmail}
                    onChange={(e) => setNewsletterEmail(e.target.value)}
                    placeholder="you@example.com"
                    className={`w-full min-h-[44px] pl-10 pr-3.5 py-2 text-sm border ${theme.border} ${theme.pageBg} ${theme.radiusButton} focus:outline-none`}
                  />
                </div>
                <button
                  type="submit"
                  disabled={newsletterBusy}
                  className={`min-h-[44px] px-5 py-2 text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-50 whitespace-nowrap cursor-pointer ${theme.radiusButton}`}
                  style={{ backgroundColor: store.accentColor, color: accentText }}
                >
                  {newsletterBusy ? 'Joining...' : 'Subscribe'}
                </button>
              </div>
              {newsletterState && (
                <p
                  className={`text-xs ${
                    newsletterState.type === 'ok' ? 'text-emerald-600' : 'text-red-600'
                  }`}
                >
                  {newsletterState.text}
                </p>
              )}
            </form>
          </div>

          <div className={`lg:col-span-7 border ${theme.border} ${theme.cardBg} ${theme.radiusCard} p-7`}>
            <p className={`text-xs uppercase tracking-wider mb-2 ${theme.textMuted}`}>
              Store Information
            </p>
            <h3 className={`text-xl font-semibold mb-4 ${theme.headingClass}`}>
              Shipping, Returns & Checkout
            </h3>

            <div className={`divide-y ${theme.border}`}>
              {faqs.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={item.q} className="py-3 first:pt-1 last:pb-1">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="w-full flex items-center justify-between gap-4 text-left text-sm font-medium py-1 cursor-pointer"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        } ${theme.textMuted}`}
                      />
                    </button>
                    {isOpen && (
                      <p className={`text-xs leading-relaxed pt-1.5 pb-1 ${theme.textMuted}`}>
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Clean Footer */}
      <footer className={`border-t ${theme.border} mt-8`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col md:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <span className="font-semibold">{store.brandName}</span>
            <span className={theme.textMuted}>·</span>
            <span className={theme.textMuted}>{store.tagline}</span>
          </div>

          <div className={`flex flex-wrap items-center justify-center gap-5 ${theme.textMuted}`}>
            <button
              type="button"
              onClick={() => {
                setTrackError('');
                setTrackOpen(true);
              }}
              className="hover:underline cursor-pointer"
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={() => setPolicyModalTab('shipping')}
              className="hover:underline cursor-pointer"
            >
              Shipping &amp; Returns
            </button>
            <button
              type="button"
              onClick={() => setPolicyModalTab('privacy')}
              className="hover:underline cursor-pointer"
            >
              Privacy Policy
            </button>
            {store.features.whatsappSupport && whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 hover:underline"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp Support</span>
              </a>
            )}
            <span>© {new Date().getFullYear()} {store.brandName}</span>
          </div>
        </div>
      </footer>

      {/* Product Detail Modal */}
      {selectedProduct && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className={`${theme.cardBg} ${theme.textPrimary} border ${theme.border} rounded-t-3xl sm:rounded-2xl max-w-4xl w-full max-h-[92vh] overflow-y-auto shadow-2xl grid grid-cols-1 md:grid-cols-2`}
          >
            <div className="aspect-[4/3] md:aspect-auto md:h-full bg-stone-100 relative">
              <ProductVisual
                src={selectedProduct.imageUrl}
                alt={selectedProduct.name}
                title={selectedProduct.name}
                isDark={theme.isDark}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div>
                <div className="flex items-center justify-between gap-3 mb-3">
                  <span className={`text-xs uppercase tracking-wider truncate ${theme.textMuted}`}>
                    {selectedProduct.category} · {selectedProduct.sku}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleWishlist(selectedProduct.id)}
                      aria-label="Toggle wishlist"
                      className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg hover:opacity-75 cursor-pointer ${
                        wishlistIds.includes(selectedProduct.id) ? 'text-rose-600' : theme.textMuted
                      }`}
                    >
                      <Heart
                        className={`w-4 h-4 ${
                          wishlistIds.includes(selectedProduct.id) ? 'fill-current' : ''
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const shareUrl = `${getStorePublicUrl(store.slug)}?product=${selectedProduct.id}`;
                          await navigator.clipboard.writeText(shareUrl);
                          setCopiedProductLink(true);
                          setTimeout(() => setCopiedProductLink(false), 2000);
                        } catch {
                          // ignore
                        }
                      }}
                      aria-label="Copy product link"
                      className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg ${theme.textMuted} hover:opacity-75 cursor-pointer`}
                    >
                      {copiedProductLink ? (
                        <Check className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Share2 className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedProduct(null)}
                      aria-label="Close product details"
                      className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg ${theme.textMuted} hover:opacity-75 cursor-pointer`}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <h2 className={`text-2xl font-semibold mb-2 ${theme.headingClass}`}>
                  {selectedProduct.name}
                </h2>

                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div className="flex items-baseline gap-2.5 tabular-nums">
                    <span className="text-xl font-semibold">
                      {formatMoney(selectedProduct.price, store.currency)}
                    </span>
                    {selectedProduct.compareAtPrice > selectedProduct.price && (
                      <span className={`text-sm line-through ${theme.textMuted}`}>
                        {formatMoney(selectedProduct.compareAtPrice, store.currency)}
                      </span>
                    )}
                  </div>

                  {selectedProductStats ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      <span>
                        {(selectedProductStats.sum / selectedProductStats.count).toFixed(1)} ·{' '}
                        {selectedProductStats.count}{' '}
                        {selectedProductStats.count === 1 ? 'review' : 'reviews'}
                      </span>
                    </span>
                  ) : (
                    <span className={`text-xs ${theme.textMuted}`}>No reviews yet</span>
                  )}
                </div>

                <p className={`text-sm leading-relaxed mb-5 ${theme.textMuted}`}>
                  {selectedProduct.description}
                </p>

                {selectedProductVariants.length > 0 && (
                  <div className="mb-5">
                    <p className={`text-xs font-medium uppercase tracking-wider mb-2 ${theme.textMuted}`}>
                      Select Option
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {selectedProductVariants.map((variant) => {
                        const active = pdpVariant === variant;
                        return (
                          <button
                            key={variant}
                            type="button"
                            onClick={() => setPdpVariant(variant)}
                            className={`min-h-[38px] px-3.5 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${theme.radiusButton} ${
                              active ? 'border-transparent' : `${theme.border} ${theme.pageBg}`
                            }`}
                            style={
                              active
                                ? { backgroundColor: store.accentColor, color: accentText }
                                : undefined
                            }
                          >
                            {variant}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className={`text-xs space-y-1.5 ${theme.textMuted}`}>
                  <p>
                    Availability:{' '}
                    <span className="font-medium">
                      {selectedProduct.stock > 0
                        ? selectedProduct.stock <= 5
                          ? `Low Stock (${selectedProduct.stock} remaining)`
                          : `In Stock (${selectedProduct.stock} ready to ship)`
                        : 'Out of stock'}
                    </span>
                  </p>
                  <p>Dispatch: Ships within 24–48 hours with live tracking</p>
                </div>
              </div>

              <div className="space-y-2.5 pt-4 border-t border-black/10">
                <div className="flex items-center gap-3">
                  <div className={`inline-flex items-center border ${theme.border} ${theme.radiusButton}`}>
                    <button
                      type="button"
                      onClick={() => setPdpQuantity((q) => Math.max(1, q - 1))}
                      className="min-h-[44px] min-w-[40px] flex items-center justify-center hover:opacity-70 cursor-pointer"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-3 text-sm font-mono-tabular">{pdpQuantity}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setPdpQuantity((q) => Math.min(selectedProduct.stock || 99, q + 1))
                      }
                      className="min-h-[44px] min-w-[40px] flex items-center justify-center hover:opacity-70 cursor-pointer"
                      aria-label="Increase quantity"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={selectedProduct.stock <= 0}
                    onClick={() => {
                      addToCart(selectedProduct, pdpQuantity, false, pdpVariant || undefined);
                      setSelectedProduct(null);
                    }}
                    className={`min-h-[44px] flex-1 py-2.5 px-5 text-sm font-medium disabled:opacity-40 transition-opacity hover:opacity-90 cursor-pointer ${theme.radiusButton}`}
                    style={{ backgroundColor: store.accentColor, color: accentText }}
                  >
                    {selectedProduct.stock > 0 ? 'Add to Bag' : 'Out of Stock'}
                  </button>
                </div>

                {selectedProduct.stock > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      addToCart(selectedProduct, pdpQuantity, true, pdpVariant || undefined);
                      setSelectedProduct(null);
                    }}
                    className={`w-full min-h-[44px] py-2.5 px-5 text-xs font-semibold border ${theme.border} hover:opacity-80 transition-opacity cursor-pointer ${theme.radiusButton}`}
                  >
                    Buy Now · Express Checkout
                  </button>
                )}
              </div>

              {/* Verified Customer Reviews inside PDP */}
              <div className={`pt-4 border-t ${theme.border} space-y-3`}>
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider">
                    Customer Reviews ({selectedProductReviews.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setReviewFormOpen((v) => !v)}
                    className="text-xs font-medium underline underline-offset-4 cursor-pointer"
                  >
                    {reviewFormOpen ? 'Cancel' : 'Write a Review'}
                  </button>
                </div>

                {reviewNotice && (
                  <p className="text-xs text-emerald-600">{reviewNotice}</p>
                )}

                {reviewFormOpen && (
                  <form
                    onSubmit={handleSubmitReview}
                    className={`p-3.5 border ${theme.border} ${theme.surfaceBg} ${theme.radiusCard} space-y-2.5 text-xs`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span>Your Rating</span>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setReviewRating(star)}
                            className="p-0.5 cursor-pointer"
                            aria-label={`${star} stars`}
                          >
                            <Star
                              className={`w-4 h-4 ${
                                star <= reviewRating
                                  ? 'fill-amber-400 text-amber-400'
                                  : theme.textMuted
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      type="text"
                      required
                      value={reviewAuthor}
                      onChange={(e) => setReviewAuthor(e.target.value)}
                      placeholder="Your name"
                      className={`w-full min-h-[38px] px-3 py-1.5 border ${theme.border} ${theme.cardBg} ${theme.radiusButton}`}
                    />
                    <input
                      type="text"
                      required
                      value={reviewTitle}
                      onChange={(e) => setReviewTitle(e.target.value)}
                      placeholder="Review headline"
                      className={`w-full min-h-[38px] px-3 py-1.5 border ${theme.border} ${theme.cardBg} ${theme.radiusButton}`}
                    />
                    <textarea
                      required
                      rows={2}
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="How was the fit, materials, and delivery?"
                      className={`w-full px-3 py-2 border ${theme.border} ${theme.cardBg} ${theme.radiusButton} resize-none`}
                    />
                    <button
                      type="submit"
                      disabled={submittingReview}
                      className={`w-full min-h-[38px] px-4 py-2 font-semibold disabled:opacity-50 cursor-pointer ${theme.radiusButton}`}
                      style={{ backgroundColor: store.accentColor, color: accentText }}
                    >
                      {submittingReview ? 'Posting...' : 'Post Review'}
                    </button>
                  </form>
                )}

                {selectedProductReviews.length > 0 && (
                  <div className="space-y-2.5 max-h-48 overflow-y-auto pr-1">
                    {selectedProductReviews.map((rev) => (
                      <div
                        key={rev.id}
                        className={`p-3 border ${theme.border} ${theme.surfaceBg} ${theme.radiusCard} text-xs space-y-1`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold">{rev.title}</span>
                          <span className="inline-flex items-center gap-0.5 text-amber-500">
                            {Array.from({ length: rev.rating }).map((_, idx) => (
                              <Star key={idx} className="w-3 h-3 fill-current" />
                            ))}
                          </span>
                        </div>
                        <p className={theme.textMuted}>{rev.comment}</p>
                        <p className={`text-[11px] ${theme.textMuted}`}>— {rev.authorName}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Animated Slide-Over Bag, Wishlist & Checkout Drawer */}
      <AnimatePresence>
        {cartOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]"
          >
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className={`w-full max-w-md ${theme.cardBg} ${theme.textPrimary} h-full flex flex-col border-l ${theme.border} shadow-2xl`}
            >
              <div className={`px-6 py-4 border-b ${theme.border} flex items-center justify-between`}>
                <div>
                  <h2 className={`text-base font-semibold ${theme.headingClass}`}>
                    {checkoutStep === 'checkout'
                      ? 'Delivery & Payment'
                      : checkoutStep === 'confirmed'
                        ? 'Order Confirmed'
                        : drawerTab === 'saved'
                          ? `Saved Items (${wishlistProducts.length})`
                          : `Shopping Bag (${cartCount})`}
                  </h2>
                  <p className={`text-[11px] ${theme.textMuted}`}>
                    {checkoutStep === 'checkout'
                      ? 'Step 2 of 2 · Complete order'
                      : checkoutStep === 'confirmed'
                        ? 'Receipt generated'
                        : drawerTab === 'saved'
                          ? 'Move saved pieces into your bag'
                          : 'Step 1 of 2 · Review items'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCartOpen(false)}
                  aria-label="Close drawer"
                  className={`min-h-[40px] min-w-[40px] flex items-center justify-center ${theme.textMuted} hover:opacity-75 cursor-pointer`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {checkoutStep === 'bag' && (
                <div className={`grid grid-cols-2 border-b ${theme.border} text-xs font-medium`}>
                  <button
                    type="button"
                    onClick={() => setDrawerTab('bag')}
                    className={`py-2.5 border-b-2 transition-colors cursor-pointer ${
                      drawerTab === 'bag'
                        ? 'border-current font-semibold'
                        : `border-transparent ${theme.textMuted}`
                    }`}
                  >
                    Bag ({cartCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrawerTab('saved')}
                    className={`py-2.5 border-b-2 transition-colors cursor-pointer ${
                      drawerTab === 'saved'
                        ? 'border-current font-semibold'
                        : `border-transparent ${theme.textMuted}`
                    }`}
                  >
                    Saved ({wishlistProducts.length})
                  </button>
                </div>
              )}

              {store.features.freeShippingBar &&
                cart.length > 0 &&
                checkoutStep === 'bag' &&
                drawerTab === 'bag' && (
                  <div className={`px-6 py-3 border-b ${theme.border} ${theme.surfaceBg} text-xs space-y-2`}>
                    {remainingForFreeShipping > 0 ? (
                      <span>
                        Add{' '}
                        <strong className="font-mono-tabular">
                          {formatMoney(remainingForFreeShipping, store.currency)}
                        </strong>{' '}
                        more for complimentary shipping
                      </span>
                    ) : (
                      <span className="text-emerald-700 font-medium">
                        Complimentary shipping unlocked for your order
                      </span>
                    )}
                    <div className="h-1.5 w-full bg-black/10 rounded-full overflow-hidden">
                      <div
                        className="h-full transition-all duration-300"
                        style={{ width: `${freeShippingPct}%`, backgroundColor: store.accentColor }}
                      />
                    </div>
                  </div>
                )}

              <div className="flex-1 overflow-y-auto p-6">
                {checkoutStep === 'confirmed' && confirmedOrder ? (
                  <div className="space-y-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                        <div>
                          <h3 className={`text-lg font-semibold ${theme.headingClass}`}>
                            Order {confirmedOrder.orderNumber} Confirmed
                          </h3>
                          <p className={`text-xs mt-1 ${theme.textMuted}`}>
                            Preparing shipment for {confirmedOrder.customerName} ({confirmedOrder.customerEmail})
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(confirmedOrder.orderNumber);
                            setCopiedOrderNumber(true);
                            setTimeout(() => setCopiedOrderNumber(false), 2000);
                          } catch {
                            // ignore
                          }
                        }}
                        className={`min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border ${theme.border} ${theme.radiusButton} shrink-0 cursor-pointer`}
                      >
                        {copiedOrderNumber ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy #</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className={`border ${theme.border} ${theme.surfaceBg} ${theme.radiusCard} p-4 space-y-2.5 text-xs`}>
                      {confirmedOrder.items.map((item, idx) => (
                        <div key={idx} className="flex justify-between gap-2">
                          <span>
                            {item.quantity} × {item.name}
                          </span>
                          <span className="font-mono-tabular">
                            {formatMoney(item.price * item.quantity, store.currency)}
                          </span>
                        </div>
                      ))}
                      {(confirmedOrder.discountAmount ?? 0) > 0 && (
                        <div className="border-t border-black/10 pt-2 flex justify-between text-emerald-700 font-medium">
                          <span>Promo ({confirmedOrder.promoCode})</span>
                          <span className="font-mono-tabular">
                            -{formatMoney(confirmedOrder.discountAmount || 0, store.currency)}
                          </span>
                        </div>
                      )}
                      <div className="border-t border-black/10 pt-2 flex justify-between">
                        <span className={theme.textMuted}>Payment Method</span>
                        <span className="font-medium">{confirmedOrder.paymentMethod}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className={theme.textMuted}>Deliver To</span>
                        <span className="font-medium text-right">
                          {confirmedOrder.shippingAddress}, {confirmedOrder.city} {confirmedOrder.postalCode}
                        </span>
                      </div>
                      <div className="flex justify-between pt-2 border-t border-black/10 text-sm font-semibold tabular-nums">
                        <span>Total Paid / Due</span>
                        <span>{formatMoney(confirmedOrder.total, store.currency)}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setCartOpen(false);
                        setTrackOpen(true);
                        handleTrackLookup(confirmedOrder.orderNumber);
                      }}
                      className={`w-full min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold border ${theme.border} hover:opacity-80 cursor-pointer ${theme.radiusButton}`}
                    >
                      <Package className="w-4 h-4" />
                      <span>Track Live Order Status</span>
                    </button>

                    {store.whatsappNumber && (
                      <a
                        href={`https://wa.me/${store.whatsappNumber.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                          `Hi ${store.brandName}, I just placed order ${confirmedOrder.orderNumber} (${formatMoney(confirmedOrder.total, store.currency)}).`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`w-full min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-medium border ${theme.border} hover:opacity-80 ${theme.radiusButton}`}
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>Message Store about {confirmedOrder.orderNumber}</span>
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setCartOpen(false);
                        setCheckoutStep('bag');
                      }}
                      className={`w-full min-h-[44px] py-3 text-sm font-medium cursor-pointer ${theme.radiusButton}`}
                      style={{ backgroundColor: store.accentColor, color: accentText }}
                    >
                      Continue Shopping
                    </button>
                  </div>
                ) : drawerTab === 'saved' && checkoutStep === 'bag' ? (
                  wishlistProducts.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center py-12">
                      <Heart className="w-10 h-10 mb-3 opacity-30" />
                      <p className="text-sm font-medium mb-1">No saved items yet</p>
                      <p className={`text-xs ${theme.textMuted}`}>
                        Tap the heart icon on any product to save it here.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {wishlistProducts.map((product) => (
                        <div
                          key={product.id}
                          className={`flex gap-3.5 pb-4 border-b ${theme.border}`}
                        >
                          <div className="w-20 h-16 bg-stone-100 rounded overflow-hidden shrink-0">
                            <ProductVisual
                              src={product.imageUrl}
                              alt={product.name}
                              title={product.name}
                              isDark={theme.isDark}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <h4 className="text-sm font-medium truncate">{product.name}</h4>
                              <button
                                type="button"
                                onClick={() => toggleWishlist(product.id)}
                                aria-label="Remove from saved"
                                className={`${theme.textMuted} hover:text-red-500 cursor-pointer`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <p className={`text-xs font-mono-tabular mt-0.5 ${theme.textMuted}`}>
                              {formatMoney(product.price, store.currency)}
                            </p>
                            <button
                              type="button"
                              disabled={product.stock <= 0}
                              onClick={() => addToCart(product, 1)}
                              className={`mt-2 min-h-[32px] px-3 py-1 text-[11px] font-semibold disabled:opacity-40 cursor-pointer ${theme.radiusButton}`}
                              style={{ backgroundColor: store.accentColor, color: accentText }}
                            >
                              {product.stock > 0 ? 'Move to Bag' : 'Sold Out'}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                ) : cart.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center py-12">
                    <ShoppingBag className="w-10 h-10 mb-3 opacity-30" />
                    <p className="text-sm font-medium mb-1">Your bag is empty</p>
                    <p className={`text-xs ${theme.textMuted}`}>
                      Explore the collection to add items to your order.
                    </p>
                  </div>
                ) : checkoutStep === 'bag' ? (
                  <div className="space-y-5">
                    <div className="space-y-4">
                      {cart.map(({ key, product, variant, quantity }) => (
                        <div key={key} className={`flex gap-3.5 pb-4 border-b ${theme.border}`}>
                          <div className="w-20 h-16 bg-stone-100 rounded overflow-hidden shrink-0">
                            <ProductVisual
                              src={product.imageUrl}
                              alt={product.name}
                              title={product.name}
                              isDark={theme.isDark}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <h4 className="text-sm font-medium truncate">{product.name}</h4>
                                {variant && (
                                  <p className={`text-[11px] ${theme.textMuted}`}>Option: {variant}</p>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => removeFromCart(key)}
                                aria-label="Remove item"
                                className={`${theme.textMuted} hover:text-red-500 cursor-pointer`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <p className={`text-xs font-mono-tabular mt-0.5 ${theme.textMuted}`}>
                              {formatMoney(product.price, store.currency)}
                            </p>
                            <div className="flex items-center gap-2 mt-2">
                              <button
                                type="button"
                                onClick={() => updateCartQty(key, -1)}
                                className={`min-h-[32px] min-w-[32px] flex items-center justify-center border ${theme.border} rounded cursor-pointer`}
                                aria-label="Decrease quantity"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="text-xs font-mono-tabular w-5 text-center">
                                {quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateCartQty(key, 1)}
                                className={`min-h-[32px] min-w-[32px] flex items-center justify-center border ${theme.border} rounded cursor-pointer`}
                                aria-label="Increase quantity"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Promo Code Input */}
                    <form onSubmit={handleApplyPromo} className="space-y-2">
                      <label className={`block text-xs font-medium ${theme.textMuted}`}>
                        Promo / Discount Code
                      </label>
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <Tag className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${theme.textMuted}`} />
                          <input
                            type="text"
                            value={promoInput}
                            onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                            placeholder="Try WELCOME10"
                            className={`w-full min-h-[40px] pl-8 pr-3 py-1.5 text-xs font-mono-tabular uppercase border ${theme.border} ${theme.pageBg} ${theme.radiusButton} focus:outline-none`}
                          />
                        </div>
                        {appliedCoupon ? (
                          <button
                            type="button"
                            onClick={() => {
                              setAppliedCoupon(null);
                              setPromoInput('');
                              setPromoFeedback(null);
                            }}
                            className={`min-h-[40px] px-3.5 py-1.5 text-xs font-medium border ${theme.border} ${theme.radiusButton} cursor-pointer`}
                          >
                            Remove
                          </button>
                        ) : (
                          <button
                            type="submit"
                            disabled={checkingPromo || !promoInput.trim()}
                            className={`min-h-[40px] px-4 py-1.5 text-xs font-semibold border ${theme.border} hover:opacity-80 disabled:opacity-40 cursor-pointer ${theme.radiusButton}`}
                          >
                            {checkingPromo ? 'Checking...' : 'Apply'}
                          </button>
                        )}
                      </div>
                      {promoFeedback && (
                        <p
                          className={`text-xs ${
                            promoFeedback.type === 'ok' ? 'text-emerald-600' : 'text-red-600'
                          }`}
                        >
                          {promoFeedback.text}
                        </p>
                      )}
                    </form>
                  </div>
                ) : (
                  <form id="store-checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-4">
                    {!store.published && isOwner && (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center justify-between gap-3">
                        <span>Storefront is in Draft mode. Publish live before placing a test order.</span>
                        <button
                          type="button"
                          disabled={publishingLive}
                          onClick={handleQuickPublish}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700 disabled:opacity-50 shrink-0 cursor-pointer"
                        >
                          {publishingLive ? 'Publishing...' : 'Publish Live'}
                        </button>
                      </div>
                    )}
                    <div className={`p-3 border ${theme.border} ${theme.surfaceBg} ${theme.radiusCard} text-xs space-y-1`}>
                      <p className="font-semibold">Order Summary ({cartCount} items)</p>
                      {cart.map((c) => (
                        <div key={c.key} className="flex justify-between gap-2">
                          <span className="truncate">
                            {c.quantity} × {c.product.name}
                            {c.variant ? ` (${c.variant})` : ''}
                          </span>
                          <span className="font-mono-tabular shrink-0">
                            {formatMoney(c.product.price * c.quantity, store.currency)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div>
                      <label className={`block text-xs font-medium mb-1 ${theme.textMuted}`}>
                        Full Name
                      </label>
                      <input
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Alex Mercer"
                        className={`w-full min-h-[42px] px-3 py-2 text-sm border ${theme.border} ${theme.pageBg} ${theme.radiusButton}`}
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className={`block text-xs font-medium mb-1 ${theme.textMuted}`}>
                          Email
                        </label>
                        <input
                          type="email"
                          required
                          value={customerEmail}
                          onChange={(e) => setCustomerEmail(e.target.value)}
                          placeholder="alex@example.com"
                          className={`w-full min-h-[42px] px-3 py-2 text-sm border ${theme.border} ${theme.pageBg} ${theme.radiusButton}`}
                        />
                      </div>
                      <div>
                        <label className={`block text-xs font-medium mb-1 ${theme.textMuted}`}>
                          Phone
                        </label>
                        <input
                          type="tel"
                          required
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          placeholder="+1 415 555 0140"
                          className={`w-full min-h-[42px] px-3 py-2 text-sm border ${theme.border} ${theme.pageBg} ${theme.radiusButton}`}
                        />
                      </div>
                    </div>
                    <div>
                      <label className={`block text-xs font-medium mb-1 ${theme.textMuted}`}>
                        Street Address
                      </label>
                      <input
                        type="text"
                        required
                        value={shippingAddress}
                        onChange={(e) => setShippingAddress(e.target.value)}
                        placeholder="420 Market Street, Apt 5B"
                        className={`w-full min-h-[42px] px-3 py-2 text-sm border ${theme.border} ${theme.pageBg} ${theme.radiusButton}`}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={`block text-xs font-medium mb-1 ${theme.textMuted}`}>
                          City
                        </label>
                        <input
                          type="text"
                          required
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder="San Francisco"
                          className={`w-full min-h-[42px] px-3 py-2 text-sm border ${theme.border} ${theme.pageBg} ${theme.radiusButton}`}
                        />
                      </div>
                      <div>
                        <label className={`block text-xs font-medium mb-1 ${theme.textMuted}`}>
                          Postal Code
                        </label>
                        <input
                          type="text"
                          required
                          value={postalCode}
                          onChange={(e) => setPostalCode(e.target.value)}
                          placeholder="94105"
                          className={`w-full min-h-[42px] px-3 py-2 text-sm border ${theme.border} ${theme.pageBg} ${theme.radiusButton}`}
                        />
                      </div>
                    </div>
                    <div>
                      <label className={`block text-xs font-medium mb-1.5 ${theme.textMuted}`}>
                        Payment Method
                      </label>
                      <div className="grid grid-cols-1 gap-2">
                        {(
                          [
                            ...(store.features.expressCheckout ? (['Express Checkout'] as const) : []),
                            'Card',
                            'Cash on Delivery',
                          ] as PaymentMethod[]
                        ).map((method) => (
                          <label
                            key={method}
                            className={`flex items-center gap-2.5 px-3 py-2.5 border ${theme.border} ${theme.radiusButton} text-xs cursor-pointer`}
                          >
                            <input
                              type="radio"
                              name="paymentMethod"
                              checked={paymentMethod === method}
                              onChange={() => setPaymentMethod(method)}
                            />
                            <span className="font-medium">{method}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className={`block text-xs font-medium mb-1 ${theme.textMuted}`}>
                        Order Notes (Optional)
                      </label>
                      <input
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Gate code or delivery preference"
                        className={`w-full min-h-[42px] px-3 py-2 text-sm border ${theme.border} ${theme.pageBg} ${theme.radiusButton}`}
                      />
                    </div>
                    {checkoutError && (
                      <p className="text-xs text-red-600">{checkoutError}</p>
                    )}
                  </form>
                )}
              </div>

              {cart.length > 0 &&
                checkoutStep !== 'confirmed' &&
                (checkoutStep === 'checkout' || drawerTab === 'bag') && (
                  <div className={`p-6 border-t ${theme.border} space-y-3`}>
                    <div className="space-y-1.5 text-xs tabular-nums">
                      <div className="flex justify-between">
                        <span className={theme.textMuted}>Subtotal</span>
                        <span>{formatMoney(subtotal, store.currency)}</span>
                      </div>
                      {discountAmount > 0 && appliedCoupon && (
                        <div className="flex justify-between text-emerald-600 font-medium">
                          <span>Discount ({appliedCoupon.code})</span>
                          <span>-{formatMoney(discountAmount, store.currency)}</span>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span className={theme.textMuted}>Shipping</span>
                        <span>
                          {shippingFee === 0
                            ? 'Complimentary'
                            : formatMoney(shippingFee, store.currency)}
                        </span>
                      </div>
                      <div className={`flex justify-between pt-2 border-t ${theme.border} text-sm font-semibold`}>
                        <span>Total</span>
                        <span>{formatMoney(orderTotal, store.currency)}</span>
                      </div>
                    </div>

                    {checkoutStep === 'bag' ? (
                      <button
                        type="button"
                        onClick={() => setCheckoutStep('checkout')}
                        className={`w-full min-h-[44px] py-3 text-sm font-medium cursor-pointer ${theme.radiusButton}`}
                        style={{ backgroundColor: store.accentColor, color: accentText }}
                      >
                        Proceed to Checkout
                      </button>
                    ) : (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setCheckoutStep('bag')}
                          className={`min-h-[44px] px-4 py-3 text-xs font-medium border ${theme.border} cursor-pointer ${theme.radiusButton}`}
                        >
                          Back
                        </button>
                        <button
                          type="submit"
                          form="store-checkout-form"
                          disabled={submittingOrder}
                          className={`flex-1 min-h-[44px] py-3 text-sm font-medium disabled:opacity-50 cursor-pointer ${theme.radiusButton}`}
                          style={{ backgroundColor: store.accentColor, color: accentText }}
                        >
                          {submittingOrder
                            ? 'Placing Order...'
                            : `Place Order · ${formatMoney(orderTotal, store.currency)}`}
                        </button>
                      </div>
                    )}
                  </div>
                )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Live Order Tracking Modal */}
      {trackOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className={`${theme.cardBg} ${theme.textPrimary} border ${theme.border} rounded-t-3xl sm:rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden`}>
            <div className={`px-6 py-4 border-b ${theme.border} flex items-center justify-between`}>
              <div>
                <h2 className={`text-base font-semibold ${theme.headingClass}`}>
                  Track Your Order
                </h2>
                <p className={`text-xs ${theme.textMuted}`}>
                  Enter your confirmation code (e.g. ORD-4821)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTrackOpen(false)}
                aria-label="Close order tracker"
                className={`min-h-[38px] min-w-[38px] flex items-center justify-center ${theme.textMuted} cursor-pointer`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleTrackLookup();
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={trackInput}
                  onChange={(e) => setTrackInput(e.target.value.toUpperCase())}
                  placeholder="ORD-4821"
                  className={`flex-1 min-h-[44px] px-3.5 py-2 text-sm font-mono-tabular uppercase border ${theme.border} ${theme.pageBg} ${theme.radiusButton} focus:outline-none`}
                />
                <button
                  type="submit"
                  disabled={trackingLoading}
                  className={`min-h-[44px] px-5 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer ${theme.radiusButton}`}
                  style={{ backgroundColor: store.accentColor, color: accentText }}
                >
                  {trackingLoading ? 'Checking...' : 'Check Status'}
                </button>
              </form>

              {recentOrders.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className={theme.textMuted}>Recent on this device:</span>
                  {recentOrders.map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => handleTrackLookup(num)}
                      className={`px-2.5 py-1 border ${theme.border} ${theme.surfaceBg} font-mono-tabular ${theme.radiusButton} hover:opacity-80 cursor-pointer`}
                    >
                      {num}
                    </button>
                  ))}
                </div>
              )}

              {trackError && <p className="text-xs text-red-600">{trackError}</p>}

              {trackedRecord && (
                <div className={`border ${theme.border} ${theme.surfaceBg} ${theme.radiusCard} p-5 space-y-4`}>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-wider font-mono-tabular">
                        {trackedRecord.orderNumber}
                      </p>
                      <p className="text-base font-semibold mt-0.5">
                        Status: {trackedRecord.status}
                      </p>
                    </div>
                    <div className="text-right text-xs tabular-nums">
                      <p className="font-semibold">
                        {formatMoney(trackedRecord.total, trackedRecord.currency)}
                      </p>
                      <p className={theme.textMuted}>
                        {trackedRecord.itemCount} {trackedRecord.itemCount === 1 ? 'item' : 'items'}
                      </p>
                    </div>
                  </div>

                  {trackedRecord.status === 'Cancelled' ? (
                    <p className="text-xs text-red-600">
                      This order has been cancelled. Contact store support if you need assistance.
                    </p>
                  ) : (
                    <div className="grid grid-cols-4 gap-2 pt-2">
                      {trackingSteps.map((step, idx) => {
                        const reached = idx <= currentStepIdx;
                        return (
                          <div key={step} className="space-y-1.5">
                            <div
                              className="h-1.5 rounded-full transition-colors"
                              style={{
                                backgroundColor: reached ? store.accentColor : 'rgba(128,128,128,0.2)',
                              }}
                            />
                            <p
                              className={`text-[11px] font-medium ${
                                reached ? '' : theme.textMuted
                              }`}
                            >
                              {step}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Store Policy Modal */}
      {policyModalTab && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className={`${theme.cardBg} ${theme.textPrimary} border ${theme.border} rounded-t-3xl sm:rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden`}>
            <div className={`px-6 py-4 border-b ${theme.border} flex items-center justify-between`}>
              <h2 className={`text-base font-semibold ${theme.headingClass}`}>
                {store.brandName} · Store Policies
              </h2>
              <button
                type="button"
                onClick={() => setPolicyModalTab(null)}
                aria-label="Close policies"
                className={`min-h-[38px] min-w-[38px] flex items-center justify-center ${theme.textMuted} cursor-pointer`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className={`grid grid-cols-3 border-b ${theme.border} text-xs font-medium`}>
              {(['shipping', 'returns', 'privacy'] as PolicyTab[]).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setPolicyModalTab(tab)}
                  className={`py-2.5 border-b-2 capitalize cursor-pointer ${
                    policyModalTab === tab
                      ? 'border-current font-semibold'
                      : `border-transparent ${theme.textMuted}`
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <div className={`p-6 text-sm leading-relaxed space-y-3 ${theme.textMuted}`}>
              {policyModalTab === 'shipping' && (
                <>
                  <p className={theme.textPrimary}>
                    <strong>Dispatch &amp; Delivery Speed</strong>
                  </p>
                  <p>
                    Orders are processed and packed within 24–48 business hours. Orders over{' '}
                    {formatMoney(freeShippingThreshold, store.currency)} qualify for complimentary shipping automatically in your shopping bag.
                  </p>
                  <p>
                    Once fulfilled, check live progress anytime using your order number inside Track Order.
                  </p>
                </>
              )}
              {policyModalTab === 'returns' && (
                <>
                  <p className={theme.textPrimary}>
                    <strong>14-Day Return &amp; Exchange Policy</strong>
                  </p>
                  <p>
                    We accept exchanges or returns on unworn, unused items in their original condition within 14 days of delivery.
                  </p>
                  <p>
                    Reach out via store support with your order number (ORD-XXXX) for return assistance.
                  </p>
                </>
              )}
              {policyModalTab === 'privacy' && (
                <>
                  <p className={theme.textPrimary}>
                    <strong>Customer Data &amp; Privacy</strong>
                  </p>
                  <p>
                    Delivery details entered at checkout are used strictly to process and deliver your order. Public order lookup never exposes personal contact details or street addresses.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
