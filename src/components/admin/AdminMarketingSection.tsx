import React, { useEffect, useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { useStore } from '../../context/StoreContext';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { HERO_IMAGE_PATH } from '../../lib/seedData';
import { clampStr, formatEGP, formatTimestampAr, normalizeEgyptWhatsApp } from '../../lib/validation';
import type { ContactMessage, Coupon, StoreSettings } from '../../types';

export function AdminMarketingSection({ section }: { section: 'coupons' | 'reviews' | 'content' | 'messages' | 'settings' }) {
  const { reviews, banners, faqs, settings, products, showToast } = useStore();

  // Coupons state
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [newCode, setNewCode] = useState('');
  const [newType, setNewType] = useState<'percent' | 'fixed'>('percent');
  const [newVal, setNewVal] = useState('10');
  const [newMin, setNewMin] = useState('100');
  const [newMaxUses, setNewMaxUses] = useState('100');
  const [newExpires, setNewExpires] = useState('2027-12-31');

  // Banner state
  const [bTitle, setBTitle] = useState('');
  const [bSub, setBSub] = useState('');
  const [bCta, setBCta] = useState('تصفح العروض');
  const [bUrl, setBUrl] = useState('/products?offers=true');

  // FAQ state
  const [fQuestion, setFQuestion] = useState('');
  const [fAnswer, setFAnswer] = useState('');

  // Contact messages
  const [messages, setMessages] = useState<ContactMessage[]>([]);

  // Settings form
  const [sForm, setSForm] = useState<StoreSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setSForm(settings);
  }, [settings]);

  useEffect(() => {
    if (section !== 'coupons') return;
    const unsub = onSnapshot(
      collection(db, 'coupons'),
      (snap) => setCoupons(snap.docs.map((d) => d.data() as Coupon)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'coupons')
    );
    return () => unsub();
  }, [section]);

  useEffect(() => {
    if (section !== 'messages') return;
    const unsub = onSnapshot(
      query(collection(db, 'contactMessages'), orderBy('createdAt', 'desc')),
      (snap) => setMessages(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContactMessage, 'id'>) }))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'contactMessages')
    );
    return () => unsub();
  }, [section]);

  const handleAddCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = newCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (code.length < 2) {
      showToast('أدخل كود خصم صالح باللغة الإنجليزية', 'error');
      return;
    }
    try {
      await setDoc(doc(db, 'coupons', code), {
        code,
        discountType: newType,
        discountValue: Math.max(1, Number(newVal) || 10),
        minOrderAmount: Math.max(0, Number(newMin) || 0),
        maxUses: Math.max(0, Math.round(Number(newMaxUses) || 100)),
        usedCount: 0,
        isActive: true,
        expiresAt: clampStr(newExpires, 40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNewCode('');
      showToast(`تم إنشاء الكوبون ${code}`, 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `coupons/${code}`);
    }
  };

  const handleToggleCoupon = async (c: Coupon) => {
    try {
      await updateDoc(doc(db, 'coupons', c.code), { isActive: !c.isActive, updatedAt: serverTimestamp() });
      showToast('تم تحديث حالة الكوبون', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `coupons/${c.code}`);
    }
  };

  const handleDeleteCoupon = async (code: string) => {
    try {
      await deleteDoc(doc(db, 'coupons', code));
      showToast('تم حذف الكوبون', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `coupons/${code}`);
    }
  };

  const handleApproveReview = async (id: string, isApproved: boolean) => {
    try {
      await updateDoc(doc(db, 'reviews', id), { isApproved, updatedAt: serverTimestamp() });
      showToast(isApproved ? 'تم نشر التقييم' : 'تم إخفاء التقييم', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `reviews/${id}`);
    }
  };

  const handleDeleteReview = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'reviews', id));
      showToast('تم حذف التقييم', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `reviews/${id}`);
    }
  };

  const handleAddBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = `ban_${Date.now().toString(36)}`;
    try {
      await setDoc(doc(db, 'banners', id), {
        titleAr: clampStr(bTitle, 140),
        subtitleAr: clampStr(bSub, 240),
        ctaTextAr: clampStr(bCta, 50),
        targetUrl: clampStr(bUrl, 200),
        imageUrl: HERO_IMAGE_PATH,
        isActive: true,
        sortOrder: banners.length + 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setBTitle('');
      setBSub('');
      showToast('تمت إضافة البانر بنجاح', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `banners/${id}`);
    }
  };

  const handleAddFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = `faq_${Date.now().toString(36)}`;
    try {
      await setDoc(doc(db, 'faqs', id), {
        questionAr: clampStr(fQuestion, 240),
        answerAr: clampStr(fAnswer, 1500),
        sortOrder: faqs.length + 1,
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setFQuestion('');
      setFAnswer('');
      showToast('تمت إضافة السؤال الشائع', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `faqs/${id}`);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await setDoc(doc(db, 'settings', 'store'), {
        storeName: clampStr(sForm.storeName || 'MemoStore', 60),
        announcementAr: clampStr(sForm.announcementAr, 200),
        showAnnouncement: Boolean(sForm.showAnnouncement),
        vodafoneCashNumber: clampStr(sForm.vodafoneCashNumber || '01000000000', 25),
        instaPayHandle: clampStr(sForm.instaPayHandle || 'memostore@instapay', 80),
        otherWalletsInfo: clampStr(sForm.otherWalletsInfo, 240),
        whatsappNumber: clampStr(normalizeEgyptWhatsApp(sForm.whatsappNumber) || '201000000000', 25),
        supportEmail: clampStr(sForm.supportEmail || 'support@memostore.eg', 160),
        facebookUrl: clampStr(sForm.facebookUrl, 240),
        instagramUrl: clampStr(sForm.instagramUrl, 240),
        tiktokUrl: clampStr(sForm.tiktokUrl, 240),
        gaMeasurementId: clampStr(sForm.gaMeasurementId, 40),
        metaPixelId: clampStr(sForm.metaPixelId, 40),
        updatedAt: serverTimestamp(),
      });
      showToast('تم حفظ إعدادات المتجر بنجاح', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'settings/store');
    } finally {
      setSavingSettings(false);
    }
  };

  if (section === 'coupons') {
    return (
      <div className="space-y-6">
        <form onSubmit={handleAddCoupon} className="bg-[#141414] border border-white/10 rounded-2xl p-6 space-y-4">
          <h3 className="text-base font-bold text-white">إنشاء كود خصم جديد</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-sm">
            <input
              type="text"
              required
              value={newCode}
              onChange={(e) => setNewCode(e.target.value.toUpperCase())}
              placeholder="الكود (MEMO20)"
              className="bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num uppercase"
            />
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value as 'percent' | 'fixed')}
              className="bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
            >
              <option value="percent">نسبة مئوية (%)</option>
              <option value="fixed">مبلغ ثابت (EGP)</option>
            </select>
            <input
              type="number"
              min={1}
              required
              value={newVal}
              onChange={(e) => setNewVal(e.target.value)}
              placeholder="قيمة الخصم"
              className="bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num"
            />
            <input
              type="number"
              min={0}
              value={newMin}
              onChange={(e) => setNewMin(e.target.value)}
              placeholder="الحد الأدنى للطلب"
              className="bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num"
            />
            <input
              type="number"
              min={1}
              value={newMaxUses}
              onChange={(e) => setNewMaxUses(e.target.value)}
              placeholder="الحد الأقصى للاستخدام"
              className="bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num"
            />
            <input
              type="text"
              value={newExpires}
              onChange={(e) => setNewExpires(e.target.value)}
              placeholder="YYYY-MM-DD"
              className="bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة الكوبون</span>
          </button>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {coupons.map((c) => (
            <div key={c.code} className="bg-[#141414] border border-white/10 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono-num text-lg font-bold text-[#D4AF37]">{c.code}</span>
                <span className={`text-xs font-semibold ${c.isActive ? 'text-emerald-400' : 'text-neutral-500'}`}>
                  {c.isActive ? 'نشط' : 'معطل'}
                </span>
              </div>
              <p className="text-sm text-white">
                خصم: {c.discountType === 'percent' ? `${c.discountValue}%` : formatEGP(c.discountValue)}
              </p>
              <p className="text-xs text-neutral-400 tabular-nums">
                الاستخدام: {c.usedCount} / {c.maxUses} · حد أدنى: {formatEGP(c.minOrderAmount)}
              </p>
              <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => handleToggleCoupon(c)}
                  className="px-3 py-1.5 border border-white/15 text-xs text-white rounded-lg cursor-pointer"
                >
                  {c.isActive ? 'تعطيل' : 'تفعيل'}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteCoupon(c.code)}
                  className="px-3 py-1.5 border border-red-500/30 text-xs text-red-400 rounded-lg cursor-pointer"
                >
                  حذف
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (section === 'reviews') {
    return (
      <div className="space-y-4">
        {reviews.length === 0 ? (
          <div className="bg-[#141414] border border-white/10 rounded-2xl p-10 text-center text-sm text-neutral-400">
            لا توجد تقييمات عملاء حتى الآن.
          </div>
        ) : (
          reviews.map((r) => {
            const prod = products.find((p) => p.id === r.productId);
            return (
              <div key={r.id} className="bg-[#141414] border border-white/10 rounded-2xl p-5 flex flex-col sm:flex-row justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-3 text-sm">
                    <span className="font-bold text-white">{r.authorName}</span>
                    <span className="text-[#D4AF37] tabular-nums">{r.rating} / 5</span>
                    <span className={`text-xs ${r.isApproved ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {r.isApproved ? 'منشور' : 'بانتظار الموافقة'}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-400">{prod?.nameAr || r.productId}</p>
                  <p className="text-sm text-neutral-200 pt-1">{r.commentAr}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0 self-start">
                  <button
                    type="button"
                    onClick={() => handleApproveReview(r.id, !r.isApproved)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-lg cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{r.isApproved ? 'إخفاء' : 'اعتماد ونشر'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteReview(r.id)}
                    className="p-2 border border-red-500/30 text-red-400 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    );
  }

  if (section === 'content') {
    return (
      <div className="space-y-8">
        {/* Banners */}
        <div className="bg-[#141414] border border-white/10 rounded-2xl p-6 space-y-5">
          <h3 className="text-lg font-bold text-white">بانرات الصفحة الرئيسية</h3>
          <form onSubmit={handleAddBanner} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <input
              type="text"
              required
              value={bTitle}
              onChange={(e) => setBTitle(e.target.value)}
              placeholder="عنوان البانر"
              className="bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
            />
            <input
              type="text"
              value={bSub}
              onChange={(e) => setBSub(e.target.value)}
              placeholder="وصف مختصر"
              className="bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
            />
            <input
              type="text"
              required
              value={bCta}
              onChange={(e) => setBCta(e.target.value)}
              placeholder="نص الزر"
              className="bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
            />
            <input
              type="text"
              required
              dir="ltr"
              value={bUrl}
              onChange={(e) => setBUrl(e.target.value)}
              placeholder="/products?offers=true"
              className="bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num"
            />
            <div className="sm:col-span-2">
              <button type="submit" className="px-5 py-2.5 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl cursor-pointer">
                إضافة بانر
              </button>
            </div>
          </form>

          <div className="space-y-2.5">
            {banners.map((b) => (
              <div key={b.id} className="p-4 rounded-xl bg-[#0B0B0B] border border-white/10 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-white">{b.titleAr}</p>
                  <p className="text-xs text-neutral-400">{b.subtitleAr}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      updateDoc(doc(db, 'banners', b.id), { isActive: !b.isActive, updatedAt: serverTimestamp() })
                    }
                    className="px-3 py-1.5 border border-white/15 text-xs text-white rounded-lg cursor-pointer"
                  >
                    {b.isActive ? 'إخفاء' : 'تفعيل'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteDoc(doc(db, 'banners', b.id))}
                    className="p-2 text-red-400 hover:bg-red-500/10 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* FAQs */}
        <div className="bg-[#141414] border border-white/10 rounded-2xl p-6 space-y-5">
          <h3 className="text-lg font-bold text-white">الأسئلة الشائعة (FAQ)</h3>
          <form onSubmit={handleAddFaq} className="space-y-3 text-sm">
            <input
              type="text"
              required
              value={fQuestion}
              onChange={(e) => setFQuestion(e.target.value)}
              placeholder="السؤال"
              className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
            />
            <textarea
              rows={2}
              required
              value={fAnswer}
              onChange={(e) => setFAnswer(e.target.value)}
              placeholder="الإجابة"
              className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl p-3 text-white"
            />
            <button type="submit" className="px-5 py-2.5 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl cursor-pointer">
              إضافة سؤال
            </button>
          </form>

          <div className="space-y-2.5">
            {faqs.map((f) => (
              <div key={f.id} className="p-4 rounded-xl bg-[#0B0B0B] border border-white/10 flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-white">{f.questionAr}</p>
                  <p className="text-xs text-neutral-400 mt-1">{f.answerAr}</p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteDoc(doc(db, 'faqs', f.id))}
                  className="p-2 text-red-400 hover:bg-red-500/10 rounded-lg shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (section === 'messages') {
    return (
      <div className="space-y-4">
        {messages.length === 0 ? (
          <div className="bg-[#141414] border border-white/10 rounded-2xl p-10 text-center text-sm text-neutral-400">
            لا توجد رسائل تواصل واردة.
          </div>
        ) : (
          messages.map((m) => (
            <div key={m.id} className="bg-[#141414] border border-white/10 rounded-2xl p-5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-white">{m.subject}</span>
                  <span className="text-xs text-neutral-400 block">
                    {m.name} · {m.email} · {m.phone || 'بدون هاتف'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={m.status}
                    onChange={(e) =>
                      updateDoc(doc(db, 'contactMessages', m.id), {
                        status: e.target.value,
                        updatedAt: serverTimestamp(),
                      })
                    }
                    className="bg-[#0B0B0B] border border-white/15 rounded-lg px-2.5 py-1 text-xs text-white"
                  >
                    <option value="new">جديد</option>
                    <option value="replied">تم الرد</option>
                    <option value="closed">مغلق</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => deleteDoc(doc(db, 'contactMessages', m.id))}
                    className="p-1.5 text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <p className="text-sm text-neutral-200">{m.message}</p>
              <p className="text-xs text-neutral-500">{formatTimestampAr(m.createdAt)}</p>
            </div>
          ))
        )}
      </div>
    );
  }

  // Store Settings Form
  return (
    <form onSubmit={handleSaveSettings} className="bg-[#141414] border border-white/10 rounded-2xl p-6 space-y-5 max-w-3xl">
      <h3 className="text-lg font-bold text-white">إعدادات المتجر والدفع والتتبع التسويقي</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
        <div className="space-y-1">
          <label className="text-xs text-neutral-400">اسم المتجر</label>
          <input
            type="text"
            required
            value={sForm.storeName}
            onChange={(e) => setSForm({ ...sForm, storeName: e.target.value })}
            className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-neutral-400">رقم فودافون كاش / المحافظ</label>
          <input
            type="text"
            required
            dir="ltr"
            value={sForm.vodafoneCashNumber}
            onChange={(e) => setSForm({ ...sForm, vodafoneCashNumber: e.target.value })}
            className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-neutral-400">عنوان InstaPay</label>
          <input
            type="text"
            required
            dir="ltr"
            value={sForm.instaPayHandle}
            onChange={(e) => setSForm({ ...sForm, instaPayHandle: e.target.value })}
            className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-neutral-400">رقم الواتساب الخاص بك (مثال: 01012345678)</label>
          <input
            type="text"
            required
            dir="ltr"
            value={sForm.whatsappNumber}
            onChange={(e) => setSForm({ ...sForm, whatsappNumber: e.target.value })}
            placeholder="01012345678"
            className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num"
          />
          {sForm.whatsappNumber && (
            <span className="text-[11px] text-neutral-500 block font-mono-num" dir="ltr">
              wa.me/{normalizeEgyptWhatsApp(sForm.whatsappNumber)}
            </span>
          )}
        </div>
        <div className="space-y-1">
          <label className="text-xs text-neutral-400">البريد الإلكتروني للدعم</label>
          <input
            type="email"
            required
            dir="ltr"
            value={sForm.supportEmail}
            onChange={(e) => setSForm({ ...sForm, supportEmail: e.target.value })}
            className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-neutral-400">Google Analytics 4 ID (اختياري)</label>
          <input
            type="text"
            dir="ltr"
            placeholder="G-XXXXXXXXXX"
            value={sForm.gaMeasurementId}
            onChange={(e) => setSForm({ ...sForm, gaMeasurementId: e.target.value })}
            className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-neutral-400">Meta Pixel ID (اختياري)</label>
          <input
            type="text"
            dir="ltr"
            placeholder="123456789012345"
            value={sForm.metaPixelId}
            onChange={(e) => setSForm({ ...sForm, metaPixelId: e.target.value })}
            className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-neutral-400">رابط فيسبوك</label>
          <input
            type="text"
            dir="ltr"
            value={sForm.facebookUrl}
            onChange={(e) => setSForm({ ...sForm, facebookUrl: e.target.value })}
            className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-neutral-400">رابط إنستغرام</label>
          <input
            type="text"
            dir="ltr"
            value={sForm.instagramUrl}
            onChange={(e) => setSForm({ ...sForm, instagramUrl: e.target.value })}
            className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-neutral-400">رابط تيك توك</label>
          <input
            type="text"
            dir="ltr"
            value={sForm.tiktokUrl}
            onChange={(e) => setSForm({ ...sForm, tiktokUrl: e.target.value })}
            className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
          />
        </div>
        <div className="sm:col-span-2 space-y-1">
          <label className="text-xs text-neutral-400">تعليمات المحافظ الأخرى</label>
          <input
            type="text"
            value={sForm.otherWalletsInfo}
            onChange={(e) => setSForm({ ...sForm, otherWalletsInfo: e.target.value })}
            className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
          />
        </div>
        <div className="sm:col-span-2 space-y-1">
          <label className="text-xs text-neutral-400">شريط التنبيه العلوي</label>
          <input
            type="text"
            value={sForm.announcementAr}
            onChange={(e) => setSForm({ ...sForm, announcementAr: e.target.value })}
            className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="inline-flex items-center gap-2 text-xs text-neutral-200 cursor-pointer">
            <input
              type="checkbox"
              checked={sForm.showAnnouncement}
              onChange={(e) => setSForm({ ...sForm, showAnnouncement: e.target.checked })}
            />
            <span>إظهار شريط التنبيه أعلى الموقع</span>
          </label>
        </div>
      </div>

      <button
        type="submit"
        disabled={savingSettings}
        className="px-6 py-3 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl hover:bg-[#E5C158] transition-colors cursor-pointer"
      >
        {savingSettings ? 'جاري الحفظ...' : 'حفظ الإعدادات'}
      </button>
    </form>
  );
}
