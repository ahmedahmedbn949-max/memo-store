import React, { useMemo, useState } from 'react';
import { MessageSquareQuote, Star, Store, TrendingUp, X } from 'lucide-react';
import { getArabicFirestoreErrorMessage } from '../../firebase';
import { EGYPT_GOVERNORATES } from '../../platform/constants';
import { STARTER_TESTIMONIALS, submitPartnerTestimonial } from '../../platform/operations';
import { usePlatform } from '../../platform/PlatformContext';
import type { PlatformTestimonial } from '../../platform/types';

type FilterRole = 'all' | 'merchant' | 'affiliate';

const DEFAULT_FALLBACK_TESTIMONIALS: PlatformTestimonial[] = STARTER_TESTIMONIALS.map((item, idx) => ({
  ...item,
  id: `default-preview-${idx + 1}`,
  authorUid: 'platform',
  sortOrder: idx,
  isActive: true,
  isVerifiedPartner: true,
}));

function getInitials(name: string): string {
  const parts = (name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'م';
  if (parts.length === 1) return parts[0].slice(0, 2);
  return `${parts[0][0]}${parts[1][0]}`;
}

export function StarRatingDisplay({ rating, size = 'sm' }: { rating: number; size?: 'sm' | 'md' }) {
  const safe = Math.min(5, Math.max(1, Math.round(rating || 5)));
  const cls = size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`تقييم ${safe} من 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`${cls} ${n <= safe ? 'fill-[#F59E0B] text-[#F59E0B]' : 'fill-transparent text-[#D6DCEB]'}`}
        />
      ))}
    </div>
  );
}

export function TestimonialsSkeleton() {
  return (
    <section
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8"
      aria-busy="true"
      aria-label="جارٍ تحميل آراء التجار والمسوقين"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2.5">
          <div className="h-3.5 w-32 rounded-full bg-[#EEF0FD] animate-pulse" />
          <div className="h-8 w-72 rounded-xl bg-[#EEF0FD] animate-pulse" />
          <div className="h-4 w-96 max-w-full rounded-lg bg-[#F1F3FA] animate-pulse" />
        </div>
        <div className="h-10 w-44 rounded-xl bg-[#EEF0FD] animate-pulse" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[1, 2, 3].map((i) => (
          <div key={i} className="ds-card p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div className="h-4 w-24 rounded bg-[#EEF0FD] animate-pulse" />
              <div className="h-3.5 w-16 rounded bg-[#F1F3FA] animate-pulse" />
            </div>
            <div className="space-y-2.5">
              <div className="h-3.5 w-full rounded bg-[#F1F3FA] animate-pulse" />
              <div className="h-3.5 w-11/12 rounded bg-[#F1F3FA] animate-pulse" />
              <div className="h-3.5 w-3/4 rounded bg-[#F1F3FA] animate-pulse" />
            </div>
            <div className="pt-4 border-t border-[#E7EAF3] flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-[#EEF0FD] animate-pulse shrink-0" />
              <div className="space-y-1.5 flex-1">
                <div className="h-4 w-28 rounded bg-[#EEF0FD] animate-pulse" />
                <div className="h-3 w-40 rounded bg-[#F1F3FA] animate-pulse" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function TestimonialCard({ item, compact = false }: { item: PlatformTestimonial; compact?: boolean }) {
  const isMerchant = item.authorRole === 'merchant';
  const roleLabel = isMerchant ? 'تاجر معتمد' : 'مسوق بالعمولة';

  return (
    <article className={`ds-card ${compact ? 'p-5 gap-4' : 'p-6 gap-5'} flex flex-col justify-between h-full`}>
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <StarRatingDisplay rating={item.rating} />
          <span className="text-xs font-semibold tabular-nums text-[#7B849A]">
            {Math.min(5, Math.max(1, Math.round(item.rating)))}/5
          </span>
        </div>

        <p className={`${compact ? 'text-[13px]' : 'text-sm'} text-[#26324B] leading-[1.8] text-pretty`}>
          «{item.quoteAr}»
        </p>

        {item.outcomeMetric && (
          <p className={`text-xs font-semibold ${isMerchant ? 'text-[#3346D3]' : 'text-[#16A36A]'}`}>
            {item.outcomeMetric}
          </p>
        )}
      </div>

      <div className="pt-4 border-t border-[#E7EAF3] flex items-center gap-3">
        <div
          className={`${compact ? 'w-10 h-10 text-xs' : 'w-11 h-11 text-sm'} rounded-full flex items-center justify-center font-bold shrink-0 ${
            isMerchant ? 'bg-[#EEF0FD] text-[#3346D3]' : 'bg-[#F2EEFD] text-[#7657E8]'
          }`}
          aria-hidden="true"
        >
          {getInitials(item.authorName)}
        </div>
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="text-sm font-bold text-[#20254A] truncate">{item.authorName}</p>
          <p className="text-xs text-[#7B849A] truncate">
            {roleLabel}
            {item.governorate ? ` · ${item.governorate}` : ''}
          </p>
          {item.businessOrChannel && (
            <p className="text-xs text-[#55607A] truncate">{item.businessOrChannel}</p>
          )}
        </div>
      </div>
    </article>
  );
}

/**
 * Compact, conversion-focused testimonials block shown on login, register,
 * join-merchant, and join-affiliate pages to encourage new signups.
 */
export function AuthTestimonialsStrip({
  role = 'all',
  title,
  subtitle,
  limit = 3,
}: {
  role?: FilterRole;
  title?: string;
  subtitle?: string;
  limit?: number;
}) {
  const { publicTestimonials, testimonialsLoaded } = usePlatform();
  const [selectedRole, setSelectedRole] = useState<FilterRole>(role);

  const sourceList = useMemo(
    () => (publicTestimonials.length > 0 ? publicTestimonials : DEFAULT_FALLBACK_TESTIMONIALS),
    [publicTestimonials]
  );

  const items = useMemo(() => {
    const activeRole = role === 'all' ? selectedRole : role;
    if (activeRole === 'all') {
      const merchants = sourceList.filter((t) => t.authorRole === 'merchant');
      const affiliates = sourceList.filter((t) => t.authorRole === 'affiliate');
      const interleaved: PlatformTestimonial[] = [];
      const maxLen = Math.max(merchants.length, affiliates.length);
      for (let i = 0; i < maxLen; i++) {
        if (merchants[i]) interleaved.push(merchants[i]);
        if (affiliates[i]) interleaved.push(affiliates[i]);
      }
      return interleaved.slice(0, limit);
    }
    return sourceList.filter((t) => t.authorRole === activeRole).slice(0, limit);
  }, [sourceList, role, selectedRole, limit]);

  if (!testimonialsLoaded) {
    return (
      <div className="space-y-4 pt-2" aria-busy="true">
        <div className="h-5 w-52 rounded-lg bg-[#EEF0FD] animate-pulse" />
        <div className={`grid grid-cols-1 ${limit === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3'} gap-4`}>
          {Array.from({ length: limit }).map((_, i) => (
            <div key={i} className="ds-card p-5 space-y-3">
              <div className="h-3.5 w-20 rounded bg-[#EEF0FD] animate-pulse" />
              <div className="h-3.5 w-full rounded bg-[#F1F3FA] animate-pulse" />
              <div className="h-3.5 w-4/5 rounded bg-[#F1F3FA] animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const heading =
    title ||
    (role === 'merchant'
      ? 'ماذا يقول التجار والمصانع عن العمل معنا؟'
      : role === 'affiliate'
      ? 'ماذا يقول المسوقون المعتمدون عن تجربتهم؟'
      : 'انضم إلى تجار ومسوقين يثقون في MemoStore Affiliate');

  const desc =
    subtitle ||
    (role === 'merchant'
      ? 'تجارب حقيقية لتجار وسّعوا مبيعاتهم عبر شبكة مسوقين معتمدين بدون ميزانية إعلانات.'
      : role === 'affiliate'
      ? 'تجارب مسوقين يعتمدون على المنصة في متابعة طلباتهم وعمولاتهم وسحب أرباحهم بوضوح.'
      : 'تعرّف على تجارب التجار والمسوقين قبل إنشاء حسابك والبدء.');

  const gridCols = limit <= 2 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 md:grid-cols-3';

  return (
    <section className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className={`text-xs font-bold ${role === 'affiliate' ? 'text-[#7657E8]' : 'text-[#3346D3]'}`}>
            تجارب وآراء قبل التسجيل
          </p>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#20254A] text-balance">{heading}</h2>
          <p className="text-xs sm:text-sm text-[#55607A] leading-relaxed">{desc}</p>
        </div>

        {role === 'all' && limit >= 3 && (
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EEF0FD]/75 border border-[#E7EAF3] shrink-0 self-start">
            {(
              [
                { key: 'all', label: 'الكل' },
                { key: 'merchant', label: 'التجار' },
                { key: 'affiliate', label: 'المسوقين' },
              ] as Array<{ key: FilterRole; label: string }>
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setSelectedRole(tab.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  selectedRole === tab.key
                    ? 'bg-white text-[#20254A] shadow-sm'
                    : 'text-[#55607A] hover:text-[#20254A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className={`grid ${gridCols} gap-4 sm:gap-5`}>
        {items.map((item) => (
          <TestimonialCard key={item.id} item={item} compact />
        ))}
      </div>
    </section>
  );
}

export function TestimonialsSection() {
  const {
    user,
    isAdmin,
    merchantProfile,
    affiliateProfile,
    isApprovedMerchant,
    isApprovedAffiliate,
    publicTestimonials,
    testimonialsLoaded,
    navigate,
    showToast,
  } = usePlatform();

  const [roleFilter, setRoleFilter] = useState<FilterRole>('all');
  const [modalOpen, setModalOpen] = useState(false);

  const displayedSource = useMemo(
    () => (publicTestimonials.length > 0 ? publicTestimonials : DEFAULT_FALLBACK_TESTIMONIALS),
    [publicTestimonials]
  );

  const counts = useMemo(() => {
    const merchant = displayedSource.filter((t) => t.authorRole === 'merchant').length;
    const affiliate = displayedSource.filter((t) => t.authorRole === 'affiliate').length;
    const total = displayedSource.length;
    const avg =
      total > 0
        ? displayedSource.reduce((acc, t) => acc + Math.min(5, Math.max(1, Number(t.rating) || 5)), 0) / total
        : 0;
    return { total, merchant, affiliate, avg };
  }, [displayedSource]);

  const filtered = useMemo(() => {
    if (roleFilter === 'all') return displayedSource;
    return displayedSource.filter((t) => t.authorRole === roleFilter);
  }, [displayedSource, roleFilter]);

  if (!testimonialsLoaded) {
    return <TestimonialsSkeleton />;
  }

  return (
    <section
      id="testimonials"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8"
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-bold text-[#7657E8]">شركاء النجاح</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#20254A] text-balance">
            آراء التجار والمسوقين في منصة MemoStore Affiliate
          </h2>
          <p className="text-sm text-[#55607A] leading-relaxed">
            تجارب من أصحاب المتاجر والمصانع والمسوقين المعتمدين الذين يعتمدون على المنصة في البيع ومتابعة العمولات والشحن.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-[#55607A]">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#20254A] tabular-nums">
              <StarRatingDisplay rating={Math.round(counts.avg)} />
              <span>{counts.avg.toFixed(1)} / 5</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{counts.total} تقييم</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{counts.merchant} تاجر</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{counts.affiliate} مسوق</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EEF0FD]/75 border border-[#E7EAF3]">
            {(
              [
                { key: 'all', label: `الكل (${counts.total})` },
                { key: 'merchant', label: `التجار (${counts.merchant})` },
                { key: 'affiliate', label: `المسوقين (${counts.affiliate})` },
              ] as Array<{ key: FilterRole; label: string }>
            ).map((tab) => {
              const active = roleFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setRoleFilter(tab.key)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-white text-[#20254A] shadow-sm'
                      : 'text-[#55607A] hover:text-[#20254A]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs ds-btn-secondary whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MessageSquareQuote className="w-4 h-4 text-[#3346D3]" />
            <span>شاركنا تجربتك</span>
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="ds-card p-8 text-center text-sm text-[#55607A]">
          لا توجد آراء منشورة في هذا التصنيف حالياً.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((item) => (
            <TestimonialCard key={item.id} item={item} />
          ))}
        </div>
      )}

      {modalOpen && (
        <SubmitTestimonialModal
          userUid={user?.uid || null}
          isAdmin={isAdmin}
          isApprovedMerchant={isApprovedMerchant}
          isApprovedAffiliate={isApprovedAffiliate}
          defaultName={
            isApprovedMerchant
              ? merchantProfile?.ownerName || ''
              : affiliateProfile?.fullName || ''
          }
          defaultBusiness={
            isApprovedMerchant
              ? merchantProfile?.businessName || ''
              : affiliateProfile?.marketingChannels || ''
          }
          defaultGov={
            isApprovedMerchant
              ? merchantProfile?.governorate || EGYPT_GOVERNORATES[0]
              : affiliateProfile?.governorate || EGYPT_GOVERNORATES[0]
          }
          onClose={() => setModalOpen(false)}
          onNavigate={(path) => {
            setModalOpen(false);
            navigate(path);
          }}
          onSuccess={() => {
            setModalOpen(false);
            showToast('تم إرسال رأيك بنجاح! سيظهر في الصفحة الرئيسية بعد مراجعة الإدارة.', 'success');
          }}
        />
      )}
    </section>
  );
}

function SubmitTestimonialModal({
  userUid,
  isAdmin,
  isApprovedMerchant,
  isApprovedAffiliate,
  defaultName,
  defaultBusiness,
  defaultGov,
  onClose,
  onNavigate,
  onSuccess,
}: {
  userUid: string | null;
  isAdmin: boolean;
  isApprovedMerchant: boolean;
  isApprovedAffiliate: boolean;
  defaultName: string;
  defaultBusiness: string;
  defaultGov: string;
  onClose: () => void;
  onNavigate: (path: string) => void;
  onSuccess: () => void;
}) {
  const { showToast } = usePlatform();
  const canSubmit = Boolean(userUid && (isApprovedMerchant || isApprovedAffiliate));
  const initialRole: 'merchant' | 'affiliate' = isApprovedMerchant ? 'merchant' : 'affiliate';

  const [authorRole, setAuthorRole] = useState<'merchant' | 'affiliate'>(initialRole);
  const [authorName, setAuthorName] = useState(defaultName);
  const [businessOrChannel, setBusinessOrChannel] = useState(defaultBusiness);
  const [governorate, setGovernorate] = useState(defaultGov || EGYPT_GOVERNORATES[0]);
  const [rating, setRating] = useState(5);
  const [quoteAr, setQuoteAr] = useState('');
  const [outcomeMetric, setOutcomeMetric] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userUid || !canSubmit) return;
    if (authorName.trim().length < 2) {
      showToast('يرجى إدخال الاسم بشكل صحيح.', 'error');
      return;
    }
    if (quoteAr.trim().length < 10) {
      showToast('يرجى كتابة رأيك (10 أحرف على الأقل).', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await submitPartnerTestimonial({
        authorUid: userUid,
        authorName,
        authorRole,
        businessOrChannel,
        governorate,
        rating,
        quoteAr,
        outcomeMetric,
      });
      onSuccess();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : getArabicFirestoreErrorMessage(err, 'تعذر إرسال الرأي.'),
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 ds-modal-backdrop flex items-center justify-center p-4">
      <div className="max-w-lg w-full max-h-[90vh] overflow-y-auto ds-modal-panel p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-[#F1F3FA] pb-3">
          <h3 className="text-lg font-bold text-[#20254A]">شاركنا تجربتك مع المنصة</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-1.5 rounded-lg text-[#55607A] hover:bg-[#EEF0FD] hover:text-[#3346D3] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!canSubmit ? (
          <div className="space-y-4">
            <p className="text-sm text-[#55607A] leading-relaxed">
              {isAdmin
                ? 'لإضافة أو تعديل أو نشر آراء التجار والمسوقين مباشرة، توجه إلى قسم «إدارة واجهة المنصة» داخل لوحة الإدارة.'
                : 'إرسال التقييمات متاح حالياً للتجار والمسوقين المعتمدين داخل المنصة لضمان مصداقية جميع الآراء المنشورة.'}
            </p>
            <div className="flex flex-wrap gap-2.5 pt-2">
              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => onNavigate('/admin')}
                  className="px-5 py-2.5 text-xs ds-btn-primary cursor-pointer"
                >
                  فتح لوحة الإدارة
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onNavigate('/login')}
                    className="px-5 py-2.5 text-xs ds-btn-primary cursor-pointer"
                  >
                    تسجيل الدخول
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('/join-affiliate')}
                    className="px-4 py-2.5 text-xs ds-btn-secondary cursor-pointer"
                  >
                    انضم كمسوق
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('/join-merchant')}
                    className="px-4 py-2.5 text-xs ds-btn-secondary cursor-pointer"
                  >
                    انضم كتاجر
                  </button>
                </>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {isApprovedMerchant && isApprovedAffiliate && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAuthorRole('merchant')}
                  className={`py-2.5 px-3 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    authorRole === 'merchant'
                      ? 'bg-[#EEF0FD] border-[#3346D3] text-[#3346D3]'
                      : 'bg-white border-[#E7EAF3] text-[#55607A]'
                  }`}
                >
                  <Store className="w-3.5 h-3.5" />
                  <span>بصفتي تاجر</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAuthorRole('affiliate')}
                  className={`py-2.5 px-3 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    authorRole === 'affiliate'
                      ? 'bg-[#F2EEFD] border-[#7657E8] text-[#7657E8]'
                      : 'bg-white border-[#E7EAF3] text-[#55607A]'
                  }`}
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>بصفتي مسوق</span>
                </button>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#26324B] block">التقييم *</label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRating(n)}
                    aria-label={`${n} من 5 نجوم`}
                    className="p-1 cursor-pointer transition-transform hover:scale-110"
                  >
                    <Star
                      className={`w-6 h-6 ${n <= rating ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-[#D6DCEB]'}`}
                    />
                  </button>
                ))}
                <span className="text-xs font-semibold text-[#55607A] tabular-nums ms-2">{rating}/5</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#26324B] block">الاسم الظاهر *</label>
                <input
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  maxLength={100}
                  required
                  className="w-full px-3.5 py-2.5 text-sm ds-input"
                  placeholder="الاسم الكامل"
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

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#26324B] block">
                {authorRole === 'merchant' ? 'اسم المتجر أو المصنع' : 'قنوات التسويق الأساسية'}
              </label>
              <input
                value={businessOrChannel}
                onChange={(e) => setBusinessOrChannel(e.target.value)}
                maxLength={120}
                className="w-full px-3.5 py-2.5 text-sm ds-input"
                placeholder={authorRole === 'merchant' ? 'مثال: متجر النور للإلكترونيات' : 'مثال: فيسبوك وإنستجرام'}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#26324B] block">رأيك وتجربتك *</label>
              <textarea
                value={quoteAr}
                onChange={(e) => setQuoteAr(e.target.value)}
                maxLength={600}
                rows={4}
                required
                className="w-full px-3.5 py-2.5 text-sm ds-input resize-none"
                placeholder="احكِ بإيجاز عن تجربتك مع الطلبات أو العمولات أو الشحن داخل المنصة..."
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
                placeholder="مثال: وضوح العمولات وسرعة التحويل"
              />
            </div>

            <p className="text-xs text-[#7B849A]">
              سيتم عرض تقييمك على الصفحة الرئيسية بعد مراجعته واعتماده من إدارة المنصة.
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="px-4 py-2 text-xs ds-btn-secondary cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 text-xs ds-btn-primary cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'جارٍ الإرسال...' : 'إرسال للمراجعة'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
