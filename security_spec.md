# Security Specification — Multi-Vendor Affiliate Marketing Platform

## 1. Data Invariants
1. **Attribution Lock**: An order can ONLY be created by an approved affiliate (`affiliates/{uid}.status == 'approved'`) or admin, and `affiliateUid` MUST equal `request.auth.uid`.
2. **Financial Snapshot Integrity**: On order creation, `unitPriceSnapshot`, `affiliateCommissionPerUnitSnapshot`, `platformFeePerUnitSnapshot`, `merchantNetPerUnitSnapshot`, `subtotal`, `totalAffiliateCommission`, `totalPlatformFee`, `totalMerchantNet`, and `totalAmount` MUST match the authoritative approved `products/{productId}` document on the server.
3. **Zero Duplicate Commissions**: `commissions` document ID MUST equal `orderId`, and `create` rejects existing docs via `!exists(...)`.
4. **Withdrawal Double-Spend Lock**: Every withdrawal request atomically locks each included `commissionId` inside `withdrawal_locks/{commissionId}` (doc ID = `commissionId`). Firestore rejects creating a lock that already exists, belongs to another affiliate, or is not in `'available'` status.
5. **Product Approval Gate**: Merchants can only create products with `status == 'pending_review'` and `isActive == false`. Only admins can approve products, modify `platformFee`, or finalize `affiliateCommission`.
6. **Role Self-Escalation Guard**: Users cannot set or mutate `role`, `accountStatus`, `status: 'approved'`, or `platformFeePercent` on their own documents.
7. **PII Isolation**: Customer phones/addresses inside `orders` are visible ONLY to the owning `affiliateUid`, owning `merchantUid`, or `admin`. Merchant/Affiliate profiles are visible ONLY to owner or `admin`.
8. **Immutable Audit Trail**: `audit_logs` are append-only (`allow update, delete: if false`).

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unapproved Affiliate Order**: `{ affiliateUid: "aff1", status: "New", ... }` where `affiliates/aff1.status == "pending"` -> DENIED.
2. **Affiliate Spoofing**: Affiliate A creates order with `{ affiliateUid: "affiliate_B" }` -> DENIED.
3. **Price Tampering**: Affiliate submits order with `unitPriceSnapshot: 1` for a 1000 EGP product -> DENIED.
4. **Commission Tampering**: Affiliate submits order with `affiliateCommissionPerUnitSnapshot: 900` for a 100 EGP commission product -> DENIED.
5. **Duplicate Commission**: Second write to `commissions/{sameOrderId}` -> DENIED.
6. **Double Withdrawal Lock**: Second `withdrawal_locks/{sameCommissionId}` -> DENIED.
7. **Merchant Self-Approval**: Merchant updates `merchants/{uid}` with `{ status: "approved" }` -> DENIED.
8. **Affiliate Self-Approval**: Affiliate updates `affiliates/{uid}` with `{ status: "approved" }` -> DENIED.
9. **Merchant Self-Publishing Product**: Merchant creates product with `{ status: "approved", isActive: true }` -> DENIED.
10. **Cross-Affiliate Order Read**: Affiliate A lists `orders` without `where('affiliateUid', '==', 'affA')` -> DENIED.
11. **Shadow Field Injection**: Updating `users/{uid}` with `{ role: "admin", isVerified: true }` -> DENIED.
12. **Unverified Email Admin Spoof**: Token has `email: "ahmedahmedbn949@gmail.com"` with `email_verified: false` -> DENIED.
