import { clampStr } from './validation';
import type { CartItem, Ebook, Product } from '../types';

export interface ResolvedCartItem {
  productId: string;
  nameAr: string;
  durationLabel: string;
  unitPrice: number;
  imageUrl: string;
  logoKey: string;
  detailPath: string;
  kind: 'product' | 'ebook';
  quantity: number;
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
        return {
          productId: prod.id,
          nameAr: prod.nameAr,
          durationLabel: prod.durationLabel,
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
          productId: book.id,
          nameAr: clampStr(book.title, 140),
          durationLabel: clampStr(`كتاب إلكتروني · ${book.category}`, 60),
          unitPrice: getEffectiveEbookPrice(book),
          imageUrl: book.coverImageUrl,
          logoKey: 'coursera',
          detailPath: `/ebook/${book.id}`,
          kind: 'ebook',
          quantity: ci.quantity,
        };
      }

      return null;
    })
    .filter((item): item is ResolvedCartItem => item !== null);
}
