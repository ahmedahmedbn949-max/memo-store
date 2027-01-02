import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type WriteBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { deleteBannerStorageObject, sanitizeBannerLink } from './bannerStorage';
import { BRAND_IMAGES, ORDER_TO_SHIPMENT_STATUS } from './constants';
import { calculatePricingBreakdown, resolveProductPricing, roundMoney } from './ledger';
import type {
  Affiliate,
  ApprovalStatus,
  BannerPlacement,
  Commission,
  CommissionStatus,
  HomepageSectionKey,
  Merchant,
  MvOrder,
  MvProduct,
  OrderStatus,
  OrderStatusHistoryItem,
  PaymentMethod,
  PaymentRecordStatus,
  PayoutMethod,
  AffiliateLink,
  AffiliateReferral,
  PlatformConfig,
  PlatformBanner,
  PlatformHomepageConfig,
  PlatformTestimonial,
  ProductStatus,
  ReferralConfig,
  ReferralStatus,
  ShippingMode,
  SupportTicket,
  SupportTicketStatus,
  Withdrawal,
  WithdrawalStatus,
} from './types';

function clamp(val: string | undefined, max: number): string {
  return (val || '').trim().slice(0, max);
}

function makeOrderNumber(): string {
  const now = new Date();
  const y = String(now.getFullYear()).slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rnd = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `MS-${y}${m}${d}-${rnd}`;
}

function appendNotification(
  batch: WriteBatch,
  recipientUid: string,
  titleAr: string,
  messageAr: string,
  type: 'approval' | 'order' | 'product' | 'commission' | 'withdrawal' | 'system',
  relatedId: string
) {
  const ref = doc(collection(db, 'notifications'));
  batch.set(ref, {
    recipientUid,
    titleAr: clamp(titleAr, 140),
    messageAr: clamp(messageAr, 500),
    type,
    relatedId: clamp(relatedId, 128),
    isRead: false,
    createdAt: serverTimestamp(),
  });
}

function appendAuditLog(
  batch: WriteBatch,
  actorUid: string,
  actorEmail: string,
  actorRole: 'admin' | 'merchant' | 'affiliate',
  action: string,
  targetType: string,
  targetId: string,
  details: string
) {
  const ref = doc(collection(db, 'audit_logs'));
  batch.set(ref, {
    actorUid,
    actorEmail: clamp(actorEmail || 'unknown@local', 160),
    actorRole,
    action: clamp(action, 120),
    targetType: clamp(targetType, 60),
    targetId: clamp(targetId, 128),
    details: clamp(details, 600),
    createdAt: serverTimestamp(),
  });
}

export async function submitMerchantApplication(params: {
  uid: string;
  email: string;
  businessName: string;
  activityType: string;
  ownerName: string;
  phone: string;
  governorate: string;
  address: string;
  commercialReg?: string;
  taxId?: string;
  payoutMethod: PayoutMethod;
  payoutDetails: string;
  isUpdate?: boolean;
}) {
  const ref = doc(db, 'merchants', params.uid);
  const payload: Record<string, unknown> = {
    businessName: clamp(params.businessName, 120),
    activityType: clamp(params.activityType, 80),
    ownerName: clamp(params.ownerName, 100),
    phone: clamp(params.phone, 25),
    governorate: clamp(params.governorate, 60),
    address: clamp(params.address, 300),
    payoutMethod: params.payoutMethod,
    payoutDetails: clamp(params.payoutDetails, 240),
    updatedAt: serverTimestamp(),
  };
  if (params.commercialReg?.trim()) payload.commercialReg = clamp(params.commercialReg, 80);
  if (params.taxId?.trim()) payload.taxId = clamp(params.taxId, 80);

  try {
    if (params.isUpdate) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ...payload,
        id: params.uid,
        ownerUid: params.uid,
        email: clamp(params.email, 160),
        status: 'pending',
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `merchants/${params.uid}`);
  }
}

export async function submitAffiliateApplication(params: {
  uid: string;
  email: string;
  fullName: string;
  phone: string;
  governorate: string;
  marketingChannels: string;
  experienceNote?: string;
  payoutMethod: PayoutMethod;
  payoutDetails: string;
  isUpdate?: boolean;
}) {
  const ref = doc(db, 'affiliates', params.uid);
  const payload: Record<string, unknown> = {
    fullName: clamp(params.fullName, 100),
    phone: clamp(params.phone, 25),
    governorate: clamp(params.governorate, 60),
    marketingChannels: clamp(params.marketingChannels, 300),
    payoutMethod: params.payoutMethod,
    payoutDetails: clamp(params.payoutDetails, 240),
    updatedAt: serverTimestamp(),
  };
  if (params.experienceNote?.trim()) payload.experienceNote = clamp(params.experienceNote, 500);

  try {
    if (params.isUpdate) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ...payload,
        id: params.uid,
        userUid: params.uid,
        email: clamp(params.email, 160),
        status: 'pending',
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `affiliates/${params.uid}`);
  }
}

export async function adminUpdateMerchantStatus(params: {
  merchant: Merchant;
  status: ApprovalStatus;
  platformFeePercent?: number;
  rejectionReason?: string;
  adminUid: string;
  adminEmail: string;
}) {
  const batch = writeBatch(db);
  const merchantRef = doc(db, 'merchants', params.merchant.id);
  const updateData: Record<string, unknown> = {
    status: params.status,
    updatedAt: serverTimestamp(),
  };
  if (typeof params.platformFeePercent === 'number' && Number.isFinite(params.platformFeePercent)) {
    updateData.platformFeePercent = Math.min(50, Math.max(0, roundMoney(params.platformFeePercent)));
  }
  if (params.rejectionReason !== undefined) {
    updateData.rejectionReason = clamp(params.rejectionReason, 400);
  }
  batch.update(merchantRef, updateData);

  const labelMap: Record<ApprovalStatus, string> = {
    approved: 'تم اعتماد حساب التاجر بنجاح — يمكنك الآن إضافة منتجاتك.',
    rejected: `تم رفض طلب التاجر.${params.rejectionReason ? ` السبب: ${params.rejectionReason}` : ''}`,
    suspended: 'تم إيقاف حساب التاجر مؤقتاً من قبل الإدارة.',
    pending: 'تم إعادة حساب التاجر إلى حالة المراجعة.',
  };

  appendNotification(
    batch,
    params.merchant.ownerUid,
    'تحديث حالة حساب التاجر',
    labelMap[params.status],
    'approval',
    params.merchant.id
  );
  appendAuditLog(
    batch,
    params.adminUid,
    params.adminEmail,
    'admin',
    `merchant_status_${params.status}`,
    'merchant',
    params.merchant.id,
    `تغيير حالة التاجر ${params.merchant.businessName} إلى ${params.status}`
  );

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `merchants/${params.merchant.id}`);
  }
}

function buildValidMerchantId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `mer-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export async function adminCreateMerchant(params: {
  ownerUid?: string;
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
  adminUid: string;
  adminEmail: string;
}): Promise<string> {
  const merchantId = buildValidMerchantId();
  const cleanOwnerUid = (params.ownerUid || '').trim();
  const safeOwnerUid = /^[a-zA-Z0-9_-]{1,128}$/.test(cleanOwnerUid) ? cleanOwnerUid : merchantId;

  const payload: Record<string, unknown> = {
    id: merchantId,
    ownerUid: safeOwnerUid,
    businessName: clamp(params.businessName, 120),
    activityType: clamp(params.activityType, 80),
    ownerName: clamp(params.ownerName, 100),
    phone: clamp(params.phone, 25),
    email: clamp(params.email, 160),
    governorate: clamp(params.governorate, 60),
    address: clamp(params.address, 300),
    status: params.status,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.commercialReg?.trim()) payload.commercialReg = clamp(params.commercialReg, 80);
  if (params.taxId?.trim()) payload.taxId = clamp(params.taxId, 80);
  if (params.payoutMethod) payload.payoutMethod = params.payoutMethod;
  if (params.payoutDetails?.trim()) payload.payoutDetails = clamp(params.payoutDetails, 240);
  if (typeof params.platformFeePercent === 'number' && Number.isFinite(params.platformFeePercent)) {
    payload.platformFeePercent = Math.min(50, Math.max(0, roundMoney(params.platformFeePercent)));
  }
  if (params.rejectionReason?.trim()) payload.rejectionReason = clamp(params.rejectionReason, 400);

  const batch = writeBatch(db);
  batch.set(doc(db, 'merchants', merchantId), payload);
  appendAuditLog(
    batch,
    params.adminUid,
    params.adminEmail,
    'admin',
    'merchant_create',
    'merchant',
    merchantId,
    `إضافة مورد جديد: ${clamp(params.businessName, 120)}`
  );

  try {
    await batch.commit();
    return merchantId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `merchants/${merchantId}`);
  }
}

export async function adminUpdateMerchantDetails(params: {
  merchant: Merchant;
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
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  const payload: Record<string, unknown> = {
    businessName: clamp(params.businessName, 120),
    activityType: clamp(params.activityType, 80),
    ownerName: clamp(params.ownerName, 100),
    phone: clamp(params.phone, 25),
    email: clamp(params.email, 160),
    governorate: clamp(params.governorate, 60),
    address: clamp(params.address, 300),
    status: params.status,
    updatedAt: serverTimestamp(),
  };

  if (params.commercialReg !== undefined) {
    payload.commercialReg = clamp(params.commercialReg, 80);
  }
  if (params.taxId !== undefined) {
    payload.taxId = clamp(params.taxId, 80);
  }
  if (params.payoutMethod) {
    payload.payoutMethod = params.payoutMethod;
  }
  if (params.payoutDetails !== undefined) {
    payload.payoutDetails = clamp(params.payoutDetails, 240);
  }
  if (typeof params.platformFeePercent === 'number' && Number.isFinite(params.platformFeePercent)) {
    payload.platformFeePercent = Math.min(50, Math.max(0, roundMoney(params.platformFeePercent)));
  }
  if (params.rejectionReason !== undefined) {
    payload.rejectionReason = clamp(params.rejectionReason, 400);
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'merchants', params.merchant.id), payload);
  appendAuditLog(
    batch,
    params.adminUid,
    params.adminEmail,
    'admin',
    'merchant_update',
    'merchant',
    params.merchant.id,
    `تعديل بيانات المورد: ${clamp(params.businessName, 120)}`
  );

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `merchants/${params.merchant.id}`);
  }
}

export async function adminDeleteMerchant(params: {
  merchant: Merchant;
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'merchants', params.merchant.id));
  appendAuditLog(
    batch,
    params.adminUid,
    params.adminEmail,
    'admin',
    'merchant_delete',
    'merchant',
    params.merchant.id,
    `حذف سجل المورد: ${params.merchant.businessName}`
  );

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `merchants/${params.merchant.id}`);
  }
}

export async function adminUpdateAffiliateStatus(params: {
  affiliate: Affiliate;
  status: ApprovalStatus;
  rejectionReason?: string;
  adminUid: string;
  adminEmail: string;
}) {
  const batch = writeBatch(db);
  const affRef = doc(db, 'affiliates', params.affiliate.id);
  const updateData: Record<string, unknown> = {
    status: params.status,
    updatedAt: serverTimestamp(),
  };
  if (params.rejectionReason !== undefined) {
    updateData.rejectionReason = clamp(params.rejectionReason, 400);
  }
  batch.update(affRef, updateData);

  const labelMap: Record<ApprovalStatus, string> = {
    approved: 'تم اعتماد حسابك كمسوق! يمكنك الآن تصفح المنتجات المعتمدة وتسجيل الطلبات.',
    rejected: `تم رفض طلب المسوق.${params.rejectionReason ? ` السبب: ${params.rejectionReason}` : ''}`,
    suspended: 'تم إيقاف حساب المسوق مؤقتاً من قبل الإدارة.',
    pending: 'تم إعادة حساب المسوق إلى حالة المراجعة.',
  };

  appendNotification(
    batch,
    params.affiliate.userUid,
    'تحديث حالة حساب المسوق',
    labelMap[params.status],
    'approval',
    params.affiliate.id
  );
  appendAuditLog(
    batch,
    params.adminUid,
    params.adminEmail,
    'admin',
    `affiliate_status_${params.status}`,
    'affiliate',
    params.affiliate.id,
    `تغيير حالة المسوق ${params.affiliate.fullName} إلى ${params.status}`
  );

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `affiliates/${params.affiliate.id}`);
  }
}

export async function saveProductByMerchantOrAdmin(params: {
  productId?: string;
  isAdmin: boolean;
  actorUid: string;
  actorEmail: string;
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
  stock: number;
  weightDimensions?: string;
  shippingMode: ShippingMode;
  shippingCost: number;
  returnPolicyAr?: string;
  specsAr?: string;
  marketingCopyAr?: string;
  imageUrl?: string;
  videoUrl?: string;
  status?: ProductStatus;
  isActive?: boolean;
  rejectionReason?: string;
  minSalePrice?: number;
  maxCommission?: number;
  platformFeeType?: 'fixed' | 'percent';
  platformFeeValue?: number;
  allowAffiliateCustomPrice?: boolean;
}) {
  const pricing = calculatePricingBreakdown(
    params.salePrice,
    params.isAdmin ? params.affiliateCommission : params.suggestedCommission,
    params.platformFee
  );
  if (!pricing.isValid) {
    throw new Error('صافي التاجر يجب أن يكون صفراً أو أكثر. راجع السعر والعمولة وحصة المنصة.');
  }

  const resolvedStatus: ProductStatus = params.isAdmin
    ? params.status || 'approved'
    : 'pending_review';
  const resolvedActive = params.isAdmin ? Boolean(params.isActive && resolvedStatus === 'approved') : false;

  const ref = params.productId ? doc(db, 'products', params.productId) : doc(collection(db, 'products'));
  const basePayload: Record<string, unknown> = {
    nameAr: clamp(params.nameAr, 140),
    descriptionAr: clamp(params.descriptionAr, 4000),
    category: clamp(params.category, 80),
    basePrice: Math.max(0, roundMoney(params.basePrice)),
    salePrice: pricing.salePrice,
    suggestedCommission: Math.min(pricing.salePrice, Math.max(0, roundMoney(params.suggestedCommission))),
    affiliateCommission: pricing.affiliateCommission,
    platformFee: pricing.platformFee,
    merchantNet: pricing.merchantNet,
    stock: Math.max(0, Math.floor(params.stock)),
    shippingMode: params.shippingMode,
    shippingCost: Math.max(0, roundMoney(params.shippingCost)),
    status: resolvedStatus,
    isActive: resolvedActive,
    updatedAt: serverTimestamp(),
  };

  if (params.weightDimensions !== undefined) basePayload.weightDimensions = clamp(params.weightDimensions, 120);
  if (params.returnPolicyAr !== undefined) basePayload.returnPolicyAr = clamp(params.returnPolicyAr, 600);
  if (params.specsAr !== undefined) basePayload.specsAr = clamp(params.specsAr, 1500);
  if (params.marketingCopyAr !== undefined) basePayload.marketingCopyAr = clamp(params.marketingCopyAr, 2000);
  if (params.imageUrl !== undefined) basePayload.imageUrl = params.imageUrl.slice(0, 300000);
  if (params.videoUrl !== undefined) basePayload.videoUrl = clamp(params.videoUrl, 500);
  if (params.isAdmin && params.rejectionReason !== undefined) {
    basePayload.rejectionReason = clamp(params.rejectionReason, 400);
  }
  if (params.isAdmin) {
    if (params.minSalePrice !== undefined && Number.isFinite(params.minSalePrice) && params.minSalePrice >= 0) {
      basePayload.minSalePrice = roundMoney(params.minSalePrice);
    }
    if (params.maxCommission !== undefined && Number.isFinite(params.maxCommission) && params.maxCommission >= 0) {
      basePayload.maxCommission = roundMoney(params.maxCommission);
    }
    if (params.platformFeeType === 'fixed' || params.platformFeeType === 'percent') {
      basePayload.platformFeeType = params.platformFeeType;
    }
    if (params.platformFeeValue !== undefined && Number.isFinite(params.platformFeeValue) && params.platformFeeValue >= 0) {
      basePayload.platformFeeValue = roundMoney(params.platformFeeValue);
    }
    if (typeof params.allowAffiliateCustomPrice === 'boolean') {
      basePayload.allowAffiliateCustomPrice = params.allowAffiliateCustomPrice;
    }
  }

  const batch = writeBatch(db);
  if (params.productId) {
    if (!params.isAdmin) {
      delete basePayload.platformFee;
    }
    batch.update(ref, basePayload);
  } else {
    batch.set(ref, {
      ...basePayload,
      merchantId: params.merchantId,
      merchantUid: params.merchantUid,
      merchantName: clamp(params.merchantName, 120),
      createdAt: serverTimestamp(),
    });
  }

  if (params.isAdmin && params.merchantUid !== params.actorUid) {
    appendNotification(
      batch,
      params.merchantUid,
      'تحديث مراجعة المنتج',
      resolvedStatus === 'approved'
        ? `تم اعتماد منتجك "${clamp(params.nameAr, 60)}" وتحديد العمولة النهائية (${pricing.affiliateCommission} ج.م).`
        : resolvedStatus === 'rejected'
        ? `تم رفض المنتج "${clamp(params.nameAr, 60)}".${params.rejectionReason ? ` السبب: ${params.rejectionReason}` : ''}`
        : `تم تحديث بيانات المنتج "${clamp(params.nameAr, 60)}".`,
      'product',
      ref.id
    );
  }

  appendAuditLog(
    batch,
    params.actorUid,
    params.actorEmail,
    params.isAdmin ? 'admin' : 'merchant',
    params.productId ? 'product_updated' : 'product_created',
    'product',
    ref.id,
    `المنتج: ${clamp(params.nameAr, 80)} — الحالة: ${resolvedStatus} — السعر: ${pricing.salePrice}`
  );

  try {
    await batch.commit();
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `products/${ref.id}`);
  }
}

export async function adminDeleteProduct(productId: string, productName: string, adminUid: string, adminEmail: string) {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'products', productId));
  appendAuditLog(batch, adminUid, adminEmail, 'admin', 'product_deleted', 'product', productId, `حذف المنتج: ${productName}`);
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
  }
}

export async function addProductMediaItem(params: {
  productId: string;
  merchantId: string;
  merchantUid: string;
  mediaType: 'image' | 'video' | 'ad_copy';
  title: string;
  url: string;
  textContent: string;
  sortOrder?: number;
}) {
  const ref = doc(collection(db, 'product_media'));
  try {
    await setDoc(ref, {
      productId: params.productId,
      merchantId: params.merchantId,
      merchantUid: params.merchantUid,
      mediaType: params.mediaType,
      title: clamp(params.title, 140),
      url: (params.url || '').slice(0, 300000),
      textContent: clamp(params.textContent, 2500),
      sortOrder: params.sortOrder ?? 1,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `product_media/${ref.id}`);
  }
}

export async function removeProductMediaItem(mediaId: string) {
  try {
    await deleteDoc(doc(db, 'product_media', mediaId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `product_media/${mediaId}`);
  }
}

export async function createAffiliateOrderAtomic(params: {
  product: MvProduct;
  affiliateUid: string;
  affiliateName: string;
  actorEmail: string;
  actorRole: 'admin' | 'affiliate';
  quantity: number;
  customerName: string;
  customerPhone: string;
  customerAltPhone?: string;
  governorate: string;
  city: string;
  address: string;
  paymentMethod: PaymentMethod;
  notes?: string;
  customSalePrice?: number | null;
}) {
  const qty = Math.max(1, Math.min(100, Math.floor(params.quantity)));
  if (params.product.stock < qty) {
    throw new Error('الكمية المطلوبة غير متوفرة في المخزون حالياً.');
  }

  const pricing = resolveProductPricing(params.product, params.customSalePrice);
  if (!pricing.isCustomPriceValid) {
    throw new Error(pricing.validationError || 'سعر البيع المخصص غير صالح.');
  }

  const orderRef = doc(collection(db, 'orders'));
  const orderId = orderRef.id;
  const orderNumber = makeOrderNumber();

  const unitPrice = pricing.customPriceApplied
    ? pricing.effectiveSalePrice
    : roundMoney(params.product.salePrice);
  const unitAff = pricing.customPriceApplied
    ? pricing.expectedProfit
    : roundMoney(params.product.affiliateCommission);
  const unitFee = roundMoney(params.product.platformFee);
  const unitNet = roundMoney(params.product.merchantNet);

  const subtotal = roundMoney(unitPrice * qty);
  const shippingCost = roundMoney(params.product.shippingCost || 0);
  const totalAmount = roundMoney(subtotal + shippingCost);
  const totalAff = roundMoney(unitAff * qty);
  const totalFee = roundMoney(unitFee * qty);
  const totalNet = roundMoney(unitNet * qty);

  const historyEntry: OrderStatusHistoryItem = {
    status: 'New',
    note: pricing.customPriceApplied
      ? `تم تسجيل الطلب بواسطة المسوق بسعر بيع مخصص (${unitPrice} ج.م)`
      : 'تم تسجيل الطلب بواسطة المسوق',
    actorUid: params.affiliateUid,
    actorRole: params.actorRole,
    at: new Date().toISOString(),
  };

  const orderPayload: Record<string, unknown> = {
    orderNumber,
    productId: params.product.id,
    productName: clamp(params.product.nameAr, 140),
    merchantId: params.product.merchantId,
    merchantUid: params.product.merchantUid,
    merchantName: clamp(params.product.merchantName, 120),
    affiliateUid: params.affiliateUid,
    affiliateName: clamp(params.affiliateName, 100),
    quantity: qty,
    unitPriceSnapshot: unitPrice,
    affiliateCommissionPerUnitSnapshot: unitAff,
    platformFeePerUnitSnapshot: unitFee,
    merchantNetPerUnitSnapshot: unitNet,
    subtotal,
    shippingCost,
    totalAmount,
    totalAffiliateCommission: totalAff,
    totalPlatformFee: totalFee,
    totalMerchantNet: totalNet,
    customerName: clamp(params.customerName, 100),
    customerPhone: clamp(params.customerPhone, 25),
    governorate: clamp(params.governorate, 60),
    city: clamp(params.city, 80),
    address: clamp(params.address, 300),
    paymentMethod: params.paymentMethod,
    paymentStatus: params.paymentMethod === 'electronic' ? 'pending' : 'unpaid',
    shippingMode: params.product.shippingMode,
    status: 'New',
    statusHistory: [historyEntry],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (pricing.customPriceApplied) {
    orderPayload.customPriceApplied = true;
  }
  if (params.customerAltPhone?.trim()) orderPayload.customerAltPhone = clamp(params.customerAltPhone, 25);
  if (params.notes?.trim()) orderPayload.notes = clamp(params.notes, 500);
  if (params.product.supplierId?.trim()) {
    const unitSupplierCost = Number.isFinite(params.product.basePrice) && params.product.basePrice >= 0
      ? params.product.basePrice
      : 0;
    orderPayload.supplierId = params.product.supplierId.trim().slice(0, 128);
    orderPayload.supplierName = clamp(params.product.supplierName || params.product.merchantName, 120);
    orderPayload.supplierCostPerUnitSnapshot = unitSupplierCost;
    orderPayload.supplierCostSnapshot = roundMoney(unitSupplierCost * qty);
    orderPayload.supplierDispatchStatus = 'not_sent';
  }

  const batch = writeBatch(db);
  batch.set(orderRef, orderPayload);

  // Deterministic docId == orderId guarantees zero duplicate commissions per order
  batch.set(doc(db, 'commissions', orderId), {
    orderId,
    orderNumber,
    affiliateUid: params.affiliateUid,
    merchantId: params.product.merchantId,
    merchantUid: params.product.merchantUid,
    productId: params.product.id,
    amount: totalAff,
    platformFee: totalFee,
    merchantNet: totalNet,
    status: 'pending',
    reason: 'عمولة معلقة لحين التسليم والتحصيل والتسوية',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'shipments', orderId), {
    orderId,
    orderNumber,
    merchantId: params.product.merchantId,
    merchantUid: params.product.merchantUid,
    affiliateUid: params.affiliateUid,
    shippingMode: params.product.shippingMode,
    responsibleParty: params.product.shippingMode,
    courierName: '',
    trackingNumber: '',
    shippingCost,
    status: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'payments', orderId), {
    orderId,
    orderNumber,
    merchantId: params.product.merchantId,
    merchantUid: params.product.merchantUid,
    affiliateUid: params.affiliateUid,
    amount: totalAmount,
    method: params.paymentMethod,
    status: 'pending',
    reference: '',
    collectedBy: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  appendNotification(
    batch,
    params.product.merchantUid,
    `طلب جديد #${orderNumber}`,
    `تم تسجيل طلب جديد لمنتج "${clamp(params.product.nameAr, 60)}" (الكمية: ${qty}) — العميل: ${clamp(params.customerName, 40)}.`,
    'order',
    orderId
  );

  appendAuditLog(
    batch,
    params.affiliateUid,
    params.actorEmail,
    params.actorRole,
    'order_created',
    'order',
    orderId,
    `طلب #${orderNumber} — الإجمالي ${totalAmount} ج.م — عمولة المسوق ${totalAff} ج.م`
  );

  try {
    await batch.commit();
    return { orderId, orderNumber };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `orders/${orderId}`);
  }
}

export async function updateOrderStatusAndShipment(params: {
  order: MvOrder;
  nextStatus: OrderStatus;
  note: string;
  courierName?: string;
  trackingNumber?: string;
  cancelReason?: string;
  deliveryProofUrl?: string;
  actorUid: string;
  actorEmail: string;
  actorRole: 'admin' | 'merchant';
  autoMarkCommissionStatus?: CommissionStatus;
}) {
  const historyEntry: OrderStatusHistoryItem = {
    status: params.nextStatus,
    note: clamp(params.note || `تغيير الحالة إلى ${params.nextStatus}`, 200),
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    at: new Date().toISOString(),
  };

  const nextHistory = [...(params.order.statusHistory || []).slice(-23), historyEntry];

  const orderUpdate: Record<string, unknown> = {
    status: params.nextStatus,
    statusHistory: nextHistory,
    updatedAt: serverTimestamp(),
  };
  if (params.courierName !== undefined) orderUpdate.courierName = clamp(params.courierName, 100);
  if (params.trackingNumber !== undefined) orderUpdate.trackingNumber = clamp(params.trackingNumber, 100);
  if (params.cancelReason !== undefined) orderUpdate.cancelReason = clamp(params.cancelReason, 400);
  if (params.actorRole === 'admin' && params.deliveryProofUrl !== undefined) {
    orderUpdate.deliveryProofUrl = clamp(params.deliveryProofUrl, 500);
  }

  const shipmentUpdate: Record<string, unknown> = {
    status: ORDER_TO_SHIPMENT_STATUS[params.nextStatus],
    updatedAt: serverTimestamp(),
  };
  if (params.courierName !== undefined) shipmentUpdate.courierName = clamp(params.courierName, 100);
  if (params.trackingNumber !== undefined) shipmentUpdate.trackingNumber = clamp(params.trackingNumber, 100);
  if (params.deliveryProofUrl !== undefined) shipmentUpdate.deliveryProofUrl = clamp(params.deliveryProofUrl, 500);

  const batch = writeBatch(db);
  batch.update(doc(db, 'orders', params.order.id), orderUpdate);
  batch.update(doc(db, 'shipments', params.order.id), shipmentUpdate);

  if (params.actorRole === 'admin' && params.autoMarkCommissionStatus) {
    batch.update(doc(db, 'commissions', params.order.id), {
      status: params.autoMarkCommissionStatus,
      reason:
        params.autoMarkCommissionStatus === 'rejected'
          ? clamp(params.cancelReason || 'تم إلغاء الطلب أو إرجاعه', 400)
          : params.autoMarkCommissionStatus === 'available'
          ? 'تم التسليم والتحصيل واعتماد العمولة للسحب'
          : params.autoMarkCommissionStatus === 'under_review'
          ? 'العمولة قيد المراجعة والتسوية'
          : 'معلقة',
      updatedAt: serverTimestamp(),
    });
  }

  appendNotification(
    batch,
    params.order.affiliateUid,
    `تحديث الطلب #${params.order.orderNumber}`,
    `أصبحت حالة الطلب الآن: ${params.nextStatus}${params.cancelReason ? ` — السبب: ${params.cancelReason}` : ''}`,
    'order',
    params.order.id
  );

  appendAuditLog(
    batch,
    params.actorUid,
    params.actorEmail,
    params.actorRole,
    'order_status_updated',
    'order',
    params.order.id,
    `#${params.order.orderNumber}: ${params.order.status} -> ${params.nextStatus}`
  );

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${params.order.id}`);
  }
}

export async function adminRecordPayment(params: {
  order: MvOrder;
  recordStatus: PaymentRecordStatus;
  reference: string;
  collectedBy: string;
  adminUid: string;
  adminEmail: string;
}) {
  const mappedOrderPayStatus =
    params.recordStatus === 'collected' || params.recordStatus === 'verified'
      ? 'paid'
      : params.recordStatus === 'refunded'
      ? 'refunded'
      : 'pending';

  const batch = writeBatch(db);
  batch.update(doc(db, 'payments', params.order.id), {
    status: params.recordStatus,
    reference: clamp(params.reference, 120),
    collectedBy: clamp(params.collectedBy, 100),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'orders', params.order.id), {
    paymentStatus: mappedOrderPayStatus,
    updatedAt: serverTimestamp(),
  });
  appendAuditLog(
    batch,
    params.adminUid,
    params.adminEmail,
    'admin',
    'payment_recorded',
    'payment',
    params.order.id,
    `#${params.order.orderNumber} — ${params.recordStatus} (${params.order.totalAmount} ج.م)`
  );
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `payments/${params.order.id}`);
  }
}

export async function adminDispatchOrderToSupplier(params: {
  order: MvOrder;
  dispatchStatus: 'not_sent' | 'sent' | 'confirmed' | 'failed';
  supplierOrderNumber?: string;
  dispatchNote?: string;
  courierName?: string;
  trackingNumber?: string;
  nextStatus?: OrderStatus;
  actorUid: string;
  actorEmail: string;
}) {
  const nowIso = new Date().toISOString();
  const orderUpdate: Record<string, unknown> = {
    supplierDispatchStatus: params.dispatchStatus,
    supplierDispatchedAt: nowIso,
    updatedAt: serverTimestamp(),
  };
  if (params.supplierOrderNumber !== undefined) {
    orderUpdate.supplierOrderNumber = clamp(params.supplierOrderNumber, 80);
  }
  if (params.dispatchNote !== undefined) {
    orderUpdate.supplierDispatchNote = clamp(params.dispatchNote, 400);
  }
  if (params.courierName !== undefined) {
    orderUpdate.courierName = clamp(params.courierName, 100);
  }
  if (params.trackingNumber !== undefined) {
    orderUpdate.trackingNumber = clamp(params.trackingNumber, 100);
  }

  const statusChanged = Boolean(params.nextStatus && params.nextStatus !== params.order.status);
  const dispatchLabel =
    params.dispatchStatus === 'confirmed'
      ? 'مؤكد لدى المورد'
      : params.dispatchStatus === 'sent'
      ? 'تم الإرسال للمورد'
      : params.dispatchStatus === 'failed'
      ? 'فشل الإرسال للمورد'
      : 'لم يُرسل بعد';

  const historyNote = clamp(
    `توريد المورد (${dispatchLabel})${params.supplierOrderNumber ? ` #${params.supplierOrderNumber.trim()}` : ''}${params.dispatchNote ? ` — ${params.dispatchNote.trim()}` : ''}`,
    200
  );
  const nextHistory: OrderStatusHistoryItem[] = [
    ...(params.order.statusHistory || []).slice(-23),
    {
      status: params.nextStatus || params.order.status,
      note: historyNote,
      actorUid: params.actorUid,
      actorRole: 'admin',
      at: nowIso,
    },
  ];
  orderUpdate.statusHistory = nextHistory;
  if (statusChanged && params.nextStatus) {
    orderUpdate.status = params.nextStatus;
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'orders', params.order.id), orderUpdate);

  const shouldUpdateShipment =
    statusChanged || params.courierName !== undefined || params.trackingNumber !== undefined;
  if (shouldUpdateShipment) {
    const shipUpdate: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (statusChanged && params.nextStatus) {
      shipUpdate.status = ORDER_TO_SHIPMENT_STATUS[params.nextStatus];
    }
    if (params.courierName !== undefined) shipUpdate.courierName = clamp(params.courierName, 100);
    if (params.trackingNumber !== undefined) shipUpdate.trackingNumber = clamp(params.trackingNumber, 100);
    batch.update(doc(db, 'shipments', params.order.id), shipUpdate);
  }

  appendAuditLog(
    batch,
    params.actorUid,
    params.actorEmail,
    'admin',
    'supplier_order_dispatch',
    'order',
    params.order.id,
    `#${params.order.orderNumber} — ${dispatchLabel}${params.supplierOrderNumber ? ` (مورد: ${clamp(params.supplierOrderNumber, 40)})` : ''}`
  );

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${params.order.id}`);
    throw err;
  }
}

export async function adminRecordSupplierSettlement(params: {
  supplierId: string;
  supplierName: string;
  grossSales: number;
  affiliateCommissions: number;
  platformFees: number;
  shippingDeductions: number;
  netAmount: number;
  reference: string;
  note: string;
  status: 'pending' | 'paid';
  adminUid: string;
  adminEmail: string;
}) {
  const ref = doc(collection(db, 'settlements'));
  const net = roundMoney(Math.max(0, params.netAmount));
  const batch = writeBatch(db);
  batch.set(ref, {
    partyType: 'supplier',
    partyId: clamp(params.supplierId, 128),
    partyUid: clamp(params.adminUid, 128),
    partyName: clamp(params.supplierName, 120),
    grossSales: roundMoney(Math.max(0, params.grossSales)),
    affiliateCommissions: roundMoney(Math.max(0, params.affiliateCommissions)),
    platformFees: roundMoney(Math.max(0, params.platformFees)),
    shippingDeductions: roundMoney(Math.max(0, params.shippingDeductions)),
    netAmount: net,
    reference: clamp(params.reference, 120),
    note: clamp(params.note, 500),
    status: params.status,
    createdByUid: clamp(params.adminUid, 128),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  appendAuditLog(
    batch,
    params.adminUid,
    params.adminEmail,
    'admin',
    'supplier_settlement_recorded',
    'settlement',
    ref.id,
    `تسوية مورد "${clamp(params.supplierName, 60)}" — ${net} ج.م (${params.status})`
  );
  try {
    await batch.commit();
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `settlements/${ref.id}`);
    throw err;
  }
}

export async function adminUpdateCommissionStatus(params: {
  commission: Commission;
  status: CommissionStatus;
  reason: string;
  adminUid: string;
  adminEmail: string;
}) {
  const batch = writeBatch(db);
  batch.update(doc(db, 'commissions', params.commission.id), {
    status: params.status,
    reason: clamp(params.reason, 400),
    updatedAt: serverTimestamp(),
  });
  appendNotification(
    batch,
    params.commission.affiliateUid,
    `تحديث عمولة الطلب #${params.commission.orderNumber}`,
    `أصبحت حالة العمولة (${params.commission.amount} ج.م): ${params.status}. ${params.reason}`,
    'commission',
    params.commission.id
  );
  appendAuditLog(
    batch,
    params.adminUid,
    params.adminEmail,
    'admin',
    `commission_${params.status}`,
    'commission',
    params.commission.id,
    `#${params.commission.orderNumber}: ${params.commission.status} -> ${params.status}`
  );
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `commissions/${params.commission.id}`);
  }
}

export async function submitAffiliateWithdrawalAtomic(params: {
  affiliateUid: string;
  affiliateName: string;
  actorEmail: string;
  commissions: Commission[];
  method: PayoutMethod;
  beneficiaryName: string;
  accountDetails: string;
  minWithdrawalAmount: number;
}) {
  if (params.commissions.length === 0) {
    throw new Error('لا توجد عمولات متاحة للسحب حالياً.');
  }
  if (params.commissions.length > 100) {
    throw new Error('الحد الأقصى للعمولات في طلب سحب واحد هو 100 عملية.');
  }
  const total = roundMoney(params.commissions.reduce((sum, c) => sum + (c.amount || 0), 0));
  if (total < params.minWithdrawalAmount) {
    throw new Error(`الحد الأدنى للسحب هو ${params.minWithdrawalAmount} ج.م.`);
  }

  const withdrawalRef = doc(collection(db, 'withdrawals'));
  const commissionIds = params.commissions.map((c) => c.id);

  const batch = writeBatch(db);
  batch.set(withdrawalRef, {
    affiliateUid: params.affiliateUid,
    affiliateName: clamp(params.affiliateName, 100),
    amount: total,
    method: params.method,
    beneficiaryName: clamp(params.beneficiaryName, 120),
    accountDetails: clamp(params.accountDetails, 240),
    status: 'new',
    commissionIds,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  for (const cid of commissionIds) {
    batch.set(doc(db, 'withdrawal_locks', cid), {
      commissionId: cid,
      withdrawalId: withdrawalRef.id,
      affiliateUid: params.affiliateUid,
      createdAt: serverTimestamp(),
    });
  }

  appendAuditLog(
    batch,
    params.affiliateUid,
    params.actorEmail,
    'affiliate',
    'withdrawal_requested',
    'withdrawal',
    withdrawalRef.id,
    `طلب سحب بقيمة ${total} ج.م (${commissionIds.length} عمولات)`
  );

  try {
    await batch.commit();
    return withdrawalRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `withdrawals/${withdrawalRef.id}`);
  }
}

export async function adminProcessWithdrawal(params: {
  withdrawal: Withdrawal;
  nextStatus: WithdrawalStatus;
  transferReference?: string;
  adminNote?: string;
  adminUid: string;
  adminEmail: string;
}) {
  const batch = writeBatch(db);
  const wRef = doc(db, 'withdrawals', params.withdrawal.id);
  const updateData: Record<string, unknown> = {
    status: params.nextStatus,
    updatedAt: serverTimestamp(),
  };
  if (params.transferReference !== undefined) {
    updateData.transferReference = clamp(params.transferReference, 120);
  }
  if (params.adminNote !== undefined) {
    updateData.adminNote = clamp(params.adminNote, 400);
  }
  batch.update(wRef, updateData);

  if (params.nextStatus === 'completed') {
    for (const cid of params.withdrawal.commissionIds || []) {
      batch.update(doc(db, 'commissions', cid), {
        status: 'withdrawn',
        reason: `تم الصرف ضمن طلب السحب ${params.transferReference || params.withdrawal.id}`,
        updatedAt: serverTimestamp(),
      });
    }
  } else if (params.nextStatus === 'rejected') {
    // Release unique commission locks so balance becomes available again
    for (const cid of params.withdrawal.commissionIds || []) {
      batch.delete(doc(db, 'withdrawal_locks', cid));
    }
  }

  appendNotification(
    batch,
    params.withdrawal.affiliateUid,
    'تحديث طلب السحب',
    `أصبحت حالة طلب السحب (${params.withdrawal.amount} ج.م): ${params.nextStatus}.${params.adminNote ? ` ملاحظة: ${params.adminNote}` : ''}`,
    'withdrawal',
    params.withdrawal.id
  );
  appendAuditLog(
    batch,
    params.adminUid,
    params.adminEmail,
    'admin',
    `withdrawal_${params.nextStatus}`,
    'withdrawal',
    params.withdrawal.id,
    `طلب سحب ${params.withdrawal.affiliateName} (${params.withdrawal.amount} ج.م) -> ${params.nextStatus}`
  );

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `withdrawals/${params.withdrawal.id}`);
  }
}

export async function adminCreateSettlement(params: {
  partyType: 'merchant' | 'affiliate';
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
  adminUid: string;
  adminEmail: string;
}) {
  const ref = doc(collection(db, 'settlements'));
  const batch = writeBatch(db);
  batch.set(ref, {
    partyType: params.partyType,
    partyId: params.partyId,
    partyUid: params.partyUid,
    partyName: clamp(params.partyName, 120),
    grossSales: Math.max(0, roundMoney(params.grossSales)),
    affiliateCommissions: Math.max(0, roundMoney(params.affiliateCommissions)),
    platformFees: Math.max(0, roundMoney(params.platformFees)),
    shippingDeductions: Math.max(0, roundMoney(params.shippingDeductions)),
    netAmount: Math.max(0, roundMoney(params.netAmount)),
    reference: clamp(params.reference, 120),
    note: clamp(params.note, 500),
    status: params.status,
    createdByUid: params.adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  appendNotification(
    batch,
    params.partyUid,
    'تسوية مالية جديدة',
    `تم تسجيل تسوية مالية بقيمة ${roundMoney(params.netAmount)} ج.م (${params.status === 'paid' ? 'مدفوعة' : 'معلقة'}).`,
    'commission',
    ref.id
  );
  appendAuditLog(
    batch,
    params.adminUid,
    params.adminEmail,
    'admin',
    'settlement_created',
    'settlement',
    ref.id,
    `تسوية ${params.partyType} — ${params.partyName} — ${roundMoney(params.netAmount)} ج.م`
  );
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `settlements/${ref.id}`);
  }
}

export async function adminSavePlatformConfig(config: Omit<PlatformConfig, 'updatedAt'>, adminUid: string, adminEmail: string) {
  const batch = writeBatch(db);
  batch.set(doc(db, 'platform_config', 'main'), {
    minWithdrawalAmount: Math.max(0, roundMoney(config.minWithdrawalAmount)),
    defaultPlatformFeePercent: Math.min(50, Math.max(0, roundMoney(config.defaultPlatformFeePercent))),
    defaultShippingCost: Math.max(0, roundMoney(config.defaultShippingCost)),
    withdrawalMethodsLabel: clamp(config.withdrawalMethodsLabel, 240),
    supportPhone: clamp(config.supportPhone, 30),
    supportEmail: clamp(config.supportEmail, 160),
    updatedAt: serverTimestamp(),
  });
  appendAuditLog(batch, adminUid, adminEmail, 'admin', 'config_updated', 'platform_config', 'main', 'تحديث إعدادات المنصة');
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'platform_config/main');
  }
}

export async function markPlatformNotificationRead(notificationId: string) {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

// Explicit Admin-triggered sample catalog seed (never auto-runs on mount).
export async function adminSeedInitialPlatformData(adminUid: string, adminEmail: string) {
  const ts = serverTimestamp();
  const batch = writeBatch(db);

  batch.set(doc(db, 'platform_config', 'main'), {
    minWithdrawalAmount: 200,
    defaultPlatformFeePercent: 5,
    defaultShippingCost: 65,
    withdrawalMethodsLabel: 'محافظ الهاتف المحمول (فودافون كاش / أورانج / اتصالات) · التحويل البنكي',
    supportPhone: '01000000000',
    supportEmail: adminEmail,
    updatedAt: ts,
  });

  const sampleMerchantId = 'demo-merchant-cairo';
  batch.set(doc(db, 'merchants', sampleMerchantId), {
    id: sampleMerchantId,
    ownerUid: adminUid,
    businessName: 'مصنع النيل للإلكترونيات',
    activityType: 'إلكترونيات وإكسسوارات ذكية',
    ownerName: 'م. أحمد سالم',
    phone: '01012345678',
    email: adminEmail,
    governorate: 'القاهرة',
    address: 'المنطقة الصناعية، مدينة نصر، القاهرة',
    commercialReg: 'CR-45902',
    payoutMethod: 'bank_transfer',
    payoutDetails: 'البنك الأهلي المصري — حساب تجاري',
    platformFeePercent: 5,
    status: 'approved',
    createdAt: ts,
    updatedAt: ts,
  });

  const demoProducts = [
    {
      id: 'demo-prod-smartwatch',
      nameAr: 'ساعة ذكية Pro AMOLED مقاومة للماء',
      descriptionAr: 'ساعة ذكية بشاشة AMOLED ساطعة، تدعم مكالمات البلوتوث وإشعارات التطبيقات باللغة العربية مع بطارية تدوم حتى 7 أيام.',
      category: 'السماعات والساعات الذكية',
      basePrice: 700,
      salePrice: 1000,
      suggestedCommission: 100,
      affiliateCommission: 100,
      platformFee: 50,
      merchantNet: 850,
      stock: 45,
      weightDimensions: '180 جم · 10×10×5 سم',
      shippingMode: 'merchant' as ShippingMode,
      shippingCost: 65,
      returnPolicyAr: 'استبدال واسترجاع خلال 14 يوماً ضد عيوب الصناعة.',
      specsAr: 'شاشة 1.43 بوصة AMOLED · Bluetooth 5.3 · مقاومة IP68 · شحن مغناطيسي',
      marketingCopyAr: 'أناقة وتقنية على معصمك. ساعة ذكية بشاشة AMOLED واضحة جداً تحت الشمس، مكالمات بلوتوث، وبطارية تعيش أسبوع كامل. متاحة الآن بالدفع عند الاستلام لجميع محافظات مصر.',
      imageUrl: BRAND_IMAGES.electronics,
    },
    {
      id: 'demo-prod-magsafe',
      nameAr: 'باور بانك لاسلكي مغناطيسي 10000mAh',
      descriptionAr: 'شاحن محمول نحيف بتثبيت مغناطيسي قوي وشحن سريع 20W Type-C متوافق مع جميع الهواتف الحديثة.',
      category: 'إكسسوارات الموبايل',
      basePrice: 520,
      salePrice: 800,
      suggestedCommission: 90,
      affiliateCommission: 90,
      platformFee: 40,
      merchantNet: 670,
      stock: 60,
      weightDimensions: '210 جم · 11×7×2 سم',
      shippingMode: 'platform' as ShippingMode,
      shippingCost: 60,
      returnPolicyAr: 'ضمان استبدال 14 يوماً من تاريخ التسليم.',
      specsAr: 'سعة 10000mAh · شحن لاسلكي 15W · مخرج PD 20W',
      marketingCopyAr: 'وداعاً لأسلاك الشحن المتشابكة. باور بانك مغناطيسي أنيق يثبت في ظهر موبايلك ويشحن بسرعة فائقة طوال اليوم.',
      imageUrl: BRAND_IMAGES.mobileAccessories,
    },
    {
      id: 'demo-prod-espresso',
      nameAr: 'ماكينة قهوة محمولة 3 في 1 للسفر والمكتب',
      descriptionAr: 'ماكينة إسبريسو مدمجة تعمل بضغط عالي 20 بار وتدعم الكبسولات والبن المطحون مع شحن Type-C.',
      category: 'الأجهزة المنزلية والمطبخ',
      basePrice: 1200,
      salePrice: 1800,
      suggestedCommission: 180,
      affiliateCommission: 180,
      platformFee: 90,
      merchantNet: 1530,
      stock: 25,
      weightDimensions: '650 جم · 24×8×8 سم',
      shippingMode: 'platform' as ShippingMode,
      shippingCost: 75,
      returnPolicyAr: 'استبدال خلال 14 يوماً بشرط سلامة العبوة الأصلية.',
      specsAr: 'ضغط 20 Bar · خزان ستانلس ستيل · شحن USB-C',
      marketingCopyAr: 'قهوتك المفضلة في أي مكان. ماكينة إسبريسو محمولة تمنحك كوب قهوة احترافي في المكتب أو السيارة بضغطة زر واحدة.',
      imageUrl: BRAND_IMAGES.homeGadgets,
    },
  ];

  for (const p of demoProducts) {
    const { id: pid, ...rest } = p;
    batch.set(doc(db, 'products', pid), {
      ...rest,
      merchantId: sampleMerchantId,
      merchantUid: adminUid,
      merchantName: 'مصنع النيل للإلكترونيات',
      status: 'approved',
      isActive: true,
      createdAt: ts,
      updatedAt: ts,
    });
  }

  appendAuditLog(batch, adminUid, adminEmail, 'admin', 'demo_seed', 'system', 'initial', 'تهيئة إعدادات المنصة وتاجر ومنتجات تجريبية');

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'admin-seed-initial');
  }
}

export const DEFAULT_HOMEPAGE_SECTION_ORDER: HomepageSectionKey[] = [
  'hero',
  'pillars',
  'commission_example',
  'how_it_works',
  'sections',
  'featured_products',
  'bestsellers',
  'newest',
  'testimonials',
  'role_split',
];

export const DEFAULT_HOMEPAGE_CONFIG: PlatformHomepageConfig = {
  sectionOrder: [...DEFAULT_HOMEPAGE_SECTION_ORDER],
  visibility: {
    hero: true,
    banners: true,
    pillars: true,
    commission_example: true,
    how_it_works: true,
    sections: true,
    featured_products: true,
    bestsellers: true,
    newest: true,
    testimonials: true,
    role_split: true,
  },
  featuredProductIds: [],
  bestsellerProductIds: [],
  newestProductIds: [],
  hiddenProductIds: [],
};

export async function adminSaveBanner(params: {
  bannerId?: string;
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
  adminUid: string;
  adminEmail: string;
}): Promise<string> {
  const titleAr = clamp(params.titleAr, 140);
  if (titleAr.length < 1) {
    throw new Error('يرجى إدخال عنوان البانر.');
  }
  const safeLink = sanitizeBannerLink(params.ctaLink);
  if (params.ctaLink.trim() && !safeLink) {
    throw new Error('الرابط غير صالح. استخدم مساراً داخلياً يبدأ بـ / أو رابطاً يبدأ بـ https://');
  }

  const desktopImageUrl = (params.desktopImageUrl || '').trim();
  const mobileImageUrl = (params.mobileImageUrl || '').trim();
  if (desktopImageUrl.length > 300000 || mobileImageUrl.length > 300000) {
    throw new Error('حجم الصورة يتجاوز الحد المسموح.');
  }

  const isEdit = Boolean(params.bannerId);
  const bannerRef = isEdit
    ? doc(db, 'platform_banners', params.bannerId!)
    : doc(collection(db, 'platform_banners'));

  const batch = writeBatch(db);
  const baseData: Record<string, unknown> = {
    placement: params.placement,
    sectionSlug: params.placement === 'section' ? clamp(params.sectionSlug, 80) : '',
    titleAr,
    descriptionAr: clamp(params.descriptionAr, 600),
    desktopImageUrl,
    mobileImageUrl,
    storagePathDesktop: clamp(params.storagePathDesktop, 300),
    storagePathMobile: clamp(params.storagePathMobile, 300),
    ctaText: clamp(params.ctaText, 60),
    ctaLink: safeLink,
    sortOrder: Math.max(0, Math.min(1000, Math.round(Number(params.sortOrder) || 0))),
    isActive: Boolean(params.isActive),
    updatedAt: serverTimestamp(),
  };

  if (isEdit) {
    batch.update(bannerRef, baseData);
  } else {
    batch.set(bannerRef, {
      ...baseData,
      createdAt: serverTimestamp(),
    });
  }

  appendAuditLog(
    batch,
    params.adminUid,
    params.adminEmail,
    'admin',
    isEdit ? 'banner_updated' : 'banner_created',
    'platform_banner',
    bannerRef.id,
    `${isEdit ? 'تعديل' : 'إضافة'} بانر (${params.placement}): ${titleAr}`
  );

  try {
    await batch.commit();
    return bannerRef.id;
  } catch (err) {
    handleFirestoreError(err, isEdit ? OperationType.UPDATE : OperationType.CREATE, `platform_banners/${bannerRef.id}`);
  }
}

export async function adminToggleBannerActive(params: {
  banner: PlatformBanner;
  isActive: boolean;
  adminUid: string;
  adminEmail: string;
}) {
  const bannerRef = doc(db, 'platform_banners', params.banner.id);
  const batch = writeBatch(db);
  batch.update(bannerRef, {
    isActive: Boolean(params.isActive),
    updatedAt: serverTimestamp(),
  });
  appendAuditLog(
    batch,
    params.adminUid,
    params.adminEmail,
    'admin',
    'banner_visibility',
    'platform_banner',
    params.banner.id,
    `${params.isActive ? 'تفعيل' : 'إخفاء'} بانر: ${params.banner.titleAr}`
  );
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `platform_banners/${params.banner.id}`);
  }
}

export async function adminReorderBanners(params: {
  orderedIds: string[];
  adminUid: string;
  adminEmail: string;
}) {
  if (params.orderedIds.length === 0) return;
  const batch = writeBatch(db);
  params.orderedIds.slice(0, 100).forEach((id, idx) => {
    batch.update(doc(db, 'platform_banners', id), {
      sortOrder: idx,
      updatedAt: serverTimestamp(),
    });
  });
  appendAuditLog(
    batch,
    params.adminUid,
    params.adminEmail,
    'admin',
    'banner_reordered',
    'platform_banner',
    params.orderedIds[0],
    `إعادة ترتيب ${params.orderedIds.length} بانر`
  );
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'platform_banners[reorder]');
  }
}

export async function adminDeleteBanner(params: {
  banner: PlatformBanner;
  adminUid: string;
  adminEmail: string;
}) {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'platform_banners', params.banner.id));
  appendAuditLog(
    batch,
    params.adminUid,
    params.adminEmail,
    'admin',
    'banner_deleted',
    'platform_banner',
    params.banner.id,
    `حذف بانر: ${params.banner.titleAr}`
  );
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `platform_banners/${params.banner.id}`);
  }
  await Promise.all([
    deleteBannerStorageObject(params.banner.storagePathDesktop),
    deleteBannerStorageObject(params.banner.storagePathMobile),
  ]);
}

export async function adminSaveHomepageConfig(params: {
  config: Omit<PlatformHomepageConfig, 'updatedAt'>;
  adminUid: string;
  adminEmail: string;
}) {
  const cleanOrder = params.config.sectionOrder.filter((k) =>
    DEFAULT_HOMEPAGE_SECTION_ORDER.includes(k)
  );
  for (const key of DEFAULT_HOMEPAGE_SECTION_ORDER) {
    if (!cleanOrder.includes(key)) cleanOrder.push(key);
  }

  const cleanVisibility: Record<string, boolean> = {};
  for (const k of [...DEFAULT_HOMEPAGE_SECTION_ORDER, 'banners']) {
    cleanVisibility[k] = params.config.visibility[k] !== false;
  }

  const uniqueLimit = (list: string[], max: number) =>
    Array.from(new Set(list.map((s) => s.trim()).filter(Boolean))).slice(0, max);

  const cfgRef = doc(db, 'platform_homepage_config', 'main');
  const batch = writeBatch(db);
  batch.set(cfgRef, {
    sectionOrder: cleanOrder.slice(0, 20),
    visibility: cleanVisibility,
    featuredProductIds: uniqueLimit(params.config.featuredProductIds, 40),
    bestsellerProductIds: uniqueLimit(params.config.bestsellerProductIds, 40),
    newestProductIds: uniqueLimit(params.config.newestProductIds, 40),
    hiddenProductIds: uniqueLimit(params.config.hiddenProductIds, 100),
    updatedAt: serverTimestamp(),
  });
  appendAuditLog(
    batch,
    params.adminUid,
    params.adminEmail,
    'admin',
    'homepage_config_saved',
    'platform_homepage_config',
    'main',
    'تحديث إعدادات الصفحة الرئيسية وترتيب الأقسام والمنتجات المميزة'
  );
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'platform_homepage_config/main');
  }
}

export const DEFAULT_REFERRAL_CONFIG: ReferralConfig = {
  isEnabled: true,
  rewardType: 'fixed',
  rewardValue: 0,
  minQualifiedOrders: 1,
  conditionTextAr: 'تُمنح مكافأة الإحالة بعد مراجعة الإدارة وإتمام المسوّق المحال للطلبات المؤهلة.',
};

export function getAffiliateReferralCode(uid: string): string {
  const clean = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const part = clean.slice(0, 6).padEnd(6, '0');
  return `MS-${part}`;
}

export function getAffiliateLinkId(affiliateUid: string, productId: string): string {
  const input = `${affiliateUid}::${productId}`;
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const hash = (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36).toUpperCase().slice(0, 8);
  return `lk-${hash}`;
}

export async function toggleAffiliateSavedProduct(params: {
  affiliateUid: string;
  productId: string;
  save: boolean;
}) {
  const docId = `${params.affiliateUid}_${params.productId}`;
  const ref = doc(db, 'affiliate_saved_products', docId);
  try {
    if (params.save) {
      await setDoc(ref, {
        affiliateUid: params.affiliateUid,
        productId: params.productId,
        createdAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(ref);
    }
  } catch (err) {
    handleFirestoreError(err, params.save ? OperationType.CREATE : OperationType.DELETE, `affiliate_saved_products/${docId}`);
  }
}

export async function createOrGetAffiliateLink(params: {
  affiliateUid: string;
  product: MvProduct;
}): Promise<AffiliateLink> {
  const linkId = getAffiliateLinkId(params.affiliateUid, params.product.id);
  const ref = doc(db, 'affiliate_links', linkId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return { ...(snap.data() as Omit<AffiliateLink, 'id'>), id: snap.id };
    }
    const payload = {
      id: linkId,
      affiliateUid: params.affiliateUid,
      productId: params.product.id,
      productName: clamp(params.product.nameAr, 140),
      merchantName: clamp(params.product.merchantName, 120),
      code: linkId.toUpperCase(),
      clicksCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      ...payload,
      createdAt: undefined,
      updatedAt: undefined,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `affiliate_links/${linkId}`);
  }
}

export async function resolveAndTrackAffiliateLink(linkId: string, shouldIncrement: boolean): Promise<{ productId: string } | null> {
  const cleanId = linkId.trim();
  if (!cleanId || !/^[a-zA-Z0-9_-]{1,128}$/.test(cleanId)) return null;
  const ref = doc(db, 'affiliate_links', cleanId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  const data = snap.data() as Partial<AffiliateLink>;
  const productId = typeof data.productId === 'string' ? data.productId : '';
  if (!productId) return null;
  if (shouldIncrement) {
    try {
      await updateDoc(ref, {
        clicksCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Redirect continues gracefully even if tracking update is blocked
    }
  }
  return { productId };
}

export async function ensureAffiliateReferralCode(uid: string): Promise<string> {
  const code = getAffiliateReferralCode(uid);
  const ref = doc(db, 'affiliate_referral_codes', code);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        code,
        referrerUid: uid,
        createdAt: serverTimestamp(),
      });
    }
    return code;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `affiliate_referral_codes/${code}`);
  }
}

export async function recordPendingAffiliateReferral(params: {
  code: string;
  referredUid: string;
  referredName: string;
}): Promise<boolean> {
  const cleanCode = params.code.trim().toUpperCase();
  if (!cleanCode || !/^[A-Z0-9_-]{4,40}$/.test(cleanCode)) return false;
  try {
    const codeSnap = await getDoc(doc(db, 'affiliate_referral_codes', cleanCode));
    if (!codeSnap.exists()) return false;
    const codeData = codeSnap.data() as { referrerUid?: string };
    const referrerUid = codeData.referrerUid;
    if (!referrerUid || referrerUid === params.referredUid) return false;

    const referralRef = doc(db, 'affiliate_referrals', params.referredUid);
    const existing = await getDoc(referralRef);
    if (existing.exists()) return false;

    await setDoc(referralRef, {
      id: params.referredUid,
      referrerUid,
      referrerCode: cleanCode,
      referredUid: params.referredUid,
      referredName: clamp(params.referredName, 100) || 'مسوق جديد',
      status: 'pending',
      rewardAmount: 0,
      conditionNote: 'بانتظار مراجعة الإدارة واستيفاء شروط الإحالة',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch {
    // Non-blocking during affiliate onboarding
    return false;
  }
}

export async function adminSaveReferralConfig(params: {
  config: Omit<ReferralConfig, 'updatedAt'>;
  adminUid: string;
  adminEmail: string;
}) {
  const rewardValue = params.config.rewardType === 'percent'
    ? Math.min(50, Math.max(0, roundMoney(params.config.rewardValue)))
    : Math.max(0, roundMoney(params.config.rewardValue));

  const batch = writeBatch(db);
  batch.set(doc(db, 'platform_referral_config', 'main'), {
    isEnabled: Boolean(params.config.isEnabled),
    rewardType: params.config.rewardType,
    rewardValue,
    minQualifiedOrders: Math.min(1000, Math.max(0, Math.round(Number(params.config.minQualifiedOrders) || 0))),
    conditionTextAr: clamp(params.config.conditionTextAr, 400),
    updatedAt: serverTimestamp(),
  });
  appendAuditLog(
    batch,
    params.adminUid,
    params.adminEmail,
    'admin',
    'referral_config_updated',
    'platform_referral_config',
    'main',
    `تحديث برنامج الإحالات: ${params.config.rewardType === 'percent' ? `${rewardValue}%` : `${rewardValue} ج.م`}`
  );
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'platform_referral_config/main');
  }
}

export async function adminUpdateReferralStatus(params: {
  referral: AffiliateReferral;
  status: ReferralStatus;
  rewardAmount: number;
  conditionNote: string;
  adminUid: string;
  adminEmail: string;
}) {
  const safeReward = Math.max(0, roundMoney(params.rewardAmount));
  const batch = writeBatch(db);
  batch.update(doc(db, 'affiliate_referrals', params.referral.id), {
    status: params.status,
    rewardAmount: safeReward,
    conditionNote: clamp(params.conditionNote, 400),
    updatedAt: serverTimestamp(),
  });
  appendNotification(
    batch,
    params.referral.referrerUid,
    'تحديث مكافأة إحالة',
    `تم تحديث حالة الإحالة (${params.referral.referredName}) إلى: ${params.status}${safeReward > 0 ? ` — المكافأة: ${safeReward} ج.م` : ''}`,
    'commission',
    params.referral.id
  );
  appendAuditLog(
    batch,
    params.adminUid,
    params.adminEmail,
    'admin',
    `referral_${params.status}`,
    'affiliate_referral',
    params.referral.id,
    `إحالة ${params.referral.referredName} -> ${params.status} (${safeReward} ج.م)`
  );
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `affiliate_referrals/${params.referral.id}`);
  }
}

export async function createSupportTicket(params: {
  userUid: string;
  userName: string;
  userEmail: string;
  userRole: 'affiliate' | 'merchant';
  subject: string;
  category: string;
  message: string;
}): Promise<string> {
  const ref = doc(collection(db, 'support_tickets'));
  try {
    await setDoc(ref, {
      id: ref.id,
      userUid: params.userUid,
      userName: clamp(params.userName, 100) || 'مستخدم',
      userEmail: clamp(params.userEmail, 160),
      userRole: params.userRole,
      subject: clamp(params.subject, 160),
      category: clamp(params.category, 60) || 'عام',
      message: clamp(params.message, 2000),
      status: 'open',
      adminReply: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `support_tickets/${ref.id}`);
  }
}

export async function adminReplySupportTicket(params: {
  ticket: SupportTicket;
  status: SupportTicketStatus;
  adminReply: string;
  adminUid: string;
  adminEmail: string;
}) {
  const batch = writeBatch(db);
  batch.update(doc(db, 'support_tickets', params.ticket.id), {
    status: params.status,
    adminReply: clamp(params.adminReply, 2000),
    updatedAt: serverTimestamp(),
  });
  appendNotification(
    batch,
    params.ticket.userUid,
    `رد الدعم: ${clamp(params.ticket.subject, 60)}`,
    clamp(params.adminReply || `تم تحديث حالة التذكرة إلى ${params.status}`, 400),
    'system',
    params.ticket.id
  );
  appendAuditLog(
    batch,
    params.adminUid,
    params.adminEmail,
    'admin',
    'ticket_replied',
    'support_ticket',
    params.ticket.id,
    `رد على تذكرة: ${params.ticket.subject} (${params.status})`
  );
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `support_tickets/${params.ticket.id}`);
  }
}

export async function markAllNotificationsRead(notificationIds: string[]) {
  if (notificationIds.length === 0) return;
  const batch = writeBatch(db);
  notificationIds.slice(0, 50).forEach((id) => {
    batch.update(doc(db, 'notifications', id), { isRead: true });
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'notifications[bulk_read]');
  }
}

export const STARTER_TESTIMONIALS: Array<
  Pick<
    PlatformTestimonial,
    'authorName' | 'authorRole' | 'businessOrChannel' | 'governorate' | 'rating' | 'quoteAr' | 'outcomeMetric'
  >
> = [
  {
    authorName: 'محمود عبد الله',
    authorRole: 'merchant',
    businessOrChannel: 'متجر النور لإكسسوارات الموبايل',
    governorate: 'القاهرة',
    rating: 5,
    quoteAr:
      'المنصة وفّرت علينا ميزانية الإعلانات الممولة بالكامل؛ بمجرد اعتماد منتجاتنا ورفع الصور والفيديوهات بدأ المسوقون المعتمدون في تسجيل طلبات مؤكدة يومياً، وكل حركة شحن ومستحق مالي واضحة أمامنا في الدفتر.',
    outcomeMetric: 'توفير تكلفة الإعلانات وزيادة المبيعات',
  },
  {
    authorName: 'سارة حسن',
    authorRole: 'affiliate',
    businessOrChannel: 'تسويق عبر فيسبوك وإنستجرام',
    governorate: 'الإسكندرية',
    rating: 5,
    quoteAr:
      'أهم ميزة بالنسبة لي إن العمولة تُنسب مباشرة لحسابي عند تسجيل الطلب بدون قلق من ضياع روابط التتبع، والمكتبة التسويقية الجاهزة اختصرت وقت تجهيز المحتوى بشكل كبير.',
    outcomeMetric: 'متابعة لحظية لكل طلب وعمولة',
  },
  {
    authorName: 'خالد الشريف',
    authorRole: 'merchant',
    businessOrChannel: 'مصنع الشريف للأدوات المنزلية',
    governorate: 'الجيزة',
    rating: 5,
    quoteAr:
      'طريقة مراجعة الإدارة للسعر والعمولة قبل النشر تحمي التاجر والمسوق معاً، والتسويات المالية المنتظمة خلتنا نوسّع خطوط الإنتاج بثقة ونعتمد على المنصة كقناة بيع رئيسية.',
    outcomeMetric: 'تسويات مالية واضحة ودقيقة',
  },
  {
    authorName: 'كريم مجدي',
    authorRole: 'affiliate',
    businessOrChannel: 'حملات تيك توك وواتساب',
    governorate: 'المنصورة',
    rating: 5,
    quoteAr:
      'كنت أواجه مشاكل كثيرة في المنصات الأخرى بسبب عدم وضوح حالة الشحن والعمولات المعلقة. هنا أرى كل طلب منذ تسجيله حتى التحصيل وإتاحة الرصيد للسحب بدون أي لبس.',
    outcomeMetric: 'شفافية كاملة في الأرباح والسحب',
  },
  {
    authorName: 'هدى إبراهيم',
    authorRole: 'merchant',
    businessOrChannel: 'براند لمسة للملابس الكاجوال',
    governorate: 'طنطا',
    rating: 4,
    quoteAr:
      'وجود خيار شحن التاجر أو شحن المنصة مرن جداً وساعدنا على الوصول لمحافظات الصعيد والدلتا بسهولة. لوحة التاجر مرتبة وتعرض حالة كل شحنة والمرتجعات بدقة.',
    outcomeMetric: 'تغطية أوسع لـ 27 محافظة',
  },
  {
    authorName: 'عمر فتحي',
    authorRole: 'affiliate',
    businessOrChannel: 'إدارة صفحات بيع إلكترونية',
    governorate: 'الزقازيق',
    rating: 5,
    quoteAr:
      'تنوع الأقسام بين الإلكترونيات والإكسسوارات والملابس سمح لي باختيار المنتجات الأنسب لجمهوري، والدعم الفني يرد بسرعة عند وجود أي استفسار بخصوص الطلبات أو التحويلات.',
    outcomeMetric: 'تنوع المنتجات وسرعة الدعم',
  },
];

export async function submitPartnerTestimonial(params: {
  authorUid: string;
  authorName: string;
  authorRole: 'merchant' | 'affiliate';
  businessOrChannel: string;
  governorate: string;
  rating: number;
  quoteAr: string;
  outcomeMetric?: string;
}): Promise<string> {
  const name = clamp(params.authorName, 100);
  const quote = clamp(params.quoteAr, 600);
  if (name.length < 2) {
    throw new Error('يرجى إدخال الاسم بشكل صحيح.');
  }
  if (quote.length < 10) {
    throw new Error('يرجى كتابة رأيك في المنصة (10 أحرف على الأقل).');
  }
  const rating = Math.min(5, Math.max(1, Math.round(Number(params.rating) || 5)));
  const ref = doc(collection(db, 'platform_testimonials'));
  try {
    await setDoc(ref, {
      id: ref.id,
      authorUid: params.authorUid,
      authorName: name,
      authorRole: params.authorRole,
      businessOrChannel: clamp(params.businessOrChannel, 120),
      governorate: clamp(params.governorate, 60),
      rating,
      quoteAr: quote,
      outcomeMetric: clamp(params.outcomeMetric || '', 80),
      sortOrder: 100,
      isActive: false,
      isVerifiedPartner: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `platform_testimonials/${ref.id}`);
  }
}

export async function adminSaveTestimonial(params: {
  testimonialId?: string;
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
  adminUid: string;
  adminEmail: string;
}): Promise<string> {
  const authorName = clamp(params.authorName, 100);
  const quoteAr = clamp(params.quoteAr, 600);
  if (authorName.length < 2) throw new Error('يرجى إدخال اسم التاجر أو المسوق (حرفان على الأقل).');
  if (quoteAr.length < 10) throw new Error('يرجى إدخال نص الرأي (10 أحرف على الأقل).');

  const isEdit = Boolean(params.testimonialId);
  const ref = isEdit
    ? doc(db, 'platform_testimonials', params.testimonialId!)
    : doc(collection(db, 'platform_testimonials'));

  const batch = writeBatch(db);
  const data: Record<string, unknown> = {
    authorName,
    authorRole: params.authorRole,
    businessOrChannel: clamp(params.businessOrChannel, 120),
    governorate: clamp(params.governorate, 60),
    rating: Math.min(5, Math.max(1, Math.round(Number(params.rating) || 5))),
    quoteAr,
    outcomeMetric: clamp(params.outcomeMetric, 80),
    sortOrder: Math.max(0, Math.min(1000, Math.round(Number(params.sortOrder) || 0))),
    isActive: Boolean(params.isActive),
    isVerifiedPartner: Boolean(params.isVerifiedPartner),
    updatedAt: serverTimestamp(),
  };

  if (isEdit) {
    batch.update(ref, data);
  } else {
    batch.set(ref, {
      ...data,
      id: ref.id,
      authorUid: params.adminUid,
      createdAt: serverTimestamp(),
    });
  }

  appendAuditLog(
    batch,
    params.adminUid,
    params.adminEmail,
    'admin',
    isEdit ? 'testimonial_updated' : 'testimonial_created',
    'platform_testimonial',
    ref.id,
    `${isEdit ? 'تعديل' : 'إضافة'} رأي (${params.authorRole}): ${authorName}`
  );

  try {
    await batch.commit();
    return ref.id;
  } catch (err) {
    handleFirestoreError(
      err,
      isEdit ? OperationType.UPDATE : OperationType.CREATE,
      `platform_testimonials/${ref.id}`
    );
  }
}

export async function adminToggleTestimonialActive(params: {
  testimonial: PlatformTestimonial;
  isActive: boolean;
  adminUid: string;
  adminEmail: string;
}) {
  const batch = writeBatch(db);
  batch.update(doc(db, 'platform_testimonials', params.testimonial.id), {
    isActive: Boolean(params.isActive),
    updatedAt: serverTimestamp(),
  });
  appendAuditLog(
    batch,
    params.adminUid,
    params.adminEmail,
    'admin',
    'testimonial_visibility',
    'platform_testimonial',
    params.testimonial.id,
    `${params.isActive ? 'نشر' : 'إخفاء'} رأي: ${params.testimonial.authorName}`
  );
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `platform_testimonials/${params.testimonial.id}`);
  }
}

export async function adminReorderTestimonials(params: {
  orderedIds: string[];
  adminUid: string;
  adminEmail: string;
}) {
  if (params.orderedIds.length === 0) return;
  const batch = writeBatch(db);
  params.orderedIds.slice(0, 100).forEach((id, idx) => {
    batch.update(doc(db, 'platform_testimonials', id), {
      sortOrder: idx,
      updatedAt: serverTimestamp(),
    });
  });
  appendAuditLog(
    batch,
    params.adminUid,
    params.adminEmail,
    'admin',
    'testimonial_reordered',
    'platform_testimonial',
    params.orderedIds[0],
    `إعادة ترتيب ${params.orderedIds.length} رأي`
  );
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'platform_testimonials[reorder]');
  }
}

export async function adminDeleteTestimonial(params: {
  testimonial: PlatformTestimonial;
  adminUid: string;
  adminEmail: string;
}) {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'platform_testimonials', params.testimonial.id));
  appendAuditLog(
    batch,
    params.adminUid,
    params.adminEmail,
    'admin',
    'testimonial_deleted',
    'platform_testimonial',
    params.testimonial.id,
    `حذف رأي: ${params.testimonial.authorName}`
  );
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `platform_testimonials/${params.testimonial.id}`);
  }
}

export async function adminSeedStarterTestimonials(adminUid: string, adminEmail: string) {
  const ts = serverTimestamp();
  const batch = writeBatch(db);
  STARTER_TESTIMONIALS.forEach((item, idx) => {
    const id = `starter-testimonial-${idx + 1}`;
    batch.set(doc(db, 'platform_testimonials', id), {
      id,
      authorUid: adminUid,
      authorName: clamp(item.authorName, 100),
      authorRole: item.authorRole,
      businessOrChannel: clamp(item.businessOrChannel, 120),
      governorate: clamp(item.governorate, 60),
      rating: item.rating,
      quoteAr: clamp(item.quoteAr, 600),
      outcomeMetric: clamp(item.outcomeMetric, 80),
      sortOrder: idx,
      isActive: true,
      isVerifiedPartner: true,
      createdAt: ts,
      updatedAt: ts,
    });
  });
  appendAuditLog(
    batch,
    adminUid,
    adminEmail,
    'admin',
    'testimonials_seeded',
    'platform_testimonial',
    'starter-batch',
    `إضافة ${STARTER_TESTIMONIALS.length} آراء تجريبية قابلة للتعديل`
  );
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'platform_testimonials[seed]');
  }
}

