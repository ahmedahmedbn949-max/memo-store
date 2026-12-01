import React, { useEffect, useState } from 'react';
import { CheckCircle2, Copy, KeyRound, Lock, Search, Upload } from 'lucide-react';
import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { useStore } from '../context/StoreContext';
import { useSeoMeta } from '../hooks/useSeoMeta';
import { db, getArabicFirestoreErrorMessage, logFirestoreError, OperationType } from '../firebase';
import { compressImageToDataUrl } from '../lib/imageUtils';
import { clampStr, formatEGP, formatTimestampAr } from '../lib/validation';
import type { Order, OrderDelivery, OrderStatus } from '../types';
import { SCHEMA_LIMITS } from '../types';

const STATUS_LABELS: Record<OrderStatus, string> = {
  awaiting_payment: 'في انتظار إرسال إثبات الدفع',
  payment_submitted: 'تم استلام إثبات الدفع (قيد المراجعة)',
  payment_verified: 'تم تأكيد الدفع (جاري تجهيز التفعيل)',
  delivered: 'تم تسليم الاشتراك بنجاح',
  cancelled: 'ملغي',
};

export function TrackOrderPage() {
  const { user, orders, currentPath, signInWithGoogle, authBusy, authError, showToast, settings } = useStore();
  const initialNum = new URLSearchParams(currentPath.split('?')[1] || '').get('num') || '';

  const [searchNum, setSearchNum] = useState(initialNum);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [delivery, setDelivery] = useState<OrderDelivery | null>(null);
  const [loadingDelivery, setLoadingDelivery] = useState(false);

  const [newRef, setNewRef] = useState('');
  const [newWallet, setNewWallet] = useState('');
  const [newProofImg, setNewProofImg] = useState('');
  const [updatingProof, setUpdatingProof] = useState(false);

  useSeoMeta({
    title: `تتبع الطلب – ${settings.storeName || 'MemoStore'}`,
    description: 'تتبع حالة طلبك واستلم بيانات الاشتراك الرقمي بأمان بعد تأكيد الدفع.',
    canonicalPath: '/track-order',
  });

  useEffect(() => {
    if (orders.length === 0) {
      setSelectedOrder(null);
      return;
    }
    if (searchNum.trim()) {
      const match = orders.find(
        (o) => o.orderNumber.toUpperCase() === searchNum.trim().toUpperCase()
      );
      if (match) {
        setSelectedOrder(match);
        return;
      }
    }
    if (!selectedOrder || !orders.some((o) => o.id === selectedOrder.id)) {
      setSelectedOrder(orders[0]);
    } else {
      const refreshed = orders.find((o) => o.id === selectedOrder.id);
      if (refreshed) setSelectedOrder(refreshed);
    }
  }, [orders, searchNum, selectedOrder]);

  useEffect(() => {
    setDelivery(null);
    if (!selectedOrder || !user || selectedOrder.status !== 'delivered') return;
    setLoadingDelivery(true);
    getDoc(doc(db, 'orders', selectedOrder.id, 'delivery', 'credentials'))
      .then((snap) => {
        if (snap.exists()) {
          setDelivery({ id: snap.id, ...(snap.data() as Omit<OrderDelivery, 'id'>) });
        }
      })
      .catch((err) => {
        logFirestoreError(err, OperationType.GET, `orders/${selectedOrder.id}/delivery/credentials`);
      })
      .finally(() => setLoadingDelivery(false));
  }, [selectedOrder, user]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const match = orders.find(
      (o) => o.orderNumber.toUpperCase() === searchNum.trim().toUpperCase()
    );
    if (match) {
      setSelectedOrder(match);
    } else {
      showToast('لم يتم العثور على طلب بهذا الرقم في حسابك', 'error');
    }
  };

  const handleProofFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 1000, 250000);
      setNewProofImg(dataUrl);
      showToast('تم تجهيز صورة الإيصال', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'فشل معالجة الصورة', 'error');
    }
  };

  const handleSubmitProofUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedOrder || updatingProof) return;
    const cleanRef = clampStr(newRef, SCHEMA_LIMITS.PAYMENT_REF_MAX);
    const cleanWallet = clampStr(newWallet, 40);
    if (!cleanRef && !newProofImg) {
      showToast('يرجى إدخال رقم المرجع أو إرفاق صورة الإيصال', 'error');
      return;
    }
    setUpdatingProof(true);
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', selectedOrder.id), {
      paymentMethod: selectedOrder.paymentMethod,
      paymentWalletNumber: cleanWallet || selectedOrder.paymentWalletNumber,
      paymentReference: cleanRef || selectedOrder.paymentReference,
      status: 'payment_submitted',
      updatedAt: serverTimestamp(),
    });
    const proofId = `proof_${Date.now().toString(36)}`;
    batch.set(doc(db, 'orders', selectedOrder.id, 'paymentProofs', proofId), {
      orderId: selectedOrder.id,
      userId: user.uid,
      imageDataUrl: newProofImg,
      referenceText: cleanRef,
      walletNumber: cleanWallet,
      createdAt: serverTimestamp(),
    });
    try {
      await batch.commit();
      setNewRef('');
      setNewWallet('');
      setNewProofImg('');
      showToast('تم تحديث إثبات الدفع بنجاح', 'success');
    } catch (err) {
      logFirestoreError(err, OperationType.UPDATE, `orders/${selectedOrder.id}`);
      showToast(
        getArabicFirestoreErrorMessage(err, 'تعذر إرسال إثبات الدفع. يرجى المحاولة مرة أخرى.'),
        'error'
      );
    } finally {
      setUpdatingProof(false);
    }
  };

  const copyVal = async (val: string, label: string) => {
    try {
      await navigator.clipboard.writeText(val);
      showToast(`تم نسخ ${label}`, 'info');
    } catch {
      // ignore
    }
  };

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16">
        <div className="bg-[#141414] border border-white/10 rounded-2xl p-8 text-center space-y-4">
          <Lock className="w-10 h-10 text-[#D4AF37] mx-auto" />
          <h1 className="text-2xl font-bold text-white">تتبع الطلب المحمي</h1>
          <p className="text-sm text-neutral-400 leading-relaxed">
            لحماية خصوصيتك وبيانات اشتراكاتك الرقمية، يرجى تسجيل الدخول بالحساب المستخدم في الشراء لعرض حالة الطلب واستلام بيانات التفعيل.
          </p>
          <button
            type="button"
            disabled={authBusy}
            onClick={signInWithGoogle}
            className="px-7 py-3 bg-[#D4AF37] text-[#0B0B0B] text-sm font-bold rounded-xl hover:bg-[#E5C158] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {authBusy ? 'جاري فتح تسجيل الدخول عبر جوجل...' : 'تسجيل الدخول بحساب جوجل'}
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

  const steps: { key: OrderStatus; label: string }[] = [
    { key: 'awaiting_payment', label: 'إنشاء الطلب' },
    { key: 'payment_submitted', label: 'إرسال إثبات الدفع' },
    { key: 'payment_verified', label: 'تأكيد الدفع' },
    { key: 'delivered', label: 'تسليم الاشتراك' },
  ];

  const currentStepIdx = selectedOrder
    ? steps.findIndex((s) => s.key === selectedOrder.status)
    : -1;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">تتبع الطلبات والتسليم الرقمي</h1>
          <p className="text-sm text-neutral-400 mt-1">تابع حالة مراجعة الدفع واستلم بيانات اشتراكك بأمان</p>
        </div>

        <form onSubmit={handleSearch} className="flex gap-2 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search className="w-4 h-4 text-neutral-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchNum}
              onChange={(e) => setSearchNum(e.target.value)}
              placeholder="رقم الطلب (MS-...)"
              className="w-full bg-[#141414] border border-white/15 rounded-xl pr-9 pl-3 py-2.5 text-sm text-white font-mono-num uppercase focus:outline-none focus:border-[#D4AF37]"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl cursor-pointer"
          >
            بحث
          </button>
        </form>
      </div>

      {orders.length === 0 ? (
        <div className="bg-[#141414] border border-white/10 rounded-2xl p-12 text-center space-y-3">
          <p className="text-base font-semibold text-white">لا توجد طلبات مسجلة في حسابك حتى الآن</p>
          <p className="text-sm text-neutral-400">عند إتمام أي طلب سيظهر هنا مع كافة مراحل التتبع.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Orders Sidebar */}
          <div className="lg:col-span-4 space-y-3">
            <h2 className="text-sm font-bold text-neutral-300">طلباتك ({orders.length})</h2>
            <div className="space-y-2.5">
              {orders.map((ord) => (
                <button
                  key={ord.id}
                  type="button"
                  onClick={() => setSelectedOrder(ord)}
                  className={`w-full text-right p-4 rounded-2xl border transition-colors cursor-pointer ${
                    selectedOrder?.id === ord.id
                      ? 'bg-[#181610] border-[#D4AF37]'
                      : 'bg-[#141414] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-mono-num text-sm font-bold text-[#D4AF37]" dir="ltr">
                      {ord.orderNumber}
                    </span>
                    <span className="text-xs text-neutral-400 tabular-nums">{formatEGP(ord.totalAmount)}</span>
                  </div>
                  <p className="text-xs text-neutral-300 truncate">{STATUS_LABELS[ord.status]}</p>
                  <p className="text-[11px] text-neutral-500 mt-1">{formatTimestampAr(ord.createdAt)}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Selected Order Details */}
          {selectedOrder && (
            <div className="lg:col-span-8 space-y-6">
              <div className="bg-[#141414] border border-white/10 rounded-2xl p-6 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/10">
                  <div>
                    <span className="text-xs text-neutral-400 block">رقم الطلب</span>
                    <span className="font-mono-num text-xl font-bold text-[#D4AF37]" dir="ltr">
                      {selectedOrder.orderNumber}
                    </span>
                  </div>
                  <div className="text-left">
                    <span className="text-xs text-neutral-400 block">الحالة الحالية</span>
                    <span className="text-sm font-bold text-white">{STATUS_LABELS[selectedOrder.status]}</span>
                  </div>
                </div>

                {/* Timeline */}
                {selectedOrder.status !== 'cancelled' && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {steps.map((step, idx) => {
                      const done = idx <= currentStepIdx;
                      return (
                        <div
                          key={step.key}
                          className={`p-3 rounded-xl border text-center space-y-1.5 ${
                            done
                              ? 'bg-[#D4AF37]/10 border-[#D4AF37]/50 text-[#D4AF37]'
                              : 'bg-[#0B0B0B] border-white/10 text-neutral-500'
                          }`}
                        >
                          <CheckCircle2 className="w-4 h-4 mx-auto" />
                          <span className="block text-xs font-semibold">{step.label}</span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {selectedOrder.adminNote && (
                  <div className="p-4 rounded-xl bg-[#0B0B0B] border border-[#D4AF37]/30 text-sm text-neutral-200">
                    <span className="font-bold text-[#D4AF37] block mb-1">ملاحظة الإدارة:</span>
                    {selectedOrder.adminNote}
                  </div>
                )}

                {/* Secure Digital Delivery Box */}
                {selectedOrder.status === 'delivered' && (
                  <div className="bg-[#0B0B0B] border border-[#D4AF37] rounded-2xl p-5 space-y-4">
                    <div className="flex items-center gap-2 text-[#D4AF37]">
                      <KeyRound className="w-5 h-5" />
                      <h3 className="text-base font-bold">بيانات تفعيل الاشتراك الرقمي</h3>
                    </div>

                    {loadingDelivery ? (
                      <p className="text-sm text-neutral-400">جاري فك تشفير وتحميل بيانات التفعيل...</p>
                    ) : delivery ? (
                      <div className="space-y-3 text-sm">
                        <p className="font-semibold text-white">{delivery.activationTitleAr}</p>
                        <div className="flex items-center justify-between gap-2 bg-[#141414] px-4 py-3 rounded-xl border border-white/10">
                          <div className="min-w-0">
                            <span className="text-xs text-neutral-400 block">البريد / مفتاح التفعيل</span>
                            <span className="font-mono-num text-white break-all" dir="ltr">
                              {delivery.accountEmailOrKey}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyVal(delivery.accountEmailOrKey, 'بيانات التفعيل')}
                            className="p-2 text-[#D4AF37] hover:bg-white/5 rounded-lg shrink-0 cursor-pointer"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                        </div>

                        {delivery.accountPasswordOrCode && (
                          <div className="flex items-center justify-between gap-2 bg-[#141414] px-4 py-3 rounded-xl border border-white/10">
                            <div className="min-w-0">
                              <span className="text-xs text-neutral-400 block">كلمة المرور / رمز PIN</span>
                              <span className="font-mono-num text-white break-all" dir="ltr">
                                {delivery.accountPasswordOrCode}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => copyVal(delivery.accountPasswordOrCode, 'كلمة المرور')}
                              className="p-2 text-[#D4AF37] hover:bg-white/5 rounded-lg shrink-0 cursor-pointer"
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                          </div>
                        )}

                        <div className="p-3 rounded-xl bg-[#141414] border border-white/10 text-xs text-neutral-300 leading-relaxed">
                          <span className="font-bold text-white block mb-1">تعليمات الاستخدام:</span>
                          {delivery.instructionsAr}
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-neutral-400">لم يتم إرفاق بيانات نصية؛ تواصل مع الدعم عبر واتساب.</p>
                    )}
                  </div>
                )}

                {/* Items */}
                <div className="space-y-2.5 text-sm">
                  <h3 className="font-bold text-white">المنتجات المطلوبة</h3>
                  {selectedOrder.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between text-neutral-300 py-1.5 border-b border-white/5">
                      <span>
                        {item.nameAr} ({item.durationLabel}) × {item.quantity}
                      </span>
                      <span className="tabular-nums text-white">{formatEGP(item.unitPrice * item.quantity)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between font-bold text-base pt-2">
                    <span className="text-white">الإجمالي النهائي</span>
                    <span className="text-[#D4AF37] tabular-nums">{formatEGP(selectedOrder.totalAmount)}</span>
                  </div>
                </div>
              </div>

              {/* Submit/Update Payment Proof if still pending */}
              {(selectedOrder.status === 'awaiting_payment' ||
                selectedOrder.status === 'payment_submitted') && (
                <form
                  onSubmit={handleSubmitProofUpdate}
                  className="bg-[#141414] border border-white/10 rounded-2xl p-6 space-y-4"
                >
                  <h3 className="text-base font-bold text-white">إرسال أو تحديث إثبات الدفع</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={newWallet}
                      onChange={(e) => setNewWallet(e.target.value)}
                      placeholder="رقم المحفظة المحول منها"
                      className="bg-[#0B0B0B] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                    />
                    <input
                      type="text"
                      value={newRef}
                      onChange={(e) => setNewRef(e.target.value)}
                      placeholder="رقم المرجع / العملية"
                      className="bg-[#0B0B0B] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                  <label className="flex items-center justify-center gap-2 p-4 border border-dashed border-white/20 rounded-xl bg-[#0B0B0B] cursor-pointer hover:border-[#D4AF37]/50 text-xs text-neutral-300">
                    <Upload className="w-4 h-4 text-[#D4AF37]" />
                    <span>{newProofImg ? 'تم إرفاق صورة جديدة' : 'رفع صورة إيصال الدفع'}</span>
                    <input type="file" accept="image/*" onChange={handleProofFile} className="hidden" />
                  </label>
                  <button
                    type="submit"
                    disabled={updatingProof}
                    className="px-6 py-2.5 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl hover:bg-[#E5C158] transition-colors cursor-pointer"
                  >
                    {updatingProof ? 'جاري الإرسال...' : 'إرسال إثبات الدفع للمراجعة'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
