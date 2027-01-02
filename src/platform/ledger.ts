import type {
  Affiliate,
  Commission,
  Merchant,
  MvOrder,
  MvProduct,
  PaymentRecord,
  Settlement,
  Withdrawal,
} from './types';

export function roundMoney(value: number): number {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export function calculatePricingBreakdown(
  salePrice: number,
  affiliateCommission: number,
  platformFee: number
) {
  const price = Math.max(0, roundMoney(salePrice));
  const aff = Math.max(0, roundMoney(affiliateCommission));
  const fee = Math.max(0, roundMoney(platformFee));
  const merchantNet = roundMoney(price - aff - fee);
  return {
    salePrice: price,
    affiliateCommission: aff,
    platformFee: fee,
    merchantNet,
    isValid: price > 0 && merchantNet >= 0,
  };
}

export function calculatePlatformFeeAmount(
  salePrice: number,
  feeType: 'fixed' | 'percent',
  feeValue: number
): number {
  const price = Math.max(0, roundMoney(salePrice));
  const val = Math.max(0, roundMoney(feeValue));
  if (feeType === 'percent') {
    const pct = Math.min(100, val);
    return roundMoney((price * pct) / 100);
  }
  return val;
}

export interface AffiliatePricingSnapshot {
  basePrice: number;
  minSalePrice: number;
  suggestedCommission: number;
  suggestedSalePrice: number;
  maxCommission: number | null;
  platformFee: number;
  platformFeeType: 'fixed' | 'percent';
  platformFeeValue: number;
  merchantNet: number;
  allowCustomPrice: boolean;
  effectiveSalePrice: number;
  expectedProfit: number;
  rawProfitBeforeCap: number;
  isCappedByMax: boolean;
  customPriceApplied: boolean;
  isCustomPriceValid: boolean;
  validationError: string | null;
  isLegacyMinDerived: boolean;
}

export function resolveProductPricing(
  product: Pick<
    MvProduct,
    | 'basePrice'
    | 'salePrice'
    | 'suggestedCommission'
    | 'affiliateCommission'
    | 'platformFee'
    | 'merchantNet'
    | 'minSalePrice'
    | 'maxCommission'
    | 'platformFeeType'
    | 'platformFeeValue'
    | 'allowAffiliateCustomPrice'
  >,
  customSalePrice?: number | null
): AffiliatePricingSnapshot {
  const basePrice = Math.max(0, roundMoney(product.basePrice || 0));
  const platformFee = Math.max(0, roundMoney(product.platformFee || 0));
  const platformFeeType: 'fixed' | 'percent' = product.platformFeeType === 'percent' ? 'percent' : 'fixed';
  const platformFeeValue =
    typeof product.platformFeeValue === 'number' && Number.isFinite(product.platformFeeValue) && product.platformFeeValue >= 0
      ? roundMoney(product.platformFeeValue)
      : platformFee;
  const merchantNet = Math.max(0, roundMoney(product.merchantNet || 0));
  const standardSalePrice = Math.max(0, roundMoney(product.salePrice || 0));
  const maxCommission =
    typeof product.maxCommission === 'number' && Number.isFinite(product.maxCommission) && product.maxCommission > 0
      ? roundMoney(product.maxCommission)
      : null;
  const allowCustomPrice = product.allowAffiliateCustomPrice !== false;

  const hasExplicitMin =
    typeof product.minSalePrice === 'number' && Number.isFinite(product.minSalePrice) && product.minSalePrice > 0;

  let minSalePrice: number;
  let suggestedCommission: number;
  if (hasExplicitMin) {
    minSalePrice = roundMoney(product.minSalePrice!);
    suggestedCommission = Math.max(
      0,
      roundMoney(
        typeof product.suggestedCommission === 'number' && product.suggestedCommission > 0
          ? product.suggestedCommission
          : product.affiliateCommission || 0
      )
    );
  } else {
    suggestedCommission = Math.max(
      0,
      roundMoney(product.affiliateCommission ?? product.suggestedCommission ?? 0)
    );
    minSalePrice = roundMoney(Math.max(0, standardSalePrice - suggestedCommission));
  }

  // Always enforce: suggestedSalePrice = minSalePrice + suggestedCommission
  const suggestedSalePrice = roundMoney(minSalePrice + suggestedCommission);
  const standardProfitRaw = Math.max(0, roundMoney(product.affiliateCommission ?? suggestedCommission));

  const hasCustomInput =
    customSalePrice !== null && customSalePrice !== undefined && Number.isFinite(Number(customSalePrice));

  if (hasCustomInput) {
    const candidate = roundMoney(Number(customSalePrice));
    const differsFromStandard = Math.abs(candidate - standardSalePrice) > 0.009;

    if (!allowCustomPrice && differsFromStandard) {
      const capped = maxCommission !== null && standardProfitRaw > maxCommission;
      return {
        basePrice,
        minSalePrice,
        suggestedCommission,
        suggestedSalePrice,
        maxCommission,
        platformFee,
        platformFeeType,
        platformFeeValue,
        merchantNet,
        allowCustomPrice,
        effectiveSalePrice: standardSalePrice,
        expectedProfit: capped ? maxCommission! : standardProfitRaw,
        rawProfitBeforeCap: standardProfitRaw,
        isCappedByMax: capped,
        customPriceApplied: false,
        isCustomPriceValid: false,
        validationError: 'تحديد سعر بيع مخصص غير متاح لهذا المنتج حسب إعدادات الإدارة.',
        isLegacyMinDerived: !hasExplicitMin,
      };
    }

    if (candidate < minSalePrice) {
      return {
        basePrice,
        minSalePrice,
        suggestedCommission,
        suggestedSalePrice,
        maxCommission,
        platformFee,
        platformFeeType,
        platformFeeValue,
        merchantNet,
        allowCustomPrice,
        effectiveSalePrice: candidate,
        expectedProfit: 0,
        rawProfitBeforeCap: 0,
        isCappedByMax: false,
        customPriceApplied: differsFromStandard,
        isCustomPriceValid: false,
        validationError: `لا يمكن النزول عن أقل سعر بيع مسموح به (${minSalePrice.toLocaleString('en-US')} ج.م).`,
        isLegacyMinDerived: !hasExplicitMin,
      };
    }

    if (!differsFromStandard) {
      const capped = maxCommission !== null && standardProfitRaw > maxCommission;
      return {
        basePrice,
        minSalePrice,
        suggestedCommission,
        suggestedSalePrice,
        maxCommission,
        platformFee,
        platformFeeType,
        platformFeeValue,
        merchantNet,
        allowCustomPrice,
        effectiveSalePrice: standardSalePrice,
        expectedProfit: capped ? maxCommission! : standardProfitRaw,
        rawProfitBeforeCap: standardProfitRaw,
        isCappedByMax: capped,
        customPriceApplied: false,
        isCustomPriceValid: true,
        validationError: null,
        isLegacyMinDerived: !hasExplicitMin,
      };
    }

    const rawProfit = Math.max(0, roundMoney(candidate - merchantNet - platformFee));
    const capped = maxCommission !== null && rawProfit > maxCommission;
    return {
      basePrice,
      minSalePrice,
      suggestedCommission,
      suggestedSalePrice,
      maxCommission,
      platformFee,
      platformFeeType,
      platformFeeValue,
      merchantNet,
      allowCustomPrice,
      effectiveSalePrice: candidate,
      expectedProfit: capped ? maxCommission! : rawProfit,
      rawProfitBeforeCap: rawProfit,
      isCappedByMax: capped,
      customPriceApplied: true,
      isCustomPriceValid: true,
      validationError: null,
      isLegacyMinDerived: !hasExplicitMin,
    };
  }

  const capped = maxCommission !== null && standardProfitRaw > maxCommission;
  return {
    basePrice,
    minSalePrice,
    suggestedCommission,
    suggestedSalePrice,
    maxCommission,
    platformFee,
    platformFeeType,
    platformFeeValue,
    merchantNet,
    allowCustomPrice,
    effectiveSalePrice: standardSalePrice || suggestedSalePrice,
    expectedProfit: capped ? maxCommission! : standardProfitRaw,
    rawProfitBeforeCap: standardProfitRaw,
    isCappedByMax: capped,
    customPriceApplied: false,
    isCustomPriceValid: true,
    validationError: null,
    isLegacyMinDerived: !hasExplicitMin,
  };
}

export interface AffiliateLedgerSummary {
  pending: number;
  underReview: number;
  availableUnreserved: number;
  reservedInOpenWithdrawals: number;
  withdrawn: number;
  rejected: number;
  unreservedAvailableCommissions: Commission[];
  openWithdrawalCount: number;
}

const OPEN_WITHDRAWAL_STATUSES = new Set(['new', 'under_review', 'approved', 'transferring']);

export function deriveAffiliateLedger(
  commissions: Commission[],
  withdrawals: Withdrawal[]
): AffiliateLedgerSummary {
  const reservedCommissionIds = new Set<string>();
  let openWithdrawalCount = 0;

  for (const w of withdrawals) {
    if (OPEN_WITHDRAWAL_STATUSES.has(w.status)) {
      openWithdrawalCount++;
      for (const cid of w.commissionIds || []) {
        reservedCommissionIds.add(cid);
      }
    }
  }

  let pending = 0;
  let underReview = 0;
  let availableUnreserved = 0;
  let reservedInOpenWithdrawals = 0;
  let withdrawn = 0;
  let rejected = 0;
  const unreservedAvailableCommissions: Commission[] = [];

  for (const c of commissions) {
    const amt = roundMoney(c.amount);
    if (c.status === 'pending') pending += amt;
    else if (c.status === 'under_review') underReview += amt;
    else if (c.status === 'available') {
      if (reservedCommissionIds.has(c.id)) {
        reservedInOpenWithdrawals += amt;
      } else {
        availableUnreserved += amt;
        unreservedAvailableCommissions.push(c);
      }
    } else if (c.status === 'withdrawn') {
      withdrawn += amt;
    } else if (c.status === 'rejected') {
      rejected += amt;
    }
  }

  return {
    pending: roundMoney(pending),
    underReview: roundMoney(underReview),
    availableUnreserved: roundMoney(availableUnreserved),
    reservedInOpenWithdrawals: roundMoney(reservedInOpenWithdrawals),
    withdrawn: roundMoney(withdrawn),
    rejected: roundMoney(rejected),
    unreservedAvailableCommissions,
    openWithdrawalCount,
  };
}

export interface MerchantLedgerSummary {
  grossSales: number;
  collectedAmount: number;
  affiliateCommissions: number;
  platformFees: number;
  shippingCosts: number;
  netDues: number;
  settledPaid: number;
  remainingBalance: number;
}

export function deriveMerchantLedger(
  orders: MvOrder[],
  payments: PaymentRecord[],
  settlements: Settlement[]
): MerchantLedgerSummary {
  const validOrders = orders.filter((o) => o.status !== 'Cancelled' && o.status !== 'Returned');
  const deliveredOrders = orders.filter((o) => o.status === 'Delivered');

  const grossSales = roundMoney(validOrders.reduce((sum, o) => sum + (o.subtotal || 0), 0));
  const collectedAmount = roundMoney(
    payments
      .filter((p) => p.status === 'collected' || p.status === 'verified')
      .reduce((sum, p) => sum + (p.amount || 0), 0)
  );
  const affiliateCommissions = roundMoney(
    deliveredOrders.reduce((sum, o) => sum + (o.totalAffiliateCommission || 0), 0)
  );
  const platformFees = roundMoney(
    deliveredOrders.reduce((sum, o) => sum + (o.totalPlatformFee || 0), 0)
  );
  const shippingCosts = roundMoney(
    deliveredOrders
      .filter((o) => o.shippingMode === 'platform')
      .reduce((sum, o) => sum + (o.shippingCost || 0), 0)
  );
  const netDues = roundMoney(
    deliveredOrders.reduce((sum, o) => sum + (o.totalMerchantNet || 0), 0) - shippingCosts
  );
  const settledPaid = roundMoney(
    settlements
      .filter((s) => s.partyType === 'merchant' && s.status === 'paid')
      .reduce((sum, s) => sum + (s.netAmount || 0), 0)
  );
  const remainingBalance = roundMoney(Math.max(0, netDues - settledPaid));

  return {
    grossSales,
    collectedAmount,
    affiliateCommissions,
    platformFees,
    shippingCosts,
    netDues: Math.max(0, netDues),
    settledPaid,
    remainingBalance,
  };
}

export function deriveAdminOverview(params: {
  merchants: Merchant[];
  affiliates: Affiliate[];
  products: MvProduct[];
  orders: MvOrder[];
  commissions: Commission[];
  withdrawals: Withdrawal[];
}) {
  const { merchants, affiliates, products, orders, commissions, withdrawals } = params;
  const completedOrders = orders.filter((o) => o.status === 'Delivered');
  const cancelledOrders = orders.filter((o) => o.status === 'Cancelled' || o.status === 'Returned');

  return {
    totalMerchants: merchants.length,
    pendingMerchants: merchants.filter((m) => m.status === 'pending').length,
    totalAffiliates: affiliates.length,
    pendingAffiliates: affiliates.filter((a) => a.status === 'pending').length,
    totalProducts: products.length,
    pendingProducts: products.filter((p) => p.status === 'pending_review').length,
    totalOrders: orders.length,
    newOrders: orders.filter((o) => o.status === 'New' || o.status === 'Pending Confirmation').length,
    completedOrders: completedOrders.length,
    cancelledOrders: cancelledOrders.length,
    totalSales: roundMoney(
      orders
        .filter((o) => o.status !== 'Cancelled' && o.status !== 'Returned')
        .reduce((sum, o) => sum + (o.subtotal || 0), 0)
    ),
    totalAffiliateCommissions: roundMoney(
      commissions
        .filter((c) => c.status !== 'rejected')
        .reduce((sum, c) => sum + (c.amount || 0), 0)
    ),
    platformRevenue: roundMoney(
      completedOrders.reduce((sum, o) => sum + (o.totalPlatformFee || 0), 0)
    ),
    pendingWithdrawals: withdrawals.filter((w) => OPEN_WITHDRAWAL_STATUSES.has(w.status)).length,
    pendingWithdrawalsAmount: roundMoney(
      withdrawals
        .filter((w) => OPEN_WITHDRAWAL_STATUSES.has(w.status))
        .reduce((sum, w) => sum + (w.amount || 0), 0)
    ),
  };
}

export interface SupplierFinanceLedger {
  totalOrders: number;
  deliveredOrders: number;
  cancelledOrReturnedOrders: number;
  grossSales: number;
  deliveredSales: number;
  supplierWholesaleCost: number;
  deliveredSupplierCost: number;
  affiliateCommissionsPending: number;
  affiliateCommissionsDue: number;
  affiliateCommissionsRejected: number;
  platformProfitDelivered: number;
  shippingCosts: number;
  returnsAmount: number;
  settledPaid: number;
  remainingSupplierDue: number;
}

export function deriveSupplierFinanceLedger(params: {
  supplierId: string;
  orders: MvOrder[];
  products: MvProduct[];
  commissions: Commission[];
  settlements: Settlement[];
}): SupplierFinanceLedger {
  const { supplierId, orders, products, commissions, settlements } = params;
  const prodCostById = new Map<string, number>();
  for (const p of products) {
    if (p.supplierId === supplierId) prodCostById.set(p.id, roundMoney(p.basePrice || 0));
  }

  const getOrderSupplierCost = (o: MvOrder): number => {
    if (typeof o.supplierCostSnapshot === 'number' && o.supplierCostSnapshot >= 0) {
      return roundMoney(o.supplierCostSnapshot);
    }
    if (typeof o.supplierCostPerUnitSnapshot === 'number' && o.supplierCostPerUnitSnapshot >= 0) {
      return roundMoney(o.supplierCostPerUnitSnapshot * (o.quantity || 1));
    }
    const unitBase = prodCostById.get(o.productId) ?? 0;
    return roundMoney(unitBase * (o.quantity || 1));
  };

  const supplierOrders = orders.filter(
    (o) => o.supplierId === supplierId || prodCostById.has(o.productId)
  );
  const orderIds = new Set(supplierOrders.map((o) => o.id));
  const delivered = supplierOrders.filter((o) => o.status === 'Delivered');
  const cancelledOrReturned = supplierOrders.filter(
    (o) => o.status === 'Cancelled' || o.status === 'Returned'
  );
  const valid = supplierOrders.filter(
    (o) => o.status !== 'Cancelled' && o.status !== 'Returned'
  );

  const grossSales = roundMoney(valid.reduce((s, o) => s + (o.subtotal || 0), 0));
  const deliveredSales = roundMoney(delivered.reduce((s, o) => s + (o.subtotal || 0), 0));
  const supplierWholesaleCost = roundMoney(valid.reduce((s, o) => s + getOrderSupplierCost(o), 0));
  const deliveredSupplierCost = roundMoney(delivered.reduce((s, o) => s + getOrderSupplierCost(o), 0));
  const shippingCosts = roundMoney(delivered.reduce((s, o) => s + (o.shippingCost || 0), 0));
  const returnsAmount = roundMoney(cancelledOrReturned.reduce((s, o) => s + (o.totalAmount || 0), 0));

  let affiliateCommissionsPending = 0;
  let affiliateCommissionsDue = 0;
  let affiliateCommissionsRejected = 0;
  for (const c of commissions) {
    if (!orderIds.has(c.orderId)) continue;
    const amt = roundMoney(c.amount || 0);
    if (c.status === 'pending' || c.status === 'under_review') affiliateCommissionsPending += amt;
    else if (c.status === 'available' || c.status === 'withdrawn') affiliateCommissionsDue += amt;
    else if (c.status === 'rejected') affiliateCommissionsRejected += amt;
  }

  const platformProfitDelivered = roundMoney(
    delivered.reduce((s, o) => {
      const fee = roundMoney(o.totalPlatformFee || 0);
      const supCost = getOrderSupplierCost(o);
      const computedSpread = roundMoney((o.subtotal || 0) - supCost - (o.totalAffiliateCommission || 0));
      return s + Math.max(0, supCost > 0 ? computedSpread : fee);
    }, 0)
  );

  const settledPaid = roundMoney(
    settlements
      .filter((s) => s.partyType === 'supplier' && s.partyId === supplierId && s.status === 'paid')
      .reduce((sum, s) => sum + (s.netAmount || 0), 0)
  );
  const remainingSupplierDue = roundMoney(Math.max(0, deliveredSupplierCost - settledPaid));

  return {
    totalOrders: supplierOrders.length,
    deliveredOrders: delivered.length,
    cancelledOrReturnedOrders: cancelledOrReturned.length,
    grossSales,
    deliveredSales,
    supplierWholesaleCost,
    deliveredSupplierCost,
    affiliateCommissionsPending: roundMoney(affiliateCommissionsPending),
    affiliateCommissionsDue: roundMoney(affiliateCommissionsDue),
    affiliateCommissionsRejected: roundMoney(affiliateCommissionsRejected),
    platformProfitDelivered,
    shippingCosts,
    returnsAmount,
    settledPaid,
    remainingSupplierDue,
  };
}

