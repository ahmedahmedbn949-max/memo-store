import React, { useEffect, useState } from 'react';
import { CheckCircle2, Eye, KeyRound, Search, X, XCircle } from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { useStore } from '../../context/StoreContext';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { clampStr, formatEGP, formatTimestampAr } from '../../lib/validation';
import type { Order, OrderDelivery, OrderPaymentProof, OrderStatus } from '../../types';
import { SCHEMA_LIMITS } from '../../types';

const STATUS_AR: Record<OrderStatus, string> = {
  awaiting_payment: 'بانتظار الدفع',
  payment_submitted: 'بانتظار تأكيد الدفع',
  payment_verified: 'تم تأكيد الدفع',
  delivered: 'تم التسليم',
  cancelled: 'ملغي',
};

const METHOD_AR: Record<string, string> = {
  vodafone_cash: 'فودافون كاش',
  instapay: 'إنستاباي',
  e_wallet: 'محفظة إلكترونية',
  manual_transfer: 'تحويل يدوي',
};

export function AdminOrdersSection() {
  const { user, orders, showToast } = useStore();
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [queryText, setQueryText] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [proofs, setProofs] = useState<OrderPaymentProof[]>([]);
  const [loadingProofs, setLoadingProofs] = useState(false);

  const [adminNote, setAdminNote] = useState('');
  const [activationTitle, setActivationTitle] = useState('');
  const [accountEmailOrKey, setAccountEmailOrKey] = useState('');
  const [accountPasswordOrCode, setAccountPasswordOrCode] = useState('');
  const [instructionsAr, setInstructionsAr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!selectedOrder) {
      setProofs([]);
      return;
    }
    setAdminNote(selectedOrder.adminNote || '');
    setLoadingProofs(true);
    getDocs(collection(db, 'orders', selectedOrder.id, 'paymentProofs'))
      .then((snap) => {
        setProofs(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrderPaymentProof, 'id'>) }))
        );
      })
      .catch((err) =>
        handleFirestoreError(err, OperationType.LIST, `orders/${selectedOrder.id}/paymentProofs`)
      )
      .finally(() => setLoadingProofs(false));

    getDoc(doc(db, 'orders', selectedOrder.id, 'delivery', 'credentials'))
      .then((snap) => {
        if (snap.exists()) {
          const d = snap.data() as OrderDelivery;
          setActivationTitle(d.activationTitleAr);
          setAccountEmailOrKey(d.accountEmailOrKey);
          setAccountPasswordOrCode(d.accountPasswordOrCode);
          setInstructionsAr(d.instructionsAr);
        } else {
          setActivationTitle(selectedOrder.items[0]?.nameAr || 'تفعيل الاشتراك');
          setAccountEmailOrKey('');
          setAccountPasswordOrCode('');
          setInstructionsAr('يرجى تسجيل الدخول باستخدام البيانات أعلاه وعدم تغيير بيانات الحساب الأساسية لضمان استمرار الضمان.');
        }
      })
      .catch(() => {});
  }, [selectedOrder]);

  const filtered = orders.filter((o) => {
    if (statusFilter !== 'all' && o.status !== statusFilter) return false;
    if (queryText.trim()) {
      const q = queryText.trim().toLowerCase();
      const hay = `${o.orderNumber} ${o.customerName} ${o.customerPhone} ${o.customerEmail}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const handleVerifyPayment = async (order: Order) => {
    if (!user) return;
    setBusy(true);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'orders', order.id), {
        status: 'payment_verified',
        adminNote: clampStr(adminNote, SCHEMA_LIMITS.ADMIN_NOTE_MAX),
        updatedAt: serverTimestamp(),
      });

      if (order.couponCode) {
        const couponSnap = await getDoc(doc(db, 'coupons', order.couponCode));
        if (couponSnap.exists()) {
          batch.update(doc(db, 'coupons', order.couponCode), {
            usedCount: increment(1),
            updatedAt: serverTimestamp(),
          });
        }
      }

      const unlockedEbookTitles: string[] = [];
      for (const item of order.items) {
        const prodSnap = await getDoc(doc(db, 'products', item.productId));
        if (prodSnap.exists()) {
          batch.update(doc(db, 'products', item.productId), {
            salesCount: increment(item.quantity),
            updatedAt: serverTimestamp(),
          });
        } else {
          const ebookSnap = await getDoc(doc(db, 'ebooks', item.productId));
          if (ebookSnap.exists()) {
            const ebookData = ebookSnap.data() as { title?: string };
            unlockedEbookTitles.push(ebookData.title || item.nameAr);
            batch.set(doc(db, 'users', order.userId, 'library', item.productId), {
              ebookId: item.productId,
              userId: order.userId,
              orderId: order.id,
              orderNumber: order.orderNumber,
              grantedByUid: user.uid,
              grantedAt: serverTimestamp(),
            });
          }
        }
      }

      const notifId = `notif_${Date.now().toString(36)}`;
      batch.set(doc(db, 'users', order.userId, 'notifications', notifId), {
        userId: order.userId,
        orderId: order.id,
        orderNumber: order.orderNumber,
        titleAr: `تم تأكيد الدفع للطلب ${order.orderNumber}`,
        messageAr:
          unlockedEbookTitles.length > 0
            ? 'تم التحقق من الدفع بنجاح، وأصبح تحميل الكتب الإلكترونية المشتراة متاحاً الآن في صفحة "مكتبتي" بحسابك.'
            : 'تم التحقق من عملية الدفع بنجاح وجاري تجهيز بيانات التفعيل الخاصة بك.',
        isRead: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      showToast(
        unlockedEbookTitles.length > 0
          ? `تم تأكيد الدفع وتفعيل تحميل الكتب للطلب ${order.orderNumber}`
          : `تم تأكيد الدفع للطلب ${order.orderNumber}`,
        'success'
      );
      setSelectedOrder((prev) => (prev ? { ...prev, status: 'payment_verified', adminNote } : null));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleDeliverOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder || !user) return;
    const title = clampStr(activationTitle, 140);
    const keyVal = clampStr(accountEmailOrKey, 500);
    const passVal = clampStr(accountPasswordOrCode, 500);
    const instrVal = clampStr(instructionsAr, 2000);

    if (title.length < 2 || !keyVal || instrVal.length < 2) {
      showToast('يرجى إدخال عنوان التفعيل والبيانات والتعليمات', 'error');
      return;
    }

    setBusy(true);
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'orders', selectedOrder.id, 'delivery', 'credentials'), {
        orderId: selectedOrder.id,
        activationTitleAr: title,
        accountEmailOrKey: keyVal,
        accountPasswordOrCode: passVal,
        instructionsAr: instrVal,
        deliveredByUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'orders', selectedOrder.id), {
        status: 'delivered',
        adminNote: clampStr(adminNote, SCHEMA_LIMITS.ADMIN_NOTE_MAX),
        updatedAt: serverTimestamp(),
      });

      for (const item of selectedOrder.items) {
        const ebookSnap = await getDoc(doc(db, 'ebooks', item.productId));
        if (ebookSnap.exists()) {
          batch.set(doc(db, 'users', selectedOrder.userId, 'library', item.productId), {
            ebookId: item.productId,
            userId: selectedOrder.userId,
            orderId: selectedOrder.id,
            orderNumber: selectedOrder.orderNumber,
            grantedByUid: user.uid,
            grantedAt: serverTimestamp(),
          });
        }
      }

      const notifId = `notif_${Date.now().toString(36)}_del`;
      batch.set(doc(db, 'users', selectedOrder.userId, 'notifications', notifId), {
        userId: selectedOrder.userId,
        orderId: selectedOrder.id,
        orderNumber: selectedOrder.orderNumber,
        titleAr: `تم تسليم طلبك ${selectedOrder.orderNumber}`,
        messageAr: 'بيانات التفعيل والكتب المشتراة متاحة الآن داخل حسابك وصفحة تتبع الطلب.',
        isRead: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      showToast(`تم تسليم الطلب ${selectedOrder.orderNumber} وإشعار العميل`, 'success');
      setSelectedOrder((prev) => (prev ? { ...prev, status: 'delivered', adminNote } : null));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `orders/${selectedOrder.id}/delivery`);
    } finally {
      setBusy(false);
    }
  };

  const handleCancelOrder = async (order: Order) => {
    setBusy(true);
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.id), {
      status: 'cancelled',
      adminNote: clampStr(adminNote || 'تعذر التحقق من عملية التحويل', SCHEMA_LIMITS.ADMIN_NOTE_MAX),
      updatedAt: serverTimestamp(),
    });
    const notifId = `notif_${Date.now().toString(36)}_can`;
    batch.set(doc(db, 'users', order.userId, 'notifications', notifId), {
      userId: order.userId,
      orderId: order.id,
      orderNumber: order.orderNumber,
      titleAr: `تحديث حول الطلب ${order.orderNumber}`,
      messageAr: adminNote || 'تم إلغاء الطلب. يرجى التواصل مع الدعم عبر واتساب للاستفسار.',
      isRead: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      showToast('تم إلغاء الطلب وإشعار العميل', 'info');
      setSelectedOrder((prev) => (prev ? { ...prev, status: 'cancelled' } : null));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveNote = async () => {
    if (!selectedOrder) return;
    setBusy(true);
    try {
      await updateDoc(doc(db, 'orders', selectedOrder.id), {
        adminNote: clampStr(adminNote, SCHEMA_LIMITS.ADMIN_NOTE_MAX),
        updatedAt: serverTimestamp(),
      });
      showToast('تم حفظ ملاحظة الإدارة', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${selectedOrder.id}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <div className="flex flex-col md:flex-row gap-3 justify-between">
        <div className="flex flex-wrap gap-2">
          {(['all', 'payment_submitted', 'awaiting_payment', 'payment_verified', 'delivered', 'cancelled'] as const).map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === st
                    ? 'bg-[#D4AF37] text-[#0B0B0B]'
                    : 'bg-[#141414] border border-white/10 text-neutral-300 hover:text-white'
                }`}
              >
                {st === 'all' ? 'الكل' : STATUS_AR[st]}
              </button>
            )
          )}
        </div>
        <div className="relative w-full md:w-64">
          <Search className="w-4 h-4 text-neutral-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="بحث برقم الطلب أو الهاتف..."
            className="w-full bg-[#141414] border border-white/15 rounded-xl pr-9 pl-3 py-2 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
          />
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-[#141414] border border-white/10 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-[#0F0F0F] border-b border-white/10 text-xs text-neutral-400">
              <tr>
                <th className="py-3.5 px-4">رقم الطلب</th>
                <th className="py-3.5 px-4">العميل</th>
                <th className="py-3.5 px-4">الدفع</th>
                <th className="py-3.5 px-4">الإجمالي</th>
                <th className="py-3.5 px-4">الحالة</th>
                <th className="py-3.5 px-4">التاريخ</th>
                <th className="py-3.5 px-4">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-neutral-400">
                    لا توجد طلبات مطابقة للتصفية الحالية.
                  </td>
                </tr>
              ) : (
                filtered.map((ord) => (
                  <tr key={ord.id} className="hover:bg-white/[0.02]">
                    <td className="py-3.5 px-4 font-mono-num font-bold text-[#D4AF37]" dir="ltr">
                      {ord.orderNumber}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="block text-white font-medium">{ord.customerName}</span>
                      <span className="text-xs text-neutral-400 font-mono-num" dir="ltr">
                        {ord.customerPhone}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-neutral-300">
                      {METHOD_AR[ord.paymentMethod] || ord.paymentMethod}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-white tabular-nums">
                      {formatEGP(ord.totalAmount)}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold text-neutral-200">
                      {STATUS_AR[ord.status]}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-neutral-400">
                      {formatTimestampAr(ord.createdAt)}
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(ord)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#D4AF37]/40 text-[#D4AF37] text-xs font-semibold rounded-lg hover:bg-[#D4AF37] hover:text-[#0B0B0B] transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>إدارة</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order Verification & Delivery Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-[#141414] border border-white/15 rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <h3 className="text-lg font-bold text-white">
                  إدارة الطلب <span className="font-mono-num text-[#D4AF37]">{selectedOrder.orderNumber}</span>
                </h3>
                <p className="text-xs text-neutral-400 mt-0.5">
                  {selectedOrder.customerName} · {selectedOrder.customerPhone} · {selectedOrder.customerEmail}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-2 text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Order Items Summary */}
            <div className="bg-[#0B0B0B] border border-white/10 rounded-xl p-4 space-y-2 text-xs">
              <span className="font-bold text-neutral-300 block">عناصر الطلب:</span>
              {selectedOrder.items.map((it, i) => (
                <div key={i} className="flex items-center justify-between gap-2 text-neutral-300">
                  <span className="truncate">
                    {it.nameAr} ({it.durationLabel}) × {it.quantity}
                  </span>
                  <span className="font-mono-num text-[#D4AF37] shrink-0">
                    {formatEGP(it.unitPrice * it.quantity)}
                  </span>
                </div>
              ))}
            </div>

            {/* Payment Verification Box */}
            <div className="bg-[#0B0B0B] border border-white/10 rounded-xl p-4 space-y-3 text-sm">
              <div className="flex flex-wrap justify-between gap-2">
                <span className="text-neutral-400">
                  الطريقة: <strong className="text-white">{METHOD_AR[selectedOrder.paymentMethod]}</strong>
                </span>
                <span className="text-neutral-400">
                  الرقم المحول منه: <strong className="text-white font-mono-num">{selectedOrder.paymentWalletNumber || '—'}</strong>
                </span>
                <span className="text-neutral-400">
                  المرجع: <strong className="text-[#D4AF37] font-mono-num">{selectedOrder.paymentReference || '—'}</strong>
                </span>
              </div>

              {loadingProofs ? (
                <p className="text-xs text-neutral-400">جاري تحميل صور إثبات الدفع...</p>
              ) : proofs.length === 0 ? (
                <p className="text-xs text-neutral-500">لم يرفق العميل صورة إيصال إضافية.</p>
              ) : (
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-neutral-300 block">صور الإيصال المرفقة:</span>
                  <div className="flex flex-wrap gap-3">
                    {proofs.map((p) =>
                      p.imageDataUrl ? (
                        <img
                          key={p.id}
                          src={p.imageDataUrl}
                          alt="إثبات الدفع"
                          className="max-h-56 rounded-xl border border-white/10 object-contain bg-black"
                        />
                      ) : null
                    )}
                  </div>
                </div>
              )}

              <div className="space-y-2 pt-2">
                <label className="text-xs text-neutral-400 block">ملاحظة الإدارة (تظهر للعميل عند الحفظ)</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="مثال: تم تأكيد التحويل وجاري التفعيل"
                    className="flex-1 bg-[#141414] border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleSaveNote}
                    className="px-4 py-2 border border-white/15 text-xs text-white rounded-xl hover:bg-white/5 cursor-pointer"
                  >
                    حفظ الملاحظة
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                {selectedOrder.status !== 'payment_verified' && selectedOrder.status !== 'delivered' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleVerifyPayment(selectedOrder)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white text-xs font-bold rounded-xl hover:bg-emerald-500 transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>تأكيد استلام الدفع</span>
                  </button>
                )}
                {selectedOrder.status !== 'cancelled' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleCancelOrder(selectedOrder)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 border border-red-500/40 text-red-400 text-xs font-bold rounded-xl hover:bg-red-500/10 transition-colors cursor-pointer"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>إلغاء الطلب</span>
                  </button>
                )}
              </div>
            </div>

            {/* Digital Subscription Delivery Form */}
            <form onSubmit={handleDeliverOrder} className="bg-[#0B0B0B] border border-[#D4AF37]/30 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2 text-[#D4AF37]">
                <KeyRound className="w-4 h-4" />
                <h4 className="text-sm font-bold">تسليم بيانات الاشتراك الرقمي للعميل</h4>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs text-neutral-400 block">عنوان التفعيل *</label>
                  <input
                    type="text"
                    required
                    value={activationTitle}
                    onChange={(e) => setActivationTitle(e.target.value)}
                    className="w-full bg-[#141414] border border-white/15 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-neutral-400 block">البريد الإلكتروني / مفتاح التفعيل *</label>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={accountEmailOrKey}
                    onChange={(e) => setAccountEmailOrKey(e.target.value)}
                    placeholder="email@domain.com / XXXXX-XXXXX"
                    className="w-full bg-[#141414] border border-white/15 rounded-xl px-3 py-2 text-sm text-white font-mono-num focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-neutral-400 block">كلمة المرور / رمز PIN (اختياري)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={accountPasswordOrCode}
                    onChange={(e) => setAccountPasswordOrCode(e.target.value)}
                    placeholder="Password or PIN"
                    className="w-full bg-[#141414] border border-white/15 rounded-xl px-3 py-2 text-sm text-white font-mono-num focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs text-neutral-400 block">تعليمات التفعيل والاستخدام *</label>
                  <textarea
                    rows={3}
                    required
                    value={instructionsAr}
                    onChange={(e) => setInstructionsAr(e.target.value)}
                    className="w-full bg-[#141414] border border-white/15 rounded-xl p-3 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="px-6 py-2.5 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl hover:bg-[#E5C158] transition-colors cursor-pointer"
              >
                {busy ? 'جاري التسليم...' : 'حفظ وتسليم الاشتراك وإشعار العميل'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
