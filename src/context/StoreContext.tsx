import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  getArabicFirestoreErrorMessage,
  googleProvider,
  handleFirestoreError,
  logFirestoreError,
  OperationType,
  ROOT_ADMIN_EMAIL,
} from '../firebase';
import { initMarketingTrackers, trackConversionEvent } from '../lib/analytics';
import { getArabicAuthErrorMessage, getFirebaseAuthErrorCode } from '../lib/authErrors';
import { getCartLineKey } from '../lib/cartUtils';
import { DROPSHIPPING_HOMEPAGE_CONFIG } from '../lib/seedData';
import { isLegacySubscriptionCategory, isLegacySubscriptionProduct } from '../lib/validation';
import type {
  Banner,
  CartItem,
  Category,
  Coupon,
  Ebook,
  FaqItem,
  HomepageConfig,
  LibraryEntitlement,
  Order,
  PaymentGateway,
  Product,
  Review,
  ShippingConfig,
  ShippingZone,
  StoreSettings,
  UserNotification,
  UserProfile,
  WhatsAppNumberItem,
} from '../types';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

const DEFAULT_SETTINGS: StoreSettings = {
  storeName: 'MemoStore',
  announcementAr: 'أهلاً بك في MemoStore — إلكترونيات وإكسسوارات وأجهزة منزلية مع الدفع عند الاستلام',
  showAnnouncement: false,
  vodafoneCashNumber: '01000000000',
  instaPayHandle: 'memostore@instapay',
  otherWalletsInfo: 'الدفع عند الاستلام هو وسيلة الدفع الأساسية لجميع الطلبات.',
  whatsappNumber: '201000000000',
  supportEmail: 'support@memostore.eg',
  facebookUrl: '',
  instagramUrl: '',
  tiktokUrl: '',
  gaMeasurementId: '',
  metaPixelId: '',
};

const DEFAULT_SHIPPING_CONFIG: ShippingConfig = {
  freeShippingEnabled: false,
  freeShippingThreshold: 0,
  defaultShippingCost: 0,
  notesAr: 'يتم احتساب تكلفة الشحن وفقاً لأسعار المحافظات المحددة في لوحة الإدارة.',
};

export const DEFAULT_HOMEPAGE_CONFIG: HomepageConfig = DROPSHIPPING_HOMEPAGE_CONFIG;

interface StoreContextValue {
  user: User | null;
  authReady: boolean;
  authBusy: boolean;
  authError: string | null;
  clearAuthError: () => void;
  isAdmin: boolean;
  userProfile: UserProfile | null;
  categories: Category[];
  products: Product[];
  allCategories: Category[];
  allProducts: Product[];
  ebooks: Ebook[];
  banners: Banner[];
  faqs: FaqItem[];
  reviews: Review[];
  paymentGateways: PaymentGateway[];
  whatsappNumbers: WhatsAppNumberItem[];
  shippingZones: ShippingZone[];
  shippingConfig: ShippingConfig;
  orders: Order[];
  wishlistIds: string[];
  libraryItems: LibraryEntitlement[];
  libraryEbookIds: string[];
  notifications: UserNotification[];
  settings: StoreSettings;
  homepageConfig: HomepageConfig;
  catalogLoading: boolean;
  cart: CartItem[];
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  appliedCoupon: Coupon | null;
  currentPath: string;
  navigate: (path: string) => void;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  addToCart: (productId: string, quantity?: number, openDrawer?: boolean, selectedOption?: string) => void;
  removeFromCart: (productId: string, selectedOption?: string) => void;
  updateCartQuantity: (productId: string, quantity: number, selectedOption?: string) => void;
  clearCart: () => void;
  applyCouponCode: (code: string) => Promise<void>;
  removeCoupon: () => void;
  toggleWishlist: (productId: string) => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  toasts: ToastMessage[];
  showToast: (text: string, type?: 'success' | 'error' | 'info') => void;
  dismissToast: (id: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const CART_STORAGE_KEY = 'memostore_cart_v1';

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const authInFlightRef = useRef(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  const [rawCategories, setRawCategories] = useState<Category[]>([]);
  const [rawProducts, setRawProducts] = useState<Product[]>([]);
  const [ebooks, setEbooks] = useState<Ebook[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [paymentGateways, setPaymentGateways] = useState<PaymentGateway[]>([]);
  const [whatsappNumbers, setWhatsappNumbers] = useState<WhatsAppNumberItem[]>([]);
  const [shippingZones, setShippingZones] = useState<ShippingZone[]>([]);
  const [shippingConfig, setShippingConfig] = useState<ShippingConfig>(DEFAULT_SHIPPING_CONFIG);
  const [orders, setOrders] = useState<Order[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [libraryItems, setLibraryItems] = useState<LibraryEntitlement[]>([]);
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [homepageConfig, setHomepageConfig] = useState<HomepageConfig>(DEFAULT_HOMEPAGE_CONFIG);
  const [catalogLoading, setCatalogLoading] = useState(true);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);

  const [currentPath, setCurrentPath] = useState(() => {
    return window.location.pathname + window.location.search;
  });

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (text: string, type: 'success' | 'error' | 'info' = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
      setTimeout(() => {
        dismissToast(id);
      }, 4200);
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
    const handlePop = () => {
      setCurrentPath(window.location.pathname + window.location.search);
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  const isAdmin = useMemo(() => {
    if (!user || !user.emailVerified || !user.email) return false;
    return user.email.toLowerCase() === ROOT_ADMIN_EMAIL.toLowerCase();
  }, [user]);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  // Handle Google OAuth redirect result if fallback redirect flow was triggered
  useEffect(() => {
    let active = true;
    getRedirectResult(auth)
      .then((result) => {
        if (!active || !result?.user) return;
        setAuthError(null);
        showToast('تم تسجيل الدخول بنجاح', 'success');
      })
      .catch((err) => {
        if (!active) return;
        const code = getFirebaseAuthErrorCode(err);
        if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
          return;
        }
        console.error('[MemoStore Auth Redirect Error]', {
          code: code || 'unknown',
          hostname: typeof window !== 'undefined' ? window.location.hostname : '',
          err,
        });
        const msg = getArabicAuthErrorMessage(err);
        if (msg) {
          setAuthError(msg);
          showToast(msg, 'error');
        }
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  // Auth listener & user profile bootstrap (supports Google and verified Email/Password users)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (!firebaseUser) {
        setUserProfile(null);
        setWishlistIds([]);
        setLibraryItems([]);
        setNotifications([]);
        setOrders([]);
        return;
      }

      setAuthError(null);

      try {
        const userRef = doc(db, 'users', firebaseUser.uid);
        const userSnap = await getDoc(userRef);
        if (!userSnap.exists() && firebaseUser.emailVerified) {
          const initialProfile: UserProfile = {
            uid: firebaseUser.uid,
            displayName: (firebaseUser.displayName || 'عميل MemoStore').slice(0, 100),
            email: (firebaseUser.email || '').slice(0, 160),
            phone: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(userRef, initialProfile);
        }
      } catch {
        // Handled by user profile listener if needed
      }
    });
    return () => unsub();
  }, []);

  // Public Catalog Listeners (Categories, Products, Banners, FAQs, Settings)
  useEffect(() => {
    let loadedCats = false;
    let loadedProds = false;
    const markReady = () => {
      if (loadedCats && loadedProds) setCatalogLoading(false);
    };

    const unsubCats = onSnapshot(
      query(collection(db, 'categories'), orderBy('sortOrder', 'asc')),
      (snap) => {
        setRawCategories(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) })));
        loadedCats = true;
        markReady();
      },
      (err) => {
        loadedCats = true;
        markReady();
        handleFirestoreError(err, OperationType.LIST, 'categories');
      }
    );

    const unsubProds = onSnapshot(
      query(collection(db, 'products'), orderBy('salesCount', 'desc')),
      (snap) => {
        setRawProducts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) })));
        loadedProds = true;
        markReady();
      },
      (err) => {
        loadedProds = true;
        markReady();
        handleFirestoreError(err, OperationType.LIST, 'products');
      }
    );

    const unsubBanners = onSnapshot(
      query(collection(db, 'banners'), orderBy('sortOrder', 'asc')),
      (snap) => {
        setBanners(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Banner, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'banners')
    );

    const unsubFaqs = onSnapshot(
      query(collection(db, 'faqs'), orderBy('sortOrder', 'asc')),
      (snap) => {
        setFaqs(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FaqItem, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'faqs')
    );

    const unsubGateways = onSnapshot(
      query(collection(db, 'paymentGateways'), orderBy('sortOrder', 'asc')),
      (snap) => {
        setPaymentGateways(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentGateway, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'paymentGateways')
    );

    const unsubWhatsapp = onSnapshot(
      query(collection(db, 'whatsappNumbers'), orderBy('sortOrder', 'asc')),
      (snap) => {
        setWhatsappNumbers(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WhatsAppNumberItem, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'whatsappNumbers')
    );

    const unsubSettings = onSnapshot(
      doc(db, 'settings', 'store'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as StoreSettings;
          setSettings(data);
          initMarketingTrackers(data.gaMeasurementId, data.metaPixelId);
        }
      },
      () => {
        // If store settings haven't been created yet, keep defaults silently
      }
    );

    const unsubHomepageConfig = onSnapshot(
      doc(db, 'homepageConfigs', 'main'),
      (snap) => {
        if (snap.exists()) {
          setHomepageConfig({
            ...DEFAULT_HOMEPAGE_CONFIG,
            ...(snap.data() as Partial<HomepageConfig>),
          });
        }
      },
      () => {
        // Keep defaults silently if homepage config doc hasn't been saved yet
      }
    );

    const unsubShippingZones = onSnapshot(
      query(collection(db, 'shippingZones'), orderBy('sortOrder', 'asc')),
      (snap) => {
        setShippingZones(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ShippingZone, 'id'>) }))
        );
      },
      (err) => logFirestoreError(err, OperationType.LIST, 'shippingZones')
    );

    const unsubShippingConfig = onSnapshot(
      doc(db, 'shippingConfigs', 'main'),
      (snap) => {
        if (snap.exists()) {
          setShippingConfig({
            ...DEFAULT_SHIPPING_CONFIG,
            ...(snap.data() as Partial<ShippingConfig>),
          });
        }
      },
      () => {
        // Keep defaults silently if shipping config doc hasn't been created yet
      }
    );

    const unsubEbooks = onSnapshot(
      query(collection(db, 'ebooks'), where('isPublished', '==', true)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as Omit<Ebook, 'id'>), id: d.id }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setEbooks(list);
      },
      (err) => logFirestoreError(err, OperationType.LIST, 'ebooks')
    );

    return () => {
      unsubCats();
      unsubProds();
      unsubEbooks();
      unsubBanners();
      unsubFaqs();
      unsubGateways();
      unsubWhatsapp();
      unsubSettings();
      unsubHomepageConfig();
      unsubShippingZones();
      unsubShippingConfig();
    };
  }, []);

  // Reviews listener: approved publicly, or all if root admin
  useEffect(() => {
    const q = isAdmin
      ? query(collection(db, 'reviews'), orderBy('createdAt', 'desc'))
      : query(collection(db, 'reviews'), where('isApproved', '==', true));

    const unsub = onSnapshot(
      q,
      (snap) => {
        setReviews(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Review, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'reviews')
    );
    return () => unsub();
  }, [isAdmin]);

  // Authenticated User Listeners: profile, wishlist, notifications, orders
  useEffect(() => {
    if (!authReady || !user) return;

    const unsubProfile = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        if (snap.exists()) {
          setUserProfile(snap.data() as UserProfile);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${user.uid}`)
    );

    const unsubWishlist = onSnapshot(
      collection(db, 'users', user.uid, 'wishlist'),
      (snap) => {
        setWishlistIds(snap.docs.map((d) => d.id));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${user.uid}/wishlist`)
    );

    const unsubNotifs = onSnapshot(
      query(collection(db, 'users', user.uid, 'notifications'), orderBy('createdAt', 'desc')),
      (snap) => {
        setNotifications(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserNotification, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${user.uid}/notifications`)
    );

    const ordersQuery = isAdmin
      ? query(collection(db, 'orders'), orderBy('createdAt', 'desc'))
      : query(collection(db, 'orders'), where('userId', '==', user.uid));

    const unsubOrders = onSnapshot(
      ordersQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }));
        list.sort((a, b) => {
          const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
          const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
          return tb - ta;
        });
        setOrders(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
    );

    const unsubLibrary = onSnapshot(
      collection(db, 'users', user.uid, 'library'),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as LibraryEntitlement)
          .sort((a, b) => {
            const ta = (a.grantedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.grantedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setLibraryItems(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${user.uid}/library`)
    );

    return () => {
      unsubProfile();
      unsubWishlist();
      unsubLibrary();
      unsubNotifs();
      unsubOrders();
    };
  }, [authReady, user, isAdmin]);

  const signInWithGoogle = useCallback(async () => {
    if (authInFlightRef.current) return;
    authInFlightRef.current = true;
    setAuthBusy(true);
    setAuthError(null);

    try {
      await signInWithPopup(auth, googleProvider);
      setAuthError(null);
      showToast('تم تسجيل الدخول بنجاح', 'success');
    } catch (err) {
      const code = getFirebaseAuthErrorCode(err);
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError(null);
        return;
      }

      console.error('[MemoStore Google Auth Error]', {
        code: code || 'unknown',
        hostname: typeof window !== 'undefined' ? window.location.hostname : '',
        authDomain: auth.config.authDomain,
        err,
      });

      const inIframe = typeof window !== 'undefined' && window.self !== window.top;
      if (
        !inIframe &&
        (code === 'auth/popup-blocked' ||
          code === 'auth/operation-not-supported-in-this-environment')
      ) {
        try {
          showToast('جارٍ التحويل لصفحة تسجيل الدخول عبر جوجل...', 'info');
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          const redirectCode = getFirebaseAuthErrorCode(redirectErr);
          console.error('[MemoStore Google Redirect Fallback Error]', {
            code: redirectCode || 'unknown',
            hostname: typeof window !== 'undefined' ? window.location.hostname : '',
            err: redirectErr,
          });
          const redirectMsg = getArabicAuthErrorMessage(redirectErr);
          if (redirectMsg) {
            setAuthError(redirectMsg);
            showToast(redirectMsg, 'error');
          }
          return;
        }
      }

      const message = getArabicAuthErrorMessage(err);
      if (message) {
        setAuthError(message);
        showToast(message, 'error');
      }
    } finally {
      authInFlightRef.current = false;
      setAuthBusy(false);
    }
  }, [showToast]);

  const logout = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
    showToast('تم تسجيل الخروج', 'info');
  }, [showToast]);

  const categories = useMemo(
    () => rawCategories.filter((cat) => !isLegacySubscriptionCategory(cat)),
    [rawCategories]
  );

  const products = useMemo(
    () => rawProducts.filter((prod) => !isLegacySubscriptionProduct(prod)),
    [rawProducts]
  );

  const addToCart = useCallback(
    (productId: string, quantity = 1, openDrawer = true, selectedOption?: string) => {
      const product = products.find((p) => p.id === productId);
      const ebook = !product ? ebooks.find((b) => b.id === productId && b.isPublished) : null;

      if (!product && !ebook) {
        showToast('هذا المنتج غير متوفر حالياً', 'error');
        return;
      }

      if (product && (!product.inStock || product.stockCount <= 0)) {
        showToast('هذا المنتج غير متوفر حالياً', 'error');
        return;
      }

      const defaultVariantOption =
        !selectedOption && product?.variants && product.variants.length > 0
          ? product.variants
              .map((v) => v.options?.[0] || '')
              .filter(Boolean)
              .join(' · ')
          : '';
      const resolvedOption = (selectedOption || defaultVariantOption).trim() || undefined;
      const targetLineKey = getCartLineKey(productId, resolvedOption);

      const itemTitle = product ? product.nameAr : ebook!.title;
      const itemPrice = product
        ? product.discountedPrice
        : typeof ebook!.discountPrice === 'number'
        ? ebook!.discountPrice
        : ebook!.price;

      setCart((prev) => {
        const existing = prev.find((i) => getCartLineKey(i.productId, i.selectedOption) === targetLineKey);
        if (existing) {
          const maxAllow = product ? Math.min(20, Math.max(1, product.stockCount)) : 10;
          const nextQty = Math.min(maxAllow, existing.quantity + quantity);
          return prev.map((i) =>
            getCartLineKey(i.productId, i.selectedOption) === targetLineKey ? { ...i, quantity: nextQty } : i
          );
        }
        if (prev.length >= 10) {
          showToast('الحد الأقصى للطلب الواحد هو 10 منتجات مختلفة', 'error');
          return prev;
        }
        return [
          ...prev,
          resolvedOption
            ? { productId, quantity: Math.min(10, quantity), selectedOption: resolvedOption }
            : { productId, quantity: Math.min(10, quantity) },
        ];
      });
      trackConversionEvent('add_to_cart', {
        currency: 'EGP',
        value: itemPrice * quantity,
        item_name: itemTitle,
      });
      showToast(`تمت إضافة "${itemTitle}" إلى السلة`, 'success');
      if (openDrawer) setCartOpen(true);
    },
    [products, ebooks, showToast]
  );

  const removeFromCart = useCallback((productId: string, selectedOption?: string) => {
    const targetKey = getCartLineKey(productId, selectedOption);
    setCart((prev) =>
      prev.filter((i) =>
        selectedOption !== undefined
          ? getCartLineKey(i.productId, i.selectedOption) !== targetKey
          : i.productId !== productId
      )
    );
  }, []);

  const updateCartQuantity = useCallback((productId: string, quantity: number, selectedOption?: string) => {
    const targetKey = getCartLineKey(productId, selectedOption);
    if (quantity <= 0) {
      setCart((prev) =>
        prev.filter((i) =>
          selectedOption !== undefined
            ? getCartLineKey(i.productId, i.selectedOption) !== targetKey
            : i.productId !== productId
        )
      );
      return;
    }
    setCart((prev) =>
      prev.map((i) => {
        const match =
          selectedOption !== undefined
            ? getCartLineKey(i.productId, i.selectedOption) === targetKey
            : i.productId === productId;
        return match ? { ...i, quantity: Math.min(20, quantity) } : i;
      })
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setAppliedCoupon(null);
  }, []);

  const applyCouponCode = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim().toUpperCase();
      if (!code || !/^[A-Z0-9_-]{2,32}$/.test(code)) {
        showToast('صيغة كود الخصم غير صالحة', 'error');
        return;
      }
      if (!user) {
        showToast('يرجى تسجيل الدخول أولاً لتطبيق كود الخصم', 'info');
        return;
      }
      try {
        const snap = await getDoc(doc(db, 'coupons', code));
        if (!snap.exists()) {
          showToast('كود الخصم غير موجود', 'error');
          return;
        }
        const coupon = snap.data() as Coupon;
        if (!coupon.isActive) {
          showToast('هذا الكوبون غير مفعل حالياً', 'error');
          return;
        }
        if (coupon.maxUses > 0 && coupon.usedCount >= coupon.maxUses) {
          showToast('تم استهلاك الحد الأقصى لهذا الكوبون', 'error');
          return;
        }
        if (coupon.expiresAt) {
          const exp = new Date(coupon.expiresAt);
          if (!Number.isNaN(exp.getTime()) && exp.getTime() < Date.now()) {
            showToast('انتهت صلاحية كود الخصم', 'error');
            return;
          }
        }
        setAppliedCoupon(coupon);
        showToast(`تم تطبيق كود الخصم ${coupon.code} بنجاح`, 'success');
      } catch (err) {
        logFirestoreError(err, OperationType.GET, `coupons/${code}`);
        showToast(
          getArabicFirestoreErrorMessage(err, 'تعذر التحقق من كود الخصم حالياً. حاول مرة أخرى.'),
          'error'
        );
      }
    },
    [user, showToast]
  );

  const removeCoupon = useCallback(() => {
    setAppliedCoupon(null);
  }, []);

  const toggleWishlist = useCallback(
    async (productId: string) => {
      if (!user) {
        showToast('سجّل الدخول لحفظ المنتجات في المفضلة', 'info');
        await signInWithGoogle();
        return;
      }
      const ref = doc(db, 'users', user.uid, 'wishlist', productId);
      const exists = wishlistIds.includes(productId);
      try {
        if (exists) {
          await deleteDoc(ref);
          showToast('تمت الإزالة من المفضلة', 'info');
        } else {
          await setDoc(ref, {
            productId,
            userId: user.uid,
            addedAt: serverTimestamp(),
          });
          showToast('تمت الإضافة إلى المفضلة', 'success');
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/wishlist/${productId}`);
      }
    },
    [user, wishlistIds, showToast, signInWithGoogle]
  );

  const markNotificationRead = useCallback(
    async (notificationId: string) => {
      if (!user) return;
      const ref = doc(db, 'users', user.uid, 'notifications', notificationId);
      try {
        await updateDoc(ref, {
          isRead: true,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/notifications/${notificationId}`);
      }
    },
    [user]
  );

  const libraryEbookIds = useMemo(
    () => libraryItems.map((item) => item.ebookId),
    [libraryItems]
  );

  // Strip any legacy digital subscription item that may have been persisted in localStorage cart before migration
  useEffect(() => {
    if (catalogLoading || rawProducts.length === 0) return;
    const legacyIds = new Set(
      rawProducts.filter((p) => isLegacySubscriptionProduct(p)).map((p) => p.id)
    );
    if (legacyIds.size === 0) return;
    setCart((prev) => {
      const next = prev.filter((item) => !legacyIds.has(item.productId));
      return next.length === prev.length ? prev : next;
    });
  }, [catalogLoading, rawProducts]);

  const value: StoreContextValue = {
    user,
    authReady,
    authBusy,
    authError,
    clearAuthError,
    isAdmin,
    userProfile,
    categories,
    products,
    allCategories: rawCategories,
    allProducts: rawProducts,
    ebooks,
    banners,
    faqs,
    reviews,
    paymentGateways,
    whatsappNumbers,
    shippingZones,
    shippingConfig,
    orders,
    wishlistIds,
    libraryItems,
    libraryEbookIds,
    notifications,
    settings,
    homepageConfig,
    catalogLoading,
    cart,
    cartOpen,
    setCartOpen,
    appliedCoupon,
    currentPath,
    navigate,
    signInWithGoogle,
    logout,
    addToCart,
    removeFromCart,
    updateCartQuantity,
    clearCart,
    applyCouponCode,
    removeCoupon,
    toggleWishlist,
    markNotificationRead,
    toasts,
    showToast,
    dismissToast,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
