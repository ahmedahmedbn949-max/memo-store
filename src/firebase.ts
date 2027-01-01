import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  browserSessionPersistence,
  getAuth,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  type Auth,
  type PopupRedirectResolver,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  type Firestore,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../firebase-applet-config.json';

interface AuthEventConsumerLike {
  pendingPromise?: unknown;
  pollId?: number | null;
  resolve?: (cred: unknown) => void;
  reject?: (err: unknown) => void;
  onAuthEvent?: (event: unknown) => Promise<void> | void;
}

interface AuthEventManagerLike {
  registerConsumer: (consumer: AuthEventConsumerLike) => void;
}

type ResolverConstructor = new () => {
  _initialize(authInstance: Auth): Promise<AuthEventManagerLike>;
};

function createSafePopupRedirectResolver(): PopupRedirectResolver {
  const BaseResolver = browserPopupRedirectResolver as unknown as ResolverConstructor;
  if (typeof BaseResolver !== 'function') {
    return browserPopupRedirectResolver;
  }

  class SafePopupRedirectResolver extends BaseResolver {
    async _initialize(authInstance: Auth): Promise<AuthEventManagerLike> {
      const manager = await super._initialize(authInstance);
      const taggedManager = manager as AuthEventManagerLike & { __memoSafePatched?: boolean };
      if (taggedManager && typeof taggedManager.registerConsumer === 'function' && !taggedManager.__memoSafePatched) {
        taggedManager.__memoSafePatched = true;
        const origRegister = taggedManager.registerConsumer.bind(taggedManager);
        taggedManager.registerConsumer = (consumer: AuthEventConsumerLike) => {
          const taggedConsumer = consumer as AuthEventConsumerLike & { __memoSafePatched?: boolean };
          if (taggedConsumer && !taggedConsumer.__memoSafePatched) {
            taggedConsumer.__memoSafePatched = true;

            if (typeof taggedConsumer.resolve === 'function') {
              const origResolve = taggedConsumer.resolve.bind(taggedConsumer);
              taggedConsumer.resolve = (cred: unknown) => {
                if (!taggedConsumer.pendingPromise) return;
                origResolve(cred);
              };
            }

            if (typeof taggedConsumer.reject === 'function') {
              const origReject = taggedConsumer.reject.bind(taggedConsumer);
              taggedConsumer.reject = (err: unknown) => {
                if (!taggedConsumer.pendingPromise) return;
                origReject(err);
              };
            }

            if (typeof taggedConsumer.onAuthEvent === 'function') {
              const origOnAuthEvent = taggedConsumer.onAuthEvent.bind(taggedConsumer);
              taggedConsumer.onAuthEvent = async (event: unknown) => {
                if (!taggedConsumer.pendingPromise) return;
                if (typeof taggedConsumer.pollId === 'number') {
                  window.clearTimeout(taggedConsumer.pollId);
                  taggedConsumer.pollId = null;
                }
                return origOnAuthEvent(event);
              };
            }
          }
          return origRegister(consumer);
        };
      }
      return manager;
    }
  }

  return SafePopupRedirectResolver as unknown as PopupRedirectResolver;
}

const app = initializeApp(firebaseConfig);
const isBrowser = typeof window !== 'undefined';

let dbInstance: Firestore;
try {
  // Force long-polling in browsers to avoid WebChannel streaming hangs behind
  // proxies, VPNs, mobile networks, or sandboxed preview iframes that trigger
  // the 10-second "Could not reach Cloud Firestore backend" offline timeout.
  dbInstance = isBrowser
    ? initializeFirestore(
        app,
        {
          experimentalForceLongPolling: true,
          experimentalLongPollingOptions: { timeoutSeconds: 20 },
        },
        firebaseConfig.firestoreDatabaseId
      )
    : getFirestore(app, firebaseConfig.firestoreDatabaseId);
} catch {
  dbInstance = getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

export const db = dbInstance;

let authInstance: Auth;
try {
  authInstance = initializeAuth(app, {
    popupRedirectResolver: createSafePopupRedirectResolver(),
    persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence],
  });
} catch {
  authInstance = getAuth(app);
}

export const auth = authInstance;
export const storage = getStorage(app);
storage.maxUploadRetryTime = 4000;
storage.maxOperationRetryTime = 4000;
auth.languageCode = 'ar';
export const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('email');
googleProvider.addScope('profile');
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const ROOT_ADMIN_EMAIL = 'ahmedahmedbn949@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function logFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  return errInfo;
}

export function getArabicFirestoreErrorMessage(error: unknown, fallback = 'تعذر إتمام العملية. يرجى المحاولة مرة أخرى.'): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '').toLowerCase()
      : '';
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();

  if (code.includes('permission-denied') || msg.includes('missing or insufficient permissions')) {
    return 'تم رفض العملية بسبب الصلاحيات أو عدم تطابق بيانات الطلب. تأكد من تسجيل الدخول بحساب جوجل وتحديث السلة ثم حاول مرة أخرى.';
  }
  if (code.includes('unauthenticated') || msg.includes('unauthenticated')) {
    return 'انتهت جلسة تسجيل الدخول. يرجى تسجيل الدخول بحساب جوجل ثم إعادة المحاولة.';
  }
  if (code.includes('unavailable') || msg.includes('network') || msg.includes('offline')) {
    return 'تعذر الاتصال بقاعدة البيانات. يرجى التحقق من اتصال الإنترنت والمحاولة مرة أخرى.';
  }
  if (code.includes('resource-exhausted') || msg.includes('quota')) {
    return 'الخدمة مشغولة مؤقتاً أو تم تجاوز حد الاستخدام. يرجى المحاولة لاحقاً.';
  }
  if (code.includes('invalid-argument') || msg.includes('longer than')) {
    return 'حجم البيانات أو الصورة المرفقة كبير جداً. يرجى تقليل حجم الصورة والمحاولة مرة أخرى.';
  }
  return fallback;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo = logFirestoreError(error, operationType, path);
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(attempt = 1) {
  if (typeof window === 'undefined') return;

  if (!firebaseConfig.projectId || !firebaseConfig.apiKey || !firebaseConfig.firestoreDatabaseId) {
    console.error('Please check your Firebase configuration: missing projectId, apiKey, or firestoreDatabaseId.');
    return;
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }

  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code || '')
        : '';
    const isOfflineOrUnavailable =
      message.toLowerCase().includes('the client is offline') ||
      code === 'unavailable';

    if (isOfflineOrUnavailable && attempt < 2) {
      window.setTimeout(() => {
        void testConnection(attempt + 1);
      }, 2500);
      return;
    }

    if (isOfflineOrUnavailable) {
      console.warn(
        `Firestore connection probe timed out (${firebaseConfig.projectId}/${firebaseConfig.firestoreDatabaseId}). Retrying automatically when network stabilizes.`
      );
      return;
    }

    const isConfigError =
      code === 'invalid-argument' ||
      code === 'not-found' ||
      message.toLowerCase().includes('api key not valid');
    if (isConfigError) {
      console.error('Please check your Firebase configuration.', { code, message });
    }
  }
}

if (typeof window !== 'undefined') {
  window.setTimeout(() => {
    void testConnection();
  }, 150);
}
