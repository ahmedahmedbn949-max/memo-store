import React from 'react';
import { Mail, MessageCircle, ShieldCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { trackConversionEvent } from '../lib/analytics';
import { buildWhatsAppUrl, getActiveWhatsAppContacts, sanitizeHref } from '../lib/validation';

export function Footer() {
  const { settings, whatsappNumbers, categories, navigate } = useStore();
  const year = new Date().getFullYear();

  const whatsappContacts = getActiveWhatsAppContacts(settings.whatsappNumber, whatsappNumbers);

  return (
    <footer className="bg-[#080808] border-t border-white/10 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Brand */}
          <div className="space-y-4">
            <span className="font-brand text-2xl font-bold text-[#D4AF37] block">
              {settings.storeName || 'MemoStore'}
            </span>
            <p className="text-sm text-neutral-400 leading-relaxed">
              منصة مصرية متخصصة في توفير الاشتراكات الرقمية والبرامج الأصلية بالجنيه المصري، مع تأكيد دفع يدوي آمن وتسليم موثوق.
            </p>
            <div className="flex items-center gap-2 text-xs text-neutral-300">
              <ShieldCheck className="w-4 h-4 text-[#D4AF37] shrink-0" />
              <span>ضمان كامل طوال مدة الاشتراك</span>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-sm font-semibold text-white mb-4">روابط سريعة</h3>
            <ul className="space-y-2.5 text-sm text-neutral-400">
              <li>
                <button type="button" onClick={() => navigate('/')} className="hover:text-[#D4AF37] transition-colors cursor-pointer">
                  الرئيسية
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/products')} className="hover:text-[#D4AF37] transition-colors cursor-pointer">
                  جميع الاشتراكات
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/track-order')} className="hover:text-[#D4AF37] transition-colors cursor-pointer">
                  تتبع حالة الطلب
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/faq')} className="hover:text-[#D4AF37] transition-colors cursor-pointer">
                  الأسئلة الشائعة
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/why-us')} className="hover:text-[#D4AF37] transition-colors cursor-pointer">
                  لماذا نحن
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/wishlist')} className="hover:text-[#D4AF37] transition-colors cursor-pointer">
                  المفضلة
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/contact')} className="hover:text-[#D4AF37] transition-colors cursor-pointer">
                  تواصل معنا
                </button>
              </li>
            </ul>
          </div>

          {/* Categories */}
          <div>
            <h3 className="text-sm font-semibold text-white mb-4">الأقسام</h3>
            <ul className="space-y-2.5 text-sm text-neutral-400">
              {categories.filter((c) => c.isActive).slice(0, 6).map((cat) => (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => navigate(`/products?cat=${cat.slug}`)}
                    className="hover:text-[#D4AF37] transition-colors cursor-pointer"
                  >
                    {cat.nameAr}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact & Social */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-white">الدعم والتواصل</h3>
            <div className="space-y-2.5 text-sm text-neutral-400">
              <a
                href={`mailto:${settings.supportEmail}`}
                className="flex items-center gap-2 hover:text-[#D4AF37] transition-colors"
              >
                <Mail className="w-4 h-4 text-[#D4AF37] shrink-0" />
                <span dir="ltr">{settings.supportEmail}</span>
              </a>
              <div className="flex flex-col gap-2">
                {whatsappContacts.map((c) => (
                  <a
                    key={c.id}
                    href={buildWhatsAppUrl(
                      c.phoneNumber,
                      `مرحباً ${c.labelAr} في ${settings.storeName || 'MemoStore'}، أرغب في الاستفسار عن الاشتراكات المتاحة.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackConversionEvent('whatsapp_click', { source: 'footer', label: c.labelAr })}
                    className="inline-flex items-center justify-between gap-2 px-3.5 py-2 bg-[#141414] border border-[#D4AF37]/30 text-[#D4AF37] rounded-xl hover:bg-[#D4AF37] hover:text-[#0B0B0B] transition-colors text-xs font-semibold"
                  >
                    <span className="inline-flex items-center gap-2 truncate">
                      <MessageCircle className="w-4 h-4 shrink-0" />
                      <span className="truncate">{whatsappContacts.length > 1 ? c.labelAr : 'دعم واتساب المباشر'}</span>
                    </span>
                    <span className="font-mono-num text-[11px] opacity-80 shrink-0" dir="ltr">
                      +{c.phoneNumber}
                    </span>
                  </a>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-white/10 space-y-2">
              <h4 className="text-xs font-semibold text-white">السياسات</h4>
              <ul className="space-y-1.5 text-xs text-neutral-400">
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/policies?tab=refund')}
                    className="hover:text-[#D4AF37] transition-colors cursor-pointer"
                  >
                    سياسة الاسترجاع والضمان
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/policies?tab=privacy')}
                    className="hover:text-[#D4AF37] transition-colors cursor-pointer"
                  >
                    سياسة الخصوصية
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/policies?tab=terms')}
                    className="hover:text-[#D4AF37] transition-colors cursor-pointer"
                  >
                    الشروط والأحكام
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/policies?tab=delivery')}
                    className="hover:text-[#D4AF37] transition-colors cursor-pointer"
                  >
                    سياسة التسليم الرقمي
                  </button>
                </li>
              </ul>
            </div>

            <div className="flex items-center gap-4 pt-2 text-xs text-neutral-400">
              {settings.facebookUrl && (
                <a href={sanitizeHref(settings.facebookUrl)} target="_blank" rel="noopener noreferrer" className="hover:text-[#D4AF37] transition-colors">
                  فيسبوك
                </a>
              )}
              {settings.instagramUrl && (
                <a href={sanitizeHref(settings.instagramUrl)} target="_blank" rel="noopener noreferrer" className="hover:text-[#D4AF37] transition-colors">
                  إنستغرام
                </a>
              )}
              {settings.tiktokUrl && (
                <a href={sanitizeHref(settings.tiktokUrl)} target="_blank" rel="noopener noreferrer" className="hover:text-[#D4AF37] transition-colors">
                  تيك توك
                </a>
              )}
            </div>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500">
          <p>© {year} {settings.storeName || 'MemoStore'}. جميع الحقوق محفوظة في جمهورية مصر العربية.</p>
          <p>الدفع بالجنيه المصري (EGP) · فودافون كاش · إنستاباي</p>
        </div>
      </div>
    </footer>
  );
}
