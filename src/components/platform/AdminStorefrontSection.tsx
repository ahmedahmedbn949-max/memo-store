import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  Eye,
  EyeOff,
  Image as ImageIcon,
  LayoutTemplate,
  MessageSquareQuote,
  Monitor,
  Plus,
  RotateCcw,
  Save,
  Smartphone,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { getArabicFirestoreErrorMessage } from '../../firebase';
import { uploadBannerImage } from '../../platform/bannerStorage';
import { formatEGP, PLATFORM_SECTIONS } from '../../platform/constants';
import {
  adminDeleteBanner,
  adminReorderBanners,
  adminSaveBanner,
  adminSaveHomepageConfig,
  adminToggleBannerActive,
  DEFAULT_HOMEPAGE_CONFIG,
  DEFAULT_HOMEPAGE_SECTION_ORDER,
} from '../../platform/operations';
import { usePlatform } from '../../platform/PlatformContext';
import type { BannerPlacement, HomepageSectionKey, MvProduct, PlatformBanner } from '../../platform/types';
import { AdminTestimonialsPanel } from './AdminTestimonialsPanel';
import { MediaImage } from './StatusLabel';

type SubTab = 'hero_banners' | 'section_banners' | 'products_curation' | 'testimonials' | 'layout';
type ProductBucket = 'featured' | 'bestsellers' | 'newest';

const inputCls = 'w-full px-3.5 py-2.5 text-sm ds-input';

const SECTION_META: Record<HomepageSectionKey, { label: string; desc: string }> = {
  hero: { label: 'البانر الرئيسي (Hero)', desc: 'الشريط الافتتاحي وأزرار الانضمام والبانرات الرئيسية.' },
  pillars: { label: 'مميزات المنصة الأربعة', desc: 'شريط الركائز المختصر أسفل البانر الرئيسي.' },
  commission_example: { label: 'مثال تقسيم العمولة', desc: 'عرض توضيحي لآلية حساب عمولة المسوق وحصة المنصة والتاجر.' },
  how_it_works: { label: 'آلية العمل (4 خطوات)', desc: 'الخطوات من إضافة المنتج حتى سحب العمولة.' },
  sections: { label: 'أقسام المنتجات', desc: 'شبكة أقسام المتجر السبعة وزر جميع المنتجات.' },
  featured_products: { label: 'المنتجات المميزة', desc: 'المنتجات المختارة من الإدارة للعرض في الواجهة الرئيسية.' },
  bestsellers: { label: 'الأكثر مبيعًا', desc: 'قسم المنتجات الأكثر طلباً (يظهر عند اختيار منتجات).' },
  newest: { label: 'المنتجات الجديدة', desc: 'قسم أحدث الإضافات (يظهر عند اختيار منتجات).' },
  testimonials: { label: 'آراء التجار والمسوقين', desc: 'قسم تقييمات وتجارب التجار والمسوقين المعتمدين مع زر المشاركة.' },
  role_split: { label: 'بطاقات التجار والمسوقين', desc: 'قسم الدعوة للانضمام كتاجر أو كمسوق بالعمولة.' },
};

const QUICK_CTA_LINKS = [
  { label: 'جميع المنتجات', value: '/products' },
  { label: 'انضم كمسوق', value: '/join-affiliate' },
  { label: 'انضم كتاجر', value: '/join-merchant' },
  { label: 'العروض والخصومات', value: '/products?category=offers' },
  { label: 'الكتب الإلكترونية', value: '/products?category=ebooks' },
  { label: 'كيف تعمل المنصة', value: '/how-it-works' },
];

export function AdminStorefrontSection() {
  const { user, isAdmin, adminBanners, adminTestimonials, homepageConfig, products, showToast } = usePlatform();

  const [subTab, setSubTab] = useState<SubTab>('hero_banners');
  const [bannerModal, setBannerModal] = useState<{
    mode: 'create' | 'edit';
    placement: BannerPlacement;
    sectionSlug: string;
    banner: PlatformBanner | null;
  } | null>(null);
  const [deletingBanner, setDeletingBanner] = useState<PlatformBanner | null>(null);
  const [busy, setBusy] = useState(false);

  // Local draft for homepage config (products curation & layout)
  const [sectionOrder, setSectionOrder] = useState<HomepageSectionKey[]>(homepageConfig.sectionOrder);
  const [visibility, setVisibility] = useState<Record<string, boolean>>(homepageConfig.visibility);
  const [featuredIds, setFeaturedIds] = useState<string[]>(homepageConfig.featuredProductIds);
  const [bestsellerIds, setBestsellerIds] = useState<string[]>(homepageConfig.bestsellerProductIds);
  const [newestIds, setNewestIds] = useState<string[]>(homepageConfig.newestProductIds);
  const [hiddenIds, setHiddenIds] = useState<string[]>(homepageConfig.hiddenProductIds);
  const [configDirty, setConfigDirty] = useState(false);
  const [productBucket, setProductBucket] = useState<ProductBucket>('featured');
  const [productSearch, setProductSearch] = useState('');

  useEffect(() => {
    if (configDirty) return;
    setSectionOrder(homepageConfig.sectionOrder);
    setVisibility(homepageConfig.visibility);
    setFeaturedIds(homepageConfig.featuredProductIds);
    setBestsellerIds(homepageConfig.bestsellerProductIds);
    setNewestIds(homepageConfig.newestProductIds);
    setHiddenIds(homepageConfig.hiddenProductIds);
  }, [homepageConfig, configDirty]);

  const heroBanners = useMemo(
    () => adminBanners.filter((b) => b.placement === 'hero').sort((a, b) => a.sortOrder - b.sortOrder),
    [adminBanners]
  );

  const sectionBannersBySlug = useMemo(() => {
    const map = new Map<string, PlatformBanner>();
    for (const b of adminBanners) {
      if (b.placement === 'section' && b.sectionSlug && !map.has(b.sectionSlug)) {
        map.set(b.sectionSlug, b);
      }
    }
    return map;
  }, [adminBanners]);

  const approvedProducts = useMemo(
    () => products.filter((p) => p.status === 'approved' && p.isActive),
    [products]
  );

  const productById = useMemo(() => {
    const map = new Map<string, MvProduct>();
    for (const p of approvedProducts) map.set(p.id, p);
    return map;
  }, [approvedProducts]);

  const filteredApproved = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return approvedProducts;
    return approvedProducts.filter(
      (p) =>
        p.nameAr.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.merchantName.toLowerCase().includes(q)
    );
  }, [approvedProducts, productSearch]);

  if (!user || !isAdmin) {
    return (
      <div className="ds-card p-10 text-center text-sm text-[#E5484D]">
        إدارة واجهة المنصة والبنرات مخصصة لحساب الإدارة فقط.
      </div>
    );
  }

  const handleToggleBanner = async (banner: PlatformBanner) => {
    setBusy(true);
    try {
      await adminToggleBannerActive({
        banner,
        isActive: !banner.isActive,
        adminUid: user.uid,
        adminEmail: user.email || '',
      });
      showToast(banner.isActive ? 'تم إخفاء البانر من الواجهة' : 'تم تفعيل البانر وعرضه على الواجهة', 'success');
    } catch (err) {
      showToast(getArabicFirestoreErrorMessage(err, 'تعذر تحديث حالة البانر.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleMoveBanner = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= heroBanners.length) return;
    const next = [...heroBanners];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setBusy(true);
    try {
      await adminReorderBanners({
        orderedIds: next.map((b) => b.id),
        adminUid: user.uid,
        adminEmail: user.email || '',
      });
      showToast('تم تحديث ترتيب البنرات بنجاح', 'success');
    } catch (err) {
      showToast(getArabicFirestoreErrorMessage(err, 'تعذر حفظ ترتيب البنرات.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingBanner) return;
    setBusy(true);
    try {
      await adminDeleteBanner({
        banner: deletingBanner,
        adminUid: user.uid,
        adminEmail: user.email || '',
      });
      showToast('تم حذف البانر بنجاح', 'success');
      setDeletingBanner(null);
    } catch (err) {
      showToast(getArabicFirestoreErrorMessage(err, 'تعذر حذف البانر.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const getBucketIds = (bucket: ProductBucket) =>
    bucket === 'featured' ? featuredIds : bucket === 'bestsellers' ? bestsellerIds : newestIds;

  const setBucketIds = (bucket: ProductBucket, next: string[]) => {
    if (bucket === 'featured') setFeaturedIds(next);
    else if (bucket === 'bestsellers') setBestsellerIds(next);
    else setNewestIds(next);
    setConfigDirty(true);
  };

  const toggleProductInBucket = (bucket: ProductBucket, productId: string) => {
    const current = getBucketIds(bucket);
    if (current.includes(productId)) {
      setBucketIds(bucket, current.filter((id) => id !== productId));
    } else {
      if (current.length >= 40) {
        showToast('الحد الأقصى 40 منتجاً لكل قائمة.', 'error');
        return;
      }
      setBucketIds(bucket, [...current, productId]);
    }
  };

  const moveProductInBucket = (bucket: ProductBucket, index: number, delta: -1 | 1) => {
    const current = [...getBucketIds(bucket)];
    const target = index + delta;
    if (target < 0 || target >= current.length) return;
    const [item] = current.splice(index, 1);
    current.splice(target, 0, item);
    setBucketIds(bucket, current);
  };

  const toggleProductHidden = (productId: string) => {
    setHiddenIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId].slice(0, 100)
    );
    setConfigDirty(true);
  };

  const moveSection = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= sectionOrder.length) return;
    const next = [...sectionOrder];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setSectionOrder(next);
    setConfigDirty(true);
  };

  const toggleSectionVisibility = (key: string) => {
    setVisibility((prev) => ({ ...prev, [key]: prev[key] === false }));
    setConfigDirty(true);
  };

  const handleSaveHomepageConfig = async () => {
    setBusy(true);
    try {
      await adminSaveHomepageConfig({
        config: {
          sectionOrder,
          visibility,
          featuredProductIds: featuredIds,
          bestsellerProductIds: bestsellerIds,
          newestProductIds: newestIds,
          hiddenProductIds: hiddenIds,
        },
        adminUid: user.uid,
        adminEmail: user.email || '',
      });
      setConfigDirty(false);
      showToast('تم حفظ إعدادات الصفحة الرئيسية وتطبيقها مباشرة على الموقع', 'success');
    } catch (err) {
      showToast(getArabicFirestoreErrorMessage(err, 'تعذر حفظ إعدادات الصفحة الرئيسية.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleResetLayout = () => {
    setSectionOrder([...DEFAULT_HOMEPAGE_SECTION_ORDER]);
    setVisibility({ ...DEFAULT_HOMEPAGE_CONFIG.visibility });
    setConfigDirty(true);
  };

  const activeBucketIds = getBucketIds(productBucket);

  return (
    <div className="space-y-6">
      {/* Header & Sub-tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-[#26324B]">إدارة واجهة المنصة</h2>
          <p className="text-xs text-[#55607A]">
            تحكم كامل في بانرات الصفحة الرئيسية والأقسام والمنتجات المميزة وترتيب أقسام الواجهة مباشرة عبر Firebase.
          </p>
        </div>

        {(subTab === 'products_curation' || subTab === 'layout') && (
          <button
            type="button"
            disabled={busy}
            onClick={handleSaveHomepageConfig}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm ds-btn-primary cursor-pointer disabled:opacity-60 self-start whitespace-nowrap shrink-0"
          >
            <Save className="w-4 h-4" />
            <span>{busy ? 'جارٍ الحفظ...' : configDirty ? 'حفظ التغييرات *' : 'حفظ الإعدادات'}</span>
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(
          [
            { key: 'hero_banners', label: `بانرات الرئيسية (${heroBanners.length})`, icon: ImageIcon },
            { key: 'section_banners', label: `بانرات الأقسام (${sectionBannersBySlug.size}/${PLATFORM_SECTIONS.length})`, icon: LayoutTemplate },
            { key: 'products_curation', label: 'المنتجات المميزة', icon: Star },
            { key: 'testimonials', label: `آراء التجار والمسوقين (${adminTestimonials.length})`, icon: MessageSquareQuote },
            { key: 'layout', label: 'ترتيب الأقسام والعرض', icon: Monitor },
          ] as Array<{ key: SubTab; label: string; icon: React.ComponentType<{ className?: string }> }>
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSubTab(tab.key)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-[10px] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#3346D3] text-white shadow-sm'
                  : 'bg-white border border-[#E7EAF3] text-[#55607A] hover:text-[#3346D3]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. HERO BANNERS */}
      {subTab === 'hero_banners' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 ds-card p-4">
            <label className="inline-flex items-center gap-2.5 text-sm font-semibold text-[#26324B] cursor-pointer">
              <input
                type="checkbox"
                checked={visibility.banners !== false}
                onChange={() => {
                  toggleSectionVisibility('banners');
                  showToast('اضغط «حفظ الإعدادات» من تبويب العرض أو المنتجات لتثبيت الإخفاء/الإظهار العام، أو تحكم في كل بانر أدناه.', 'info');
                }}
                className="accent-[#3346D3] w-4 h-4"
              />
              <span>إظهار بانرات الصفحة الرئيسية المخصصة</span>
              {configDirty && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSaveHomepageConfig}
                  className="text-xs px-3 py-1 ds-btn-primary cursor-pointer"
                >
                  حفظ الحالة
                </button>
              )}
            </label>

            <button
              type="button"
              onClick={() =>
                setBannerModal({
                  mode: 'create',
                  placement: 'hero',
                  sectionSlug: '',
                  banner: null,
                })
              }
              className="inline-flex items-center gap-2 px-4 py-2 text-xs ds-btn-primary cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة بانر جديد</span>
            </button>
          </div>

          {heroBanners.length === 0 ? (
            <div className="ds-card p-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#EEF0FD] text-[#3346D3] flex items-center justify-center mx-auto">
                <ImageIcon className="w-6 h-6" />
              </div>
              <p className="text-base font-bold text-[#26324B]">لا توجد بانرات مضافة بعد</p>
              <p className="text-xs text-[#7B849A] max-w-md mx-auto">
                يتم حالياً عرض صورة الواجهة الافتراضية للمنصة. أضف بانراً واحداً أو أكثر للتحكم في الصور والعناوين وأزرار الإجراء مباشرة.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {heroBanners.map((b, idx) => (
                <div key={b.id} className="ds-card p-4 flex flex-col md:flex-row gap-4 items-stretch md:items-center">
                  <div className="flex gap-2 shrink-0">
                    <div className="w-36 h-20 rounded-xl overflow-hidden bg-[#F7F8FF] border border-[#E7EAF3]">
                      <MediaImage src={b.desktopImageUrl || b.mobileImageUrl} alt={b.titleAr} className="w-full h-full object-cover" />
                    </div>
                    {b.mobileImageUrl && (
                      <div className="w-12 h-20 rounded-xl overflow-hidden bg-[#F7F8FF] border border-[#E7EAF3] hidden sm:block" title="صورة الموبايل">
                        <MediaImage src={b.mobileImageUrl} alt={`${b.titleAr} موبايل`} className="w-full h-full object-cover" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-num text-xs font-bold text-[#7B849A]">#{idx + 1}</span>
                      <h3 className="text-sm font-bold text-[#26324B] truncate">{b.titleAr}</h3>
                      <span className={`text-xs font-semibold ${b.isActive ? 'text-[#16A36A]' : 'text-[#7B849A]'}`}>
                        {b.isActive ? 'مفعّل' : 'مخفي'}
                      </span>
                    </div>
                    {b.descriptionAr && (
                      <p className="text-xs text-[#55607A] line-clamp-2">{b.descriptionAr}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#7B849A]">
                      {b.ctaText && (
                        <span>الزر: <strong className="text-[#3346D3]">{b.ctaText}</strong></span>
                      )}
                      {b.ctaLink && (
                        <span className="font-mono-num" dir="ltr">{b.ctaLink}</span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Monitor className="w-3.5 h-3.5" />
                        {b.desktopImageUrl ? 'مرفوعة' : '—'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Smartphone className="w-3.5 h-3.5" />
                        {b.mobileImageUrl ? 'مخصصة' : 'تلقائية'}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busy || idx === 0}
                      onClick={() => handleMoveBanner(idx, -1)}
                      className="p-2 rounded-lg border border-[#E7EAF3] text-[#55607A] hover:text-[#3346D3] disabled:opacity-35 cursor-pointer"
                      title="تحريك لأعلى"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={busy || idx === heroBanners.length - 1}
                      onClick={() => handleMoveBanner(idx, 1)}
                      className="p-2 rounded-lg border border-[#E7EAF3] text-[#55607A] hover:text-[#3346D3] disabled:opacity-35 cursor-pointer"
                      title="تحريك لأسفل"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggleBanner(b)}
                      className="px-3 py-2 rounded-lg border border-[#E7EAF3] text-xs font-semibold text-[#55607A] hover:text-[#3346D3] cursor-pointer inline-flex items-center gap-1.5"
                    >
                      {b.isActive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>{b.isActive ? 'إخفاء' : 'تفعيل'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setBannerModal({
                          mode: 'edit',
                          placement: 'hero',
                          sectionSlug: '',
                          banner: b,
                        })
                      }
                      className="px-3 py-2 rounded-lg border border-[#E7EAF3] text-xs font-semibold text-[#3346D3] hover:bg-[#EEF0FD] cursor-pointer inline-flex items-center gap-1"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>تعديل</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingBanner(b)}
                      className="p-2 rounded-lg border border-[#E5484D]/30 text-[#E5484D] hover:bg-[#E5484D]/10 cursor-pointer"
                      title="حذف البانر"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. SECTION BANNERS */}
      {subTab === 'section_banners' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {PLATFORM_SECTIONS.map((sec) => {
            const existing = sectionBannersBySlug.get(sec.slug) || null;
            return (
              <div key={sec.slug} className="ds-card overflow-hidden flex flex-col">
                <div className="aspect-[16/6] w-full bg-[#F7F8FF] border-b border-[#E7EAF3] relative">
                  {existing && (existing.desktopImageUrl || existing.mobileImageUrl) ? (
                    <MediaImage
                      src={existing.desktopImageUrl || existing.mobileImageUrl}
                      alt={existing.titleAr}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className={`w-full h-full flex flex-col items-center justify-center gap-1.5 ${sec.accentBg} ${sec.accentText}`}>
                      <LayoutTemplate className="w-6 h-6" />
                      <span className="text-xs font-semibold">لا يوجد بانر مخصص بعد</span>
                    </div>
                  )}
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-[#26324B]">{sec.labelAr}</h3>
                      {existing && (
                        <span className={`text-xs font-semibold ${existing.isActive ? 'text-[#16A36A]' : 'text-[#7B849A]'}`}>
                          {existing.isActive ? 'مفعّل' : 'مخفي'}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#55607A] line-clamp-2">
                      {existing ? existing.titleAr : sec.descriptionAr}
                    </p>
                    {existing?.ctaLink && (
                      <p className="text-xs font-mono-num text-[#7B849A]" dir="ltr">{existing.ctaLink}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#F1F3FA]">
                    <button
                      type="button"
                      onClick={() =>
                        setBannerModal({
                          mode: existing ? 'edit' : 'create',
                          placement: 'section',
                          sectionSlug: sec.slug,
                          banner: existing,
                        })
                      }
                      className="px-4 py-2 text-xs ds-btn-primary cursor-pointer"
                    >
                      {existing ? 'تعديل بانر القسم' : 'إضافة بانر للقسم'}
                    </button>
                    {existing && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleToggleBanner(existing)}
                          className="px-3 py-2 text-xs ds-btn-secondary cursor-pointer"
                        >
                          {existing.isActive ? 'إخفاء' : 'تفعيل'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingBanner(existing)}
                          className="px-3 py-2 text-xs rounded-lg border border-[#E5484D]/30 text-[#E5484D] hover:bg-[#E5484D]/10 cursor-pointer"
                        >
                          حذف
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 3. FEATURED / BESTSELLER / NEWEST / HIDDEN PRODUCTS */}
      {subTab === 'products_curation' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Selected ordered list */}
          <div className="lg:col-span-5 ds-card p-5 space-y-4">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {(
                [
                  { key: 'featured', label: `المميزة (${featuredIds.length})` },
                  { key: 'bestsellers', label: `الأكثر مبيعًا (${bestsellerIds.length})` },
                  { key: 'newest', label: `الجديدة (${newestIds.length})` },
                ] as Array<{ key: ProductBucket; label: string }>
              ).map((b) => (
                <button
                  key={b.key}
                  type="button"
                  onClick={() => setProductBucket(b.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    productBucket === b.key
                      ? 'bg-[#7657E8] text-white'
                      : 'bg-[#F7F8FF] text-[#55607A] border border-[#E7EAF3]'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>

            <p className="text-xs text-[#7B849A]">
              المنتجات المختارة تظهر بالترتيب التالي. إخفاء أي منتج من الواجهة لا يحذفه من قاعدة البيانات.
            </p>

            {activeBucketIds.length === 0 ? (
              <div className="p-6 rounded-xl bg-[#F7F8FF] border border-dashed border-[#D6DCEB] text-center text-xs text-[#7B849A]">
                {productBucket === 'featured'
                  ? 'لم يتم تحديد منتجات مميزة يدوياً؛ ستُعرض أحدث المنتجات المعتمدة تلقائياً.'
                  : 'لم يتم تحديد منتجات لهذا القسم بعد (لن يظهر في الرئيسية حتى تضيف منتجاً واحداً على الأقل).'}
              </div>
            ) : (
              <div className="space-y-2">
                {activeBucketIds.map((pid, idx) => {
                  const prod = productById.get(pid);
                  return (
                    <div key={pid} className="flex items-center gap-3 p-2.5 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3]">
                      <span className="font-mono-num text-xs font-bold text-[#7B849A] w-5 text-center">{idx + 1}</span>
                      {prod ? (
                        <MediaImage src={prod.imageUrl} alt={prod.nameAr} className="w-10 h-10 rounded-lg object-cover shrink-0 border border-[#E7EAF3]" />
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-[#E7EAF3] shrink-0" />
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-[#26324B] truncate">{prod?.nameAr || `منتج (${pid.slice(0, 6)})`}</p>
                        <p className="text-[11px] text-[#7B849A]">{prod ? formatEGP(prod.salePrice) : 'غير متاح للعرض العام'}</p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveProductInBucket(productBucket, idx, -1)}
                          className="p-1.5 rounded-md hover:bg-white text-[#55607A] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === activeBucketIds.length - 1}
                          onClick={() => moveProductInBucket(productBucket, idx, 1)}
                          className="p-1.5 rounded-md hover:bg-white text-[#55607A] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleProductInBucket(productBucket, pid)}
                          className="p-1.5 rounded-md hover:bg-white text-[#E5484D] cursor-pointer"
                          title="إزالة من القائمة"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* All approved products picker */}
          <div className="lg:col-span-7 ds-card p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-[#26324B]">المنتجات المعتمدة ({filteredApproved.length})</h3>
              <input
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="بحث بالمنتج أو القسم أو التاجر..."
                className="sm:w-64 px-3 py-2 text-xs ds-input"
              />
            </div>

            {filteredApproved.length === 0 ? (
              <p className="text-xs text-[#7B849A] py-8 text-center">لا توجد منتجات معتمدة مطابقة.</p>
            ) : (
              <div className="space-y-2 max-h-[520px] overflow-y-auto pe-1">
                {filteredApproved.map((prod) => {
                  const inBucket = activeBucketIds.includes(prod.id);
                  const isHiddenHome = hiddenIds.includes(prod.id);
                  return (
                    <div key={prod.id} className="flex flex-wrap sm:flex-nowrap items-center gap-3 p-3 rounded-xl border border-[#E7EAF3] bg-white">
                      <MediaImage src={prod.imageUrl} alt={prod.nameAr} className="w-12 h-12 rounded-lg object-cover shrink-0 border border-[#E7EAF3]" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-[#26324B] truncate">{prod.nameAr}</p>
                        <p className="text-xs text-[#7B849A]">
                          {prod.category} · {formatEGP(prod.salePrice)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleProductInBucket(productBucket, prod.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                            inBucket
                              ? 'bg-[#3346D3] text-white'
                              : 'bg-[#EEF0FD] text-[#3346D3] hover:bg-[#3346D3] hover:text-white'
                          }`}
                        >
                          {inBucket ? 'مضاف ✓' : 'إضافة للقائمة'}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleProductHidden(prod.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap inline-flex items-center gap-1 border ${
                            isHiddenHome
                              ? 'border-[#E5484D]/35 bg-[#FEF2F2] text-[#E5484D]'
                              : 'border-[#E7EAF3] text-[#55607A] hover:text-[#26324B]'
                          }`}
                          title="إخفاء أو إظهار من الصفحة الرئيسية فقط دون حذف المنتج"
                        >
                          {isHiddenHome ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          <span>{isHiddenHome ? 'مخفي من الرئيسية' : 'ظاهر'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3b. TESTIMONIALS MANAGEMENT */}
      {subTab === 'testimonials' && <AdminTestimonialsPanel />}

      {/* 4. LAYOUT & SECTION ORDER / VISIBILITY */}
      {subTab === 'layout' && (
        <div className="ds-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#26324B]">ترتيب أقسام الصفحة الرئيسية وإظهارها</h3>
              <p className="text-xs text-[#7B849A]">استخدم الأسهم لترتيب الأقسام أو مربع التحديد لإخفاء أو إظهار أي قسم.</p>
            </div>
            <button
              type="button"
              onClick={handleResetLayout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs ds-btn-secondary cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>إعادة الترتيب الافتراضي</span>
            </button>
          </div>

          <div className="space-y-2">
            {sectionOrder.map((key, idx) => {
              const meta = SECTION_META[key];
              const isVisible = visibility[key] !== false;
              return (
                <div
                  key={key}
                  className={`flex items-center justify-between gap-4 p-4 rounded-xl border transition-colors ${
                    isVisible ? 'bg-white border-[#E7EAF3]' : 'bg-[#F7F8FF] border-[#E7EAF3] opacity-75'
                  }`}
                >
                  <label className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isVisible}
                      onChange={() => toggleSectionVisibility(key)}
                      className="accent-[#3346D3] w-4 h-4 shrink-0"
                    />
                    <span className="font-mono-num text-xs font-bold text-[#7B849A] w-5">{idx + 1}</span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#26324B] truncate">{meta?.label || key}</p>
                      <p className="text-xs text-[#7B849A] truncate">{meta?.desc || ''}</p>
                    </div>
                  </label>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveSection(idx, -1)}
                      className="p-2 rounded-lg border border-[#E7EAF3] text-[#55607A] hover:text-[#3346D3] disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === sectionOrder.length - 1}
                      onClick={() => moveSection(idx, 1)}
                      className="p-2 rounded-lg border border-[#E7EAF3] text-[#55607A] hover:text-[#3346D3] disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* BANNER CREATE / EDIT MODAL */}
      {bannerModal && (
        <BannerEditorModal
          placement={bannerModal.placement}
          sectionSlug={bannerModal.sectionSlug}
          banner={bannerModal.banner}
          nextSortOrder={heroBanners.length}
          adminUid={user.uid}
          adminEmail={user.email || ''}
          onClose={() => setBannerModal(null)}
          onSaved={() => {
            setBannerModal(null);
            showToast('تم حفظ البانر وتحديث الواجهة بنجاح', 'success');
          }}
        />
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deletingBanner && (
        <div className="fixed inset-0 z-50 ds-modal-backdrop flex items-center justify-center p-4">
          <div className="max-w-md w-full ds-modal-panel p-6 space-y-4">
            <h3 className="text-lg font-bold text-[#26324B]">تأكيد حذف البانر</h3>
            <p className="text-sm text-[#55607A]">
              هل أنت متأكد من حذف البانر <strong className="text-[#26324B]">{deletingBanner.titleAr}</strong>؟ لا يمكن التراجع عن هذه العملية.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setDeletingBanner(null)}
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
    </div>
  );
}

function BannerEditorModal({
  placement,
  sectionSlug,
  banner,
  nextSortOrder,
  adminUid,
  adminEmail,
  onClose,
  onSaved,
}: {
  placement: BannerPlacement;
  sectionSlug: string;
  banner: PlatformBanner | null;
  nextSortOrder: number;
  adminUid: string;
  adminEmail: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { showToast } = usePlatform();
  const secMeta = PLATFORM_SECTIONS.find((s) => s.slug === sectionSlug);

  const [titleAr, setTitleAr] = useState(banner?.titleAr || (placement === 'section' ? secMeta?.labelAr || '' : ''));
  const [descriptionAr, setDescriptionAr] = useState(
    banner?.descriptionAr || (placement === 'section' ? secMeta?.descriptionAr || '' : '')
  );
  const [desktopImageUrl, setDesktopImageUrl] = useState(banner?.desktopImageUrl || '');
  const [mobileImageUrl, setMobileImageUrl] = useState(banner?.mobileImageUrl || '');
  const [storagePathDesktop, setStoragePathDesktop] = useState(banner?.storagePathDesktop || '');
  const [storagePathMobile, setStoragePathMobile] = useState(banner?.storagePathMobile || '');
  const [ctaText, setCtaText] = useState(banner?.ctaText || (placement === 'section' ? 'تصفح القسم' : 'تصفح المنتجات'));
  const [ctaLink, setCtaLink] = useState(
    banner?.ctaLink || (placement === 'section' ? `/products?category=${sectionSlug}` : '/products')
  );
  const [sortOrder, setSortOrder] = useState(String(banner?.sortOrder ?? nextSortOrder));
  const [isActive, setIsActive] = useState(banner ? banner.isActive : true);

  const [uploadingDesktop, setUploadingDesktop] = useState<number | null>(null);
  const [uploadingMobile, setUploadingMobile] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const handleUpload = async (file: File | undefined, variant: 'desktop' | 'mobile') => {
    if (!file) return;
    const setProg = variant === 'desktop' ? setUploadingDesktop : setUploadingMobile;
    setProg(5);
    try {
      const res = await uploadBannerImage(file, placement, variant, (pct) => setProg(pct));
      if (variant === 'desktop') {
        setDesktopImageUrl(res.url);
        setStoragePathDesktop(res.storagePath);
      } else {
        setMobileImageUrl(res.url);
        setStoragePathMobile(res.storagePath);
      }
      showToast(
        res.backend === 'firebase_storage'
          ? 'تم رفع الصورة إلى Firebase Storage بنجاح'
          : 'تم ضغط الصورة وتجهيزها للحفظ داخل قاعدة البيانات بنجاح',
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر رفع الصورة.', 'error');
    } finally {
      setProg(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleAr.trim()) {
      showToast('يرجى إدخال عنوان البانر.', 'error');
      return;
    }
    if (!desktopImageUrl.trim() && !mobileImageUrl.trim()) {
      showToast('يرجى رفع صورة للبانر أو إدخال رابط صورة صالح.', 'error');
      return;
    }
    setSaving(true);
    try {
      await adminSaveBanner({
        bannerId: banner?.id,
        placement,
        sectionSlug,
        titleAr,
        descriptionAr,
        desktopImageUrl,
        mobileImageUrl,
        storagePathDesktop,
        storagePathMobile,
        ctaText,
        ctaLink,
        sortOrder: Number(sortOrder) || 0,
        isActive,
        adminUid,
        adminEmail,
      });
      onSaved();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : getArabicFirestoreErrorMessage(err, 'تعذر حفظ البانر.'),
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
        className="max-w-2xl w-full max-h-[90vh] overflow-y-auto ds-modal-panel p-6 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-[#F1F3FA] pb-3">
          <h3 className="text-lg font-bold text-[#26324B]">
            {banner ? 'تعديل البانر' : placement === 'section' ? `إضافة بانر قسم: ${secMeta?.labelAr || sectionSlug}` : 'إضافة بانر جديد للرئيسية'}
          </h3>
          <button type="button" onClick={onClose} className="text-xs font-medium text-[#55607A] hover:text-[#3346D3] cursor-pointer">
            إغلاق
          </button>
        </div>

        {/* Image Uploads: Desktop & Mobile */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2 p-3.5 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#26324B] inline-flex items-center gap-1.5">
                <Monitor className="w-3.5 h-3.5 text-[#3346D3]" />
                صورة الكمبيوتر *
              </span>
              {desktopImageUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setDesktopImageUrl('');
                    setStoragePathDesktop('');
                  }}
                  className="text-[11px] text-[#E5484D] hover:underline cursor-pointer"
                >
                  إزالة
                </button>
              )}
            </div>
            <div className="aspect-[16/9] rounded-lg overflow-hidden bg-white border border-[#E7EAF3] flex items-center justify-center">
              {desktopImageUrl ? (
                <MediaImage src={desktopImageUrl} alt="معاينة الكمبيوتر" className="w-full h-full object-cover" />
              ) : (
                <span className="text-xs text-[#7B849A]">لم يتم رفع صورة بعد</span>
              )}
            </div>
            <label className="flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-white border border-[#E7EAF3] text-xs font-semibold text-[#3346D3] hover:bg-[#EEF0FD] cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploadingDesktop !== null ? `جارٍ الرفع ${uploadingDesktop}%...` : 'رفع صورة من الجهاز'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                disabled={uploadingDesktop !== null}
                onChange={(e) => handleUpload(e.target.files?.[0], 'desktop')}
              />
            </label>
            <input
              type="text"
              value={desktopImageUrl.startsWith('data:') ? '' : desktopImageUrl}
              onChange={(e) => {
                setDesktopImageUrl(e.target.value);
                setStoragePathDesktop('');
              }}
              placeholder="أو الصق رابط صورة (https://...)"
              dir="ltr"
              className="w-full px-3 py-1.5 text-xs ds-input"
            />
          </div>

          <div className="space-y-2 p-3.5 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#26324B] inline-flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5 text-[#7657E8]" />
                صورة الموبايل (اختيارية)
              </span>
              {mobileImageUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileImageUrl('');
                    setStoragePathMobile('');
                  }}
                  className="text-[11px] text-[#E5484D] hover:underline cursor-pointer"
                >
                  إزالة
                </button>
              )}
            </div>
            <div className="aspect-[16/9] rounded-lg overflow-hidden bg-white border border-[#E7EAF3] flex items-center justify-center">
              {mobileImageUrl ? (
                <MediaImage src={mobileImageUrl} alt="معاينة الموبايل" className="w-full h-full object-cover" />
              ) : (
                <span className="text-xs text-[#7B849A]">تستخدم صورة الكمبيوتر تلقائياً</span>
              )}
            </div>
            <label className="flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-white border border-[#E7EAF3] text-xs font-semibold text-[#7657E8] hover:bg-[#F2EEFD] cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploadingMobile !== null ? `جارٍ الرفع ${uploadingMobile}%...` : 'رفع صورة للموبايل'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                disabled={uploadingMobile !== null}
                onChange={(e) => handleUpload(e.target.files?.[0], 'mobile')}
              />
            </label>
            <input
              type="text"
              value={mobileImageUrl.startsWith('data:') ? '' : mobileImageUrl}
              onChange={(e) => {
                setMobileImageUrl(e.target.value);
                setStoragePathMobile('');
              }}
              placeholder="أو الصق رابط صورة (https://...)"
              dir="ltr"
              className="w-full px-3 py-1.5 text-xs ds-input"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <label className="space-y-1 sm:col-span-2">
            <span className="text-[#26324B] font-medium">عنوان البانر *</span>
            <input required maxLength={140} value={titleAr} onChange={(e) => setTitleAr(e.target.value)} className={inputCls} />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="text-[#26324B] font-medium">الوصف</span>
            <textarea rows={2} maxLength={600} value={descriptionAr} onChange={(e) => setDescriptionAr(e.target.value)} className={inputCls} />
          </label>
          <label className="space-y-1">
            <span className="text-[#26324B] font-medium">نص زر الإجراء (CTA)</span>
            <input maxLength={60} value={ctaText} onChange={(e) => setCtaText(e.target.value)} placeholder="مثال: تصفح العروض" className={inputCls} />
          </label>
          <label className="space-y-1">
            <span className="text-[#26324B] font-medium">الأولوية (الترتيب)</span>
            <input type="number" min={0} max={1000} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} className={`${inputCls} font-mono-num`} />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="text-[#26324B] font-medium">رابط الزر</span>
            <input maxLength={400} value={ctaLink} onChange={(e) => setCtaLink(e.target.value)} placeholder="/products أو https://..." dir="ltr" className={`${inputCls} font-mono-num`} />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {QUICK_CTA_LINKS.map((q) => (
                <button
                  key={q.value}
                  type="button"
                  onClick={() => setCtaLink(q.value)}
                  className="text-[11px] px-2.5 py-1 rounded-md bg-[#F7F8FF] border border-[#E7EAF3] text-[#55607A] hover:text-[#3346D3] cursor-pointer"
                >
                  {q.label}
                </button>
              ))}
            </div>
          </label>
        </div>

        <label className="inline-flex items-center gap-2 text-sm font-semibold text-[#26324B] cursor-pointer">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="accent-[#3346D3] w-4 h-4"
          />
          <span>تفعيل البانر وعرضه مباشرة للزوار</span>
        </label>

        <div className="flex justify-end gap-2 pt-3 border-t border-[#F1F3FA]">
          <button type="button" onClick={onClose} className="px-4 py-2 text-xs ds-btn-secondary cursor-pointer">
            إلغاء
          </button>
          <button
            type="submit"
            disabled={saving || uploadingDesktop !== null || uploadingMobile !== null}
            className="px-6 py-2 text-xs ds-btn-primary cursor-pointer disabled:opacity-60"
          >
            {saving ? 'جارٍ الحفظ...' : banner ? 'حفظ التعديلات' : 'إضافة البانر'}
          </button>
        </div>
      </form>
    </div>
  );
}
