import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, db, googleProvider, logFirestoreError, OperationType, ROOT_ADMIN_EMAIL } from '../firebase';
import { getArabicAuthErrorMessage, getFirebaseAuthErrorCode } from '../lib/authErrors';
import type {
  Affiliate,
  AffiliateLink,
  AffiliateReferral,
  AffiliateSavedProduct,
  AuditLog,
  Commission,
  Merchant,
  MvOrder,
  MvProduct,
  PaymentRecord,
  PlatformBanner,
  PlatformConfig,
  PlatformHomepageConfig,
  PlatformNotification,
  PlatformTestimonial,
  PlatformUser,
  ProductMedia,
  ReferralConfig,
  Settlement,
  Shipment,
  SupportTicket,
  Withdrawal,
} from './types';
import { DEFAULT_HOMEPAGE_CONFIG, DEFAULT_REFERRAL_CONFIG } from './operations';

export interface ToastMsg {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

const DEFAULT_CONFIG: PlatformConfig = {
  minWithdrawalAmount: 200,
  defaultPlatformFeePercent: 5,
  defaultShippingCost: 65,
  withdrawalMethodsLabel: 'محافظ الهاتف المحمول · التحويل البنكي',
  supportPhone: '01000000000',
  supportEmail: ROOT_ADMIN_EMAIL,
};

interface PlatformContextValue {
  user: User | null;
  authReady: boolean;
  authBusy: boolean;
  isAdmin: boolean;
  userProfile: PlatformUser | null;
  merchantProfile: Merchant | null;
  affiliateProfile: Affiliate | null;
  isApprovedMerchant: boolean;
  isApprovedAffiliate: boolean;
  platformConfig: PlatformConfig;
  homepageConfig: PlatformHomepageConfig;
  homepageConfigLoaded: boolean;
  referralConfig: ReferralConfig;
  publicBanners: PlatformBanner[];
  bannersLoaded: boolean;
  adminBanners: PlatformBanner[];
  publicTestimonials: PlatformTestimonial[];
  testimonialsLoaded: boolean;
  adminTestimonials: PlatformTestimonial[];
  // Data slices (strictly scoped by RBAC in Firestore listeners)
  publicProducts: MvProduct[];
  merchants: Merchant[];
  affiliates: Affiliate[];
  products: MvProduct[];
  productMedia: ProductMedia[];
  orders: MvOrder[];
  commissions: Commission[];
  shipments: Shipment[];
  payments: PaymentRecord[];
  withdrawals: Withdrawal[];
  settlements: Settlement[];
  notifications: PlatformNotification[];
  auditLogs: AuditLog[];
  savedProducts: AffiliateSavedProduct[];
  affiliateLinks: AffiliateLink[];
  referrals: AffiliateReferral[];
  supportTickets: SupportTicket[];
  loading: boolean;
  // Auth actions
  signInWithGoogle: () => Promise<User | null>;
  logout: () => Promise<void>;
  // Router
  currentPath: string;
  navigate: (path: string) => void;
  // Toasts
  toasts: ToastMsg[];
  showToast: (text: string, type?: 'success' | 'error' | 'info') => void;
  dismissToast: (id: string) => void;
}

const PlatformContext = createContext<PlatformContextValue | null>(null);

export function PlatformProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const authInFlightRef = useRef(false);

  const [userProfile, setUserProfile] = useState<PlatformUser | null>(null);
  const [merchantProfile, setMerchantProfile] = useState<Merchant | null>(null);
  const [affiliateProfile, setAffiliateProfile] = useState<Affiliate | null>(null);
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig>(DEFAULT_CONFIG);
  const [homepageConfig, setHomepageConfig] = useState<PlatformHomepageConfig>(DEFAULT_HOMEPAGE_CONFIG);
  const [homepageConfigLoaded, setHomepageConfigLoaded] = useState(false);
  const [referralConfig, setReferralConfig] = useState<ReferralConfig>(DEFAULT_REFERRAL_CONFIG);
  const [publicBanners, setPublicBanners] = useState<PlatformBanner[]>([]);
  const [bannersLoaded, setBannersLoaded] = useState(false);
  const [adminBanners, setAdminBanners] = useState<PlatformBanner[]>([]);
  const [publicTestimonials, setPublicTestimonials] = useState<PlatformTestimonial[]>([]);
  const [testimonialsLoaded, setTestimonialsLoaded] = useState(false);
  const [adminTestimonials, setAdminTestimonials] = useState<PlatformTestimonial[]>([]);

  const [publicProducts, setPublicProducts] = useState<MvProduct[]>([]);
  const [adminProducts, setAdminProducts] = useState<MvProduct[]>([]);
  const [merchantProducts, setMerchantProducts] = useState<MvProduct[]>([]);
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [affiliates, setAffiliates] = useState<Affiliate[]>([]);
  const [productMedia, setProductMedia] = useState<ProductMedia[]>([]);
  const [orders, setOrders] = useState<MvOrder[]>([]);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [notifications, setNotifications] = useState<PlatformNotification[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [savedProducts, setSavedProducts] = useState<AffiliateSavedProduct[]>([]);
  const [affiliateLinks, setAffiliateLinks] = useState<AffiliateLink[]>([]);
  const [referrals, setReferrals] = useState<AffiliateReferral[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);

  const [currentPath, setCurrentPath] = useState(() => window.location.pathname + window.location.search);
  const [toasts, setToasts] = useState<ToastMsg[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (text: string, type: 'success' | 'error' | 'info' = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
      window.setTimeout(() => dismissToast(id), 4200);
    },
    [dismissToast]
  );

  const navigate = useCallback((path: string) => {
    const normalized = path.startsWith('/') ? path : `/${path}`;
    if (normalized !== window.location.pathname + window.location.search) {
      window.history.pushState({}, '', normalized);
      setCurrentPath(normalized);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const handlePop = () => setCurrentPath(window.location.pathname + window.location.search);
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  const isAdmin = useMemo(() => {
    if (!user || !user.emailVerified || !user.email) return false;
    return user.email.toLowerCase() === ROOT_ADMIN_EMAIL.toLowerCase();
  }, [user]);

  const isApprovedMerchant = Boolean(merchantProfile && merchantProfile.status === 'approved');
  const isApprovedAffiliate = Boolean(affiliateProfile && affiliateProfile.status === 'approved');

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    if (authInFlightRef.current) return null;
    authInFlightRef.current = true;
    setAuthBusy(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      showToast('تم تسجيل الدخول بنجاح', 'success');
      return cred.user;
    } catch (err) {
      const code = getFirebaseAuthErrorCode(err);
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return null;
      }
      const msg = getArabicAuthErrorMessage(err);
      if (msg) showToast(msg, 'error');
      return null;
    } finally {
      authInFlightRef.current = false;
      setAuthBusy(false);
    }
  }, [showToast]);

  const logout = useCallback(async () => {
    await signOut(auth);
    showToast('تم تسجيل الخروج بنجاح', 'info');
    navigate('/');
  }, [showToast, navigate]);

  // Auth listener & user profile bootstrap
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      setAuthReady(true);

      if (!fbUser) {
        setUserProfile(null);
        setMerchantProfile(null);
        setAffiliateProfile(null);
        setOrders([]);
        setCommissions([]);
        setShipments([]);
        setPayments([]);
        setWithdrawals([]);
        setSettlements([]);
        setNotifications([]);
        setAuditLogs([]);
        setMerchants([]);
        setAffiliates([]);
        setAdminProducts([]);
        setAdminBanners([]);
        setAdminTestimonials([]);
        setMerchantProducts([]);
        setProductMedia([]);
        setSavedProducts([]);
        setAffiliateLinks([]);
        setReferrals([]);
        setSupportTickets([]);
        return;
      }

      if (fbUser.emailVerified) {
        try {
          const uRef = doc(db, 'users', fbUser.uid);
          const snap = await getDoc(uRef);
          if (!snap.exists()) {
            const isRoot = (fbUser.email || '').toLowerCase() === ROOT_ADMIN_EMAIL.toLowerCase();
            await setDoc(uRef, {
              uid: fbUser.uid,
              displayName: (fbUser.displayName || 'مستخدم المنصة').slice(0, 100),
              email: (fbUser.email || '').slice(0, 160),
              phone: '',
              role: isRoot ? 'admin' : 'pending',
              accountStatus: isRoot ? 'active' : 'pending',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch {
          // Listener below will handle profile state
        }
      }
    });
    return () => unsub();
  }, []);

  // Public listeners: platform_config + approved active products
  useEffect(() => {
    const unsubCfg = onSnapshot(
      doc(db, 'platform_config', 'main'),
      (snap) => {
        if (snap.exists()) {
          setPlatformConfig({ ...DEFAULT_CONFIG, ...(snap.data() as Partial<PlatformConfig>) });
        }
      },
      () => {
        // Keep defaults quietly if config isn't seeded yet
      }
    );

    const unsubPubProds = onSnapshot(
      query(
        collection(db, 'products'),
        where('status', '==', 'approved'),
        where('isActive', '==', true),
        limit(120)
      ),
      (snap) => {
        setPublicProducts(
          snap.docs.map((d) => ({ ...(d.data() as Omit<MvProduct, 'id'>), id: d.id }))
        );
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        logFirestoreError(err, OperationType.LIST, 'products[public]');
      }
    );

    const unsubHomeCfg = onSnapshot(
      doc(db, 'platform_homepage_config', 'main'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<PlatformHomepageConfig>;
          setHomepageConfig({
            sectionOrder:
              Array.isArray(data.sectionOrder) && data.sectionOrder.length > 0
                ? data.sectionOrder
                : DEFAULT_HOMEPAGE_CONFIG.sectionOrder,
            visibility: {
              ...DEFAULT_HOMEPAGE_CONFIG.visibility,
              ...(data.visibility || {}),
            },
            featuredProductIds: Array.isArray(data.featuredProductIds) ? data.featuredProductIds : [],
            bestsellerProductIds: Array.isArray(data.bestsellerProductIds) ? data.bestsellerProductIds : [],
            newestProductIds: Array.isArray(data.newestProductIds) ? data.newestProductIds : [],
            hiddenProductIds: Array.isArray(data.hiddenProductIds) ? data.hiddenProductIds : [],
            updatedAt: data.updatedAt,
          });
        } else {
          setHomepageConfig(DEFAULT_HOMEPAGE_CONFIG);
        }
        setHomepageConfigLoaded(true);
      },
      () => {
        setHomepageConfigLoaded(true);
      }
    );

    const unsubPubBanners = onSnapshot(
      query(collection(db, 'platform_banners'), where('isActive', '==', true), limit(50)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as Omit<PlatformBanner, 'id'>), id: d.id }))
          .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
        setPublicBanners(list);
        setBannersLoaded(true);
      },
      (err) => {
        setBannersLoaded(true);
        logFirestoreError(err, OperationType.LIST, 'platform_banners[public]');
      }
    );

    const unsubRefCfg = onSnapshot(
      doc(db, 'platform_referral_config', 'main'),
      (snap) => {
        if (snap.exists()) {
          setReferralConfig({ ...DEFAULT_REFERRAL_CONFIG, ...(snap.data() as Partial<ReferralConfig>) });
        } else {
          setReferralConfig(DEFAULT_REFERRAL_CONFIG);
        }
      },
      () => {
        // Keep defaults quietly if referral config isn't saved yet
      }
    );

    const unsubPubTestimonials = onSnapshot(
      query(collection(db, 'platform_testimonials'), where('isActive', '==', true), limit(50)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as Omit<PlatformTestimonial, 'id'>), id: d.id }))
          .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
        setPublicTestimonials(list);
        setTestimonialsLoaded(true);
      },
      (err) => {
        setTestimonialsLoaded(true);
        logFirestoreError(err, OperationType.LIST, 'platform_testimonials[public]');
      }
    );

    return () => {
      unsubCfg();
      unsubPubProds();
      unsubHomeCfg();
      unsubPubBanners();
      unsubRefCfg();
      unsubPubTestimonials();
    };
  }, []);

  // User own profile, merchant application, affiliate application, notifications
  useEffect(() => {
    if (!authReady || !user) return;

    const unsubUser = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        if (snap.exists()) setUserProfile(snap.data() as PlatformUser);
      },
      (err) => logFirestoreError(err, OperationType.GET, `users/${user.uid}`)
    );

    const unsubMerchant = onSnapshot(
      doc(db, 'merchants', user.uid),
      (snap) => {
        if (snap.exists()) {
          setMerchantProfile({ ...(snap.data() as Omit<Merchant, 'id'>), id: snap.id });
        } else {
          setMerchantProfile(null);
        }
      },
      () => setMerchantProfile(null)
    );

    const unsubAffiliate = onSnapshot(
      doc(db, 'affiliates', user.uid),
      (snap) => {
        if (snap.exists()) {
          setAffiliateProfile({ ...(snap.data() as Omit<Affiliate, 'id'>), id: snap.id });
        } else {
          setAffiliateProfile(null);
        }
      },
      () => setAffiliateProfile(null)
    );

    const unsubNotifs = onSnapshot(
      query(collection(db, 'notifications'), where('recipientUid', '==', user.uid), limit(80)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as Omit<PlatformNotification, 'id'>), id: d.id }))
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setNotifications(list);
      },
      (err) => logFirestoreError(err, OperationType.LIST, 'notifications')
    );

    return () => {
      unsubUser();
      unsubMerchant();
      unsubAffiliate();
      unsubNotifs();
    };
  }, [authReady, user]);

  // Role-scoped data listeners (strictly enforce RBAC query predicates)
  useEffect(() => {
    if (!authReady || !user) return;
    const unsubs: Array<() => void> = [];

    const sortByCreatedDesc = <T extends { createdAt?: { toMillis?: () => number } }>(items: T[]) =>
      [...items].sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));

    if (isAdmin) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'merchants'), limit(200)),
          (s) => setMerchants(sortByCreatedDesc(s.docs.map((d) => ({ ...(d.data() as Omit<Merchant, 'id'>), id: d.id })))),
          (e) => logFirestoreError(e, OperationType.LIST, 'merchants[admin]')
        ),
        onSnapshot(
          query(collection(db, 'affiliates'), limit(200)),
          (s) => setAffiliates(sortByCreatedDesc(s.docs.map((d) => ({ ...(d.data() as Omit<Affiliate, 'id'>), id: d.id })))),
          (e) => logFirestoreError(e, OperationType.LIST, 'affiliates[admin]')
        ),
        onSnapshot(
          query(collection(db, 'products'), limit(300)),
          (s) => setAdminProducts(sortByCreatedDesc(s.docs.map((d) => ({ ...(d.data() as Omit<MvProduct, 'id'>), id: d.id })))),
          (e) => logFirestoreError(e, OperationType.LIST, 'products[admin]')
        ),
        onSnapshot(
          query(collection(db, 'product_media'), limit(300)),
          (s) => setProductMedia(s.docs.map((d) => ({ ...(d.data() as Omit<ProductMedia, 'id'>), id: d.id }))),
          (e) => logFirestoreError(e, OperationType.LIST, 'product_media[admin]')
        ),
        onSnapshot(
          query(collection(db, 'orders'), limit(400)),
          (s) => setOrders(sortByCreatedDesc(s.docs.map((d) => ({ ...(d.data() as Omit<MvOrder, 'id'>), id: d.id })))),
          (e) => logFirestoreError(e, OperationType.LIST, 'orders[admin]')
        ),
        onSnapshot(
          query(collection(db, 'commissions'), limit(400)),
          (s) => setCommissions(sortByCreatedDesc(s.docs.map((d) => ({ ...(d.data() as Omit<Commission, 'id'>), id: d.id })))),
          (e) => logFirestoreError(e, OperationType.LIST, 'commissions[admin]')
        ),
        onSnapshot(
          query(collection(db, 'shipments'), limit(400)),
          (s) => setShipments(sortByCreatedDesc(s.docs.map((d) => ({ ...(d.data() as Omit<Shipment, 'id'>), id: d.id })))),
          (e) => logFirestoreError(e, OperationType.LIST, 'shipments[admin]')
        ),
        onSnapshot(
          query(collection(db, 'payments'), limit(400)),
          (s) => setPayments(sortByCreatedDesc(s.docs.map((d) => ({ ...(d.data() as Omit<PaymentRecord, 'id'>), id: d.id })))),
          (e) => logFirestoreError(e, OperationType.LIST, 'payments[admin]')
        ),
        onSnapshot(
          query(collection(db, 'withdrawals'), limit(300)),
          (s) => setWithdrawals(sortByCreatedDesc(s.docs.map((d) => ({ ...(d.data() as Omit<Withdrawal, 'id'>), id: d.id })))),
          (e) => logFirestoreError(e, OperationType.LIST, 'withdrawals[admin]')
        ),
        onSnapshot(
          query(collection(db, 'settlements'), limit(300)),
          (s) => setSettlements(sortByCreatedDesc(s.docs.map((d) => ({ ...(d.data() as Omit<Settlement, 'id'>), id: d.id })))),
          (e) => logFirestoreError(e, OperationType.LIST, 'settlements[admin]')
        ),
        onSnapshot(
          query(collection(db, 'audit_logs'), limit(200)),
          (s) => setAuditLogs(sortByCreatedDesc(s.docs.map((d) => ({ ...(d.data() as Omit<AuditLog, 'id'>), id: d.id })))),
          (e) => logFirestoreError(e, OperationType.LIST, 'audit_logs[admin]')
        ),
        onSnapshot(
          query(collection(db, 'platform_banners'), limit(100)),
          (s) =>
            setAdminBanners(
              s.docs
                .map((d) => ({ ...(d.data() as Omit<PlatformBanner, 'id'>), id: d.id }))
                .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
            ),
          (e) => logFirestoreError(e, OperationType.LIST, 'platform_banners[admin]')
        ),
        onSnapshot(
          query(collection(db, 'affiliate_referrals'), limit(200)),
          (s) => setReferrals(sortByCreatedDesc(s.docs.map((d) => ({ ...(d.data() as Omit<AffiliateReferral, 'id'>), id: d.id })))),
          (e) => logFirestoreError(e, OperationType.LIST, 'affiliate_referrals[admin]')
        ),
        onSnapshot(
          query(collection(db, 'support_tickets'), limit(200)),
          (s) => setSupportTickets(sortByCreatedDesc(s.docs.map((d) => ({ ...(d.data() as Omit<SupportTicket, 'id'>), id: d.id })))),
          (e) => logFirestoreError(e, OperationType.LIST, 'support_tickets[admin]')
        ),
        onSnapshot(
          query(collection(db, 'affiliate_links'), limit(300)),
          (s) => setAffiliateLinks(sortByCreatedDesc(s.docs.map((d) => ({ ...(d.data() as Omit<AffiliateLink, 'id'>), id: d.id })))),
          (e) => logFirestoreError(e, OperationType.LIST, 'affiliate_links[admin]')
        ),
        onSnapshot(
          query(collection(db, 'platform_testimonials'), limit(100)),
          (s) =>
            setAdminTestimonials(
              s.docs
                .map((d) => ({ ...(d.data() as Omit<PlatformTestimonial, 'id'>), id: d.id }))
                .sort((a, b) => {
                  if (a.isActive !== b.isActive) return a.isActive ? 1 : -1;
                  return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
                })
            ),
          (e) => logFirestoreError(e, OperationType.LIST, 'platform_testimonials[admin]')
        )
      );
    } else if (merchantProfile) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'products'), where('merchantUid', '==', user.uid), limit(200)),
          (s) => setMerchantProducts(sortByCreatedDesc(s.docs.map((d) => ({ ...(d.data() as Omit<MvProduct, 'id'>), id: d.id })))),
          (e) => logFirestoreError(e, OperationType.LIST, 'products[merchant]')
        ),
        onSnapshot(
          query(collection(db, 'product_media'), where('merchantUid', '==', user.uid), limit(200)),
          (s) => setProductMedia(s.docs.map((d) => ({ ...(d.data() as Omit<ProductMedia, 'id'>), id: d.id }))),
          (e) => logFirestoreError(e, OperationType.LIST, 'product_media[merchant]')
        ),
        onSnapshot(
          query(collection(db, 'orders'), where('merchantUid', '==', user.uid), limit(300)),
          (s) => setOrders(sortByCreatedDesc(s.docs.map((d) => ({ ...(d.data() as Omit<MvOrder, 'id'>), id: d.id })))),
          (e) => logFirestoreError(e, OperationType.LIST, 'orders[merchant]')
        ),
        onSnapshot(
          query(collection(db, 'shipments'), where('merchantUid', '==', user.uid), limit(300)),
          (s) => setShipments(sortByCreatedDesc(s.docs.map((d) => ({ ...(d.data() as Omit<Shipment, 'id'>), id: d.id })))),
          (e) => logFirestoreError(e, OperationType.LIST, 'shipments[merchant]')
        ),
        onSnapshot(
          query(collection(db, 'payments'), where('merchantUid', '==', user.uid), limit(300)),
          (s) => setPayments(sortByCreatedDesc(s.docs.map((d) => ({ ...(d.data() as Omit<PaymentRecord, 'id'>), id: d.id })))),
          (e) => logFirestoreError(e, OperationType.LIST, 'payments[merchant]')
        ),
        onSnapshot(
          query(collection(db, 'settlements'), where('partyUid', '==', user.uid), limit(200)),
          (s) => setSettlements(sortByCreatedDesc(s.docs.map((d) => ({ ...(d.data() as Omit<Settlement, 'id'>), id: d.id })))),
          (e) => logFirestoreError(e, OperationType.LIST, 'settlements[merchant]')
        )
      );
    } else if (affiliateProfile) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'orders'), where('affiliateUid', '==', user.uid), limit(300)),
          (s) => setOrders(sortByCreatedDesc(s.docs.map((d) => ({ ...(d.data() as Omit<MvOrder, 'id'>), id: d.id })))),
          (e) => logFirestoreError(e, OperationType.LIST, 'orders[affiliate]')
        ),
        onSnapshot(
          query(collection(db, 'commissions'), where('affiliateUid', '==', user.uid), limit(300)),
          (s) => setCommissions(sortByCreatedDesc(s.docs.map((d) => ({ ...(d.data() as Omit<Commission, 'id'>), id: d.id })))),
          (e) => logFirestoreError(e, OperationType.LIST, 'commissions[affiliate]')
        ),
        onSnapshot(
          query(collection(db, 'shipments'), where('affiliateUid', '==', user.uid), limit(300)),
          (s) => setShipments(sortByCreatedDesc(s.docs.map((d) => ({ ...(d.data() as Omit<Shipment, 'id'>), id: d.id })))),
          (e) => logFirestoreError(e, OperationType.LIST, 'shipments[affiliate]')
        ),
        onSnapshot(
          query(collection(db, 'withdrawals'), where('affiliateUid', '==', user.uid), limit(200)),
          (s) => setWithdrawals(sortByCreatedDesc(s.docs.map((d) => ({ ...(d.data() as Omit<Withdrawal, 'id'>), id: d.id })))),
          (e) => logFirestoreError(e, OperationType.LIST, 'withdrawals[affiliate]')
        ),
        onSnapshot(
          query(collection(db, 'affiliate_saved_products'), where('affiliateUid', '==', user.uid), limit(200)),
          (s) => setSavedProducts(sortByCreatedDesc(s.docs.map((d) => ({ ...(d.data() as Omit<AffiliateSavedProduct, 'id'>), id: d.id })))),
          (e) => logFirestoreError(e, OperationType.LIST, 'affiliate_saved_products[affiliate]')
        ),
        onSnapshot(
          query(collection(db, 'affiliate_links'), where('affiliateUid', '==', user.uid), limit(200)),
          (s) => setAffiliateLinks(sortByCreatedDesc(s.docs.map((d) => ({ ...(d.data() as Omit<AffiliateLink, 'id'>), id: d.id })))),
          (e) => logFirestoreError(e, OperationType.LIST, 'affiliate_links[affiliate]')
        ),
        onSnapshot(
          query(collection(db, 'affiliate_referrals'), where('referrerUid', '==', user.uid), limit(200)),
          (s) => setReferrals(sortByCreatedDesc(s.docs.map((d) => ({ ...(d.data() as Omit<AffiliateReferral, 'id'>), id: d.id })))),
          (e) => logFirestoreError(e, OperationType.LIST, 'affiliate_referrals[affiliate]')
        ),
        onSnapshot(
          query(collection(db, 'support_tickets'), where('userUid', '==', user.uid), limit(100)),
          (s) => setSupportTickets(sortByCreatedDesc(s.docs.map((d) => ({ ...(d.data() as Omit<SupportTicket, 'id'>), id: d.id })))),
          (e) => logFirestoreError(e, OperationType.LIST, 'support_tickets[affiliate]')
        )
      );
      if (isApprovedAffiliate) {
        unsubs.push(
          onSnapshot(
            query(collection(db, 'product_media'), limit(300)),
            (s) => setProductMedia(s.docs.map((d) => ({ ...(d.data() as Omit<ProductMedia, 'id'>), id: d.id }))),
            (e) => logFirestoreError(e, OperationType.LIST, 'product_media[affiliate]')
          )
        );
      }
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, user, isAdmin, merchantProfile, affiliateProfile, isApprovedAffiliate]);

  const products = useMemo(() => {
    if (isAdmin) return adminProducts;
    if (merchantProfile) return merchantProducts;
    return publicProducts;
  }, [isAdmin, merchantProfile, adminProducts, merchantProducts, publicProducts]);

  const value: PlatformContextValue = {
    user,
    authReady,
    authBusy,
    isAdmin,
    userProfile,
    merchantProfile,
    affiliateProfile,
    isApprovedMerchant,
    isApprovedAffiliate,
    platformConfig,
    homepageConfig,
    homepageConfigLoaded,
    referralConfig,
    publicBanners,
    bannersLoaded,
    adminBanners,
    publicTestimonials,
    testimonialsLoaded,
    adminTestimonials,
    publicProducts,
    merchants,
    affiliates,
    products,
    productMedia,
    orders,
    commissions,
    shipments,
    payments,
    withdrawals,
    settlements,
    notifications,
    auditLogs,
    savedProducts,
    affiliateLinks,
    referrals,
    supportTickets,
    loading,
    signInWithGoogle,
    logout,
    currentPath,
    navigate,
    toasts,
    showToast,
    dismissToast,
  };

  return <PlatformContext.Provider value={value}>{children}</PlatformContext.Provider>;
}

export function usePlatform() {
  const ctx = useContext(PlatformContext);
  if (!ctx) throw new Error('usePlatform must be used within PlatformProvider');
  return ctx;
}
