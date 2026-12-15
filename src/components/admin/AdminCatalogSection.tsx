import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Check, ImagePlus, Pencil, Plus, Search, Star, Trash2, Upload, X } from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { useStore } from '../../context/StoreContext';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { compressImageToDataUrl } from '../../lib/imageUtils';
import { CATEGORY_IMAGES } from '../../lib/seedData';
import {
  clampStr,
  formatEGP,
  isLegacySubscriptionCategory,
  isLegacySubscriptionProduct,
  sanitizeImageSrc,
  STORE_SUBCATEGORIES,
  toSlug,
} from '../../lib/validation';
import type { Category, Product, ProductSpec, ProductVariant } from '../../types';
import { SCHEMA_LIMITS } from '../../types';

interface VariantFormRow {
  name: string;
  optionsText: string;
}

export function AdminCatalogSection() {
  const { allCategories, allProducts, showToast } = useStore();
  const categories = allCategories;
  const products = allProducts;
  const [subTab, setSubTab] = useState<'products' | 'categories'>('products');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  // Quick Inline Price & Stock Edit State
  const [quickEditId, setQuickEditId] = useState<string | null>(null);
  const [qOrigPrice, setQOrigPrice] = useState('');
  const [qDiscPrice, setQDiscPrice] = useState('');
  const [qCostPrice, setQCostPrice] = useState('');
  const [qStock, setQStock] = useState('');
  const [qInStock, setQInStock] = useState(true);
  const [savingQuick, setSavingQuick] = useState(false);

  // Product Form State
  const [editingProdId, setEditingProdId] = useState<string | null>(null);
  const [prodOpen, setProdOpen] = useState(false);
  const [pNameAr, setPNameAr] = useState('');
  const [pNameEn, setPNameEn] = useState('');
  const [pSlug, setPSlug] = useState('');
  const [pShortDesc, setPShortDesc] = useState('');
  const [pFullDesc, setPFullDesc] = useState('');
  const [pCategoryId, setPCategoryId] = useState('');
  const [pSubcategory, setPSubcategory] = useState('');
  const [pDuration, setPDuration] = useState('أسود مطفي · الإصدار القياسي');
  const [pOriginalPrice, setPOriginalPrice] = useState('1200');
  const [pDiscountedPrice, setPDiscountedPrice] = useState('890');
  const [pCostPrice, setPCostPrice] = useState('');
  const [pStockCount, setPStockCount] = useState('25');
  const [pInStock, setPInStock] = useState(true);
  const [pIsFeatured, setPIsFeatured] = useState(true);
  const [pIsBestSeller, setPIsBestSeller] = useState(false);
  const [pImages, setPImages] = useState<string[]>([]);
  const [newImageUrlInput, setNewImageUrlInput] = useState('');
  const [pLogoKey, setPLogoKey] = useState('electronics');
  const [pFeaturesText, setPFeaturesText] = useState('');
  const [pSpecs, setPSpecs] = useState<ProductSpec[]>([]);
  const [pVariants, setPVariants] = useState<VariantFormRow[]>([]);
  const [pDeliveryNote, setPDeliveryNote] = useState('تجهيز وشحن خلال 24 ساعة · الدفع عند الاستلام لجميع المحافظات.');

  // Category Form State
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catOpen, setCatOpen] = useState(false);
  const [cNameAr, setCNameAr] = useState('');
  const [cNameEn, setCNameEn] = useState('');
  const [cSlug, setCSlug] = useState('');
  const [cDescAr, setCDescAr] = useState('');
  const [cSubcategoriesText, setCSubcategoriesText] = useState('');
  const [cImageUrl, setCImageUrl] = useState('');
  const [cSortOrder, setCSortOrder] = useState('1');
  const [cIsActive, setCIsActive] = useState(true);

  const [saving, setSaving] = useState(false);

  const subcategorySuggestions = useMemo(() => {
    const cat = categories.find((c) => c.id === pCategoryId);
    const fromCat = Array.isArray(cat?.subcategories) ? cat.subcategories : [];
    const fromDefault = STORE_SUBCATEGORIES[pCategoryId] || [];
    return Array.from(new Set([...fromCat, ...fromDefault].map((s) => s.trim()).filter(Boolean)));
  }, [categories, pCategoryId]);

  const openNewProduct = () => {
    const visibleCats = categories.filter((c) => !isLegacySubscriptionCategory(c));
    const defaultCat = visibleCats[0]?.id || categories[0]?.id || 'electronics';
    const defaultImg = CATEGORY_IMAGES[defaultCat] || CATEGORY_IMAGES['electronics'] || '';
    setEditingProdId(null);
    setPNameAr('');
    setPNameEn('');
    setPSlug('');
    setPShortDesc('');
    setPFullDesc('');
    setPCategoryId(defaultCat);
    setPSubcategory('');
    setPDuration('أسود مطفي · الإصدار القياسي');
    setPOriginalPrice('1200');
    setPDiscountedPrice('890');
    setPCostPrice('');
    setPStockCount('25');
    setPInStock(true);
    setPIsFeatured(true);
    setPIsBestSeller(false);
    setPImages(defaultImg ? [defaultImg] : []);
    setNewImageUrlInput('');
    setPLogoKey(defaultCat);
    setPFeaturesText('منتج مفحوص ومضمون قبل الشحن\nضمان استبدال واسترجاع 14 يوماً\nالدفع عند الاستلام متاح');
    setPSpecs([{ label: 'الضمان', value: 'ضمان استبدال 14 يوماً' }]);
    setPVariants([{ name: 'اللون', optionsText: 'أسود، فضي' }]);
    setPDeliveryNote('تجهيز وشحن خلال 24 ساعة · الدفع عند الاستلام لجميع المحافظات.');
    setProdOpen(true);
  };

  const openEditProduct = (p: Product) => {
    const combinedImages: string[] = [];
    if (p.imageUrl) combinedImages.push(p.imageUrl);
    if (Array.isArray(p.images)) {
      for (const img of p.images) {
        if (img && !combinedImages.includes(img)) combinedImages.push(img);
      }
    }

    setEditingProdId(p.id);
    setPNameAr(p.nameAr);
    setPNameEn(p.nameEn);
    setPSlug(p.slug);
    setPShortDesc(p.shortDescAr);
    setPFullDesc(p.fullDescAr);
    setPCategoryId(p.categoryId);
    setPSubcategory(p.subcategory || '');
    setPDuration(p.durationLabel);
    setPOriginalPrice(String(p.originalPrice));
    setPDiscountedPrice(String(p.discountedPrice));
    setPCostPrice(p.costPrice && p.costPrice > 0 ? String(p.costPrice) : '');
    setPStockCount(String(p.stockCount));
    setPInStock(p.inStock);
    setPIsFeatured(p.isFeatured);
    setPIsBestSeller(p.isBestSeller);
    setPImages(combinedImages.slice(0, SCHEMA_LIMITS.PRODUCT_IMAGES_MAX));
    setNewImageUrlInput('');
    setPLogoKey(p.logoKey);
    setPFeaturesText(p.features.join('\n'));
    setPSpecs(Array.isArray(p.specs) ? p.specs.map((s) => ({ ...s })) : []);
    setPVariants(
      Array.isArray(p.variants)
        ? p.variants.map((v) => ({ name: v.name, optionsText: v.options.join('، ') }))
        : []
    );
    setPDeliveryNote(p.deliveryNoteAr);
    setProdOpen(true);
  };

  const handleProductImagesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const remainingSlots = SCHEMA_LIMITS.PRODUCT_IMAGES_MAX - pImages.length;
    if (remainingSlots <= 0) {
      showToast(`الحد الأقصى لصور المنتج هو ${SCHEMA_LIMITS.PRODUCT_IMAGES_MAX} صور`, 'error');
      return;
    }

    const toProcess = files.slice(0, remainingSlots);
    const uploaded: string[] = [];
    for (const file of toProcess) {
      try {
        const dataUrl = await compressImageToDataUrl(file, 800, 110000);
        uploaded.push(dataUrl);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'فشل معالجة إحدى الصور', 'error');
      }
    }

    if (uploaded.length > 0) {
      setPImages((prev) => [...prev, ...uploaded].slice(0, SCHEMA_LIMITS.PRODUCT_IMAGES_MAX));
      showToast(`تمت إضافة ${uploaded.length} صورة للمنتج`, 'success');
    }
  };

  const handleAddImageUrl = () => {
    const clean = sanitizeImageSrc(newImageUrlInput);
    if (!clean) {
      showToast('يرجى إدخال رابط صورة صالح يبدأ بـ https://', 'error');
      return;
    }
    if (pImages.length >= SCHEMA_LIMITS.PRODUCT_IMAGES_MAX) {
      showToast(`الحد الأقصى ${SCHEMA_LIMITS.PRODUCT_IMAGES_MAX} صور لكل منتج`, 'error');
      return;
    }
    if (!pImages.includes(clean)) {
      setPImages((prev) => [...prev, clean]);
    }
    setNewImageUrlInput('');
  };

  const handleSetPrimaryImage = (idx: number) => {
    setPImages((prev) => {
      if (idx <= 0 || idx >= prev.length) return prev;
      const picked = prev[idx];
      return [picked, ...prev.filter((_, i) => i !== idx)];
    });
  };

  const handleRemoveImage = (idx: number) => {
    setPImages((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleCategoryImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 900, 220000);
      setCImageUrl(dataUrl);
      showToast('تم رفع وضغط صورة القسم بنجاح', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'فشل رفع الصورة', 'error');
    }
  };

  const liveDiscountPct = useMemo(() => {
    const orig = Number(pOriginalPrice) || 0;
    const disc = Number(pDiscountedPrice) || 0;
    if (orig <= 0 || disc >= orig) return 0;
    return Math.round(((orig - disc) / orig) * 100);
  }, [pOriginalPrice, pDiscountedPrice]);

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const slug = toSlug(pSlug || pNameEn || pNameAr);
    const orig = Math.min(1000000, Math.max(1, Number(pOriginalPrice) || 1));
    const disc = Math.min(orig, Math.max(0, Number(pDiscountedPrice) || 0));
    const cost = Math.min(1000000, Math.max(0, Number(pCostPrice) || 0));
    const stock = Math.min(1000000, Math.max(0, Math.round(Number(pStockCount) || 0)));

    const features = pFeaturesText
      .split('\n')
      .map((s) => clampStr(s, 160))
      .filter(Boolean)
      .slice(0, SCHEMA_LIMITS.FEATURES_MAX);

    const specs: ProductSpec[] = pSpecs
      .map((s) => ({ label: clampStr(s.label, 80), value: clampStr(s.value, 200) }))
      .filter((s) => s.label.length >= 1 && s.value.length >= 1)
      .slice(0, SCHEMA_LIMITS.SPECS_MAX);

    const variants: ProductVariant[] = pVariants
      .map((v) => ({
        name: clampStr(v.name, 60),
        options: v.optionsText
          .split(/[،,]/)
          .map((opt) => clampStr(opt, 50))
          .filter(Boolean)
          .slice(0, 12),
      }))
      .filter((v) => v.name.length >= 1 && v.options.length > 0)
      .slice(0, SCHEMA_LIMITS.VARIANTS_MAX);

    if (!pCategoryId || !categories.some((c) => c.id === pCategoryId)) {
      showToast('يرجى اختيار قسم موجود وصالح للمنتج', 'error');
      return;
    }

    const fallbackImg = CATEGORY_IMAGES[pCategoryId] || CATEGORY_IMAGES['electronics'] || '';
    const sanitizedGallery = pImages
      .map((img) => clampStr(img, SCHEMA_LIMITS.IMAGE_URL_MAX))
      .filter(Boolean)
      .slice(0, SCHEMA_LIMITS.PRODUCT_IMAGES_MAX);
    const primaryImage = sanitizedGallery[0] || fallbackImg;
    const finalGallery = sanitizedGallery.length > 0 ? sanitizedGallery : primaryImage ? [primaryImage] : [];

    setSaving(true);
    const prodId = editingProdId || slug;
    const payload = {
      nameAr: clampStr(pNameAr, SCHEMA_LIMITS.NAME_MAX),
      nameEn: clampStr(pNameEn || slug, SCHEMA_LIMITS.NAME_MAX),
      slug,
      shortDescAr: clampStr(pShortDesc, SCHEMA_LIMITS.SHORT_DESC_MAX),
      fullDescAr: clampStr(pFullDesc || pShortDesc, SCHEMA_LIMITS.FULL_DESC_MAX),
      categoryId: pCategoryId,
      subcategory: clampStr(pSubcategory, 80),
      durationLabel: clampStr(pDuration || 'قياسي', 60),
      originalPrice: orig,
      discountedPrice: disc,
      costPrice: cost,
      stockCount: stock,
      inStock: pInStock && stock > 0 ? true : pInStock,
      isFeatured: pIsFeatured,
      isBestSeller: pIsBestSeller,
      imageUrl: clampStr(primaryImage, SCHEMA_LIMITS.IMAGE_URL_MAX),
      images: finalGallery,
      logoKey: clampStr(pLogoKey || pCategoryId, 40),
      features,
      specs,
      variants,
      deliveryNoteAr: clampStr(pDeliveryNote, 300),
      salesCount: editingProdId ? products.find((x) => x.id === editingProdId)?.salesCount || 0 : 0,
      updatedAt: serverTimestamp(),
    };

    try {
      if (editingProdId) {
        await updateDoc(doc(db, 'products', editingProdId), payload);
        showToast('تم تحديث المنتج بنجاح', 'success');
      } else {
        await setDoc(doc(db, 'products', prodId), { ...payload, createdAt: serverTimestamp() });
        showToast('تم إضافة المنتج بنجاح', 'success');
      }
      setProdOpen(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `products/${prodId}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'products', id));
      showToast('تم حذف المنتج', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${id}`);
    }
  };

  const startQuickEdit = (p: Product) => {
    setQuickEditId(p.id);
    setQOrigPrice(String(p.originalPrice));
    setQDiscPrice(String(p.discountedPrice));
    setQCostPrice(p.costPrice && p.costPrice > 0 ? String(p.costPrice) : '');
    setQStock(String(p.stockCount));
    setQInStock(p.inStock);
  };

  const saveQuickEdit = async (p: Product) => {
    const orig = Math.min(1000000, Math.max(1, Number(qOrigPrice) || 1));
    const disc = Math.min(orig, Math.max(0, Number(qDiscPrice) || 0));
    const cost = Math.min(1000000, Math.max(0, Number(qCostPrice) || 0));
    const stock = Math.min(1000000, Math.max(0, Math.round(Number(qStock) || 0)));

    setSavingQuick(true);
    try {
      await updateDoc(doc(db, 'products', p.id), {
        originalPrice: orig,
        discountedPrice: disc,
        costPrice: cost,
        stockCount: stock,
        inStock: qInStock,
        updatedAt: serverTimestamp(),
      });
      setQuickEditId(null);
      showToast('تم تحديث السعر والتكلفة والمخزون بنجاح', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `products/${p.id}`);
    } finally {
      setSavingQuick(false);
    }
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.categoryId !== categoryFilter) return false;
      if (!q) return true;
      const cat = categories.find((c) => c.id === p.categoryId);
      return (
        p.nameAr.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q) ||
        (cat?.nameAr.toLowerCase().includes(q) ?? false)
      );
    });
  }, [products, categories, searchQuery, categoryFilter]);

  const openNewCategory = () => {
    setEditingCatId(null);
    setCNameAr('');
    setCNameEn('');
    setCSlug('');
    setCDescAr('');
    setCSubcategoriesText('');
    setCImageUrl(CATEGORY_IMAGES['electronics'] || '');
    setCSortOrder(String(categories.length + 1));
    setCIsActive(true);
    setCatOpen(true);
  };

  const openEditCategory = (cat: Category) => {
    setEditingCatId(cat.id);
    setCNameAr(cat.nameAr);
    setCNameEn(cat.nameEn);
    setCSlug(cat.slug);
    setCDescAr(cat.descriptionAr);
    const existingSubs =
      Array.isArray(cat.subcategories) && cat.subcategories.length > 0
        ? cat.subcategories
        : STORE_SUBCATEGORIES[cat.id] || [];
    setCSubcategoriesText(existingSubs.join('\n'));
    setCImageUrl(cat.imageUrl);
    setCSortOrder(String(cat.sortOrder));
    setCIsActive(cat.isActive);
    setCatOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const slug = toSlug(cSlug || cNameEn || cNameAr);
    const catId = editingCatId || slug;

    const subcategories = Array.from(
      new Set(
        cSubcategoriesText
          .split(/[\n،,]/)
          .map((s) => clampStr(s, 80))
          .filter(Boolean)
      )
    ).slice(0, 20);

    setSaving(true);
    const payload = {
      id: catId,
      nameAr: clampStr(cNameAr, 80),
      nameEn: clampStr(cNameEn || slug, 80),
      slug,
      descriptionAr: clampStr(cDescAr, 300),
      imageUrl: clampStr(cImageUrl, SCHEMA_LIMITS.IMAGE_URL_MAX),
      subcategories,
      sortOrder: Math.max(0, Math.round(Number(cSortOrder) || 0)),
      isActive: cIsActive,
      updatedAt: serverTimestamp(),
    };

    try {
      if (editingCatId) {
        await updateDoc(doc(db, 'categories', editingCatId), payload);
        showToast('تم تحديث القسم', 'success');
      } else {
        await setDoc(doc(db, 'categories', catId), { ...payload, createdAt: serverTimestamp() });
        showToast('تم إضافة القسم', 'success');
      }
      setCatOpen(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `categories/${catId}`);
    } finally {
      setSaving(false);
    }
  };

  const handleMoveCategory = async (cat: Category, direction: -1 | 1) => {
    const idx = categories.findIndex((c) => c.id === cat.id);
    const targetIdx = idx + direction;
    if (idx < 0 || targetIdx < 0 || targetIdx >= categories.length) return;
    const neighbor = categories[targetIdx];
    const batch = writeBatch(db);
    batch.update(doc(db, 'categories', cat.id), {
      sortOrder: neighbor.sortOrder,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'categories', neighbor.id), {
      sortOrder: cat.sortOrder,
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
      showToast('تم تحديث ترتيب الأقسام', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `categories/${cat.id}`);
    }
  };

  const handleDeleteCategory = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'categories', id));
      showToast('تم حذف القسم', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `categories/${id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex p-1 bg-[#141414] border border-white/10 rounded-xl">
          <button
            type="button"
            onClick={() => setSubTab('products')}
            className={`px-4 py-2 text-xs font-bold rounded-lg cursor-pointer ${
              subTab === 'products' ? 'bg-[#D4AF37] text-[#0B0B0B]' : 'text-neutral-300'
            }`}
          >
            المنتجات ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('categories')}
            className={`px-4 py-2 text-xs font-bold rounded-lg cursor-pointer ${
              subTab === 'categories' ? 'bg-[#D4AF37] text-[#0B0B0B]' : 'text-neutral-300'
            }`}
          >
            الأقسام ({categories.length})
          </button>
        </div>

        <button
          type="button"
          onClick={subTab === 'products' ? openNewProduct : openNewCategory}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl hover:bg-[#E5C158] transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{subTab === 'products' ? 'إضافة منتج جديد' : 'إضافة قسم جديد'}</span>
        </button>
      </div>

      {subTab === 'products' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-8 relative">
              <Search className="w-4 h-4 text-neutral-500 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث باسم المنتج أو القسم لتعديل سعره أو مخزونه..."
                className="w-full bg-[#141414] border border-white/10 rounded-xl pr-10 pl-4 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
            <div className="md:col-span-4">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full bg-[#141414] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
              >
                <option value="all">كل الأقسام</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameAr}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="bg-[#141414] border border-white/10 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm">
                <thead className="bg-[#0F0F0F] border-b border-white/10 text-xs text-neutral-400">
                  <tr>
                    <th className="py-3.5 px-4">المنتج</th>
                    <th className="py-3.5 px-4">القسم</th>
                    <th className="py-3.5 px-4">السعر / التكلفة</th>
                    <th className="py-3.5 px-4">المخزون</th>
                    <th className="py-3.5 px-4">المبيعات</th>
                    <th className="py-3.5 px-4">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredProducts.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-xs text-neutral-400">
                        لا توجد منتجات مطابقة للبحث.
                      </td>
                    </tr>
                  ) : (
                    filteredProducts.map((p) => {
                      const cat = categories.find((c) => c.id === p.categoryId);
                      const isQuickEditing = quickEditId === p.id;
                      const discountPct =
                        p.originalPrice > p.discountedPrice
                          ? Math.round(((p.originalPrice - p.discountedPrice) / p.originalPrice) * 100)
                          : 0;
                      const imgCount = Math.max(1, Array.isArray(p.images) ? p.images.length : 1);

                      return (
                        <tr key={p.id} className="hover:bg-white/[0.02]">
                          <td className="py-3.5 px-4">
                            <span className="font-semibold text-white block">{p.nameAr}</span>
                            <span className="text-xs text-neutral-400">
                              {p.durationLabel} · {imgCount} صور
                            </span>
                            {isLegacySubscriptionProduct(p) && (
                              <span className="text-[11px] font-semibold text-amber-400 block mt-0.5">
                                [مخفي عن المتجر - اشتراك قديم]
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-neutral-300">
                            <span>{cat?.nameAr || p.categoryId}</span>
                            {p.subcategory && (
                              <span className="block text-[11px] text-[#D4AF37] mt-0.5">
                                {p.subcategory}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 tabular-nums">
                            {isQuickEditing ? (
                              <div className="flex flex-col gap-1.5 min-w-[130px]">
                                <label className="text-[10px] text-neutral-400">
                                  سعر البيع
                                  <input
                                    type="number"
                                    min={0}
                                    value={qDiscPrice}
                                    onChange={(e) => setQDiscPrice(e.target.value)}
                                    className="mt-0.5 w-full bg-[#0B0B0B] border border-[#D4AF37]/50 rounded-lg px-2 py-1 text-xs text-[#D4AF37] font-mono-num"
                                  />
                                </label>
                                <label className="text-[10px] text-neutral-400">
                                  السعر الأصلي
                                  <input
                                    type="number"
                                    min={1}
                                    value={qOrigPrice}
                                    onChange={(e) => setQOrigPrice(e.target.value)}
                                    className="mt-0.5 w-full bg-[#0B0B0B] border border-white/15 rounded-lg px-2 py-1 text-xs text-white font-mono-num"
                                  />
                                </label>
                                <label className="text-[10px] text-neutral-400">
                                  التكلفة (اختياري)
                                  <input
                                    type="number"
                                    min={0}
                                    value={qCostPrice}
                                    onChange={(e) => setQCostPrice(e.target.value)}
                                    className="mt-0.5 w-full bg-[#0B0B0B] border border-white/15 rounded-lg px-2 py-1 text-xs text-neutral-300 font-mono-num"
                                  />
                                </label>
                              </div>
                            ) : (
                              <>
                                <span className="font-bold text-[#D4AF37] block">
                                  {formatEGP(p.discountedPrice)}
                                  {discountPct > 0 ? ` (-${discountPct}%)` : ''}
                                </span>
                                {p.originalPrice > p.discountedPrice && (
                                  <span className="text-xs text-neutral-500 line-through block">
                                    {formatEGP(p.originalPrice)}
                                  </span>
                                )}
                                {p.costPrice && p.costPrice > 0 ? (
                                  <span className="text-[11px] text-neutral-400 block">
                                    التكلفة: {formatEGP(p.costPrice)}
                                  </span>
                                ) : null}
                              </>
                            )}
                          </td>
                          <td className="py-3.5 px-4 tabular-nums text-xs">
                            {isQuickEditing ? (
                              <div className="flex flex-col gap-1.5 min-w-[95px]">
                                <input
                                  type="number"
                                  min={0}
                                  value={qStock}
                                  onChange={(e) => setQStock(e.target.value)}
                                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-lg px-2 py-1 text-xs text-white font-mono-num"
                                />
                                <label className="inline-flex items-center gap-1.5 text-[11px] text-neutral-200 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={qInStock}
                                    onChange={(e) => setQInStock(e.target.checked)}
                                  />
                                  <span>متوفر</span>
                                </label>
                              </div>
                            ) : (
                              <span
                                className={
                                  !p.inStock || p.stockCount <= 0
                                    ? 'text-red-400 font-semibold'
                                    : p.stockCount <= 5
                                      ? 'text-amber-400 font-semibold'
                                      : 'text-emerald-400'
                                }
                              >
                                {p.inStock && p.stockCount > 0
                                  ? `${p.stockCount} متاح${p.stockCount <= 5 ? ' (منخفض)' : ''}`
                                  : 'غير متوفر'}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 tabular-nums text-xs text-neutral-300">{p.salesCount}</td>
                          <td className="py-3.5 px-4">
                            {isQuickEditing ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={savingQuick}
                                  onClick={() => saveQuickEdit(p)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-lg hover:bg-[#E5C158] cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>{savingQuick ? 'حفظ...' : 'حفظ'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setQuickEditId(null)}
                                  className="px-2.5 py-1.5 border border-white/15 text-xs text-neutral-300 rounded-lg hover:text-white cursor-pointer"
                                >
                                  إلغاء
                                </button>
                              </div>
                            ) : (
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => startQuickEdit(p)}
                                  className="px-2.5 py-1.5 bg-[#0B0B0B] border border-[#D4AF37]/40 text-[#D4AF37] text-xs font-semibold rounded-lg hover:bg-[#D4AF37] hover:text-[#0B0B0B] transition-colors whitespace-nowrap cursor-pointer"
                                >
                                  سعر / مخزون
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditProduct(p)}
                                  aria-label="تعديل المنتج"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-white/15 rounded-lg text-xs text-neutral-200 hover:border-[#D4AF37] hover:text-[#D4AF37] whitespace-nowrap cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                  <span>تعديل كامل</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteProduct(p.id)}
                                  aria-label="حذف"
                                  className="p-1.5 border border-white/10 rounded-lg text-neutral-400 hover:text-red-400 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map((cat, idx) => {
            const isLegacyCat = isLegacySubscriptionCategory(cat);
            const subList =
              Array.isArray(cat.subcategories) && cat.subcategories.length > 0
                ? cat.subcategories
                : STORE_SUBCATEGORIES[cat.id] || [];
            return (
              <div key={cat.id} className="bg-[#141414] border border-white/10 rounded-2xl p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-white">{cat.nameAr}</h3>
                    <p className="text-xs text-neutral-400 font-mono-num">{cat.slug}</p>
                    {isLegacyCat && (
                      <span className="text-[11px] font-semibold text-amber-400 block mt-0.5">
                        [مخفي عن المتجر - اشتراك قديم]
                      </span>
                    )}
                  </div>
                  <span className={`text-xs font-semibold ${cat.isActive ? 'text-emerald-400' : 'text-neutral-500'}`}>
                    {cat.isActive ? 'نشط' : 'مخفي'}
                  </span>
                </div>
                <p className="text-xs text-neutral-300 line-clamp-2">{cat.descriptionAr}</p>
                {subList.length > 0 && (
                  <p className="text-[11px] text-neutral-400 truncate">
                    الفروع: {subList.join(' · ')}
                  </p>
                )}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditCategory(cat)}
                      className="px-3 py-1.5 border border-white/15 text-xs text-white rounded-lg hover:border-[#D4AF37] cursor-pointer"
                    >
                      تعديل
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(cat.id)}
                      className="px-3 py-1.5 border border-red-500/30 text-xs text-red-400 rounded-lg hover:bg-red-500/10 cursor-pointer"
                    >
                      حذف
                    </button>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveCategory(cat, -1)}
                      aria-label="تحريك للأعلى"
                      className="p-1.5 border border-white/10 rounded-lg text-neutral-300 hover:text-[#D4AF37] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === categories.length - 1}
                      onClick={() => handleMoveCategory(cat, 1)}
                      aria-label="تحريك للأسفل"
                      className="p-1.5 border border-white/10 rounded-lg text-neutral-300 hover:text-[#D4AF37] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full Product Modal */}
      {prodOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveProduct}
            className="bg-[#141414] border border-white/15 rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-lg font-bold text-white">
                {editingProdId ? 'تعديل بيانات المنتج' : 'إضافة منتج جديد'}
              </h3>
              <button
                type="button"
                onClick={() => setProdOpen(false)}
                className="text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Basic Identity & Pricing */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="space-y-1">
                <label className="text-xs text-neutral-400">اسم المنتج بالعربية *</label>
                <input
                  type="text"
                  required
                  value={pNameAr}
                  onChange={(e) => setPNameAr(e.target.value)}
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-neutral-400">الاسم بالإنجليزية *</label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={pNameEn}
                  onChange={(e) => setPNameEn(e.target.value)}
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-neutral-400">الرابط (Slug)</label>
                <input
                  type="text"
                  dir="ltr"
                  value={pSlug}
                  onChange={(e) => setPSlug(e.target.value)}
                  placeholder="smart-watch-ultra-pro"
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-neutral-400">القسم *</label>
                <select
                  value={pCategoryId}
                  onChange={(e) => {
                    setPCategoryId(e.target.value);
                    setPLogoKey(e.target.value);
                  }}
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameAr}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <label className="text-xs text-neutral-400">التصنيف الفرعي (اختياري)</label>
                <input
                  type="text"
                  list="product-subcategory-list"
                  value={pSubcategory}
                  onChange={(e) => setPSubcategory(e.target.value)}
                  placeholder="مثال: ملابس رجالي / شواحن وكابلات / أدوات المطبخ"
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
                />
                <datalist id="product-subcategory-list">
                  {subcategorySuggestions.map((sub) => (
                    <option key={sub} value={sub} />
                  ))}
                </datalist>
                {subcategorySuggestions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {subcategorySuggestions.map((sub) => (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => setPSubcategory(sub)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] transition-colors cursor-pointer ${
                          pSubcategory === sub
                            ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#D4AF37]'
                            : 'bg-[#0B0B0B] border-white/10 text-neutral-300 hover:border-white/30'
                        }`}
                      >
                        {sub}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="space-y-1">
                <label className="text-xs text-neutral-400">الموديل / الإصدار الافتراضي *</label>
                <input
                  type="text"
                  required
                  value={pDuration}
                  onChange={(e) => setPDuration(e.target.value)}
                  placeholder="أسود مطفي · الإصدار القياسي"
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-neutral-400">أيقونة التصنيف</label>
                <select
                  value={pLogoKey}
                  onChange={(e) => setPLogoKey(e.target.value)}
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
                >
                  <option value="electronics">الإلكترونيات</option>
                  <option value="mobile-accessories">إكسسوارات الموبايل</option>
                  <option value="audio-smartwatches">السماعات والساعات الذكية</option>
                  <option value="home-appliances">الأجهزة المنزلية</option>
                  <option value="clothing">الملابس والأزياء</option>
                  <option value="ebooks">الكتب الإلكترونية</option>
                  <option value="offers">العروض والخصومات</option>
                  <option value="smart-electronics">إلكترونيات ذكية</option>
                  <option value="home-gadgets">أدوات منزلية</option>
                  <option value="personal-care">العناية الشخصية</option>
                  <option value="fitness-gear">الرياضة واللياقة</option>
                  <option value="car-tech">إكسسوارات السيارات</option>
                  <option value="custom">MemoStore عام</option>
                </select>
              </div>
            </div>

            {/* Pricing + Cost + Stock */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm bg-[#0B0B0B] border border-white/10 rounded-xl p-4">
              <div className="space-y-1">
                <label className="text-xs text-neutral-400">السعر الأصلي (EGP) *</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={pOriginalPrice}
                  onChange={(e) => setPOriginalPrice(e.target.value)}
                  className="w-full bg-[#141414] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num"
                />
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs text-neutral-400">سعر البيع (EGP) *</label>
                  {liveDiscountPct > 0 && (
                    <span className="text-[11px] font-bold text-[#D4AF37]">-{liveDiscountPct}%</span>
                  )}
                </div>
                <input
                  type="number"
                  min={0}
                  required
                  value={pDiscountedPrice}
                  onChange={(e) => setPDiscountedPrice(e.target.value)}
                  className="w-full bg-[#141414] border border-[#D4AF37]/40 rounded-xl px-3 py-2 text-[#D4AF37] font-mono-num font-bold"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-neutral-400">سعر التكلفة (للتقارير)</label>
                <input
                  type="number"
                  min={0}
                  value={pCostPrice}
                  onChange={(e) => setPCostPrice(e.target.value)}
                  placeholder="اختياري"
                  className="w-full bg-[#141414] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-neutral-400">الكمية بالمخزون *</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={pStockCount}
                  onChange={(e) => setPStockCount(e.target.value)}
                  className="w-full bg-[#141414] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num"
                />
              </div>
            </div>

            {/* Multi-Image Gallery */}
            <div className="bg-[#0B0B0B] border border-white/10 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#D4AF37]">
                  معرض صور المنتج ({pImages.length} / {SCHEMA_LIMITS.PRODUCT_IMAGES_MAX})
                </span>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-lg cursor-pointer hover:bg-[#E5C158]">
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>رفع صور من الجهاز</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleProductImagesUpload}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  dir="ltr"
                  value={newImageUrlInput}
                  onChange={(e) => setNewImageUrlInput(e.target.value)}
                  placeholder="أو أضف رابط صورة (https://...)"
                  className="flex-1 bg-[#141414] border border-white/15 rounded-xl px-3 py-2 text-xs text-white font-mono-num"
                />
                <button
                  type="button"
                  onClick={handleAddImageUrl}
                  className="px-3.5 py-2 border border-white/15 text-xs text-white rounded-xl hover:border-[#D4AF37] cursor-pointer"
                >
                  إضافة رابط
                </button>
              </div>

              {pImages.length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                  {pImages.map((img, idx) => (
                    <div
                      key={`${idx}-${img.slice(0, 24)}`}
                      className={`relative rounded-xl overflow-hidden border bg-[#141414] aspect-square ${
                        idx === 0 ? 'border-[#D4AF37]' : 'border-white/10'
                      }`}
                    >
                      <img src={img} alt={`صورة ${idx + 1}`} className="w-full h-full object-cover" />
                      <div className="absolute inset-x-1 bottom-1 flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => handleSetPrimaryImage(idx)}
                          title="تعيين كصورة رئيسية"
                          className={`p-1 rounded text-[10px] font-bold cursor-pointer ${
                            idx === 0 ? 'bg-[#D4AF37] text-[#0B0B0B]' : 'bg-black/75 text-white hover:text-[#D4AF37]'
                          }`}
                        >
                          <Star className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(idx)}
                          title="حذف الصورة"
                          className="p-1 rounded bg-black/75 text-red-400 hover:bg-red-500 hover:text-white cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Descriptions & Features */}
            <div className="space-y-3 text-sm">
              <div className="space-y-1">
                <label className="text-xs text-neutral-400">الوصف المختصر *</label>
                <input
                  type="text"
                  required
                  value={pShortDesc}
                  onChange={(e) => setPShortDesc(e.target.value)}
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-neutral-400">الوصف التفصيلي</label>
                <textarea
                  rows={3}
                  value={pFullDesc}
                  onChange={(e) => setPFullDesc(e.target.value)}
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl p-3 text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-neutral-400">المميزات (ميزة واحدة في كل سطر)</label>
                <textarea
                  rows={3}
                  value={pFeaturesText}
                  onChange={(e) => setPFeaturesText(e.target.value)}
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl p-3 text-white"
                />
              </div>
            </div>

            {/* Technical Specs Builder */}
            <div className="bg-[#0B0B0B] border border-white/10 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#D4AF37]">المواصفات الفنية للمنتج (Specs)</span>
                {pSpecs.length < SCHEMA_LIMITS.SPECS_MAX && (
                  <button
                    type="button"
                    onClick={() => setPSpecs((prev) => [...prev, { label: '', value: '' }])}
                    className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#D4AF37]/40 text-[#D4AF37] text-xs rounded-lg hover:bg-[#D4AF37]/10 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة مواصفة</span>
                  </button>
                )}
              </div>
              {pSpecs.length === 0 ? (
                <p className="text-xs text-neutral-500">لا توجد مواصفات فنية مضافة حالياً.</p>
              ) : (
                <div className="space-y-2">
                  {pSpecs.map((spec, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                      <input
                        type="text"
                        value={spec.label}
                        onChange={(e) =>
                          setPSpecs((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, label: e.target.value } : row))
                          )
                        }
                        placeholder="المواصفة (مثال: البطارية)"
                        className="col-span-5 bg-[#141414] border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={spec.value}
                        onChange={(e) =>
                          setPSpecs((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, value: e.target.value } : row))
                          )
                        }
                        placeholder="القيمة (مثال: 5000mAh)"
                        className="col-span-6 bg-[#141414] border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setPSpecs((prev) => prev.filter((_, i) => i !== idx))}
                        className="col-span-1 p-1.5 text-red-400 hover:bg-red-500/10 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Variants / Options Builder */}
            <div className="bg-[#0B0B0B] border border-white/10 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#D4AF37]">الخيارات المتاحة (مثل اللون / السعة / المقاس)</span>
                {pVariants.length < SCHEMA_LIMITS.VARIANTS_MAX && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setPVariants((prev) => [
                          ...prev,
                          { name: 'المقاس', optionsText: 'S، M، L، XL، XXL' },
                        ])
                      }
                      className="px-2 py-1 border border-white/15 text-neutral-300 text-[11px] rounded-lg hover:border-[#D4AF37] hover:text-[#D4AF37] cursor-pointer"
                    >
                      + مقاسات ملابس
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPVariants((prev) => [
                          ...prev,
                          { name: 'المقاس', optionsText: '40، 41، 42، 43، 44، 45' },
                        ])
                      }
                      className="px-2 py-1 border border-white/15 text-neutral-300 text-[11px] rounded-lg hover:border-[#D4AF37] hover:text-[#D4AF37] cursor-pointer"
                    >
                      + مقاسات أحذية
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPVariants((prev) => [
                          ...prev,
                          { name: 'اللون', optionsText: 'أسود، أبيض، كحلي، رمادي' },
                        ])
                      }
                      className="px-2 py-1 border border-white/15 text-neutral-300 text-[11px] rounded-lg hover:border-[#D4AF37] hover:text-[#D4AF37] cursor-pointer"
                    >
                      + ألوان أساسية
                    </button>
                    <button
                      type="button"
                      onClick={() => setPVariants((prev) => [...prev, { name: '', optionsText: '' }])}
                      className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#D4AF37]/40 text-[#D4AF37] text-xs rounded-lg hover:bg-[#D4AF37]/10 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>إضافة خيار</span>
                    </button>
                  </div>
                )}
              </div>
              {pVariants.length === 0 ? (
                <p className="text-xs text-neutral-500">لا توجد خيارات متعددة مضافة حالياً.</p>
              ) : (
                <div className="space-y-2">
                  {pVariants.map((variant, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                      <input
                        type="text"
                        value={variant.name}
                        onChange={(e) =>
                          setPVariants((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, name: e.target.value } : row))
                          )
                        }
                        placeholder="اسم الخيار (اللون)"
                        className="col-span-4 bg-[#141414] border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={variant.optionsText}
                        onChange={(e) =>
                          setPVariants((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, optionsText: e.target.value } : row))
                          )
                        }
                        placeholder="القيم مفصولة بفاصلة: أسود، فضي، ذهبي"
                        className="col-span-7 bg-[#141414] border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setPVariants((prev) => prev.filter((_, i) => i !== idx))}
                        className="col-span-1 p-1.5 text-red-400 hover:bg-red-500/10 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-1 text-sm">
              <label className="text-xs text-neutral-400">ملاحظات الشحن والتوصيل</label>
              <input
                type="text"
                required
                value={pDeliveryNote}
                onChange={(e) => setPDeliveryNote(e.target.value)}
                className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
              />
            </div>

            <div className="flex flex-wrap gap-5 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-neutral-200 cursor-pointer">
                <input type="checkbox" checked={pInStock} onChange={(e) => setPInStock(e.target.checked)} />
                <span>متوفر للبيع</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-neutral-200 cursor-pointer">
                <input type="checkbox" checked={pIsFeatured} onChange={(e) => setPIsFeatured(e.target.checked)} />
                <span>منتج مميز</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-neutral-200 cursor-pointer">
                <input type="checkbox" checked={pIsBestSeller} onChange={(e) => setPIsBestSeller(e.target.checked)} />
                <span>الأكثر مبيعاً</span>
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => setProdOpen(false)}
                className="px-4 py-2 border border-white/15 text-xs text-neutral-300 rounded-xl cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl cursor-pointer"
              >
                {saving ? 'جاري الحفظ...' : 'حفظ المنتج'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Category Modal */}
      {catOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveCategory}
            className="bg-[#141414] border border-white/15 rounded-2xl max-w-lg w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-lg font-bold text-white">
                {editingCatId ? 'تعديل القسم' : 'إضافة قسم جديد'}
              </h3>
              <button
                type="button"
                onClick={() => setCatOpen(false)}
                className="text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <input
                type="text"
                required
                value={cNameAr}
                onChange={(e) => setCNameAr(e.target.value)}
                placeholder="اسم القسم بالعربية"
                className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
              />
              <input
                type="text"
                required
                dir="ltr"
                value={cNameEn}
                onChange={(e) => setCNameEn(e.target.value)}
                placeholder="Category Name (English)"
                className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
              />
              {!editingCatId && (
                <input
                  type="text"
                  dir="ltr"
                  value={cSlug}
                  onChange={(e) => setCSlug(e.target.value)}
                  placeholder="slug-id (مثال: electronics)"
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num"
                />
              )}
              <textarea
                rows={2}
                value={cDescAr}
                onChange={(e) => setCDescAr(e.target.value)}
                placeholder="وصف القسم"
                className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl p-3 text-white"
              />
              <div className="space-y-1">
                <label className="text-xs text-neutral-400 block">
                  التصنيفات الفرعية داخل القسم (تصنيف في كل سطر — اختياري)
                </label>
                <textarea
                  rows={3}
                  value={cSubcategoriesText}
                  onChange={(e) => setCSubcategoriesText(e.target.value)}
                  placeholder={'ملابس رجالي\nملابس حريمي\nملابس أطفال\nأحذية\nحقائب وإكسسوارات'}
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl p-3 text-xs text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  min={0}
                  value={cSortOrder}
                  onChange={(e) => setCSortOrder(e.target.value)}
                  placeholder="الترتيب"
                  className="bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num"
                />
                <label className="flex items-center justify-center gap-2 border border-dashed border-white/20 rounded-xl bg-[#0B0B0B] cursor-pointer text-xs text-neutral-300">
                  <Upload className="w-4 h-4 text-[#D4AF37]" />
                  <span>صورة القسم</span>
                  <input type="file" accept="image/*" onChange={handleCategoryImageFile} className="hidden" />
                </label>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-neutral-200 cursor-pointer">
                <input type="checkbox" checked={cIsActive} onChange={(e) => setCIsActive(e.target.checked)} />
                <span>القسم نشط وظاهر للعملاء</span>
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCatOpen(false)}
                className="px-4 py-2 border border-white/15 text-xs text-neutral-300 rounded-xl cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl cursor-pointer"
              >
                {saving ? 'جاري الحفظ...' : 'حفظ القسم'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
