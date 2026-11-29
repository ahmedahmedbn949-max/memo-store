import React, { useMemo, useState } from 'react';
import { Check, Pencil, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { useStore } from '../../context/StoreContext';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { compressImageToDataUrl } from '../../lib/imageUtils';
import { CATEGORY_IMAGES } from '../../lib/seedData';
import { clampStr, formatEGP, toSlug } from '../../lib/validation';
import type { Category, Product } from '../../types';
import { SCHEMA_LIMITS } from '../../types';

export function AdminCatalogSection() {
  const { categories, products, showToast } = useStore();
  const [subTab, setSubTab] = useState<'products' | 'categories'>('products');
  const [searchQuery, setSearchQuery] = useState('');

  // Quick Inline Price & Stock Edit State
  const [quickEditId, setQuickEditId] = useState<string | null>(null);
  const [qOrigPrice, setQOrigPrice] = useState('');
  const [qDiscPrice, setQDiscPrice] = useState('');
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
  const [pDuration, setPDuration] = useState('شهر واحد');
  const [pOriginalPrice, setPOriginalPrice] = useState('1000');
  const [pDiscountedPrice, setPDiscountedPrice] = useState('750');
  const [pStockCount, setPStockCount] = useState('25');
  const [pInStock, setPInStock] = useState(true);
  const [pIsFeatured, setPIsFeatured] = useState(true);
  const [pIsBestSeller, setPIsBestSeller] = useState(false);
  const [pImageUrl, setPImageUrl] = useState('');
  const [pLogoKey, setPLogoKey] = useState('chatgpt');
  const [pFeaturesText, setPFeaturesText] = useState('');
  const [pDeliveryNote, setPDeliveryNote] = useState('يتم التفعيل خلال 15 إلى 60 دقيقة بعد تأكيد الدفع.');

  // Category Form State
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catOpen, setCatOpen] = useState(false);
  const [cNameAr, setCNameAr] = useState('');
  const [cNameEn, setCNameEn] = useState('');
  const [cSlug, setCSlug] = useState('');
  const [cDescAr, setCDescAr] = useState('');
  const [cImageUrl, setCImageUrl] = useState('');
  const [cSortOrder, setCSortOrder] = useState('1');
  const [cIsActive, setCIsActive] = useState(true);

  const [saving, setSaving] = useState(false);

  const openNewProduct = () => {
    setEditingProdId(null);
    setPNameAr('');
    setPNameEn('');
    setPSlug('');
    setPShortDesc('');
    setPFullDesc('');
    setPCategoryId(categories[0]?.id || 'ai-tools');
    setPDuration('شهر واحد');
    setPOriginalPrice('1000');
    setPDiscountedPrice('750');
    setPStockCount('25');
    setPInStock(true);
    setPIsFeatured(true);
    setPIsBestSeller(false);
    setPImageUrl(CATEGORY_IMAGES[categories[0]?.id || 'ai-tools'] || '');
    setPLogoKey('chatgpt');
    setPFeaturesText('تفعيل رسمي ومضمون\nضمان كامل طوال المدة');
    setPDeliveryNote('يتم التفعيل خلال 15 إلى 60 دقيقة بعد تأكيد الدفع.');
    setProdOpen(true);
  };

  const openEditProduct = (p: Product) => {
    setEditingProdId(p.id);
    setPNameAr(p.nameAr);
    setPNameEn(p.nameEn);
    setPSlug(p.slug);
    setPShortDesc(p.shortDescAr);
    setPFullDesc(p.fullDescAr);
    setPCategoryId(p.categoryId);
    setPDuration(p.durationLabel);
    setPOriginalPrice(String(p.originalPrice));
    setPDiscountedPrice(String(p.discountedPrice));
    setPStockCount(String(p.stockCount));
    setPInStock(p.inStock);
    setPIsFeatured(p.isFeatured);
    setPIsBestSeller(p.isBestSeller);
    setPImageUrl(p.imageUrl);
    setPLogoKey(p.logoKey);
    setPFeaturesText(p.features.join('\n'));
    setPDeliveryNote(p.deliveryNoteAr);
    setProdOpen(true);
  };

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>, target: 'product' | 'category') => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 900, 240000);
      if (target === 'product') setPImageUrl(dataUrl);
      else setCImageUrl(dataUrl);
      showToast('تم رفع وضغط الصورة بنجاح', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'فشل رفع الصورة', 'error');
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const slug = toSlug(pSlug || pNameEn || pNameAr);
    const orig = Math.max(1, Number(pOriginalPrice) || 1);
    const disc = Math.min(orig, Math.max(0, Number(pDiscountedPrice) || 0));
    const stock = Math.max(0, Math.round(Number(pStockCount) || 0));
    const features = pFeaturesText
      .split('\n')
      .map((s) => clampStr(s, 160))
      .filter(Boolean)
      .slice(0, SCHEMA_LIMITS.FEATURES_MAX);

    if (!pCategoryId || !categories.some((c) => c.id === pCategoryId)) {
      showToast('يرجى اختيار قسم موجود وصالح للمنتج', 'error');
      return;
    }

    setSaving(true);
    const prodId = editingProdId || slug;
    const payload = {
      nameAr: clampStr(pNameAr, SCHEMA_LIMITS.NAME_MAX),
      nameEn: clampStr(pNameEn || slug, SCHEMA_LIMITS.NAME_MAX),
      slug,
      shortDescAr: clampStr(pShortDesc, SCHEMA_LIMITS.SHORT_DESC_MAX),
      fullDescAr: clampStr(pFullDesc || pShortDesc, SCHEMA_LIMITS.FULL_DESC_MAX),
      categoryId: pCategoryId,
      durationLabel: clampStr(pDuration, 60),
      originalPrice: orig,
      discountedPrice: disc,
      stockCount: stock,
      inStock: pInStock,
      isFeatured: pIsFeatured,
      isBestSeller: pIsBestSeller,
      imageUrl: clampStr(pImageUrl || CATEGORY_IMAGES[pCategoryId] || '', SCHEMA_LIMITS.IMAGE_URL_MAX),
      logoKey: clampStr(pLogoKey, 40),
      features,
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
    setQStock(String(p.stockCount));
    setQInStock(p.inStock);
  };

  const saveQuickEdit = async (p: Product) => {
    const orig = Math.min(1000000, Math.max(1, Number(qOrigPrice) || 1));
    const disc = Math.min(orig, Math.max(0, Number(qDiscPrice) || 0));
    const stock = Math.min(1000000, Math.max(0, Math.round(Number(qStock) || 0)));

    setSavingQuick(true);
    try {
      await updateDoc(doc(db, 'products', p.id), {
        originalPrice: orig,
        discountedPrice: disc,
        stockCount: stock,
        inStock: qInStock,
        updatedAt: serverTimestamp(),
      });
      setQuickEditId(null);
      showToast('تم تحديث السعر والمخزون بنجاح', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `products/${p.id}`);
    } finally {
      setSavingQuick(false);
    }
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => {
      const cat = categories.find((c) => c.id === p.categoryId);
      return (
        p.nameAr.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q) ||
        (cat?.nameAr.toLowerCase().includes(q) ?? false)
      );
    });
  }, [products, categories, searchQuery]);

  const openNewCategory = () => {
    setEditingCatId(null);
    setCNameAr('');
    setCNameEn('');
    setCSlug('');
    setCDescAr('');
    setCImageUrl(CATEGORY_IMAGES['ai-tools']);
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
    setCImageUrl(cat.imageUrl);
    setCSortOrder(String(cat.sortOrder));
    setCIsActive(cat.isActive);
    setCatOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const slug = toSlug(cSlug || cNameEn || cNameAr);
    const catId = editingCatId || slug;

    setSaving(true);
    const payload = {
      id: catId,
      nameAr: clampStr(cNameAr, 80),
      nameEn: clampStr(cNameEn || slug, 80),
      slug,
      descriptionAr: clampStr(cDescAr, 300),
      imageUrl: clampStr(cImageUrl, SCHEMA_LIMITS.IMAGE_URL_MAX),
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
          <div className="relative">
            <Search className="w-4 h-4 text-neutral-500 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث باسم المنتج أو القسم لتعديل سعره أو بياناته..."
              className="w-full bg-[#141414] border border-white/10 rounded-xl pr-10 pl-4 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="bg-[#141414] border border-white/10 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm">
                <thead className="bg-[#0F0F0F] border-b border-white/10 text-xs text-neutral-400">
                  <tr>
                    <th className="py-3.5 px-4">المنتج</th>
                    <th className="py-3.5 px-4">القسم</th>
                    <th className="py-3.5 px-4">السعر</th>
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
                      return (
                        <tr key={p.id} className="hover:bg-white/[0.02]">
                          <td className="py-3.5 px-4">
                            <span className="font-semibold text-white block">{p.nameAr}</span>
                            <span className="text-xs text-neutral-400">{p.durationLabel}</span>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-neutral-300">{cat?.nameAr || p.categoryId}</td>
                          <td className="py-3.5 px-4 tabular-nums">
                            {isQuickEditing ? (
                              <div className="flex flex-col gap-1.5 min-w-[130px]">
                                <label className="text-[10px] text-neutral-400">
                                  السعر بعد الخصم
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
                              </div>
                            ) : (
                              <>
                                <span className="font-bold text-[#D4AF37] block">{formatEGP(p.discountedPrice)}</span>
                                <span className="text-xs text-neutral-500 line-through">{formatEGP(p.originalPrice)}</span>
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
                              <span className={p.inStock ? 'text-emerald-400' : 'text-red-400'}>
                                {p.inStock ? `${p.stockCount} متاح` : 'غير متوفر'}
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
                                  تعديل السعر
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditProduct(p)}
                                  aria-label="تعديل المنتج"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-white/15 rounded-lg text-xs text-neutral-200 hover:border-[#D4AF37] hover:text-[#D4AF37] whitespace-nowrap cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                  <span>تعديل</span>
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
          {categories.map((cat) => (
            <div key={cat.id} className="bg-[#141414] border border-white/10 rounded-2xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-white">{cat.nameAr}</h3>
                  <p className="text-xs text-neutral-400 font-mono-num">{cat.slug}</p>
                </div>
                <span className={`text-xs font-semibold ${cat.isActive ? 'text-emerald-400' : 'text-neutral-500'}`}>
                  {cat.isActive ? 'نشط' : 'مخفي'}
                </span>
              </div>
              <p className="text-xs text-neutral-300 line-clamp-2">{cat.descriptionAr}</p>
              <div className="flex items-center gap-2 pt-2 border-t border-white/10">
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
            </div>
          ))}
        </div>
      )}

      {/* Product Modal */}
      {prodOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveProduct}
            className="bg-[#141414] border border-white/15 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-lg font-bold text-white">
                {editingProdId ? 'تعديل المنتج' : 'إضافة منتج رقمي جديد'}
              </h3>
              <button type="button" onClick={() => setProdOpen(false)} className="text-neutral-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="space-y-1">
                <label className="text-xs text-neutral-400">الاسم بالعربية *</label>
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
                  placeholder="chatgpt-plus-1m"
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-neutral-400">القسم *</label>
                <select
                  value={pCategoryId}
                  onChange={(e) => setPCategoryId(e.target.value)}
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameAr}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-neutral-400">مدة الاشتراك *</label>
                <input
                  type="text"
                  required
                  value={pDuration}
                  onChange={(e) => setPDuration(e.target.value)}
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-neutral-400">أيقونة الخدمة</label>
                <select
                  value={pLogoKey}
                  onChange={(e) => setPLogoKey(e.target.value)}
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
                >
                  <option value="chatgpt">ChatGPT / AI</option>
                  <option value="midjourney">Midjourney</option>
                  <option value="adobe">Adobe</option>
                  <option value="canva">Canva</option>
                  <option value="microsoft">Microsoft 365</option>
                  <option value="notion">Notion</option>
                  <option value="netflix">Netflix / Streaming</option>
                  <option value="coursera">Coursera / Education</option>
                  <option value="windows">Windows / Keys</option>
                  <option value="custom">MemoStore عام</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-neutral-400">السعر الأصلي (EGP) *</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={pOriginalPrice}
                  onChange={(e) => setPOriginalPrice(e.target.value)}
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-neutral-400">السعر بعد الخصم (EGP) *</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={pDiscountedPrice}
                  onChange={(e) => setPDiscountedPrice(e.target.value)}
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-neutral-400">الكمية بالمخزون</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={pStockCount}
                  onChange={(e) => setPStockCount(e.target.value)}
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-neutral-400">رفع صورة المنتج</label>
                <label className="flex items-center justify-center gap-2 px-3 py-2 border border-dashed border-white/20 rounded-xl bg-[#0B0B0B] cursor-pointer text-xs text-neutral-300">
                  <Upload className="w-4 h-4 text-[#D4AF37]" />
                  <span>اختيار صورة من الجهاز</span>
                  <input type="file" accept="image/*" onChange={(e) => handleImageFile(e, 'product')} className="hidden" />
                </label>
              </div>
              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs text-neutral-400">الوصف المختصر *</label>
                <input
                  type="text"
                  required
                  value={pShortDesc}
                  onChange={(e) => setPShortDesc(e.target.value)}
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs text-neutral-400">الوصف الكامل</label>
                <textarea
                  rows={3}
                  value={pFullDesc}
                  onChange={(e) => setPFullDesc(e.target.value)}
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl p-3 text-white"
                />
              </div>
              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs text-neutral-400">المميزات (ميزة واحدة في كل سطر)</label>
                <textarea
                  rows={3}
                  value={pFeaturesText}
                  onChange={(e) => setPFeaturesText(e.target.value)}
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl p-3 text-white"
                />
              </div>
              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs text-neutral-400">ملاحظة التسليم والتفعيل</label>
                <input
                  type="text"
                  required
                  value={pDeliveryNote}
                  onChange={(e) => setPDeliveryNote(e.target.value)}
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div className="sm:col-span-2 flex flex-wrap gap-5 pt-2">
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
            </div>

            <div className="flex justify-end gap-3 pt-2">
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
              <button type="button" onClick={() => setCatOpen(false)} className="text-neutral-400 hover:text-white cursor-pointer">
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
                  placeholder="slug-id (مثال: cloud-storage)"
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
                  <input type="file" accept="image/*" onChange={(e) => handleImageFile(e, 'category')} className="hidden" />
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
