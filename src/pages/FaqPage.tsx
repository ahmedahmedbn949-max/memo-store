import React, { useMemo, useState } from 'react';
import { ChevronDown, HelpCircle, MessageCircle, Search } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useSeoMeta } from '../hooks/useSeoMeta';
import { trackConversionEvent } from '../lib/analytics';
import { buildWhatsAppUrl } from '../lib/validation';

export function FaqPage() {
  const { faqs, settings, navigate } = useStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);

  const storeName = settings.storeName || 'MemoStore';

  useSeoMeta({
    title: `الأسئلة الشائعة – ${storeName}`,
    description: `إجابات شاملة حول الدفع عند الاستلام، فودافون كاش وإنستاباي، مواعيد الشحن في مصر، التتبع، والاستبدال خلال 14 يوماً في ${storeName}.`,
    canonicalPath: '/faq',
  });

  const activeFaqs = useMemo(() => faqs.filter((f) => f.isActive), [faqs]);

  const filteredFaqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeFaqs;
    return activeFaqs.filter(
      (f) =>
        f.questionAr.toLowerCase().includes(q) ||
        f.answerAr.toLowerCase().includes(q)
    );
  }, [activeFaqs, searchQuery]);

  const whatsappHref = buildWhatsAppUrl(
    settings.whatsappNumber,
    `مرحباً ${storeName}، لدي استفسار لم أجده في صفحة الأسئلة الشائعة.`
  );

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#D4AF37]">
          <HelpCircle className="w-4 h-4" />
          <span>مركز المساعدة والدعم</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold text-white">الأسئلة الشائعة</h1>
        <p className="text-sm sm:text-base text-neutral-400 max-w-2xl mx-auto leading-relaxed">
          كل ما تحتاج معرفته حول الشحن لجميع محافظات مصر، الدفع عند الاستلام أو إلكترونياً، تتبع البوليصة، وسياسة الاستبدال والاسترجاع.
        </p>
      </div>

      {/* Search Box */}
      <div className="relative">
        <Search className="w-4 h-4 text-neutral-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="ابحث عن سؤال (مثال: الدفع عند الاستلام، مدة الشحن، الاسترجاع، تتبع الشحنة...)"
          className="w-full bg-[#141414] border border-white/15 rounded-2xl pr-11 pl-4 py-3.5 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#D4AF37] transition-colors"
        />
      </div>

      {/* FAQ Accordion List */}
      {filteredFaqs.length === 0 ? (
        <div className="bg-[#141414] border border-white/10 rounded-2xl p-10 text-center space-y-3">
          <p className="text-sm text-neutral-300 font-semibold">
            {activeFaqs.length === 0
              ? 'لا توجد أسئلة شائعة مضافة حالياً.'
              : 'لم يتم العثور على نتائج مطابقة لبحثك.'}
          </p>
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-xs font-semibold text-[#D4AF37] hover:underline cursor-pointer"
            >
              عرض جميع الأسئلة ({activeFaqs.length})
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredFaqs.map((faq, idx) => {
            const isOpen = openFaqId === faq.id || (openFaqId === null && idx === 0 && !searchQuery);
            return (
              <div key={faq.id} className="bg-[#141414] border border-white/10 rounded-2xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaqId(isOpen ? '__none__' : faq.id)}
                  aria-expanded={isOpen}
                  className="w-full px-6 py-4 flex items-center justify-between gap-4 text-right text-sm sm:text-base font-semibold text-white hover:text-[#D4AF37] transition-colors cursor-pointer"
                >
                  <span>{faq.questionAr}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#D4AF37] shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-sm text-neutral-300 leading-relaxed border-t border-white/5 pt-3.5">
                    {faq.answerAr}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Still need help CTA */}
      <div className="bg-[#141414] border border-[#D4AF37]/25 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <h2 className="text-lg font-bold text-white">لم تجد إجابة لسؤالك؟</h2>
          <p className="text-xs sm:text-sm text-neutral-400">
            تواصل معنا مباشرة وسيرد عليك فريق {storeName} في أسرع وقت.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/contact')}
            className="px-5 py-2.5 border border-white/15 text-white text-xs sm:text-sm font-semibold rounded-xl hover:border-[#D4AF37]/50 hover:text-[#D4AF37] transition-colors whitespace-nowrap cursor-pointer"
          >
            نموذج التواصل
          </button>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackConversionEvent('whatsapp_click', { source: 'faq_page' })}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#D4AF37] text-[#0B0B0B] text-xs sm:text-sm font-bold rounded-xl hover:bg-[#E5C158] transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4" />
            <span>واتساب الدعم</span>
          </a>
        </div>
      </div>
    </div>
  );
}
