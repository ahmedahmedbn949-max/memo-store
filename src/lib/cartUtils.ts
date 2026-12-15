import { clampStr } from './validation';
import type { CartItem, Ebook, Product } from '../types';

export interface ResolvedCartItem {
  lineKey: string;
  productId: string;
  selectedOption?: string;
  nameAr: string;
  durationLabel: string;
  unitPrice: number;
  imageUrl: string;
  logoKey: string;
  detailPath: string;
  kind: 'product' | 'ebook';
  quantity: number;
}

export function getCartLineKey(productId: string, selectedOption?: string): string {
  const opt = (selectedOption || '').trim();
  return opt ? `${productId}::${opt}` : productId;
}

export function getEffectiveEbookPrice(book: Pick<Ebook, 'price' | 'discountPrice'>): number {
  const raw = typeof book.discountPrice === 'number' ? book.discountPrice : book.price;
  return Math.max(0, Math.round(raw));
}

export function resolveCartItems(
  cart: CartItem[],
  products: Product[],
  ebooks: Ebook[]
): ResolvedCartItem[] {
  return cart
    .map((ci): ResolvedCartItem | null => {
      const prod = products.find((p) => p.id === ci.productId);
      if (prod) {
        const optionLabel = ci.selectedOption?.trim()
          ? clampStr(ci.selectedOption, 100)
          : clampStr(prod.durationLabel || 'إصدار قياسي', 100);
        return {
          lineKey: getCartLineKey(prod.id, ci.selectedOption),
          productId: prod.id,
          selectedOption: ci.selectedOption?.trim() || undefined,
          nameAr: prod.nameAr,
          durationLabel: optionLabel,
          unitPrice: Math.max(0, Math.round(prod.discountedPrice)),
          imageUrl: prod.imageUrl,
          logoKey: prod.logoKey,
          detailPath: `/product/${prod.slug}`,
          kind: 'product',
          quantity: ci.quantity,
        };
      }

      const book = ebooks.find((b) => b.id === ci.productId && b.isPublished);
      if (book) {
        return {
          lineKey: getCartLineKey(book.id, ci.selectedOption),
          productId: book.id,
          selectedOption: ci.selectedOption?.trim() || undefined,
          nameAr: clampStr(book.title, 140),
          durationLabel: clampStr(`كتاب إلكتروني · ${book.category}`, 100),
          unitPrice: getEffectiveEbookPrice(book),
          imageUrl: book.coverImageUrl,
          logoKey: 'ebooks',
          detailPath: `/ebook/${book.id}`,
          kind: 'ebook',
          quantity: ci.quantity,
        };
      }

      return null;
    })
    .filter((item): item is ResolvedCartItem => item !== null);
}
