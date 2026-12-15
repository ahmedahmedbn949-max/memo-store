import React, { useEffect, useState } from 'react';
import { Bell, BookOpen, Download, Heart, LogOut, Package, ShieldCheck, User } from 'lucide-react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import { useSeoMeta } from '../hooks/useSeoMeta';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { downloadEbookPdf } from '../lib/ebookStorage';
import { clampStr, formatEGP, formatTimestampAr, isValidEgyptPhone } from '../lib/validation';
import { SCHEMA_LIMITS, type OrderStatus } from '../types';

const ACCOUNT_ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  new: 'طلب جديد',
  confirming: 'قيد التأكيد',
  confirmed: 'تم التأكيد',
  preparing: 'قيد التجهيز',
  awaiting_payment: 'بانتظار الدفع',
  payment_submitted: 'بانتظار المراجعة',
  payment_verified: 'تم تأكيد الدفع',
  shipped: 'تم الشحن',
  delivered: 'تم التسليم',
  cancelled: 'ملغي',
};

export function AccountPage() {
  const {
    user,
    isAdmin,
    userProfile,
    orders,
    wishlistIds,
    products,
    ebooks,
    libraryItems,
    notifications,
    markNotificationRead,
    signInWithGoogle,
    authBusy,
    authError,
    logout,
    currentPath,
    navigate,
    showToast,
    settings,
  } = useStore();

  const [tab, setTab] = useState<'profile' | 'orders' | 'library' | 'notifications' | 'wishlist'>(() => {
    const qTab = new URLSearchParams(currentPath.split('?')[1] || '').get('tab');
    if (qTab === 'library' || qTab === 'orders' || qTab === 'notifications' || qTab === 'wishlist') {
      return qTab;
    }
    return 'profile';
  });
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [downloadingEbookId, setDownloadingEbookId] = useState<string | null>(null);
  const [downloadProgress, setDownloadProgress] = useState(0);

  useEffect(() => {
    const qTab = new URLSearchParams(currentPath.split('?')[1] || '').get('tab');
    if (
      qTab === 'library' ||
      qTab === 'orders' ||
      qTab === 'notifications' ||
      qTab === 'wishlist' ||
      qTab === 'profile'
    ) {
      setTab(qTab);
    }
  }, [currentPath]);

  useSeoMeta({
    title: `حسابي – ${settings.storeName || 'MemoStore'}`,
    description: 'إدارة حسابك الشخصي، سجل الطلبات، مكتبة الكتب الإلكترونية، الإشعارات وقائمة المفضلة.',
    canonicalPath: '/account',
  });

  useEffect(() => {
    if (userProfile) {
      setDisplayName(userProfile.displayName || '');
      setPhone(userProfile.phone || '');
    } else if (user) {
      setDisplayName(user.displayName || '');
    }
  }, [user, userProfile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const cleanName = clampStr(displayName, 100);
    const cleanPhone = clampStr(phone.replace(/\s+/g, ''), SCHEMA_LIMITS.PHONE_MAX);
    if (!cleanName) {
      showToast('يرجى إدخال الاسم', 'error');
      return;
    }
    if (cleanPhone && !isValidEgyptPhone(cleanPhone)) {
      showToast('صيغة رقم الهاتف المصري غير صحيحة', 'error');
      return;
    }
    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        displayName: cleanName,
        phone: cleanPhone,
        updatedAt: serverTimestamp(),
      });
      showToast('تم تحديث بيانات الحساب بنجاح', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="bg-[#141414] border border-white/10 rounded-2xl p-8 text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[#D4AF37] flex items-center justify-center mx-auto">
            <User className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold text-white">تسجيل الدخول إلى MemoStore</h1>
          <p className="text-sm text-neutral-400 leading-relaxed">
            سجّل الدخول بحساب جوجل لإدارة ملفك الشخصي، متابعة شحناتك وطلباتك، حفظ المفضلة، واستلام إشعارات الشحن فوراً.
          </p>
          <button
            type="button"
            disabled={authBusy}
            onClick={signInWithGoogle}
            className="w-full py-3.5 bg-[#D4AF37] text-[#0B0B0B] text-sm font-bold rounded-xl hover:bg-[#E5C158] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {authBusy ? 'جاري فتح تسجيل الدخول عبر جوجل...' : 'المتابعة باستخدام حساب جوجل'}
          </button>
          {authError && (
            <p role="alert" className="text-xs text-red-400 bg-red-500/10 border border-red-500/25 rounded-xl p-3 leading-relaxed">
              {authError}
            </p>
          )}
        </div>
      </div>
    );
  }

  const wishlistProducts = products.filter((p) => wishlistIds.includes(p.id));
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/10">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">مرحباً، {userProfile?.displayName || user.displayName}</h1>
          <p className="text-xs text-neutral-400 mt-1" dir="ltr">{user.email}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>لوحة تحكم الإدارة</span>
            </button>
          )}
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-2 px-4 py-2.5 border border-white/15 text-neutral-300 text-xs font-semibold rounded-xl hover:text-white cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'profile' as const, label: 'الملف الشخصي', icon: User },
          { id: 'orders' as const, label: `سجل الطلبات (${orders.length})`, icon: Package },
          { id: 'library' as const, label: `مكتبتي (${libraryItems.length})`, icon: BookOpen },
          { id: 'notifications' as const, label: `الإشعارات (${unreadCount})`, icon: Bell },
          { id: 'wishlist' as const, label: `المفضلة (${wishlistProducts.length})`, icon: Heart },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === item.id
                  ? 'bg-[#D4AF37] text-[#0B0B0B]'
                  : 'bg-[#141414] border border-white/10 text-neutral-300 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Profile Tab */}
      {tab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="max-w-xl bg-[#141414] border border-white/10 rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-white">تعديل البيانات الشخصية</h2>
          <div className="space-y-1.5">
            <label className="text-xs text-neutral-300 block">الاسم الكامل</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-neutral-300 block">رقم الهاتف المصري</label>
            <input
              type="tel"
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="01012345678"
              className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white text-right font-mono-num focus:outline-none focus:border-[#D4AF37]"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 bg-[#D4AF37] text-[#0B0B0B] text-sm font-bold rounded-xl hover:bg-[#E5C158] transition-colors cursor-pointer"
          >
            {saving ? 'جاري الحفظ...' : 'حفظ التغييرات'}
          </button>
        </form>
      )}

      {/* Orders Tab */}
      {tab === 'orders' && (
        <div className="space-y-3">
          {orders.length === 0 ? (
            <div className="bg-[#141414] border border-white/10 rounded-2xl p-10 text-center text-sm text-neutral-400">
              لا توجد طلبات سابقة حتى الآن.
            </div>
          ) : (
            orders.map((ord) => (
              <div
                key={ord.id}
                className="bg-[#141414] border border-white/10 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="font-mono-num font-bold text-[#D4AF37]" dir="ltr">
                      {ord.orderNumber}
                    </span>
                    <span className="text-xs font-semibold text-neutral-300">
                      · {ACCOUNT_ORDER_STATUS_LABELS[ord.status] || ord.status}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-400">
                    {ord.items.map((i) => `${i.nameAr} × ${i.quantity}`).join(' · ')}
                  </p>
                  <p className="text-xs text-neutral-500">{formatTimestampAr(ord.createdAt)}</p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-sm font-bold text-white tabular-nums">{formatEGP(ord.totalAmount)}</span>
                  <button
                    type="button"
                    onClick={() => navigate(`/track-order?num=${ord.orderNumber}`)}
                    className="px-4 py-2 border border-[#D4AF37]/40 text-[#D4AF37] text-xs font-bold rounded-xl hover:bg-[#D4AF37] hover:text-[#0B0B0B] transition-colors cursor-pointer"
                  >
                    عرض وتتبع
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* My Library Tab (Purchased E-Books Only After Verified Payment) */}
      {tab === 'library' && (
        <div className="space-y-4">
          {libraryItems.length === 0 ? (
            <div className="bg-[#141414] border border-white/10 rounded-2xl p-10 text-center space-y-4">
              <BookOpen className="w-10 h-10 text-[#D4AF37]/60 mx-auto" />
              <div className="space-y-1">
                <p className="text-base font-semibold text-white">مكتبتك فارغة حالياً</p>
                <p className="text-sm text-neutral-400">
                  تظهر الكتب الإلكترونية هنا وتُفتح روابط تحميلها الآمنة تلقائياً فور تأكيد الإدارة للدفع.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/ebooks')}
                className="px-6 py-2.5 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl hover:bg-[#E5C158] transition-colors cursor-pointer"
              >
                تصفح الكتب الإلكترونية
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {libraryItems.map((ent) => {
                const book = ebooks.find((b) => b.id === ent.ebookId) || null;
                const matchedOrder = orders.find((o) => o.id === ent.orderId);
                const orderedItem = matchedOrder?.items.find((i) => i.productId === ent.ebookId);
                const title = book?.title || orderedItem?.nameAr || 'كتاب إلكتروني';
                const author = book?.author || '';
                const category = book?.category || 'كتاب إلكتروني';
                const isBusy = downloadingEbookId === ent.ebookId;
                const canClickDownload = book ? book.hasPdf : true;

                const handleLibraryDownload = async () => {
                  setDownloadingEbookId(ent.ebookId);
                  setDownloadProgress(5);
                  try {
                    await downloadEbookPdf(
                      ent.ebookId,
                      book?.pdfFileName || `${ent.ebookId}.pdf`,
                      setDownloadProgress
                    );
                    showToast(`تم تنزيل "${title}" بنجاح`, 'success');
                  } catch (err) {
                    showToast(
                      err instanceof Error ? err.message : 'تعذر تحميل الكتاب حالياً',
                      'error'
                    );
                  } finally {
                    setDownloadingEbookId(null);
                    setDownloadProgress(0);
                  }
                };

                return (
                  <article
                    key={ent.ebookId}
                    className="bg-[#141414] border border-white/10 rounded-2xl overflow-hidden flex flex-col"
                  >
                    <div
                      onClick={() => book && navigate(`/ebook/${book.id}`)}
                      className={`aspect-[4/3] bg-[#0B0B0B] flex items-center justify-center overflow-hidden ${
                        book ? 'cursor-pointer' : ''
                      }`}
                    >
                      {book?.coverImageUrl ? (
                        <img
                          src={book.coverImageUrl}
                          alt={title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <BookOpen className="w-12 h-12 text-[#D4AF37]/60" />
                      )}
                    </div>
                    <div className="p-5 flex-1 flex flex-col space-y-3">
                      <div className="flex items-center justify-between gap-2 text-xs text-neutral-400">
                        <span className="truncate text-[#D4AF37] font-semibold">{category}</span>
                        <span className="font-mono-num shrink-0" dir="ltr">
                          {ent.orderNumber}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-white line-clamp-1">{title}</h3>
                      {author && <p className="text-xs text-neutral-400">المؤلف: {author}</p>}
                      <p className="text-[11px] text-neutral-500">
                        تاريخ التفعيل: {formatTimestampAr(ent.grantedAt)}
                      </p>

                      {isBusy && downloadProgress > 0 && (
                        <div className="space-y-1">
                          <div className="h-1.5 bg-[#0B0B0B] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#D4AF37] transition-all duration-200"
                              style={{ width: `${downloadProgress}%` }}
                            />
                          </div>
                        </div>
                      )}

                      <div className="pt-2 mt-auto flex gap-2">
                        <button
                          type="button"
                          disabled={isBusy || !canClickDownload}
                          onClick={handleLibraryDownload}
                          className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl hover:bg-[#E5C158] transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          <Download className="w-4 h-4 shrink-0" />
                          <span>
                            {!canClickDownload
                              ? 'ملف PDF قيد الإضافة'
                              : isBusy
                              ? 'جاري التحميل...'
                              : 'تحميل الكتاب PDF'}
                          </span>
                        </button>
                        {book && (
                          <button
                            type="button"
                            onClick={() => navigate(`/ebook/${book.id}`)}
                            className="px-3.5 py-2.5 border border-white/15 text-neutral-200 text-xs font-semibold rounded-xl hover:border-[#D4AF37]/50 hover:text-[#D4AF37] transition-colors cursor-pointer"
                          >
                            عرض
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Notifications Tab */}
      {tab === 'notifications' && (
        <div className="space-y-3">
          {notifications.length === 0 ? (
            <div className="bg-[#141414] border border-white/10 rounded-2xl p-10 text-center text-sm text-neutral-400">
              لا توجد إشعارات جديدة حالياً.
            </div>
          ) : (
            notifications.map((notif) => (
              <div
                key={notif.id}
                className={`p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  notif.isRead
                    ? 'bg-[#141414] border-white/10'
                    : 'bg-[#181610] border-[#D4AF37]/40'
                }`}
              >
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-white">{notif.titleAr}</h3>
                  <p className="text-sm text-neutral-300">{notif.messageAr}</p>
                  <p className="text-xs text-neutral-500">{formatTimestampAr(notif.createdAt)}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      markNotificationRead(notif.id);
                      navigate(`/track-order?num=${notif.orderNumber}`);
                    }}
                    className="px-4 py-2 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl cursor-pointer"
                  >
                    فتح الطلب
                  </button>
                  {!notif.isRead && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(notif.id)}
                      className="px-3 py-2 border border-white/15 text-xs text-neutral-300 rounded-xl cursor-pointer"
                    >
                      تحديد كمقروء
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Wishlist Tab */}
      {tab === 'wishlist' && (
        <div>
          {wishlistProducts.length === 0 ? (
            <div className="bg-[#141414] border border-white/10 rounded-2xl p-10 text-center text-sm text-neutral-400">
              قائمة المفضلة فارغة حالياً.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {wishlistProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
