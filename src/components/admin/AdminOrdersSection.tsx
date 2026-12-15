import React, { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, Clock, Eye, KeyRound, MapPin, MessageCircle, Package, PackageCheck, Search, Truck, X, XCircle } from 'lucide-react';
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
import { buildWhatsAppUrl, clampStr, formatEGP, formatTimestampAr } from '../../lib/validation';
import type { Order, OrderDelivery, OrderPaymentProof, OrderStatus } from '../../types';
import { SCHEMA_LIMITS } from '../../types';

const STATUS_AR: Record<OrderStatus, string> = {
  new: 'جديد',
  confirming: 'قيد التأكيد',
  confirmed: 'تم التأكيد',
  preparing: 'قيد التجهيز',
  awaiting_payment: 'بانتظار الدفع',
  payment_submitted: 'بانتظار المراجعة',
  payment_verified: 'تم التأكيد',
  shipped: 'تم الشحن',
  delivered: 'تم التسليم',
  cancelled: 'ملغي',
};

const METHOD_AR: Record<string, string> = {
  cash_on_delivery: 'الدفع عند الاستلام (COD)',
  vodafone_cash: 'فودافون كاش',
  instapay: 'إنستاباي',
  e_wallet: 'محفظة إلكترونية',
  manual_transfer: 'تحويل يدوي',
};

const UNCONFIRMED_STATUSES: OrderStatus[] = [
  'new',
  'confirming',
  'awaiting_payment',
  'payment_submitted',
];

function isUnconfirmed(status: OrderStatus): boolean {
  return UNCONFIRMED_STATUSES.includes(status);
}

function statusClass(status: OrderStatus): string {
  switch (status) {
    case 'new':
    case 'awaiting_payment':
    case 'payment_submitted':
      return 'text-amber-400';
    case 'confirming':
      return 'text-yellow-300';
    case 'preparing':
      return 'text-indigo-300';
    case 'confirmed':
    case 'payment_verified':
    case 'delivered':
      return 'text-emerald-400';
    case 'shipped':
      return 'text-sky-400';
    case 'cancelled':
      return 'text-red-400';
    default:
      return 'text-neutral-200';
  }
}

export function AdminOrdersSection() {
  const { user, orders, showToast } = useStore();
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [queryText, setQueryText] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [proofs, setProofs] = useState<OrderPaymentProof[]>([]);
  const [loadingProofs, setLoadingProofs] = useState(false);

  const [adminNote, setAdminNote] = useState('');
  const [courierName, setCourierName] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');

  // Optional digital delivery credentials (legacy digital items)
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
    setCourierName(selectedOrder.courierName || '');
    setTrackingNumber(selectedOrder.trackingNumber || '');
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
          setActivationTitle(selectedOrder.items[0]?.nameAr || 'تفاصيل التسليم');
          setAccountEmailOrKey('');
          setAccountPasswordOrCode('');
          setInstructionsAr('يرجى الالتزام بتعليمات الاستخدام المرفقة.');
        }
      })
      .catch(() => {});
  }, [selectedOrder]);

  const filtered = orders.filter((o) => {
    if (statusFilter !== 'all' && o.status !== statusFilter) return false;
    if (queryText.trim()) {
      const q = queryText.trim().toLowerCase();
      const hay = `${o.orderNumber} ${o.customerName} ${o.customerPhone} ${o.customerEmail} ${o.shippingGovernorate || ''} ${o.trackingNumber || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const applyOrderSideEffectsToBatch = async (
    batch: ReturnType<typeof writeBatch>,
    order: Order,
    uid: string
  ) => {
    const unlockedEbookTitles: string[] = [];
    const needsFirstTimeVerification = isUnconfirmed(order.status);

    if (needsFirstTimeVerification && order.couponCode) {
      const couponSnap = await getDoc(doc(db, 'coupons', order.couponCode));
      if (couponSnap.exists()) {
        batch.update(doc(db, 'coupons', order.couponCode), {
          usedCount: increment(1),
          updatedAt: serverTimestamp(),
        });
      }
    }

    for (const item of order.items) {
      const prodSnap = await getDoc(doc(db, 'products', item.productId));
      if (prodSnap.exists()) {
        if (needsFirstTimeVerification) {
          const prodData = prodSnap.data() as { stockCount?: number };
          const currentStock = typeof prodData.stockCount === 'number' ? prodData.stockCount : 0;
          const nextStock = Math.max(0, currentStock - item.quantity);
          batch.update(doc(db, 'products', item.productId), {
            salesCount: increment(item.quantity),
            stockCount: nextStock,
            inStock: nextStock > 0,
            updatedAt: serverTimestamp(),
          });
        }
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
            grantedByUid: uid,
            grantedAt: serverTimestamp(),
          });
        }
      }
    }

    return unlockedEbookTitles;
  };

  const handleSetConfirming = async (order: Order) => {
    if (!user) return;
    setBusy(true);
    try {
      const batch = writeBatch(db);
      const cleanNote = clampStr(adminNote, SCHEMA_LIMITS.ADMIN_NOTE_MAX);
      batch.update(doc(db, 'orders', order.id), {
        status: 'confirming',
        adminNote: cleanNote,
        updatedAt: serverTimestamp(),
      });

      const notifId = `notif_${Date.now().toString(36)}_cfg`;
      batch.set(doc(db, 'users', order.userId, 'notifications', notifId), {
        userId: order.userId,
        orderId: order.id,
        orderNumber: order.orderNumber,
        titleAr: `الطلب ${order.orderNumber} قيد التأكيد`,
        messageAr: 'جاري مراجعة وتأكيد بيانات التوصيل معك هاتفياً أو عبر واتساب تمهيداً لتجهيز الشحنة.',
        isRead: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      showToast(`تم تحديث الطلب ${order.orderNumber} إلى قيد التأكيد`, 'info');
      setSelectedOrder((prev) =>
        prev ? { ...prev, status: 'confirming', adminNote: cleanNote } : null
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmOrder = async (order: Order) => {
    if (!user) return;
    setBusy(true);
    try {
      const batch = writeBatch(db);
      const cleanNote = clampStr(adminNote, SCHEMA_LIMITS.ADMIN_NOTE_MAX);
      batch.update(doc(db, 'orders', order.id), {
        status: 'confirmed',
        adminNote: cleanNote,
        updatedAt: serverTimestamp(),
      });

      const unlockedEbookTitles = await applyOrderSideEffectsToBatch(batch, order, user.uid);
      const isCod = order.paymentMethod === 'cash_on_delivery';

      const notifId = `notif_${Date.now().toString(36)}`;
      batch.set(doc(db, 'users', order.userId, 'notifications', notifId), {
        userId: order.userId,
        orderId: order.id,
        orderNumber: order.orderNumber,
        titleAr: `تم تأكيد الطلب ${order.orderNumber} وتجهيزه للشحن`,
        messageAr:
          unlockedEbookTitles.length > 0
            ? 'تم تأكيد الطلب بنجاح، وأصبح تحميل الكتب الإلكترونية متاحاً في "مكتبتي" وجاري تجهيز باقي المنتجات للشحن.'
            : isCod
              ? 'تم تأكيد طلبك بنجاح وجاري تغليفه وتجهيزه لتسليمه لشركة الشحن.'
              : 'تم تأكيد الطلب والدفع بنجاح وجاري تجهيز الطلب للشحن والتوصيل.',
        isRead: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      showToast(`تم تأكيد الطلب ${order.orderNumber} وخصم المخزون بنجاح`, 'success');
      setSelectedOrder((prev) =>
        prev ? { ...prev, status: 'confirmed', adminNote: cleanNote } : null
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleMarkPreparing = async (order: Order) => {
    if (!user) return;
    setBusy(true);
    try {
      const batch = writeBatch(db);
      const cleanNote = clampStr(adminNote, SCHEMA_LIMITS.ADMIN_NOTE_MAX);
      batch.update(doc(db, 'orders', order.id), {
        status: 'preparing',
        adminNote: cleanNote,
        updatedAt: serverTimestamp(),
      });

      await applyOrderSideEffectsToBatch(batch, order, user.uid);

      const notifId = `notif_${Date.now().toString(36)}_prep`;
      batch.set(doc(db, 'users', order.userId, 'notifications', notifId), {
        userId: order.userId,
        orderId: order.id,
        orderNumber: order.orderNumber,
        titleAr: `طلبك ${order.orderNumber} قيد التجهيز الآن`,
        messageAr: 'بدأ فريق المستودع في تجهيز وتغليف طلبك تمهيداً لتسليمه إلى شركة الشحن.',
        isRead: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      showToast(`تم تحديث الطلب ${order.orderNumber} إلى «قيد التجهيز»`, 'success');
      setSelectedOrder((prev) =>
        prev ? { ...prev, status: 'preparing', adminNote: cleanNote } : null
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleMarkShipped = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder || !user) return;
    const cleanCourier = clampStr(courierName, SCHEMA_LIMITS.COURIER_NAME_MAX);
    const cleanTracking = clampStr(trackingNumber, SCHEMA_LIMITS.TRACKING_NUMBER_MAX);
    const cleanNote = clampStr(adminNote, SCHEMA_LIMITS.ADMIN_NOTE_MAX);

    if (cleanCourier.length < 2) {
      showToast('يرجى إدخال اسم شركة الشحن', 'error');
      return;
    }

    setBusy(true);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'orders', selectedOrder.id), {
        status: 'shipped',
        courierName: cleanCourier,
        trackingNumber: cleanTracking,
        adminNote: cleanNote,
        updatedAt: serverTimestamp(),
      });

      await applyOrderSideEffectsToBatch(batch, selectedOrder, user.uid);

      const notifId = `notif_${Date.now().toString(36)}_shp`;
      batch.set(doc(db, 'users', selectedOrder.userId, 'notifications', notifId), {
        userId: selectedOrder.userId,
        orderId: selectedOrder.id,
        orderNumber: selectedOrder.orderNumber,
        titleAr: `تم شحن طلبك ${selectedOrder.orderNumber}`,
        messageAr: cleanTracking
          ? `تم تسليم الشحنة إلى ${cleanCourier} برقم بوليصة: ${cleanTracking}`
          : `تم تسليم الشحنة إلى ${cleanCourier} وفي طريقها إليك.`,
        isRead: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      showToast(`تم تحديث حالة الطلب ${selectedOrder.orderNumber} إلى تم الشحن`, 'success');
      setSelectedOrder((prev) =>
        prev
          ? {
              ...prev,
              status: 'shipped',
              courierName: cleanCourier,
              trackingNumber: cleanTracking,
              adminNote: cleanNote,
            }
          : null
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${selectedOrder.id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleCompletePhysicalDelivery = async (order: Order) => {
    if (!user) return;
    setBusy(true);
    try {
      const batch = writeBatch(db);
      const cleanNote = clampStr(adminNote, SCHEMA_LIMITS.ADMIN_NOTE_MAX);
      const cleanCourier = clampStr(courierName || order.courierName || '', SCHEMA_LIMITS.COURIER_NAME_MAX);
      const cleanTracking = clampStr(trackingNumber || order.trackingNumber || '', SCHEMA_LIMITS.TRACKING_NUMBER_MAX);

      batch.update(doc(db, 'orders', order.id), {
        status: 'delivered',
        ...(cleanCourier ? { courierName: cleanCourier } : {}),
        ...(cleanTracking ? { trackingNumber: cleanTracking } : {}),
        adminNote: cleanNote,
        updatedAt: serverTimestamp(),
      });

      await applyOrderSideEffectsToBatch(batch, order, user.uid);

      const notifId = `notif_${Date.now().toString(36)}_fin`;
      batch.set(doc(db, 'users', order.userId, 'notifications', notifId), {
        userId: order.userId,
        orderId: order.id,
        orderNumber: order.orderNumber,
        titleAr: `تم تسليم طلبك ${order.orderNumber} بنجاح`,
        messageAr: 'شكراً لتسوقك مع MemoStore! نتمنى أن تنال المنتجات إعجابك.',
        isRead: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      showToast(`تم إكمال تسليم الطلب ${order.orderNumber} بنجاح`, 'success');
      setSelectedOrder((prev) =>
        prev
          ? {
              ...prev,
              status: 'delivered',
              courierName: cleanCourier,
              trackingNumber: cleanTracking,
              adminNote: cleanNote,
            }
          : null
      );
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
      showToast('يرجى إدخال عنوان التسليم والبيانات والتعليمات', 'error');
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

      await applyOrderSideEffectsToBatch(batch, selectedOrder, user.uid);

      const notifId = `notif_${Date.now().toString(36)}_del`;
      batch.set(doc(db, 'users', selectedOrder.userId, 'notifications', notifId), {
        userId: selectedOrder.userId,
        orderId: selectedOrder.id,
        orderNumber: selectedOrder.orderNumber,
        titleAr: `تم تسليم طلبك ${selectedOrder.orderNumber}`,
        messageAr: 'بيانات الطلب والكتب المشتراة متاحة الآن داخل حسابك وصفحة تتبع الطلب.',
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
    try {
      const batch = writeBatch(db);
      const reason = clampStr(adminNote || 'تم إلغاء الطلب بناءً على مراجعة الإدارة', SCHEMA_LIMITS.ADMIN_NOTE_MAX);
      batch.update(doc(db, 'orders', order.id), {
        status: 'cancelled',
        adminNote: reason,
        updatedAt: serverTimestamp(),
      });

      // Restore stock if order was already confirmed, preparing, or shipped
      if (
        order.status === 'confirmed' ||
        order.status === 'preparing' ||
        order.status === 'payment_verified' ||
        order.status === 'shipped'
      ) {
        for (const item of order.items) {
          const prodSnap = await getDoc(doc(db, 'products', item.productId));
          if (prodSnap.exists()) {
            const prodData = prodSnap.data() as { stockCount?: number };
            const currentStock = typeof prodData.stockCount === 'number' ? prodData.stockCount : 0;
            const restoredStock = Math.min(1000000, currentStock + item.quantity);
            batch.update(doc(db, 'products', item.productId), {
              stockCount: restoredStock,
              inStock: restoredStock > 0,
              updatedAt: serverTimestamp(),
            });
          }
        }
      }

      const notifId = `notif_${Date.now().toString(36)}_can`;
      batch.set(doc(db, 'users', order.userId, 'notifications', notifId), {
        userId: order.userId,
        orderId: order.id,
        orderNumber: order.orderNumber,
        titleAr: `تحديث حول الطلب ${order.orderNumber}`,
        messageAr: reason,
        isRead: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      showToast('تم إلغاء الطلب وإشعار العميل', 'info');
      setSelectedOrder((prev) => (prev ? { ...prev, status: 'cancelled', adminNote: reason } : null));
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

  const primaryFilters: ('all' | OrderStatus)[] = [
    'all',
    'new',
    'confirming',
    'confirmed',
    'preparing',
    'shipped',
    'delivered',
    'cancelled',
  ];

  const legacyFilters = (['payment_submitted', 'awaiting_payment', 'payment_verified'] as const).filter(
    (st) => orders.some((o) => o.status === st)
  );

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <div className="flex flex-col md:flex-row gap-3 justify-between">
        <div className="flex flex-wrap gap-2">
          {[...primaryFilters, ...legacyFilters].map((st) => (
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
          ))}
        </div>
        <div className="relative w-full md:w-64">
          <Search className="w-4 h-4 text-neutral-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="بحث برقم الطلب، الهاتف، المحافظة..."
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
                <th className="py-3.5 px-4">العميل / المحافظة</th>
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
                      {ord.shippingGovernorate && (
                        <span className="text-[11px] text-[#D4AF37] block">
                          {ord.shippingGovernorate}
                          {ord.shippingCity ? ` · ${ord.shippingCity}` : ''}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-neutral-300">
                      {METHOD_AR[ord.paymentMethod] || ord.paymentMethod}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-white tabular-nums">
                      {formatEGP(ord.totalAmount)}
                    </td>
                    <td className={`py-3.5 px-4 text-xs font-semibold ${statusClass(ord.status)}`}>
                      {STATUS_AR[ord.status] || ord.status}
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

      {/* Order Verification & Fulfillment Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-[#141414] border border-white/15 rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <h3 className="text-lg font-bold text-white">
                  إدارة الطلب <span className="font-mono-num text-[#D4AF37]">{selectedOrder.orderNumber}</span>
                  <span className={`text-xs font-semibold mr-3 ${statusClass(selectedOrder.status)}`}>
                    ({STATUS_AR[selectedOrder.status]})
                  </span>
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

            {/* Shipping Address Summary */}
            {(selectedOrder.shippingGovernorate || selectedOrder.shippingAddress) && (
              <div className="bg-[#0B0B0B] border border-[#D4AF37]/25 rounded-xl p-4 space-y-1.5 text-xs">
                <div className="flex items-center gap-1.5 text-[#D4AF37] font-bold">
                  <MapPin className="w-4 h-4" />
                  <span>عنوان الشحن والتوصيل</span>
                </div>
                <p className="text-white font-semibold">
                  {selectedOrder.shippingGovernorate}
                  {selectedOrder.shippingCity ? ` — ${selectedOrder.shippingCity}` : ''}
                </p>
                {selectedOrder.shippingAddress && (
                  <p className="text-neutral-300 leading-relaxed">{selectedOrder.shippingAddress}</p>
                )}
                {selectedOrder.shippingNotes && (
                  <p className="text-neutral-400">ملاحظة العميل: {selectedOrder.shippingNotes}</p>
                )}
              </div>
            )}

            {/* E-Book Delivery Preference Summary */}
            {(selectedOrder.ebookDeliveryMethod ||
              selectedOrder.items.some((it) => it.durationLabel.includes('كتاب إلكتروني'))) && (
              <div className="bg-[#0B0B0B] border border-[#D4AF37]/30 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-[#D4AF37] font-bold">
                    <BookOpen className="w-4 h-4 shrink-0" />
                    <span>تفضيل تسليم الكتب الإلكترونية</span>
                  </div>
                  <p className="text-neutral-200">
                    {selectedOrder.ebookDeliveryMethod === 'whatsapp_and_library'
                      ? 'طلب العميل الإرسال عبر واتساب + التفعيل في قسم «مكتبتي».'
                      : 'التفعيل المباشر في قسم «مكتبتي» داخل حساب العميل فور تأكيد الدفع.'}
                  </p>
                </div>
                {selectedOrder.customerPhone && (
                  <a
                    href={buildWhatsAppUrl(
                      selectedOrder.customerPhone,
                      `مرحباً ${selectedOrder.customerName}، بخصوص طلبك رقم ${selectedOrder.orderNumber} من متجر MemoStore — تم تفعيل كتابك الإلكتروني ويمكنك تحميله الآن من قسم "مكتبتي" في حسابك.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>مراسلة العميل واتساب</span>
                  </a>
                )}
              </div>
            )}

            {/* Order Items & Financial Summary */}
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
              <div className="pt-2 border-t border-white/10 flex flex-wrap gap-4 text-neutral-400">
                <span>المجموع الفرعي: {formatEGP(selectedOrder.subtotal)}</span>
                {typeof selectedOrder.shippingCost === 'number' && (
                  <span>
                    الشحن: {selectedOrder.shippingCost === 0 ? 'مجاني / يحدد' : formatEGP(selectedOrder.shippingCost)}
                  </span>
                )}
                {selectedOrder.discountAmount > 0 && (
                  <span className="text-emerald-400">الخصم: -{formatEGP(selectedOrder.discountAmount)}</span>
                )}
                <span className="text-[#D4AF37] font-bold">الإجمالي: {formatEGP(selectedOrder.totalAmount)}</span>
              </div>
            </div>

            {/* Order Status Workflow & Verification */}
            <div className="bg-[#0B0B0B] border border-white/10 rounded-xl p-4 space-y-3 text-sm">
              <div className="flex flex-wrap justify-between gap-2">
                <span className="text-neutral-400">
                  الطريقة: <strong className="text-white">{METHOD_AR[selectedOrder.paymentMethod]}</strong>
                </span>
                <span className="text-neutral-400">
                  الهاتف / المحفظة: <strong className="text-white font-mono-num">{selectedOrder.paymentWalletNumber || '—'}</strong>
                </span>
                <span className="text-neutral-400">
                  المرجع: <strong className="text-[#D4AF37] font-mono-num">{selectedOrder.paymentReference || '—'}</strong>
                </span>
              </div>

              {loadingProofs ? (
                <p className="text-xs text-neutral-400">جاري تحميل صور إثبات الدفع...</p>
              ) : proofs.length > 0 ? (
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
              ) : null}

              <div className="space-y-2 pt-2">
                <label className="text-xs text-neutral-400 block">ملاحظة الإدارة (تظهر للعميل عند الحفظ)</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="مثال: تم التواصل وتأكيد موعد التسليم"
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
                {(selectedOrder.status === 'new' ||
                  selectedOrder.status === 'awaiting_payment' ||
                  selectedOrder.status === 'payment_submitted') && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleSetConfirming(selectedOrder)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-amber-600/20 border border-amber-500/40 text-amber-300 text-xs font-bold rounded-xl hover:bg-amber-600/30 transition-colors cursor-pointer"
                  >
                    <Clock className="w-4 h-4" />
                    <span>تحديث إلى «قيد التأكيد»</span>
                  </button>
                )}

                {isUnconfirmed(selectedOrder.status) && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleConfirmOrder(selectedOrder)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white text-xs font-bold rounded-xl hover:bg-emerald-500 transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>تأكيد الطلب وخصم المخزون</span>
                  </button>
                )}

                {selectedOrder.status !== 'preparing' &&
                  selectedOrder.status !== 'shipped' &&
                  selectedOrder.status !== 'delivered' &&
                  selectedOrder.status !== 'cancelled' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleMarkPreparing(selectedOrder)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-600/25 border border-indigo-400/40 text-indigo-200 text-xs font-bold rounded-xl hover:bg-indigo-600/40 transition-colors cursor-pointer"
                    >
                      <Package className="w-4 h-4" />
                      <span>تحديث إلى «قيد التجهيز»</span>
                    </button>
                  )}

                {selectedOrder.status !== 'delivered' && selectedOrder.status !== 'cancelled' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleCompletePhysicalDelivery(selectedOrder)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl hover:bg-[#E5C158] transition-colors cursor-pointer"
                  >
                    <PackageCheck className="w-4 h-4" />
                    <span>تحديث إلى «تم التسليم»</span>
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

            {/* Shipment Tracking Form */}
            <form onSubmit={handleMarkShipped} className="bg-[#0B0B0B] border border-[#D4AF37]/30 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2 text-[#D4AF37]">
                <Truck className="w-4 h-4" />
                <h4 className="text-sm font-bold">بيانات الشحن وبوليصة التتبع</h4>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-neutral-400 block">شركة الشحن *</label>
                  <input
                    type="text"
                    required
                    list="courier-suggestions"
                    value={courierName}
                    onChange={(e) => setCourierName(e.target.value)}
                    placeholder="Bosta / Aramex / Mylerz / Turbo"
                    className="w-full bg-[#141414] border border-white/15 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                  />
                  <datalist id="courier-suggestions">
                    <option value="Bosta (بوسطة)" />
                    <option value="Aramex (أرامكس)" />
                    <option value="Mylerz (مايلرز)" />
                    <option value="Turbo (تربو)" />
                    <option value="مندوب MemoStore المباشر" />
                  </datalist>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-neutral-400 block">رقم بوليصة الشحن / التتبع</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    placeholder="EG-99482011"
                    className="w-full bg-[#141414] border border-white/15 rounded-xl px-3 py-2 text-sm text-white font-mono-num focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="px-6 py-2.5 bg-sky-600 text-white text-xs font-bold rounded-xl hover:bg-sky-500 transition-colors cursor-pointer"
              >
                {busy ? 'جاري التحديث...' : 'تحديث الحالة إلى "تم الشحن" وإشعار العميل'}
              </button>
            </form>

            {/* Optional Digital Delivery Credentials Form */}
            <form onSubmit={handleDeliverOrder} className="bg-[#0B0B0B] border border-white/10 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-neutral-300">
                  <KeyRound className="w-4 h-4 text-[#D4AF37]" />
                  <h4 className="text-sm font-bold">تسليم بيانات رقمية إضافية (اختياري)</h4>
                </div>
                <span className="text-[11px] text-neutral-500">يُستخدم فقط للطلبات التي تتضمن عناصر رقمية</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs text-neutral-400 block">عنوان التسليم *</label>
                  <input
                    type="text"
                    required
                    value={activationTitle}
                    onChange={(e) => setActivationTitle(e.target.value)}
                    className="w-full bg-[#141414] border border-white/15 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-neutral-400 block">البريد / المفتاح / الكود *</label>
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
                  <label className="text-xs text-neutral-400 block">كلمة المرور / رمز إضافي (اختياري)</label>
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
                  <label className="text-xs text-neutral-400 block">تعليمات الاستخدام *</label>
                  <textarea
                    rows={2}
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
                className="px-6 py-2.5 border border-[#D4AF37]/50 text-[#D4AF37] text-xs font-bold rounded-xl hover:bg-[#D4AF37] hover:text-[#0B0B0B] transition-colors cursor-pointer"
              >
                {busy ? 'جاري التسليم...' : 'حفظ وتسليم البيانات الرقمية'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
