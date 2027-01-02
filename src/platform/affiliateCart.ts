export interface AffiliateCartItem {
  productId: string;
  productName: string;
  imageUrl?: string;
  quantity: number;
  customSalePrice?: number | null;
  addedAt: string;
}

const STORAGE_KEY = 'memostore_affiliate_cart';
export const AFFILIATE_CART_EVENT = 'ms-affiliate-cart-changed';

function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function emitCartChange() {
  if (isBrowser()) {
    window.dispatchEvent(new CustomEvent(AFFILIATE_CART_EVENT));
  }
}

export function getAffiliateCart(): AffiliateCartItem[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is AffiliateCartItem =>
        item &&
        typeof item === 'object' &&
        typeof item.productId === 'string' &&
        typeof item.productName === 'string' &&
        typeof item.quantity === 'number' &&
        item.quantity > 0
    );
  } catch {
    return [];
  }
}

function saveCart(items: AffiliateCartItem[]) {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    emitCartChange();
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function addToAffiliateCart(input: {
  productId: string;
  productName: string;
  imageUrl?: string;
  quantity?: number;
  customSalePrice?: number | null;
}): AffiliateCartItem[] {
  const items = getAffiliateCart();
  const qty = Math.max(1, Math.min(100, Math.floor(input.quantity || 1)));
  const existingIdx = items.findIndex((x) => x.productId === input.productId);
  const cleanCustom =
    typeof input.customSalePrice === 'number' && Number.isFinite(input.customSalePrice) && input.customSalePrice > 0
      ? Math.round(input.customSalePrice * 100) / 100
      : null;

  if (existingIdx >= 0) {
    items[existingIdx] = {
      ...items[existingIdx],
      quantity: Math.min(100, items[existingIdx].quantity + qty),
      customSalePrice: cleanCustom ?? items[existingIdx].customSalePrice ?? null,
      imageUrl: input.imageUrl || items[existingIdx].imageUrl,
      addedAt: new Date().toISOString(),
    };
  } else {
    items.unshift({
      productId: input.productId,
      productName: input.productName,
      imageUrl: input.imageUrl,
      quantity: qty,
      customSalePrice: cleanCustom,
      addedAt: new Date().toISOString(),
    });
  }
  saveCart(items);
  return items;
}

export function updateAffiliateCartQty(productId: string, quantity: number): AffiliateCartItem[] {
  const qty = Math.max(1, Math.min(100, Math.floor(quantity || 1)));
  const items = getAffiliateCart().map((item) =>
    item.productId === productId ? { ...item, quantity: qty } : item
  );
  saveCart(items);
  return items;
}

export function removeFromAffiliateCart(productId: string): AffiliateCartItem[] {
  const items = getAffiliateCart().filter((item) => item.productId !== productId);
  saveCart(items);
  return items;
}

export function clearAffiliateCart(): void {
  saveCart([]);
}
