export type UserRole = 'admin' | 'merchant' | 'affiliate' | 'pending';
export type AccountStatus = 'active' | 'pending' | 'suspended' | 'rejected';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
export type ProductStatus = 'pending_review' | 'approved' | 'rejected' | 'hidden';
export type ShippingMode = 'merchant' | 'platform';
export type PaymentMethod = 'cod' | 'electronic';
export type PaymentStatus = 'unpaid' | 'pending' | 'paid' | 'refunded';
export type PaymentRecordStatus = 'pending' | 'collected' | 'verified' | 'refunded';
export type PayoutMethod = 'mobile_wallet' | 'bank_transfer' | 'other';

export type OrderStatus =
  | 'New'
  | 'Pending Confirmation'
  | 'Confirmed'
  | 'Processing'
  | 'Shipped'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled'
  | 'Returned';

export type ShipmentStatus =
  | 'pending'
  | 'preparing'
  | 'shipped'
  | 'out_for_delivery'
  | 'delivered'
  | 'returned'
  | 'cancelled';

export type CommissionStatus =
  | 'pending'
  | 'under_review'
  | 'available'
  | 'withdrawn'
  | 'rejected';

export type WithdrawalStatus =
  | 'new'
  | 'under_review'
  | 'approved'
  | 'transferring'
  | 'completed'
  | 'rejected';

export interface FirestoreTimestampLike {
  toDate?: () => Date;
  toMillis?: () => number;
  seconds?: number;
}

export interface PlatformUser {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  role?: UserRole;
  accountStatus?: AccountStatus;
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
}

export interface Merchant {
  id: string;
  ownerUid: string;
  businessName: string;
  activityType: string;
  ownerName: string;
  phone: string;
  email: string;
  governorate: string;
  address: string;
  commercialReg?: string;
  taxId?: string;
  payoutMethod?: PayoutMethod;
  payoutDetails?: string;
  platformFeePercent?: number;
  status: ApprovalStatus;
  rejectionReason?: string;
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
}

export interface Affiliate {
  id: string;
  userUid: string;
  fullName: string;
  phone: string;
  email: string;
  governorate: string;
  marketingChannels: string;
  experienceNote?: string;
  payoutMethod?: PayoutMethod;
  payoutDetails?: string;
  status: ApprovalStatus;
  rejectionReason?: string;
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
}

export interface MvProduct {
  id: string;
  merchantId: string;
  merchantUid: string;
  merchantName: string;
  nameAr: string;
  descriptionAr: string;
  category: string;
  basePrice: number;
  salePrice: number;
  suggestedCommission: number;
  affiliateCommission: number;
  platformFee: number;
  merchantNet: number;
  minSalePrice?: number;
  maxCommission?: number;
  platformFeeType?: 'fixed' | 'percent';
  platformFeeValue?: number;
  allowAffiliateCustomPrice?: boolean;
  stock: number;
  weightDimensions?: string;
  shippingMode: ShippingMode;
  shippingCost: number;
  returnPolicyAr?: string;
  specsAr?: string;
  marketingCopyAr?: string;
  imageUrl?: string;
  extraImageUrls?: string[];
  videoUrl?: string;
  sku?: string;
  status: ProductStatus;
  isActive: boolean;
  rejectionReason?: string;
  supplierId?: string;
  supplierName?: string;
  externalProductId?: string;
  lastSyncedAt?: string;
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
}

export interface ProductMedia {
  id: string;
  productId: string;
  merchantId: string;
  merchantUid: string;
  mediaType: 'image' | 'video' | 'ad_copy';
  title: string;
  url: string;
  textContent: string;
  sortOrder: number;
  createdAt?: FirestoreTimestampLike;
}

export interface OrderStatusHistoryItem {
  status: OrderStatus;
  note: string;
  actorUid: string;
  actorRole: 'admin' | 'merchant' | 'affiliate';
  at: string;
}

export interface MvOrder {
  id: string;
  orderNumber: string;
  productId: string;
  productName: string;
  merchantId: string;
  merchantUid: string;
  merchantName: string;
  affiliateUid: string;
  affiliateName: string;
  quantity: number;
  unitPriceSnapshot: number;
  affiliateCommissionPerUnitSnapshot: number;
  platformFeePerUnitSnapshot: number;
  merchantNetPerUnitSnapshot: number;
  customPriceApplied?: boolean;
  subtotal: number;
  shippingCost: number;
  totalAmount: number;
  totalAffiliateCommission: number;
  totalPlatformFee: number;
  totalMerchantNet: number;
  customerName: string;
  customerPhone: string;
  customerAltPhone?: string;
  governorate: string;
  city: string;
  address: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  shippingMode: ShippingMode;
  courierName?: string;
  trackingNumber?: string;
  deliveryProofUrl?: string;
  notes?: string;
  cancelReason?: string;
  supplierId?: string;
  supplierName?: string;
  supplierCostPerUnitSnapshot?: number;
  supplierCostSnapshot?: number;
  supplierOrderNumber?: string;
  supplierDispatchStatus?: 'not_sent' | 'sent' | 'confirmed' | 'failed';
  supplierDispatchedAt?: string;
  supplierDispatchNote?: string;
  status: OrderStatus;
  statusHistory: OrderStatusHistoryItem[];
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
}

export interface Commission {
  id: string;
  orderId: string;
  orderNumber: string;
  affiliateUid: string;
  merchantId: string;
  merchantUid: string;
  productId: string;
  amount: number;
  platformFee: number;
  merchantNet: number;
  status: CommissionStatus;
  reason: string;
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
}

export interface Shipment {
  id: string;
  orderId: string;
  orderNumber: string;
  merchantId: string;
  merchantUid: string;
  affiliateUid: string;
  shippingMode: ShippingMode;
  responsibleParty: ShippingMode;
  courierName: string;
  trackingNumber: string;
  shippingCost: number;
  deliveryProofUrl?: string;
  status: ShipmentStatus;
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  merchantId: string;
  merchantUid: string;
  affiliateUid: string;
  amount: number;
  method: PaymentMethod;
  status: PaymentRecordStatus;
  reference: string;
  collectedBy: string;
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
}

export interface Withdrawal {
  id: string;
  affiliateUid: string;
  affiliateName: string;
  amount: number;
  method: PayoutMethod;
  beneficiaryName: string;
  accountDetails: string;
  status: WithdrawalStatus;
  commissionIds: string[];
  transferReference?: string;
  adminNote?: string;
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
}

export interface WithdrawalLock {
  id: string;
  commissionId: string;
  withdrawalId: string;
  affiliateUid: string;
  createdAt?: FirestoreTimestampLike;
}

export interface Settlement {
  id: string;
  partyType: 'merchant' | 'affiliate' | 'supplier';
  partyId: string;
  partyUid: string;
  partyName: string;
  grossSales: number;
  affiliateCommissions: number;
  platformFees: number;
  shippingDeductions: number;
  netAmount: number;
  reference: string;
  note: string;
  status: 'pending' | 'paid';
  createdByUid: string;
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
}

export interface PlatformNotification {
  id: string;
  recipientUid: string;
  titleAr: string;
  messageAr: string;
  type: 'approval' | 'order' | 'product' | 'commission' | 'withdrawal' | 'system';
  relatedId: string;
  isRead: boolean;
  createdAt?: FirestoreTimestampLike;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorRole: 'admin' | 'merchant' | 'affiliate';
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt?: FirestoreTimestampLike;
}

export interface PlatformConfig {
  minWithdrawalAmount: number;
  defaultPlatformFeePercent: number;
  defaultShippingCost: number;
  withdrawalMethodsLabel: string;
  supportPhone: string;
  supportEmail: string;
  updatedAt?: FirestoreTimestampLike;
}

export type BannerPlacement = 'hero' | 'section';

export type HomepageSectionKey =
  | 'hero'
  | 'pillars'
  | 'commission_example'
  | 'how_it_works'
  | 'sections'
  | 'featured_products'
  | 'bestsellers'
  | 'newest'
  | 'testimonials'
  | 'role_split';

export interface PlatformBanner {
  id: string;
  placement: BannerPlacement;
  sectionSlug: string;
  titleAr: string;
  descriptionAr: string;
  desktopImageUrl: string;
  mobileImageUrl: string;
  storagePathDesktop?: string;
  storagePathMobile?: string;
  ctaText: string;
  ctaLink: string;
  sortOrder: number;
  isActive: boolean;
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
}

export interface PlatformHomepageConfig {
  sectionOrder: HomepageSectionKey[];
  visibility: Record<string, boolean>;
  featuredProductIds: string[];
  bestsellerProductIds: string[];
  newestProductIds: string[];
  hiddenProductIds: string[];
  updatedAt?: FirestoreTimestampLike;
}

export type ReferralStatus = 'pending' | 'active' | 'qualified' | 'rewarded' | 'rejected';
export type ReferralRewardType = 'fixed' | 'percent';
export type SupportTicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export interface AffiliateSavedProduct {
  id: string;
  affiliateUid: string;
  productId: string;
  createdAt?: FirestoreTimestampLike;
}

export interface AffiliateLink {
  id: string;
  affiliateUid: string;
  productId: string;
  productName: string;
  merchantName: string;
  code: string;
  clicksCount: number;
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
}

export interface AffiliateReferral {
  id: string;
  referrerUid: string;
  referrerCode: string;
  referredUid: string;
  referredName: string;
  status: ReferralStatus;
  rewardAmount: number;
  conditionNote: string;
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
}

export interface ReferralConfig {
  isEnabled: boolean;
  rewardType: ReferralRewardType;
  rewardValue: number;
  minQualifiedOrders: number;
  conditionTextAr: string;
  updatedAt?: FirestoreTimestampLike;
}

export interface SupportTicket {
  id: string;
  userUid: string;
  userName: string;
  userEmail: string;
  userRole: 'affiliate' | 'merchant';
  subject: string;
  category: string;
  message: string;
  status: SupportTicketStatus;
  adminReply: string;
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
}

export interface PlatformTestimonial {
  id: string;
  authorUid: string;
  authorName: string;
  authorRole: 'merchant' | 'affiliate';
  businessOrChannel: string;
  governorate: string;
  rating: number;
  quoteAr: string;
  outcomeMetric: string;
  sortOrder: number;
  isActive: boolean;
  isVerifiedPartner: boolean;
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
}

