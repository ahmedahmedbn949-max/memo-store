import React, { useEffect, useState } from 'react';
import { Mail, MessageCircle, Send } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useStore } from '../context/StoreContext';
import { useSeoMeta } from '../hooks/useSeoMeta';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { trackConversionEvent } from '../lib/analytics';
import { buildWhatsAppUrl, clampStr, getActiveWhatsAppContacts, isValidEmail } from '../lib/validation';
import { SCHEMA_LIMITS } from '../types';

export function ContactPage() {
  const { user, userProfile, settings, whatsappNumbers, signInWithGoogle, showToast } = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  useSeoMeta({
    title: `تواصل معنا – ${settings.storeName || 'MemoStore'}`,
    description: 'تواصل مع فريق دعم MemoStore عبر النموذج المباشر أو واتساب لأي استفسار.',
    canonicalPath: '/contact',
  });

  useEffect(() => {
    if (userProfile) {
      setName((prev) => prev || userProfile.displayName || '');
      setEmail((prev) => prev || userProfile.email || '');
      setPhone((prev) => prev || userProfile.phone || '');
    } else if (user) {
      setName((prev) => prev || user.displayName || '');
      setEmail((prev) => prev || user.email || '');
    }
  }, [user, userProfile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      await signInWithGoogle();
      return;
    }
    const cleanName = clampStr(name, 100);
    const cleanEmail = clampStr(email, SCHEMA_LIMITS.EMAIL_MAX);
    const cleanPhone = clampStr(phone, SCHEMA_LIMITS.PHONE_MAX);
    const cleanSubject = clampStr(subject, 140);
    const cleanMessage = clampStr(message, 2000);

    if (cleanName.length < 2 || !isValidEmail(cleanEmail) || cleanSubject.length < 2 || cleanMessage.length < 4) {
      showToast('يرجى استيفاء جميع الحقول المطلوبة بشكل صحيح', 'error');
      return;
    }

    setSending(true);
    const msgId = `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    try {
      await setDoc(doc(db, 'contactMessages', msgId), {
        userId: user.uid,
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        subject: cleanSubject,
        message: cleanMessage,
        status: 'new',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSubject('');
      setMessage('');
      showToast('تم إرسال رسالتك بنجاح، سنرد عليك قريباً', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `contactMessages/${msgId}`);
    } finally {
      setSending(false);
    }
  };

  const whatsappContacts = getActiveWhatsAppContacts(settings.whatsappNumber, whatsappNumbers);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-white">تواصل معنا</h1>
        <p className="text-sm text-neutral-400">فريق خدمة العملاء جاهز للرد على استفساراتكم وطلبات الشركات</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-[#141414] border border-white/10 rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-white">الدعم الفوري</h2>
            <p className="text-sm text-neutral-300 leading-relaxed">
              للاستفسار عن المنتجات أو متابعة حالة الشحن وبوليصة التوصيل يمكنك مراسلتنا مباشرة على واتساب أو البريد الإلكتروني.
            </p>
            <div className="space-y-2.5 pt-2">
              {whatsappContacts.map((c, idx) => (
                <a
                  key={c.id}
                  href={buildWhatsAppUrl(
                    c.phoneNumber,
                    `مرحباً ${c.labelAr} في ${settings.storeName || 'MemoStore'}، لدي استفسار.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackConversionEvent('whatsapp_click', { source: 'contact_page', label: c.labelAr })}
                  className={`w-full flex items-center justify-between gap-3 px-5 py-3 text-sm font-bold rounded-xl transition-colors ${
                    idx === 0
                      ? 'bg-[#D4AF37] text-[#0B0B0B] hover:bg-[#E5C158]'
                      : 'bg-[#0B0B0B] border border-[#D4AF37]/40 text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0B0B0B]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span className="truncate">{whatsappContacts.length > 1 ? c.labelAr : 'مراسلة واتساب مباشرة'}</span>
                  </span>
                  <span className="text-xs font-mono-num shrink-0" dir="ltr">
                    +{c.phoneNumber}
                  </span>
                </a>
              ))}
              <a
                href={`mailto:${settings.supportEmail}`}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 border border-white/15 text-white text-sm font-semibold rounded-xl hover:border-[#D4AF37]/50 transition-colors"
              >
                <Mail className="w-4 h-4 text-[#D4AF37]" />
                <span dir="ltr">{settings.supportEmail}</span>
              </a>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="lg:col-span-7 bg-[#141414] border border-white/10 rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-white">أرسل رسالة للإدارة</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs text-neutral-300 block">الاسم *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-neutral-300 block">رقم الهاتف (اختياري)</label>
              <input
                type="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white text-right font-mono-num focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-neutral-300 block">البريد الإلكتروني *</label>
            <input
              type="email"
              required
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white text-right focus:outline-none focus:border-[#D4AF37]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-neutral-300 block">الموضوع *</label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="استفسار عن منتج / متابعة شحنة / طلب جملة"
              className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-neutral-300 block">الرسالة *</label>
            <textarea
              rows={4}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl p-4 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
            />
          </div>
          <button
            type="submit"
            disabled={sending}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#D4AF37] text-[#0B0B0B] text-sm font-bold rounded-xl hover:bg-[#E5C158] transition-colors cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>{user ? (sending ? 'جاري الإرسال...' : 'إرسال الرسالة') : 'سجّل الدخول لإرسال الرسالة'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
