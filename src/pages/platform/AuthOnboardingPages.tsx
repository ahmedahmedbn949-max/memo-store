import React, { useEffect, useState } from 'react';
import { CheckCircle2, Store, TrendingUp } from 'lucide-react';
import { BrandLogo, BrandLogoMark } from '../../components/platform/BrandLogo';
import { ApprovalStatusLabel } from '../../components/platform/StatusLabel';
import { AuthTestimonialsStrip } from '../../components/platform/TestimonialsSection';
import { EGYPT_GOVERNORATES } from '../../platform/constants';
import { recordPendingAffiliateReferral, submitAffiliateApplication, submitMerchantApplication } from '../../platform/operations';
import { usePlatform } from '../../platform/PlatformContext';
import type { PayoutMethod } from '../../platform/types';

export function LoginPage() {
  const { user, isAdmin, merchantProfile, affiliateProfile, authBusy, signInWithGoogle, navigate } = usePlatform();

  if (user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-6">
        <div className="ds-card p-8 space-y-4">
          <p className="text-xs font-bold text-[#7657E8]">مرحباً بك</p>
          <h1 className="text-2xl font-extrabold text-[#26324B]">{user.displayName || user.email}</h1>
          <p className="text-sm text-[#55607A]">اختر وجهتك حسب نوع حسابك في المنصة:</p>
          <div className="flex flex-col gap-3 pt-2">
            {isAdmin && (
              <button
                type="button"
                onClick={() => navigate('/admin')}
                className="w-full py-3 text-sm ds-btn-primary cursor-pointer"
              >
                فتح لوحة الإدارة (Admin)
              </button>
            )}
            {merchantProfile && (
              <button
                type="button"
                onClick={() => navigate('/merchant')}
                className="w-full py-3 text-sm ds-btn-secondary cursor-pointer"
              >
                فتح لوحة التاجر ({merchantProfile.businessName})
              </button>
            )}
            {affiliateProfile && (
              <button
                type="button"
                onClick={() => navigate('/affiliate')}
                className="w-full py-3 text-sm ds-btn-violet cursor-pointer"
              >
                فتح لوحة المسوق
              </button>
            )}
            {!isAdmin && !merchantProfile && !affiliateProfile && (
              <>
                <button
                  type="button"
                  onClick={() => navigate('/join-affiliate')}
                  className="w-full py-3 text-sm ds-btn-primary cursor-pointer"
                >
                  تقديم طلب انضمام كمسوق
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/join-merchant')}
                  className="w-full py-3 text-sm ds-btn-secondary cursor-pointer"
                >
                  تقديم طلب انضمام كتاجر
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-14 sm:py-16 space-y-12">
      <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-12 rounded-[18px] overflow-hidden border border-[#E7EAF3] shadow-[0_18px_48px_rgba(32,37,74,0.12)] bg-white">
        {/* Premium Deep Indigo Brand Panel */}
        <div className="md:col-span-6 ds-gradient-indigo p-8 sm:p-10 text-white flex flex-col justify-between gap-8">
          <BrandLogo variant="full" theme="dark" idPrefix="login-panel" />
          <div className="space-y-4">
            <h2 className="text-2xl font-extrabold text-white leading-snug">
              منصة موحدة للتجار والمسوقين بإدارة مالية شفافة
            </h2>
            <p className="text-sm text-[#C8D0EC] leading-relaxed">
              سجّل دخولك للوصول إلى لوحة الإدارة أو متابعة منتجاتك وطلباتك وعمولاتك من مكان واحد.
            </p>
            <ul className="space-y-2.5 text-xs text-[#E4E8F7] pt-2">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#27C6DA] shrink-0" />
                <span>نسب مبيعات مباشر بدون روابط إحالة</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#27C6DA] shrink-0" />
                <span>دفتر حركات مالي مستقل يمنع تكرار السحب</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#27C6DA] shrink-0" />
                <span>حماية وصلاحيات صارمة لبيانات العملاء والتجار</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Crisp White Action Panel */}
        <div className="md:col-span-6 p-8 sm:p-10 flex flex-col justify-center space-y-6 text-center">
          <div className="space-y-2">
            <BrandLogoMark size={44} className="mx-auto md:hidden" idPrefix="login-mob" />
            <p className="text-xs font-bold text-[#7657E8]">بوابة الدخول</p>
            <h1 className="text-2xl font-extrabold text-[#20254A]">تسجيل الدخول</h1>
            <p className="text-sm text-[#55607A]">
              استخدم حساب Google المعتمد للوصول إلى لوحة التحكم الخاصة بك.
            </p>
          </div>

          <button
            type="button"
            disabled={authBusy}
            onClick={() => signInWithGoogle()}
            className="w-full py-3.5 px-4 text-sm ds-btn-primary disabled:opacity-60 cursor-pointer"
          >
            {authBusy ? 'جارٍ تسجيل الدخول...' : 'المتابعة عبر حساب Google'}
          </button>

          <div className="pt-4 border-t border-[#E7EAF3] flex justify-center gap-6 text-xs font-bold text-[#55607A]">
            <button type="button" onClick={() => navigate('/join-merchant')} className="hover:text-[#3346D3] cursor-pointer">
              انضم كتاجر
            </button>
            <button type="button" onClick={() => navigate('/join-affiliate')} className="hover:text-[#7657E8] cursor-pointer">
              انضم كمسوق
            </button>
          </div>
        </div>
      </div>

      <AuthTestimonialsStrip role="all" limit={2} />
    </div>
  );
}

export function RegisterPage() {
  const { navigate } = usePlatform();
  return (
    <div className="max-w-6xl mx-auto px-4 py-14 sm:py-16 space-y-14">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="text-center space-y-3">
          <BrandLogoMark size={44} className="mx-auto" idPrefix="reg-mark" />
          <p className="text-xs font-bold text-[#7657E8]">إنشاء حساب جديد</p>
          <h1 className="text-3xl font-extrabold text-[#20254A]">اختر نوع حسابك للبدء</h1>
          <p className="text-sm text-[#55607A]">تخضع حسابات التجار والمسوقين لمراجعة الإدارة قبل التفعيل.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="ds-card-interactive p-7 space-y-4">
            <div className="w-11 h-11 rounded-2xl bg-[#EEF0FD] text-[#3346D3] flex items-center justify-center">
              <Store className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold text-[#26324B]">حساب تاجر / مصنع</h2>
            <p className="text-sm text-[#55607A] leading-relaxed">
              لأصحاب المتاجر والشركات والمصانع الراغبين في عرض منتجاتهم للمسوقين المعتمدين وإدارة الشحن والتسويات.
            </p>
            <button
              type="button"
              onClick={() => navigate('/join-merchant')}
              className="w-full py-2.5 text-sm ds-btn-primary cursor-pointer"
            >
              ابدأ كتاجر
            </button>
          </div>
          <div className="ds-card-interactive p-7 space-y-4">
            <div className="w-11 h-11 rounded-2xl bg-[#F2EEFD] text-[#7657E8] flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold text-[#26324B]">حساب مسوق بالعمولة</h2>
            <p className="text-sm text-[#55607A] leading-relaxed">
              للمسوقين الراغبين في تسويق المنتجات المعتمدة وتسجيل الطلبات مباشرة باسم حسابهم وسحب أرباحهم.
            </p>
            <button
              type="button"
              onClick={() => navigate('/join-affiliate')}
              className="w-full py-2.5 text-sm ds-btn-violet cursor-pointer"
            >
              ابدأ كمسوق
            </button>
          </div>
        </div>
      </div>

      <AuthTestimonialsStrip role="all" limit={6} />
    </div>
  );
}

export function JoinMerchantPage() {
  const { user, merchantProfile, signInWithGoogle, authBusy, showToast, navigate } = usePlatform();
  const [businessName, setBusinessName] = useState(merchantProfile?.businessName || '');
  const [activityType, setActivityType] = useState(merchantProfile?.activityType || '');
  const [ownerName, setOwnerName] = useState(merchantProfile?.ownerName || user?.displayName || '');
  const [phone, setPhone] = useState(merchantProfile?.phone || '');
  const [governorate, setGovernorate] = useState(merchantProfile?.governorate || 'القاهرة');
  const [address, setAddress] = useState(merchantProfile?.address || '');
  const [commercialReg, setCommercialReg] = useState(merchantProfile?.commercialReg || '');
  const [taxId, setTaxId] = useState(merchantProfile?.taxId || '');
  const [payoutMethod, setPayoutMethod] = useState<PayoutMethod>(merchantProfile?.payoutMethod || 'bank_transfer');
  const [payoutDetails, setPayoutDetails] = useState(merchantProfile?.payoutDetails || '');
  const [saving, setSaving] = useState(false);

  if (!user) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-14 space-y-12">
        <div className="max-w-lg mx-auto text-center space-y-5">
          <div className="ds-card p-8 space-y-4">
            <p className="text-xs font-bold text-[#3346D3]">انضم كتاجر</p>
            <h1 className="text-2xl font-extrabold text-[#26324B]">سجّل دخولك أولاً لتقديم طلب التاجر</h1>
            <p className="text-sm text-[#55607A]">
              سنربط ملف متجرك أو مصنعك بحساب Google الخاص بك لتتم مراجعته واعتماده من قبل الإدارة.
            </p>
            <button
              type="button"
              disabled={authBusy}
              onClick={() => signInWithGoogle()}
              className="w-full py-3 text-sm ds-btn-primary cursor-pointer"
            >
              {authBusy ? 'جارٍ الدخول...' : 'المتابعة عبر حساب Google'}
            </button>
          </div>
        </div>

        <AuthTestimonialsStrip role="merchant" limit={3} />
      </div>
    );
  }

  if (merchantProfile) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="ds-card p-8 space-y-4">
          <p className="text-xs font-bold text-[#3346D3]">حالة طلب التاجر</p>
          <h1 className="text-2xl font-extrabold text-[#26324B]">{merchantProfile.businessName}</h1>
          <div className="py-2">
            <ApprovalStatusLabel status={merchantProfile.status} />
          </div>
          {merchantProfile.rejectionReason && (
            <p className="text-sm text-[#E5484D]">{merchantProfile.rejectionReason}</p>
          )}
          <button
            type="button"
            onClick={() => navigate('/merchant')}
            className="w-full py-3 text-sm ds-btn-primary cursor-pointer"
          >
            الانتقال إلى لوحة التاجر
          </button>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await submitMerchantApplication({
        uid: user.uid,
        email: user.email || '',
        businessName,
        activityType,
        ownerName: ownerName || user.displayName || 'صاحب النشاط',
        phone,
        governorate,
        address,
        commercialReg,
        taxId,
        payoutMethod,
        payoutDetails,
      });
      showToast('تم إرسال طلب انضمام التاجر بنجاح وبانتظار مراجعة الإدارة', 'success');
      navigate('/merchant');
    } catch {
      showToast('تعذر إرسال الطلب. تأكد من اكتمال الحقول المطلوبة.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-12 space-y-6">
      <div className="space-y-2">
        <p className="text-xs font-bold text-[#3346D3]">انضم كتاجر / مصنع</p>
        <h1 className="text-3xl font-extrabold text-[#26324B]">تقديم طلب اعتماد نشاط تجاري</h1>
        <p className="text-sm text-[#55607A]">بعد موافقة الإدارة يمكنك إضافة منتجاتك وتحديد العمولات المقترحة.</p>
      </div>

      <form onSubmit={handleSubmit} className="ds-card p-6 sm:p-8 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5 text-sm">
            <span className="text-[#26324B] font-semibold">اسم المتجر أو المصنع *</span>
            <input required minLength={2} value={businessName} onChange={(e) => setBusinessName(e.target.value)} className="w-full px-3.5 py-2.5 ds-input" />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="text-[#26324B] font-semibold">نوع النشاط *</span>
            <input required minLength={2} placeholder="مثال: مصنع إلكترونيات" value={activityType} onChange={(e) => setActivityType(e.target.value)} className="w-full px-3.5 py-2.5 ds-input" />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="text-[#26324B] font-semibold">اسم المسؤول *</span>
            <input required minLength={2} value={ownerName} onChange={(e) => setOwnerName(e.target.value)} className="w-full px-3.5 py-2.5 ds-input" />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="text-[#26324B] font-semibold">رقم الهاتف *</span>
            <input required minLength={8} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="010xxxxxxxx" className="w-full px-3.5 py-2.5 ds-input tabular-nums" dir="ltr" />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="text-[#26324B] font-semibold">المحافظة *</span>
            <select value={governorate} onChange={(e) => setGovernorate(e.target.value)} className="w-full px-3.5 py-2.5 ds-input">
              {EGYPT_GOVERNORATES.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="text-[#26324B] font-semibold">وسيلة تحصيل المستحقات *</span>
            <select value={payoutMethod} onChange={(e) => setPayoutMethod(e.target.value as PayoutMethod)} className="w-full px-3.5 py-2.5 ds-input">
              <option value="bank_transfer">تحويل بنكي</option>
              <option value="mobile_wallet">محفظة هاتف محمول</option>
              <option value="other">وسيلة أخرى</option>
            </select>
          </label>
        </div>

        <label className="block space-y-1.5 text-sm">
          <span className="text-[#26324B] font-semibold">العنوان بالتفصيل *</span>
          <input required minLength={4} value={address} onChange={(e) => setAddress(e.target.value)} className="w-full px-3.5 py-2.5 ds-input" />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5 text-sm">
            <span className="text-[#26324B] font-semibold">السجل التجاري (اختياري)</span>
            <input value={commercialReg} onChange={(e) => setCommercialReg(e.target.value)} className="w-full px-3.5 py-2.5 ds-input" />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="text-[#26324B] font-semibold">البطاقة الضريبية (اختياري)</span>
            <input value={taxId} onChange={(e) => setTaxId(e.target.value)} className="w-full px-3.5 py-2.5 ds-input" />
          </label>
        </div>

        <label className="block space-y-1.5 text-sm">
          <span className="text-[#26324B] font-semibold">بيانات الحساب البنكي أو المحفظة</span>
          <input value={payoutDetails} onChange={(e) => setPayoutDetails(e.target.value)} placeholder="رقم الحساب / IBAN / رقم المحفظة" className="w-full px-3.5 py-2.5 ds-input" />
        </label>

        <button
          type="submit"
          disabled={saving}
          className="w-full py-3 text-sm ds-btn-primary disabled:opacity-60 cursor-pointer"
        >
          {saving ? 'جارٍ إرسال الطلب...' : 'إرسال طلب الانضمام كتاجر'}
        </button>
      </form>

      <div className="pt-4">
        <AuthTestimonialsStrip role="merchant" limit={2} />
      </div>
    </div>
  );
}

export function JoinAffiliatePage() {
  const { user, affiliateProfile, currentPath, signInWithGoogle, authBusy, showToast, navigate } = usePlatform();
  const [fullName, setFullName] = useState(affiliateProfile?.fullName || user?.displayName || '');
  const [phone, setPhone] = useState(affiliateProfile?.phone || '');
  const [governorate, setGovernorate] = useState(affiliateProfile?.governorate || 'القاهرة');
  const [marketingChannels, setMarketingChannels] = useState(affiliateProfile?.marketingChannels || '');
  const [experienceNote, setExperienceNote] = useState(affiliateProfile?.experienceNote || '');
  const [payoutMethod, setPayoutMethod] = useState<PayoutMethod>(affiliateProfile?.payoutMethod || 'mobile_wallet');
  const [payoutDetails, setPayoutDetails] = useState(affiliateProfile?.payoutDetails || '');
  const [referralCode, setReferralCode] = useState(() => {
    try {
      return sessionStorage.getItem('ms_pending_ref_code') || '';
    } catch {
      return '';
    }
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(currentPath.split('?')[1] || '');
    const fromUrl = (q.get('ref') || '').trim().toUpperCase();
    if (fromUrl && /^[A-Z0-9_-]{4,40}$/.test(fromUrl)) {
      setReferralCode(fromUrl);
      try {
        sessionStorage.setItem('ms_pending_ref_code', fromUrl);
      } catch {
        // ignore storage errors
      }
    }
  }, [currentPath]);

  if (!user) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-14 space-y-12">
        <div className="max-w-lg mx-auto text-center space-y-5">
          <div className="ds-card p-8 space-y-4">
            <p className="text-xs font-bold text-[#7657E8]">انضم كمسوق</p>
            <h1 className="text-2xl font-extrabold text-[#26324B]">سجّل دخولك أولاً لتقديم طلب المسوق</h1>
            <p className="text-sm text-[#55607A]">
              يُفعّل حساب المسوق بعد مراجعة وموافقة الإدارة قبل إتاحة تسجيل الطلبات.
            </p>
            <button
              type="button"
              disabled={authBusy}
              onClick={() => signInWithGoogle()}
              className="w-full py-3 text-sm ds-btn-primary cursor-pointer"
            >
              {authBusy ? 'جارٍ الدخول...' : 'المتابعة عبر حساب Google'}
            </button>
          </div>
        </div>

        <AuthTestimonialsStrip role="affiliate" limit={3} />
      </div>
    );
  }

  if (affiliateProfile) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="ds-card p-8 space-y-4">
          <p className="text-xs font-bold text-[#7657E8]">حالة طلب المسوق</p>
          <h1 className="text-2xl font-extrabold text-[#26324B]">{affiliateProfile.fullName}</h1>
          <div className="py-2">
            <ApprovalStatusLabel status={affiliateProfile.status} />
          </div>
          {affiliateProfile.rejectionReason && (
            <p className="text-sm text-[#E5484D]">{affiliateProfile.rejectionReason}</p>
          )}
          <button
            type="button"
            onClick={() => navigate('/affiliate')}
            className="w-full py-3 text-sm ds-btn-primary cursor-pointer"
          >
            الانتقال إلى لوحة المسوق
          </button>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await submitAffiliateApplication({
        uid: user.uid,
        email: user.email || '',
        fullName: fullName || user.displayName || 'مسوق',
        phone,
        governorate,
        marketingChannels,
        experienceNote,
        payoutMethod,
        payoutDetails,
      });
      if (referralCode) {
        await recordPendingAffiliateReferral({
          code: referralCode,
          referredUid: user.uid,
          referredName: fullName || user.displayName || 'مسوق جديد',
        });
        try {
          sessionStorage.removeItem('ms_pending_ref_code');
        } catch {
          // ignore
        }
      }
      showToast('تم إرسال طلب انضمام المسوق بنجاح وبانتظار موافقة الإدارة', 'success');
      navigate('/affiliate');
    } catch {
      showToast('تعذر إرسال الطلب. تأكد من صحة البيانات المدخلة.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-12 space-y-6">
      <div className="space-y-2">
        <p className="text-xs font-bold text-[#7657E8]">انضم كمسوق بالعمولة</p>
        <h1 className="text-3xl font-extrabold text-[#26324B]">تقديم طلب انضمام مسوق</h1>
        <p className="text-sm text-[#55607A]">لن تتمكن من تسجيل طلبات العملاء إلا بعد موافقة إدارة المنصة.</p>
        {referralCode && (
          <p className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#E8F7F0] border border-[#16A36A]/25 text-xs font-bold text-[#16A36A]">
            <span>تم تطبيق كود الدعوة:</span>
            <span className="font-mono-num" dir="ltr">{referralCode}</span>
          </p>
        )}
      </div>

      <form onSubmit={handleSubmit} className="ds-card p-6 sm:p-8 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5 text-sm">
            <span className="text-[#26324B] font-semibold">الاسم الكامل *</span>
            <input required minLength={2} value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full px-3.5 py-2.5 ds-input" />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="text-[#26324B] font-semibold">رقم الهاتف / واتساب *</span>
            <input required minLength={8} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="010xxxxxxxx" className="w-full px-3.5 py-2.5 ds-input tabular-nums" dir="ltr" />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="text-[#26324B] font-semibold">المحافظة *</span>
            <select value={governorate} onChange={(e) => setGovernorate(e.target.value)} className="w-full px-3.5 py-2.5 ds-input">
              {EGYPT_GOVERNORATES.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="text-[#26324B] font-semibold">وسيلة سحب الأرباح *</span>
            <select value={payoutMethod} onChange={(e) => setPayoutMethod(e.target.value as PayoutMethod)} className="w-full px-3.5 py-2.5 ds-input">
              <option value="mobile_wallet">محفظة الهاتف المحمول</option>
              <option value="bank_transfer">تحويل بنكي</option>
              <option value="other">وسيلة أخرى</option>
            </select>
          </label>
        </div>

        <label className="block space-y-1.5 text-sm">
          <span className="text-[#26324B] font-semibold">قنوات التسويق التي تستخدمها *</span>
          <input required minLength={2} placeholder="مثال: إعلانات فيسبوك، تيك توك، إنستجرام، جروبات واتساب" value={marketingChannels} onChange={(e) => setMarketingChannels(e.target.value)} className="w-full px-3.5 py-2.5 ds-input" />
        </label>

        <label className="block space-y-1.5 text-sm">
          <span className="text-[#26324B] font-semibold">بيانات استلام الأرباح</span>
          <input value={payoutDetails} onChange={(e) => setPayoutDetails(e.target.value)} placeholder="رقم المحفظة أو رقم الحساب البنكي" className="w-full px-3.5 py-2.5 ds-input" />
        </label>

        <label className="block space-y-1.5 text-sm">
          <span className="text-[#26324B] font-semibold">نبذة عن خبرتك في التسويق (اختياري)</span>
          <textarea rows={3} value={experienceNote} onChange={(e) => setExperienceNote(e.target.value)} className="w-full px-3.5 py-2.5 ds-input" />
        </label>

        <button
          type="submit"
          disabled={saving}
          className="w-full py-3 text-sm ds-btn-primary disabled:opacity-60 cursor-pointer"
        >
          {saving ? 'جارٍ إرسال الطلب...' : 'إرسال طلب الانضمام كمسوق'}
        </button>
      </form>

      <div className="pt-4">
        <AuthTestimonialsStrip role="affiliate" limit={2} />
      </div>
    </div>
  );
}
