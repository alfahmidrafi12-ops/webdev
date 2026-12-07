import { useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AnimatePresence,
  motion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Columns2,
  Copy,
  Eye,
  Gift,
  Heart,
  LayoutGrid,
  Lock,
  Mail,
  MessageCircle,
  Minus,
  Package,
  PackageCheck,
  Plus,
  Printer,
  Search,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Star,
  Tag,
  Trash2,
  Truck,
  User as UserIcon,
  X,
  Zap,
  ZoomIn,
} from 'lucide-react';
import {
  ActiveSuspension,
  CouponData,
  OrderData,
  OrderStatusRecord,
  PaymentMethod,
  ProductData,
  ReviewData,
  StoreData,
} from '../types/commerce';
import { formatMoney, getContrastTextColor, resolveStoreTheme, STYLE_PRESETS } from '../lib/storePresets';
import { formatAppError } from '../lib/firebase';
import { analyzePhoneRealness } from '../lib/phoneIntelligence';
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
import { CelebrationCanvas } from './CelebrationCanvas';
import { CreckerAuthModal } from './CreckerAuthModal';
import { CustomerAccountModal } from './CustomerAccountModal';
import { getStorePublicUrl } from './ShareDomainModal';

interface LiveStorefrontProps {
  slug: string;
  currentUserId?: string | null;
  currentUser?: User | null;
  authReady?: boolean;
  signingIn?: boolean;
  authError?: string;
  isAccountSuspended?: boolean;
  suspensionNotice?: ActiveSuspension | null;
  onGoogleSignIn?: () => Promise<void>;
  onAppleSignIn?: () => Promise<void>;
  onEmailSignIn?: (email: string, password: string) => Promise<void>;
  onEmailSignUp?: (fullName: string, email: string, password: string) => Promise<void>;
  onPasswordReset?: (email: string) => Promise<boolean>;
  onSignOut?: () => Promise<void>;
  onClearAuthError?: () => void;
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
  currentUser = null,
  authReady = true,
  signingIn = false,
  authError = '',
  isAccountSuspended = false,
  suspensionNotice = null,
  onGoogleSignIn,
  onAppleSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onPasswordReset,
  onSignOut,
  onClearAuthError,
  onNavigateStudio,
}: LiveStorefrontProps) {
  const [store, setStore] = useState<StoreData | null>(null);
  const [loadingStore, setLoadingStore] = useState(true);
  const [notFoundOrPaused, setNotFoundOrPaused] = useState(false);

  const [products, setProducts] = useState<ProductData[]>([]);
  const [reviews, setReviews] = useState<ReviewData[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [onSaleOnly, setOnSaleOnly] = useState(false);
  const [priceFilter, setPriceFilter] = useState<'all' | 'under50' | '50to150' | 'over150'>('all');
  const [gridView, setGridView] = useState<'grid3' | 'lookbook2'>('grid3');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const [selectedProduct, setSelectedProduct] = useState<ProductData | null>(null);
  const [pdpVariant, setPdpVariant] = useState<string>('');
  const [pdpQuantity, setPdpQuantity] = useState(1);
  const [pdpInfoTab, setPdpInfoTab] = useState<'specs' | 'delivery' | 'care'>('specs');
  const [copiedProductLink, setCopiedProductLink] = useState(false);
  const [zoomActive, setZoomActive] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState<{ x: number; y: number }>({ x: 50, y: 50 });

  // Review composer inside PDP
  const [reviewFormOpen, setReviewFormOpen] = useState(false);
  const [reviewAuthor, setReviewAuthor] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewNotice, setReviewNotice] = useState('');

  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const [justPoppedWishId, setJustPoppedWishId] = useState<string | null>(null);
  const [bagPulseCount, setBagPulseCount] = useState(0);
  const [wishPulseCount, setWishPulseCount] = useState(0);
  const [bagToast, setBagToast] = useState<{ name: string; price: string } | null>(null);
  const [wishToast, setWishToast] = useState<{ name: string; added: boolean } | null>(null);

  // Side-by-side compare state (up to 3 items)
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareModalOpen, setCompareModalOpen] = useState(false);

  // Hero spotlight & interactive 3D tilt state
  const [heroSpot, setHeroSpot] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 50,
    active: false,
  });
  const [heroTilt, setHeroTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const [copiedWelcomeCode, setCopiedWelcomeCode] = useState(false);

  // Command+K visual search palette & card inline option map
  const [searchPaletteOpen, setSearchPaletteOpen] = useState(false);
  const [searchPaletteQuery, setSearchPaletteQuery] = useState('');
  const [cardVariants, setCardVariants] = useState<Record<string, string>>({});

  // Back-to-top visibility + Flash drop countdown + Store share copied flag
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [copiedStorefrontLink, setCopiedStorefrontLink] = useState(false);
  const [flashClock, setFlashClock] = useState('05:42:18');

  const [cart, setCart] = useState<CartEntry[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [recentOrders, setRecentOrders] = useState<string[]>([]);
  const [recentProductIds, setRecentProductIds] = useState<string[]>([]);
  const [storageHydratedFor, setStorageHydratedFor] = useState<string | null>(null);

  const [cartOpen, setCartOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'bag' | 'saved'>('bag');
  const [checkoutStep, setCheckoutStep] = useState<'bag' | 'checkout' | 'confirmed'>('bag');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [pendingCheckoutAfterAuth, setPendingCheckoutAfterAuth] = useState(false);
  const [reopenAccountAfterAuth, setReopenAccountAfterAuth] = useState(false);
  const [pendingPaymentAfterAuth, setPendingPaymentAfterAuth] = useState<PaymentMethod | null>(null);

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
  const [deliveryMethod, setDeliveryMethod] = useState<'standard' | 'express'>('standard');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Card');
  const [giftWrap, setGiftWrap] = useState(false);
  const [giftMessage, setGiftMessage] = useState('');
  const [saveAddress, setSaveAddress] = useState(true);
  const [notes, setNotes] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<OrderData | null>(null);
  const [publishingLive, setPublishingLive] = useState(false);
  const [copiedOrderNumber, setCopiedOrderNumber] = useState(false);

  const phoneIntel = useMemo(() => analyzePhoneRealness(customerPhone), [customerPhone]);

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

  const heroMediaRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const wishTimerRef = useRef<number | null>(null);
  const wishPopTimerRef = useRef<number | null>(null);

  // Global scroll progress + Hero parallax
  const { scrollY, scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 260,
    damping: 32,
    restDelta: 0.001,
  });
  const heroImageScale = useTransform(scrollY, [0, 520], [1, 1.07]);
  const heroImageY = useTransform(scrollY, [0, 520], [0, 22]);

  useEffect(() => {
    const updateFlashClock = () => {
      const cycleSeconds = 6 * 3600;
      const nowSec = Math.floor(Date.now() / 1000);
      const rem = cycleSeconds - (nowSec % cycleSeconds);
      const hrs = String(Math.floor(rem / 3600)).padStart(2, '0');
      const mins = String(Math.floor((rem % 3600) / 60)).padStart(2, '0');
      const secs = String(rem % 60).padStart(2, '0');
      setFlashClock(`${hrs}:${mins}:${secs}`);
    };
    updateFlashClock();
    const timerId = window.setInterval(updateFlashClock, 1000);
    return () => window.clearInterval(timerId);
  }, []);

  useEffect(() => {
    const onScroll = () => {
      setShowBackToTop(window.scrollY > 480);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Keyboard shortcut Cmd+K or / opens Quick Visual Search Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';
      const keyLower = (e.key || '').toLowerCase();
      if ((e.metaKey || e.ctrlKey) && keyLower === 'k') {
        e.preventDefault();
        setSearchPaletteOpen((prev) => !prev);
      } else if (e.key === '/' && !inField) {
        e.preventDefault();
        setSearchPaletteOpen(true);
      } else if (e.key === 'Escape') {
        setSearchPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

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

  // Hydrate persistent bag, wishlist, recent orders & recently viewed products from localStorage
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
      const savedRecentRaw = localStorage.getItem(`karto_recent_${store.id}`);
      if (savedRecentRaw) {
        const parsedRecent = JSON.parse(savedRecentRaw);
        if (Array.isArray(parsedRecent)) setRecentProductIds(parsedRecent);
      } else {
        setRecentProductIds([]);
      }
      const savedProfileRaw = localStorage.getItem('karto_customer_profile');
      if (savedProfileRaw) {
        const prof = JSON.parse(savedProfileRaw) as Partial<{
          customerName: string;
          customerEmail: string;
          customerPhone: string;
          shippingAddress: string;
          city: string;
          postalCode: string;
        }>;
        if (prof.customerName) setCustomerName(prof.customerName);
        if (prof.customerEmail) setCustomerEmail(prof.customerEmail);
        if (prof.customerPhone) setCustomerPhone(prof.customerPhone);
        if (prof.shippingAddress) setShippingAddress(prof.shippingAddress);
        if (prof.city) setCity(prof.city);
        if (prof.postalCode) setPostalCode(prof.postalCode);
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

  // Pre-fill checkout contact fields and auto-resume checkout after Crecker Studio login
  useEffect(() => {
    if (!currentUser) return;
    if (currentUser.displayName) {
      setCustomerName((prev) => (prev.trim() ? prev : currentUser.displayName || ''));
    }
    if (currentUser.email) {
      setCustomerEmail((prev) => (prev.trim() ? prev : currentUser.email || ''));
    }
    if (!isAccountSuspended && pendingCheckoutAfterAuth) {
      setPendingCheckoutAfterAuth(false);
      setReopenAccountAfterAuth(false);
      if (pendingPaymentAfterAuth) {
        setPaymentMethod(pendingPaymentAfterAuth);
        setPendingPaymentAfterAuth(null);
      }
      setAuthModalOpen(false);
      setDrawerTab('bag');
      setCheckoutStep('checkout');
      setCartOpen(true);
    } else if (!isAccountSuspended && reopenAccountAfterAuth) {
      setReopenAccountAfterAuth(false);
      setAuthModalOpen(false);
      setAccountOpen(true);
    }
  }, [
    currentUser,
    isAccountSuspended,
    pendingCheckoutAfterAuth,
    reopenAccountAfterAuth,
    pendingPaymentAfterAuth,
  ]);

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
    setPdpInfoTab('specs');
    setReviewFormOpen(false);
    setReviewNotice('');
    setCopiedProductLink(false);
    setZoomActive(false);

    if (store?.id) {
      setRecentProductIds((prev) => {
        const next = [product.id, ...prev.filter((id) => id !== product.id)].slice(0, 6);
        try {
          localStorage.setItem(`karto_recent_${store.id}`, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    }
  };

  const toggleWishlist = (productId: string, productName?: string) => {
    const willAdd = !wishlistIds.includes(productId);
    setWishlistIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [productId, ...prev]
    );
    if (willAdd) {
      setJustPoppedWishId(productId);
      setWishPulseCount((c) => c + 1);
      if (wishPopTimerRef.current) window.clearTimeout(wishPopTimerRef.current);
      wishPopTimerRef.current = window.setTimeout(() => setJustPoppedWishId(null), 650);
    } else {
      setJustPoppedWishId((prev) => (prev === productId ? null : prev));
    }
    const label =
      productName || products.find((p) => p.id === productId)?.name || 'Product';
    setBagToast(null);
    setWishToast({ name: label, added: willAdd });
    if (wishTimerRef.current) window.clearTimeout(wishTimerRef.current);
    wishTimerRef.current = window.setTimeout(() => setWishToast(null), 3200);
  };

  const toggleCompare = (productId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(productId)) {
        return prev.filter((id) => id !== productId);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), productId];
      }
      return [...prev, productId];
    });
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

  const wishlistCount = wishlistProducts.length;

  const wishlistTotal = useMemo(
    () => wishlistProducts.reduce((sum, item) => sum + item.price, 0),
    [wishlistProducts]
  );

  const compareProducts = useMemo(
    () => products.filter((p) => compareIds.includes(p.id)),
    [products, compareIds]
  );

  const recentlyViewedProducts = useMemo(() => {
    if (!selectedProduct) return [];
    return recentProductIds
      .filter((id) => id !== selectedProduct.id)
      .map((id) => products.find((p) => p.id === id))
      .filter((p): p is ProductData => Boolean(p))
      .slice(0, 3);
  }, [recentProductIds, products, selectedProduct]);

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    products.forEach((p) => {
      if (p.category) map.set(p.category, (map.get(p.category) || 0) + 1);
    });
    return map;
  }, [products]);

  const featuredProducts = useMemo(() => {
    const picks = products.filter((p) => p.featured && p.stock > 0);
    return picks.length > 0 ? picks : products.slice(0, 4);
  }, [products]);

  const activeSpotlight =
    featuredProducts.length > 0 ? featuredProducts[featuredIndex % featuredProducts.length] : null;

  useEffect(() => {
    if (featuredProducts.length <= 1) return;
    const id = window.setInterval(() => {
      setFeaturedIndex((idx) => (idx + 1) % featuredProducts.length);
    }, 4800);
    return () => window.clearInterval(id);
  }, [featuredProducts.length]);

  const bagCrossSellProducts = useMemo(() => {
    const inBagIds = new Set(cart.map((c) => c.product.id));
    return products
      .filter((p) => p.stock > 0 && !inBagIds.has(p.id))
      .slice(0, 3);
  }, [products, cart]);

  const relatedProducts = useMemo(() => {
    if (!selectedProduct) return [];
    const sameCategory = products.filter(
      (p) => p.id !== selectedProduct.id && p.category === selectedProduct.category
    );
    const others = products.filter(
      (p) => p.id !== selectedProduct.id && p.category !== selectedProduct.category
    );
    return [...sameCategory, ...others].slice(0, 3);
  }, [products, selectedProduct]);

  const searchPaletteResults = useMemo(() => {
    const q = searchPaletteQuery.trim().toLowerCase();
    if (!q) return products.slice(0, 6);
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          (p.sku || '').toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [products, searchPaletteQuery]);

  const storeReviewSummary = useMemo(() => {
    if (reviews.length === 0) return null;
    const total = reviews.reduce((acc, r) => acc + r.rating, 0);
    return {
      avg: (total / reviews.length).toFixed(1),
      count: reviews.length,
      highlight: reviews[0],
    };
  }, [reviews]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (showSavedOnly && !wishlistIds.includes(p.id)) return false;
      if (inStockOnly && p.stock <= 0) return false;
      if (onSaleOnly && !(p.compareAtPrice > p.price)) return false;
      if (priceFilter === 'under50' && p.price >= 50) return false;
      if (priceFilter === '50to150' && (p.price < 50 || p.price > 150)) return false;
      if (priceFilter === 'over150' && p.price <= 150) return false;

      const matchesCat = selectedCategory === 'All' || p.category === selectedCategory;
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q);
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
  }, [
    products,
    selectedCategory,
    showSavedOnly,
    inStockOnly,
    onSaleOnly,
    priceFilter,
    wishlistIds,
    searchQuery,
    sortBy,
  ]);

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
    setBagPulseCount((c) => c + 1);
    setTimeout(() => setJustAddedId((curr) => (curr === product.id ? null : curr)), 1200);

    if (openCheckoutImmediately) {
      setBagToast(null);
      if (!authReady || !currentUser || isAccountSuspended) {
        setPendingCheckoutAfterAuth(true);
        onClearAuthError?.();
        setAuthModalOpen(true);
      } else {
        setDrawerTab('bag');
        setCheckoutStep('checkout');
        setCartOpen(true);
      }
    } else {
      if (store) {
        setWishToast(null);
        setBagToast({
          name: product.name,
          price: formatMoney(product.price * qty, store.currency),
        });
        if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = window.setTimeout(() => setBagToast(null), 3400);
      }
    }
  };

  const proceedToCheckoutWithAuth = (preferredPayment?: PaymentMethod) => {
    if (!authReady || !currentUser || isAccountSuspended) {
      if (preferredPayment) setPendingPaymentAfterAuth(preferredPayment);
      setPendingCheckoutAfterAuth(true);
      onClearAuthError?.();
      setAuthModalOpen(true);
      return;
    }
    if (preferredPayment) {
      setPaymentMethod(preferredPayment);
    }
    setDrawerTab('bag');
    setCheckoutStep('checkout');
    setCartOpen(true);
  };

  const handleAddAllWishlistToCart = () => {
    const inStockItems = wishlistProducts.filter((p) => p.stock > 0);
    if (inStockItems.length === 0) return;
    setCart((prev) => {
      const next = [...prev];
      inStockItems.forEach((product) => {
        const defaultVars = parseVariants(product.variants);
        const finalVariant = defaultVars[0] || undefined;
        const key = makeCartKey(product.id, finalVariant);
        const idx = next.findIndex((entry) => entry.key === key);
        if (idx >= 0) {
          next[idx] = { ...next[idx], quantity: Math.min(product.stock, next[idx].quantity + 1) };
        } else {
          next.push({ key, product, variant: finalVariant, quantity: 1 });
        }
      });
      return next;
    });
    setBagPulseCount((c) => c + 1);
    setDrawerTab('bag');
    setCheckoutStep('bag');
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
    cart.length === 0
      ? 0
      : deliveryMethod === 'express'
        ? 18
        : store?.features.freeShippingBar && subtotal >= freeShippingThreshold
          ? 0
          : 8;
  const orderTotal = Math.max(0, subtotal - discountAmount + shippingFee);

  const estArrivalLabel = useMemo(() => {
    const fmt = (daysAhead: number) => {
      const d = new Date(Date.now() + daysAhead * 86400000);
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    };
    return deliveryMethod === 'express'
      ? `${fmt(1)} – ${fmt(2)}`
      : `${fmt(3)} – ${fmt(6)}`;
  }, [deliveryMethod]);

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

    if (!currentUser) {
      setPendingCheckoutAfterAuth(true);
      onClearAuthError?.();
      setAuthModalOpen(true);
      return;
    }

    if (isAccountSuspended) {
      setAuthModalOpen(true);
      return;
    }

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

    if (!phoneIntel.isValidFormat || !phoneIntel.isLikelyReal) {
      const reason = phoneIntel.flags[0] || 'Phone number pattern looks invalid or synthetic';
      setCheckoutError(
        `Please enter a real, reachable phone number (${reason}).`
      );
      return;
    }

    setSubmittingOrder(true);
    try {
      const composedNotes = [
        deliveryMethod === 'express' ? '[Express Priority Courier]' : '',
        giftWrap ? `[Complimentary Gift Wrap${giftMessage.trim() ? `: ${giftMessage.trim()}` : ''}]` : '',
        notes.trim(),
      ]
        .filter(Boolean)
        .join(' ')
        .slice(0, 400);

      if (saveAddress) {
        try {
          localStorage.setItem(
            'karto_customer_profile',
            JSON.stringify({
              customerName: customerName.trim(),
              customerEmail: customerEmail.trim(),
              customerPhone: customerPhone.trim(),
              shippingAddress: shippingAddress.trim(),
              city: city.trim(),
              postalCode: postalCode.trim(),
            })
          );
        } catch {
          // ignore
        }
      }

      const order = await placeCustomerOrder({
        storeId: store.id,
        ownerId: store.ownerId,
        customerUid: currentUser.uid,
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
        notes: composedNotes,
      });

      setConfirmedOrder(order);
      setCart([]);
      setAppliedCoupon(null);
      setPromoInput('');
      setPromoFeedback(null);
      setGiftWrap(false);
      setGiftMessage('');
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
            <span>Return to Crecker Studio</span>
          </button>
        </div>
      </div>
    );
  }

  const theme = resolveStoreTheme(
    store.stylePreset,
    store.fontPair,
    store.heroLayout,
    store.architecture
  );
  const arch = theme.activeArchitecture;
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

  const marqueeItems = [
    store.brandName,
    store.category,
    `Code WELCOME10 · 10% Off`,
    store.features.freeShippingBar
      ? `Complimentary Shipping Over ${formatMoney(freeShippingThreshold, store.currency)}`
      : '24–48h Tracked Dispatch',
    ...categories.filter((c) => c !== 'All'),
  ];

  return (
    <div className={`min-h-screen pb-16 md:pb-0 ${theme.pageBg} ${theme.textPrimary} ${theme.bodyClass}`}>

      {/* Slim Dismissible Announcement Bar (<= 36px) with 1-Click WELCOME10 Copy */}
      <AnimatePresence initial={false}>
        {showBanner && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 36 }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="px-4 flex items-center justify-center gap-3 relative text-xs font-medium overflow-hidden"
            style={{ backgroundColor: store.accentColor, color: accentText }}
          >
            <span className="truncate max-w-[66vw] sm:max-w-[78vw]">
              {store.features.flashSaleBanner
                ? `${store.announcementText || 'Limited Release · Code WELCOME10 for 10% off'} · Ends in ${flashClock}`
                : `Complimentary shipping over ${formatMoney(freeShippingThreshold, store.currency)} · Code WELCOME10`}
            </span>
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText('WELCOME10');
                  setCopiedWelcomeCode(true);
                  setTimeout(() => setCopiedWelcomeCode(false), 1800);
                } catch {
                  // ignore
                }
              }}
              className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded border border-current/30 text-[10px] font-mono-tabular uppercase tracking-wider hover:opacity-80 cursor-pointer shrink-0"
            >
              {copiedWelcomeCode ? <Check className="w-2.5 h-2.5" /> : <Copy className="w-2.5 h-2.5" />}
              <span>{copiedWelcomeCode ? 'Copied' : 'WELCOME10'}</span>
            </button>
            <button
              type="button"
              onClick={() => setBannerDismissed(true)}
              aria-label="Dismiss announcement"
              className="absolute right-3 p-1 opacity-75 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Architecture-Adaptive Sticky Top Bar + Scroll Progress Hairline */}
      <header className={`sticky top-0 z-30 border-b ${theme.border} ${theme.pageBg}`}>
        <motion.div
          aria-hidden="true"
          className="h-[2px] w-full origin-left"
          style={{ scaleX: smoothProgress, backgroundColor: store.accentColor }}
        />

        {arch === 'AtelierEditorial' || arch === 'BoutiqueGallery' ? (
          /* Centered Maison 3-Zone Header */
          <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 grid grid-cols-12 items-center gap-2 sm:gap-4">
            <nav className={`hidden lg:flex col-span-4 items-center gap-5 text-xs uppercase tracking-[0.14em] font-medium ${theme.textMuted}`}>
              <a href="#catalog" className="hover:underline underline-offset-4 whitespace-nowrap">
                Catalog
              </a>
              <a href="#featured" className="hover:underline underline-offset-4 whitespace-nowrap">
                Collections
              </a>
              <a href="#story" className="hover:underline underline-offset-4 whitespace-nowrap">
                Story
              </a>
              <button
                type="button"
                onClick={() => {
                  setTrackError('');
                  setTrackOpen(true);
                }}
                className="hover:underline underline-offset-4 whitespace-nowrap cursor-pointer"
              >
                Track
              </button>
            </nav>

            <a
              href={`/store/${store.slug}`}
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="col-span-5 lg:col-span-4 flex items-center lg:justify-center gap-2 whitespace-nowrap min-w-0"
            >
              <BrandMark
                logoType={store.logoType}
                logoIcon={store.logoIcon}
                logoUrl={store.logoUrl}
                accentColor={store.accentColor}
                brandName={store.brandName}
                size="sm"
              />
              <span className={`text-sm sm:text-lg font-semibold truncate ${theme.headingClass}`}>
                {store.brandName}
              </span>
            </a>

            <div className="col-span-7 lg:col-span-4 flex items-center justify-end gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setSearchPaletteOpen(true)}
                aria-label="Search products"
                className={`hidden sm:inline-flex min-h-[38px] min-w-[38px] px-2 items-center justify-center border ${theme.border} ${theme.cardBg} text-xs hover:opacity-80 cursor-pointer ${theme.radiusButton}`}
              >
                <Search className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(getStorePublicUrl(store.slug));
                    setCopiedStorefrontLink(true);
                    setTimeout(() => setCopiedStorefrontLink(false), 1800);
                  } catch {
                    // ignore
                  }
                }}
                aria-label="Share storefront link"
                title="Copy Store Link"
                className={`hidden xl:inline-flex min-h-[38px] min-w-[38px] px-2 items-center justify-center border ${theme.border} ${theme.cardBg} text-xs hover:opacity-80 cursor-pointer ${theme.radiusButton}`}
              >
                {copiedStorefrontLink ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Share2 className="w-3.5 h-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setAccountOpen(true)}
                aria-label={currentUser ? 'Open account and order history' : 'Sign in or view account'}
                title={currentUser ? `Account (${currentUser.email || 'Signed In'})` : 'Account & Orders'}
                className={`inline-flex min-h-[38px] px-2 sm:px-2.5 items-center justify-center gap-1.5 border ${theme.border} ${theme.cardBg} text-[11px] sm:text-xs font-medium hover:opacity-80 whitespace-nowrap shrink-0 cursor-pointer ${theme.radiusButton}`}
              >
                <span className="relative inline-flex items-center justify-center">
                  <UserIcon className="w-3.5 h-3.5" />
                  {currentUser && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-500 ring-1 ring-black/20"
                    />
                  )}
                </span>
                <span className="max-w-[72px] sm:max-w-[92px] truncate">
                  {currentUser?.displayName?.split(' ')[0] || 'Account'}
                </span>
              </button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => {
                  setDrawerTab('saved');
                  setCheckoutStep('bag');
                  setCartOpen(true);
                }}
                aria-label={`Open wishlist (${wishlistCount} saved)`}
                title="Open Wishlist"
                data-wishlist-count={wishlistCount}
                className={`min-h-[38px] px-2 sm:px-2.5 inline-flex items-center justify-center gap-1 border transition-colors hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer ${
                  wishlistCount > 0
                    ? 'border-rose-500/35 bg-rose-500/[0.08]'
                    : `${theme.border} ${theme.cardBg}`
                } text-[11px] sm:text-xs font-medium ${theme.radiusButton}`}
              >
                <motion.span
                  key={`wish-hdr-heart-${wishPulseCount}`}
                  initial={wishPulseCount > 0 ? { scale: 1.48 } : false}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 18 }}
                  className="inline-flex items-center justify-center"
                >
                  <Heart
                    className={`w-3.5 h-3.5 transition-colors ${
                      wishlistCount > 0 ? 'fill-rose-500 text-rose-500' : ''
                    }`}
                  />
                </motion.span>
                <motion.span
                  key={`wish-hdr-count-${wishlistCount}`}
                  initial={{ scale: 1.32, opacity: 0.65 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 22 }}
                  aria-live="polite"
                  className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full font-mono-tabular text-[10px] font-semibold transition-colors ${
                    wishlistCount > 0
                      ? 'bg-rose-600 text-white'
                      : theme.isDark
                        ? 'bg-white/12 text-white/80'
                        : 'bg-black/8 text-[#4B4943]'
                  }`}
                >
                  {wishlistCount}
                </motion.span>
              </motion.button>

              <motion.button
                key={`bag-btn-${bagPulseCount}`}
                type="button"
                initial={bagPulseCount > 0 ? { scale: 1.12 } : false}
                animate={{ scale: 1 }}
                whileTap={{ scale: 0.96 }}
                transition={{ type: 'spring', stiffness: 450, damping: 24 }}
                onClick={() => {
                  setDrawerTab('bag');
                  setCheckoutStep('bag');
                  setCartOpen(true);
                }}
                className={`min-h-[38px] inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-semibold transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer ${theme.radiusButton}`}
                style={{ backgroundColor: store.accentColor, color: accentText }}
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span className="tabular-nums">Bag ({cartCount})</span>
              </motion.button>
            </div>
          </div>
        ) : (
          /* Standard / TechBlueprint Command / Street / Organic Header */
          <>
            <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3 sm:gap-5">
              <a
                href={`/store/${store.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="flex items-center gap-2 whitespace-nowrap min-w-0 shrink-0"
              >
                <BrandMark
                  logoType={store.logoType}
                  logoIcon={store.logoIcon}
                  logoUrl={store.logoUrl}
                  accentColor={store.accentColor}
                  brandName={store.brandName}
                  size="sm"
                />
                <span
                  className={`text-sm sm:text-lg font-semibold truncate max-w-[118px] sm:max-w-[200px] ${
                    arch === 'StreetMagazine' ? 'uppercase tracking-wider' : ''
                  } ${theme.headingClass}`}
                >
                  {store.brandName}
                </span>
              </a>

              {arch === 'TechBlueprint' ? (
                <button
                  type="button"
                  onClick={() => setSearchPaletteOpen(true)}
                  className={`hidden md:flex flex-1 max-w-sm items-center justify-between gap-3 px-3.5 py-2 border ${theme.border} ${theme.surfaceBg} ${theme.radiusButton} text-xs ${theme.textMuted} hover:opacity-85 cursor-pointer`}
                >
                  <span className="inline-flex items-center gap-2 truncate">
                    <Search className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Search specs, SKU or items...</span>
                  </span>
                  <span className={`font-mono-tabular text-[10px] px-1.5 py-0.5 border ${theme.border}`}>
                    ⌘K
                  </span>
                </button>
              ) : (
                <nav
                  className={`hidden md:flex items-center gap-5 text-sm font-medium ${
                    arch === 'StreetMagazine' ? 'uppercase text-xs tracking-widest font-bold' : ''
                  } ${theme.textMuted}`}
                >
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
                  <button
                    type="button"
                    onClick={() => setSearchPaletteOpen(true)}
                    className="inline-flex items-center gap-1.5 hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>Search</span>
                  </button>
                </nav>
              )}

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                {arch === 'TechBlueprint' && (
                  <button
                    type="button"
                    onClick={() => {
                      setTrackError('');
                      setTrackOpen(true);
                    }}
                    className={`hidden lg:inline-flex min-h-[38px] px-2.5 items-center justify-center border ${theme.border} ${theme.cardBg} text-xs font-mono-tabular hover:opacity-80 cursor-pointer ${theme.radiusButton}`}
                  >
                    Track
                  </button>
                )}

                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(getStorePublicUrl(store.slug));
                      setCopiedStorefrontLink(true);
                      setTimeout(() => setCopiedStorefrontLink(false), 1800);
                    } catch {
                      // ignore
                    }
                  }}
                  aria-label="Share storefront link"
                  title="Copy Store Link"
                  className={`hidden sm:inline-flex min-h-[38px] min-w-[38px] px-2.5 items-center justify-center gap-1.5 border ${theme.border} ${theme.cardBg} text-xs font-medium hover:opacity-80 cursor-pointer ${theme.radiusButton}`}
                >
                  {copiedStorefrontLink ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Share2 className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden xl:inline">{copiedStorefrontLink ? 'Copied' : 'Share'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAccountOpen(true)}
                  aria-label={currentUser ? 'Open account and order history' : 'Sign in or view account'}
                  title={currentUser ? `Account (${currentUser.email || 'Signed In'})` : 'Account & Orders'}
                  className={`inline-flex min-h-[38px] px-2 sm:px-3 items-center justify-center gap-1.5 border ${theme.border} ${theme.cardBg} text-[11px] sm:text-xs font-medium hover:opacity-80 whitespace-nowrap shrink-0 cursor-pointer ${theme.radiusButton}`}
                >
                  <span className="relative inline-flex items-center justify-center">
                    <UserIcon className="w-3.5 h-3.5" />
                    {currentUser && (
                      <span
                        aria-hidden="true"
                        className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-500 ring-1 ring-black/20"
                      />
                    )}
                  </span>
                  <span className="max-w-[68px] sm:max-w-[96px] truncate">
                    {currentUser?.displayName?.split(' ')[0] || 'Account'}
                  </span>
                </button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={() => {
                    setDrawerTab('saved');
                    setCheckoutStep('bag');
                    setCartOpen(true);
                  }}
                  aria-label={`Open wishlist (${wishlistCount} saved)`}
                  title="Open Wishlist"
                  data-wishlist-count={wishlistCount}
                  className={`min-h-[38px] px-2 sm:px-3 flex items-center justify-center gap-1 sm:gap-1.5 border transition-colors hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer ${
                    wishlistCount > 0
                      ? 'border-rose-500/35 bg-rose-500/[0.08]'
                      : `${theme.border} ${theme.cardBg}`
                  } text-[11px] sm:text-xs font-medium ${theme.radiusButton}`}
                >
                  <motion.span
                    key={`wish-hdr-heart-${wishPulseCount}`}
                    initial={wishPulseCount > 0 ? { scale: 1.48 } : false}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 520, damping: 18 }}
                    className="inline-flex items-center justify-center"
                  >
                    <Heart
                      className={`w-3.5 h-3.5 transition-colors ${
                        wishlistCount > 0 ? 'fill-rose-500 text-rose-500' : ''
                      }`}
                    />
                  </motion.span>
                  <span className="hidden lg:inline">Wishlist</span>
                  <motion.span
                    key={`wish-hdr-count-${wishlistCount}`}
                    initial={{ scale: 1.32, opacity: 0.65 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 22 }}
                    aria-live="polite"
                    className={`inline-flex items-center justify-center min-w-[18px] sm:min-w-[20px] h-[18px] sm:h-5 px-1 rounded-full font-mono-tabular text-[10px] sm:text-[11px] font-semibold transition-colors ${
                      wishlistCount > 0
                        ? 'bg-rose-600 text-white shadow-xs'
                        : theme.isDark
                          ? 'bg-white/12 text-white/80'
                          : 'bg-black/8 text-[#4B4943]'
                    }`}
                  >
                    {wishlistCount}
                  </motion.span>
                </motion.button>

                <motion.button
                  key={`bag-btn-${bagPulseCount}`}
                  type="button"
                  initial={bagPulseCount > 0 ? { scale: 1.12 } : false}
                  animate={{ scale: 1 }}
                  whileTap={{ scale: 0.96 }}
                  transition={{ type: 'spring', stiffness: 450, damping: 24 }}
                  onClick={() => {
                    setDrawerTab('bag');
                    setCheckoutStep('bag');
                    setCartOpen(true);
                  }}
                  className={`min-h-[38px] inline-flex items-center gap-1.5 px-2.5 sm:px-4 py-1.5 text-[11px] sm:text-xs font-semibold transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer ${theme.radiusButton}`}
                  style={{ backgroundColor: store.accentColor, color: accentText }}
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span className="tabular-nums">Bag ({cartCount})</span>
                </motion.button>
              </div>
            </div>

            {arch === 'OrganicJournal' && (
              <div className={`hidden md:block border-t ${theme.border} ${theme.surfaceBg}`}>
                <div className={`max-w-7xl mx-auto px-6 py-2 flex items-center justify-between gap-4 text-[11px] ${theme.textMuted}`}>
                  <div className="flex items-center gap-4 overflow-x-auto">
                    {categories.slice(0, 5).map((cat) => (
                      <a
                        key={cat}
                        href="#catalog"
                        onClick={() => {
                          setShowSavedOnly(false);
                          setSelectedCategory(cat);
                        }}
                        className={`whitespace-nowrap hover:underline underline-offset-4 ${
                          selectedCategory === cat && !showSavedOnly ? 'font-semibold underline' : ''
                        }`}
                      >
                        {cat}
                      </a>
                    ))}
                  </div>
                  <span className="font-mono-tabular whitespace-nowrap">
                    Small-batch provenance · 14-day care promise
                  </span>
                </div>
              </div>
            )}
          </>
        )}
      </header>

      {/* Editorial Hero Showcase (Supports Split, Cinematic Full-Bleed, and Minimal Gallery Layouts) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-6 relative">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 w-[78%] h-48 blur-3xl opacity-15"
          style={{
            background: `radial-gradient(ellipse at center, ${store.accentColor}, transparent 70%)`,
          }}
        />

        {theme.activeHeroLayout === 'Cinematic' ? (
          <div
            ref={heroMediaRef}
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const xPct = (e.clientX - rect.left) / rect.width;
              const yPct = (e.clientY - rect.top) / rect.height;
              setHeroSpot({ x: xPct * 100, y: yPct * 100, active: true });
            }}
            onMouseLeave={() => setHeroSpot((prev) => ({ ...prev, active: false }))}
            className={`relative min-h-[440px] sm:min-h-[540px] overflow-hidden border ${theme.border} ${theme.radiusCard} ${theme.cardShadow} flex items-end`}
          >
            <motion.div
              style={{ y: heroImageY, scale: heroImageScale }}
              className="absolute inset-0 w-full h-full will-change-transform"
            >
              <ProductVisual
                src={store.heroImage}
                alt={store.brandName}
                title={store.brandName}
                isDark={theme.isDark}
                className="w-full h-full object-cover"
              />
            </motion.div>
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/88 via-black/45 to-black/15" />

            <div className="relative z-10 w-full p-7 sm:p-12 lg:p-16 flex flex-col lg:flex-row lg:items-end justify-between gap-8 text-white">
              <div className="max-w-2xl">
                <p className="text-xs uppercase tracking-[0.22em] text-white/75 mb-3">
                  {store.category} · {store.stylePreset}
                </p>
                <h1
                  className={`text-4xl sm:text-5xl lg:text-6xl font-semibold leading-[1.02] mb-4 ${theme.headingClass}`}
                  style={{ textWrap: 'balance' }}
                >
                  {store.heroTitle}
                </h1>
                <p className="text-sm sm:text-base leading-relaxed text-white/85 mb-7 max-w-xl">
                  {store.heroSubtitle}
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <motion.a
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.97 }}
                    href="#catalog"
                    className={`min-h-[46px] inline-flex items-center justify-center gap-2 px-7 py-3 text-sm font-semibold hover:opacity-90 ${theme.radiusButton}`}
                    style={{ backgroundColor: store.accentColor, color: accentText }}
                  >
                    <span>{store.heroCta || 'Shop Collection'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </motion.a>
                  <button
                    type="button"
                    onClick={() => {
                      setTrackError('');
                      setTrackOpen(true);
                    }}
                    className={`min-h-[46px] inline-flex items-center justify-center px-5 py-3 text-sm font-medium border border-white/25 bg-black/35 backdrop-blur-sm hover:bg-black/55 cursor-pointer ${theme.radiusButton}`}
                  >
                    Track Order
                  </button>
                </div>
              </div>

              {activeSpotlight && (
                <div className="flex items-end gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openProductModal(activeSpotlight)}
                    className="flex items-center gap-3 text-left bg-black/65 backdrop-blur-md border border-white/20 rounded-xl p-2.5 pr-4 text-white hover:bg-black/80 transition-colors cursor-pointer max-w-xs"
                  >
                    <div className="w-14 h-14 rounded-lg overflow-hidden shrink-0 bg-stone-800">
                      <ProductVisual
                        src={activeSpotlight.imageUrl}
                        alt={activeSpotlight.name}
                        title={activeSpotlight.name}
                        isDark
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-wider text-white/70 truncate">
                        Featured · {activeSpotlight.category}
                      </p>
                      <p className="text-xs font-semibold truncate">{activeSpotlight.name}</p>
                      <p className="text-xs font-mono-tabular text-white/95 mt-0.5">
                        {formatMoney(activeSpotlight.price, store.currency)}
                      </p>
                    </div>
                  </button>
                </div>
              )}
            </div>

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 transition-opacity duration-300"
              style={{
                opacity: heroSpot.active ? 1 : 0,
                background: `radial-gradient(460px circle at ${heroSpot.x}% ${heroSpot.y}%, rgba(255,255,255,0.16), transparent 60%)`,
              }}
            />
          </div>
        ) : theme.activeHeroLayout === 'Lookbook' ? (
          <div className={`grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch`}>
            <div
              className={`lg:col-span-5 border ${theme.border} ${theme.cardBg} ${theme.radiusCard} ${theme.cardShadow} p-7 sm:p-10 flex flex-col justify-between`}
            >
              <div>
                <div className={`flex items-center justify-between gap-2 mb-6 pb-4 border-b ${theme.border}`}>
                  <span className={`text-[11px] uppercase tracking-[0.2em] font-medium ${theme.textMuted}`}>
                    {store.category}
                  </span>
                  <span className={`text-[11px] font-mono-tabular ${theme.textMuted}`}>
                    {store.stylePreset}
                  </span>
                </div>
                <h1
                  className={`text-4xl sm:text-5xl font-semibold leading-[1.03] mb-4 ${theme.headingClass}`}
                  style={{ textWrap: 'balance' }}
                >
                  {store.heroTitle}
                </h1>
                <p className={`text-sm sm:text-base leading-relaxed mb-8 ${theme.textMuted}`}>
                  {store.heroSubtitle}
                </p>
              </div>

              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href="#catalog"
                    className={`min-h-[46px] inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold hover:opacity-90 ${theme.radiusButton}`}
                    style={{ backgroundColor: store.accentColor, color: accentText }}
                  >
                    <span>{store.heroCta || 'Shop Collection'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setTrackError('');
                      setTrackOpen(true);
                    }}
                    className={`min-h-[46px] inline-flex items-center justify-center px-5 py-3 text-sm font-medium border ${theme.border} hover:opacity-75 cursor-pointer ${theme.radiusButton}`}
                  >
                    Track Order
                  </button>
                </div>

                {activeSpotlight && (
                  <button
                    type="button"
                    onClick={() => openProductModal(activeSpotlight)}
                    className={`w-full flex items-center gap-3 text-left p-2.5 border ${theme.border} ${theme.surfaceBg} ${theme.radiusCard} hover:opacity-90 transition-opacity cursor-pointer`}
                  >
                    <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0">
                      <ProductVisual
                        src={activeSpotlight.imageUrl}
                        alt={activeSpotlight.name}
                        title={activeSpotlight.name}
                        isDark={theme.isDark}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={`text-[10px] uppercase tracking-wider ${theme.textMuted}`}>
                        Lookbook Highlight
                      </p>
                      <p className="text-xs font-semibold truncate">{activeSpotlight.name}</p>
                    </div>
                    <span className="text-xs font-mono-tabular font-semibold shrink-0">
                      {formatMoney(activeSpotlight.price, store.currency)}
                    </span>
                  </button>
                )}
              </div>
            </div>

            <div
              className={`lg:col-span-7 relative min-h-[340px] sm:min-h-[480px] overflow-hidden border ${theme.border} ${theme.radiusCard} ${theme.cardShadow}`}
            >
              <ProductVisual
                src={store.heroImage}
                alt={store.brandName}
                title={store.brandName}
                isDark={theme.isDark}
                className="w-full h-full object-cover"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
            </div>
          </div>
        ) : theme.activeHeroLayout === 'Showcase' ? (
          <div className={`border ${theme.border} ${theme.cardBg} ${theme.radiusCard} ${theme.cardShadow} overflow-hidden`}>
            <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-7 p-7 sm:p-11 lg:p-14 flex flex-col justify-between">
                <div>
                  <p className={`text-xs uppercase tracking-[0.2em] mb-3 ${theme.textMuted}`}>
                    {store.category} · {store.stylePreset}
                  </p>
                  <h1
                    className={`text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold leading-[1.03] mb-4 ${theme.headingClass}`}
                    style={{ textWrap: 'balance' }}
                  >
                    {store.heroTitle}
                  </h1>
                  <p className={`text-sm sm:text-base leading-relaxed mb-7 max-w-xl ${theme.textMuted}`}>
                    {store.heroSubtitle}
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <a
                      href="#catalog"
                      className={`min-h-[46px] inline-flex items-center justify-center gap-2 px-7 py-3 text-sm font-semibold hover:opacity-90 ${theme.radiusButton}`}
                      style={{ backgroundColor: store.accentColor, color: accentText }}
                    >
                      <span>{store.heroCta || 'Shop Collection'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setTrackError('');
                        setTrackOpen(true);
                      }}
                      className={`min-h-[46px] inline-flex items-center justify-center px-5 py-3 text-sm font-medium border ${theme.border} hover:opacity-75 cursor-pointer ${theme.radiusButton}`}
                    >
                      Track Order
                    </button>
                  </div>
                </div>

                <div className={`grid grid-cols-3 gap-4 mt-8 pt-6 border-t ${theme.border}`}>
                  <div>
                    <p className={`text-[11px] uppercase tracking-wider ${theme.textMuted}`}>Catalog</p>
                    <p className="text-base sm:text-lg font-mono-tabular font-semibold mt-0.5">
                      {products.length} Items
                    </p>
                  </div>
                  <div>
                    <p className={`text-[11px] uppercase tracking-wider ${theme.textMuted}`}>Categories</p>
                    <p className="text-base sm:text-lg font-mono-tabular font-semibold mt-0.5">
                      {Math.max(1, categories.filter((c) => c !== 'All').length)} Lines
                    </p>
                  </div>
                  <div>
                    <p className={`text-[11px] uppercase tracking-wider ${theme.textMuted}`}>Dispatch</p>
                    <p className="text-base sm:text-lg font-semibold mt-0.5">
                      Tracked
                    </p>
                  </div>
                </div>
              </div>

              <div className={`lg:col-span-5 relative min-h-[300px] sm:min-h-[420px] border-t lg:border-t-0 lg:border-l ${theme.border}`}>
                <ProductVisual
                  src={store.heroImage}
                  alt={store.brandName}
                  title={store.brandName}
                  isDark={theme.isDark}
                  className="w-full h-full object-cover"
                />
                {activeSpotlight && (
                  <button
                    type="button"
                    onClick={() => openProductModal(activeSpotlight)}
                    className="absolute bottom-4 left-4 right-4 flex items-center gap-3 text-left bg-black/70 backdrop-blur-md border border-white/15 rounded-xl p-2.5 pr-4 text-white hover:bg-black/85 transition-colors cursor-pointer"
                  >
                    <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0 bg-stone-800">
                      <ProductVisual
                        src={activeSpotlight.imageUrl}
                        alt={activeSpotlight.name}
                        title={activeSpotlight.name}
                        isDark
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] uppercase tracking-wider text-white/70 truncate">
                        Flagship Spotlight
                      </p>
                      <p className="text-xs font-semibold truncate">{activeSpotlight.name}</p>
                    </div>
                    <p className="text-xs font-mono-tabular font-semibold shrink-0">
                      {formatMoney(activeSpotlight.price, store.currency)}
                    </p>
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : theme.activeHeroLayout === 'Minimal' ? (
          <div className={`border ${theme.border} ${theme.cardBg} ${theme.radiusCard} ${theme.cardShadow} overflow-hidden`}>
            <div className="px-6 sm:px-12 pt-10 sm:pt-14 pb-8 text-center max-w-3xl mx-auto">
              <p className={`text-xs uppercase tracking-[0.22em] mb-3 ${theme.textMuted}`}>
                {store.category} · {store.stylePreset}
              </p>
              <h1
                className={`text-4xl sm:text-5xl lg:text-6xl font-semibold leading-[1.04] mb-4 ${theme.headingClass}`}
                style={{ textWrap: 'balance' }}
              >
                {store.heroTitle}
              </h1>
              <p className={`text-sm sm:text-base leading-relaxed mb-7 max-w-xl mx-auto ${theme.textMuted}`}>
                {store.heroSubtitle}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <a
                  href="#catalog"
                  className={`min-h-[46px] inline-flex items-center justify-center gap-2 px-7 py-3 text-sm font-semibold hover:opacity-90 ${theme.radiusButton}`}
                  style={{ backgroundColor: store.accentColor, color: accentText }}
                >
                  <span>{store.heroCta || 'Shop Collection'}</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setTrackError('');
                    setTrackOpen(true);
                  }}
                  className={`min-h-[46px] inline-flex items-center justify-center px-5 py-3 text-sm font-medium border ${theme.border} hover:opacity-75 cursor-pointer ${theme.radiusButton}`}
                >
                  Track Order
                </button>
              </div>
            </div>

            <div className={`relative h-72 sm:h-96 overflow-hidden border-t ${theme.border}`}>
              <ProductVisual
                src={store.heroImage}
                alt={store.brandName}
                title={store.brandName}
                isDark={theme.isDark}
                className="w-full h-full object-cover"
              />
              {activeSpotlight && (
                <button
                  type="button"
                  onClick={() => openProductModal(activeSpotlight)}
                  className="absolute bottom-4 right-4 flex items-center gap-3 text-left bg-black/70 backdrop-blur-md border border-white/15 rounded-xl p-2 pr-3.5 text-white hover:bg-black/85 transition-colors cursor-pointer max-w-xs"
                >
                  <div className="w-11 h-11 rounded-lg overflow-hidden shrink-0 bg-stone-800">
                    <ProductVisual
                      src={activeSpotlight.imageUrl}
                      alt={activeSpotlight.name}
                      title={activeSpotlight.name}
                      isDark
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-wider text-white/70 truncate">
                      In Spotlight
                    </p>
                    <p className="text-xs font-semibold truncate">{activeSpotlight.name}</p>
                    <p className="text-[11px] font-mono-tabular text-white/90">
                      {formatMoney(activeSpotlight.price, store.currency)}
                    </p>
                  </div>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div
            className={`relative grid grid-cols-1 lg:grid-cols-12 overflow-hidden border ${theme.border} ${theme.cardBg} ${theme.radiusCard} ${theme.cardShadow} items-stretch`}
            style={{ perspective: '1200px' }}
          >
            <div className="lg:col-span-6 p-7 sm:p-12 lg:p-16 flex flex-col justify-center">
              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
                className={`text-xs uppercase tracking-widest mb-3 ${theme.textMuted}`}
              >
                {store.category} · {store.stylePreset}
              </motion.p>
              <motion.h1
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
                className={`text-4xl sm:text-5xl lg:text-[3.4rem] font-semibold leading-[1.04] mb-4 ${theme.headingClass}`}
                style={{ textWrap: 'balance' }}
              >
                {store.heroTitle}
              </motion.h1>
              <motion.p
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className={`text-sm sm:text-base leading-relaxed mb-8 max-w-lg ${theme.textMuted}`}
              >
                {store.heroSubtitle}
              </motion.p>
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-wrap items-center gap-3"
              >
                <motion.a
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.97 }}
                  transition={{ duration: 0.16 }}
                  href="#catalog"
                  className={`min-h-[46px] inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold transition-opacity hover:opacity-90 whitespace-nowrap ${theme.radiusButton}`}
                  style={{ backgroundColor: store.accentColor, color: accentText }}
                >
                  <span>{store.heroCta || 'Shop Collection'}</span>
                  <ArrowRight className="w-4 h-4" />
                </motion.a>
                <motion.button
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.97 }}
                  transition={{ duration: 0.16 }}
                  type="button"
                  onClick={() => {
                    setTrackError('');
                    setTrackOpen(true);
                  }}
                  className={`min-h-[46px] inline-flex items-center justify-center px-5 py-3 text-sm font-medium border ${theme.border} hover:opacity-75 transition-opacity whitespace-nowrap cursor-pointer ${theme.radiusButton}`}
                >
                  Track Order
                </motion.button>
              </motion.div>
            </div>

            <div
              ref={heroMediaRef}
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const xPct = (e.clientX - rect.left) / rect.width;
                const yPct = (e.clientY - rect.top) / rect.height;
                setHeroSpot({
                  x: xPct * 100,
                  y: yPct * 100,
                  active: true,
                });
                setHeroTilt({
                  rx: (0.5 - yPct) * 3.5,
                  ry: (xPct - 0.5) * 3.5,
                });
              }}
              onMouseLeave={() => {
                setHeroSpot((prev) => ({ ...prev, active: false }));
                setHeroTilt({ rx: 0, ry: 0 });
              }}
              className="lg:col-span-6 min-h-[300px] lg:min-h-[500px] relative overflow-hidden"
            >
              <motion.div
                style={{ y: heroImageY, scale: heroImageScale }}
                animate={{ rotateX: heroTilt.rx, rotateY: heroTilt.ry }}
                transition={{ type: 'spring', stiffness: 180, damping: 24 }}
                className="w-full h-full will-change-transform"
              >
                <ProductVisual
                  src={store.heroImage}
                  alt={store.brandName}
                  title={store.brandName}
                  isDark={theme.isDark}
                  className="w-full h-full object-cover"
                />
              </motion.div>

              {/* Measured Bottom Scrim + Live Featured Product Spotlight Switcher */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />

              {activeSpotlight && (
                <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-3 z-10">
                  <AnimatePresence mode="wait">
                    <motion.button
                      key={activeSpotlight.id}
                      type="button"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.22 }}
                      onClick={() => openProductModal(activeSpotlight)}
                      className="flex items-center gap-3 text-left bg-black/65 backdrop-blur-md border border-white/15 rounded-xl p-2.5 pr-4 text-white hover:bg-black/80 transition-colors cursor-pointer min-w-0 max-w-xs"
                    >
                      <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0 bg-stone-800">
                        <ProductVisual
                          src={activeSpotlight.imageUrl}
                          alt={activeSpotlight.name}
                          title={activeSpotlight.name}
                          isDark
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] uppercase tracking-wider text-white/70 truncate">
                          Featured · {activeSpotlight.category}
                        </p>
                        <p className="text-xs font-semibold truncate">{activeSpotlight.name}</p>
                        <p className="text-[11px] font-mono-tabular text-white/90">
                          {formatMoney(activeSpotlight.price, store.currency)}
                        </p>
                      </div>
                    </motion.button>
                  </AnimatePresence>

                  {featuredProducts.length > 1 && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setFeaturedIndex(
                            (idx) => (idx - 1 + featuredProducts.length) % featuredProducts.length
                          )
                        }
                        aria-label="Previous featured item"
                        className="w-8 h-8 rounded-lg bg-black/65 backdrop-blur-md border border-white/15 text-white flex items-center justify-center hover:bg-black/85 cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setFeaturedIndex((idx) => (idx + 1) % featuredProducts.length)
                        }
                        aria-label="Next featured item"
                        className="w-8 h-8 rounded-lg bg-black/65 backdrop-blur-md border border-white/15 text-white flex items-center justify-center hover:bg-black/85 cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Interactive Cursor Light Sheen */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 transition-opacity duration-300"
                style={{
                  opacity: heroSpot.active ? 1 : 0,
                  background: `radial-gradient(420px circle at ${heroSpot.x}% ${heroSpot.y}%, rgba(255,255,255,0.22), transparent 60%)`,
                }}
              />
            </div>
          </div>
        )}

        {/* Architecture-Adaptive Sub-Hero Strip */}
        {arch === 'AtelierEditorial' ? (
          <div className={`mt-6 border-y ${theme.border} grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x ${theme.border} text-xs`}>
            {[
              { num: '01', title: 'Curated Objects', desc: store.category },
              { num: '02', title: 'Material Provenance', desc: `Selected by ${store.brandName}` },
              { num: '03', title: 'Client Dispatch', desc: '24–48h Tracked Delivery' },
              { num: '04', title: 'Archival Guarantee', desc: '14-Day Returns & Support' },
            ].map((ch) => (
              <div key={ch.num} className="px-4 py-4 flex items-baseline gap-3">
                <span className="font-mono-tabular text-[11px] opacity-55">{ch.num}</span>
                <div className="min-w-0">
                  <p className={`font-semibold truncate ${theme.headingClass}`}>{ch.title}</p>
                  <p className={`truncate mt-0.5 ${theme.textMuted}`}>{ch.desc}</p>
                </div>
              </div>
            ))}
          </div>
        ) : arch === 'TechBlueprint' ? (
          <div className={`mt-6 border ${theme.border} ${theme.surfaceBg} ${theme.radiusCard} grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x ${theme.border} text-xs font-mono-tabular`}>
            {[
              { code: 'SPEC // 01', label: 'DISPATCH', val: '24–48H TRACKED' },
              { code: 'SPEC // 02', label: 'INSPECTION', val: 'QC VERIFIED' },
              { code: 'SPEC // 03', label: 'PAYMENTS', val: 'CARD · COD · EXPRESS' },
              { code: 'SPEC // 04', label: 'PROTECTION', val: '14-DAY RETURNS' },
            ].map((row) => (
              <div key={row.code} className="p-3.5 space-y-1">
                <span className={`block text-[10px] tracking-widest ${theme.textMuted}`}>{row.code}</span>
                <p className="font-semibold text-[11px]">{row.label}</p>
                <p className={`text-[11px] ${theme.textMuted}`}>{row.val}</p>
              </div>
            ))}
          </div>
        ) : arch === 'BoutiqueGallery' ? (
          <div className={`mt-6 border-y ${theme.border} py-5 grid grid-cols-1 sm:grid-cols-3 gap-4 sm:divide-x ${theme.border} text-center text-xs`}>
            {[
              { title: 'Concierge Dispatch', desc: 'Dispatched with live courier tracking in 24–48h' },
              { title: 'Maison Authenticity', desc: `Curated exclusively by ${store.brandName}` },
              { title: 'Complimentary Care', desc: '14-day return & size exchange assurance' },
            ].map((item) => (
              <div key={item.title} className="px-4">
                <p className={`text-sm font-semibold ${theme.headingClass}`}>{item.title}</p>
                <p className={`text-[11px] mt-0.5 ${theme.textMuted}`}>{item.desc}</p>
              </div>
            ))}
          </div>
        ) : (
          <>
            {/* Continuous GPU Marquee Brand Strip */}
            <div className={`mt-6 border-y ${theme.border} overflow-hidden py-2.5 select-none`}>
              <div className="animate-karto-marquee items-center">
                {[0, 1].map((dup) => (
                  <div key={dup} className="flex items-center gap-8 pr-8 shrink-0">
                    {marqueeItems.map((label, idx) => (
                      <span
                        key={`${dup}-${idx}`}
                        className={`text-xs uppercase tracking-[0.18em] font-medium whitespace-nowrap ${theme.textMuted}`}
                      >
                        {label}
                        <span className="ml-8 opacity-40" aria-hidden="true">
                          /
                        </span>
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            </div>

            {/* Store Trust Strip */}
            <div className={`grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 py-6 border-b ${theme.border} text-xs`}>
              {[
                { icon: Truck, title: 'Tracked Dispatch', desc: 'Ships within 24–48 hours' },
                { icon: PackageCheck, title: 'Inspected Quality', desc: `Direct from ${store.brandName}` },
                { icon: ShieldCheck, title: 'Secure Checkout', desc: 'Card, Promo Codes & COD' },
                { icon: MessageCircle, title: 'Direct Support', desc: '14-day return assurance' },
              ].map((item, idx) => {
                const Icon = item.icon;
                return (
                  <motion.div
                    key={item.title}
                    initial={{ opacity: 0, y: 10 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.3 }}
                    transition={{ duration: 0.25, delay: idx * 0.05 }}
                    className={`p-3 sm:p-3.5 border ${theme.border} ${theme.surfaceBg} ${theme.radiusCard} flex items-center gap-3`}
                  >
                    <div
                      className={`w-8 h-8 rounded-lg border ${theme.border} ${theme.cardBg} flex items-center justify-center shrink-0`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{item.title}</p>
                      <p className={`truncate ${theme.textMuted}`}>{item.desc}</p>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Catalog Section with Shop-by-Department Strip, Filters, Deals, Price Tiers & Lookbook */}
      <section id="catalog" className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {categories.length > 2 && (
          <div className="mb-8">
            <div className="flex items-end justify-between gap-4 mb-4">
              <div>
                <p className={`text-xs uppercase tracking-wider ${theme.textMuted}`}>
                  Departments
                </p>
                <h2 className={`text-xl sm:text-2xl font-semibold mt-0.5 ${theme.headingClass}`}>
                  Shop by Category
                </h2>
              </div>
              <span className={`text-xs font-mono-tabular ${theme.textMuted}`}>
                Showing {filteredProducts.length} of {products.length} items
              </span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {categories
                .filter((cat) => cat !== 'All')
                .slice(0, 4)
                .map((cat) => {
                  const active = !showSavedOnly && selectedCategory === cat;
                  const count = categoryCounts.get(cat) || 0;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setShowSavedOnly(false);
                        setSelectedCategory(active ? 'All' : cat);
                      }}
                      className={`group p-4 text-left border transition-all duration-200 flex items-center justify-between gap-2 cursor-pointer ${theme.radiusCard} ${
                        active ? '' : `${theme.cardBg} ${theme.border} hover:-translate-y-0.5`
                      }`}
                      style={
                        active
                          ? {
                              backgroundColor: store.accentColor,
                              color: accentText,
                              borderColor: store.accentColor,
                            }
                          : undefined
                      }
                    >
                      <div className="min-w-0">
                        <p className={`text-sm font-semibold truncate ${theme.headingClass}`}>
                          {cat}
                        </p>
                        <p
                          className={`text-xs font-mono-tabular mt-0.5 ${
                            active ? 'opacity-80' : theme.textMuted
                          }`}
                        >
                          {count} {count === 1 ? 'item' : 'items'}
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </button>
                  );
                })}
            </div>
          </div>
        )}

        {/* Prominent Real-Time Product Search Bar */}
        <div className={`mb-6 p-3 sm:p-4 border ${theme.border} ${theme.cardBg} ${theme.radiusCard} ${theme.cardShadow}`}>
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="relative flex-1">
              <Search className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${theme.textMuted}`} />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search ${store.brandName} by product name, category, or keyword...`}
                aria-label="Search products by name or category"
                className={`w-full min-h-[44px] pl-10 pr-20 py-2.5 text-sm border ${theme.border} ${theme.surfaceBg} ${theme.radiusButton} focus:outline-none focus:ring-2 focus:ring-current/20 transition-shadow`}
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear product search"
                  className={`absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md ${theme.textMuted} hover:opacity-80 cursor-pointer`}
                >
                  <X className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setSearchPaletteOpen(true)}
                  title="Open quick search palette"
                  className={`hidden sm:inline-flex items-center gap-1 absolute right-3 top-1/2 -translate-y-1/2 px-2 py-0.5 text-[10px] font-mono-tabular border ${theme.border} ${theme.cardBg} ${theme.textMuted} rounded-md hover:opacity-85 cursor-pointer`}
                >
                  ⌘K
                </button>
              )}
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-3 text-xs shrink-0">
              <span className={`font-mono-tabular ${theme.textMuted}`}>
                {filteredProducts.length} {filteredProducts.length === 1 ? 'result' : 'results'}
                {searchQuery.trim() ? ` for “${searchQuery.trim()}”` : ''}
              </span>
              {(searchQuery || selectedCategory !== 'All' || showSavedOnly || inStockOnly || onSaleOnly || priceFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('All');
                    setShowSavedOnly(false);
                    setInStockOnly(false);
                    setOnSaleOnly(false);
                    setPriceFilter('all');
                  }}
                  className={`min-h-[34px] px-3 py-1 font-medium border ${theme.border} ${theme.radiusButton} hover:opacity-80 cursor-pointer`}
                >
                  Clear All
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 mb-8">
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
                  className={`relative min-h-[40px] px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${theme.radiusButton} ${
                    active ? '' : `${theme.surfaceBg} ${theme.textMuted} hover:opacity-80`
                  }`}
                  style={active ? { color: accentText } : undefined}
                >
                  {active && (
                    <motion.span
                      layoutId="store-cat-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className={`absolute inset-0 ${theme.radiusButton}`}
                      style={{ backgroundColor: store.accentColor }}
                    />
                  )}
                  <span className="relative z-10">{cat}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setShowSavedOnly((v) => !v)}
              className={`relative min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${theme.radiusButton} ${
                showSavedOnly ? '' : `${theme.surfaceBg} ${theme.textMuted} hover:opacity-80`
              }`}
              style={showSavedOnly ? { color: accentText } : undefined}
            >
              {showSavedOnly && (
                <motion.span
                  layoutId="store-cat-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className={`absolute inset-0 ${theme.radiusButton}`}
                  style={{ backgroundColor: store.accentColor }}
                />
              )}
              <Heart className={`w-3.5 h-3.5 relative z-10 ${showSavedOnly ? 'fill-current' : wishlistProducts.length > 0 ? 'text-rose-500 fill-rose-500' : ''}`} />
              <span className="relative z-10 tabular-nums">Wishlist ({wishlistProducts.length})</span>
            </button>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOnSaleOnly((v) => !v)}
              className={`min-h-[40px] px-3 py-2 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${theme.radiusButton} ${
                onSaleOnly ? '' : `${theme.border} ${theme.cardBg} ${theme.textMuted}`
              }`}
              style={
                onSaleOnly
                  ? {
                      backgroundColor: store.accentColor,
                      color: accentText,
                      borderColor: store.accentColor,
                    }
                  : undefined
              }
            >
              On Sale
            </button>

            <button
              type="button"
              onClick={() => setInStockOnly((v) => !v)}
              className={`min-h-[40px] px-3 py-2 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${theme.radiusButton} ${
                inStockOnly ? '' : `${theme.border} ${theme.cardBg} ${theme.textMuted}`
              }`}
              style={
                inStockOnly
                  ? {
                      backgroundColor: store.accentColor,
                      color: accentText,
                      borderColor: store.accentColor,
                    }
                  : undefined
              }
            >
              In Stock
            </button>

            <select
              value={priceFilter}
              onChange={(e) =>
                setPriceFilter(e.target.value as 'all' | 'under50' | '50to150' | 'over150')
              }
              aria-label="Filter by price"
              className={`min-h-[40px] px-3 py-2 text-xs font-medium border ${theme.border} ${theme.cardBg} ${theme.radiusButton} focus:outline-none`}
            >
              <option value="all">Price: All</option>
              <option value="under50">Under 50</option>
              <option value="50to150">50 – 150</option>
              <option value="over150">150+</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort products"
              className={`min-h-[40px] px-3 py-2 text-xs font-medium border ${theme.border} ${theme.cardBg} ${theme.radiusButton} focus:outline-none`}
            >
              <option value="featured">Sort: Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="name">Name: A to Z</option>
            </select>

            <div className={`hidden sm:inline-flex border ${theme.border} ${theme.cardBg} ${theme.radiusButton} p-0.5`}>
              <button
                type="button"
                onClick={() => setGridView('grid3')}
                aria-label="3-column grid view"
                className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-sm transition-colors cursor-pointer ${
                  gridView === 'grid3' ? '' : theme.textMuted
                }`}
                style={
                  gridView === 'grid3'
                    ? { backgroundColor: store.accentColor, color: accentText }
                    : undefined
                }
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setGridView('lookbook2')}
                aria-label="2-column lookbook view"
                className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-sm transition-colors cursor-pointer ${
                  gridView === 'lookbook2' ? '' : theme.textMuted
                }`}
                style={
                  gridView === 'lookbook2'
                    ? { backgroundColor: store.accentColor, color: accentText }
                    : undefined
                }
              >
                <Columns2 className="w-3.5 h-3.5" />
              </button>
            </div>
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
            {(showSavedOnly || inStockOnly || onSaleOnly || priceFilter !== 'all' || searchQuery || selectedCategory !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setShowSavedOnly(false);
                  setInStockOnly(false);
                  setOnSaleOnly(false);
                  setPriceFilter('all');
                  setSelectedCategory('All');
                  setSearchQuery('');
                }}
                className={`min-h-[40px] px-4 py-2 text-xs font-medium border ${theme.border} ${theme.radiusButton} cursor-pointer`}
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (() => {
          const showStreetBento =
            arch === 'StreetMagazine' &&
            filteredProducts.length >= 3 &&
            !showSavedOnly &&
            selectedCategory === 'All' &&
            !searchQuery.trim() &&
            !inStockOnly &&
            !onSaleOnly &&
            priceFilter === 'all';
          const spotlightProduct = showStreetBento ? filteredProducts[0] : null;
          const gridItems = showStreetBento ? filteredProducts.slice(1) : filteredProducts;

          return (
            <div className="space-y-6">
              {spotlightProduct && (
                <motion.article
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className={`grid grid-cols-1 lg:grid-cols-12 border ${theme.border} ${theme.cardBg} ${theme.radiusCard} ${theme.cardShadow} overflow-hidden`}
                >
                  <div className={`lg:col-span-7 aspect-[16/10] lg:aspect-auto lg:min-h-[380px] ${theme.surfaceBg} relative overflow-hidden group`}>
                    <button
                      type="button"
                      onClick={() => openProductModal(spotlightProduct)}
                      className="w-full h-full block cursor-pointer"
                    >
                      <ProductVisual
                        src={spotlightProduct.imageUrl}
                        alt={spotlightProduct.name}
                        title={spotlightProduct.name}
                        isDark={theme.isDark}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                    </button>
                    <span
                      className={`absolute top-4 left-4 px-3 py-1 text-[11px] font-bold uppercase tracking-widest ${theme.radiusButton}`}
                      style={{ backgroundColor: store.accentColor, color: accentText }}
                    >
                      Flagship Drop
                    </span>
                  </div>
                  <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-5">
                    <div>
                      <p className={`text-xs uppercase tracking-[0.2em] font-mono-tabular mb-2 ${theme.textMuted}`}>
                        {spotlightProduct.category} · {spotlightProduct.sku}
                      </p>
                      <button
                        type="button"
                        onClick={() => openProductModal(spotlightProduct)}
                        className="text-left cursor-pointer hover:underline"
                      >
                        <h3 className={`text-2xl sm:text-3xl font-semibold leading-tight mb-3 ${theme.headingClass}`}>
                          {spotlightProduct.name}
                        </h3>
                      </button>
                      <p className={`text-sm leading-relaxed mb-4 ${theme.textMuted}`}>
                        {spotlightProduct.description}
                      </p>
                      {parseVariants(spotlightProduct.variants).length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mb-3">
                          {parseVariants(spotlightProduct.variants).slice(0, 4).map((opt) => {
                            const selectedOpt =
                              cardVariants[spotlightProduct.id] ?? parseVariants(spotlightProduct.variants)[0];
                            const activeOpt = selectedOpt === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() =>
                                  setCardVariants((prev) => ({ ...prev, [spotlightProduct.id]: opt }))
                                }
                                className={`px-2.5 py-1 text-xs font-medium border cursor-pointer ${theme.radiusButton} ${
                                  activeOpt ? 'border-transparent' : `${theme.border} ${theme.surfaceBg}`
                                }`}
                                style={
                                  activeOpt
                                    ? { backgroundColor: store.accentColor, color: accentText }
                                    : undefined
                                }
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                    <div className={`pt-4 border-t ${theme.border} space-y-3`}>
                      <div className="flex items-baseline justify-between tabular-nums">
                        <span className="text-2xl font-bold">
                          {formatMoney(spotlightProduct.price, store.currency)}
                        </span>
                        <span className={`text-xs font-mono-tabular ${theme.textMuted}`}>
                          {spotlightProduct.stock > 0 ? `${spotlightProduct.stock} Ready` : 'Sold Out'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          disabled={spotlightProduct.stock <= 0}
                          onClick={() =>
                            addToCart(
                              spotlightProduct,
                              1,
                              false,
                              cardVariants[spotlightProduct.id] ?? parseVariants(spotlightProduct.variants)[0]
                            )
                          }
                          className={`min-h-[42px] px-4 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 ${theme.radiusButton}`}
                          style={{ backgroundColor: store.accentColor, color: accentText }}
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>Add to Cart</span>
                        </button>
                        <button
                          type="button"
                          disabled={spotlightProduct.stock <= 0}
                          onClick={() =>
                            addToCart(
                              spotlightProduct,
                              1,
                              true,
                              cardVariants[spotlightProduct.id] ?? parseVariants(spotlightProduct.variants)[0]
                            )
                          }
                          className={`min-h-[42px] px-4 py-2 text-xs font-semibold border ${theme.border} ${theme.surfaceBg} inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 ${theme.radiusButton}`}
                        >
                          <Zap className="w-3.5 h-3.5" />
                          <span>Buy Now</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.article>
              )}

              <motion.div
                layout
                className={`grid grid-cols-2 gap-3 sm:gap-6 ${
                  gridView === 'lookbook2' ? 'lg:grid-cols-2 lg:gap-8' : 'lg:grid-cols-3 lg:gap-7'
                }`}
              >
                <AnimatePresence mode="popLayout">
                  {gridItems.map((product, index) => {
                    const discountPct =
                      product.compareAtPrice > product.price
                        ? Math.round(
                            ((product.compareAtPrice - product.price) / product.compareAtPrice) * 100
                          )
                        : 0;
                    const isJustAdded = justAddedId === product.id;
                    const isSaved = wishlistIds.includes(product.id);
                    const isComparing = compareIds.includes(product.id);
                    const stats = ratingByProduct.get(product.id);
                    const avgRating = stats ? (stats.sum / stats.count).toFixed(1) : null;
                    const variants = parseVariants(product.variants);
                    const selectedVariant = cardVariants[product.id] ?? variants[0] ?? undefined;
                    const aspectCls =
                      gridView === 'lookbook2' ? 'aspect-[16/10]' : theme.cardAspect;
                    const isCenteredCard = arch === 'BoutiqueGallery';
                    const isOrganicCard = arch === 'OrganicJournal';

                    return (
                      <motion.article
                        key={product.id}
                        layout
                        initial={{ opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96 }}
                        transition={{
                          duration: 0.25,
                          delay: Math.min(index * 0.03, 0.24),
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        className={`group border ${theme.border} ${theme.cardBg} ${theme.radiusCard} ${theme.cardShadow} overflow-hidden flex flex-col transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${
                          isOrganicCard ? 'p-2 sm:p-2.5' : ''
                        }`}
                      >
                        {arch === 'TechBlueprint' && (
                          <div className={`px-3 py-1.5 border-b ${theme.border} ${theme.surfaceBg} flex items-center justify-between gap-2 text-[10px] font-mono-tabular ${theme.textMuted}`}>
                            <span className="truncate">
                              {String(index + 1).padStart(2, '0')} // {product.sku || 'STD'}
                            </span>
                            <span className="inline-flex items-center gap-1 shrink-0">
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  product.stock > 0 ? 'bg-emerald-500' : 'bg-rose-500'
                                }`}
                              />
                              <span>{product.stock > 0 ? `${product.stock}U` : 'OUT'}</span>
                            </span>
                          </div>
                        )}

                        <div
                          className={`karto-shimmer-hover ${aspectCls} w-full overflow-hidden ${theme.surfaceBg} relative ${
                            isOrganicCard ? 'rounded-xl' : ''
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => openProductModal(product)}
                            className="w-full h-full block text-left cursor-pointer"
                            aria-label={`View full description and details for ${product.name}`}
                          >
                            <ProductVisual
                              src={product.imageUrl}
                              alt={product.name}
                              title={product.name}
                              isDark={theme.isDark}
                              className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06]"
                            />
                          </button>

                          {/* Minimal Editorial Corner Tag */}
                          {(discountPct > 0 || product.featured || arch === 'AtelierEditorial') && (
                            <span
                              className={`pointer-events-none absolute top-2 left-2 sm:top-3 sm:left-3 px-2 py-0.5 text-[10px] font-semibold tracking-wide ${theme.radiusButton} shadow-sm`}
                              style={
                                discountPct > 0
                                  ? { backgroundColor: '#059669', color: '#FFFFFF' }
                                  : arch === 'AtelierEditorial' && !product.featured
                                    ? {
                                        backgroundColor: theme.isDark
                                          ? 'rgba(15,18,26,0.82)'
                                          : 'rgba(255,255,255,0.9)',
                                        color: theme.isDark ? '#F6F3EC' : '#161513',
                                      }
                                    : { backgroundColor: store.accentColor, color: accentText }
                              }
                            >
                              {discountPct > 0
                                ? `-${discountPct}%`
                                : arch === 'AtelierEditorial' && !product.featured
                                  ? `No. ${String(index + 1).padStart(2, '0')}`
                                  : 'Featured'}
                            </span>
                          )}

                          {/* Pop-Scale Heart Wishlist Toggle */}
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.82 }}
                            onClick={() => toggleWishlist(product.id, product.name)}
                            title={isSaved ? 'Remove from Wishlist' : 'Save to Wishlist'}
                            aria-label={isSaved ? 'Remove from Wishlist' : 'Save to Wishlist'}
                            className={`absolute top-2 right-2 sm:top-3 sm:right-3 w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center border shadow-xs transition-colors cursor-pointer ${
                              isSaved
                                ? 'bg-rose-600 border-rose-600 text-white'
                                : theme.isDark
                                  ? 'bg-black/70 border-white/20 text-white hover:bg-black/90'
                                  : 'bg-white/92 border-black/10 text-[#181715] hover:bg-white'
                            }`}
                          >
                            {justPoppedWishId === product.id && (
                              <motion.span
                                key={`wish-ring-${product.id}-${wishPulseCount}`}
                                initial={{ scale: 0.65, opacity: 0.8 }}
                                animate={{ scale: 1.7, opacity: 0 }}
                                transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 rounded-full border-2 border-rose-400"
                              />
                            )}
                            <motion.span
                              animate={
                                justPoppedWishId === product.id
                                  ? { scale: [1, 1.48, 0.9, 1.12, 1] }
                                  : { scale: 1 }
                              }
                              transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
                              className="inline-flex items-center justify-center"
                            >
                              <Heart className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isSaved ? 'fill-current' : ''}`} />
                            </motion.span>
                          </motion.button>

                          {/* Hover Quick-Action Dock */}
                          <div className="hidden sm:flex opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200 absolute bottom-3 left-3 right-3 items-center justify-between gap-2 pointer-events-none group-hover:pointer-events-auto">
                            <button
                              type="button"
                              onClick={() => toggleCompare(product.id)}
                              className={`px-3 py-1.5 text-[11px] font-medium rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                                isComparing
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-black/80 text-white hover:bg-black'
                              }`}
                            >
                              <ArrowLeftRight className="w-3 h-3" />
                              <span>{isComparing ? 'Comparing' : 'Compare'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => openProductModal(product)}
                              className="px-3 py-1.5 text-[11px] font-medium bg-black/80 hover:bg-black text-white rounded-lg inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3 h-3" />
                              <span>View Details</span>
                            </button>
                          </div>
                        </div>

                        <div
                          className={`${
                            isOrganicCard ? 'p-2.5 sm:p-4 pt-3' : 'p-3 sm:p-5'
                          } flex-1 flex flex-col justify-between gap-2.5 sm:gap-4 ${
                            isCenteredCard ? 'text-center items-center' : ''
                          }`}
                        >
                          <div className="w-full">
                            <div
                              className={`flex items-center gap-1.5 text-[10px] sm:text-xs mb-1 sm:mb-1.5 ${
                                isCenteredCard ? 'justify-center' : 'justify-between'
                              }`}
                            >
                              <span className={`uppercase tracking-wider truncate ${theme.textMuted}`}>
                                {product.category}
                              </span>
                              {avgRating ? (
                                <span className="inline-flex items-center gap-0.5 sm:gap-1 font-medium tabular-nums shrink-0">
                                  <Star className="w-2.5 h-2.5 sm:w-3 sm:h-3 fill-amber-400 text-amber-400" />
                                  <span>{avgRating}</span>
                                  <span className={`hidden sm:inline ${theme.textMuted}`}>({stats?.count})</span>
                                </span>
                              ) : product.badgeText && !isCenteredCard ? (
                                <span className={`hidden sm:inline font-medium shrink-0 ${theme.textMuted}`}>
                                  {product.badgeText}
                                </span>
                              ) : null}
                            </div>

                            <button
                              type="button"
                              onClick={() => openProductModal(product)}
                              className={`${isCenteredCard ? 'text-center' : 'text-left'} w-full cursor-pointer group/title`}
                            >
                              <h3
                                className={`text-xs sm:text-base font-semibold leading-snug mb-1 sm:mb-1.5 line-clamp-2 group-hover/title:underline underline-offset-2 ${
                                  arch === 'StreetMagazine' ? 'uppercase tracking-wide' : ''
                                } ${theme.headingClass}`}
                              >
                                {product.name}
                              </h3>
                              <p className={`text-[11px] sm:text-xs leading-relaxed line-clamp-2 ${theme.textMuted}`}>
                                {product.description}
                              </p>
                              <span
                                className={`inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-medium mt-1 opacity-75 group-hover/title:opacity-100 ${theme.textMuted}`}
                              >
                                <span>Read description</span>
                                <ArrowRight className="w-2.5 h-2.5" />
                              </span>
                            </button>

                            {variants.length > 0 && (
                              <div
                                className={`flex flex-wrap items-center gap-1 sm:gap-1.5 mt-2 sm:mt-3 ${
                                  isCenteredCard ? 'justify-center' : ''
                                }`}
                              >
                                {variants.slice(0, 4).map((opt) => {
                                  const selectedOpt = cardVariants[product.id] ?? variants[0];
                                  const activeOpt = selectedOpt === opt;
                                  return (
                                    <button
                                      key={opt}
                                      type="button"
                                      onClick={() =>
                                        setCardVariants((prev) => ({ ...prev, [product.id]: opt }))
                                      }
                                      className={`px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[10px] font-medium border transition-colors cursor-pointer ${theme.radiusButton} ${
                                        activeOpt ? 'border-transparent' : `${theme.border} ${theme.surfaceBg} ${theme.textMuted}`
                                      }`}
                                      style={
                                        activeOpt
                                          ? { backgroundColor: store.accentColor, color: accentText }
                                          : undefined
                                      }
                                    >
                                      {opt}
                                    </button>
                                  );
                                })}
                              </div>
                            )}

                            {product.stock > 0 && product.stock <= 5 && (
                              <div className="mt-2 space-y-1">
                                <p className="text-[10px] sm:text-[11px] text-amber-500 font-medium">
                                  Only {product.stock} left in stock
                                </p>
                                <div className="h-1 w-full bg-amber-500/15 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-amber-500 rounded-full"
                                    style={{ width: `${Math.min(100, (product.stock / 6) * 100)}%` }}
                                  />
                                </div>
                              </div>
                            )}
                          </div>

                          <div className={`w-full space-y-2.5 pt-2.5 sm:pt-3 border-t ${theme.border}`}>
                            <div
                              className={`flex items-baseline gap-2 tabular-nums ${
                                isCenteredCard ? 'justify-center' : 'justify-between'
                              }`}
                            >
                              <div className="flex items-baseline gap-1.5 sm:gap-2 flex-wrap justify-center">
                                <span className="text-xs sm:text-[16px] font-semibold">
                                  {formatMoney(product.price, store.currency)}
                                </span>
                                {product.compareAtPrice > product.price && (
                                  <span className={`text-[10px] sm:text-xs line-through ${theme.textMuted}`}>
                                    {formatMoney(product.compareAtPrice, store.currency)}
                                  </span>
                                )}
                              </div>
                              {discountPct > 0 && !isCenteredCard && (
                                <span
                                  className={`text-[10px] sm:text-[11px] font-semibold shrink-0 ${
                                    theme.isDark ? 'text-emerald-400' : 'text-emerald-600'
                                  }`}
                                >
                                  Save {discountPct}%
                                </span>
                              )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2">
                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.95 }}
                                disabled={product.stock <= 0}
                                onClick={() => addToCart(product, 1, false, selectedVariant)}
                                className={`min-h-[36px] sm:min-h-[38px] px-2.5 py-1.5 text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-40 transition-opacity hover:opacity-90 whitespace-nowrap cursor-pointer ${theme.radiusButton}`}
                                style={{ backgroundColor: store.accentColor, color: accentText }}
                              >
                                <ShoppingBag className="w-3 h-3 shrink-0" />
                                <span>
                                  {product.stock <= 0
                                    ? 'Sold Out'
                                    : isJustAdded
                                      ? 'Added ✓'
                                      : 'Add to Cart'}
                                </span>
                              </motion.button>

                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.95 }}
                                disabled={product.stock <= 0}
                                onClick={() => addToCart(product, 1, true, selectedVariant)}
                                className={`min-h-[36px] sm:min-h-[38px] px-2.5 py-1.5 text-[11px] sm:text-xs font-semibold border ${theme.border} ${theme.surfaceBg} inline-flex items-center justify-center gap-1 disabled:opacity-40 transition-opacity hover:opacity-80 whitespace-nowrap cursor-pointer ${theme.radiusButton}`}
                              >
                                <Zap className="w-3 h-3 shrink-0" />
                                <span>Buy Now</span>
                              </motion.button>
                            </div>
                          </div>
                        </div>
                      </motion.article>
                    );
                  })}
                </AnimatePresence>
              </motion.div>
            </div>
          );
        })()}
      </section>

      {/* Architecture-Adaptive Brand Story Section */}
      <motion.section
        id="story"
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8"
      >
        {arch === 'BoutiqueGallery' || arch === 'OrganicJournal' ? (
          <div className={`border ${theme.border} ${theme.surfaceBg} ${theme.radiusCard} ${theme.cardShadow} p-8 sm:p-16 text-center space-y-6`}>
            <div className="flex justify-center">
              <BrandMark
                logoType={store.logoType}
                logoIcon={store.logoIcon}
                logoUrl={store.logoUrl}
                accentColor={store.accentColor}
                brandName={store.brandName}
                size="md"
              />
            </div>
            <p className={`text-xs uppercase tracking-[0.22em] ${theme.textMuted}`}>
              {arch === 'OrganicJournal' ? 'Craft Provenance Journal' : 'Maison Philosophy'} · {store.brandName}
            </p>
            <h2
              className={`text-3xl sm:text-4xl font-semibold leading-tight max-w-2xl mx-auto ${theme.headingClass}`}
              style={{ textWrap: 'balance' }}
            >
              {store.brandStoryHeadline}
            </h2>
            <p className={`text-base leading-relaxed max-w-2xl mx-auto ${theme.textMuted}`}>
              {store.brandStoryBody}
            </p>
            <div className={`grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 border-t ${theme.border} max-w-3xl mx-auto text-xs`}>
              <div>
                <p className={`text-[11px] uppercase tracking-wider ${theme.textMuted}`}>Customer Rating</p>
                <p className="font-semibold mt-0.5 tabular-nums">
                  {storeReviewSummary ? `${storeReviewSummary.avg} ★ (${storeReviewSummary.count} reviews)` : '5.0 ★ Verified Craft'}
                </p>
              </div>
              <div>
                <p className={`text-[11px] uppercase tracking-wider ${theme.textMuted}`}>Order Protection</p>
                <p className="font-semibold mt-0.5">14-Day Return Window</p>
              </div>
              <div>
                <p className={`text-[11px] uppercase tracking-wider ${theme.textMuted}`}>Welcome Offer</p>
                <p className="font-semibold font-mono-tabular mt-0.5">Code: WELCOME10 (10% Off)</p>
              </div>
            </div>
          </div>
        ) : arch === 'StreetMagazine' ? (
          <div
            className={`border ${theme.border} ${theme.radiusCard} ${theme.cardShadow} p-7 sm:p-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center`}
            style={{ backgroundColor: store.accentColor, color: accentText }}
          >
            <div className="lg:col-span-7 space-y-4">
              <p className="text-xs font-mono-tabular uppercase tracking-[0.22em] opacity-80">
                MANIFESTO // {store.brandName}
              </p>
              <h2
                className={`text-3xl sm:text-5xl font-bold leading-[1.02] ${theme.headingClass}`}
                style={{ textWrap: 'balance' }}
              >
                {store.brandStoryHeadline}
              </h2>
            </div>
            <div className="lg:col-span-5 space-y-4">
              <p className="text-sm sm:text-base leading-relaxed opacity-90">
                {store.brandStoryBody}
              </p>
              <div className="pt-4 border-t border-current/25 flex flex-wrap gap-5 text-xs font-mono-tabular">
                <span>14-DAY RETURNS</span>
                <span>CODE: WELCOME10</span>
                <span>TRACKED DISPATCH</span>
              </div>
            </div>
          </div>
        ) : arch === 'TechBlueprint' ? (
          <div className={`border ${theme.border} ${theme.cardBg} ${theme.radiusCard} ${theme.cardShadow} overflow-hidden grid grid-cols-1 lg:grid-cols-12`}>
            <div className="lg:col-span-6 p-7 sm:p-12 space-y-4">
              <p className={`text-[11px] font-mono-tabular uppercase tracking-[0.2em] ${theme.textMuted}`}>
                SPECIFICATION // PHILOSOPHY
              </p>
              <h2
                className={`text-2xl sm:text-4xl font-semibold leading-tight ${theme.headingClass}`}
                style={{ textWrap: 'balance' }}
              >
                {store.brandStoryHeadline}
              </h2>
              <p className={`text-sm sm:text-base leading-relaxed ${theme.textMuted}`}>
                {store.brandStoryBody}
              </p>
            </div>
            <div className={`lg:col-span-6 ${theme.surfaceBg} border-t lg:border-t-0 lg:border-l ${theme.border} divide-y ${theme.border} text-xs font-mono-tabular flex flex-col justify-center`}>
              {[
                { idx: '01', key: 'VERIFICATION', val: storeReviewSummary ? `${storeReviewSummary.avg} ★ (${storeReviewSummary.count} REVIEWS)` : '5.0 ★ INSPECTED BUILD' },
                { idx: '02', key: 'FULFILLMENT', val: '24–48H PRIORITY COURIER DISPATCH' },
                { idx: '03', key: 'PROTECTION', val: '14-DAY HASSLE-FREE RETURN GUARANTEE' },
                { idx: '04', key: 'LAUNCH CODE', val: 'WELCOME10 — 10% OFF FIRST ORDER' },
              ].map((row) => (
                <div key={row.idx} className="p-4 sm:px-8 flex items-center justify-between gap-4">
                  <span className={theme.textMuted}>
                    {row.idx} / {row.key}
                  </span>
                  <span className="font-semibold text-right">{row.val}</span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className={`border ${theme.border} ${theme.surfaceBg} ${theme.radiusCard} ${theme.cardShadow} p-7 sm:p-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center`}>
            <div className="lg:col-span-5 space-y-4">
              <div className="flex items-center gap-3">
                <BrandMark
                  logoType={store.logoType}
                  logoIcon={store.logoIcon}
                  logoUrl={store.logoUrl}
                  accentColor={store.accentColor}
                  brandName={store.brandName}
                  size="sm"
                />
                <p className={`text-xs uppercase tracking-[0.2em] ${theme.textMuted}`}>
                  Atelier Chapter · {store.brandName}
                </p>
              </div>
              <h2
                className={`text-2xl sm:text-3xl font-semibold leading-tight ${theme.headingClass}`}
                style={{ textWrap: 'balance' }}
              >
                {store.brandStoryHeadline}
              </h2>
            </div>
            <div className="lg:col-span-7 space-y-5">
              <p className={`text-base leading-relaxed ${theme.textMuted}`}>
                {store.brandStoryBody}
              </p>
              <div className={`grid grid-cols-1 sm:grid-cols-3 gap-4 pt-5 border-t ${theme.border} text-xs`}>
                <div>
                  <p className={`text-[11px] uppercase tracking-wider ${theme.textMuted}`}>Customer Rating</p>
                  <p className="font-semibold mt-0.5 tabular-nums">
                    {storeReviewSummary ? `${storeReviewSummary.avg} ★ (${storeReviewSummary.count} reviews)` : '5.0 ★ Verified Craft'}
                  </p>
                </div>
                <div>
                  <p className={`text-[11px] uppercase tracking-wider ${theme.textMuted}`}>Order Protection</p>
                  <p className="font-semibold mt-0.5">14-Day Return Window</p>
                </div>
                <div>
                  <p className={`text-[11px] uppercase tracking-wider ${theme.textMuted}`}>Welcome Offer</p>
                  <p className="font-semibold font-mono-tabular mt-0.5">Code: WELCOME10 (10% Off)</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Newsletter & Store FAQ */}
        <div id="faq" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className={`lg:col-span-5 border ${theme.border} ${theme.cardBg} ${theme.radiusCard} ${theme.cardShadow} p-7 flex flex-col justify-between`}>
            <div>
              <p className={`text-xs uppercase tracking-wider mb-2 ${theme.textMuted}`}>
                Private Releases &amp; Offers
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
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="submit"
                  disabled={newsletterBusy}
                  className={`min-h-[44px] px-5 py-2 text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-50 whitespace-nowrap cursor-pointer ${theme.radiusButton}`}
                  style={{ backgroundColor: store.accentColor, color: accentText }}
                >
                  {newsletterBusy ? 'Joining...' : 'Subscribe'}
                </motion.button>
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
              Shipping, Returns &amp; Checkout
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
                        className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        } ${theme.textMuted}`}
                      />
                    </button>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.p
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.18 }}
                          className={`text-xs leading-relaxed pt-1.5 pb-1 overflow-hidden ${theme.textMuted}`}
                        >
                          {item.a}
                        </motion.p>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </motion.section>

      {/* Architecture-Adaptive Storefront Footer */}
      <footer className={`border-t ${theme.border} ${theme.surfaceBg} mt-12`}>
        {(arch === 'BoutiqueGallery' || arch === 'OrganicJournal') && (
          <div className={`max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-8 border-b ${theme.border} text-center space-y-2.5`}>
            <div className="flex justify-center">
              <BrandMark
                logoType={store.logoType}
                logoIcon={store.logoIcon}
                logoUrl={store.logoUrl}
                accentColor={store.accentColor}
                brandName={store.brandName}
                size="md"
              />
            </div>
            <p className={`text-2xl font-semibold ${theme.headingClass}`}>{store.brandName}</p>
            <p className={`text-xs max-w-md mx-auto ${theme.textMuted}`}>{store.tagline}</p>
          </div>
        )}

        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 text-xs">
          <div className="lg:col-span-4 space-y-3">
            {arch !== 'BoutiqueGallery' && arch !== 'OrganicJournal' && (
              <>
                <div className="flex items-center gap-2.5">
                  <BrandMark
                    logoType={store.logoType}
                    logoIcon={store.logoIcon}
                    logoUrl={store.logoUrl}
                    accentColor={store.accentColor}
                    brandName={store.brandName}
                    size="sm"
                  />
                  <span className={`text-base font-semibold ${theme.headingClass}`}>
                    {store.brandName}
                  </span>
                </div>
                <p className={`leading-relaxed max-w-xs ${theme.textMuted}`}>
                  {store.tagline}
                </p>
              </>
            )}
            <p className={`font-mono-tabular ${theme.textMuted}`}>
              Currency: {store.currency} · Tracked Dispatch Worldwide
            </p>
            <button
              type="button"
              onClick={() => setAccountOpen(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 border ${theme.border} ${theme.cardBg} ${theme.radiusButton} font-medium hover:opacity-80 cursor-pointer`}
            >
              <UserIcon className="w-3.5 h-3.5" />
              <span>{currentUser ? 'View Account & Orders' : 'Customer Sign In'}</span>
            </button>
          </div>

          <div className="lg:col-span-2 space-y-2.5">
            <p className="font-semibold uppercase tracking-wider text-[11px]">Shop</p>
            <ul className={`space-y-2 ${theme.textMuted}`}>
              <li>
                <a
                  href="#catalog"
                  onClick={() => {
                    setShowSavedOnly(false);
                    setOnSaleOnly(false);
                    setSelectedCategory('All');
                  }}
                  className="hover:underline"
                >
                  All Products
                </a>
              </li>
              <li>
                <a
                  href="#catalog"
                  onClick={() => {
                    setShowSavedOnly(false);
                    setOnSaleOnly(true);
                  }}
                  className="hover:underline"
                >
                  Special Offers
                </a>
              </li>
              <li>
                <a
                  href="#catalog"
                  onClick={() => {
                    setShowSavedOnly(true);
                  }}
                  className="hover:underline"
                >
                  My Wishlist ({wishlistProducts.length})
                </a>
              </li>
              <li>
                <a href="#story" className="hover:underline">
                  Brand Story
                </a>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-2.5">
            <p className="font-semibold uppercase tracking-wider text-[11px]">Customer Care</p>
            <ul className={`space-y-2 ${theme.textMuted}`}>
              <li>
                <button
                  type="button"
                  onClick={() => setAccountOpen(true)}
                  className="hover:underline cursor-pointer"
                >
                  My Account &amp; Orders
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setTrackError('');
                    setTrackOpen(true);
                  }}
                  className="hover:underline cursor-pointer"
                >
                  Track Your Order
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setPolicyModalTab('shipping')}
                  className="hover:underline cursor-pointer"
                >
                  Shipping &amp; Delivery
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setPolicyModalTab('returns')}
                  className="hover:underline cursor-pointer"
                >
                  14-Day Returns &amp; Exchanges
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setPolicyModalTab('privacy')}
                  className="hover:underline cursor-pointer"
                >
                  Privacy &amp; Terms
                </button>
              </li>
              {store.features.whatsappSupport && whatsappHref && (
                <li>
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 hover:underline"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp Support</span>
                  </a>
                </li>
              )}
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-3">
            <p className="font-semibold uppercase tracking-wider text-[11px]">
              Accepted Payments &amp; Security
            </p>
            <div className="flex flex-wrap gap-1.5 font-mono-tabular text-[10px] font-semibold">
              {['VISA', 'MASTERCARD', 'AMEX', ...(store.features.expressCheckout ? ['EXPRESS'] : []), 'COD'].map(
                (label) => (
                  <span
                    key={label}
                    className={`px-2.5 py-1 border ${theme.border} ${theme.cardBg} ${theme.radiusButton}`}
                  >
                    {label}
                  </span>
                )
              )}
            </div>
            <p className={`inline-flex items-center gap-1.5 ${theme.textMuted}`}>
              <Lock className="w-3.5 h-3.5" />
              <span>SSL Encrypted Commercial Checkout</span>
            </p>
          </div>
        </div>

        <div className={`border-t ${theme.border}`}>
          <div className={`max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] ${theme.textMuted}`}>
            <span>© {new Date().getFullYear()} {store.brandName}. All rights reserved.</span>
            <span>Direct-to-Consumer Storefront</span>
          </div>
        </div>
      </footer>

      {/* Non-Blocking Floating Cart Toast Notification */}
      <AnimatePresence>
        {bagToast && !cartOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="fixed bottom-16 md:bottom-5 left-1/2 -translate-x-1/2 z-40 max-w-sm w-[92vw] bg-[#0D1016] text-white border border-white/15 rounded-2xl px-4 py-3 shadow-2xl flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold text-emerald-400">Added to Shopping Bag</p>
              <p className="text-xs text-slate-300 truncate">
                {bagToast.name} · <span className="font-mono-tabular">{bagToast.price}</span>
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setBagToast(null);
                  setDrawerTab('bag');
                  setCheckoutStep('bag');
                  setCartOpen(true);
                }}
                className="min-h-[34px] px-3 py-1.5 text-xs font-semibold bg-white text-[#0D1016] rounded-xl hover:bg-slate-100 cursor-pointer"
              >
                View Bag ({cartCount})
              </button>
              <button
                type="button"
                onClick={() => setBagToast(null)}
                aria-label="Dismiss notification"
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Non-Blocking Floating Wishlist Toast Notification */}
      <AnimatePresence>
        {wishToast && !bagToast && !cartOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="fixed bottom-16 md:bottom-5 left-1/2 -translate-x-1/2 z-40 max-w-sm w-[92vw] bg-[#0D1016] text-white border border-white/15 rounded-2xl px-4 py-3 shadow-2xl flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Heart
                className={`w-4 h-4 shrink-0 ${
                  wishToast.added ? 'fill-rose-500 text-rose-500' : 'text-slate-400'
                }`}
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white">
                  {wishToast.added ? 'Saved to Wishlist' : 'Removed from Wishlist'}
                </p>
                <p className="text-xs text-slate-300 truncate">{wishToast.name}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setWishToast(null);
                  setDrawerTab('saved');
                  setCheckoutStep('bag');
                  setCartOpen(true);
                }}
                className="min-h-[34px] px-3 py-1.5 text-xs font-semibold bg-white text-[#0D1016] rounded-xl hover:bg-slate-100 whitespace-nowrap cursor-pointer"
              >
                Wishlist ({wishlistProducts.length})
              </button>
              <button
                type="button"
                onClick={() => setWishToast(null)}
                aria-label="Dismiss wishlist notification"
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Compare Bar Dock */}
      <AnimatePresence>
        {compareProducts.length > 0 && !bagToast && !wishToast && !cartOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-16 md:bottom-5 left-1/2 -translate-x-1/2 z-40 max-w-md w-[92vw] bg-[#0D1016] text-white border border-white/15 rounded-2xl px-4 py-3 shadow-2xl flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <ArrowLeftRight className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-xs font-medium truncate">
                Comparing {compareProducts.length} of 3 products
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setCompareIds([])}
                className="text-xs text-slate-400 hover:text-white px-2 py-1 cursor-pointer"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setCompareModalOpen(true)}
                className="min-h-[34px] px-3.5 py-1.5 text-xs font-semibold bg-white text-[#0D1016] rounded-xl hover:bg-slate-100 cursor-pointer"
              >
                Compare Now
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Smooth Floating Back-to-Top Button */}
      <AnimatePresence>
        {showBackToTop && !cartOpen && (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.94 }}
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="Scroll to top"
            className={`hidden sm:flex fixed bottom-6 right-6 z-30 w-11 h-11 rounded-full items-center justify-center border ${theme.border} ${theme.cardBg} shadow-lg cursor-pointer`}
          >
            <ArrowUp className="w-4 h-4" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Product Detail Modal (with Optical Zoom Lens, Variant Pills, Reviews & Recently Viewed) */}
      <AnimatePresence>
        {selectedProduct && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4"
            role="dialog"
            aria-modal="true"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 10 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className={`${theme.cardBg} ${theme.textPrimary} border ${theme.border} rounded-t-3xl sm:rounded-2xl max-w-4xl w-full max-h-[92vh] overflow-y-auto shadow-2xl grid grid-cols-1 md:grid-cols-2`}
            >
              {/* Optical Cursor Zoom Gallery */}
              <div
                onClick={() => setZoomActive((z) => !z)}
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  setZoomOrigin({
                    x: ((e.clientX - rect.left) / rect.width) * 100,
                    y: ((e.clientY - rect.top) / rect.height) * 100,
                  });
                }}
                onMouseLeave={() => setZoomActive(false)}
                className={`aspect-[4/3] md:aspect-auto md:h-full ${theme.surfaceBg} relative overflow-hidden cursor-zoom-in`}
                title="Click or move cursor to inspect details"
              >
                <div
                  className="w-full h-full transition-transform duration-300 ease-out"
                  style={{
                    transform: zoomActive ? 'scale(1.65)' : 'scale(1)',
                    transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                  }}
                >
                  <ProductVisual
                    src={selectedProduct.imageUrl}
                    alt={selectedProduct.name}
                    title={selectedProduct.name}
                    isDark={theme.isDark}
                    className="w-full h-full object-cover"
                  />
                </div>
                <span className="pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/75 text-white text-[11px] font-medium">
                  <ZoomIn className="w-3 h-3" />
                  <span>{zoomActive ? 'Click to Reset Zoom' : 'Hover or Click to Zoom'}</span>
                </span>
              </div>

              <div className="p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div>
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <span className={`text-xs uppercase tracking-wider truncate ${theme.textMuted}`}>
                      {selectedProduct.category} · {selectedProduct.sku}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <motion.button
                        whileTap={{ scale: 0.85 }}
                        type="button"
                        onClick={() => toggleWishlist(selectedProduct.id, selectedProduct.name)}
                        aria-label={wishlistIds.includes(selectedProduct.id) ? 'Remove from Wishlist' : 'Save to Wishlist'}
                        title={wishlistIds.includes(selectedProduct.id) ? 'Remove from Wishlist' : 'Save to Wishlist'}
                        className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg hover:opacity-75 cursor-pointer ${
                          wishlistIds.includes(selectedProduct.id) ? 'text-rose-600' : theme.textMuted
                        }`}
                      >
                        <motion.span
                          animate={
                            justPoppedWishId === selectedProduct.id
                              ? { scale: [1, 1.48, 0.9, 1.12, 1] }
                              : { scale: 1 }
                          }
                          transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
                          className="inline-flex items-center justify-center"
                        >
                          <Heart
                            className={`w-4 h-4 ${
                              wishlistIds.includes(selectedProduct.id) ? 'fill-current' : ''
                            }`}
                          />
                        </motion.span>
                      </motion.button>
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

                  <div className={`mb-5 p-4 border ${theme.border} ${theme.surfaceBg} ${theme.radiusCard} space-y-2.5`}>
                    <p className="text-[11px] font-semibold uppercase tracking-wider opacity-75">
                      Product Description
                    </p>
                    <p className={`text-sm leading-relaxed ${theme.textPrimary}`}>
                      {selectedProduct.description}
                    </p>
                    <div className={`pt-2 border-t ${theme.border} grid grid-cols-2 gap-2 text-[11px] ${theme.textMuted}`}>
                      <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>Verified {store.brandName}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>14-Day Returns</span>
                      </span>
                    </div>
                  </div>

                  {selectedProductVariants.length > 0 && (
                    <div className="mb-5">
                      <p className={`text-xs font-medium uppercase tracking-wider mb-2 ${theme.textMuted}`}>
                        Select Option
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {selectedProductVariants.map((variant) => {
                          const active = pdpVariant === variant;
                          return (
                            <motion.button
                              whileTap={{ scale: 0.95 }}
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
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className={`text-xs space-y-2 ${theme.textMuted}`}>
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
                    <p className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>Dispatches within 24h · Est. delivery {estArrivalLabel}</span>
                    </p>
                  </div>

                  {/* Interactive Specs / Delivery / Size & Care Tabs */}
                  <div className={`mt-4 border ${theme.border} ${theme.surfaceBg} ${theme.radiusCard} overflow-hidden`}>
                    <div className={`grid grid-cols-3 border-b ${theme.border} text-[11px] font-medium`}>
                      {(
                        [
                          ['specs', 'Details & Specs'],
                          ['delivery', 'Delivery'],
                          ['care', 'Fit & Returns'],
                        ] as const
                      ).map(([tabKey, tabLabel]) => (
                        <button
                          key={tabKey}
                          type="button"
                          onClick={() => setPdpInfoTab(tabKey)}
                          className={`py-2 border-b-2 transition-colors cursor-pointer ${
                            pdpInfoTab === tabKey
                              ? 'border-current font-semibold'
                              : `border-transparent ${theme.textMuted}`
                          }`}
                        >
                          {tabLabel}
                        </button>
                      ))}
                    </div>
                    <div className={`p-3.5 text-xs leading-relaxed ${theme.textMuted}`}>
                      {pdpInfoTab === 'specs' && (
                        <p>
                          SKU <span className="font-mono-tabular">{selectedProduct.sku}</span> · Curated under{' '}
                          <strong>{selectedProduct.category}</strong> by {store.brandName}.{' '}
                          {selectedProductVariants.length > 0
                            ? `Available finishes/sizes: ${selectedProductVariants.join(', ')}.`
                            : 'Single flagship studio edition.'}
                        </p>
                      )}
                      {pdpInfoTab === 'delivery' && (
                        <p>
                          Standard courier arrives in 3–6 days (free over{' '}
                          {formatMoney(freeShippingThreshold, store.currency)}). Express Priority Courier delivers in 1–2 days ({estArrivalLabel}).
                        </p>
                      )}
                      {pdpInfoTab === 'care' && (
                        <p>
                          True-to-spec sizing and quality inspection prior to dispatch. Eligible for hassle-free 14-day return or size exchange.
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <div className={`space-y-2.5 pt-4 border-t ${theme.border}`}>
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

                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      type="button"
                      disabled={selectedProduct.stock <= 0}
                      onClick={() => {
                        addToCart(selectedProduct, pdpQuantity, false, pdpVariant || undefined);
                        setSelectedProduct(null);
                      }}
                      className={`min-h-[44px] flex-1 py-2.5 px-5 text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-40 transition-opacity hover:opacity-90 cursor-pointer ${theme.radiusButton}`}
                      style={{ backgroundColor: store.accentColor, color: accentText }}
                    >
                      <ShoppingBag className="w-4 h-4" />
                      <span>{selectedProduct.stock > 0 ? 'Add to Cart' : 'Out of Stock'}</span>
                    </motion.button>
                  </div>

                  {selectedProduct.stock > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        addToCart(selectedProduct, pdpQuantity, true, pdpVariant || undefined);
                        setSelectedProduct(null);
                      }}
                      className={`w-full min-h-[44px] py-2.5 px-5 text-xs font-semibold border ${theme.border} ${theme.surfaceBg} inline-flex items-center justify-center gap-2 hover:opacity-80 transition-opacity cursor-pointer ${theme.radiusButton}`}
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>Buy Now · Direct Express Checkout</span>
                    </button>
                  )}

                  {store.features.whatsappSupport && store.whatsappNumber && (
                    <a
                      href={`https://wa.me/${store.whatsappNumber.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                        `Hi ${store.brandName}, I have a question about ${selectedProduct.name} (${selectedProduct.sku}).`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 py-2 px-4 text-xs ${theme.textMuted} hover:underline`}
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Ask a question about this item on WhatsApp</span>
                    </a>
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

                  {reviewNotice && <p className="text-xs text-emerald-600">{reviewNotice}</p>}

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
                    <div className="space-y-2.5 max-h-40 overflow-y-auto pr-1">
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

                {/* Related Products / Recently Viewed Switcher */}
                {(relatedProducts.length > 0 || recentlyViewedProducts.length > 0) && (
                  <div className={`pt-4 border-t ${theme.border} space-y-2.5`}>
                    <p className={`text-[11px] uppercase tracking-wider font-medium ${theme.textMuted}`}>
                      {recentlyViewedProducts.length > 0 ? 'Recently Viewed' : 'You May Also Like'}
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {(recentlyViewedProducts.length > 0 ? recentlyViewedProducts : relatedProducts).map((rel) => (
                        <button
                          key={rel.id}
                          type="button"
                          onClick={() => openProductModal(rel)}
                          className={`text-left border ${theme.border} ${theme.surfaceBg} ${theme.radiusCard} p-1.5 hover:opacity-85 transition-opacity cursor-pointer`}
                        >
                          <div className={`aspect-[4/3] rounded-sm overflow-hidden ${theme.surfaceBg} mb-1`}>
                            <ProductVisual
                              src={rel.imageUrl}
                              alt={rel.name}
                              title={rel.name}
                              isDark={theme.isDark}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <p className="text-[11px] font-medium truncate">{rel.name}</p>
                          <p className={`text-[10px] font-mono-tabular ${theme.textMuted}`}>
                            {formatMoney(rel.price, store.currency)}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Side-by-Side Product Comparison Modal */}
      <AnimatePresence>
        {compareModalOpen && compareProducts.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4"
            role="dialog"
            aria-modal="true"
          >
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              className={`${theme.cardBg} ${theme.textPrimary} border ${theme.border} rounded-t-3xl sm:rounded-2xl max-w-4xl w-full max-h-[88vh] overflow-hidden shadow-2xl flex flex-col`}
            >
              <div className={`px-6 py-4 border-b ${theme.border} flex items-center justify-between`}>
                <div>
                  <h2 className={`text-base font-semibold ${theme.headingClass}`}>
                    Compare Products
                  </h2>
                  <p className={`text-xs ${theme.textMuted}`}>
                    Side-by-side breakdown of your selected items
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCompareModalOpen(false)}
                  aria-label="Close comparison"
                  className={`min-h-[38px] min-w-[38px] flex items-center justify-center ${theme.textMuted} cursor-pointer`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 overflow-auto">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {compareProducts.map((item) => {
                    const stats = ratingByProduct.get(item.id);
                    const vars = parseVariants(item.variants);
                    return (
                      <div
                        key={item.id}
                        className={`border ${theme.border} ${theme.surfaceBg} ${theme.radiusCard} p-4 flex flex-col justify-between gap-4`}
                      >
                        <div className="space-y-3">
                          <div className={`aspect-[4/3] rounded overflow-hidden ${theme.surfaceBg}`}>
                            <ProductVisual
                              src={item.imageUrl}
                              alt={item.name}
                              title={item.name}
                              isDark={theme.isDark}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div>
                            <p className={`text-[11px] uppercase tracking-wider ${theme.textMuted}`}>
                              {item.category}
                            </p>
                            <h3 className={`text-sm font-semibold mt-0.5 ${theme.headingClass}`}>
                              {item.name}
                            </h3>
                          </div>
                          <div className={`divide-y ${theme.border} text-xs`}>
                            <div className="py-2 flex justify-between">
                              <span className={theme.textMuted}>Price</span>
                              <span className="font-semibold font-mono-tabular">
                                {formatMoney(item.price, store.currency)}
                              </span>
                            </div>
                            <div className="py-2 flex justify-between">
                              <span className={theme.textMuted}>Rating</span>
                              <span className="font-mono-tabular">
                                {stats ? `${(stats.sum / stats.count).toFixed(1)} ★ (${stats.count})` : 'New'}
                              </span>
                            </div>
                            <div className="py-2 flex justify-between gap-2">
                              <span className={theme.textMuted}>Options</span>
                              <span className="text-right truncate">
                                {vars.length > 0 ? vars.join(', ') : 'Standard'}
                              </span>
                            </div>
                            <div className="py-2 flex justify-between">
                              <span className={theme.textMuted}>Availability</span>
                              <span>{item.stock > 0 ? `${item.stock} in stock` : 'Sold out'}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => toggleCompare(item.id)}
                            className={`min-h-[38px] px-3 py-1.5 text-xs border ${theme.border} ${theme.radiusButton} cursor-pointer`}
                          >
                            Remove
                          </button>
                          <button
                            type="button"
                            disabled={item.stock <= 0}
                            onClick={() => {
                              addToCart(item, 1);
                              setCompareModalOpen(false);
                            }}
                            className={`flex-1 min-h-[38px] px-3 py-1.5 text-xs font-semibold disabled:opacity-40 cursor-pointer ${theme.radiusButton}`}
                            style={{ backgroundColor: store.accentColor, color: accentText }}
                          >
                            Add to Bag
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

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
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className={`w-full max-w-md ${theme.cardBg} ${theme.textPrimary} h-full flex flex-col border-l ${theme.border} shadow-2xl relative`}
            >
              {checkoutStep === 'confirmed' && (
                <CelebrationCanvas accentColor={store.accentColor} />
              )}

              <div className={`px-6 py-4 border-b ${theme.border} flex items-center justify-between relative z-20`}>
                <div>
                  <h2 className={`text-base font-semibold ${theme.headingClass}`}>
                    {checkoutStep === 'checkout'
                      ? 'Delivery & Payment'
                      : checkoutStep === 'confirmed'
                        ? 'Order Confirmed'
                        : drawerTab === 'saved'
                          ? `My Wishlist (${wishlistProducts.length})`
                          : `Shopping Bag (${cartCount})`}
                  </h2>
                  <p className={`text-[11px] ${theme.textMuted}`}>
                    {checkoutStep === 'checkout'
                      ? 'Step 2 of 2 · Complete order'
                      : checkoutStep === 'confirmed'
                        ? 'Receipt generated'
                        : drawerTab === 'saved'
                          ? 'Personal collection · Saved on this device'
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
                    className={`py-2.5 border-b-2 transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                      drawerTab === 'saved'
                        ? 'border-current font-semibold'
                        : `border-transparent ${theme.textMuted}`
                    }`}
                  >
                    <Heart
                      className={`w-3.5 h-3.5 ${
                        wishlistProducts.length > 0 ? 'fill-rose-500 text-rose-500' : ''
                      }`}
                    />
                    <span>Wishlist ({wishlistProducts.length})</span>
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
                      <span className={`${theme.isDark ? 'text-emerald-400' : 'text-emerald-700'} font-medium`}>
                        Complimentary shipping unlocked for your order
                      </span>
                    )}
                    <div className={`h-1.5 w-full ${theme.isDark ? 'bg-white/15' : 'bg-black/10'} rounded-full overflow-hidden`}>
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${freeShippingPct}%` }}
                        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                        className="h-full"
                        style={{ backgroundColor: store.accentColor }}
                      />
                    </div>
                  </div>
                )}

              <div className="flex-1 overflow-y-auto p-6 relative z-20">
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
                        <div className={`border-t ${theme.border} pt-2 flex justify-between text-emerald-500 font-medium`}>
                          <span>Promo ({confirmedOrder.promoCode})</span>
                          <span className="font-mono-tabular">
                            -{formatMoney(confirmedOrder.discountAmount || 0, store.currency)}
                          </span>
                        </div>
                      )}
                      <div className={`border-t ${theme.border} pt-2 flex justify-between`}>
                        <span className={theme.textMuted}>Payment Method</span>
                        <span className="font-medium">{confirmedOrder.paymentMethod}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className={theme.textMuted}>Deliver To</span>
                        <span className="font-medium text-right">
                          {confirmedOrder.shippingAddress}, {confirmedOrder.city} {confirmedOrder.postalCode}
                        </span>
                      </div>
                      <div className={`flex justify-between pt-2 border-t ${theme.border} text-sm font-semibold tabular-nums`}>
                        <span>Total Paid / Due</span>
                        <span>{formatMoney(confirmedOrder.total, store.currency)}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setCartOpen(false);
                          setTrackOpen(true);
                          handleTrackLookup(confirmedOrder.orderNumber);
                        }}
                        className={`min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold border ${theme.border} hover:opacity-80 cursor-pointer ${theme.radiusButton}`}
                      >
                        <Package className="w-4 h-4" />
                        <span>Track Order</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => window.print()}
                        className={`min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold border ${theme.border} hover:opacity-80 cursor-pointer ${theme.radiusButton}`}
                      >
                        <Printer className="w-4 h-4" />
                        <span>Print Receipt</span>
                      </button>
                    </div>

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
                    <div className="h-full flex flex-col items-center justify-center text-center py-12 px-4">
                      <div className={`w-12 h-12 rounded-2xl border ${theme.border} ${theme.surfaceBg} flex items-center justify-center mb-3`}>
                        <Heart className="w-5 h-5 text-rose-500" />
                      </div>
                      <p className="text-sm font-semibold mb-1">Your Wishlist is empty</p>
                      <p className={`text-xs max-w-xs leading-relaxed mb-5 ${theme.textMuted}`}>
                        Tap the heart icon on any product card to curate your personal collection.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setCartOpen(false);
                          const el = document.getElementById('catalog');
                          el?.scrollIntoView({ behavior: 'smooth' });
                        }}
                        className={`min-h-[40px] px-5 py-2 text-xs font-semibold cursor-pointer ${theme.radiusButton}`}
                        style={{ backgroundColor: store.accentColor, color: accentText }}
                      >
                        Explore Catalog
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className={`p-3.5 border ${theme.border} ${theme.surfaceBg} ${theme.radiusCard} flex items-center justify-between gap-2`}>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold">
                            {wishlistProducts.length}{' '}
                            {wishlistProducts.length === 1 ? 'saved piece' : 'saved pieces'}
                          </p>
                          <p className={`text-[11px] font-mono-tabular ${theme.textMuted}`}>
                            Collection value: {formatMoney(wishlistTotal, store.currency)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setWishlistIds([])}
                            className={`min-h-[32px] px-2.5 py-1 text-[11px] font-medium border ${theme.border} hover:opacity-80 cursor-pointer ${theme.radiusButton}`}
                          >
                            Clear
                          </button>
                          <button
                            type="button"
                            disabled={wishlistProducts.every((p) => p.stock <= 0)}
                            onClick={handleAddAllWishlistToCart}
                            className={`min-h-[32px] px-3 py-1 text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer ${theme.radiusButton}`}
                            style={{ backgroundColor: store.accentColor, color: accentText }}
                          >
                            <ShoppingBag className="w-3 h-3" />
                            <span>Add All to Cart</span>
                          </button>
                        </div>
                      </div>

                      {wishlistProducts.map((product) => (
                        <div
                          key={product.id}
                          className={`flex gap-3.5 pb-4 border-b ${theme.border}`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setCartOpen(false);
                              openProductModal(product);
                            }}
                            className={`w-20 h-16 ${theme.surfaceBg} rounded-lg overflow-hidden shrink-0 cursor-pointer`}
                          >
                            <ProductVisual
                              src={product.imageUrl}
                              alt={product.name}
                              title={product.name}
                              isDark={theme.isDark}
                              className="w-full h-full object-cover"
                            />
                          </button>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setCartOpen(false);
                                  openProductModal(product);
                                }}
                                className="text-left min-w-0 cursor-pointer hover:underline"
                              >
                                <p className={`text-[10px] uppercase tracking-wider truncate ${theme.textMuted}`}>
                                  {product.category}
                                </p>
                                <h4 className="text-sm font-medium truncate">{product.name}</h4>
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleWishlist(product.id, product.name)}
                                aria-label="Remove from Wishlist"
                                title="Remove from Wishlist"
                                className={`${theme.textMuted} hover:text-red-500 p-1 cursor-pointer`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <p className={`text-xs font-mono-tabular mt-0.5 ${theme.textMuted}`}>
                              {formatMoney(product.price, store.currency)}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 mt-2">
                              <button
                                type="button"
                                disabled={product.stock <= 0}
                                onClick={() => addToCart(product, 1, false)}
                                className={`min-h-[32px] px-3 py-1 text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer ${theme.radiusButton}`}
                                style={{ backgroundColor: store.accentColor, color: accentText }}
                              >
                                <ShoppingBag className="w-3 h-3" />
                                <span>{product.stock > 0 ? 'Add to Cart' : 'Sold Out'}</span>
                              </button>
                              {product.stock > 0 && (
                                <button
                                  type="button"
                                  onClick={() => addToCart(product, 1, true)}
                                  className={`min-h-[32px] px-3 py-1 text-[11px] font-semibold border ${theme.border} ${theme.surfaceBg} inline-flex items-center gap-1 hover:opacity-80 cursor-pointer ${theme.radiusButton}`}
                                >
                                  <Zap className="w-3 h-3" />
                                  <span>Direct Buy</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                ) : cart.length === 0 ? (
                  <div className="space-y-6 py-4">
                    <div className="text-center py-4">
                      <ShoppingBag className="w-10 h-10 mx-auto mb-3 opacity-30" />
                      <p className="text-sm font-medium mb-1">Your bag is empty</p>
                      <p className={`text-xs ${theme.textMuted}`}>
                        Explore the collection or quick-add or direct-buy popular items below.
                      </p>
                    </div>

                    {bagCrossSellProducts.length > 0 && (
                      <div className={`pt-4 border-t ${theme.border} space-y-2.5`}>
                        <p className={`text-[11px] font-semibold uppercase tracking-wider ${theme.textMuted}`}>
                          Popular Picks · Quick Add or Direct Buy
                        </p>
                        <div className="space-y-2">
                          {bagCrossSellProducts.map((pick) => (
                            <div
                              key={pick.id}
                              className={`flex items-center gap-3 p-2.5 border ${theme.border} ${theme.surfaceBg} ${theme.radiusCard}`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setCartOpen(false);
                                  openProductModal(pick);
                                }}
                                className={`w-12 h-10 rounded overflow-hidden ${theme.surfaceBg} shrink-0 cursor-pointer`}
                              >
                                <ProductVisual
                                  src={pick.imageUrl}
                                  alt={pick.name}
                                  title={pick.name}
                                  isDark={theme.isDark}
                                  className="w-full h-full object-cover"
                                />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setCartOpen(false);
                                  openProductModal(pick);
                                }}
                                className="flex-1 min-w-0 text-left cursor-pointer"
                              >
                                <p className="text-xs font-medium truncate hover:underline">{pick.name}</p>
                                <p className={`text-[11px] font-mono-tabular ${theme.textMuted}`}>
                                  {formatMoney(pick.price, store.currency)}
                                </p>
                              </button>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => addToCart(pick, 1, false)}
                                  className={`min-h-[30px] px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${theme.radiusButton}`}
                                  style={{ backgroundColor: store.accentColor, color: accentText }}
                                >
                                  + Cart
                                </button>
                                <button
                                  type="button"
                                  onClick={() => addToCart(pick, 1, true)}
                                  className={`min-h-[30px] px-2.5 py-1 text-[11px] font-semibold border ${theme.border} ${theme.cardBg} hover:opacity-80 inline-flex items-center gap-1 cursor-pointer ${theme.radiusButton}`}
                                >
                                  <Zap className="w-3 h-3" />
                                  <span>Buy</span>
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : checkoutStep === 'bag' ? (
                  <div className="space-y-5">
                    <AnimatePresence initial={false}>
                      {cart.map(({ key, product, variant, quantity }) => (
                        <motion.div
                          key={key}
                          layout
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, x: 24 }}
                          transition={{ duration: 0.18 }}
                          className={`flex gap-3.5 pb-4 border-b ${theme.border}`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setCartOpen(false);
                              openProductModal(product);
                            }}
                            className={`w-20 h-16 ${theme.surfaceBg} rounded overflow-hidden shrink-0 cursor-pointer`}
                            aria-label={`View ${product.name} details`}
                          >
                            <ProductVisual
                              src={product.imageUrl}
                              alt={product.name}
                              title={product.name}
                              isDark={theme.isDark}
                              className="w-full h-full object-cover"
                            />
                          </button>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCartOpen(false);
                                    openProductModal(product);
                                  }}
                                  className="text-left w-full cursor-pointer hover:underline"
                                >
                                  <h4 className="text-sm font-medium truncate">{product.name}</h4>
                                </button>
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
                              {formatMoney(product.price * quantity, store.currency)}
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
                        </motion.div>
                      ))}
                    </AnimatePresence>

                    {/* Promo Code Input */}
                    <form onSubmit={handleApplyPromo} className="space-y-2 pt-1">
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
                      {!appliedCoupon && (
                        <button
                          type="button"
                          onClick={async () => {
                            setPromoInput('WELCOME10');
                            setAppliedCoupon({
                              id: 'WELCOME10',
                              storeId: store.id,
                              ownerId: store.ownerId,
                              code: 'WELCOME10',
                              discountType: 'percent',
                              discountValue: 10,
                              minOrderAmount: 0,
                              active: true,
                              createdAt: null,
                              updatedAt: null,
                            });
                            setPromoFeedback({ type: 'ok', text: 'WELCOME10 applied (10% off)' });
                          }}
                          className={`text-[11px] font-medium underline underline-offset-2 ${theme.textMuted} hover:opacity-80 cursor-pointer`}
                        >
                          Tap to apply WELCOME10 (10% off)
                        </button>
                      )}
                    </form>

                    {bagCrossSellProducts.length > 0 && (
                      <div className={`pt-4 border-t ${theme.border} space-y-2.5`}>
                        <p className={`text-[11px] font-semibold uppercase tracking-wider ${theme.textMuted}`}>
                          Complete Your Order
                        </p>
                        <div className="space-y-2">
                          {bagCrossSellProducts.map((upsell) => (
                            <div
                              key={upsell.id}
                              className={`flex items-center gap-3 p-2.5 border ${theme.border} ${theme.surfaceBg} ${theme.radiusCard}`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setCartOpen(false);
                                  openProductModal(upsell);
                                }}
                                className={`w-12 h-10 rounded overflow-hidden ${theme.surfaceBg} shrink-0 cursor-pointer`}
                              >
                                <ProductVisual
                                  src={upsell.imageUrl}
                                  alt={upsell.name}
                                  title={upsell.name}
                                  isDark={theme.isDark}
                                  className="w-full h-full object-cover"
                                />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setCartOpen(false);
                                  openProductModal(upsell);
                                }}
                                className="flex-1 min-w-0 text-left cursor-pointer"
                              >
                                <p className="text-xs font-medium truncate hover:underline">{upsell.name}</p>
                                <p className={`text-[11px] font-mono-tabular ${theme.textMuted}`}>
                                  {formatMoney(upsell.price, store.currency)}
                                </p>
                              </button>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => addToCart(upsell, 1, false)}
                                  className={`min-h-[30px] px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${theme.radiusButton}`}
                                  style={{ backgroundColor: store.accentColor, color: accentText }}
                                >
                                  + Cart
                                </button>
                                <button
                                  type="button"
                                  onClick={() => addToCart(upsell, 1, true)}
                                  className={`min-h-[30px] px-2.5 py-1 text-[11px] font-semibold border ${theme.border} ${theme.cardBg} hover:opacity-80 inline-flex items-center gap-1 cursor-pointer ${theme.radiusButton}`}
                                >
                                  <Zap className="w-3 h-3" />
                                  <span>Buy</span>
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <form id="store-checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-4">
                    {currentUser && (
                      <div className={`p-3 border ${theme.border} ${theme.surfaceBg} ${theme.radiusCard} flex items-center justify-between gap-2 text-xs`}>
                        <div className="flex items-center gap-2 min-w-0">
                          <img
                            src="/assets/aistudio/Metallic_C_and_S_Emblem_88927f2e.png"
                            alt="Crecker Studio"
                            className="w-6 h-6 rounded-lg object-cover bg-black shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-semibold truncate">
                              Crecker Studio · {currentUser.displayName || 'Verified Account'}
                            </p>
                            <p className={`text-[11px] truncate ${theme.textMuted}`}>
                              {currentUser.email || 'Signed in for checkout'}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setPendingCheckoutAfterAuth(false);
                            onClearAuthError?.();
                            setAuthModalOpen(true);
                          }}
                          className={`text-[11px] font-medium underline underline-offset-2 shrink-0 cursor-pointer ${theme.textMuted} hover:opacity-80`}
                        >
                          Switch
                        </button>
                      </div>
                    )}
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
                          placeholder="017XXXXXXXX or +1 415 555 0140"
                          className={`w-full min-h-[42px] px-3 py-2 text-sm border ${
                            customerPhone.trim().length >= 3 &&
                            (!phoneIntel.isValidFormat || !phoneIntel.isLikelyReal)
                              ? 'border-rose-400 focus:border-rose-500'
                              : phoneIntel.isValidFormat && phoneIntel.isLikelyReal
                                ? 'border-emerald-500/70'
                                : theme.border
                          } ${theme.pageBg} ${theme.radiusButton}`}
                        />
                        {customerPhone.trim().length >= 3 && (
                          <p
                            className={`mt-1 text-[11px] flex items-center gap-1 leading-snug ${
                              phoneIntel.isValidFormat && phoneIntel.isLikelyReal
                                ? 'text-emerald-600'
                                : 'text-rose-600'
                            }`}
                          >
                            {phoneIntel.isValidFormat && phoneIntel.isLikelyReal ? (
                              <>
                                <CheckCircle2 className="w-3 h-3 shrink-0" />
                                <span>
                                  Verified · {phoneIntel.carrier} ({phoneIntel.countryLabel})
                                </span>
                              </>
                            ) : (
                              <>
                                <AlertTriangle className="w-3 h-3 shrink-0" />
                                <span>{phoneIntel.flags[0] || 'Invalid or fake number pattern'}</span>
                              </>
                            )}
                          </p>
                        )}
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
                        Shipping Speed · Est. Arrival {estArrivalLabel}
                      </label>
                      <div className="grid grid-cols-1 gap-2">
                        <label
                          className={`flex items-center justify-between gap-2 px-3 py-2.5 border ${theme.border} ${theme.radiusButton} text-xs cursor-pointer`}
                        >
                          <div className="flex items-center gap-2.5">
                            <input
                              type="radio"
                              name="deliveryMethod"
                              checked={deliveryMethod === 'standard'}
                              onChange={() => setDeliveryMethod('standard')}
                            />
                            <div>
                              <span className="font-medium block">Standard Tracked Shipping</span>
                              <span className={`text-[11px] ${theme.textMuted}`}>3–6 business days</span>
                            </div>
                          </div>
                          <span className="font-mono-tabular font-medium">
                            {store.features.freeShippingBar && subtotal >= freeShippingThreshold
                              ? 'Free'
                              : formatMoney(8, store.currency)}
                          </span>
                        </label>
                        <label
                          className={`flex items-center justify-between gap-2 px-3 py-2.5 border ${theme.border} ${theme.radiusButton} text-xs cursor-pointer`}
                        >
                          <div className="flex items-center gap-2.5">
                            <input
                              type="radio"
                              name="deliveryMethod"
                              checked={deliveryMethod === 'express'}
                              onChange={() => setDeliveryMethod('express')}
                            />
                            <div>
                              <span className="font-medium block">Express Priority Courier</span>
                              <span className={`text-[11px] ${theme.textMuted}`}>1–2 business days</span>
                            </div>
                          </div>
                          <span className="font-mono-tabular font-medium">
                            {formatMoney(18, store.currency)}
                          </span>
                        </label>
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

                    <div className={`p-3 border ${theme.border} ${theme.surfaceBg} ${theme.radiusCard} space-y-2`}>
                      <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={giftWrap}
                          onChange={(e) => setGiftWrap(e.target.checked)}
                        />
                        <Gift className="w-3.5 h-3.5" />
                        <span>Add complimentary gift wrapping &amp; card</span>
                      </label>
                      {giftWrap && (
                        <input
                          type="text"
                          value={giftMessage}
                          onChange={(e) => setGiftMessage(e.target.value)}
                          placeholder="Write your gift card message..."
                          className={`w-full min-h-[38px] px-3 py-1.5 text-xs border ${theme.border} ${theme.cardBg} ${theme.radiusButton}`}
                        />
                      )}
                      <label className="flex items-center gap-2 text-[11px] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={saveAddress}
                          onChange={(e) => setSaveAddress(e.target.checked)}
                        />
                        <span className={theme.textMuted}>
                          Save delivery info on this browser for faster checkout
                        </span>
                      </label>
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
                        <span className={theme.textMuted}>
                          {deliveryMethod === 'express' ? 'Express Courier' : 'Shipping'}
                        </span>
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
                      <div className="space-y-2">
                        <button
                          type="button"
                          onClick={() => proceedToCheckoutWithAuth()}
                          className={`w-full min-h-[44px] py-3 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer ${theme.radiusButton}`}
                          style={{ backgroundColor: store.accentColor, color: accentText }}
                        >
                          <ShoppingBag className="w-4 h-4" />
                          <span>Proceed to Checkout</span>
                        </button>
                        {store.features.expressCheckout && (
                          <button
                            type="button"
                            onClick={() => proceedToCheckoutWithAuth('Express Checkout')}
                            className={`w-full min-h-[40px] py-2.5 text-xs font-semibold border ${theme.border} ${theme.surfaceBg} inline-flex items-center justify-center gap-1.5 hover:opacity-80 cursor-pointer ${theme.radiusButton}`}
                          >
                            <Zap className="w-3.5 h-3.5" />
                            <span>Direct Express Buy</span>
                          </button>
                        )}
                        {!currentUser && (
                          <p className={`text-[11px] text-center ${theme.textMuted}`}>
                            Crecker Studio sign-in opens automatically at checkout
                          </p>
                        )}
                      </div>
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

                    <div className={`flex items-center justify-center gap-2 text-[10px] ${theme.textMuted}`}>
                      <Lock className="w-3 h-3" />
                      <span>256-Bit Encrypted · 14-Day Return Guarantee</span>
                    </div>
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

      {/* Command+K / Visual Quick-Search Palette */}
      <AnimatePresence>
        {searchPaletteOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={() => setSearchPaletteOpen(false)}
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-start justify-center pt-16 sm:pt-24 px-4"
            role="dialog"
            aria-modal="true"
            aria-label="Quick product search"
          >
            <motion.div
              initial={{ opacity: 0, y: -12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              className={`${theme.cardBg} ${theme.textPrimary} border ${theme.border} rounded-2xl max-w-xl w-full shadow-2xl overflow-hidden`}
            >
              <div className={`px-4 py-3 border-b ${theme.border} flex items-center gap-3`}>
                <Search className={`w-4 h-4 shrink-0 ${theme.textMuted}`} />
                <input
                  type="text"
                  autoFocus
                  value={searchPaletteQuery}
                  onChange={(e) => setSearchPaletteQuery(e.target.value)}
                  placeholder={`Search ${store.brandName} catalog...`}
                  className="flex-1 bg-transparent text-sm focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setSearchPaletteOpen(false)}
                  aria-label="Close quick search"
                  className={`p-1.5 rounded-lg ${theme.textMuted} hover:opacity-80 cursor-pointer`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="max-h-[60vh] overflow-y-auto p-3 space-y-1.5">
                {searchPaletteResults.length === 0 ? (
                  <p className={`text-xs text-center py-8 ${theme.textMuted}`}>
                    No matching products found.
                  </p>
                ) : (
                  searchPaletteResults.map((item) => (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between gap-3 p-2.5 rounded-xl border border-transparent transition-colors ${theme.isDark ? 'hover:bg-white/5 hover:border-slate-700' : 'hover:bg-black/[0.03] hover:border-black/10'}`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSearchPaletteOpen(false);
                          openProductModal(item);
                        }}
                        className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <div className={`w-12 h-10 rounded-lg overflow-hidden ${theme.surfaceBg} shrink-0`}>
                          <ProductVisual
                            src={item.imageUrl}
                            alt={item.name}
                            title={item.name}
                            isDark={theme.isDark}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{item.name}</p>
                          <p className={`text-[11px] truncate ${theme.textMuted}`}>
                            {item.category} ·{' '}
                            <span className="font-mono-tabular">
                              {formatMoney(item.price, store.currency)}
                            </span>
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.84 }}
                          onClick={() => toggleWishlist(item.id, item.name)}
                          aria-label={wishlistIds.includes(item.id) ? 'Remove from Wishlist' : 'Save to Wishlist'}
                          title={wishlistIds.includes(item.id) ? 'Remove from Wishlist' : 'Save to Wishlist'}
                          className={`min-h-[34px] min-w-[34px] flex items-center justify-center border ${theme.border} ${theme.surfaceBg} cursor-pointer ${theme.radiusButton}`}
                        >
                          <motion.span
                            animate={
                              justPoppedWishId === item.id
                                ? { scale: [1, 1.45, 0.92, 1.1, 1] }
                                : { scale: 1 }
                            }
                            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                            className="inline-flex items-center justify-center"
                          >
                            <Heart
                              className={`w-3.5 h-3.5 ${
                                wishlistIds.includes(item.id) ? 'fill-rose-500 text-rose-500' : theme.textMuted
                              }`}
                            />
                          </motion.span>
                        </motion.button>
                        <button
                          type="button"
                          disabled={item.stock <= 0}
                          onClick={() => {
                            addToCart(item, 1, false);
                            setSearchPaletteOpen(false);
                          }}
                          className={`min-h-[34px] px-3 py-1 text-xs font-semibold disabled:opacity-40 cursor-pointer ${theme.radiusButton}`}
                          style={{ backgroundColor: store.accentColor, color: accentText }}
                        >
                          {item.stock > 0 ? '+ Cart' : 'Out'}
                        </button>
                        {item.stock > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              addToCart(item, 1, true);
                              setSearchPaletteOpen(false);
                            }}
                            className={`min-h-[34px] px-3 py-1 text-xs font-semibold border ${theme.border} ${theme.surfaceBg} inline-flex items-center gap-1 hover:opacity-80 cursor-pointer ${theme.radiusButton}`}
                          >
                            <Zap className="w-3 h-3" />
                            <span>Buy</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Mobile Bottom Quick-Action Dock */}
      <nav
        aria-label="Storefront Mobile Dock"
        className={`md:hidden fixed bottom-0 left-0 right-0 z-30 h-14 border-t ${theme.border} ${theme.pageBg} grid grid-cols-5 items-center px-1`}
      >
        <button
          type="button"
          onClick={() => setSearchPaletteOpen(true)}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${theme.textMuted} cursor-pointer`}
        >
          <Search className="w-4 h-4" />
          <span>Search</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setDrawerTab('saved');
            setCheckoutStep('bag');
            setCartOpen(true);
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${theme.textMuted} cursor-pointer`}
        >
          <motion.span
            key={`wish-dock-heart-${wishPulseCount}`}
            initial={wishPulseCount > 0 ? { scale: 1.45 } : false}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 500, damping: 18 }}
            className="relative inline-flex items-center justify-center"
          >
            <Heart className={`w-4 h-4 ${wishlistCount > 0 ? 'fill-rose-500 text-rose-500' : ''}`} />
            {wishlistCount > 0 && (
              <span className="absolute -top-1.5 -right-2 min-w-[14px] h-[14px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-bold font-mono-tabular flex items-center justify-center leading-none">
                {wishlistCount}
              </span>
            )}
          </motion.span>
          <span className="tabular-nums">Saved ({wishlistCount})</span>
        </button>
        <button
          type="button"
          onClick={() => setAccountOpen(true)}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${theme.textMuted} cursor-pointer`}
        >
          <span className="relative inline-flex items-center justify-center">
            <UserIcon className="w-4 h-4" />
            {currentUser && (
              <span
                aria-hidden="true"
                className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-emerald-500"
              />
            )}
          </span>
          <span>Account</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setTrackError('');
            setTrackOpen(true);
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${theme.textMuted} cursor-pointer`}
        >
          <Package className="w-4 h-4" />
          <span>Track</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setDrawerTab('bag');
            setCheckoutStep('bag');
            setCartOpen(true);
          }}
          className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer"
          style={{ color: theme.isDark ? '#FFFFFF' : store.accentColor }}
        >
          <ShoppingBag className="w-4 h-4" />
          <span>Bag ({cartCount})</span>
        </button>
      </nav>

      {/* Customer Account & Live Order History Modal */}
      <CustomerAccountModal
        open={accountOpen}
        store={store}
        theme={theme}
        accentText={accentText}
        currentUser={currentUser}
        wishlistCount={wishlistCount}
        savedProfile={{
          customerName,
          customerEmail,
          customerPhone,
          shippingAddress,
          city,
          postalCode,
        }}
        onClose={() => setAccountOpen(false)}
        onOpenSignIn={() => {
          setAccountOpen(false);
          setPendingCheckoutAfterAuth(false);
          setReopenAccountAfterAuth(true);
          onClearAuthError?.();
          setAuthModalOpen(true);
        }}
        onSignOut={async () => {
          if (onSignOut) await onSignOut();
        }}
        onTrackOrder={(orderNumber) => {
          setAccountOpen(false);
          setTrackError('');
          setTrackOpen(true);
          void handleTrackLookup(orderNumber);
        }}
        onOpenWishlist={() => {
          setAccountOpen(false);
          setDrawerTab('saved');
          setCheckoutStep('bag');
          setCartOpen(true);
        }}
        onClearSavedAddress={() => {
          setCustomerPhone('');
          setShippingAddress('');
          setCity('');
          setPostalCode('');
          try {
            localStorage.removeItem('karto_customer_profile');
          } catch {
            // ignore
          }
        }}
      />

      {/* Auto Crecker Studio Sign-In Modal for Customer Orders */}
      <CreckerAuthModal
        open={authModalOpen}
        storeBrandName={store.brandName}
        currentUser={currentUser}
        signingIn={signingIn}
        authError={authError}
        isAccountSuspended={isAccountSuspended}
        suspensionNotice={suspensionNotice}
        pendingCheckout={pendingCheckoutAfterAuth}
        onClose={() => {
          setAuthModalOpen(false);
          setPendingCheckoutAfterAuth(false);
          setReopenAccountAfterAuth(false);
          setPendingPaymentAfterAuth(null);
          if (!currentUser && checkoutStep === 'checkout') {
            setCheckoutStep('bag');
          }
          onClearAuthError?.();
        }}
        onGoogleSignIn={async () => {
          if (onGoogleSignIn) await onGoogleSignIn();
        }}
        onAppleSignIn={async () => {
          if (onAppleSignIn) await onAppleSignIn();
        }}
        onEmailSignIn={async (em, pw) => {
          if (onEmailSignIn) await onEmailSignIn(em, pw);
        }}
        onEmailSignUp={async (nm, em, pw) => {
          if (onEmailSignUp) await onEmailSignUp(nm, em, pw);
        }}
        onPasswordReset={async (em) => (onPasswordReset ? onPasswordReset(em) : false)}
        onSignOut={async () => {
          if (checkoutStep === 'checkout') {
            setPendingCheckoutAfterAuth(true);
            setCheckoutStep('bag');
          }
          if (onSignOut) await onSignOut();
        }}
        onClearError={() => onClearAuthError?.()}
        onContinueCheckout={
          currentUser && !isAccountSuspended
            ? () => {
                setAuthModalOpen(false);
                setPendingCheckoutAfterAuth(false);
                setDrawerTab('bag');
                setCheckoutStep('checkout');
                setCartOpen(true);
              }
            : undefined
        }
      />
    </div>
  );
}
