import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  ActiveSuspension,
  CouponData,
  CurrencyCode,
  HeroLayout,
  MerchantProfile,
  OrderData,
  OrderItem,
  OrderStatus,
  OrderStatusRecord,
  PaymentMethod,
  ProductData,
  ReviewData,
  StoreArchitecture,
  StoreData,
  StoreFeatures,
  StoreFontPair,
  StylePreset,
  SubscriberData,
  SuspendedEmailRecord,
  SuspendedUserRecord,
} from '../types/commerce';
import { slugifyBrand } from './storePresets';

export const PLATFORM_ADMIN_EMAIL = 'alfahmidrafi2@gmail.com';

export function isPlatformAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.trim().toLowerCase() === PLATFORM_ADMIN_EMAIL);
}

export function emailToSuspensionKey(email: string): string {
  return email
    .trim()
    .toLowerCase()
    .replace(/@/g, '_at_')
    .replace(/\./g, '_dot_')
    .replace(/[^a-z0-9_-]/g, '_')
    .slice(0, 190);
}

export async function checkIsPlatformAdmin(
  uid: string,
  email?: string | null
): Promise<boolean> {
  if (isPlatformAdminEmail(email)) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120) || 'item';
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

function ensureMinLen(val: string, min: number, fallback: string, max: number): string {
  const cleaned = val.trim().slice(0, max);
  if (cleaned.length >= min) return cleaned;
  return fallback.slice(0, max);
}

export function getTimestampMillis(ts: unknown): number {
  if (!ts) return 0;
  if (
    typeof ts === 'object' &&
    ts !== null &&
    'toMillis' in ts &&
    typeof (ts as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return Number((ts as { seconds: number }).seconds) * 1000;
  }
  return 0;
}

export async function getMerchantProfile(uid: string): Promise<MerchantProfile | null> {
  const path = `merchants/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'merchants', uid));
    if (!snap.exists()) return null;
    return snap.data() as MerchantProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveMerchantProfile(
  uid: string,
  input: Omit<MerchantProfile, 'uid' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `merchants/${uid}`;
  try {
    const ref = doc(db, 'merchants', uid);
    const existing = await getDoc(ref);
    const cleanGoogleEmail = (input.googleEmail || '').trim().toLowerCase().slice(0, 160);
    const payload: Record<string, unknown> = {
      ownerName: ensureMinLen(input.ownerName, 1, 'Merchant', 120),
      businessEmail: ensureMinLen(input.businessEmail, 3, 'hello@store.com', 160),
      whatsappPhone: ensureMinLen(input.whatsappPhone, 3, '000', 40),
      country: ensureMinLen(input.country, 2, 'US', 80),
      defaultCurrency: input.defaultCurrency,
      primaryNiche: ensureMinLen(input.primaryNiche, 2, 'General Retail', 100),
      onboardingCompleted: Boolean(input.onboardingCompleted),
      updatedAt: serverTimestamp(),
    };
    if (cleanGoogleEmail.length >= 3) {
      payload.googleEmail = cleanGoogleEmail;
    }

    if (existing.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        uid,
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncMerchantGoogleEmail(uid: string, googleEmail: string): Promise<void> {
  const clean = googleEmail.trim().toLowerCase().slice(0, 160);
  if (clean.length < 3) return;
  try {
    await updateDoc(doc(db, 'merchants', uid), {
      googleEmail: clean,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Skip quietly if offline or blocked
  }
}

export async function resolveAvailableSlug(brandName: string): Promise<string> {
  const base = slugifyBrand(brandName);
  try {
    const snap = await getDoc(doc(db, 'stores', base));
    if (!snap.exists()) {
      return base;
    }
  } catch {
    // If permission denied (unpublished store owned by another user), append suffix
  }
  const suffix = Math.random().toString(36).slice(2, 6).replace(/[^a-z0-9]/g, '') || '101';
  return `${base.slice(0, 68)}-${suffix}`;
}

function safeFinitePrice(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100) / 100;
}

function safeNonNegativeInt(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num);
}

export async function createStoreWithProducts(params: {
  ownerId: string;
  brandName: string;
  tagline: string;
  logoType: 'icon' | 'image';
  logoIcon: string;
  logoUrl: string;
  accentColor: string;
  stylePreset: StylePreset;
  fontPair?: StoreFontPair;
  heroLayout?: HeroLayout;
  architecture?: StoreArchitecture;
  category: string;
  currency: CurrencyCode;
  features: StoreFeatures;
  whatsappNumber: string;
  heroTitle: string;
  heroSubtitle: string;
  heroCta: string;
  heroImage: string;
  brandStoryHeadline: string;
  brandStoryBody: string;
  announcementText: string;
  categories: string[];
  products: Array<{
    name: string;
    description: string;
    price: number;
    compareAtPrice: number;
    stock: number;
    sku: string;
    category: string;
    variants?: string;
    featured: boolean;
    badgeText: string;
    imageUrl: string;
  }>;
}): Promise<StoreData> {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.isAnonymous) {
    throw new Error('Please sign in with your merchant account before publishing a storefront.');
  }
  const effectiveOwnerId = currentUser.uid;
  const slug = await resolveAvailableSlug(params.brandName);
  const storePath = `stores/${slug}`;

  const cleanBrand = ensureMinLen(params.brandName || '', 1, 'My Store', 80);
  const cleanCategory = ensureMinLen(params.category || '', 2, 'General Store', 80);

  const safeCategories = Array.from(
    new Set(
      (params.categories || [])
        .map((c) => String(c || '').trim().slice(0, 60))
        .filter((c) => c.length >= 1)
    )
  ).slice(0, 8);
  if (safeCategories.length === 0) {
    safeCategories.push(cleanCategory.slice(0, 60));
  }

  const safeAccent = /^#[0-9a-fA-F]{6}$/.test(params.accentColor)
    ? params.accentColor
    : '#18181B';

  const storeDocData: StoreData = {
    id: slug,
    slug,
    ownerId: effectiveOwnerId,
    brandName: cleanBrand,
    tagline: ensureMinLen(params.tagline || '', 1, `${cleanBrand} essentials`, 160),
    logoType: params.logoType === 'image' ? 'image' : 'icon',
    logoIcon: String(params.logoIcon || 'ShoppingBag').slice(0, 40),
    logoUrl: String(params.logoUrl || '').slice(0, 290000),
    accentColor: safeAccent,
    stylePreset: params.stylePreset,
    ...(params.fontPair ? { fontPair: params.fontPair } : {}),
    ...(params.heroLayout ? { heroLayout: params.heroLayout } : {}),
    ...(params.architecture ? { architecture: params.architecture } : {}),
    category: cleanCategory,
    currency: params.currency,
    features: {
      freeShippingBar: Boolean(params.features?.freeShippingBar),
      flashSaleBanner: Boolean(params.features?.flashSaleBanner),
      expressCheckout: Boolean(params.features?.expressCheckout),
      whatsappSupport: Boolean(params.features?.whatsappSupport),
    },
    whatsappNumber: String(params.whatsappNumber || '').trim().slice(0, 40),
    heroTitle: ensureMinLen(params.heroTitle || '', 2, `${cleanBrand} Collection`, 140),
    heroSubtitle: ensureMinLen(params.heroSubtitle || '', 2, `${cleanBrand} curated storefront.`, 320),
    heroCta: ensureMinLen(params.heroCta || '', 1, 'Shop Collection', 50),
    heroImage: String(params.heroImage || '').slice(0, 290000),
    brandStoryHeadline: ensureMinLen(params.brandStoryHeadline || '', 2, `Crafted by ${cleanBrand}`, 140),
    brandStoryBody: ensureMinLen(params.brandStoryBody || '', 2, `Designed for everyday use by ${cleanBrand}.`, 1200),
    announcementText: String(params.announcementText || '').trim().slice(0, 160),
    categories: safeCategories,
    customDomain: '',
    published: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'stores', slug), storeDocData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, storePath);
  }

  const batch = writeBatch(db);
  (params.products || []).slice(0, 20).forEach((prod, index) => {
    const productId = sanitizeId(`prod-${index + 1}-${Math.random().toString(36).slice(2, 7)}`);
    const productRef = doc(db, 'stores', slug, 'products', productId);
    const productPayload: ProductData = {
      id: productId,
      storeId: slug,
      ownerId: effectiveOwnerId,
      name: ensureMinLen(String(prod.name || ''), 1, `Item ${index + 1}`, 120),
      description: ensureMinLen(String(prod.description || ''), 1, 'Crafted for everyday utility.', 1200),
      imageUrl: String(prod.imageUrl || '').slice(0, 290000),
      price: safeFinitePrice(prod.price),
      compareAtPrice: safeFinitePrice(prod.compareAtPrice),
      stock: safeNonNegativeInt(prod.stock),
      sku: ensureMinLen(String(prod.sku || ''), 1, `SKU-${101 + index}`, 60),
      category: ensureMinLen(String(prod.category || ''), 1, safeCategories[0], 80),
      variants: String(prod.variants || 'Standard').trim().slice(0, 160),
      active: true,
      featured: Boolean(prod.featured),
      badgeText: String(prod.badgeText || '').trim().slice(0, 40),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    batch.set(productRef, productPayload);
  });

  // Seed default WELCOME10 starter coupon for every newly published store
  const starterCouponRef = doc(db, 'stores', slug, 'coupons', 'WELCOME10');
  batch.set(starterCouponRef, {
    id: 'WELCOME10',
    storeId: slug,
    ownerId: effectiveOwnerId,
    code: 'WELCOME10',
    discountType: 'percent',
    discountValue: 10,
    minOrderAmount: 0,
    active: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    // Best-effort cleanup so failed batch doesn't leave an empty orphaned store
    await deleteDoc(doc(db, 'stores', slug)).catch(() => undefined);
    handleFirestoreError(err, OperationType.CREATE, `stores/${slug}/products`);
  }

  return storeDocData;
}

export async function deleteStoreWithProducts(storeId: string, ownerId: string): Promise<void> {
  const path = `stores/${storeId}`;
  try {
    const [prodSnap, couponSnap, subSnap] = await Promise.all([
      getDocs(query(collection(db, 'stores', storeId, 'products'), where('ownerId', '==', ownerId))),
      getDocs(query(collection(db, 'stores', storeId, 'coupons'), where('ownerId', '==', ownerId))),
      getDocs(query(collection(db, 'stores', storeId, 'subscribers'), where('ownerId', '==', ownerId))),
    ]);
    const refs = [
      ...prodSnap.docs.map((d) => d.ref),
      ...couponSnap.docs.map((d) => d.ref),
      ...subSnap.docs.map((d) => d.ref),
    ];
    if (refs.length > 0) {
      const batch = writeBatch(db);
      refs.slice(0, 450).forEach((r) => batch.delete(r));
      await batch.commit();
    }
    await deleteDoc(doc(db, 'stores', storeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function subscribeToOwnerStores(
  ownerId: string,
  onData: (stores: StoreData[]) => void
): Unsubscribe {
  const path = 'stores';
  const q = query(collection(db, 'stores'), where('ownerId', '==', ownerId));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as StoreData);
      list.sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
      onData(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export function subscribeToStore(
  storeId: string,
  onData: (store: StoreData | null) => void,
  onMissingOrBlocked?: (err?: unknown) => void
): Unsubscribe {
  const path = `stores/${storeId}`;
  return onSnapshot(
    doc(db, 'stores', storeId),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(snap.data() as StoreData);
    },
    (err) => {
      if (onMissingOrBlocked) {
        onMissingOrBlocked(err);
      } else {
        handleFirestoreError(err, OperationType.GET, path);
      }
    }
  );
}

export async function updateStoreDetails(
  storeId: string,
  updates: Partial<
    Pick<
      StoreData,
      | 'brandName'
      | 'tagline'
      | 'logoType'
      | 'logoIcon'
      | 'logoUrl'
      | 'accentColor'
      | 'stylePreset'
      | 'fontPair'
      | 'heroLayout'
      | 'architecture'
      | 'category'
      | 'currency'
      | 'features'
      | 'whatsappNumber'
      | 'heroTitle'
      | 'heroSubtitle'
      | 'heroCta'
      | 'heroImage'
      | 'brandStoryHeadline'
      | 'brandStoryBody'
      | 'announcementText'
      | 'categories'
      | 'customDomain'
      | 'published'
    >
  >
): Promise<void> {
  const path = `stores/${storeId}`;
  try {
    await updateDoc(doc(db, 'stores', storeId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribeToPublicProducts(
  storeId: string,
  onData: (products: ProductData[]) => void
): Unsubscribe {
  const path = `stores/${storeId}/products`;
  const q = query(collection(db, 'stores', storeId, 'products'), where('active', '==', true));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as ProductData);
      list.sort(
        (a, b) =>
          Number(b.featured) - Number(a.featured) ||
          getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt)
      );
      onData(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export function subscribeToAdminProducts(
  storeId: string,
  ownerId: string,
  onData: (products: ProductData[]) => void
): Unsubscribe {
  const path = `stores/${storeId}/products`;
  const q = query(collection(db, 'stores', storeId, 'products'), where('ownerId', '==', ownerId));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as ProductData);
      list.sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
      onData(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export async function getStoreProductsForExport(
  storeId: string,
  ownerId?: string
): Promise<ProductData[]> {
  const path = `stores/${storeId}/products`;
  try {
    const q = ownerId
      ? query(collection(db, 'stores', storeId, 'products'), where('ownerId', '==', ownerId))
      : query(collection(db, 'stores', storeId, 'products'), where('active', '==', true));
    const snapshot = await getDocs(q);
    const list = snapshot.docs.map((d) => d.data() as ProductData);
    list.sort(
      (a, b) =>
        Number(b.featured) - Number(a.featured) ||
        getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt)
    );
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createProduct(
  storeId: string,
  ownerId: string,
  input: Omit<ProductData, 'id' | 'storeId' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const productId = sanitizeId(generateId('prod'));
  const path = `stores/${storeId}/products/${productId}`;
  try {
    await setDoc(doc(db, 'stores', storeId, 'products', productId), {
      id: productId,
      storeId,
      ownerId,
      name: ensureMinLen(input.name, 1, 'New Product', 120),
      description: ensureMinLen(input.description, 1, 'Product details.', 1200),
      imageUrl: input.imageUrl.slice(0, 290000),
      price: Math.max(0, Number(input.price) || 0),
      compareAtPrice: Math.max(0, Number(input.compareAtPrice) || 0),
      stock: Math.max(0, Math.round(Number(input.stock) || 0)),
      sku: ensureMinLen(input.sku, 1, 'SKU-NEW', 60),
      category: ensureMinLen(input.category, 1, 'General', 80),
      variants: (input.variants || '').trim().slice(0, 160),
      active: Boolean(input.active),
      featured: Boolean(input.featured),
      badgeText: input.badgeText.trim().slice(0, 40),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateProduct(
  storeId: string,
  productId: string,
  updates: Partial<
    Pick<
      ProductData,
      | 'name'
      | 'description'
      | 'imageUrl'
      | 'price'
      | 'compareAtPrice'
      | 'stock'
      | 'sku'
      | 'category'
      | 'variants'
      | 'active'
      | 'featured'
      | 'badgeText'
    >
  >
): Promise<void> {
  const path = `stores/${storeId}/products/${productId}`;
  try {
    const cleanUpdates: Record<string, unknown> = {
      ...updates,
      updatedAt: serverTimestamp(),
    };
    if (typeof updates.stock === 'number') {
      cleanUpdates.stock = Math.max(0, Math.round(updates.stock));
    }
    if (typeof updates.price === 'number') {
      cleanUpdates.price = Math.max(0, updates.price);
    }
    if (typeof updates.compareAtPrice === 'number') {
      cleanUpdates.compareAtPrice = Math.max(0, updates.compareAtPrice);
    }
    if (typeof updates.variants === 'string') {
      cleanUpdates.variants = updates.variants.trim().slice(0, 160);
    }
    await updateDoc(doc(db, 'stores', storeId, 'products', productId), cleanUpdates);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteProduct(storeId: string, productId: string): Promise<void> {
  const path = `stores/${storeId}/products/${productId}`;
  try {
    await deleteDoc(doc(db, 'stores', storeId, 'products', productId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function subscribeToStoreOrders(
  storeId: string,
  ownerId: string,
  onData: (orders: OrderData[]) => void
): Unsubscribe {
  const path = `stores/${storeId}/orders`;
  const q = query(collection(db, 'stores', storeId, 'orders'), where('ownerId', '==', ownerId));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as OrderData);
      list.sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
      onData(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export function subscribeToCustomerOrders(
  storeId: string,
  customerUid: string,
  onData: (orders: OrderData[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = `stores/${storeId}/orders`;
  const q = query(
    collection(db, 'stores', storeId, 'orders'),
    where('customerUid', '==', customerUid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as OrderData);
      list.sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
      onData(list);
    },
    (err) => {
      if (onError) {
        onError(err);
      } else {
        handleFirestoreError(err, OperationType.LIST, path);
      }
    }
  );
}

export async function placeCustomerOrder(params: {
  storeId: string;
  ownerId: string;
  customerUid?: string;
  currency: CurrencyCode;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  postalCode: string;
  paymentMethod: PaymentMethod;
  items: OrderItem[];
  subtotal: number;
  discountAmount?: number;
  promoCode?: string;
  shippingFee: number;
  total: number;
  notes: string;
}): Promise<OrderData> {
  const activeUid = params.customerUid || auth.currentUser?.uid;
  if (!activeUid) {
    throw new Error('Please sign in to your Crecker Studio account to place an order.');
  }

  const orderId = sanitizeId(generateId('ord'));
  const orderNumber = `ORD-${Math.floor(1000 + Math.random() * 9000)}`;
  const path = `stores/${params.storeId}/orders/${orderId}`;

  const cleanItems = params.items.slice(0, 30).map((item) => ({
    productId: item.productId.slice(0, 128),
    name: ensureMinLen(item.name, 1, 'Item', 120),
    price: Math.max(0, Number(item.price) || 0),
    quantity: Math.min(99, Math.max(1, Math.round(Number(item.quantity) || 1))),
    sku: (item.sku || '').slice(0, 60),
    imageUrl: (item.imageUrl || '').slice(0, 290000),
  }));

  const payload: OrderData = {
    id: orderId,
    orderNumber,
    storeId: params.storeId,
    ownerId: params.ownerId,
    customerUid: activeUid,
    customerName: ensureMinLen(params.customerName, 1, 'Customer', 120),
    customerEmail: ensureMinLen(params.customerEmail, 3, 'customer@example.com', 160),
    customerPhone: ensureMinLen(params.customerPhone, 3, '000', 40),
    shippingAddress: ensureMinLen(params.shippingAddress, 4, 'Address provided', 400),
    city: ensureMinLen(params.city, 1, 'City', 100),
    postalCode: ensureMinLen(params.postalCode, 1, '00000', 30),
    paymentMethod: params.paymentMethod,
    items: cleanItems,
    subtotal: Math.max(0, Number(params.subtotal) || 0),
    discountAmount: Math.max(0, Number(params.discountAmount) || 0),
    promoCode: (params.promoCode || '').trim().toUpperCase().slice(0, 30),
    shippingFee: Math.max(0, Number(params.shippingFee) || 0),
    total: Math.max(0, Number(params.total) || 0),
    currency: params.currency,
    status: 'Pending',
    notes: params.notes.trim().slice(0, 400),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const statusPayload: OrderStatusRecord = {
    id: orderNumber,
    orderNumber,
    storeId: params.storeId,
    ownerId: params.ownerId,
    status: 'Pending',
    itemCount: Math.max(1, cleanItems.reduce((sum, i) => sum + i.quantity, 0)),
    total: payload.total,
    currency: params.currency,
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'stores', params.storeId, 'orders', orderId), payload);
    batch.set(doc(db, 'stores', params.storeId, 'orderStatus', orderNumber), statusPayload);
    await batch.commit();
    return payload;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateOrderStatus(
  storeId: string,
  orderId: string,
  status: OrderStatus,
  orderNumber?: string
): Promise<void> {
  const path = `stores/${storeId}/orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'stores', storeId, 'orders', orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
    if (orderNumber) {
      try {
        await updateDoc(doc(db, 'stores', storeId, 'orderStatus', orderNumber), {
          status,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Older orders placed prior to tracking mirror won't block status update
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function lookupOrderStatus(
  storeId: string,
  orderNumberInput: string
): Promise<OrderStatusRecord | null> {
  const normalized = orderNumberInput.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (normalized.length < 3 || normalized.length > 30) return null;
  try {
    const snap = await getDoc(doc(db, 'stores', storeId, 'orderStatus', normalized));
    if (!snap.exists()) return null;
    return snap.data() as OrderStatusRecord;
  } catch {
    return null;
  }
}

// Coupons
export function subscribeToCoupons(
  storeId: string,
  ownerId: string,
  onData: (coupons: CouponData[]) => void
): Unsubscribe {
  const path = `stores/${storeId}/coupons`;
  const q = query(collection(db, 'stores', storeId, 'coupons'), where('ownerId', '==', ownerId));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as CouponData);
      list.sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
      onData(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export async function createOrUpdateCoupon(
  storeId: string,
  ownerId: string,
  input: {
    code: string;
    discountType: 'percent' | 'fixed';
    discountValue: number;
    minOrderAmount: number;
  }
): Promise<void> {
  const cleanCode = input.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 30);
  if (cleanCode.length < 2) {
    throw new Error('Coupon code must be at least 2 alphanumeric characters.');
  }
  const path = `stores/${storeId}/coupons/${cleanCode}`;
  try {
    const ref = doc(db, 'stores', storeId, 'coupons', cleanCode);
    const existing = await getDoc(ref);
    const val = Math.max(0.5, Number(input.discountValue) || 10);
    const clampedVal = input.discountType === 'percent' ? Math.min(90, val) : val;
    const base = {
      id: cleanCode,
      storeId,
      ownerId,
      code: cleanCode,
      discountType: input.discountType,
      discountValue: clampedVal,
      minOrderAmount: Math.max(0, Number(input.minOrderAmount) || 0),
      active: true,
      updatedAt: serverTimestamp(),
    };
    if (existing.exists()) {
      await updateDoc(ref, base);
    } else {
      await setDoc(ref, {
        ...base,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function toggleCouponActive(
  storeId: string,
  couponId: string,
  active: boolean
): Promise<void> {
  const path = `stores/${storeId}/coupons/${couponId}`;
  try {
    await updateDoc(doc(db, 'stores', storeId, 'coupons', couponId), {
      active,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCoupon(storeId: string, couponId: string): Promise<void> {
  const path = `stores/${storeId}/coupons/${couponId}`;
  try {
    await deleteDoc(doc(db, 'stores', storeId, 'coupons', couponId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function lookupCoupon(storeId: string, codeInput: string): Promise<CouponData | null> {
  const clean = codeInput.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (clean.length < 2 || clean.length > 30) return null;
  try {
    const snap = await getDoc(doc(db, 'stores', storeId, 'coupons', clean));
    if (!snap.exists()) return null;
    const data = snap.data() as CouponData;
    return data.active ? data : null;
  } catch {
    return null;
  }
}

// Product Reviews
export function subscribeToStoreReviews(
  storeId: string,
  onData: (reviews: ReviewData[]) => void
): Unsubscribe {
  const path = `stores/${storeId}/reviews`;
  return onSnapshot(
    collection(db, 'stores', storeId, 'reviews'),
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as ReviewData);
      list.sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
      onData(list);
    },
    (err) => {
      // If unauthenticated visitor hits unpublished store, fail gracefully
      console.warn(`Reviews listener skipped (${path}):`, err);
      onData([]);
    }
  );
}

export async function submitProductReview(
  storeId: string,
  input: {
    productId: string;
    authorName: string;
    rating: number;
    title: string;
    comment: string;
  }
): Promise<void> {
  const reviewId = sanitizeId(generateId('rev'));
  const path = `stores/${storeId}/reviews/${reviewId}`;
  try {
    await setDoc(doc(db, 'stores', storeId, 'reviews', reviewId), {
      id: reviewId,
      storeId,
      productId: sanitizeId(input.productId),
      authorName: ensureMinLen(input.authorName, 1, 'Verified Shopper', 80),
      rating: Math.min(5, Math.max(1, Math.round(Number(input.rating) || 5))),
      title: ensureMinLen(input.title, 1, 'Great quality', 120),
      comment: ensureMinLen(input.comment, 2, 'Really happy with this purchase.', 600),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteProductReview(storeId: string, reviewId: string): Promise<void> {
  const path = `stores/${storeId}/reviews/${reviewId}`;
  try {
    await deleteDoc(doc(db, 'stores', storeId, 'reviews', reviewId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Subscribers
export function subscribeToSubscribers(
  storeId: string,
  ownerId: string,
  onData: (subs: SubscriberData[]) => void
): Unsubscribe {
  const path = `stores/${storeId}/subscribers`;
  const q = query(collection(db, 'stores', storeId, 'subscribers'), where('ownerId', '==', ownerId));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as SubscriberData);
      list.sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
      onData(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export async function subscribeToNewsletter(
  storeId: string,
  ownerId: string,
  email: string
): Promise<void> {
  const cleanEmail = email.trim().toLowerCase().slice(0, 160);
  if (cleanEmail.length < 3 || !cleanEmail.includes('@')) {
    throw new Error('Please enter a valid email address.');
  }
  const subId = sanitizeId(generateId('sub'));
  const path = `stores/${storeId}/subscribers/${subId}`;
  try {
    await setDoc(doc(db, 'stores', storeId, 'subscribers', subId), {
      id: subId,
      storeId,
      ownerId,
      email: cleanEmail,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteSubscriber(storeId: string, subscriberId: string): Promise<void> {
  const path = `stores/${storeId}/subscribers/${subscriberId}`;
  try {
    await deleteDoc(doc(db, 'stores', storeId, 'subscribers', subscriberId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Account & Google Email Suspension Monitoring (for signed-in user)
export function subscribeToMySuspension(
  uid: string,
  email: string | null | undefined,
  onData: (suspension: ActiveSuspension | null) => void
): Unsubscribe {
  let userRec: SuspendedUserRecord | null = null;
  let emailRec: SuspendedEmailRecord | null = null;

  const emit = () => {
    if (userRec) {
      onData({
        source: 'account',
        reason: userRec.reason,
        email: userRec.email || email || '',
        suspendedByEmail: userRec.suspendedByEmail,
      });
      return;
    }
    if (emailRec) {
      onData({
        source: 'google',
        reason: emailRec.reason,
        email: emailRec.email,
        suspendedByEmail: emailRec.suspendedByEmail,
      });
      return;
    }
    onData(null);
  };

  const unsubUser = onSnapshot(
    doc(db, 'suspendedUsers', uid),
    (snap) => {
      userRec = snap.exists() ? (snap.data() as SuspendedUserRecord) : null;
      emit();
    },
    (err) => {
      console.warn('Suspension UID listener notice:', err);
    }
  );

  const cleanEmail = (email || '').trim().toLowerCase();
  const emailKey = cleanEmail.length >= 3 ? emailToSuspensionKey(cleanEmail) : '';
  let unsubEmail: Unsubscribe | null = null;
  if (emailKey.length >= 3) {
    unsubEmail = onSnapshot(
      doc(db, 'suspendedEmails', emailKey),
      (snap) => {
        emailRec = snap.exists() ? (snap.data() as SuspendedEmailRecord) : null;
        emit();
      },
      (err) => {
        console.warn('Suspension Google email listener notice:', err);
      }
    );
  }

  return () => {
    unsubUser();
    if (unsubEmail) unsubEmail();
  };
}

// Platform Super Admin Operations
export function subscribeToAllMerchants(
  onData: (merchants: MerchantProfile[]) => void
): Unsubscribe {
  const path = 'merchants';
  return onSnapshot(
    collection(db, 'merchants'),
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as MerchantProfile);
      list.sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
      onData(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export function subscribeToAllStoresForAdmin(
  onData: (stores: StoreData[]) => void
): Unsubscribe {
  const path = 'stores';
  return onSnapshot(
    collection(db, 'stores'),
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as StoreData);
      list.sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
      onData(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export function subscribeToSuspendedUsers(
  onData: (records: SuspendedUserRecord[]) => void
): Unsubscribe {
  const path = 'suspendedUsers';
  return onSnapshot(
    collection(db, 'suspendedUsers'),
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as SuspendedUserRecord);
      list.sort((a, b) => getTimestampMillis(b.updatedAt) - getTimestampMillis(a.updatedAt));
      onData(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export function subscribeToSuspendedEmails(
  onData: (records: SuspendedEmailRecord[]) => void
): Unsubscribe {
  const path = 'suspendedEmails';
  return onSnapshot(
    collection(db, 'suspendedEmails'),
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as SuspendedEmailRecord);
      list.sort((a, b) => getTimestampMillis(b.updatedAt) - getTimestampMillis(a.updatedAt));
      onData(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export async function suspendAccountOrGoogleEmail(params: {
  targetUid?: string;
  targetEmail?: string;
  reason: string;
  adminUid: string;
  adminEmail: string;
  pauseOwnedStores?: boolean;
}): Promise<void> {
  const cleanReason = ensureMinLen(
    params.reason,
    1,
    'Suspended by platform administrator.',
    300
  );
  const cleanAdminEmail = ensureMinLen(params.adminEmail, 3, PLATFORM_ADMIN_EMAIL, 160);
  const cleanTargetEmail = (params.targetEmail || '').trim().toLowerCase().slice(0, 160);
  const cleanTargetUid = (params.targetUid || '').trim().slice(0, 128);

  if (cleanTargetUid && cleanTargetUid === params.adminUid) {
    throw new Error('You cannot suspend your own active platform admin account.');
  }
  if (cleanTargetEmail && cleanTargetEmail === PLATFORM_ADMIN_EMAIL) {
    throw new Error('The primary platform admin Google account cannot be suspended.');
  }
  if (!cleanTargetUid && !cleanTargetEmail) {
    throw new Error('Provide an account UID or Google email to suspend.');
  }
  if (cleanTargetEmail && (cleanTargetEmail.length < 3 || !cleanTargetEmail.includes('@'))) {
    throw new Error('Enter a valid Google account email address.');
  }

  try {
    if (cleanTargetUid) {
      const uidRef = doc(db, 'suspendedUsers', cleanTargetUid);
      const existingUid = await getDoc(uidRef);
      const uidPayload = {
        uid: cleanTargetUid,
        email: cleanTargetEmail,
        reason: cleanReason,
        suspendedBy: params.adminUid,
        suspendedByEmail: cleanAdminEmail,
        updatedAt: serverTimestamp(),
      };
      if (existingUid.exists()) {
        await updateDoc(uidRef, {
          email: uidPayload.email,
          reason: uidPayload.reason,
          suspendedBy: uidPayload.suspendedBy,
          suspendedByEmail: uidPayload.suspendedByEmail,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(uidRef, {
          ...uidPayload,
          createdAt: serverTimestamp(),
        });
      }
    }

    if (cleanTargetEmail) {
      const emailKey = emailToSuspensionKey(cleanTargetEmail);
      const emailRef = doc(db, 'suspendedEmails', emailKey);
      const existingEmail = await getDoc(emailRef);
      if (existingEmail.exists()) {
        await updateDoc(emailRef, {
          reason: cleanReason,
          suspendedBy: params.adminUid,
          suspendedByEmail: cleanAdminEmail,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(emailRef, {
          id: emailKey,
          email: cleanTargetEmail,
          reason: cleanReason,
          suspendedBy: params.adminUid,
          suspendedByEmail: cleanAdminEmail,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    if (params.pauseOwnedStores && cleanTargetUid) {
      const storeSnap = await getDocs(
        query(collection(db, 'stores'), where('ownerId', '==', cleanTargetUid))
      );
      if (!storeSnap.empty) {
        const batch = writeBatch(db);
        storeSnap.docs.forEach((storeDoc) => {
          batch.update(storeDoc.ref, {
            published: false,
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
      }
    }
  } catch (err) {
    if (
      err instanceof Error &&
      !err.message.includes('Firebase') &&
      !err.message.includes('Missing or insufficient')
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, 'suspendedUsers');
  }
}

export async function unsuspendAccount(params: {
  uid?: string;
  emails?: string[];
  emailKey?: string;
}): Promise<void> {
  try {
    if (params.uid) {
      await deleteDoc(doc(db, 'suspendedUsers', params.uid));
    }
    if (params.emailKey) {
      await deleteDoc(doc(db, 'suspendedEmails', params.emailKey));
    }
    if (params.emails && params.emails.length > 0) {
      const uniqueKeys = Array.from(
        new Set(
          params.emails
            .map((e) => e.trim().toLowerCase())
            .filter((e) => e.length >= 3 && e.includes('@'))
            .map((e) => emailToSuspensionKey(e))
        )
      );
      await Promise.all(uniqueKeys.map((k) => deleteDoc(doc(db, 'suspendedEmails', k))));
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, 'suspendedUsers');
  }
}

export async function adminSetStorePublished(
  storeId: string,
  published: boolean
): Promise<void> {
  const path = `stores/${storeId}`;
  try {
    await updateDoc(doc(db, 'stores', storeId), {
      published,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchMerchantOrdersForPhoneLookup(
  ownerId: string,
  knownStoreIds: string[] = []
): Promise<OrderData[]> {
  if (!auth.currentUser || auth.currentUser.uid !== ownerId) {
    return [];
  }

  let targetStoreIds = Array.from(new Set(knownStoreIds.filter(Boolean))).slice(0, 20);
  if (targetStoreIds.length === 0) {
    const storesPath = 'stores';
    try {
      const storeSnap = await getDocs(
        query(collection(db, 'stores'), where('ownerId', '==', ownerId), limit(20))
      );
      targetStoreIds = storeSnap.docs.map((d) => d.id);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, storesPath);
    }
  }

  if (targetStoreIds.length === 0) return [];

  const perStoreResults = await Promise.all(
    targetStoreIds.map(async (sId) => {
      const path = `stores/${sId}/orders`;
      try {
        const snap = await getDocs(
          query(
            collection(db, 'stores', sId, 'orders'),
            where('ownerId', '==', ownerId),
            limit(150)
          )
        );
        return snap.docs.map((d) => d.data() as OrderData);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, path);
      }
    })
  );

  const combined = perStoreResults.flat();
  combined.sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
  return combined;
}

