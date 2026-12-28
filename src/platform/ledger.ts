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
