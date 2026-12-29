import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Gift,
  HelpCircle,
  LifeBuoy,
  MessageSquare,
  Send,
  Share2,
  Users,
} from 'lucide-react';
import { formatDateAr, formatDateTimeAr, formatEGP } from '../../platform/constants';
import {
  adminReplySupportTicket,
  adminSaveReferralConfig,
  adminUpdateReferralStatus,
  createSupportTicket,
  ensureAffiliateReferralCode,
  getAffiliateReferralCode,
  resolveAndTrackAffiliateLink,
} from '../../platform/operations';
import { usePlatform } from '../../platform/PlatformContext';
import type {
  AffiliateReferral,
  ReferralConfig,
  ReferralRewardType,
  ReferralStatus,
  SupportTicket,
  SupportTicketStatus,
} from '../../platform/types';
import { BrandLogoMark } from './BrandLogo';
import { KpiBlock } from './DashboardLayout';

const REFERRAL_STATUS_LABELS: Record<ReferralStatus, { label: string; cls: string }> = {
  pending: { label: 'قيد المراجعة', cls: 'bg-[#FFF7E6] text-[#B45309] border-[#F59E0B]/30' },
  active: { label: 'نشط', cls: 'bg-[#E9FAFC] text-[#0E8FA3] border-[#27C6DA]/40' },
  qualified: { label: 'مؤهل للمكافأة', cls: 'bg-[#EEF0FD] text-[#3346D3] border-[#3346D3]/30' },
  rewarded: { label: 'تمت المكافأة', cls: 'bg-[#E8F7F0] text-[#16A36A] border-[#16A36A]/30' },
  rejected: { label: 'مرفوض', cls: 'bg-[#FDECEC] text-[#E5484D] border-[#E5484D]/30' },
};

const TICKET_STATUS_LABELS: Record<SupportTicketStatus, { label: string; cls: string }> = {
  open: { label: 'مفتوحة', cls: 'bg-[#EEF0FD] text-[#3346D3] border-[#3346D3]/30' },
  in_progress: { label: 'قيد المتابعة', cls: 'bg-[#FFF7E6] text-[#B45309] border-[#F59E0B]/30' },
  resolved: { label: 'تم الحل', cls: 'bg-[#E8F7F0] text-[#16A36A] border-[#16A36A]/30' },
  closed: { label: 'مغلقة', cls: 'bg-[#F1F3FA] text-[#55607A] border-[#E7EAF3]' },
};

export function AffiliateLinkRedirectPage({ linkId }: { linkId: string }) {
  const { navigate } = usePlatform();
  const [status, setStatus] = useState<'loading' | 'not_found'>('loading');

  useEffect(() => {
    let active = true;
    const key = `ms_lk_clicked_${linkId}`;
    const alreadyClicked = sessionStorage.getItem(key) === '1';

    resolveAndTrackAffiliateLink(linkId, !alreadyClicked)
      .then((res) => {
        if (!active) return;
        if (!res) {
          setStatus('not_found');
          return;
        }
        try {
          sessionStorage.setItem(key, '1');
        } catch {
          // ignore storage errors
        }
        navigate(`/product/${encodeURIComponent(res.productId)}`);
      })
      .catch(() => {
        if (active) setStatus('not_found');
      });

    return () => {
      active = false;
    };
  }, [linkId, navigate]);

  if (status === 'not_found') {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-4">
        <div className="ds-card p-8 space-y-4">
          <BrandLogoMark size={44} className="mx-auto" idPrefix="lk-nf" />
          <h1 className="text-xl font-bold text-[#20254A]">الرابط التسويقي غير متاح</h1>
          <p className="text-sm text-[#55607A]">قد يكون الرابط محذوفاً أو غير صحيح. يمكنك تصفح جميع المنتجات المعتمدة من الكتالوج.</p>
          <button
            type="button"
            onClick={() => navigate('/products')}
            className="px-6 py-2.5 text-sm ds-btn-primary cursor-pointer"
          >
            استعراض المنتجات
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-24 text-center space-y-4">
      <div className="ds-card p-8 space-y-3">
        <BrandLogoMark size={44} className="mx-auto" idPrefix="lk-load" />
        <p className="text-sm font-semibold text-[#3346D3]">جارٍ تحويلك إلى صفحة المنتج...</p>
      </div>
    </div>
  );
}

export function AffiliateReferralsSection({
  userUid,
  isApproved,
  referrals,
  referralConfig,
  onCopy,
}: {
  userUid: string;
  isApproved: boolean;
  referrals: AffiliateReferral[];
  referralConfig: ReferralConfig;
  onCopy: (text: string, label: string) => void;
}) {
  const [codeReady, setCodeReady] = useState(false);
  const referralCode = getAffiliateReferralCode(userUid);
  const inviteUrl = `${window.location.origin}/join-affiliate?ref=${referralCode}`;

  useEffect(() => {
    if (!isApproved || !userUid) return;
    ensureAffiliateReferralCode(userUid)
      .then(() => setCodeReady(true))
      .catch(() => setCodeReady(false));
  }, [isApproved, userUid]);

  const registeredCount = referrals.length;
  const activeCount = referrals.filter((r) => r.status === 'active' || r.status === 'qualified' || r.status === 'rewarded').length;
  const pendingRewards = referrals
    .filter((r) => r.status === 'pending' || r.status === 'active' || r.status === 'qualified')
    .reduce((sum, r) => sum + (r.rewardAmount || 0), 0);
  const paidRewards = referrals
    .filter((r) => r.status === 'rewarded')
    .reduce((sum, r) => sum + (r.rewardAmount || 0), 0);

  const rewardSummary = !referralConfig.isEnabled
    ? 'برنامج الإحالات متوقف مؤقتاً من الإدارة'
    : referralConfig.rewardValue <= 0
    ? 'لم يتم تحديد قيمة المكافأة بعد من الإدارة'
    : referralConfig.rewardType === 'percent'
    ? `${referralConfig.rewardValue}% وفق شروط الإدارة`
    : formatEGP(referralConfig.rewardValue);

  const handleShare = async () => {
    const shareText = `انضم معي كمسوّق معتمد على منصة MemoStore Affiliate باستخدام كود الدعوة: ${referralCode}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'دعوة MemoStore Affiliate', text: shareText, url: inviteUrl });
        return;
      } catch {
        // Fallback to copy
      }
    }
    onCopy(inviteUrl, 'رابط الدعوة');
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiBlock label="المسجلون عبر رابطك" value={registeredCount} tone="info" icon={Users} />
        <KpiBlock label="الإحالات النشطة" value={activeCount} tone="violet" icon={CheckCircle2} />
        <KpiBlock label="مكافآت قيد الاستحقاق" value={formatEGP(pendingRewards)} tone="warning" icon={Gift} />
        <KpiBlock label="مكافآت معتمدة" value={formatEGP(paidRewards)} tone="success" icon={Gift} />
      </div>

      <div className="ds-card p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F1F3FA] pb-4">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-[#26324B]">رابط الدعوة وكود الإحالة الخاص بك</h2>
            <p className="text-xs text-[#55607A]">{referralConfig.conditionTextAr}</p>
          </div>
          <span className="px-3 py-1.5 rounded-xl bg-[#F2EEFD] text-[#7657E8] text-xs font-bold whitespace-nowrap">
            المكافأة الحالية: {rewardSummary}
          </span>
        </div>

        {!isApproved ? (
          <div className="p-4 rounded-xl bg-[#E9FAFC] border border-[#27C6DA]/40 text-xs text-[#26324B]">
            سيتم تفعيل كود الإحالة الخاص بك فور اعتماد حسابك من إدارة المنصة.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-4 p-4 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3] space-y-2">
              <p className="text-xs text-[#7B849A]">كود الإحالة</p>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-num text-lg font-extrabold text-[#3346D3]" dir="ltr">
                  {referralCode}
                </span>
                <button
                  type="button"
                  onClick={() => onCopy(referralCode, 'كود الإحالة')}
                  className="px-3 py-1.5 text-xs ds-btn-secondary inline-flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>نسخ</span>
                </button>
              </div>
              {codeReady && <p className="text-[11px] text-[#16A36A] font-medium">الكود مفعّل وجاهز للمشاركة</p>}
            </div>

            <div className="md:col-span-8 p-4 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3] space-y-2">
              <p className="text-xs text-[#7B849A]">رابط الدعوة الشخصي</p>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  readOnly
                  value={inviteUrl}
                  dir="ltr"
                  className="flex-1 px-3 py-2 text-xs ds-input font-mono-num bg-white"
                />
                <button
                  type="button"
                  onClick={() => onCopy(inviteUrl, 'رابط الدعوة')}
                  className="px-4 py-2 text-xs ds-btn-primary inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>نسخ الرابط</span>
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  className="px-4 py-2 text-xs ds-btn-cyan inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>مشاركة</span>
                </button>
              </div>
              <p className="text-[11px] text-[#7B849A]">
                لا تُصرف أي مكافأة تلقائياً قبل استيفاء ({referralConfig.minQualifiedOrders}) طلبات مؤهلة وموافقة الإدارة.
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <h3 className="text-base font-bold text-[#26324B]">سجل الإحالات ({referrals.length})</h3>
        <div className="ds-card overflow-x-auto">
          <table className="w-full text-sm text-right">
            <thead className="ds-table-head text-xs">
              <tr>
                <th className="py-3.5 px-4 font-semibold">المسوّق المحال</th>
                <th className="py-3.5 px-4 font-semibold">تاريخ التسجيل</th>
                <th className="py-3.5 px-4 font-semibold">الحالة</th>
                <th className="py-3.5 px-4 font-semibold">المكافأة</th>
                <th className="py-3.5 px-4 font-semibold">ملاحظة الإدارة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F3FA]">
              {referrals.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#7B849A]">
                    لم يسجل أي مسوق عبر رابط الدعوة الخاص بك حتى الآن.
                  </td>
                </tr>
              ) : (
                referrals.map((r) => {
                  const st = REFERRAL_STATUS_LABELS[r.status];
                  return (
                    <tr key={r.id} className="hover:bg-[#FAFBFD]">
                      <td className="py-3.5 px-4 font-semibold text-[#26324B]">{r.referredName}</td>
                      <td className="py-3.5 px-4 text-xs text-[#7B849A]">{formatDateAr(r.createdAt)}</td>
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex px-2.5 py-1 rounded-lg border text-xs font-semibold ${st.cls}`}>
                          {st.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono-num font-bold text-[#16A36A]">{formatEGP(r.rewardAmount)}</td>
                      <td className="py-3.5 px-4 text-xs text-[#55607A]">{r.conditionNote || '—'}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function AffiliateSupportSection({
  userUid,
  userName,
  userEmail,
  tickets,
  supportPhone,
  supportEmail,
  onToast,
}: {
  userUid: string;
  userName: string;
  userEmail: string;
  tickets: SupportTicket[];
  supportPhone: string;
  supportEmail: string;
  onToast: (text: string, type?: 'success' | 'error' | 'info') => void;
}) {
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('استفسار عام');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (subject.trim().length < 3 || message.trim().length < 5) {
      onToast('يرجى إدخال عنوان وتفاصيل كافية للرسالة.', 'error');
      return;
    }
    setSending(true);
    try {
      await createSupportTicket({
        userUid,
        userName,
        userEmail,
        userRole: 'affiliate',
        subject,
        category,
        message,
      });
      setSubject('');
      setMessage('');
      onToast('تم إرسال تذكرة الدعم بنجاح وسيتم الرد عليك قريباً', 'success');
    } catch {
      onToast('تعذر إرسال التذكرة حالياً. حاول مرة أخرى.', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="lg:col-span-7 ds-card p-6 space-y-4">
          <div className="flex items-center gap-2.5 border-b border-[#F1F3FA] pb-3">
            <div className="w-9 h-9 rounded-xl bg-[#EEF0FD] text-[#3346D3] flex items-center justify-center">
              <LifeBuoy className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#26324B]">فتح تذكرة دعم جديدة</h2>
              <p className="text-xs text-[#7B849A]">تواصل مباشرة مع فريق MemoStore Affiliate</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1.5 text-sm">
              <span className="font-semibold text-[#26324B]">نوع الاستفسار</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 ds-input"
              >
                <option value="استفسار عام">استفسار عام</option>
                <option value="الطلبات والشحن">الطلبات والشحن</option>
                <option value="العمولات والسحب">العمولات والسحب</option>
                <option value="روابط التسويق والإحالات">روابط التسويق والإحالات</option>
                <option value="مشكلة تقنية">مشكلة تقنية</option>
              </select>
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="font-semibold text-[#26324B]">عنوان التذكرة *</span>
              <input
                required
                minLength={3}
                maxLength={160}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="مثال: استفسار حول طلب سحب"
                className="w-full px-3.5 py-2.5 ds-input"
              />
            </label>
          </div>

          <label className="block space-y-1.5 text-sm">
            <span className="font-semibold text-[#26324B]">تفاصيل المشكلة أو الاستفسار *</span>
            <textarea
              required
              minLength={5}
              maxLength={2000}
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="اكتب رقم الطلب أو تفاصيل استفسارك بوضوح..."
              className="w-full px-3.5 py-2.5 ds-input"
            />
          </label>

          <button
            type="submit"
            disabled={sending}
            className="px-6 py-2.5 text-sm ds-btn-primary inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>{sending ? 'جارٍ الإرسال...' : 'إرسال التذكرة'}</span>
          </button>
        </form>

        <div className="lg:col-span-5 space-y-4">
          <div className="ds-card p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <HelpCircle className="w-5 h-5 text-[#7657E8]" />
              <h3 className="text-sm font-bold text-[#26324B]">قنوات التواصل الرسمية</h3>
            </div>
            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3]">
                <p className="text-[#7B849A]">هاتف الدعم</p>
                <p className="font-mono-num font-bold text-[#26324B] mt-1" dir="ltr">
                  {supportPhone || '—'}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3]">
                <p className="text-[#7B849A]">البريد الإلكتروني</p>
                <p className="font-mono-num font-bold text-[#3346D3] mt-1 break-all" dir="ltr">
                  {supportEmail || '—'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-base font-bold text-[#26324B] flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[#3346D3]" />
          <span>تذاكر الدعم السابقة ({tickets.length})</span>
        </h3>
        {tickets.length === 0 ? (
          <div className="ds-card p-10 text-center text-sm text-[#7B849A]">
            لم تقم بفتح أي تذاكر دعم بعد.
          </div>
        ) : (
          <div className="space-y-3">
            {tickets.map((t) => {
              const st = TICKET_STATUS_LABELS[t.status];
              return (
                <div key={t.id} className="ds-card p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-[#26324B]">{t.subject}</p>
                      <p className="text-xs text-[#7B849A] mt-0.5">
                        {t.category} · {formatDateTimeAr(t.createdAt)}
                      </p>
                    </div>
                    <span className={`px-2.5 py-1 rounded-lg border text-xs font-semibold ${st.cls}`}>
                      {st.label}
                    </span>
                  </div>
                  <p className="text-sm text-[#55607A] whitespace-pre-line">{t.message}</p>
                  {t.adminReply && (
                    <div className="p-3.5 rounded-xl bg-[#E8F7F0] border border-[#16A36A]/25 space-y-1">
                      <p className="text-xs font-bold text-[#16A36A]">رد الإدارة:</p>
                      <p className="text-sm text-[#26324B] whitespace-pre-line">{t.adminReply}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminReferralSupportPanel({
  adminUid,
  adminEmail,
}: {
  adminUid: string;
  adminEmail: string;
}) {
  const { referralConfig, referrals, supportTickets, showToast } = usePlatform();
  const [isEnabled, setIsEnabled] = useState(referralConfig.isEnabled);
  const [rewardType, setRewardType] = useState<ReferralRewardType>(referralConfig.rewardType);
  const [rewardValue, setRewardValue] = useState(String(referralConfig.rewardValue));
  const [minOrders, setMinOrders] = useState(String(referralConfig.minQualifiedOrders));
  const [conditionTextAr, setConditionTextAr] = useState(referralConfig.conditionTextAr);
  const [savingCfg, setSavingCfg] = useState(false);

  const [replyDrafts, setReplyDrafts] = useState<Record<string, { status: SupportTicketStatus; reply: string }>>({});
  const [refDrafts, setRefDrafts] = useState<Record<string, { status: ReferralStatus; reward: string; note: string }>>({});

  useEffect(() => {
    setIsEnabled(referralConfig.isEnabled);
    setRewardType(referralConfig.rewardType);
    setRewardValue(String(referralConfig.rewardValue));
    setMinOrders(String(referralConfig.minQualifiedOrders));
    setConditionTextAr(referralConfig.conditionTextAr);
  }, [referralConfig]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCfg(true);
    try {
      await adminSaveReferralConfig({
        config: {
          isEnabled,
          rewardType,
          rewardValue: Number(rewardValue) || 0,
          minQualifiedOrders: Number(minOrders) || 0,
          conditionTextAr,
        },
        adminUid,
        adminEmail,
      });
      showToast('تم حفظ إعدادات برنامج الإحالات بنجاح', 'success');
    } catch {
      showToast('تعذر حفظ إعدادات الإحالات', 'error');
    } finally {
      setSavingCfg(false);
    }
  };

  return (
    <div className="space-y-8">
      <form onSubmit={handleSaveConfig} className="ds-card p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#26324B]">إعدادات برنامج الإحالات ومكافآت المسوقين</h3>
            <p className="text-xs text-[#7B849A]">تُصرف مكافآت الإحالة بعد موافقة الإدارة فقط ولا تُضاف تلقائياً.</p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#26324B] cursor-pointer">
            <input type="checkbox" checked={isEnabled} onChange={(e) => setIsEnabled(e.target.checked)} className="w-4 h-4 accent-[#3346D3]" />
            <span>تفعيل البرنامج</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[#26324B]">نوع المكافأة</span>
            <select
              value={rewardType}
              onChange={(e) => setRewardType(e.target.value as ReferralRewardType)}
              className="w-full px-3 py-2 text-sm ds-input"
            >
              <option value="fixed">مبلغ ثابت (ج.م)</option>
              <option value="percent">نسبة مئوية (%)</option>
            </select>
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[#26324B]">قيمة المكافأة</span>
            <input
              type="number"
              min={0}
              max={rewardType === 'percent' ? 50 : 100000}
              step="0.5"
              value={rewardValue}
              onChange={(e) => setRewardValue(e.target.value)}
              className="w-full px-3 py-2 text-sm ds-input font-mono-num"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[#26324B]">أقل عدد طلبات مؤهلة</span>
            <input
              type="number"
              min={0}
              max={1000}
              value={minOrders}
              onChange={(e) => setMinOrders(e.target.value)}
              className="w-full px-3 py-2 text-sm ds-input font-mono-num"
            />
          </label>
        </div>

        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-[#26324B]">نص الشروط الظاهر للمسوّق</span>
          <input
            value={conditionTextAr}
            onChange={(e) => setConditionTextAr(e.target.value)}
            maxLength={400}
            className="w-full px-3 py-2 text-sm ds-input"
          />
        </label>

        <button type="submit" disabled={savingCfg} className="px-5 py-2 text-xs ds-btn-primary cursor-pointer disabled:opacity-60">
          {savingCfg ? 'جارٍ الحفظ...' : 'حفظ إعدادات الإحالات'}
        </button>
      </form>

      {referrals.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-base font-bold text-[#26324B]">مراجعة الإحالات ({referrals.length})</h3>
          <div className="space-y-3">
            {referrals.map((r) => {
              const draft = refDrafts[r.id] || {
                status: r.status,
                reward: String(r.rewardAmount || 0),
                note: r.conditionNote || '',
              };
              return (
                <div key={r.id} className="ds-card p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-center text-xs">
                  <div className="md:col-span-3">
                    <p className="font-bold text-[#26324B]">{r.referredName}</p>
                    <p className="text-[#7B849A] font-mono-num">كود: {r.referrerCode}</p>
                  </div>
                  <select
                    value={draft.status}
                    onChange={(e) => setRefDrafts((p) => ({ ...p, [r.id]: { ...draft, status: e.target.value as ReferralStatus } }))}
                    className="md:col-span-2 px-2.5 py-2 ds-input"
                  >
                    <option value="pending">قيد المراجعة</option>
                    <option value="active">نشط</option>
                    <option value="qualified">مؤهل</option>
                    <option value="rewarded">تمت المكافأة</option>
                    <option value="rejected">مرفوض</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    value={draft.reward}
                    onChange={(e) => setRefDrafts((p) => ({ ...p, [r.id]: { ...draft, reward: e.target.value } }))}
                    placeholder="المكافأة"
                    className="md:col-span-2 px-2.5 py-2 ds-input font-mono-num"
                  />
                  <input
                    value={draft.note}
                    onChange={(e) => setRefDrafts((p) => ({ ...p, [r.id]: { ...draft, note: e.target.value } }))}
                    placeholder="ملاحظة"
                    className="md:col-span-3 px-2.5 py-2 ds-input"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      await adminUpdateReferralStatus({
                        referral: r,
                        status: draft.status,
                        rewardAmount: Number(draft.reward) || 0,
                        conditionNote: draft.note,
                        adminUid,
                        adminEmail,
                      });
                      showToast('تم تحديث حالة الإحالة', 'success');
                    }}
                    className="md:col-span-2 px-3 py-2 ds-btn-primary cursor-pointer"
                  >
                    حفظ
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {supportTickets.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-base font-bold text-[#26324B]">تذاكر الدعم الواردة ({supportTickets.length})</h3>
          <div className="space-y-3">
            {supportTickets.map((t) => {
              const draft = replyDrafts[t.id] || { status: t.status, reply: t.adminReply || '' };
              return (
                <div key={t.id} className="ds-card p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap justify-between gap-2">
                    <div>
                      <p className="font-bold text-sm text-[#26324B]">{t.subject}</p>
                      <p className="text-[#7B849A]">
                        {t.userName} ({t.userEmail}) · {t.category}
                      </p>
                    </div>
                    <span className={`px-2.5 py-1 rounded-lg border font-semibold ${TICKET_STATUS_LABELS[t.status].cls}`}>
                      {TICKET_STATUS_LABELS[t.status].label}
                    </span>
                  </div>
                  <p className="text-[#55607A]">{t.message}</p>
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
                    <select
                      value={draft.status}
                      onChange={(e) => setReplyDrafts((p) => ({ ...p, [t.id]: { ...draft, status: e.target.value as SupportTicketStatus } }))}
                      className="md:col-span-3 px-2.5 py-2 ds-input"
                    >
                      <option value="open">مفتوحة</option>
                      <option value="in_progress">قيد المتابعة</option>
                      <option value="resolved">تم الحل</option>
                      <option value="closed">مغلقة</option>
                    </select>
                    <input
                      value={draft.reply}
                      onChange={(e) => setReplyDrafts((p) => ({ ...p, [t.id]: { ...draft, reply: e.target.value } }))}
                      placeholder="اكتب رد الإدارة..."
                      className="md:col-span-7 px-2.5 py-2 ds-input"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        await adminReplySupportTicket({
                          ticket: t,
                          status: draft.status,
                          adminReply: draft.reply,
                          adminUid,
                          adminEmail,
                        });
                        showToast('تم حفظ رد الدعم', 'success');
                      }}
                      className="md:col-span-2 px-3 py-2 ds-btn-primary cursor-pointer"
                    >
                      إرسال الرد
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
