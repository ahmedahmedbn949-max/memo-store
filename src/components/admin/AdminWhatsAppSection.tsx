import React, { useEffect, useState } from 'react';
import { MessageCircle, Pencil, Plus, Power, Trash2, X } from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { useStore } from '../../context/StoreContext';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { clampStr, normalizeEgyptWhatsApp } from '../../lib/validation';
import type { WhatsAppNumberItem } from '../../types';

export function AdminWhatsAppSection() {
  const { settings, whatsappNumbers, showToast } = useStore();

  const [primaryWa, setPrimaryWa] = useState(settings.whatsappNumber);
  const [savingPrimary, setSavingPrimary] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [labelAr, setLabelAr] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [departmentAr, setDepartmentAr] = useState('');
  const [sortOrder, setSortOrder] = useState('1');
  const [isActive, setIsActive] = useState(true);
  const [savingItem, setSavingItem] = useState(false);

  useEffect(() => {
    setPrimaryWa(settings.whatsappNumber);
  }, [settings.whatsappNumber]);

  const handleSavePrimary = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeEgyptWhatsApp(primaryWa);
    if (normalized.length < 8) {
      showToast('يرجى إدخال رقم واتساب صحيح (مثال: 01012345678)', 'error');
      return;
    }
    setSavingPrimary(true);
    try {
      await setDoc(doc(db, 'settings', 'store'), {
        storeName: clampStr(settings.storeName || 'MemoStore', 60),
        announcementAr: clampStr(settings.announcementAr || '', 200),
        showAnnouncement: Boolean(settings.showAnnouncement),
        vodafoneCashNumber: clampStr(settings.vodafoneCashNumber || '01000000000', 25),
        instaPayHandle: clampStr(settings.instaPayHandle || 'memostore@instapay', 80),
        otherWalletsInfo: clampStr(settings.otherWalletsInfo || '', 240),
        whatsappNumber: clampStr(normalized, 25),
        supportEmail: clampStr(settings.supportEmail || 'support@memostore.eg', 160),
        facebookUrl: clampStr(settings.facebookUrl || '', 240),
        instagramUrl: clampStr(settings.instagramUrl || '', 240),
        tiktokUrl: clampStr(settings.tiktokUrl || '', 240),
        gaMeasurementId: clampStr(settings.gaMeasurementId || '', 40),
        metaPixelId: clampStr(settings.metaPixelId || '', 40),
        updatedAt: serverTimestamp(),
      });
      showToast('تم حفظ رقم الواتساب الرئيسي بنجاح', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'settings/store');
    } finally {
      setSavingPrimary(false);
    }
  };

  const openNew = () => {
    setEditingId(null);
    setLabelAr('');
    setPhoneNumber('');
    setDepartmentAr('');
    setSortOrder(String(whatsappNumbers.length + 1));
    setIsActive(true);
    setModalOpen(true);
  };

  const openEdit = (item: WhatsAppNumberItem) => {
    setEditingId(item.id);
    setLabelAr(item.labelAr);
    setPhoneNumber(item.phoneNumber);
    setDepartmentAr(item.departmentAr);
    setSortOrder(String(item.sortOrder));
    setIsActive(item.isActive);
    setModalOpen(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanLabel = clampStr(labelAr, 80);
    const normalizedPhone = clampStr(normalizeEgyptWhatsApp(phoneNumber), 25);
    const cleanDept = clampStr(departmentAr, 120);

    if (cleanLabel.length < 2 || normalizedPhone.length < 8) {
      showToast('يرجى إدخال اسم القسم ورقم واتساب صحيح', 'error');
      return;
    }

    const waId = editingId || `wa_${Date.now().toString(36)}`;
    const payload = {
      id: waId,
      labelAr: cleanLabel,
      phoneNumber: normalizedPhone,
      departmentAr: cleanDept,
      isActive,
      sortOrder: Math.max(0, Math.min(1000, Math.round(Number(sortOrder) || 0))),
      updatedAt: serverTimestamp(),
    };

    setSavingItem(true);
    try {
      if (editingId) {
        await updateDoc(doc(db, 'whatsappNumbers', editingId), payload);
        showToast('تم تحديث رقم الواتساب', 'success');
      } else {
        await setDoc(doc(db, 'whatsappNumbers', waId), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        showToast('تمت إضافة رقم الواتساب بنجاح', 'success');
      }
      setModalOpen(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `whatsappNumbers/${waId}`);
    } finally {
      setSavingItem(false);
    }
  };

  const handleToggle = async (item: WhatsAppNumberItem) => {
    try {
      await updateDoc(doc(db, 'whatsappNumbers', item.id), {
        isActive: !item.isActive,
        updatedAt: serverTimestamp(),
      });
      showToast(item.isActive ? 'تم إيقاف الرقم' : 'تم تفعيل الرقم', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `whatsappNumbers/${item.id}`);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'whatsappNumbers', id));
      showToast('تم حذف رقم الواتساب', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `whatsappNumbers/${id}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Primary WhatsApp Card */}
      <form
        onSubmit={handleSavePrimary}
        className="bg-[#141414] border border-[#D4AF37]/30 rounded-2xl p-6 space-y-4"
      >
        <div className="flex items-center gap-2 text-[#D4AF37]">
          <MessageCircle className="w-5 h-5" />
          <h2 className="text-lg font-bold text-white">رقم الواتساب الرئيسي للمتجر</h2>
        </div>
        <p className="text-xs text-neutral-400">
          أدخل رقمك المصري (مثل 01012345678) وسيتم تحويله تلقائياً إلى الصيغة الدولية للربط المباشر في المتجر.
        </p>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            required
            dir="ltr"
            value={primaryWa}
            onChange={(e) => setPrimaryWa(e.target.value)}
            placeholder="01012345678"
            className="flex-1 bg-[#0B0B0B] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white font-mono-num text-right focus:outline-none focus:border-[#D4AF37]"
          />
          <button
            type="submit"
            disabled={savingPrimary}
            className="px-6 py-2.5 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl hover:bg-[#E5C158] transition-colors whitespace-nowrap cursor-pointer"
          >
            {savingPrimary ? 'جاري الحفظ...' : 'حفظ الرقم الرئيسي'}
          </button>
        </div>
        {primaryWa && (
          <p className="text-[11px] text-neutral-500 font-mono-num" dir="ltr">
            https://wa.me/{normalizeEgyptWhatsApp(primaryWa)}
          </p>
        )}
      </form>

      {/* Multiple WhatsApp Numbers */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold text-white">أرقام واتساب إضافية (مبيعات / دعم فني / شحن وتوصيل)</h3>
          <p className="text-xs text-neutral-400 mt-0.5">
            أضف أكثر من رقم واتساب بتسميات مختلفة لتظهر للعملاء في زر الدعم العائم وصفحة تواصل معنا.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl hover:bg-[#E5C158] transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة رقم واتساب جديد</span>
        </button>
      </div>

      {whatsappNumbers.length === 0 ? (
        <div className="bg-[#141414] border border-white/10 rounded-2xl p-8 text-center text-sm text-neutral-400">
          لم تقم بإضافة أرقام واتساب إضافية بعد. يظهر حالياً رقم الواتساب الرئيسي فقط للعملاء.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {whatsappNumbers.map((item) => (
            <div
              key={item.id}
              className={`bg-[#141414] border rounded-2xl p-5 space-y-3 ${
                item.isActive ? 'border-white/10' : 'border-white/5 opacity-70'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h4 className="text-base font-bold text-white">{item.labelAr}</h4>
                  {item.departmentAr && (
                    <span className="text-xs text-neutral-400 block mt-0.5">{item.departmentAr}</span>
                  )}
                </div>
                <span className={`text-xs font-semibold ${item.isActive ? 'text-emerald-400' : 'text-neutral-500'}`}>
                  {item.isActive ? 'مفعل' : 'متوقف'}
                </span>
              </div>

              <div className="bg-[#0B0B0B] border border-white/10 rounded-xl px-4 py-2.5">
                <span className="text-sm font-mono-num font-bold text-[#D4AF37]" dir="ltr">
                  +{item.phoneNumber}
                </span>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-white/10">
                <span className="text-[11px] text-neutral-500 font-mono-num">الترتيب: {item.sortOrder}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggle(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-white/15 text-xs text-neutral-200 rounded-lg hover:border-[#D4AF37] cursor-pointer"
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>{item.isActive ? 'إيقاف' : 'تفعيل'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    aria-label="تعديل رقم الواتساب"
                    className="p-1.5 border border-white/15 text-neutral-300 hover:text-[#D4AF37] rounded-lg cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    aria-label="حذف رقم الواتساب"
                    className="p-1.5 border border-red-500/30 text-red-400 hover:bg-red-500/10 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveItem}
            className="bg-[#141414] border border-white/15 rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-lg font-bold text-white">
                {editingId ? 'تعديل رقم الواتساب' : 'إضافة رقم واتساب جديد'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <div className="space-y-1">
                <label className="text-xs text-neutral-400">اسم القسم / التسمية *</label>
                <input
                  type="text"
                  required
                  value={labelAr}
                  onChange={(e) => setLabelAr(e.target.value)}
                  placeholder="مثال: المبيعات والطلبات / خدمة الشحن"
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs text-neutral-400">رقم الواتساب *</label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="01012345678"
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num text-right"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs text-neutral-400">وصف مختصر أو مواعيد العمل (اختياري)</label>
                <input
                  type="text"
                  value={departmentAr}
                  onChange={(e) => setDepartmentAr(e.target.value)}
                  placeholder="مثال: للرد السريع على استفسارات الطلبات"
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs text-neutral-400">ترتيب الظهور</label>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-neutral-200 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                <span>الرقم مفعل ويظهر للعملاء</span>
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 border border-white/15 text-xs text-neutral-300 rounded-xl cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingItem}
                className="px-6 py-2 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl cursor-pointer"
              >
                {savingItem ? 'جاري الحفظ...' : 'حفظ الرقم'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
