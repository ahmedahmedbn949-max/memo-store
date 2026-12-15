import React, { useState } from 'react';
import { Pencil, Plus, Power, Trash2, Wallet, X } from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { useStore } from '../../context/StoreContext';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { seedDefaultPaymentGateways } from '../../lib/seedData';
import { clampStr, toSlug } from '../../lib/validation';
import { PaymentGateway, PaymentMethod, SCHEMA_LIMITS } from '../../types';

const PROVIDER_LABELS: Record<PaymentMethod, string> = {
  cash_on_delivery: 'الدفع عند الاستلام (COD)',
  vodafone_cash: 'فودافون كاش',
  instapay: 'إنستاباي (InstaPay)',
  e_wallet: 'محفظة إلكترونية',
  manual_transfer: 'تحويل بنكي / يدوي',
};

export function AdminGatewaysSection() {
  const { paymentGateways, showToast } = useStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [nameAr, setNameAr] = useState('');
  const [providerType, setProviderType] = useState<PaymentMethod>('vodafone_cash');
  const [accountLabelAr, setAccountLabelAr] = useState('رقم المحفظة');
  const [accountValue, setAccountValue] = useState('');
  const [instructionsAr, setInstructionsAr] = useState('');
  const [sortOrder, setSortOrder] = useState('1');
  const [isActive, setIsActive] = useState(true);

  const openNew = () => {
    setEditingId(null);
    setNameAr('');
    setProviderType('vodafone_cash');
    setAccountLabelAr('رقم المحفظة / الحساب');
    setAccountValue('');
    setInstructionsAr('قم بتحويل المبلغ المطلوب ثم أرفق صورة الإيصال أو رقم المرجع للمراجعة.');
    setSortOrder(String(paymentGateways.length + 1));
    setIsActive(true);
    setModalOpen(true);
  };

  const openEdit = (gw: PaymentGateway) => {
    setEditingId(gw.id);
    setNameAr(gw.nameAr);
    setProviderType(gw.providerType);
    setAccountLabelAr(gw.accountLabelAr);
    setAccountValue(gw.accountValue);
    setInstructionsAr(gw.instructionsAr);
    setSortOrder(String(gw.sortOrder));
    setIsActive(gw.isActive);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = clampStr(nameAr, SCHEMA_LIMITS.GATEWAY_NAME_MAX);
    const cleanLabel = clampStr(accountLabelAr, SCHEMA_LIMITS.GATEWAY_NAME_MAX);
    const cleanAccount = clampStr(accountValue, SCHEMA_LIMITS.GATEWAY_ACCOUNT_MAX);
    const cleanInst = clampStr(instructionsAr, SCHEMA_LIMITS.GATEWAY_INSTRUCTIONS_MAX);

    if (cleanName.length < 2 || cleanLabel.length < 2 || cleanAccount.length < 2) {
      showToast('يرجى إدخال اسم البوابة وبيانات الحساب بشكل صحيح', 'error');
      return;
    }

    const gatewayId = editingId || toSlug(`${providerType}-${Date.now().toString(36)}`).slice(0, 64);
    const payload = {
      id: gatewayId,
      nameAr: cleanName,
      providerType,
      accountLabelAr: cleanLabel,
      accountValue: cleanAccount,
      instructionsAr: cleanInst,
      isActive,
      sortOrder: Math.max(0, Math.min(1000, Math.round(Number(sortOrder) || 0))),
      updatedAt: serverTimestamp(),
    };

    setSaving(true);
    try {
      if (editingId) {
        await updateDoc(doc(db, 'paymentGateways', editingId), payload);
        showToast('تم تحديث بوابة الدفع بنجاح', 'success');
      } else {
        await setDoc(doc(db, 'paymentGateways', gatewayId), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        showToast('تمت إضافة بوابة الدفع بنجاح', 'success');
      }
      setModalOpen(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `paymentGateways/${gatewayId}`);
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (gw: PaymentGateway) => {
    try {
      await updateDoc(doc(db, 'paymentGateways', gw.id), {
        isActive: !gw.isActive,
        updatedAt: serverTimestamp(),
      });
      showToast(gw.isActive ? 'تم تعطيل بوابة الدفع' : 'تم تفعيل بوابة الدفع', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `paymentGateways/${gw.id}`);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'paymentGateways', id));
      showToast('تم حذف بوابة الدفع', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `paymentGateways/${id}`);
    }
  };

  const handleSeedDefaults = async () => {
    setSeeding(true);
    try {
      await seedDefaultPaymentGateways();
      showToast('تمت إضافة بوابات الدفع المصرية الافتراضية', 'success');
    } catch {
      showToast('تعذر إضافة البوابات الافتراضية', 'error');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">إدارة بوابات الدفع</h2>
          <p className="text-xs text-neutral-400 mt-1">
            أضف وعدّل بوابات الدفع عند الاستلام وأرقام المحافظ والحسابات التي تظهر للعملاء في صفحة إتمام الطلب.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {paymentGateways.length === 0 && (
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedDefaults}
              className="px-4 py-2.5 border border-[#D4AF37]/40 text-[#D4AF37] text-xs font-bold rounded-xl hover:bg-[#D4AF37]/10 transition-colors cursor-pointer"
            >
              {seeding ? 'جاري الاستيراد...' : 'استيراد البوابات الافتراضية'}
            </button>
          )}
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl hover:bg-[#E5C158] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة بوابة دفع جديدة</span>
          </button>
        </div>
      </div>

      {paymentGateways.length === 0 ? (
        <div className="bg-[#141414] border border-white/10 rounded-2xl p-10 text-center space-y-3">
          <Wallet className="w-10 h-10 text-[#D4AF37] mx-auto" />
          <p className="text-base font-bold text-white">لا توجد بوابات دفع مضافة بعد</p>
          <p className="text-xs text-neutral-400 max-w-md mx-auto">
            يمكنك إضافة الدفع عند الاستلام أو فودافون كاش أو إنستاباي لتظهر مباشرة للعملاء عند الدفع.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {paymentGateways.map((gw) => (
            <div
              key={gw.id}
              className={`bg-[#141414] border rounded-2xl p-5 space-y-3 ${
                gw.isActive ? 'border-white/10' : 'border-white/5 opacity-70'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-white">{gw.nameAr}</h3>
                  <span className="text-xs text-[#D4AF37]">{PROVIDER_LABELS[gw.providerType]}</span>
                </div>
                <span
                  className={`text-xs font-semibold ${
                    gw.isActive ? 'text-emerald-400' : 'text-neutral-500'
                  }`}
                >
                  {gw.isActive ? 'مفعلة' : 'معطلة'}
                </span>
              </div>

              <div className="bg-[#0B0B0B] border border-white/10 rounded-xl p-3 space-y-1">
                <span className="text-[11px] text-neutral-400 block">{gw.accountLabelAr}</span>
                <span className="text-sm font-mono-num font-bold text-white block" dir="ltr">
                  {gw.accountValue}
                </span>
              </div>

              {gw.instructionsAr && (
                <p className="text-xs text-neutral-400 leading-relaxed">{gw.instructionsAr}</p>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-white/10">
                <span className="text-[11px] text-neutral-500 font-mono-num">الترتيب: {gw.sortOrder}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggle(gw)}
                    title={gw.isActive ? 'تعطيل' : 'تفعيل'}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-white/15 text-xs text-neutral-200 rounded-lg hover:border-[#D4AF37] cursor-pointer"
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>{gw.isActive ? 'تعطيل' : 'تفعيل'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(gw)}
                    aria-label="تعديل بوابة الدفع"
                    className="p-1.5 border border-white/15 text-neutral-300 hover:text-[#D4AF37] rounded-lg cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(gw.id)}
                    aria-label="حذف بوابة الدفع"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <form
            onSubmit={handleSave}
            className="bg-[#141414] border border-white/15 rounded-2xl max-w-lg w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-lg font-bold text-white">
                {editingId ? 'تعديل بوابة الدفع' : 'إضافة بوابة دفع جديدة'}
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
                <label className="text-xs text-neutral-400">اسم بوابة الدفع (يظهر للعميل) *</label>
                <input
                  type="text"
                  required
                  value={nameAr}
                  onChange={(e) => setNameAr(e.target.value)}
                  placeholder="مثال: الدفع عند الاستلام / فودافون كاش / إنستاباي"
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-neutral-400">تصنيف البوابة *</label>
                  <select
                    value={providerType}
                    onChange={(e) => {
                      const next = e.target.value as PaymentMethod;
                      setProviderType(next);
                      if (!editingId && next === 'cash_on_delivery') {
                        if (!nameAr.trim()) setNameAr('الدفع عند الاستلام (COD)');
                        setAccountLabelAr('طريقة السداد عند الاستلام');
                        if (!accountValue.trim()) setAccountValue('نقداً لمندوب الشحن عند الاستلام');
                        setInstructionsAr('ادفع قيمة الطلب نقداً لمندوب التوصيل بعد استلام الشحنة ومراجعتها.');
                      }
                    }}
                    className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
                  >
                    <option value="cash_on_delivery">الدفع عند الاستلام (COD)</option>
                    <option value="vodafone_cash">فودافون كاش</option>
                    <option value="instapay">إنستاباي (InstaPay)</option>
                    <option value="e_wallet">محفظة إلكترونية</option>
                    <option value="manual_transfer">تحويل بنكي / يدوي</option>
                  </select>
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
              </div>

              <div className="space-y-1">
                <label className="text-xs text-neutral-400">عنوان الحقل للعميل *</label>
                <input
                  type="text"
                  required
                  value={accountLabelAr}
                  onChange={(e) => setAccountLabelAr(e.target.value)}
                  placeholder="مثال: رقم المحفظة أو عنوان InstaPay أو رقم الحساب"
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs text-neutral-400">رقم المحفظة / الحساب / العنوان *</label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={accountValue}
                  onChange={(e) => setAccountValue(e.target.value)}
                  placeholder="01012345678 / username@instapay"
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num text-right"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs text-neutral-400">تعليمات الدفع للعميل</label>
                <textarea
                  rows={2}
                  value={instructionsAr}
                  onChange={(e) => setInstructionsAr(e.target.value)}
                  placeholder="تعليمات مختصرة توضح للعميل كيفية التحويل وإثبات الدفع..."
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl p-3 text-white"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-neutral-200 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                <span>بوابة الدفع مفعلة وتظهر للعملاء في صفحة الدفع</span>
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
                disabled={saving}
                className="px-6 py-2 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl cursor-pointer"
              >
                {saving ? 'جاري الحفظ...' : 'حفظ بوابة الدفع'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
