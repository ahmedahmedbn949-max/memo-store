import React, { useEffect, useState } from 'react';
import { Check, MapPin, Pencil, Plus, Sparkles, Trash2, Truck, X } from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { useStore } from '../../context/StoreContext';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { clampStr, EGYPT_GOVERNORATE_NAMES, formatEGP } from '../../lib/validation';
import type { ShippingZone } from '../../types';
import { SCHEMA_LIMITS } from '../../types';

const ZONE_REGIONS = ['القاهرة الكبرى', 'الإسكندرية والساحل', 'الدلتا', 'القناة وسيناء', 'الصعيد', 'محافظات حدودية'];

function inferRegion(govName: string): string {
  if (govName === 'القاهرة' || govName === 'الجيزة' || govName === 'القليوبية') return 'القاهرة الكبرى';
  if (govName === 'الإسكندرية' || govName === 'مطروح') return 'الإسكندرية والساحل';
  if (['بورسعيد', 'الإسماعيلية', 'السويس', 'جنوب سيناء', 'شمال سيناء'].includes(govName)) {
    return 'القناة وسيناء';
  }
  if (['الشرقية', 'الدقهلية', 'الغربية', 'المنوفية', 'البحيرة', 'كفر الشيخ', 'دمياط'].includes(govName)) {
    return 'الدلتا';
  }
  if (['البحر الأحمر', 'الوادي الجديد'].includes(govName)) {
    return 'محافظات حدودية';
  }
  return 'الصعيد';
}

export function AdminShippingSection() {
  const { shippingZones, shippingConfig, showToast } = useStore();

  // Storewide shipping config form
  const [defaultCost, setDefaultCost] = useState(String(shippingConfig.defaultShippingCost || 0));
  const [freeEnabled, setFreeEnabled] = useState(Boolean(shippingConfig.freeShippingEnabled));
  const [freeThreshold, setFreeThreshold] = useState(String(shippingConfig.freeShippingThreshold || 0));
  const [notesAr, setNotesAr] = useState(shippingConfig.notesAr || '');
  const [savingConfig, setSavingConfig] = useState(false);

  // Add / Edit Shipping Zone Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingZoneId, setEditingZoneId] = useState<string | null>(null);
  const [zNameAr, setZNameAr] = useState('');
  const [zRegionAr, setZRegionAr] = useState('القاهرة الكبرى');
  const [zCost, setZCost] = useState('0');
  const [zEta, setZEta] = useState('2 إلى 4 أيام عمل');
  const [zSortOrder, setZSortOrder] = useState('1');
  const [zActive, setZActive] = useState(true);
  const [savingZone, setSavingZone] = useState(false);
  const [seedingGovs, setSeedingGovs] = useState(false);

  useEffect(() => {
    setDefaultCost(String(shippingConfig.defaultShippingCost || 0));
    setFreeEnabled(Boolean(shippingConfig.freeShippingEnabled));
    setFreeThreshold(String(shippingConfig.freeShippingThreshold || 0));
    setNotesAr(shippingConfig.notesAr || '');
  }, [shippingConfig]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedDefault = Math.min(5000, Math.max(0, Math.round(Number(defaultCost) || 0)));
    const parsedThreshold = Math.min(1000000, Math.max(0, Math.round(Number(freeThreshold) || 0)));

    setSavingConfig(true);
    try {
      await setDoc(doc(db, 'shippingConfigs', 'main'), {
        freeShippingEnabled: Boolean(freeEnabled),
        freeShippingThreshold: parsedThreshold,
        defaultShippingCost: parsedDefault,
        notesAr: clampStr(notesAr, 300),
        updatedAt: serverTimestamp(),
      });
      showToast('تم حفظ إعدادات الشحن العامة بنجاح', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'shippingConfigs/main');
    } finally {
      setSavingConfig(false);
    }
  };

  const openNewZone = () => {
    setEditingZoneId(null);
    setZNameAr('');
    setZRegionAr('القاهرة الكبرى');
    setZCost('0');
    setZEta('2 إلى 4 أيام عمل');
    setZSortOrder(String(shippingZones.length + 1));
    setZActive(true);
    setModalOpen(true);
  };

  const openEditZone = (zone: ShippingZone) => {
    setEditingZoneId(zone.id);
    setZNameAr(zone.nameAr);
    setZRegionAr(zone.regionAr || 'القاهرة الكبرى');
    setZCost(String(zone.shippingCost));
    setZEta(zone.etaDays || '');
    setZSortOrder(String(zone.sortOrder));
    setZActive(zone.isActive);
    setModalOpen(true);
  };

  const handleSaveZone = async (e: React.FormEvent) => {
    e.preventDefault();
    const nameAr = clampStr(zNameAr, SCHEMA_LIMITS.SHIPPING_ZONE_NAME_MAX);
    if (nameAr.length < 2) {
      showToast('يرجى إدخال اسم المحافظة أو المنطقة بشكل صحيح', 'error');
      return;
    }

    const regionAr = clampStr(zRegionAr, SCHEMA_LIMITS.SHIPPING_ZONE_NAME_MAX);
    const shippingCost = Math.min(5000, Math.max(0, Math.round(Number(zCost) || 0)));
    const etaDays = clampStr(zEta, SCHEMA_LIMITS.SHIPPING_ETA_MAX);
    const sortOrder = Math.min(1000, Math.max(0, Math.round(Number(zSortOrder) || 0)));
    const zoneId = editingZoneId || `zone_${Date.now().toString(36)}`;

    setSavingZone(true);
    try {
      if (editingZoneId) {
        await updateDoc(doc(db, 'shippingZones', editingZoneId), {
          id: editingZoneId,
          nameAr,
          regionAr,
          shippingCost,
          etaDays,
          isActive: Boolean(zActive),
          sortOrder,
          updatedAt: serverTimestamp(),
        });
        showToast(`تم تحديث رسوم الشحن لمحافظة ${nameAr}`, 'success');
      } else {
        await setDoc(doc(db, 'shippingZones', zoneId), {
          id: zoneId,
          nameAr,
          regionAr,
          shippingCost,
          etaDays,
          isActive: Boolean(zActive),
          sortOrder,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast(`تم إضافة منطقة الشحن ${nameAr}`, 'success');
      }
      setModalOpen(false);
    } catch (err) {
      handleFirestoreError(
        err,
        editingZoneId ? OperationType.UPDATE : OperationType.CREATE,
        `shippingZones/${zoneId}`
      );
    } finally {
      setSavingZone(false);
    }
  };

  const handleToggleZone = async (zone: ShippingZone) => {
    try {
      await updateDoc(doc(db, 'shippingZones', zone.id), {
        isActive: !zone.isActive,
        updatedAt: serverTimestamp(),
      });
      showToast(zone.isActive ? `تم إيقاف الشحن إلى ${zone.nameAr}` : `تم تفعيل الشحن إلى ${zone.nameAr}`, 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `shippingZones/${zone.id}`);
    }
  };

  const handleDeleteZone = async (zone: ShippingZone) => {
    try {
      await deleteDoc(doc(db, 'shippingZones', zone.id));
      showToast(`تم حذف ${zone.nameAr}`, 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `shippingZones/${zone.id}`);
    }
  };

  const handleSeedAllGovernorates = async () => {
    const existingNames = new Set(shippingZones.map((z) => z.nameAr.trim()));
    const missing = EGYPT_GOVERNORATE_NAMES.filter((name) => !existingNames.has(name));
    if (missing.length === 0) {
      showToast('جميع الـ 27 محافظة مضافة بالفعل', 'info');
      return;
    }

    setSeedingGovs(true);
    try {
      const batch = writeBatch(db);
      const ts = serverTimestamp();
      missing.forEach((govName, idx) => {
        const indexNum = EGYPT_GOVERNORATE_NAMES.indexOf(govName) + 1;
        const zoneId = `gov_${String(indexNum).padStart(2, '0')}`;
        batch.set(doc(db, 'shippingZones', zoneId), {
          id: zoneId,
          nameAr: govName,
          regionAr: inferRegion(govName),
          shippingCost: 0,
          etaDays: '2 إلى 5 أيام عمل',
          isActive: true,
          sortOrder: shippingZones.length + idx + 1,
          createdAt: ts,
          updatedAt: ts,
        });
      });
      await batch.commit();
      showToast(`تم إضافة ${missing.length} محافظة بسعر 0 لتقوم بتحديد أسعارها الفعلية`, 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'shippingZones/batch-seed');
    } finally {
      setSeedingGovs(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Global Shipping Rules */}
      <form
        onSubmit={handleSaveConfig}
        className="bg-[#141414] border border-[#D4AF37]/30 rounded-2xl p-6 space-y-5"
      >
        <div className="flex items-center gap-2.5 border-b border-white/10 pb-3.5">
          <Truck className="w-5 h-5 text-[#D4AF37] shrink-0" />
          <div>
            <h2 className="text-lg font-bold text-white">الإعدادات العامة للشحن</h2>
            <p className="text-xs text-neutral-400">
              يتم تطبيق الأسعار أدناه على جميع صفحات المتجر وصفحة إتمام الطلب فور الحفظ.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
          <div className="space-y-1">
            <label className="text-xs text-neutral-400">تكلفة الشحن الافتراضية للمحافظات غير المسجلة (EGP)</label>
            <input
              type="number"
              min={0}
              max={5000}
              value={defaultCost}
              onChange={(e) => setDefaultCost(e.target.value)}
              className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num"
            />
            <span className="text-[11px] text-neutral-500 block">
              إذا كانت 0 ولم تُضف المحافظة، يظهر للعميل أنها تُحدد لاحقاً.
            </span>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-neutral-400">حد الطلب للشحن المجاني (EGP)</label>
            <input
              type="number"
              min={0}
              max={1000000}
              disabled={!freeEnabled}
              value={freeThreshold}
              onChange={(e) => setFreeThreshold(e.target.value)}
              className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num disabled:opacity-50"
            />
            <label className="inline-flex items-center gap-2 pt-1 text-xs text-neutral-200 cursor-pointer">
              <input
                type="checkbox"
                checked={freeEnabled}
                onChange={(e) => setFreeEnabled(e.target.checked)}
              />
              <span>تفعيل الشحن المجاني عند تجاوز المبلغ</span>
            </label>
          </div>

          <div className="space-y-1 sm:col-span-2 lg:col-span-1">
            <label className="text-xs text-neutral-400">ملاحظة الشحن للعملاء</label>
            <input
              type="text"
              value={notesAr}
              onChange={(e) => setNotesAr(e.target.value)}
              placeholder="مثال: التوصيل خلال 2 إلى 4 أيام عمل..."
              className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingConfig}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl hover:bg-[#E5C158] transition-colors cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{savingConfig ? 'جاري الحفظ...' : 'حفظ إعدادات الشحن'}</span>
          </button>
        </div>
      </form>

      {/* Governorate / Zone Shipping Fees */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#D4AF37]" />
              <span>أسعار الشحن حسب المحافظة ({shippingZones.length})</span>
            </h3>
            <p className="text-xs text-neutral-400 mt-0.5">
              لا يتم افتراض أي أسعار شحن تلقائية؛ حدد تكلفة الشحن ومدة التوصيل لكل محافظة حسب تعاقدك.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={seedingGovs}
              onClick={handleSeedAllGovernorates}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#D4AF37]/40 text-[#D4AF37] text-xs font-semibold rounded-xl hover:bg-[#D4AF37]/10 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{seedingGovs ? 'جاري الإضافة...' : 'إضافة الـ 27 محافظة (بسعر 0 للبدء)'}</span>
            </button>
            <button
              type="button"
              onClick={openNewZone}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl hover:bg-[#E5C158] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة محافظة / منطقة</span>
            </button>
          </div>
        </div>

        <div className="bg-[#141414] border border-white/10 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="bg-[#0F0F0F] border-b border-white/10 text-xs text-neutral-400">
                <tr>
                  <th className="py-3.5 px-4">المحافظة / المنطقة</th>
                  <th className="py-3.5 px-4">النطاق</th>
                  <th className="py-3.5 px-4">تكلفة الشحن</th>
                  <th className="py-3.5 px-4">مدة التوصيل</th>
                  <th className="py-3.5 px-4">الحالة</th>
                  <th className="py-3.5 px-4">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {shippingZones.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-xs text-neutral-400">
                      لم تُضف مناطق شحن بعد. استخدم زر «إضافة الـ 27 محافظة» أو أضف محافظة يدوياً.
                    </td>
                  </tr>
                ) : (
                  shippingZones.map((zone) => (
                    <tr key={zone.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 px-4 font-semibold text-white">{zone.nameAr}</td>
                      <td className="py-3 px-4 text-xs text-neutral-400">{zone.regionAr || '—'}</td>
                      <td className="py-3 px-4 font-bold text-[#D4AF37] tabular-nums">
                        {zone.shippingCost === 0 ? '0 ج.م (مجاني / لم يحدد)' : formatEGP(zone.shippingCost)}
                      </td>
                      <td className="py-3 px-4 text-xs text-neutral-300">{zone.etaDays || '—'}</td>
                      <td className="py-3 px-4 text-xs">
                        <button
                          type="button"
                          onClick={() => handleToggleZone(zone)}
                          className={`font-semibold cursor-pointer ${
                            zone.isActive ? 'text-emerald-400' : 'text-neutral-500'
                          }`}
                        >
                          {zone.isActive ? 'مفعّل' : 'موقوف'}
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditZone(zone)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-white/15 rounded-lg text-xs text-neutral-200 hover:border-[#D4AF37] hover:text-[#D4AF37] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>تعديل</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteZone(zone)}
                            aria-label={`حذف ${zone.nameAr}`}
                            className="p-1.5 border border-white/10 rounded-lg text-neutral-400 hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Add / Edit Zone Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveZone}
            className="bg-[#141414] border border-white/15 rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-base font-bold text-white">
                {editingZoneId ? 'تعديل تسعيرة الشحن' : 'إضافة منطقة شحن جديدة'}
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
                <label className="text-xs text-neutral-400">اسم المحافظة / المنطقة *</label>
                <input
                  type="text"
                  required
                  list="egypt-gov-list"
                  value={zNameAr}
                  onChange={(e) => setZNameAr(e.target.value)}
                  placeholder="القاهرة"
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
                />
                <datalist id="egypt-gov-list">
                  {EGYPT_GOVERNORATE_NAMES.map((g) => (
                    <option key={g} value={g} />
                  ))}
                </datalist>
              </div>

              <div className="space-y-1">
                <label className="text-xs text-neutral-400">النطاق الجغرافي</label>
                <select
                  value={zRegionAr}
                  onChange={(e) => setZRegionAr(e.target.value)}
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
                >
                  {ZONE_REGIONS.map((reg) => (
                    <option key={reg} value={reg}>
                      {reg}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-neutral-400">سعر الشحن (EGP) *</label>
                  <input
                    type="number"
                    min={0}
                    max={5000}
                    required
                    value={zCost}
                    onChange={(e) => setZCost(e.target.value)}
                    className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-neutral-400">ترتيب العرض</label>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    value={zSortOrder}
                    onChange={(e) => setZSortOrder(e.target.value)}
                    className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs text-neutral-400">مدة التوصيل المتوقعة</label>
                <input
                  type="text"
                  value={zEta}
                  onChange={(e) => setZEta(e.target.value)}
                  placeholder="1 إلى 3 أيام عمل"
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-neutral-200 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={zActive}
                  onChange={(e) => setZActive(e.target.checked)}
                />
                <span>الشحن مفعّل لهذه المنطقة</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 border border-white/15 text-xs text-neutral-300 rounded-xl cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingZone}
                className="px-5 py-2 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl cursor-pointer"
              >
                {savingZone ? 'جاري الحفظ...' : 'حفظ المنطقة'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
