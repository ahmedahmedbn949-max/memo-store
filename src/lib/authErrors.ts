import type { FirebaseError } from 'firebase/app';

export function getFirebaseAuthErrorCode(error: unknown): string {
  if (!error || typeof error !== 'object') return '';
  const maybe = error as Partial<FirebaseError> & { code?: unknown; message?: unknown };
  if (typeof maybe.code === 'string' && maybe.code.startsWith('auth/')) {
    return maybe.code;
  }
  if (typeof maybe.message === 'string') {
    const match = maybe.message.match(/auth\/[a-z0-9-]+/i);
    if (match) return match[0].toLowerCase();
  }
  return '';
}

export function getArabicAuthErrorMessage(error: unknown): string | null {
  const code = getFirebaseAuthErrorCode(error);

  switch (code) {
    case 'auth/popup-closed-by-user':
      return null;
    case 'auth/cancelled-popup-request':
      return null;
    case 'auth/unauthorized-domain':
      return 'هذا النطاق غير مصرح به في Firebase Authentication. يرجى إضافة النطاق في إعدادات Firebase (Authorized domains).';
    case 'auth/popup-blocked':
      return 'المتصفح منع فتح نافذة تسجيل الدخول المنبثقة. يرجى السماح بالنوافذ المنبثقة أو المحاولة مرة أخرى.';
    case 'auth/operation-not-allowed':
      return 'طريقة تسجيل الدخول هذه غير مفعلة حالياً في إعدادات Firebase Authentication.';
    case 'auth/operation-not-supported-in-this-environment':
      return 'المتصفح أو البيئة الحالية لا تدعم نافذة تسجيل الدخول المنبثقة.';
    case 'auth/account-exists-with-different-credential':
      return 'يوجد حساب مسجل مسبقاً بنفس البريد الإلكتروني بطريقة دخول مختلفة.';
    case 'auth/web-storage-unsupported':
      return 'يرجى تفعيل ملفات تعريف الارتباط وتخزين المتصفح لإتمام تسجيل الدخول.';
    case 'auth/network-request-failed':
      return 'تعذر الاتصال بخدمة المصادقة. يرجى التحقق من اتصال الإنترنت والمحاولة مرة أخرى.';
    case 'auth/too-many-requests':
      return 'تم إجراء محاولات كثيرة متتالية. يرجى الانتظار قليلاً ثم المحاولة مرة أخرى.';
    case 'auth/user-disabled':
      return 'تم تعطيل هذا الحساب. يرجى التواصل مع دعم المتجر.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'بيانات تسجيل الدخول غير صحيحة. يرجى التأكد من البريد الإلكتروني وكلمة المرور.';
    case 'auth/invalid-email':
      return 'صيغة البريد الإلكتروني غير صحيحة.';
    case 'auth/email-already-in-use':
      return 'هذا البريد الإلكتروني مستخدم بالفعل في حساب آخر.';
    case 'auth/weak-password':
      return 'كلمة المرور ضعيفة جداً. يرجى اختيار كلمة مرور أقوى.';
    case 'auth/missing-password':
      return 'يرجى إدخال كلمة المرور.';
    case 'auth/internal-error':
      return 'حدث خطأ مؤقت في خدمة المصادقة. يرجى المحاولة مرة أخرى.';
    default:
      return 'تعذر إتمام تسجيل الدخول حالياً. يرجى المحاولة مرة أخرى أو التحقق من إعدادات المتصفح.';
  }
}
