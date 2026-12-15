import React, { useState } from 'react';
import { CheckCircle2, Info, MessageCircle, X, XCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { trackConversionEvent } from '../lib/analytics';
import { buildWhatsAppUrl, getActiveWhatsAppContacts } from '../lib/validation';

export function WhatsAppWidget() {
  const { settings, whatsappNumbers } = useStore();
  const [open, setOpen] = useState(false);

  const contacts = getActiveWhatsAppContacts(settings.whatsappNumber, whatsappNumbers);
  if (contacts.length === 0) return null;

  if (contacts.length === 1) {
    const single = contacts[0];
    const href = buildWhatsAppUrl(
      single.phoneNumber,
      `مرحباً ${settings.storeName || 'MemoStore'}، أحتاج مساعدة بخصوص المنتجات والطلبات.`
    );
    if (href === '#') return null;

    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackConversionEvent('whatsapp_click', { source: 'floating_button' })}
        aria-label="تواصل عبر واتساب"
        className="fixed bottom-5 left-5 z-30 inline-flex items-center gap-2 px-4 py-3 bg-[#141414] border border-[#D4AF37]/40 text-[#D4AF37] rounded-2xl shadow-xl hover:bg-[#D4AF37] hover:text-[#0B0B0B] transition-colors duration-200 text-xs font-bold"
      >
        <MessageCircle className="w-4 h-4 shrink-0" />
        <span className="hidden sm:inline whitespace-nowrap">دعم واتساب</span>
      </a>
    );
  }

  return (
    <div className="fixed bottom-5 left-5 z-30 flex flex-col items-start gap-2.5">
      {open && (
        <div className="w-72 bg-[#141414] border border-[#D4AF37]/30 rounded-2xl shadow-2xl p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <span className="text-xs font-bold text-[#D4AF37]">اختر قسم التواصل عبر واتساب</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="إغلاق قائمة الواتساب"
              className="text-neutral-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {contacts.map((c) => (
              <a
                key={c.id}
                href={buildWhatsAppUrl(
                  c.phoneNumber,
                  `مرحباً ${c.labelAr} في ${settings.storeName || 'MemoStore'}، أحتاج مساعدة.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  setOpen(false);
                  trackConversionEvent('whatsapp_click', { source: 'floating_multi', label: c.labelAr });
                }}
                className="flex items-center justify-between gap-2 p-2.5 bg-[#0B0B0B] border border-white/10 hover:border-[#D4AF37]/50 rounded-xl transition-colors"
              >
                <div className="min-w-0">
                  <span className="text-xs font-bold text-white block truncate">{c.labelAr}</span>
                  {c.departmentAr && (
                    <span className="text-[11px] text-neutral-400 block truncate">{c.departmentAr}</span>
                  )}
                </div>
                <span className="text-[11px] font-mono-num text-[#D4AF37] shrink-0" dir="ltr">
                  +{c.phoneNumber}
                </span>
              </a>
            ))}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="تواصل عبر واتساب"
        className="inline-flex items-center gap-2 px-4 py-3 bg-[#141414] border border-[#D4AF37]/40 text-[#D4AF37] rounded-2xl shadow-xl hover:bg-[#D4AF37] hover:text-[#0B0B0B] transition-colors duration-200 text-xs font-bold cursor-pointer"
      >
        <MessageCircle className="w-4 h-4 shrink-0" />
        <span className="hidden sm:inline whitespace-nowrap">دعم واتساب ({contacts.length})</span>
      </button>
    </div>
  );
}

export function ToastContainer() {
  const { toasts, dismissToast } = useStore();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-[calc(100%-2.5rem)]">
      {toasts.map((toast) => {
        const icon =
          toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : toast.type === 'error' ? (
            <XCircle className="w-4 h-4 text-red-400 shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-[#D4AF37] shrink-0" />
          );

        return (
          <div
            key={toast.id}
            role="status"
            className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#161616] border border-white/15 shadow-2xl text-sm text-white"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {icon}
              <span className="truncate">{toast.text}</span>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="إغلاق الإشعار"
              className="text-neutral-400 hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
