import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  Eye,
  EyeOff,
  MessageSquareQuote,
  Plus,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { getArabicFirestoreErrorMessage } from '../../firebase';
import { EGYPT_GOVERNORATES } from '../../platform/constants';
import {
  adminDeleteTestimonial,
  adminReorderTestimonials,
  adminSaveTestimonial,
  adminSeedStarterTestimonials,
  adminToggleTestimonialActive,
} from '../../platform/operations';
import { usePlatform } from '../../platform/PlatformContext';
import type { PlatformTestimonial } from '../../platform/types';
import { StarRatingDisplay } from './TestimonialsSection';

export function AdminTestimonialsPanel() {
  const { user, isAdmin, adminTestimonials, showToast } = usePlatform();
  const [roleFilter, setRoleFilter] = useState<'all' | 'merchant' | 'affiliate' | 'pending'>('all');
  const [editorTarget, setEditorTarget] = useState<{ mode: 'create' | 'edit'; item: PlatformTestimonial | null } | null>(
    null
  );
  const [deletingItem, setDeletingItem] = useState<PlatformTestimonial | null>(null);
  const [confirmSeed, setConfirmSeed] = useState(false);
  const [busy, setBusy] = useState(false);

  const pendingCount = useMemo(
    () => adminTestimonials.filter((t) => !t.isActive).length,
    [adminTestimonials]
  );

  const filtered = useMemo(() => {
    if (roleFilter === 'pending') return adminTestimonials.filter((t) => !t.isActive);
    if (roleFilter === 'merchant' || roleFilter === 'affiliate') {
      return adminTestimonials.filter((t) => t.authorRole === roleFilter);
    }
    return adminTestimonials;
  }, [adminTestimonials, roleFilter]);

  if (!user || !isAdmin) return null;

  const handleToggle = async (item: PlatformTestimonial) => {
    setBusy(true);
    try {
      await adminToggleTestimonialActive({
        testimonial: item,
        isActive: !item.isActive,
        adminUid: user.uid,
        adminEmail: user.email || '',
      });
      showToast(item.isActive ? 'تم إخفاء الرأي من الواجهة الرئيسية' : 'تم اعتماد الرأي ونشره على الواجهة الرئيسية', 'success');
    } catch (err) {
      showToast(getArabicFirestoreErrorMessage(err, 'تعذر تحديث حالة الرأي.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleMove = async (index: number, delta: -1 | 1) => {
    if (roleFilter !== 'all') return;
    const target = index + delta;
    if (target < 0 || target >= adminTestimonials.length) return;
    const next = [...adminTestimonials];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setBusy(true);
    try {
      await adminReorderTestimonials({
        orderedIds: next.map((t) => t.id),
        adminUid: user.uid,
        adminEmail: user.email || '',
      });
      showToast('تم تحديث ترتيب الآراء بنجاح', 'success');
    } catch (err) {
      showToast(getArabicFirestoreErrorMessage(err, 'تعذر حفظ الترتيب.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingItem) return;
    setBusy(true);
    try {
      await adminDeleteTestimonial({
        testimonial: deletingItem,
        adminUid: user.uid,
        adminEmail: user.email || '',
      });
      showToast('تم حذف الرأي نهائياً', 'success');
      setDeletingItem(null);
    } catch (err) {
      showToast(getArabicFirestoreErrorMessage(err, 'تعذر حذف الرأي.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSeedStarters = async () => {
    setBusy(true);
    try {
      await adminSeedStarterTestimonials(user.uid, user.email || '');
      showToast('تمت إضافة 6 نماذج أولية (3 تجار و3 مسوقين) — يمكنك تعديلها أو حذفها في أي وقت', 'success');
      setConfirmSeed(false);
    } catch (err) {
      showToast(getArabicFirestoreErrorMessage(err, 'تعذر إضافة النماذج الأولية.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="ds-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: 'all', label: `الكل (${adminTestimonials.length})` },
              { key: 'pending', label: `بانتظار المراجعة (${pendingCount})` },
              { key: 'merchant', label: 'التجار' },
              { key: 'affiliate', label: 'المسوقين' },
            ] as Array<{ key: 'all' | 'merchant' | 'affiliate' | 'pending'; label: string }>
          ).map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setRoleFilter(f.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                roleFilter === f.key
                  ? 'bg-[#7657E8] text-white'
                  : 'bg-[#F7F8FF] text-[#55607A] border border-[#E7EAF3] hover:text-[#26324B]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {adminTestimonials.length === 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmSeed(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs ds-btn-secondary cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#7657E8]" />
              <span>إضافة نماذج أولية للتجربة</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setEditorTarget({ mode: 'create', item: null })}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs ds-btn-primary cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة رأي جديد</span>
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="ds-card p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#EEF0FD] text-[#3346D3] flex items-center justify-center mx-auto">
            <MessageSquareQuote className="w-6 h-6" />
          </div>
          <p className="text-base font-bold text-[#26324B]">لا توجد آراء مخصصة محفوظة بعد</p>
          <p className="text-xs text-[#7B849A] max-w-md mx-auto">
            تظهر حالياً آراء نموذجية افتراضية (3 تجار و3 مسوقين) في الصفحة الرئيسية وصفحات التسجيل لتشجيع الزوار. أضف آراء شركائك الحقيقية أو اضغط «إضافة نماذج أولية للتجربة» لاستيرادها وتعديلها أو استبدالها بالكامل.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item, idx) => (
            <div
              key={item.id}
              className={`ds-card p-4 sm:p-5 flex flex-col lg:flex-row gap-4 lg:items-center justify-between ${
                item.isActive ? '' : 'bg-[#F7F8FF]'
              }`}
            >
              <div className="space-y-2 flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-sm font-bold text-[#20254A]">{item.authorName}</span>
                  <span className="text-xs text-[#7B849A]">
                    {item.authorRole === 'merchant' ? 'تاجر' : 'مسوق'}
                    {item.governorate ? ` · ${item.governorate}` : ''}
                    {item.businessOrChannel ? ` · ${item.businessOrChannel}` : ''}
                  </span>
                  <StarRatingDisplay rating={item.rating} />
                  <span className={`text-xs font-semibold ${item.isActive ? 'text-[#16A36A]' : 'text-[#F59E0B]'}`}>
                    {item.isActive ? 'منشور' : 'مخفي / قيد المراجعة'}
                  </span>
                </div>
                <p className="text-sm text-[#55607A] leading-relaxed">«{item.quoteAr}»</p>
                {item.outcomeMetric && (
                  <p className="text-xs font-semibold text-[#3346D3]">{item.outcomeMetric}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {roleFilter === 'all' && (
                  <>
                    <button
                      type="button"
                      disabled={busy || idx === 0}
                      onClick={() => handleMove(idx, -1)}
                      className="p-2 rounded-lg border border-[#E7EAF3] text-[#55607A] hover:text-[#3346D3] disabled:opacity-35 cursor-pointer"
                      title="تحريك لأعلى"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={busy || idx === filtered.length - 1}
                      onClick={() => handleMove(idx, 1)}
                      className="p-2 rounded-lg border border-[#E7EAF3] text-[#55607A] hover:text-[#3346D3] disabled:opacity-35 cursor-pointer"
                      title="تحريك لأسفل"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleToggle(item)}
                  className="px-3 py-2 rounded-lg border border-[#E7EAF3] text-xs font-semibold text-[#55607A] hover:text-[#3346D3] cursor-pointer inline-flex items-center gap-1.5"
                >
                  {item.isActive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{item.isActive ? 'إخفاء' : 'نشر'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditorTarget({ mode: 'edit', item })}
                  className="px-3 py-2 rounded-lg border border-[#E7EAF3] text-xs font-semibold text-[#3346D3] hover:bg-[#EEF0FD] cursor-pointer inline-flex items-center gap-1"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>تعديل</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeletingItem(item)}
                  className="p-2 rounded-lg border border-[#E5484D]/30 text-[#E5484D] hover:bg-[#E5484D]/10 cursor-pointer"
                  title="حذف الرأي"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {editorTarget && (
        <TestimonialEditorModal
          item={editorTarget.item}
          nextSortOrder={adminTestimonials.length}
          adminUid={user.uid}
          adminEmail={user.email || ''}
          onClose={() => setEditorTarget(null)}
          onSaved={() => {
            setEditorTarget(null);
            showToast('تم حفظ الرأي وتحديث الصفحة الرئيسية بنجاح', 'success');
          }}
        />
      )}

      {deletingItem && (
        <div className="fixed inset-0 z-50 ds-modal-backdrop flex items-center justify-center p-4">
          <div className="max-w-md w-full ds-modal-panel p-6 space-y-4">
            <h3 className="text-lg font-bold text-[#26324B]">تأكيد حذف الرأي</h3>
            <p className="text-sm text-[#55607A]">
              هل أنت متأكد من حذف رأي <strong className="text-[#26324B]">{deletingItem.authorName}</strong> نهائياً؟
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setDeletingItem(null)}
                className="px-4 py-2 text-xs ds-btn-secondary cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-lg bg-[#E5484D] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {busy ? 'جارٍ الحذف...' : 'حذف نهائي'}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmSeed && (
        <div className="fixed inset-0 z-50 ds-modal-backdrop flex items-center justify-center p-4">
          <div className="max-w-md w-full ds-modal-panel p-6 space-y-4">
            <h3 className="text-lg font-bold text-[#26324B]">إضافة نماذج آراء أولية</h3>
            <p className="text-sm text-[#55607A] leading-relaxed">
              سيتم إضافة 6 آراء نموذجية (3 تجار و3 مسوقين) داخل قاعدة البيانات لتظهر مباشرة في الصفحة الرئيسية، ويمكنك تعديل أي نص أو إخفاؤه أو حذفه واستبداله بآراء شركائك الحقيقية في أي وقت.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmSeed(false)}
                className="px-4 py-2 text-xs ds-btn-secondary cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleSeedStarters}
                className="px-4 py-2 text-xs ds-btn-primary cursor-pointer disabled:opacity-60"
              >
                {busy ? 'جارٍ الإضافة...' : 'إضافة النماذج الآن'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TestimonialEditorModal({
  item,
  nextSortOrder,
  adminUid,
  adminEmail,
  onClose,
  onSaved,
}: {
  item: PlatformTestimonial | null;
  nextSortOrder: number;
  adminUid: string;
  adminEmail: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { showToast } = usePlatform();
  const [authorName, setAuthorName] = useState(item?.authorName || '');
  const [authorRole, setAuthorRole] = useState<'merchant' | 'affiliate'>(item?.authorRole || 'merchant');
  const [businessOrChannel, setBusinessOrChannel] = useState(item?.businessOrChannel || '');
  const [governorate, setGovernorate] = useState(item?.governorate || EGYPT_GOVERNORATES[0]);
  const [rating, setRating] = useState(item?.rating || 5);
  const [quoteAr, setQuoteAr] = useState(item?.quoteAr || '');
  const [outcomeMetric, setOutcomeMetric] = useState(item?.outcomeMetric || '');
  const [sortOrder, setSortOrder] = useState(String(item?.sortOrder ?? nextSortOrder));
  const [isActive, setIsActive] = useState(item ? item.isActive : true);
  const [isVerifiedPartner, setIsVerifiedPartner] = useState(item ? item.isVerifiedPartner : true);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await adminSaveTestimonial({
        testimonialId: item?.id,
        authorName,
        authorRole,
        businessOrChannel,
        governorate,
        rating,
        quoteAr,
        outcomeMetric,
        sortOrder: Number(sortOrder) || 0,
        isActive,
        isVerifiedPartner,
        adminUid,
        adminEmail,
      });
      onSaved();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : getArabicFirestoreErrorMessage(err, 'تعذر حفظ الرأي.'),
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 ds-modal-backdrop flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="max-w-xl w-full max-h-[90vh] overflow-y-auto ds-modal-panel p-6 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-[#F1F3FA] pb-3">
          <h3 className="text-lg font-bold text-[#26324B]">
            {item ? 'تعديل الرأي' : 'إضافة رأي تاجر أو مسوق'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-1.5 rounded-lg text-[#55607A] hover:bg-[#EEF0FD] hover:text-[#3346D3] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#26324B] block">الاسم *</label>
            <input
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              maxLength={100}
              required
              className="w-full px-3.5 py-2.5 text-sm ds-input"
              placeholder="مثال: محمود عبد الله"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#26324B] block">الصفة *</label>
            <select
              value={authorRole}
              onChange={(e) => setAuthorRole(e.target.value as 'merchant' | 'affiliate')}
              className="w-full px-3.5 py-2.5 text-sm ds-input"
            >
              <option value="merchant">تاجر / مصنع</option>
              <option value="affiliate">مسوق بالعمولة</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#26324B] block">
              {authorRole === 'merchant' ? 'اسم المتجر / المصنع' : 'قناة التسويق'}
            </label>
            <input
              value={businessOrChannel}
              onChange={(e) => setBusinessOrChannel(e.target.value)}
              maxLength={120}
              className="w-full px-3.5 py-2.5 text-sm ds-input"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#26324B] block">المحافظة</label>
            <select
              value={governorate}
              onChange={(e) => setGovernorate(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm ds-input"
            >
              {EGYPT_GOVERNORATES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#26324B] block">التقييم *</label>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  aria-label={`${n} من 5`}
                  className="p-0.5 cursor-pointer"
                >
                  <Star
                    className={`w-5 h-5 ${n <= rating ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-[#D6DCEB]'}`}
                  />
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#26324B] block">ترتيب الظهور</label>
            <input
              type="number"
              min={0}
              max={1000}
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className="w-full px-3.5 py-2 text-sm ds-input tabular-nums"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-semibold text-[#26324B] block">نص الرأي *</label>
          <textarea
            value={quoteAr}
            onChange={(e) => setQuoteAr(e.target.value)}
            maxLength={600}
            rows={4}
            required
            className="w-full px-3.5 py-2.5 text-sm ds-input resize-none"
          />
          <p className="text-[11px] text-[#7B849A] tabular-nums text-end">{quoteAr.length}/600</p>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-semibold text-[#26324B] block">أبرز نتيجة (اختياري)</label>
          <input
            value={outcomeMetric}
            onChange={(e) => setOutcomeMetric(e.target.value)}
            maxLength={80}
            className="w-full px-3.5 py-2.5 text-sm ds-input"
            placeholder="مثال: تسويات مالية دقيقة وواضحة"
          />
        </div>

        <div className="flex flex-wrap items-center gap-6 pt-1">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#26324B] cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="accent-[#3346D3] w-4 h-4"
            />
            <span>نشر على الصفحة الرئيسية</span>
          </label>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#26324B] cursor-pointer">
            <input
              type="checkbox"
              checked={isVerifiedPartner}
              onChange={(e) => setIsVerifiedPartner(e.target.checked)}
              className="accent-[#3346D3] w-4 h-4"
            />
            <span>شريك معتمد</span>
          </label>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="px-4 py-2 text-xs ds-btn-secondary cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-xs ds-btn-primary cursor-pointer disabled:opacity-60"
          >
            {saving ? 'جارٍ الحفظ...' : 'حفظ الرأي'}
          </button>
        </div>
      </form>
    </div>
  );
}
