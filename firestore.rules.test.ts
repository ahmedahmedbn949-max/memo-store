// Security Rules Verification Specification for MemoStore
// Maps the 12 Dirty Dozen attack payloads against firestore.rules invariants.

export interface RuleTestVector {
  id: string;
  name: string;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  reason: string;
}

export const DIRTY_DOZEN_VECTORS: RuleTestVector[] = [
  {
    id: 'DD-01',
    name: 'Unverified Admin Email Spoof',
    path: '/products/hacked-item',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isSignedIn() mandates request.auth.token.email_verified == true'
  },
  {
    id: 'DD-02',
    name: 'Self-Privilege Escalation in /admins',
    path: '/admins/attackerUid',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Only existing verified admins may create /admins/{uid}'
  },
  {
    id: 'DD-03',
    name: 'Shadow Field Injection on Order',
    path: '/orders/ord_shadow_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidOrder() enforces strict keys().hasOnly(...) allowlist'
  },
  {
    id: 'DD-04',
    name: 'Customer Order Status Bypass to Delivered',
    path: '/orders/ord_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'Non-admin update restricts incoming().status == "payment_submitted"'
  },
  {
    id: 'DD-05',
    name: 'Customer Delivery Credential Tampering',
    path: '/orders/ord_1/delivery/cred_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Delivery subcollection writes are strictly restricted to isAdmin()'
  },
  {
    id: 'DD-06',
    name: 'Cross-Customer Order PII Snooping',
    path: '/orders/ord_victim',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    reason: 'allow get requires resource.data.userId == request.auth.uid or isAdmin()'
  },
  {
    id: 'DD-07',
    name: 'Orphaned Product Creation',
    path: '/products/prod_orphan',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'exists(/categories/$(incoming().categoryId)) blocks nonexistent category'
  },
  {
    id: 'DD-08',
    name: 'Public Coupon Enumeration',
    path: '/coupons',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    reason: 'allow list on /coupons is restricted to isRootAdmin()'
  },
  {
    id: 'DD-09',
    name: 'Document ID Poisoning',
    path: '/orders/invalid$$id',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidId() enforces ^[a-zA-Z0-9_\\-]+$ and <= 128 chars'
  },
  {
    id: 'DD-10',
    name: 'Client Timestamp Forgery',
    path: '/orders/ord_backdated',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'incoming().createdAt == request.time prevents client clock spoofing'
  },
  {
    id: 'DD-11',
    name: 'Unbounded Order Items Array Exhaustion',
    path: '/orders/ord_big_array',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidOrder() bounds items.size() <= 10'
  },
  {
    id: 'DD-12',
    name: 'Terminal State Order Mutation',
    path: '/orders/ord_cancelled',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'Non-admin updates require existing().status in [awaiting_payment, payment_submitted]'
  }
];
