import React from 'react';
import { Heart } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import { useSeoMeta } from '../hooks/useSeoMeta';

export function WishlistPage() {
  const { user, wishlistIds, products, signInWithGoogle, authBusy, authError, navigate, settings } = useStore();

  useSeoMeta({
    title: `المفضلة – ${settings.storeName || 'MemoStore'}`,
    description: 'الاشتراكات الرقمية المحفوظة في قائمة المفضلة الخاصة بك.',
    canonicalPath: '/wishlist',
  });

  const savedProducts = products.filter((p) => wishlistIds.includes(p.id));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold text-white">قائمة المفضلة</h1>
        <p className="text-sm text-neutral-400">احفظ الاشتراكات التي تهمك للوصول إليها بسرعة لاحقاً</p>
      </div>

      {!user ? (
        <div className="bg-[#141414] border border-white/10 rounded-2xl p-10 text-center space-y-4">
          <Heart className="w-10 h-10 text-[#D4AF37] mx-auto" />
          <p className="text-base font-semibold text-white">سجّل الدخول لعرض وحفظ مفضلتك عبر أجهزتك</p>
          <button
            type="button"
            disabled={authBusy}
            onClick={signInWithGoogle}
            className="px-6 py-3 bg-[#D4AF37] text-[#0B0B0B] text-sm font-bold rounded-xl disabled:opacity-60 cursor-pointer"
          >
            {authBusy ? 'جاري فتح تسجيل الدخول عبر جوجل...' : 'تسجيل الدخول بحساب جوجل'}
          </button>
          {authError && (
            <p role="alert" className="text-xs text-red-400 bg-red-500/10 border border-red-500/25 rounded-xl p-3 leading-relaxed">
              {authError}
            </p>
          )}
        </div>
      ) : savedProducts.length === 0 ? (
        <div className="bg-[#141414] border border-white/10 rounded-2xl p-12 text-center space-y-4">
          <p className="text-base font-semibold text-white">قائمة المفضلة فارغة</p>
          <button
            type="button"
            onClick={() => navigate('/products')}
            className="px-6 py-3 bg-[#D4AF37] text-[#0B0B0B] text-sm font-bold rounded-xl cursor-pointer"
          >
            استكشف الاشتراكات
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {savedProducts.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}

