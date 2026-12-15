# MemoStore Security Specification (Phase 0)

## 1. Data Invariants
1. **Owner-Only Admin Authority**: Only the verified-email store owner (`ahmedahmedbn949@gmail.com`) may create/update/delete categories, products, payment gateways, banners, FAQs, coupons, store settings, approve/delete reviews, or deliver order credentials.
2. **PII Isolation**: `/users/{userId}` and `/orders/{orderId}` contain PII (`email`, `phone`, `customerEmail`, `customerPhone`) and are strictly readable only by the owning authenticated user (`request.auth.uid`) or an admin.
3. **Digital Credential Protection**: `/orders/{orderId}/delivery/{deliveryId}` holds private subscription accounts/codes. Only admins may write to this subcollection; only the parent order owner or admin may read it.
4. **Payment, Shipping & Financial Integrity**: Customers cannot set an order status to `payment_verified`, `shipped`, or `delivered`, nor forge `courierName` / `trackingNumber`, nor alter `items`, `shippingCost`, `shippingAddress`, `totalAmount`, `subtotal`, `discountAmount`, `couponCode`, `adminNote`, or `userId` after creation. New orders validate `items[0]` against live product pricing, non-negative `shippingCost` bounds, and active coupon bounds.
5. **Relational & Referential Integrity**: Every `Product.categoryId` must reference an existing `/categories/{categoryId}` document. Every `WishlistItem` must reference an existing `/products/{productId}` document. Every `/orders/{orderId}/paymentProofs/{proofId}` write verifies parent `/orders/{orderId}` ownership and pending status atomically via `existsAfter()` / `getAfter()`.
6. **Temporal Integrity & Volumetric Bounds**: All `createdAt`/`updatedAt` timestamps must equal `request.time`. All strings and lists enforce explicit `.size()` bounds.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unverified Admin Spoof**: `auth = { uid: 'attacker', email: 'ahmedahmedbn949@gmail.com', email_verified: false }` creating a `/products/hack`. -> `PERMISSION_DENIED`.
2. **Self-Privilege Escalation**: Customer writing `/admins/attackerUid` or adding `role: "admin"` to `/users/attackerUid`. -> `PERMISSION_DENIED`.
3. **Shadow Field Injection**: Customer creating `/orders/ord1` with extra field `isPaid: true`. -> `PERMISSION_DENIED`.
4. **Order Status Bypass**: Customer updating `/orders/ord1` status from `payment_submitted` to `delivered`. -> `PERMISSION_DENIED`.
5. **Delivery Credential Tampering**: Order owner attempting to create `/orders/ord1/delivery/cred1`. -> `PERMISSION_DENIED`.
6. **Cross-Customer PII Snooping**: User B calling `get` or `list` on `/orders` belonging to User A. -> `PERMISSION_DENIED`.
7. **Orphaned Product Creation**: Admin creating a product referencing nonexistent `categoryId: "ghost-cat"`. -> `PERMISSION_DENIED`.
8. **Coupon Enumeration**: Non-admin user calling `list` on `/coupons`. -> `PERMISSION_DENIED`.
9. **ID Poisoning**: Creating `/orders/!!invalid$$id` or a >128 char document ID. -> `PERMISSION_DENIED`.
10. **Client Timestamp Forgery**: Creating `/orders/ord1` with backdated `createdAt`. -> `PERMISSION_DENIED`.
11. **Unbounded Array Exhaustion**: Creating `/orders/ord1` with 50 items (>10 limit). -> `PERMISSION_DENIED`.
12. **Terminal State Mutation**: Customer attempting to update an order after `status == 'cancelled'`. -> `PERMISSION_DENIED`.
13. **Protected E-Book PDF Exfiltration**: Unauthenticated users or signed-in non-buyers reading `/ebooks/{ebookId}/private/file`, `/ebooks/{ebookId}/private/file/chunks/{chunkId}`, or Firebase Storage `ebooks-files/{ebookId}/*`, OR a customer attempting to write `/users/{uid}/library/{ebookId}` directly without admin payment confirmation -> `PERMISSION_DENIED`.

