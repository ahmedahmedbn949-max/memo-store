import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Layout,
  Megaphone,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { ResilientImage } from '../BrandVisuals';
import { DEFAULT_HOMEPAGE_CONFIG, useStore } from '../../context/StoreContext';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { compressImageToDataUrl } from '../../lib/imageUtils';
import { HERO_IMAGE_PATH } from '../../lib/seedData';
import {
  clampStr,
  DEFAULT_HOMEPAGE_SECTION_ORDER,
  HOMEPAGE_SECTION_META,
  sanitizeImageSrc,
} from '../../lib/validation';
import type { Banner, HomepageConfig, HomepageSectionKey } from '../../types';
import { SCHEMA_LIMITS } from '../../types';

export function AdminHomepageSection() {
  const { homepageConfig, banners, showToast } = useStore();

  // Homepage Hero & Section Settings State
  const [form, setForm] = useState<HomepageConfig>(homepageConfig);
  const [savingConfig, setSavingConfig] = useState(false);

  // Promotional Banner CRUD State
  const [bannerOpen, setBannerOpen] = useState(false);
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [bTitle, setBTitle] = useState('');
  const [bSub, setBSub] = useState('');
  const [bCta, setBCta] = useState('تصفح العروض');
  const [bUrl, setBUrl] = useState('/products?offers=true');
  const [bImageUrl, setBImageUrl] = useState(HERO_IMAGE_PATH);
  const [bSortOrder, setBSortOrder] = useState('1');
  const [bIsActive, setBIsActive] = useState(true);
  const [savingBanner, setSavingBanner] = useState(false);

  useEffect(() => {
    setForm(homepageConfig);
  }, [homepageConfig]);

  const normalizedSectionOrder = useMemo<HomepageSectionKey[]>(() => {
    const raw = Array.isArray(form.sectionOrder) ? form.sectionOrder : [];
    const valid = new Set<HomepageSectionKey>(DEFAULT_HOMEPAGE_SECTION_ORDER);
    const seen = new Set<HomepageSectionKey>();
    const out: HomepageSectionKey[] = [];
    for (const k of raw) {
      if (valid.has(k) && !seen.has(k)) {
        seen.add(k);
        out.push(k);
      }
    }
    for (const k of DEFAULT_HOMEPAGE_SECTION_ORDER) {
      if (!seen.has(k)) {
        seen.add(k);
        out.push(k);
      }
    }
    return out;
  }, [form.sectionOrder]);

  const moveSectionOrder = (idx: number, direction: -1 | 1) => {
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= normalizedSectionOrder.length) return;
    const next = [...normalizedSectionOrder];
    const [picked] = next.splice(idx, 1);
    next.splice(targetIdx, 0, picked);
    setForm((prev) => ({ ...prev, sectionOrder: next }));
  };

  const handleUploadHeroImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 1200, 240000);
      setForm((prev) => ({ ...prev, heroImageUrl: dataUrl }));
      showToast('تم رفع وضغط صورة البانر الرئيسي. اضغط حفظ لتطبيقها على المتجر.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'فشل رفع الصورة', 'error');
    }
  };

  const handleUploadBannerImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 1200, 240000);
      setBImageUrl(dataUrl);
      showToast('تم رفع وضغط صورة البانر الترويجي بنجاح', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'فشل رفع الصورة', 'error');
    }
  };

  const handleResetDefaults = () => {
    setForm(DEFAULT_HOMEPAGE_CONFIG);
    showToast('تمت استعادة القيم الافتراضية في النموذج — اضغط حفظ للتأكيد', 'info');
  };

  const handleSaveHomepageConfig = async (e: React.FormEvent) => {
    e.preventDefault();

    const heroEyebrowAr = clampStr(form.heroEyebrowAr, 140);
    const heroTitleAr = clampStr(form.heroTitleAr, 160);
    const heroSubtitleAr = clampStr(form.heroSubtitleAr, 500);
    const heroPrimaryCtaAr = clampStr(form.heroPrimaryCtaAr, 50);
    const heroPrimaryCtaUrl = clampStr(form.heroPrimaryCtaUrl || '/products', 200);
    const heroSecondaryCtaAr = clampStr(form.heroSecondaryCtaAr, 50);
    const heroSecondaryCtaUrl = clampStr(form.heroSecondaryCtaUrl || '/track-order', 200);
    const categoriesTitleAr = clampStr(form.categoriesTitleAr, 120);
    const productsTitleAr = clampStr(form.productsTitleAr, 120);
    const contactCtaTitleAr = clampStr(form.contactCtaTitleAr, 140);

    if (heroEyebrowAr.length < 2 || heroTitleAr.length < 2 || heroSubtitleAr.length < 4) {
      showToast('يرجى إدخال العنوان العلوي والعنوان الرئيسي والوصف للبانر بشكل صحيح', 'error');
      return;
    }
    if (heroPrimaryCtaAr.length < 2 || heroSecondaryCtaAr.length < 2) {
      showToast('يرجى إدخال نصوص أزرار البانر الرئيسي (حرفان على الأقل)', 'error');
      return;
    }
    if (categoriesTitleAr.length < 2 || productsTitleAr.length < 2 || contactCtaTitleAr.length < 2) {
      showToast('يرجى التأكد من عناوين أقسام الصفحة الرئيسية (حرفان على الأقل)', 'error');
      return;
    }

    const safeHeroImage = clampStr(form.heroImageUrl, SCHEMA_LIMITS.IMAGE_URL_MAX);

    setSavingConfig(true);
    try {
      await setDoc(doc(db, 'homepageConfigs', 'main'), {
        heroEyebrowAr,
        heroTitleAr,
        heroSubtitleAr,
        heroPrimaryCtaAr,
        heroPrimaryCtaUrl,
        heroSecondaryCtaAr,
        heroSecondaryCtaUrl,
        heroImageUrl: safeHeroImage,
        showHeroSection: Boolean(form.showHeroSection),
        showPromoBanners: Boolean(form.showPromoBanners),
        showCategoriesSection: Boolean(form.showCategoriesSection),
        categoriesTitleAr,
        categoriesSubtitleAr: clampStr(form.categoriesSubtitleAr, 240),
        showProductsSection: Boolean(form.showProductsSection),
        productsTitleAr,
        productsSubtitleAr: clampStr(form.productsSubtitleAr, 240),
        showBestSellersSection: form.showBestSellersSection !== false,
        showNewestSection: form.showNewestSection !== false,
        showOffersSection: form.showOffersSection !== false,
        showEbooksSection: form.showEbooksSection !== false,
        sectionOrder: normalizedSectionOrder,
        showWhyUsSection: Boolean(form.showWhyUsSection),
        showReviewsSection: Boolean(form.showReviewsSection),
        showFaqsSection: Boolean(form.showFaqsSection),
        showContactCtaSection: Boolean(form.showContactCtaSection),
        contactCtaTitleAr,
        contactCtaSubtitleAr: clampStr(form.contactCtaSubtitleAr, 320),
        updatedAt: serverTimestamp(),
      });
      showToast('تم حفظ بانر وإعدادات الصفحة الرئيسية بنجاح', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'homepageConfigs/main');
    } finally {
      setSavingConfig(false);
    }
  };

  const openNewBanner = () => {
    setEditingBannerId(null);
    setBTitle('');
    setBSub('');
    setBCta('تصفح العروض');
    setBUrl('/products?offers=true');
    setBImageUrl(HERO_IMAGE_PATH);
    setBSortOrder(String(banners.length + 1));
    setBIsActive(true);
    setBannerOpen(true);
  };

  const openEditBanner = (b: Banner) => {
    setEditingBannerId(b.id);
    setBTitle(b.titleAr);
    setBSub(b.subtitleAr);
    setBCta(b.ctaTextAr);
    setBUrl(b.targetUrl);
    setBImageUrl(b.imageUrl || HERO_IMAGE_PATH);
    setBSortOrder(String(b.sortOrder));
    setBIsActive(b.isActive);
    setBannerOpen(true);
  };

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    const titleAr = clampStr(bTitle, 140);
    const subtitleAr = clampStr(bSub, 240);
    const ctaTextAr = clampStr(bCta, 50);
    const targetUrl = clampStr(bUrl || '/products', 200);
    const imageUrl = clampStr(bImageUrl, SCHEMA_LIMITS.IMAGE_URL_MAX);
    const sortOrder = Math.min(1000, Math.max(0, Math.round(Number(bSortOrder) || 1)));

    if (titleAr.length < 2) {
      showToast('عنوان البانر يجب أن يكون حرفين على الأقل', 'error');
      return;
    }
    if (ctaTextAr.length < 2) {
      showToast('نص زر البانر يجب أن يكون حرفين على الأقل', 'error');
      return;
    }

    setSavingBanner(true);
    try {
      if (editingBannerId) {
        await updateDoc(doc(db, 'banners', editingBannerId), {
          titleAr,
          subtitleAr,
          ctaTextAr,
          targetUrl,
          imageUrl,
          isActive: Boolean(bIsActive),
          sortOrder,
          updatedAt: serverTimestamp(),
        });
        showToast('تم تحديث البانر الترويجي بنجاح', 'success');
      } else {
        const id = `ban_${Date.now().toString(36)}`;
        await setDoc(doc(db, 'banners', id), {
          titleAr,
          subtitleAr,
          ctaTextAr,
          targetUrl,
          imageUrl,
          isActive: Boolean(bIsActive),
          sortOrder,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast('تمت إضافة البانر الترويجي بنجاح', 'success');
      }
      setBannerOpen(false);
      setEditingBannerId(null);
    } catch (err) {
      handleFirestoreError(
        err,
        editingBannerId ? OperationType.UPDATE : OperationType.CREATE,
        editingBannerId ? `banners/${editingBannerId}` : 'banners'
      );
    } finally {
      setSavingBanner(false);
    }
  };

  const handleToggleBanner = async (b: Banner) => {
    try {
      await updateDoc(doc(db, 'banners', b.id), {
        isActive: !b.isActive,
        updatedAt: serverTimestamp(),
      });
      showToast(b.isActive ? 'تم إخفاء البانر من الرئيسية' : 'تم تفعيل البانر في الرئيسية', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `banners/${b.id}`);
    }
  };

  const handleDeleteBanner = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'banners', id));
      showToast('تم حذف البانر الترويجي', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `banners/${id}`);
    }
  };

  const heroPreviewSrc = sanitizeImageSrc(form.heroImageUrl) || HERO_IMAGE_PATH;
  const bannerPreviewSrc = sanitizeImageSrc(bImageUrl) || HERO_IMAGE_PATH;

  return (
    <div className="space-y-8">
      {/* 1. Main Hero Banner & Homepage Section Controls */}
      <form
        onSubmit={handleSaveHomepageConfig}
        className="bg-[#141414] border border-[#D4AF37]/30 rounded-2xl p-6 space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <Layout className="w-5 h-5 text-[#D4AF37] shrink-0" />
            <div>
              <h2 className="text-lg font-bold text-white">بانر الصفحة الرئيسية (Hero) وإعدادات العرض</h2>
              <p className="text-xs text-neutral-400">
                غيّر صورة البانر الرئيسي، العناوين، الأزرار، وتحكم في إظهار أو إخفاء أي قسم بالصفحة الرئيسية.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-white/15 text-xs font-semibold text-neutral-300 hover:text-[#D4AF37] hover:border-[#D4AF37]/40 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>استعادة الافتراضي</span>
          </button>
        </div>

        {/* Hero Image Upload & Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 space-y-2.5">
            <label className="text-xs font-semibold text-neutral-300 block">معاينة صورة البانر الرئيسي</label>
            <div className="relative aspect-[16/10] rounded-xl overflow-hidden border border-white/15 bg-[#0B0B0B]">
              <ResilientImage
                src={heroPreviewSrc}
                alt={form.heroTitleAr || 'معاينة البانر الرئيسي'}
                logoKey="custom"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent pointer-events-none" />
              <div className="absolute bottom-3 right-3 left-3 pointer-events-none">
                <p className="text-xs font-bold text-[#D4AF37] truncate">{form.heroEyebrowAr}</p>
                <p className="text-sm font-bold text-white truncate mt-0.5">{form.heroTitleAr}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl hover:bg-[#E5C158] transition-colors cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>رفع صورة جديدة من جهازك</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUploadHeroImage}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, heroImageUrl: HERO_IMAGE_PATH }))}
                className="px-3 py-2 border border-white/15 text-xs text-neutral-300 hover:text-white rounded-xl cursor-pointer"
              >
                الصورة الافتراضية
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs text-neutral-400">رابط صورة البانر الرئيسي (أو تُملأ تلقائياً عند الرفع)</label>
              <input
                type="text"
                dir="ltr"
                value={form.heroImageUrl}
                onChange={(e) => setForm({ ...form, heroImageUrl: e.target.value })}
                placeholder="https://... أو /src/assets/..."
                className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-xs text-white font-mono-num focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs text-neutral-400">الشريط التعريفي الصغير أعلى العنوان</label>
              <input
                type="text"
                required
                value={form.heroEyebrowAr}
                onChange={(e) => setForm({ ...form, heroEyebrowAr: e.target.value })}
                className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs text-neutral-400">العنوان الرئيسي الكبير (H1)</label>
              <input
                type="text"
                required
                value={form.heroTitleAr}
                onChange={(e) => setForm({ ...form, heroTitleAr: e.target.value })}
                className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white font-semibold focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs text-neutral-400">الوصف أسفل العنوان الرئيسي</label>
              <textarea
                rows={3}
                required
                value={form.heroSubtitleAr}
                onChange={(e) => setForm({ ...form, heroSubtitleAr: e.target.value })}
                className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl p-3 text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs text-neutral-400">نص الزر الأساسي (الذهبي)</label>
              <input
                type="text"
                required
                value={form.heroPrimaryCtaAr}
                onChange={(e) => setForm({ ...form, heroPrimaryCtaAr: e.target.value })}
                className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-neutral-400">رابط الزر الأساسي</label>
              <input
                type="text"
                required
                dir="ltr"
                value={form.heroPrimaryCtaUrl}
                onChange={(e) => setForm({ ...form, heroPrimaryCtaUrl: e.target.value })}
                placeholder="/products"
                className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs text-neutral-400">نص الزر الثانوي</label>
              <input
                type="text"
                required
                value={form.heroSecondaryCtaAr}
                onChange={(e) => setForm({ ...form, heroSecondaryCtaAr: e.target.value })}
                className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-neutral-400">رابط الزر الثانوي</label>
              <input
                type="text"
                required
                dir="ltr"
                value={form.heroSecondaryCtaUrl}
                onChange={(e) => setForm({ ...form, heroSecondaryCtaUrl: e.target.value })}
                placeholder="/track-order"
                className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>
        </div>

        {/* Section Headings & Contact CTA */}
        <div className="border-t border-white/10 pt-5 space-y-4">
          <h3 className="text-sm font-bold text-[#D4AF37]">عناوين أقسام الصفحة الرئيسية</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
            <div className="space-y-1">
              <label className="text-xs text-neutral-400">عنوان قسم التصنيفات</label>
              <input
                type="text"
                required
                value={form.categoriesTitleAr}
                onChange={(e) => setForm({ ...form, categoriesTitleAr: e.target.value })}
                className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-neutral-400">وصف قسم التصنيفات</label>
              <input
                type="text"
                value={form.categoriesSubtitleAr}
                onChange={(e) => setForm({ ...form, categoriesSubtitleAr: e.target.value })}
                className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs text-neutral-400">عنوان قسم المنتجات المميزة</label>
              <input
                type="text"
                required
                value={form.productsTitleAr}
                onChange={(e) => setForm({ ...form, productsTitleAr: e.target.value })}
                className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-neutral-400">وصف قسم المنتجات</label>
              <input
                type="text"
                value={form.productsSubtitleAr}
                onChange={(e) => setForm({ ...form, productsSubtitleAr: e.target.value })}
                className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs text-neutral-400">عنوان صندوق التواصل أسفل الصفحة</label>
              <input
                type="text"
                required
                value={form.contactCtaTitleAr}
                onChange={(e) => setForm({ ...form, contactCtaTitleAr: e.target.value })}
                className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-neutral-400">وصف صندوق التواصل أسفل الصفحة</label>
              <input
                type="text"
                value={form.contactCtaSubtitleAr}
                onChange={(e) => setForm({ ...form, contactCtaSubtitleAr: e.target.value })}
                className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>
        </div>

        {/* Section Visibility Toggles */}
        <div className="border-t border-white/10 pt-5 space-y-3">
          <h3 className="text-sm font-bold text-[#D4AF37]">إظهار وإخفاء أقسام الصفحة الرئيسية</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {(
              [
                { key: 'showHeroSection', label: 'البانر الرئيسي (Hero)' },
                { key: 'showPromoBanners', label: 'البانرات الترويجية' },
                { key: 'showCategoriesSection', label: 'أقسام المتجر (8 أقسام)' },
                { key: 'showBestSellersSection', label: 'الأكثر مبيعاً' },
                { key: 'showNewestSection', label: 'أحدث المنتجات' },
                { key: 'showOffersSection', label: 'العروض والخصومات' },
                { key: 'showEbooksSection', label: 'الكتب الإلكترونية المميزة' },
                { key: 'showProductsSection', label: 'قسم المنتجات العام' },
                { key: 'showWhyUsSection', label: 'لماذا تختار MemoStore؟' },
                { key: 'showReviewsSection', label: 'آراء العملاء' },
                { key: 'showFaqsSection', label: 'الأسئلة الشائعة' },
                { key: 'showContactCtaSection', label: 'صندوق التواصل السفلي' },
              ] as const
            ).map((item) => {
              const checked =
                item.key === 'showBestSellersSection' ||
                item.key === 'showNewestSection' ||
                item.key === 'showOffersSection' ||
                item.key === 'showEbooksSection'
                  ? form[item.key] !== false
                  : Boolean(form[item.key]);
              return (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[#0B0B0B] border border-white/10 rounded-xl text-neutral-200 cursor-pointer hover:border-[#D4AF37]/40 transition-colors"
                >
                  <span>{item.label}</span>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => setForm({ ...form, [item.key]: e.target.checked })}
                  />
                </label>
              );
            })}
          </div>
        </div>

        {/* Section Ordering */}
        <div className="border-t border-white/10 pt-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#D4AF37]">ترتيب أقسام الصفحة الرئيسية</h3>
            <span className="text-[11px] text-neutral-400">اضغط الأسهم لتقديم أو تأخير أي قسم</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            {normalizedSectionOrder.map((key, idx) => {
              const meta = HOMEPAGE_SECTION_META.find((m) => m.key === key);
              return (
                <div
                  key={key}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-[#0B0B0B] border border-white/10 rounded-xl"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 h-6 rounded-lg bg-[#141414] border border-white/10 text-[#D4AF37] font-mono-num font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <span className="text-white font-semibold truncate">
                      {meta?.labelAr || key}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveSectionOrder(idx, -1)}
                      aria-label="تحريك للأعلى"
                      className="p-1.5 border border-white/10 rounded-lg text-neutral-300 hover:text-[#D4AF37] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === normalizedSectionOrder.length - 1}
                      onClick={() => moveSectionOrder(idx, 1)}
                      aria-label="تحريك للأسفل"
                      className="p-1.5 border border-white/10 rounded-lg text-neutral-300 hover:text-[#D4AF37] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={savingConfig}
            className="inline-flex items-center gap-2 px-6 py-3 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl hover:bg-[#E5C158] transition-colors disabled:opacity-60 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{savingConfig ? 'جاري حفظ الإعدادات...' : 'حفظ بانر وإعدادات الصفحة الرئيسية'}</span>
          </button>
        </div>
      </form>

      {/* 2. Promotional Banners Manager */}
      <div className="bg-[#141414] border border-white/10 rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Megaphone className="w-5 h-5 text-[#D4AF37] shrink-0" />
            <div>
              <h3 className="text-base font-bold text-white">البانرات الترويجية في الصفحة الرئيسية ({banners.length})</h3>
              <p className="text-xs text-neutral-400">
                أضف أو عدّل البانرات الإعلانية مع إمكانية رفع صورة خاصة لكل بانر وتحديد ترتيبه.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={openNewBanner}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl hover:bg-[#E5C158] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة بانر ترويجي</span>
          </button>
        </div>

        {bannerOpen && (
          <form onSubmit={handleSaveBanner} className="bg-[#0B0B0B] border border-[#D4AF37]/30 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-[#D4AF37]">
                {editingBannerId ? 'تعديل البانر الترويجي' : 'إضافة بانر ترويجي جديد'}
              </h4>
              <button
                type="button"
                onClick={() => setBannerOpen(false)}
                className="p-1.5 text-neutral-400 hover:text-white cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-4 space-y-2">
                <div className="aspect-[16/10] rounded-xl overflow-hidden border border-white/15 bg-[#141414]">
                  <ResilientImage
                    src={bannerPreviewSrc}
                    alt={bTitle || 'صورة البانر'}
                    logoKey="custom"
                    className="w-full h-full object-cover"
                  />
                </div>
                <label className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-white/5 border border-white/15 text-xs text-white rounded-xl hover:border-[#D4AF37] cursor-pointer">
                  <ImageIcon className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>رفع صورة للبانر</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleUploadBannerImage}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div className="space-y-1">
                  <label className="text-xs text-neutral-400">عنوان البانر</label>
                  <input
                    type="text"
                    required
                    value={bTitle}
                    onChange={(e) => setBTitle(e.target.value)}
                    placeholder="عرض خاص: خصم 25% على باقات الذكاء الاصطناعي"
                    className="w-full bg-[#141414] border border-white/15 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-neutral-400">وصف مختصر (اختياري)</label>
                  <input
                    type="text"
                    value={bSub}
                    onChange={(e) => setBSub(e.target.value)}
                    placeholder="استفد من العرض لفترة محدودة..."
                    className="w-full bg-[#141414] border border-white/15 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-neutral-400">نص الزر</label>
                  <input
                    type="text"
                    required
                    value={bCta}
                    onChange={(e) => setBCta(e.target.value)}
                    placeholder="تصفح العروض"
                    className="w-full bg-[#141414] border border-white/15 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-neutral-400">الرابط المستهدف عند الضغط</label>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={bUrl}
                    onChange={(e) => setBUrl(e.target.value)}
                    placeholder="/products?offers=true"
                    className="w-full bg-[#141414] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-neutral-400">رابط الصورة</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={bImageUrl}
                    onChange={(e) => setBImageUrl(e.target.value)}
                    className="w-full bg-[#141414] border border-white/15 rounded-xl px-3 py-2 text-xs text-white font-mono-num focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3 items-end">
                  <div className="space-y-1">
                    <label className="text-xs text-neutral-400">ترتيب الظهور</label>
                    <input
                      type="number"
                      min={0}
                      max={1000}
                      value={bSortOrder}
                      onChange={(e) => setBSortOrder(e.target.value)}
                      className="w-full bg-[#141414] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num tabular-nums"
                    />
                  </div>
                  <label className="inline-flex items-center gap-2 px-3 py-2 bg-[#141414] border border-white/15 rounded-xl text-xs text-neutral-200 cursor-pointer h-[38px]">
                    <input
                      type="checkbox"
                      checked={bIsActive}
                      onChange={(e) => setBIsActive(e.target.checked)}
                    />
                    <span>مفعّل</span>
                  </label>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setBannerOpen(false)}
                className="px-4 py-2 border border-white/15 text-xs text-neutral-300 rounded-xl cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingBanner}
                className="px-5 py-2 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl hover:bg-[#E5C158] transition-colors cursor-pointer"
              >
                {savingBanner ? 'جاري الحفظ...' : editingBannerId ? 'حفظ تعديل البانر' : 'إضافة البانر'}
              </button>
            </div>
          </form>
        )}

        {banners.length === 0 ? (
          <div className="p-8 rounded-xl bg-[#0B0B0B] border border-white/10 text-center text-xs text-neutral-400">
            لا توجد بانرات ترويجية مضافة حالياً. اضغط «إضافة بانر ترويجي» لإنشاء أول بانر.
          </div>
        ) : (
          <div className="space-y-3">
            {banners.map((b) => (
              <div
                key={b.id}
                className="p-4 rounded-xl bg-[#0B0B0B] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-20 h-14 rounded-lg overflow-hidden border border-white/10 bg-[#141414] shrink-0">
                    <ResilientImage
                      src={sanitizeImageSrc(b.imageUrl) || HERO_IMAGE_PATH}
                      alt={b.titleAr}
                      logoKey="custom"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-400">
                      <span className="text-sm font-bold text-white truncate">{b.titleAr}</span>
                      <span aria-hidden="true">·</span>
                      <span className={b.isActive ? 'text-emerald-400 font-semibold' : 'text-neutral-500'}>
                        {b.isActive ? 'ظاهر في الرئيسية' : 'مخفي'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">ترتيب {b.sortOrder}</span>
                    </div>
                    {b.subtitleAr && <p className="text-xs text-neutral-400 truncate mt-0.5">{b.subtitleAr}</p>}
                    <p className="text-[11px] text-neutral-500 font-mono-num truncate mt-0.5" dir="ltr">
                      {b.ctaTextAr} ← {b.targetUrl}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => openEditBanner(b)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#D4AF37]/40 text-xs text-[#D4AF37] rounded-lg hover:bg-[#D4AF37] hover:text-[#0B0B0B] transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>تعديل</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleBanner(b)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 border border-white/15 text-xs text-white rounded-lg hover:border-[#D4AF37] cursor-pointer"
                  >
                    {b.isActive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{b.isActive ? 'إخفاء' : 'تفعيل'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteBanner(b.id)}
                    className="p-2 text-red-400 hover:bg-red-500/10 rounded-lg cursor-pointer"
                    aria-label={`حذف ${b.titleAr}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
