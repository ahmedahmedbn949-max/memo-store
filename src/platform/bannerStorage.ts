import { deleteObject, getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { storage } from '../firebase';

const MAX_RAW_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_FALLBACK_DATA_URL_CHARS = 240000;

async function compressBannerImageToDataUrl(
  file: File,
  maxDimension: number,
  maxChars = MAX_FALLBACK_DATA_URL_CHARS
): Promise<string> {
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('تعذر قراءة ملف الصورة.'));
      el.src = bitmapUrl;
    });

    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;

    if (width > maxDimension || height > maxDimension) {
      const ratio = Math.min(maxDimension / width, maxDimension / height);
      width = Math.max(1, Math.round(width * ratio));
      height = Math.max(1, Math.round(height * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('تعذر معالجة الصورة.');

    ctx.fillStyle = '#F7F8FF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    let quality = 0.84;
    let dataUrl = canvas.toDataURL('image/jpeg', quality);
    while (dataUrl.length > maxChars && quality > 0.34) {
      quality -= 0.1;
      dataUrl = canvas.toDataURL('image/jpeg', quality);
    }

    if (dataUrl.length > 290000) {
      // Scale down further once if still large
      const scale = 0.72;
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      ctx.fillStyle = '#F7F8FF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      dataUrl = canvas.toDataURL('image/jpeg', 0.68);
    }

    if (dataUrl.length > 290000) {
      throw new Error('حجم الصورة كبير جداً بعد الضغط. يرجى اختيار صورة أصغر.');
    }

    return dataUrl;
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export interface UploadedBannerImage {
  url: string;
  storagePath: string;
  backend: 'firebase_storage' | 'firestore_inline';
}

export async function uploadBannerImage(
  file: File,
  folder: 'hero' | 'section',
  variant: 'desktop' | 'mobile',
  onProgress?: (pct: number) => void
): Promise<UploadedBannerImage> {
  if (!file.type.startsWith('image/')) {
    throw new Error('يرجى اختيار ملف صورة صالح (JPG أو PNG أو WebP).');
  }
  if (file.size <= 0) {
    throw new Error('ملف الصورة فارغ.');
  }
  if (file.size > MAX_RAW_IMAGE_BYTES) {
    throw new Error('الحد الأقصى لحجم صورة البانر هو 5 ميجابايت.');
  }

  onProgress?.(10);
  const ext = (file.name.split('.').pop() || 'jpg').replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'jpg';
  const safePath = `platform-banners/${folder}/${Date.now()}-${variant}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const storageRef = ref(storage, safePath);

  // Try Firebase Storage first
  try {
    await new Promise<void>((resolve, reject) => {
      const task = uploadBytesResumable(storageRef, file, {
        contentType: file.type || 'image/jpeg',
      });

      const timer = window.setTimeout(() => {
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
            onProgress(Math.min(90, 10 + Math.round((snap.bytesTransferred / snap.totalBytes) * 80)));
          }
        },
        (err) => {
          window.clearTimeout(timer);
          reject(err);
        },
        () => {
          window.clearTimeout(timer);
          resolve();
        }
      );
    });

    const downloadUrl = await getDownloadURL(storageRef);
    onProgress?.(100);
    return { url: downloadUrl, storagePath: safePath, backend: 'firebase_storage' };
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code || '').toLowerCase()
        : '';

    const canFallback =
      code.includes('storage/unknown') ||
      code.includes('storage/bucket-not-found') ||
      code.includes('storage/unauthorized') ||
      code.includes('storage/retry-limit-exceeded') ||
      code.includes('storage/canceled') ||
      msg.includes('404') ||
      msg.includes('not found') ||
      msg.includes('timeout') ||
      msg.includes('retry-limit') ||
      msg.includes('unauthorized');

    if (!canFallback) {
      throw err;
    }
  }

  // Safe compressed inline fallback (always fits within Firestore 300KB field cap)
  onProgress?.(45);
  const maxDim = variant === 'desktop' ? 1280 : 820;
  const dataUrl = await compressBannerImageToDataUrl(file, maxDim, MAX_FALLBACK_DATA_URL_CHARS);
  onProgress?.(100);
  return { url: dataUrl, storagePath: '', backend: 'firestore_inline' };
}

export async function deleteBannerStorageObject(storagePath?: string | null): Promise<void> {
  if (!storagePath || !storagePath.startsWith('platform-banners/')) return;
  try {
    await deleteObject(ref(storage, storagePath));
  } catch {
    // Ignore missing object or unavailable bucket during cleanup
  }
}

export function sanitizeBannerLink(raw: string): string {
  const val = (raw || '').trim();
  if (!val) return '';
  if (val.startsWith('/') && !val.startsWith('//')) return val.slice(0, 400);
  if (/^https?:\/\//i.test(val)) return val.slice(0, 400);
  return '';
}
