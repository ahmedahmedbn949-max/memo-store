export type OrderStatus =
  | 'new'
  | 'confirming'
  | 'confirmed'
  | 'preparing'
  | 'awaiting_payment'
  | 'payment_submitted'
  | 'payment_verified'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type PaymentMethod =
  | 'cash_on_delivery'
  | 'vodafone_cash'
  | 'instapay'
  | 'e_wallet'
  | 'manual_transfer';

export const SCHEMA_LIMITS = {
  ID_MAX: 128,
  SLUG_MAX: 140,
  NAME_MAX: 140,
  SHORT_DESC_MAX: 300,
  FULL_DESC_MAX: 4000,
  IMAGE_URL_MAX: 300000,
  PHONE_MAX: 20,
  EMAIL_MAX: 160,
  COUPON_MAX: 32,
  PAYMENT_REF_MAX: 120,
  ADMIN_NOTE_MAX: 500,
  REVIEW_COMMENT_MAX: 800,
  ORDER_ITEMS_MAX: 10,
  FEATURES_MAX: 12,
  GATEWAY_NAME_MAX: 80,
  GATEWAY_ACCOUNT_MAX: 120,
  GATEWAY_INSTRUCTIONS_MAX: 400,
  SHIPPING_GOV_MAX: 80,
  SHIPPING_CITY_MAX: 100,
  SHIPPING_ADDRESS_MAX: 300,
  SHIPPING_NOTES_MAX: 300,
  COURIER_NAME_MAX: 100,
  TRACKING_NUMBER_MAX: 100,
  PRODUCT_IMAGES_MAX: 6,
  SPECS_MAX: 20,
  VARIANTS_MAX: 4,
  SHIPPING_ZONE_NAME_MAX: 80,
  SHIPPING_ETA_MAX: 60,
} as const;

export const ID_REGEX = /^[a-zA-Z0-9_-]+$/;
export const SLUG_REGEX = /^[a-z0-9-]+$/;
export const COUPON_REGEX = /^[A-Z0-9_-]+$/;
export const EGYPT_PHONE_REGEX = /^(\+?20)?0?1[0125][0-9]{8}$/;

export interface Category {
  id: string;
  nameAr: string;
  nameEn: string;
  slug: string;
  descriptionAr: string;
  imageUrl: string;
  subcategories?: string[];
  sortOrder: number;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProductSpec {
  label: string;
  value: string;
}

export interface ProductVariant {
  name: string;
  options: string[];
}

export interface Product {
  id: string;
  nameAr: string;
  nameEn: string;
  slug: string;
  shortDescAr: string;
  fullDescAr: string;
  categoryId: string;
  subcategory?: string;
  durationLabel: string;
  originalPrice: number;
  discountedPrice: number;
  costPrice?: number;
  stockCount: number;
  inStock: boolean;
  isFeatured: boolean;
  isBestSeller: boolean;
  imageUrl: string;
  images?: string[];
  logoKey: string;
  features: string[];
  specs?: ProductSpec[];
  variants?: ProductVariant[];
  deliveryNoteAr: string;
  salesCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WishlistItem {
  productId: string;
  userId: string;
  addedAt?: unknown;
}

export interface UserNotification {
  id: string;
  userId: string;
  orderId: string;
  orderNumber: string;
  titleAr: string;
  messageAr: string;
  isRead: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Coupon {
  code: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  minOrderAmount: number;
  maxUses: number;
  usedCount: number;
  isActive: boolean;
  expiresAt: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderItem {
  productId: string;
  nameAr: string;
  durationLabel: string;
  unitPrice: number;
  quantity: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingGovernorate?: string;
  shippingCity?: string;
  shippingAddress?: string;
  shippingNotes?: string;
  shippingCost?: number;
  courierName?: string;
  trackingNumber?: string;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  couponCode: string;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentWalletNumber: string;
  paymentReference: string;
  ebookDeliveryMethod?: 'account_library' | 'whatsapp_and_library';
  status: OrderStatus;
  adminNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderPaymentProof {
  id: string;
  orderId: string;
  userId: string;
  imageDataUrl: string;
  referenceText: string;
  walletNumber: string;
  createdAt?: unknown;
}

export interface OrderDelivery {
  id: string;
  orderId: string;
  activationTitleAr: string;
  accountEmailOrKey: string;
  accountPasswordOrCode: string;
  instructionsAr: string;
  deliveredByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  authorName: string;
  rating: number;
  commentAr: string;
  isApproved: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Banner {
  id: string;
  titleAr: string;
  subtitleAr: string;
  ctaTextAr: string;
  targetUrl: string;
  imageUrl: string;
  isActive: boolean;
  sortOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FaqItem {
  id: string;
  questionAr: string;
  answerAr: string;
  sortOrder: number;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StoreSettings {
  storeName: string;
  announcementAr: string;
  showAnnouncement: boolean;
  vodafoneCashNumber: string;
  instaPayHandle: string;
  otherWalletsInfo: string;
  whatsappNumber: string;
  supportEmail: string;
  facebookUrl: string;
  instagramUrl: string;
  tiktokUrl: string;
  gaMeasurementId: string;
  metaPixelId: string;
  updatedAt?: unknown;
}

export interface ContactMessage {
  id: string;
  userId: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  status: 'new' | 'replied' | 'closed';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  productId: string;
  quantity: number;
  selectedOption?: string;
}

export interface ShippingZone {
  id: string;
  nameAr: string;
  regionAr: string;
  shippingCost: number;
  etaDays: string;
  isActive: boolean;
  sortOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ShippingConfig {
  freeShippingEnabled: boolean;
  freeShippingThreshold: number;
  defaultShippingCost: number;
  notesAr: string;
  updatedAt?: unknown;
}

export interface PaymentGateway {
  id: string;
  nameAr: string;
  providerType: PaymentMethod;
  accountLabelAr: string;
  accountValue: string;
  instructionsAr: string;
  isActive: boolean;
  sortOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WhatsAppNumberItem {
  id: string;
  labelAr: string;
  phoneNumber: string;
  departmentAr: string;
  isActive: boolean;
  sortOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type HomepageSectionKey =
  | 'categories'
  | 'bestsellers'
  | 'newest'
  | 'offers'
  | 'ebooks'
  | 'whyUs'
  | 'reviews'
  | 'faqs';

export interface HomepageConfig {
  heroEyebrowAr: string;
  heroTitleAr: string;
  heroSubtitleAr: string;
  heroPrimaryCtaAr: string;
  heroPrimaryCtaUrl: string;
  heroSecondaryCtaAr: string;
  heroSecondaryCtaUrl: string;
  heroImageUrl: string;
  showHeroSection: boolean;
  showPromoBanners: boolean;
  showCategoriesSection: boolean;
  categoriesTitleAr: string;
  categoriesSubtitleAr: string;
  showProductsSection: boolean;
  productsTitleAr: string;
  productsSubtitleAr: string;
  showBestSellersSection?: boolean;
  showNewestSection?: boolean;
  showOffersSection?: boolean;
  showEbooksSection?: boolean;
  sectionOrder?: HomepageSectionKey[];
  showWhyUsSection: boolean;
  showReviewsSection: boolean;
  showFaqsSection: boolean;
  showContactCtaSection: boolean;
  contactCtaTitleAr: string;
  contactCtaSubtitleAr: string;
  updatedAt?: unknown;
}

export const EBOOK_LIMITS = {
  PDF_STORAGE_MAX_BYTES: 50 * 1024 * 1024, // 50 MB via Firebase Storage
  PDF_VAULT_MAX_BYTES: 8 * 1024 * 1024, // 8 MB via Protected Firestore Vault fallback
  VAULT_CHUNK_CHAR_SIZE: 560000, // ~560KB base64 chars per Firestore document (well below 1MB)
} as const;

export interface Ebook {
  id: string;
  title: string;
  description: string;
  author: string;
  category: string;
  pageCount?: number;
  price: number;
  discountPrice: number;
  coverImageUrl: string;
  isPublished: boolean;
  hasPdf: boolean;
  pdfFileName: string;
  pdfFileSizeBytes: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type EbookStorageBackend = 'firebase_storage' | 'firestore_vault';

export interface EbookPrivateFile {
  ebookId: string;
  storageBackend: EbookStorageBackend;
  storagePath: string;
  fileName: string;
  mimeType: 'application/pdf';
  fileSizeBytes: number;
  chunkCount: number;
  uploadedByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EbookFileChunk {
  ebookId: string;
  chunkIndex: number;
  dataBase64: string;
  updatedAt?: unknown;
}

export interface LibraryEntitlement {
  ebookId: string;
  userId: string;
  orderId: string;
  orderNumber: string;
  grantedByUid: string;
  grantedAt?: unknown;
}


