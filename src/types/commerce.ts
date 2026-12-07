export type CurrencyCode =
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'CAD'
  | 'AUD'
  | 'JPY'
  | 'INR'
  | 'BDT'
  | 'AED'
  | 'SGD';

export type StylePreset =
  | 'Minimal Luxe'
  | 'Obsidian Noir'
  | 'Nordic Studio'
  | 'Cyber Tech'
  | 'Warm Organic'
  | 'Matcha Kyoto'
  | 'Street Bold'
  | 'Velvet Crimson'
  | 'Cobalt Bauhaus'
  | 'Desert Terracotta'
  | 'Aurora Glass'
  | 'Pastel Boutique';

export type StoreFontPair =
  | 'Couture'
  | 'Editorial'
  | 'Organic'
  | 'Tech'
  | 'Brutalist'
  | 'Modern'
  | 'Geometric'
  | 'Monograph';

export type HeroLayout = 'Split' | 'Cinematic' | 'Minimal' | 'Lookbook' | 'Showcase';

export type StoreArchitecture =
  | 'AtelierEditorial'
  | 'TechBlueprint'
  | 'StreetMagazine'
  | 'OrganicJournal'
  | 'BoutiqueGallery';

export type OrderStatus =
  | 'Pending'
  | 'Processing'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export type PaymentMethod = 'Card' | 'Cash on Delivery' | 'Express Checkout';

export interface StoreFeatures {
  freeShippingBar: boolean;
  flashSaleBanner: boolean;
  expressCheckout: boolean;
  whatsappSupport: boolean;
}

export interface MerchantProfile {
  uid: string;
  ownerName: string;
  businessEmail: string;
  googleEmail?: string;
  whatsappPhone: string;
  country: string;
  defaultCurrency: CurrencyCode;
  primaryNiche: string;
  onboardingCompleted: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SuspendedUserRecord {
  uid: string;
  email: string;
  reason: string;
  suspendedBy: string;
  suspendedByEmail: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SuspendedEmailRecord {
  id: string;
  email: string;
  reason: string;
  suspendedBy: string;
  suspendedByEmail: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ActiveSuspension {
  source: 'account' | 'google';
  reason: string;
  email: string;
  suspendedByEmail: string;
}

export interface StoreData {
  id: string;
  slug: string;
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
  customDomain: string;
  published: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProductData {
  id: string;
  storeId: string;
  ownerId: string;
  name: string;
  description: string;
  imageUrl: string;
  price: number;
  compareAtPrice: number;
  stock: number;
  sku: string;
  category: string;
  variants?: string;
  active: boolean;
  featured: boolean;
  badgeText: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  imageUrl?: string;
  sku?: string;
}

export interface OrderData {
  id: string;
  orderNumber: string;
  storeId: string;
  ownerId: string;
  customerUid?: string;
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
  currency: CurrencyCode;
  status: OrderStatus;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CouponData {
  id: string;
  storeId: string;
  ownerId: string;
  code: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  minOrderAmount: number;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReviewData {
  id: string;
  storeId: string;
  productId: string;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  createdAt?: unknown;
}

export interface SubscriberData {
  id: string;
  storeId: string;
  ownerId: string;
  email: string;
  createdAt?: unknown;
}

export interface OrderStatusRecord {
  id: string;
  orderNumber: string;
  storeId: string;
  ownerId: string;
  status: OrderStatus;
  itemCount: number;
  total: number;
  currency: CurrencyCode;
  updatedAt?: unknown;
}

export interface GeneratedStorePayload {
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
}
