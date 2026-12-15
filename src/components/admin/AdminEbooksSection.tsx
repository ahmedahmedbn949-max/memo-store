import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Download,
  Eye,
  EyeOff,
  FileCheck2,
  FileText,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  collection,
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
import {
  deleteEbookWithPrivateFiles,
  downloadEbookPdf,
  uploadEbookPdf,
} from '../../lib/ebookStorage';
import { compressImageToDataUrl } from '../../lib/imageUtils';
import { clampStr, EBOOK_CATEGORIES_LIST, formatEGP, toSlug } from '../../lib/validation';
import { EBOOK_LIMITS, SCHEMA_LIMITS, type Ebook } from '../../types';

const PRESET_EBOOK_CATEGORIES = EBOOK_CATEGORIES_LIST;

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function AdminEbooksSection() {
  const { user, isAdmin, showToast } = useStore();
  const [ebooks, setEbooks] = useState<Ebook[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBookId, setEditingBookId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [author, setAuthor] = useState('');
  const [categorySelect, setCategorySelect] = useState<string>(PRESET_EBOOK_CATEGORIES[0]);
  const [customCategory, setCustomCategory] = useState('');
  const [pageCount, setPageCount] = useState('');
  const [price, setPrice] = useState('190');
  const [discountPrice, setDiscountPrice] = useState('');
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [selectedPdfFile, setSelectedPdfFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [saving, setSaving] = useState(false);

  // Row action indicators
  const [uploadingBookId, setUploadingBookId] = useState<string | null>(null);
  const [downloadingBookId, setDownloadingBookId] = useState<string | null>(null);
  const [togglingBookId, setTogglingBookId] = useState<string | null>(null);
  const [deletingBookId, setDeletingBookId] = useState<string | null>(null);

  useEffect(() => {
    if (!user || !isAdmin) {
      setEbooks([]);
      setLoading(false);
      return;
    }

    const q = query(collection(db, 'ebooks'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setEbooks(snap.docs.map((d) => ({ ...(d.data() as Omit<Ebook, 'id'>), id: d.id })));
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'ebooks');
      }
    );
    return () => unsub();
  }, [user, isAdmin]);

  const editingBook = useMemo(
    () => (editingBookId ? ebooks.find((b) => b.id === editingBookId) || null : null),
    [editingBookId, ebooks]
  );

  const openNewBook = () => {
    setEditingBookId(null);
    setTitle('');
    setDescription('');
    setAuthor('');
    setCategorySelect(PRESET_EBOOK_CATEGORIES[0]);
    setCustomCategory('');
    setPageCount('');
    setPrice('190');
    setDiscountPrice('');
    setCoverImageUrl('');
    setIsPublished(true);
    setSelectedPdfFile(null);
    setUploadProgress(0);
    setModalOpen(true);
  };

  const openEditBook = (book: Ebook) => {
    setEditingBookId(book.id);
    setTitle(book.title);
    setDescription(book.description);
    setAuthor(book.author);
    const isPreset = PRESET_EBOOK_CATEGORIES.includes(book.category);
    if (isPreset) {
      setCategorySelect(book.category);
      setCustomCategory('');
    } else {
      setCategorySelect('__custom__');
      setCustomCategory(book.category);
    }
    setPageCount(typeof book.pageCount === 'number' && book.pageCount > 0 ? String(book.pageCount) : '');
    setPrice(String(book.price));
    setDiscountPrice(
      typeof book.discountPrice === 'number' && book.discountPrice < book.price
        ? String(book.discountPrice)
        : ''
    );
    setCoverImageUrl(book.coverImageUrl);
    setIsPublished(book.isPublished);
    setSelectedPdfFile(null);
    setUploadProgress(0);
    setModalOpen(true);
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 900, 240000);
      setCoverImageUrl(dataUrl);
      showToast('تم رفع وضغط صورة الغلاف بنجاح', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'فشل رفع صورة الغلاف', 'error');
    }
  };

  const handleSaveBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const cleanTitle = clampStr(title, SCHEMA_LIMITS.NAME_MAX);
    const cleanDescription = clampStr(description, SCHEMA_LIMITS.FULL_DESC_MAX);
    const cleanAuthor = clampStr(author, 100);
    const resolvedCategory =
      categorySelect === '__custom__' ? clampStr(customCategory, 80) : categorySelect;
    const numericPrice = Math.min(1000000, Math.max(0, Number(price) || 0));
    const trimmedDiscount = discountPrice.trim();
    const parsedDiscount =
      trimmedDiscount === '' ? numericPrice : Math.max(0, Number(trimmedDiscount) || 0);
    const parsedPageCount =
      pageCount.trim() === ''
        ? 0
        : Math.min(10000, Math.max(0, Math.round(Number(pageCount) || 0)));

    if (cleanTitle.length < 2) {
      showToast('يجب أن يكون اسم الكتاب حرفين على الأقل', 'error');
      return;
    }
    if (cleanDescription.length < 2) {
      showToast('يرجى إدخال وصف الكتاب', 'error');
      return;
    }
    if (cleanAuthor.length < 2) {
      showToast('يرجى إدخال اسم المؤلف', 'error');
      return;
    }
    if (resolvedCategory.length < 2) {
      showToast('يرجى اختيار أو كتابة تصنيف الكتاب', 'error');
      return;
    }
    if (parsedDiscount > numericPrice) {
      showToast('يجب أن يكون سعر الخصم مساوياً للسعر الأصلي أو أقل منه', 'error');
      return;
    }

    if (selectedPdfFile) {
      const isPdf =
        selectedPdfFile.type === 'application/pdf' ||
        selectedPdfFile.name.toLowerCase().endsWith('.pdf');
      if (!isPdf) {
        showToast('يرجى اختيار ملف بصيغة PDF فقط', 'error');
        return;
      }
      if (selectedPdfFile.size > EBOOK_LIMITS.PDF_STORAGE_MAX_BYTES) {
        showToast('الحد الأقصى لحجم ملف PDF هو 50 ميجابايت', 'error');
        return;
      }
    }

    setSaving(true);
    const slugBase = toSlug(cleanTitle);
    const bookId =
      editingBookId ||
      (slugBase.length >= 2
        ? `${slugBase.slice(0, 60)}-${Date.now().toString(36)}`
        : `ebook-${Date.now().toString(36)}`);

    const payload = {
      title: cleanTitle,
      description: cleanDescription,
      author: cleanAuthor,
      category: resolvedCategory,
      pageCount: parsedPageCount,
      price: numericPrice,
      discountPrice: parsedDiscount,
      coverImageUrl: clampStr(coverImageUrl, SCHEMA_LIMITS.IMAGE_URL_MAX),
      isPublished,
      hasPdf: editingBook ? editingBook.hasPdf : false,
      pdfFileName: editingBook ? editingBook.pdfFileName : '',
      pdfFileSizeBytes: editingBook ? editingBook.pdfFileSizeBytes : 0,
      updatedAt: serverTimestamp(),
    };

    try {
      if (editingBookId) {
        await updateDoc(doc(db, 'ebooks', editingBookId), payload);
      } else {
        await setDoc(doc(db, 'ebooks', bookId), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }

      if (selectedPdfFile) {
        try {
          const uploadRes = await uploadEbookPdf(
            bookId,
            selectedPdfFile,
            user.uid,
            setUploadProgress
          );
          showToast(
            `تم حفظ الكتاب ورفع ملف PDF (${formatFileSize(uploadRes.fileSizeBytes)}) بنجاح`,
            'success'
          );
        } catch (pdfErr) {
          showToast(
            pdfErr instanceof Error
              ? `تم حفظ الكتاب، لكن تعذر رفع ملف PDF: ${pdfErr.message}`
              : 'تم حفظ الكتاب لكن تعذر رفع ملف PDF',
            'error'
          );
          setSaving(false);
          return;
        }
      } else {
        showToast(
          editingBookId ? 'تم تحديث بيانات الكتاب بنجاح' : 'تمت إضافة الكتاب الإلكتروني بنجاح',
          'success'
        );
      }

      setModalOpen(false);
      setSelectedPdfFile(null);
      setUploadProgress(0);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `ebooks/${bookId}`);
    } finally {
      setSaving(false);
    }
  };

  const handleInlinePdfUpload = async (
    book: Ebook,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !user) return;
    setUploadingBookId(book.id);
    try {
      const res = await uploadEbookPdf(book.id, file, user.uid);
      showToast(
        `تم رفع ملف PDF لكتاب "${book.title}" (${formatFileSize(res.fileSizeBytes)})`,
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر رفع ملف PDF', 'error');
    } finally {
      setUploadingBookId(null);
    }
  };

  const handleTogglePublish = async (book: Ebook) => {
    setTogglingBookId(book.id);
    try {
      await updateDoc(doc(db, 'ebooks', book.id), {
        isPublished: !book.isPublished,
        updatedAt: serverTimestamp(),
      });
      showToast(
        !book.isPublished ? `تم نشر كتاب "${book.title}"` : `تم إلغاء نشر كتاب "${book.title}"`,
        'success'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `ebooks/${book.id}`);
    } finally {
      setTogglingBookId(null);
    }
  };

  const handleDownloadPreview = async (book: Ebook) => {
    setDownloadingBookId(book.id);
    try {
      await downloadEbookPdf(book.id, book.pdfFileName || `${book.id}.pdf`);
      showToast(`بدأ تحميل "${book.pdfFileName || book.title}"`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تحميل ملف PDF', 'error');
    } finally {
      setDownloadingBookId(null);
    }
  };

  const handleDeleteBook = async (book: Ebook) => {
    setDeletingBookId(book.id);
    try {
      await deleteEbookWithPrivateFiles(book.id);
      showToast(`تم حذف كتاب "${book.title}"`, 'info');
    } catch {
      // handled via handleFirestoreError
    } finally {
      setDeletingBookId(null);
    }
  };

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return ebooks;
    return ebooks.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q)
    );
  }, [ebooks, searchQuery]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <BookOpen className="w-5 h-5 text-[#D4AF37]" />
          <div>
            <h2 className="text-lg font-bold text-white">إدارة الكتب الإلكترونية ({ebooks.length})</h2>
            <p className="text-xs text-neutral-400">
              إضافة وتعديل وحذف الكتب الإلكترونية ورفع الغلاف وملفات PDF بشكل منفصل عن المنتجات.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openNewBook}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl hover:bg-[#E5C158] transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة كتاب إلكتروني جديد</span>
        </button>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-neutral-500 absolute right-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="ابحث باسم الكتاب أو المؤلف أو التصنيف..."
          className="w-full bg-[#141414] border border-white/10 rounded-xl pr-10 pl-4 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#D4AF37]"
        />
      </div>

      <div className="bg-[#141414] border border-white/10 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-[#0F0F0F] border-b border-white/10 text-xs text-neutral-400">
              <tr>
                <th className="py-3.5 px-4">الكتاب</th>
                <th className="py-3.5 px-4">التصنيف</th>
                <th className="py-3.5 px-4">السعر</th>
                <th className="py-3.5 px-4">حالة النشر</th>
                <th className="py-3.5 px-4">ملف PDF</th>
                <th className="py-3.5 px-4">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-neutral-400">
                    جاري تحميل الكتب الإلكترونية...
                  </td>
                </tr>
              ) : filteredBooks.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-neutral-400">
                    لا توجد كتب إلكترونية حالياً. اضغط على &quot;إضافة كتاب إلكتروني جديد&quot; للبدء.
                  </td>
                </tr>
              ) : (
                filteredBooks.map((book) => {
                  const isUploading = uploadingBookId === book.id;
                  const isDownloading = downloadingBookId === book.id;
                  const isToggling = togglingBookId === book.id;
                  const isDeleting = deletingBookId === book.id;

                  return (
                    <tr key={book.id} className="hover:bg-white/[0.02]">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3 min-w-[210px]">
                          <div className="w-10 h-14 rounded-lg overflow-hidden bg-[#0B0B0B] border border-white/10 shrink-0 flex items-center justify-center">
                            {book.coverImageUrl ? (
                              <img
                                src={book.coverImageUrl}
                                alt={book.title}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <BookOpen className="w-4 h-4 text-[#D4AF37]/60" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <span className="font-semibold text-white block line-clamp-1">
                              {book.title}
                            </span>
                            <span className="text-xs text-neutral-400 block truncate">
                              {book.author}
                              {typeof book.pageCount === 'number' && book.pageCount > 0
                                ? ` · ${book.pageCount} صفحة`
                                : ''}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-xs text-neutral-300 whitespace-nowrap">
                        {book.category}
                      </td>

                      <td className="py-3.5 px-4 tabular-nums whitespace-nowrap">
                        {typeof book.discountPrice === 'number' && book.discountPrice < book.price ? (
                          <div className="space-y-0.5">
                            <span className="block font-bold text-[#D4AF37]">
                              {formatEGP(book.discountPrice)}
                            </span>
                            <span className="block text-[11px] text-neutral-500 line-through">
                              {formatEGP(book.price)}
                            </span>
                          </div>
                        ) : (
                          <span className="font-bold text-[#D4AF37]">{formatEGP(book.price)}</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                        <button
                          type="button"
                          disabled={isToggling}
                          onClick={() => handleTogglePublish(book)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                            book.isPublished
                              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                              : 'border-white/15 bg-[#0B0B0B] text-neutral-400 hover:text-white'
                          }`}
                        >
                          {book.isPublished ? (
                            <>
                              <Eye className="w-3.5 h-3.5" />
                              <span>منشور</span>
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3.5 h-3.5" />
                              <span>غير منشور</span>
                            </>
                          )}
                        </button>
                      </td>

                      <td className="py-3.5 px-4 text-xs">
                        {book.hasPdf ? (
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                              <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
                              <span className="max-w-[140px] truncate" dir="ltr">
                                {book.pdfFileName || 'PDF'}
                              </span>
                            </span>
                            <div className="flex items-center gap-2 text-[11px] text-neutral-500">
                              <span className="font-mono-num" dir="ltr">
                                {formatFileSize(book.pdfFileSizeBytes)}
                              </span>
                              <button
                                type="button"
                                disabled={isDownloading}
                                onClick={() => handleDownloadPreview(book)}
                                className="inline-flex items-center gap-1 text-[#D4AF37] hover:underline cursor-pointer disabled:opacity-60"
                              >
                                <Download className="w-3 h-3" />
                                <span>{isDownloading ? 'جاري...' : 'تنزيل'}</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-amber-400">
                            <FileText className="w-3.5 h-3.5 shrink-0" />
                            <span>غير مرفوع</span>
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <label className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-white/15 rounded-lg text-xs text-neutral-200 hover:border-[#D4AF37] hover:text-[#D4AF37] whitespace-nowrap cursor-pointer">
                            <Upload className="w-3.5 h-3.5" />
                            <span>{isUploading ? 'جاري الرفع...' : 'رفع PDF'}</span>
                            <input
                              type="file"
                              accept="application/pdf,.pdf"
                              disabled={isUploading}
                              onChange={(e) => handleInlinePdfUpload(book, e)}
                              className="hidden"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => openEditBook(book)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-white/15 rounded-lg text-xs text-neutral-200 hover:border-[#D4AF37] hover:text-[#D4AF37] whitespace-nowrap cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>تعديل</span>
                          </button>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => handleDeleteBook(book)}
                            aria-label="حذف الكتاب"
                            className="p-1.5 border border-white/10 rounded-lg text-neutral-400 hover:text-red-400 cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveBook}
            className="bg-[#141414] border border-white/15 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[#D4AF37]" />
                <h3 className="text-lg font-bold text-white">
                  {editingBookId ? 'تعديل بيانات الكتاب الإلكتروني' : 'إضافة كتاب إلكتروني جديد'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs text-neutral-400">اسم الكتاب *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: الدليل الشامل للذكاء الاصطناعي في الأعمال"
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
                />
              </div>

              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs text-neutral-400">اسم المؤلف *</label>
                <input
                  type="text"
                  required
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="اسم المؤلف"
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs text-neutral-400">السعر الأصلي (EGP) *</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs text-neutral-400">سعر الخصم (اختياري)</label>
                <input
                  type="number"
                  min={0}
                  value={discountPrice}
                  onChange={(e) => setDiscountPrice(e.target.value)}
                  placeholder="اتركه فارغاً بدون خصم"
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs text-neutral-400">عدد الصفحات (اختياري)</label>
                <input
                  type="number"
                  min={0}
                  max={10000}
                  value={pageCount}
                  onChange={(e) => setPageCount(e.target.value)}
                  placeholder="مثال: 145"
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white font-mono-num"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs text-neutral-400">التصنيف *</label>
                <select
                  value={categorySelect}
                  onChange={(e) => setCategorySelect(e.target.value)}
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
                >
                  {PRESET_EBOOK_CATEGORIES.map((catName) => (
                    <option key={catName} value={catName}>
                      {catName}
                    </option>
                  ))}
                  <option value="__custom__">تصنيف مخصص...</option>
                </select>
              </div>

              {categorySelect === '__custom__' && (
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs text-neutral-400">اكتب التصنيف المخصص *</label>
                  <input
                    type="text"
                    required
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    placeholder="مثال: الأمن السيبراني"
                    className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-white"
                  />
                </div>
              )}

              {/* Cover Image Upload */}
              <div className="space-y-1">
                <label className="text-xs text-neutral-400">صورة غلاف الكتاب</label>
                <label className="flex items-center justify-center gap-2 px-3 py-2.5 border border-dashed border-white/20 rounded-xl bg-[#0B0B0B] cursor-pointer text-xs text-neutral-300 hover:border-[#D4AF37]">
                  <Upload className="w-4 h-4 text-[#D4AF37]" />
                  <span>{coverImageUrl ? 'تغيير صورة الغلاف' : 'رفع صورة الغلاف'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleCoverUpload}
                    className="hidden"
                  />
                </label>
              </div>

              {/* PDF Upload */}
              <div className="space-y-1">
                <label className="text-xs text-neutral-400">ملف الكتاب (PDF)</label>
                <label className="flex items-center justify-center gap-2 px-3 py-2.5 border border-dashed border-[#D4AF37]/40 rounded-xl bg-[#0B0B0B] cursor-pointer text-xs text-[#D4AF37] hover:bg-[#D4AF37]/10">
                  <FileText className="w-4 h-4 shrink-0" />
                  <span className="truncate max-w-[200px]">
                    {selectedPdfFile
                      ? selectedPdfFile.name
                      : editingBook?.hasPdf
                      ? `استبدال: ${editingBook.pdfFileName}`
                      : 'اختيار ملف PDF للرفع'}
                  </span>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={(e) => setSelectedPdfFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
              </div>

              {coverImageUrl && (
                <div className="sm:col-span-2 flex items-center gap-3 p-3 rounded-xl bg-[#0B0B0B] border border-white/10">
                  <img
                    src={coverImageUrl}
                    alt="معاينة الغلاف"
                    className="w-12 h-16 rounded-lg object-cover border border-white/10 shrink-0"
                  />
                  <div className="text-xs text-neutral-400 space-y-1">
                    <span className="text-neutral-200 font-semibold block">معاينة غلاف الكتاب</span>
                    <button
                      type="button"
                      onClick={() => setCoverImageUrl('')}
                      className="text-red-400 hover:underline cursor-pointer"
                    >
                      إزالة الصورة
                    </button>
                  </div>
                </div>
              )}

              {uploadProgress > 0 && uploadProgress < 100 && (
                <div className="sm:col-span-2 space-y-1">
                  <div className="flex justify-between text-xs text-[#D4AF37]">
                    <span>جاري رفع ملف PDF...</span>
                    <span className="tabular-nums">{uploadProgress}%</span>
                  </div>
                  <div className="h-1.5 bg-[#0B0B0B] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#D4AF37] transition-all duration-200"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs text-neutral-400">وصف الكتاب *</label>
                <textarea
                  rows={4}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="اكتب نبذة واضحة عن محتوى الكتاب والمحاور التي يغطيها..."
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl p-3 text-white"
                />
              </div>

              <div className="sm:col-span-2 pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-neutral-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPublished}
                    onChange={(e) => setIsPublished(e.target.checked)}
                  />
                  <span>نشر الكتاب (متاح)</span>
                </label>
              </div>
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
                className="px-6 py-2 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl cursor-pointer disabled:opacity-60"
              >
                {saving ? 'جاري الحفظ...' : 'حفظ الكتاب'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
