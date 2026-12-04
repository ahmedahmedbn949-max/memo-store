import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { deleteObject, getBlob, ref, uploadBytesResumable } from 'firebase/storage';
import {
  db,
  getArabicFirestoreErrorMessage,
  handleFirestoreError,
  logFirestoreError,
  OperationType,
  storage,
} from '../firebase';
import { EBOOK_LIMITS, type EbookPrivateFile } from '../types';

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...sub);
  }
  return btoa(binary);
}

function base64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const len = binary.length;
  const buffer = new ArrayBuffer(len);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function sanitizePdfFileName(rawName: string, ebookId: string): string {
  const base = (rawName || `${ebookId}.pdf`)
    .trim()
    .replace(/[^\w.\-\u0600-\u06FF ]+/g, '_')
    .slice(0, 150);
  return base.toLowerCase().endsWith('.pdf') ? base : `${base}.pdf`;
}

async function tryFirebaseStorageUpload(
  ebookId: string,
  file: File,
  safeName: string,
  onProgress?: (pct: number) => void
): Promise<string | null> {
  const storagePath = `ebooks-files/${ebookId}/${Date.now()}-${safeName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const storageRef = ref(storage, storagePath);

  try {
    await new Promise<void>((resolve, reject) => {
      const task = uploadBytesResumable(storageRef, file, {
        contentType: 'application/pdf',
        customMetadata: { ebookId },
      });

      const timer = setTimeout(() => {
        try {
          task.cancel();
        } catch {
          // ignore
        }
        reject(new Error('storage/timeout'));
      }, 6500);

      task.on(
        'state_changed',
        (snap) => {
          if (snap.totalBytes > 0 && onProgress) {
            onProgress(Math.min(90, Math.round((snap.bytesTransferred / snap.totalBytes) * 85)));
          }
        },
        (err) => {
          clearTimeout(timer);
          reject(err);
        },
        () => {
          clearTimeout(timer);
          resolve();
        }
      );
    });
    return storagePath;
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code || '').toLowerCase()
        : '';

    const isMissingBucketOrUnavailable =
      code.includes('storage/unknown') ||
      code.includes('storage/bucket-not-found') ||
      code.includes('storage/retry-limit-exceeded') ||
      code.includes('storage/canceled') ||
      msg.includes('404') ||
      msg.includes('not found') ||
      msg.includes('timeout') ||
      msg.includes('retry-limit');

    if (isMissingBucketOrUnavailable) {
      return null;
    }
    throw err;
  }
}

export async function uploadEbookPdf(
  ebookId: string,
  file: File,
  adminUid: string,
  onProgress?: (pct: number) => void
): Promise<{ backend: 'firebase_storage' | 'firestore_vault'; fileName: string; fileSizeBytes: number }> {
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  if (!isPdf) {
    throw new Error('يرجى اختيار ملف بصيغة PDF صالحة فقط.');
  }
  if (file.size <= 0) {
    throw new Error('ملف PDF فارغ ولا يمكن رفعه.');
  }
  if (file.size > EBOOK_LIMITS.PDF_STORAGE_MAX_BYTES) {
    throw new Error('الحد الأقصى لحجم ملف PDF هو 50 ميجابايت.');
  }

  const safeName = sanitizePdfFileName(file.name, ebookId);
  onProgress?.(5);

  const privateDocRef = doc(db, 'ebooks', ebookId, 'private', 'file');
  let existingPrivate: EbookPrivateFile | null = null;
  try {
    const snap = await getDocFromServer(privateDocRef);
    if (snap.exists()) existingPrivate = snap.data() as EbookPrivateFile;
  } catch {
    // ignore if new
  }

  // Try Firebase Storage first
  const uploadedStoragePath = await tryFirebaseStorageUpload(ebookId, file, safeName, onProgress);

  if (uploadedStoragePath) {
    // Cleanup any old Firestore Vault chunks if switching backend
    await deleteAllVaultChunks(ebookId);

    const payload: EbookPrivateFile = {
      ebookId,
      storageBackend: 'firebase_storage',
      storagePath: uploadedStoragePath,
      fileName: safeName,
      mimeType: 'application/pdf',
      fileSizeBytes: file.size,
      chunkCount: 0,
      uploadedByUid: adminUid,
      createdAt: existingPrivate?.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(privateDocRef, payload);
    await updateDoc(doc(db, 'ebooks', ebookId), {
      hasPdf: true,
      pdfFileName: safeName,
      pdfFileSizeBytes: file.size,
      updatedAt: serverTimestamp(),
    });
    onProgress?.(100);
    return { backend: 'firebase_storage', fileName: safeName, fileSizeBytes: file.size };
  }

  // Fallback: Protected Firestore Private Vault (strictly gated by buyer entitlement rules)
  if (file.size > EBOOK_LIMITS.PDF_VAULT_MAX_BYTES) {
    throw new Error(
      'خدمة Firebase Storage غير مفعّلة في المشروع حالياً، والحد الأقصى للخزنة المحمية البديلة هو 8 ميجابايت. يرجى ضغط ملف PDF إلى أقل من 8MB أو تفعيل Storage في Firebase Console.'
    );
  }

  onProgress?.(20);
  const buffer = await file.arrayBuffer();
  const base64 = arrayBufferToBase64(buffer);
  const chunkCharSize = EBOOK_LIMITS.VAULT_CHUNK_CHAR_SIZE;
  const chunks: string[] = [];
  for (let i = 0; i < base64.length; i += chunkCharSize) {
    chunks.push(base64.slice(i, i + chunkCharSize));
  }

  if (chunks.length > 40) {
    throw new Error('حجم ملف PDF يتجاوز الحد المسموح لتخزين الخزنة المحمية.');
  }

  await deleteAllVaultChunks(ebookId);

  // Write chunks in small batches (5 chunks per batch to stay well within Firestore payload limits)
  const batchLimit = 5;
  for (let start = 0; start < chunks.length; start += batchLimit) {
    const batch = writeBatch(db);
    const slice = chunks.slice(start, start + batchLimit);
    slice.forEach((dataBase64, offset) => {
      const idx = start + offset;
      const chunkRef = doc(db, 'ebooks', ebookId, 'private', 'file', 'chunks', `chunk-${idx}`);
      batch.set(chunkRef, {
        ebookId,
        chunkIndex: idx,
        dataBase64,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
    const pct = 25 + Math.round(((start + slice.length) / Math.max(1, chunks.length)) * 65);
    onProgress?.(Math.min(92, pct));
  }

  const vaultPayload: EbookPrivateFile = {
    ebookId,
    storageBackend: 'firestore_vault',
    storagePath: '',
    fileName: safeName,
    mimeType: 'application/pdf',
    fileSizeBytes: file.size,
    chunkCount: chunks.length,
    uploadedByUid: adminUid,
    createdAt: existingPrivate?.createdAt || serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(privateDocRef, vaultPayload);
    await updateDoc(doc(db, 'ebooks', ebookId), {
      hasPdf: true,
      pdfFileName: safeName,
      pdfFileSizeBytes: file.size,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `ebooks/${ebookId}/private/file`);
  }

  onProgress?.(100);
  return { backend: 'firestore_vault', fileName: safeName, fileSizeBytes: file.size };
}

export async function deleteAllVaultChunks(ebookId: string): Promise<void> {
  try {
    const snap = await getDocs(collection(db, 'ebooks', ebookId, 'private', 'file', 'chunks'));
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch {
    // ignore if no chunks exist
  }
}

export async function deleteEbookWithPrivateFiles(ebookId: string): Promise<void> {
  try {
    const privateRef = doc(db, 'ebooks', ebookId, 'private', 'file');
    const snap = await getDocFromServer(privateRef).catch(() => null);
    if (snap && snap.exists()) {
      const data = snap.data() as EbookPrivateFile;
      if (data.storageBackend === 'firebase_storage' && data.storagePath) {
        await deleteObject(ref(storage, data.storagePath)).catch(() => {});
      }
      await deleteAllVaultChunks(ebookId);
      await deleteDoc(privateRef).catch(() => {});
    }
    await deleteDoc(doc(db, 'ebooks', ebookId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `ebooks/${ebookId}`);
  }
}

function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export async function downloadEbookPdf(
  ebookId: string,
  fallbackFileName = 'memostore-ebook.pdf',
  onProgress?: (pct: number) => void
): Promise<void> {
  onProgress?.(10);
  let privateSnap;
  try {
    privateSnap = await getDocFromServer(doc(db, 'ebooks', ebookId, 'private', 'file'));
  } catch (err) {
    logFirestoreError(err, OperationType.GET, `ebooks/${ebookId}/private/file`);
    throw new Error(
      getArabicFirestoreErrorMessage(
        err,
        'غير مصرح لك بتحميل هذا الكتاب. يرجى إتمام الشراء وتأكيد الدفع أولاً.'
      )
    );
  }

  if (!privateSnap.exists()) {
    throw new Error('ملف PDF الخاص بهذا الكتاب غير مرفوع بعد. يرجى التواصل مع الدعم.');
  }

  const meta = privateSnap.data() as EbookPrivateFile;
  const targetName = meta.fileName || fallbackFileName;
  onProgress?.(35);

  if (meta.storageBackend === 'firebase_storage' && meta.storagePath) {
    const fileRef = ref(storage, meta.storagePath);
    const blob = await getBlob(fileRef);
    onProgress?.(95);
    triggerBlobDownload(blob, targetName);
    onProgress?.(100);
    return;
  }

  // Protected Firestore Vault download
  let chunksSnap;
  try {
    chunksSnap = await getDocs(collection(db, 'ebooks', ebookId, 'private', 'file', 'chunks'));
  } catch (err) {
    logFirestoreError(err, OperationType.LIST, `ebooks/${ebookId}/private/file/chunks`);
    throw new Error('تعذر تحميل أجزاء الملف. تأكد من صلاحية الشراء وحاول مرة أخرى.');
  }

  if (chunksSnap.empty) {
    throw new Error('محتوى الملف غير موجود. يرجى مراجعة الإدارة.');
  }

  onProgress?.(70);
  const sortedChunks = chunksSnap.docs
    .map((d) => d.data() as { chunkIndex: number; dataBase64: string })
    .sort((a, b) => a.chunkIndex - b.chunkIndex);

  const combinedBase64 = sortedChunks.map((c) => c.dataBase64).join('');
  const bytes = base64ToUint8Array(combinedBase64);
  const blob = new Blob([bytes], { type: 'application/pdf' });
  onProgress?.(95);
  triggerBlobDownload(blob, targetName);
  onProgress?.(100);
}

