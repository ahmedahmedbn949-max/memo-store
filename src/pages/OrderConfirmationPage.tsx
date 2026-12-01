import React, { useEffect, useState } from 'react';
import { CheckCircle2, Copy, Search } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { useStore } from '../context/StoreContext';
import { useSeoMeta } from '../hooks/useSeoMeta';
import { db, logFirestoreError, OperationType } from '../firebase';
import { formatEGP } from '../lib/validation';
import type { Order } from '../types';

export function OrderConfirmationPage({ orderId }: { orderId: string }) {
  const { user, orders, navigate, showToast, settings } = useStore();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  useSeoMeta({
    title: `تأكيد الطلب – ${settings.storeName || 'MemoStore'}`,
    description: 'تم استلام طلبك بنجاح وجاري مراجعة الدفع يدوياً.',
    canonicalPath: `/order-confirmation/${orderId}`,
  });

  useEffect(() => {
    const found = orders.find((o) => o.id === orderId);
    if (found) {
      setOrder(found);
      setLoading(false);
      return;
    }
    if (!user) {
      setLoading(false);
      return;
    }
    getDoc(doc(db, 'orders', orderId))
      .then((snap) => {
        if (snap.exists()) {
          setOrder({ id: snap.id, ...(snap.data() as Omit<Order, 'id'>) });
        }
      })
      .catch((err) => {
        logFirestoreError(err, OperationType.GET, `orders/${orderId}`);
      })
      .finally(() => setLoading(false));
  }, [orderId, orders, user]);

  const copyOrderNumber = async () => {
    if (!order) return;
    try {
      await navigator.clipboard.writeText(order.orderNumber);
      showToast('تم نسخ رقم الطلب', 'info');
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <div className="h-48 rounded-2xl bg-[#141414] border border-white/10 animate-pulse" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-white">تعذر العثور على الطلب</h1>
        <p className="text-sm text-neutral-400">يرجى تسجيل الدخول بالحساب الذي تم الطلب منه لعرض التفاصيل.</p>
        <button
          type="button"
          onClick={() => navigate('/track-order')}
          className="px-6 py-3 bg-[#D4AF37] text-[#0B0B0B] text-sm font-bold rounded-xl cursor-pointer"
        >
          الذهاب لتتبع الطلب
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <div className="bg-[#141414] border border-[#D4AF37]/30 rounded-2xl p-6 sm:p-10 space-y-6 text-center">
        <div className="w-16 h-16 rounded-2xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#D4AF37] flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold text-white">تم تسجيل طلبك بنجاح</h1>
          <p className="text-sm text-neutral-300">
            شكراً لطلبك من {settings.storeName || 'MemoStore'}. سيقوم فريقنا بمراجعة إثبات الدفع وتفعيل اشتراكك في أقرب وقت.
          </p>
        </div>

        <div className="inline-flex items-center gap-3 px-5 py-3 rounded-xl bg-[#0B0B0B] border border-white/10">
          <span className="text-xs text-neutral-400">رقم الطلب:</span>
          <span className="font-mono-num text-lg font-bold text-[#D4AF37]" dir="ltr">
            {order.orderNumber}
          </span>
          <button
            type="button"
            onClick={copyOrderNumber}
            aria-label="نسخ رقم الطلب"
            className="text-neutral-400 hover:text-white cursor-pointer"
          >
            <Copy className="w-4 h-4" />
          </button>
        </div>

        <div className="text-right bg-[#0B0B0B] border border-white/10 rounded-xl p-5 space-y-3 text-sm">
          <h2 className="font-bold text-white border-b border-white/10 pb-2">تفاصيل المنتجات</h2>
          {order.items.map((item, idx) => (
            <div key={idx} className="flex justify-between text-neutral-300">
              <span>
                {item.nameAr} ({item.durationLabel}) × {item.quantity}
              </span>
              <span className="tabular-nums text-white">{formatEGP(item.unitPrice * item.quantity)}</span>
            </div>
          ))}
          <div className="flex justify-between font-bold text-base pt-3 border-t border-white/10">
            <span className="text-white">الإجمالي</span>
            <span className="text-[#D4AF37] tabular-nums">{formatEGP(order.totalAmount)}</span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate(`/track-order?num=${order.orderNumber}`)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 bg-[#D4AF37] text-[#0B0B0B] text-sm font-bold rounded-xl hover:bg-[#E5C158] transition-colors cursor-pointer"
          >
            <Search className="w-4 h-4" />
            <span>تتبع حالة الطلب واستلام التفعيل</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/products')}
            className="w-full sm:w-auto px-6 py-3.5 border border-white/15 text-white text-sm font-semibold rounded-xl hover:bg-white/5 transition-colors cursor-pointer"
          >
            العودة للمتجر
          </button>
        </div>
      </div>
    </div>
  );
}
