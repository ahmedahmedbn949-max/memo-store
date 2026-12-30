import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  CreditCard,
  Crown,
  ExternalLink,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Users,
  XCircle,
  Zap,
} from 'lucide-react';
import { KpiBlock } from './DashboardLayout';
import { MemoAiMark } from './MemoAiLogo';
import {
  adminFetchPaymobOverview,
  adminLoadMemoAiConfig,
  adminLoadMemoAiOverview,
  adminResetUserUsage,
  adminSaveMemoAiConfig,
  adminSetUserSubscription,
  adminTestGeminiConnection,
  DEFAULT_MEMO_AI_CONFIG,
  MEMO_AI_MODELS,
  PLAN_LABELS_AR,
  ROLE_LABELS_AR,
  type GeminiDiagnosticResult,
  type MemoAiConfig,
  type MemoAiModel,
  type MemoAiPlanId,
  type MemoAiSubscription,
  type MemoAiSubscriptionStatus,
  type MemoAiUsage,
  type VerifiedPaymobTx,
} from '../../platform/memoAi';
import { usePlatform } from '../../platform/PlatformContext';

const inputCls = 'w-full px-3.5 py-2.5 text-sm ds-input';

export function AdminMemoAiSection() {
  const { user, merchants, affiliates, navigate, showToast } = usePlatform();

  const [config, setConfig] = useState<MemoAiConfig>(DEFAULT_MEMO_AI_CONFIG);
  const [subscriptions, setSubscriptions] = useState<MemoAiSubscription[]>([]);
  const [usages, setUsages] = useState<MemoAiUsage[]>([]);
  const [convCount, setConvCount] = useState(0);
  const [msgCount, setMsgCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Manual subscription assignment form
  const [selectedPartnerKey, setSelectedPartnerKey] = useState('');
  const [manualUid, setManualUid] = useState('');
  const [manualEmail, setManualEmail] = useState('');
  const [manualName, setManualName] = useState('');
  const [assignPlan, setAssignPlan] = useState<MemoAiPlanId>('pro');
  const [assignStatus, setAssignStatus] = useState<MemoAiSubscriptionStatus>('active');
  const [assignExpiry, setAssignExpiry] = useState('');
  const [assignNote, setAssignNote] = useState('');
  const [assigning, setAssigning] = useState(false);

  // Live Gemini diagnostic & Paymob status
  const [diagBusy, setDiagBusy] = useState(false);
  const [diagResult, setDiagResult] = useState<GeminiDiagnosticResult | null>(null);
  const [paymobInfo, setPaymobInfo] = useState<{
    configured: boolean;
    cardReady: boolean;
    walletReady: boolean;
    missingEnvVars: string[];
    pendingOrdersCount: number;
    verifiedPayments: VerifiedPaymobTx[];
  } | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cfg, overview, paymobRes] = await Promise.all([
        adminLoadMemoAiConfig(),
        adminLoadMemoAiOverview(),
        user ? adminFetchPaymobOverview(user).catch(() => null) : Promise.resolve(null),
      ]);
      setConfig(cfg);
      setSubscriptions(overview.subscriptions);
      setUsages(overview.usages);
      setConvCount(overview.conversationCount);
      setMsgCount(overview.messageCount);
      if (paymobRes) setPaymobInfo(paymobRes);
    } catch {
      showToast('تعذر تحميل إعدادات وإحصائيات Memo AI', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast, user]);

  const handleTestGemini = async () => {
    if (!user) return;
    setDiagBusy(true);
    try {
      const result = await adminTestGeminiConnection(user, config.model);
      setDiagResult(result);
      showToast(result.message, result.ok ? 'success' : 'error');
    } catch {
      setDiagResult({ ok: false, message: 'تعذر تنفيذ اختبار الاتصال بالخادم.' });
      showToast('تعذر تنفيذ اختبار الاتصال بالخادم', 'error');
    } finally {
      setDiagBusy(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const partnerOptions = useMemo(() => {
    const out: Array<{ key: string; uid: string; name: string; email: string; role: string }> = [];
    for (const m of merchants) {
      out.push({ key: `m:${m.ownerUid}`, uid: m.ownerUid, name: m.businessName || m.ownerName, email: m.email, role: 'تاجر' });
    }
    for (const a of affiliates) {
      out.push({ key: `a:${a.userUid}`, uid: a.userUid, name: a.fullName, email: a.email, role: 'مسوّق' });
    }
    return out;
  }, [merchants, affiliates]);

  const handleSelectPartner = (key: string) => {
    setSelectedPartnerKey(key);
    const found = partnerOptions.find((p) => p.key === key);
    if (found) {
      setManualUid(found.uid);
      setManualEmail(found.email);
      setManualName(found.name);
    }
  };

  const handleSaveConfig = async () => {
    setSaving(true);
    try {
      await adminSaveMemoAiConfig(config);
      showToast('تم حفظ إعدادات Memo AI والباقات بنجاح', 'success');
    } catch {
      showToast('تعذر حفظ إعدادات Memo AI. تأكد من صلاحيات الإدارة وقواعد Firestore.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAssignSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const uid = manualUid.trim();
    if (!uid) {
      showToast('يرجى اختيار شريك أو إدخال معرف المستخدم (UID)', 'error');
      return;
    }
    setAssigning(true);
    try {
      await adminSetUserSubscription({
        userUid: uid,
        userEmail: manualEmail.trim(),
        userName: manualName.trim() || uid,
        planId: assignPlan,
        status: assignStatus,
        expiresAt: assignExpiry.trim(),
        note: assignNote.trim(),
        adminUid: user.uid,
      });
      showToast('تم تحديث باقة المستخدم بنجاح', 'success');
      setAssignNote('');
      await loadAll();
    } catch {
      showToast('تعذر تحديث الباقة. تحقق من صحة UID.', 'error');
    } finally {
      setAssigning(false);
    }
  };

  const handleResetUsage = async (u: MemoAiUsage) => {
    try {
      await adminResetUserUsage(u.userUid, u.userRole, u.planId);
      showToast('تم تصفير عداد الاستخدام للمستخدم', 'success');
      await loadAll();
    } catch {
      showToast('تعذر تصفير عداد الاستخدام', 'error');
    }
  };

  const updatePlanField = <K extends keyof MemoAiConfig['plans']['free']>(
    planId: MemoAiPlanId,
    field: K,
    value: MemoAiConfig['plans']['free'][K]
  ) => {
    setConfig((prev) => ({
      ...prev,
      plans: {
        ...prev.plans,
        [planId]: {
          ...prev.plans[planId],
          [field]: value,
        },
      },
    }));
  };

  const paidActiveCount = subscriptions.filter(
    (s) => s.status === 'active' && (s.planId === 'pro' || s.planId === 'premium')
  ).length;
  const totalLoggedMessages = usages.reduce((acc, u) => acc + (u.totalCount || 0), 0);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <MemoAiMark size={44} idPrefix="adm-mai" />
          <div>
            <h2 className="text-2xl font-extrabold text-[#20254A]">إدارة Memo AI</h2>
            <p className="text-sm text-[#55607A]">
              التحكم في تشغيل المساعد، صلاحيات الأدوار، الباقات والحدود اليومية والشهرية، وإحصائيات الاستخدام.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/memo-ai')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold rounded-xl border border-[#3346D3]/30 bg-white text-[#3346D3] hover:bg-[#EEF0FD] cursor-pointer"
          >
            <ExternalLink className="w-4 h-4" />
            <span>فتح Memo AI</span>
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={loadAll}
            className="p-2.5 rounded-xl border border-[#E7EAF3] bg-white text-[#55607A] hover:text-[#20254A] cursor-pointer"
            title="تحديث البيانات"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Real Usage KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiBlock label="المستخدمون النشطون" value={usages.length} tone="primary" icon={Users} />
        <KpiBlock label="إجمالي المحادثات" value={convCount} tone="violet" icon={MessageSquare} />
        <KpiBlock label="إجمالي الرسائل" value={Math.max(msgCount, totalLoggedMessages)} tone="cyan" icon={Activity} />
        <KpiBlock label="اشتراكات Pro/Premium" value={paidActiveCount} tone="success" icon={Crown} />
      </div>

      {/* Global Controls & Model */}
      <div className="ds-card p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E7EAF3] pb-4">
          <div>
            <h3 className="text-lg font-extrabold text-[#20254A]">التحكم العام وإعدادات النموذج</h3>
            <p className="text-xs text-[#7B849A] mt-0.5">يُطبق فوراً على جميع المحادثات الجديدة في الخادم.</p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveConfig}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs ds-btn-primary cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'جارٍ الحفظ...' : 'حفظ جميع الإعدادات'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { key: 'enabled' as const, label: 'التشغيل العام (Kill Switch)', desc: 'إيقاف أو تشغيل الخدمة للجميع' },
            { key: 'merchantEnabled' as const, label: 'تفعيل للتجار', desc: 'إتاحة المساعد لحسابات التجار' },
            { key: 'affiliateEnabled' as const, label: 'تفعيل للمسوقين', desc: 'إتاحة المساعد لحسابات المسوقين' },
            { key: 'adminEnabled' as const, label: 'تفعيل للإدارة', desc: 'إتاحة المساعد لحساب الإدارة' },
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-start justify-between gap-3 p-4 rounded-2xl border border-[#E7EAF3] bg-[#FAFBFD] cursor-pointer"
            >
              <div>
                <p className="text-sm font-bold text-[#20254A]">{item.label}</p>
                <p className="text-[11px] text-[#7B849A] mt-1">{item.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={config[item.key]}
                onChange={(e) => setConfig((prev) => ({ ...prev, [item.key]: e.target.checked }))}
                className="w-5 h-5 accent-[#3346D3] mt-0.5 cursor-pointer"
              />
            </label>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#26324B]">نموذج الذكاء الاصطناعي (Gemini)</label>
            <select
              value={config.model}
              onChange={(e) => setConfig((prev) => ({ ...prev, model: e.target.value as MemoAiModel }))}
              className={inputCls}
            >
              {MEMO_AI_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} — {m.note}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#26324B]">مدة الاحتفاظ بالمحادثات (بالأيام)</label>
            <input
              type="number"
              min={1}
              max={365}
              value={config.retentionDays}
              onChange={(e) => setConfig((prev) => ({ ...prev, retentionDays: Number(e.target.value) || 90 }))}
              className={inputCls}
            />
          </div>
        </div>

        {/* Live Gemini Diagnostic (no API key input UI, zero quota deduction) */}
        <div className="pt-4 border-t border-[#E7EAF3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-[#55607A]">
            <p className="font-bold text-[#20254A]">اختبار اتصال Gemini الحي (بدون خصم من الحصص)</p>
            <p className="mt-0.5">يتحقق فعلياً من استجابة النموذج المختار ({config.model}) من الخادم.</p>
          </div>
          <button
            type="button"
            disabled={diagBusy}
            onClick={handleTestGemini}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl border border-[#3346D3]/30 bg-[#EEF0FD] text-[#3346D3] hover:bg-[#E1E5FC] cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <Zap className="w-4 h-4" />
            <span>{diagBusy ? 'جارٍ الاختبار...' : 'اختبار الاتصال الآن'}</span>
          </button>
        </div>

        {diagResult && (
          <div
            className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
              diagResult.ok
                ? 'bg-[#E8F7F0] border-[#16A36A]/30 text-[#127A50]'
                : 'bg-[#FDECEC] border-[#E5484D]/30 text-[#B42318]'
            }`}
          >
            {diagResult.ok ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> : <XCircle className="w-4 h-4 shrink-0 mt-0.5" />}
            <div className="space-y-0.5">
              <p className="font-bold">{diagResult.message}</p>
              {diagResult.sample && <p className="opacity-90">عينة الرد: "{diagResult.sample}"</p>}
            </div>
          </div>
        )}
      </div>

      {/* Egypt Paymob Payment Gateway Status */}
      {paymobInfo && (
        <div className="ds-card p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E7EAF3] pb-3">
            <div className="flex items-center gap-2.5">
              <CreditCard className="w-5 h-5 text-[#3346D3]" />
              <div>
                <h3 className="text-base font-extrabold text-[#20254A]">بوابة الدفع الإلكتروني (Paymob — مصر)</h3>
                <p className="text-xs text-[#7B849A]">بطاقات بنكية / ميزة / محافظ إلكترونية · تحقق HMAC-SHA512 · منع تكرار المعاملات</p>
              </div>
            </div>
            <span className={`text-xs font-bold ${paymobInfo.configured ? 'text-[#16A36A]' : 'text-[#B45309]'}`}>
              {paymobInfo.configured ? 'متصلة وجاهزة' : 'بانتظار مفاتيح Paymob الحقيقية'}
            </span>
          </div>

          {!paymobInfo.configured ? (
            <div className="p-4 rounded-xl bg-[#FEF6E7] border border-[#F59E0B]/30 text-xs text-[#92400E] space-y-1.5">
              <p className="font-bold">لا يتم استخدام أي مفاتيح تجريبية أو دفع وهمي.</p>
              <p>لتفعيل الدفع الإلكتروني الحقيقي، أضف المتغيرات التالية في <span dir="ltr" className="font-mono font-bold">Settings &gt; Secrets</span>:</p>
              <p dir="ltr" className="font-mono text-[11px] pt-1 break-all">
                {paymobInfo.missingEnvVars.join(' · ')}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3]">
                <p className="text-[#7B849A]">البطاقات / ميزة</p>
                <p className={`font-bold mt-1 ${paymobInfo.cardReady ? 'text-[#16A36A]' : 'text-[#7B849A]'}`}>
                  {paymobInfo.cardReady ? 'مفعّلة' : 'غير مكتملة'}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3]">
                <p className="text-[#7B849A]">المحافظ الإلكترونية</p>
                <p className={`font-bold mt-1 ${paymobInfo.walletReady ? 'text-[#16A36A]' : 'text-[#7B849A]'}`}>
                  {paymobInfo.walletReady ? 'مفعّلة' : 'غير مكتملة'}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3]">
                <p className="text-[#7B849A]">طلبات قيد الانتظار</p>
                <p className="font-bold mt-1 tabular-nums">{paymobInfo.pendingOrdersCount}</p>
              </div>
              <div className="p-3 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3]">
                <p className="text-[#7B849A]">معاملات مؤكدة (Webhook)</p>
                <p className="font-bold mt-1 tabular-nums">{paymobInfo.verifiedPayments.length}</p>
              </div>
            </div>
          )}

          {paymobInfo.verifiedPayments.length > 0 && (
            <div className="overflow-x-auto border border-[#E7EAF3] rounded-xl">
              <table className="w-full text-xs text-start">
                <thead className="bg-[#FAFBFD] text-[#7B849A]">
                  <tr>
                    <th className="px-3 py-2 text-start font-bold">رقم العملية</th>
                    <th className="px-3 py-2 text-start font-bold">المستخدم</th>
                    <th className="px-3 py-2 text-start font-bold">الباقة</th>
                    <th className="px-3 py-2 text-start font-bold">المبلغ</th>
                    <th className="px-3 py-2 text-start font-bold">تفعيل</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3FA]">
                  {paymobInfo.verifiedPayments.map((tx) => (
                    <tr key={tx.txId}>
                      <td className="px-3 py-2 font-mono" dir="ltr">{tx.txId}</td>
                      <td className="px-3 py-2">{tx.userName}</td>
                      <td className="px-3 py-2 font-bold text-[#3346D3]">{PLAN_LABELS_AR[tx.planId]}</td>
                      <td className="px-3 py-2 tabular-nums">{tx.amountEgp} ج.م</td>
                      <td className="px-3 py-2">
                        <button
                          type="button"
                          onClick={() => {
                            setManualUid(tx.userUid);
                            setManualEmail(tx.userEmail);
                            setManualName(tx.userName);
                            setAssignPlan(tx.planId);
                            setAssignStatus('active');
                            setAssignNote(`Paymob TX #${tx.txId}`);
                            showToast('تم تعبئة بيانات المعاملة في نموذج التفعيل أدناه', 'info');
                          }}
                          className="text-[#3346D3] font-bold hover:underline cursor-pointer"
                        >
                          تعبئة للتفعيل
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Plans Configuration */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-[#7657E8]" />
          <h3 className="text-lg font-extrabold text-[#20254A]">إدارة الباقات والحدود (Free / Pro / Premium)</h3>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {(['free', 'pro', 'premium'] as MemoAiPlanId[]).map((planId) => {
            const p = config.plans[planId];
            return (
              <div key={planId} className="ds-card p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-[#E7EAF3] pb-3">
                  <span className="font-extrabold text-[#20254A]">{PLAN_LABELS_AR[planId]}</span>
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#55607A] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={p.isEnabled}
                      onChange={(e) => updatePlanField(planId, 'isEnabled', e.target.checked)}
                      className="accent-[#3346D3]"
                    />
                    مفعّلة
                  </label>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#55607A]">اسم الباقة</label>
                  <input
                    type="text"
                    value={p.nameAr}
                    onChange={(e) => updatePlanField(planId, 'nameAr', e.target.value)}
                    className={inputCls}
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#55607A]">السعر (ج.م)</label>
                    <input
                      type="number"
                      min={0}
                      value={p.priceEgp}
                      onChange={(e) => updatePlanField(planId, 'priceEgp', Math.max(0, Number(e.target.value) || 0))}
                      className={inputCls}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#55607A]">حد يومي</label>
                    <input
                      type="number"
                      min={0}
                      value={p.dailyLimit}
                      onChange={(e) => updatePlanField(planId, 'dailyLimit', Math.max(0, Math.floor(Number(e.target.value) || 0)))}
                      className={inputCls}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#55607A]">حد شهري</label>
                    <input
                      type="number"
                      min={0}
                      value={p.monthlyLimit}
                      onChange={(e) => updatePlanField(planId, 'monthlyLimit', Math.max(0, Math.floor(Number(e.target.value) || 0)))}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#55607A]">المميزات (سطر لكل ميزة)</label>
                  <textarea
                    rows={3}
                    value={p.featuresAr.join('\n')}
                    onChange={(e) =>
                      updatePlanField(
                        planId,
                        'featuresAr',
                        e.target.value
                          .split('\n')
                          .map((s) => s.trim())
                          .filter(Boolean)
                      )
                    }
                    className={inputCls}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Assign Subscription Form */}
      <form onSubmit={handleAssignSubscription} className="ds-card p-6 space-y-5">
        <div>
          <h3 className="text-lg font-extrabold text-[#20254A]">تخصيص باقة لمستخدم (ترقية / تعليق يدوي)</h3>
          <p className="text-xs text-[#7B849A] mt-0.5">
            لا يمكن لأي مستخدم ترقية باقته بنفسه؛ التفعيل يتم حصراً من لوحة الإدارة حتى يتم ربط بوابة دفع إلكترونية.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#26324B]">اختر تاجر أو مسوّق</label>
            <select value={selectedPartnerKey} onChange={(e) => handleSelectPartner(e.target.value)} className={inputCls}>
              <option value="">-- اختيار من القائمة --</option>
              {partnerOptions.map((p) => (
                <option key={p.key} value={p.key}>
                  [{p.role}] {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#26324B]">معرّف المستخدم (UID)</label>
            <input
              type="text"
              dir="ltr"
              value={manualUid}
              onChange={(e) => setManualUid(e.target.value)}
              placeholder="Firebase UID"
              className={inputCls}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#26324B]">الاسم</label>
            <input
              type="text"
              value={manualName}
              onChange={(e) => setManualName(e.target.value)}
              placeholder="اسم الشريك"
              className={inputCls}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#26324B]">الباقة</label>
            <select value={assignPlan} onChange={(e) => setAssignPlan(e.target.value as MemoAiPlanId)} className={inputCls}>
              <option value="free">المجانية (Free)</option>
              <option value="pro">الاحترافية (Pro)</option>
              <option value="premium">المتقدمة (Premium)</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#26324B]">الحالة</label>
            <select value={assignStatus} onChange={(e) => setAssignStatus(e.target.value as MemoAiSubscriptionStatus)} className={inputCls}>
              <option value="active">نشطة</option>
              <option value="suspended">معلقة</option>
              <option value="expired">منتهية</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#26324B]">تاريخ الانتهاء (اختياري)</label>
            <input
              type="date"
              value={assignExpiry}
              onChange={(e) => setAssignExpiry(e.target.value)}
              className={inputCls}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#26324B]">ملاحظة إدارية</label>
            <input
              type="text"
              value={assignNote}
              onChange={(e) => setAssignNote(e.target.value)}
              placeholder="مثلاً: تحويل بنكي مرجع #..."
              className={inputCls}
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={assigning}
          className="px-5 py-2.5 text-xs ds-btn-primary cursor-pointer disabled:opacity-60"
        >
          {assigning ? 'جارٍ التحديث...' : 'تفعيل / تحديث الباقة'}
        </button>
      </form>

      {/* Subscriptions & Usage Tables */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="ds-card overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E7EAF3]">
            <h3 className="text-sm font-extrabold text-[#20254A]">الاشتراكات المفعّلة يدوياً ({subscriptions.length})</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-[#FAFBFD] text-[#7B849A]">
                <tr>
                  <th className="px-4 py-3 text-start font-bold">المستخدم</th>
                  <th className="px-4 py-3 text-start font-bold">الباقة</th>
                  <th className="px-4 py-3 text-start font-bold">الحالة</th>
                  <th className="px-4 py-3 text-start font-bold">الانتهاء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3FA]">
                {subscriptions.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-[#7B849A]">
                      لا توجد اشتراكات مخصصة بعد (الجميع على الباقة المجانية).
                    </td>
                  </tr>
                ) : (
                  subscriptions.map((s) => (
                    <tr key={s.userUid}>
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#20254A]">{s.userName || s.userUid}</p>
                        <p className="text-[11px] text-[#7B849A]" dir="ltr">{s.userEmail || s.userUid}</p>
                      </td>
                      <td className="px-4 py-3 font-bold text-[#3346D3]">{PLAN_LABELS_AR[s.planId] || s.planId}</td>
                      <td className="px-4 py-3">{s.status === 'active' ? 'نشطة' : s.status === 'suspended' ? 'معلقة' : 'منتهية'}</td>
                      <td className="px-4 py-3 tabular-nums">{s.expiresAt || 'غير محدد'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="ds-card overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E7EAF3]">
            <h3 className="text-sm font-extrabold text-[#20254A]">إحصائيات استخدام الحسابات ({usages.length})</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-[#FAFBFD] text-[#7B849A]">
                <tr>
                  <th className="px-4 py-3 text-start font-bold">الحساب</th>
                  <th className="px-4 py-3 text-start font-bold">اليوم</th>
                  <th className="px-4 py-3 text-start font-bold">الشهر</th>
                  <th className="px-4 py-3 text-start font-bold">إجمالي</th>
                  <th className="px-4 py-3 text-start font-bold">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3FA]">
                {usages.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-[#7B849A]">
                      لا يوجد استخدام مسجّل بعد.
                    </td>
                  </tr>
                ) : (
                  usages.map((u) => (
                    <tr key={u.userUid}>
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#20254A]">{ROLE_LABELS_AR[u.userRole] || u.userRole}</p>
                        <p className="text-[11px] text-[#7B849A] truncate max-w-[140px]" dir="ltr">{u.userUid}</p>
                      </td>
                      <td className="px-4 py-3 tabular-nums font-bold">{u.dailyCount}</td>
                      <td className="px-4 py-3 tabular-nums">{u.monthlyCount}</td>
                      <td className="px-4 py-3 tabular-nums">{u.totalCount}</td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => handleResetUsage(u)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#3346D3] hover:underline cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          تصفير
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
