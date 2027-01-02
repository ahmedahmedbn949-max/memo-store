import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Crown,
  ExternalLink,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldAlert,
  Sparkles,
  Users,
  XCircle,
  Zap,
} from 'lucide-react';
import { KpiBlock } from './DashboardLayout';
import { MemoAiMark } from './MemoAiLogo';
import {
  adminFetchPaymobOverview,
  adminLoadMemoAiConfigWithMeta,
  adminLoadMemoAiOverview,
  adminResetUserUsage,
  adminSaveMemoAiConfig,
  adminSetUserSubscription,
  adminTestGeminiConnection,
  DEFAULT_MEMO_AI_CONFIG,
  fetchGeminiServerHealth,
  MEMO_AI_MODELS,
  PLAN_LABELS_AR,
  ROLE_LABELS_AR,
  type GeminiDiagnosticResult,
  type GeminiServerHealthStatus,
  type MemoAiConfig,
  type MemoAiModel,
  type MemoAiPlanId,
  type MemoAiSubscription,
  type MemoAiSubscriptionStatus,
  type MemoAiUsage,
  type PaymobAdminOverview,
} from '../../platform/memoAi';
import { getArabicFirestoreErrorMessage } from '../../firebase';
import { usePlatform } from '../../platform/PlatformContext';

const inputCls = 'w-full px-3.5 py-2.5 text-sm ds-input';

class AdminMemoAiErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return {
      hasError: true,
      message: error?.message || 'حدث خطأ غير متوقع داخل قسم إدارة Memo AI.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[AdminMemoAi] Render error caught:', {
      name: error?.name || 'Error',
      message: error?.message || String(error),
      componentStack: info?.componentStack?.split('\n').slice(0, 5).join('\n'),
    });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="ds-card border-[#E5484D]/30 p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#FDECEC] text-[#E5484D] flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-extrabold text-[#20254A]">تعذر عرض قسم إدارة Memo AI</h3>
          <p className="text-sm text-[#55607A] max-w-md mx-auto">
            حدث خطأ أثناء عرض هذا القسم دون التأثير على باقي لوحة الإدارة. يمكنك إعادة المحاولة الآن.
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs ds-btn-primary cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>إعادة المحاولة</span>
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function AdminMemoAiSection() {
  return (
    <AdminMemoAiErrorBoundary>
      <AdminMemoAiSectionInner />
    </AdminMemoAiErrorBoundary>
  );
}

function AdminMemoAiSectionInner() {
  const { user, authReady, isAdmin, merchants, affiliates, navigate, showToast } = usePlatform();

  const [config, setConfig] = useState<MemoAiConfig>(DEFAULT_MEMO_AI_CONFIG);
  const [configExists, setConfigExists] = useState<boolean | null>(null);
  const [subscriptions, setSubscriptions] = useState<MemoAiSubscription[]>([]);
  const [usages, setUsages] = useState<MemoAiUsage[]>([]);
  const [convCount, setConvCount] = useState(0);
  const [msgCount, setMsgCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [paymobError, setPaymobError] = useState<string | null>(null);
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

  // Live Gemini diagnostic, server key status & Paymob status
  const [diagBusy, setDiagBusy] = useState(false);
  const [diagResult, setDiagResult] = useState<GeminiDiagnosticResult | null>(null);
  const [serverHealth, setServerHealth] = useState<GeminiServerHealthStatus | null>(null);
  const [paymobInfo, setPaymobInfo] = useState<PaymobAdminOverview | null>(null);
  const activeLoadIdRef = useRef(0);

  const loadAll = useCallback(async () => {
    if (!authReady || !user || !isAdmin) return;
    const reqId = ++activeLoadIdRef.current;
    setLoading(true);
    setLoadError(null);
    setPaymobError(null);

    const [cfgRes, overviewRes, paymobRes, healthRes] = await Promise.allSettled([
      adminLoadMemoAiConfigWithMeta(),
      adminLoadMemoAiOverview(),
      adminFetchPaymobOverview(user),
      fetchGeminiServerHealth(),
    ]);

    if (reqId !== activeLoadIdRef.current) return;

    if (healthRes.status === 'fulfilled') {
      setServerHealth(healthRes.value);
    }

    const errors: string[] = [];

    if (cfgRes.status === 'fulfilled') {
      setConfig(cfgRes.value.config);
      setConfigExists(cfgRes.value.exists);
    } else {
      const reason = cfgRes.reason;
      console.error('[AdminMemoAi] Failed loading memo_ai_config:', {
        code: (reason as { code?: string })?.code,
        message: reason instanceof Error ? reason.message : String(reason),
      });
      errors.push(getArabicFirestoreErrorMessage(reason, 'تعذر قراءة إعدادات Memo AI.'));
    }

    if (overviewRes.status === 'fulfilled') {
      setSubscriptions(overviewRes.value.subscriptions);
      setUsages(overviewRes.value.usages);
      setConvCount(overviewRes.value.conversationCount);
      setMsgCount(overviewRes.value.messageCount);
    } else {
      const reason = overviewRes.reason;
      console.error('[AdminMemoAi] Failed loading overview collections:', {
        code: (reason as { code?: string })?.code,
        message: reason instanceof Error ? reason.message : String(reason),
      });
      errors.push(getArabicFirestoreErrorMessage(reason, 'تعذر تحميل إحصائيات الاستخدام والمحادثات.'));
    }

    if (paymobRes.status === 'fulfilled') {
      setPaymobInfo(paymobRes.value);
    } else {
      const reason = paymobRes.reason;
      const msg = reason instanceof Error ? reason.message : 'تعذر قراءة حالة بوابة الدفع Paymob.';
      console.warn('[AdminMemoAi] Failed loading Paymob status:', { message: msg });
      setPaymobInfo(null);
      setPaymobError(msg);
    }

    if (errors.length > 0) {
      const combined = Array.from(new Set(errors)).join(' · ');
      setLoadError(combined);
      showToast('حدث خطأ أثناء تحميل بعض بيانات إدارة Memo AI', 'error');
    }

    setLoading(false);
  }, [authReady, isAdmin, showToast, user]);

  const handleTestGemini = async () => {
    if (!user || !isAdmin) return;
    setDiagBusy(true);
    try {
      const [health, result] = await Promise.all([
        fetchGeminiServerHealth(),
        adminTestGeminiConnection(user, config.model),
      ]);
      setServerHealth(health);
      setDiagResult(result);
      showToast(result.message, result.ok ? 'success' : 'error');
    } catch (err) {
      console.error('[AdminMemoAi] Gemini diagnostic exception:', {
        message: err instanceof Error ? err.message : String(err),
      });
      setDiagResult({ ok: false, errorCode: 'connection_failed', errorCategory: 'connection', message: 'تعذر تنفيذ اختبار الاتصال بالخادم.' });
      showToast('تعذر تنفيذ اختبار الاتصال بالخادم', 'error');
    } finally {
      setDiagBusy(false);
    }
  };

  useEffect(() => {
    if (!authReady) return;
    if (!user || !isAdmin) {
      setLoading(false);
      return;
    }
    loadAll();
  }, [authReady, isAdmin, loadAll, user]);

  const partnerOptions = useMemo(() => {
    const out: Array<{ key: string; uid: string; name: string; email: string; role: string }> = [];
    const seen = new Set<string>();
    for (const m of Array.isArray(merchants) ? merchants : []) {
      const uid = typeof m?.ownerUid === 'string' ? m.ownerUid.trim() : '';
      if (!uid) continue;
      const key = `m:${uid}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        key,
        uid,
        name: m.businessName || m.ownerName || uid,
        email: m.email || '',
        role: 'تاجر',
      });
    }
    for (const a of Array.isArray(affiliates) ? affiliates : []) {
      const uid = typeof a?.userUid === 'string' ? a.userUid.trim() : '';
      if (!uid) continue;
      const key = `a:${uid}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        key,
        uid,
        name: a.fullName || uid,
        email: a.email || '',
        role: 'مسوّق',
      });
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
    if (!user || !isAdmin) return;
    setSaving(true);
    try {
      await adminSaveMemoAiConfig(config);
      setConfigExists(true);
      showToast('تم حفظ إعدادات Memo AI والباقات بنجاح', 'success');
    } catch (err) {
      console.error('[AdminMemoAi] Failed saving memo_ai_config:', {
        code: (err as { code?: string })?.code,
        message: err instanceof Error ? err.message : String(err),
      });
      showToast(
        getArabicFirestoreErrorMessage(err, 'تعذر حفظ إعدادات Memo AI. تأكد من صلاحيات الإدارة وقواعد Firestore.'),
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAssignSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;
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
    } catch (err) {
      console.error('[AdminMemoAi] Failed assigning subscription:', {
        code: (err as { code?: string })?.code,
        message: err instanceof Error ? err.message : String(err),
      });
      showToast(getArabicFirestoreErrorMessage(err, 'تعذر تحديث الباقة. تحقق من صحة UID.'), 'error');
    } finally {
      setAssigning(false);
    }
  };

  const handleResetUsage = async (u: MemoAiUsage) => {
    if (!user || !isAdmin) return;
    try {
      await adminResetUserUsage(u.userUid, u.userRole, u.planId);
      showToast('تم تصفير عداد الاستخدام للمستخدم', 'success');
      await loadAll();
    } catch (err) {
      console.error('[AdminMemoAi] Failed resetting usage:', {
        code: (err as { code?: string })?.code,
        message: err instanceof Error ? err.message : String(err),
      });
      showToast(getArabicFirestoreErrorMessage(err, 'تعذر تصفير عداد الاستخدام'), 'error');
    }
  };

  const updatePlanField = <K extends keyof MemoAiConfig['plans']['free']>(
    planId: MemoAiPlanId,
    field: K,
    value: MemoAiConfig['plans']['free'][K]
  ) => {
    setConfig((prev) => {
      const currentPlan = prev.plans?.[planId] || DEFAULT_MEMO_AI_CONFIG.plans[planId];
      return {
        ...prev,
        plans: {
          ...prev.plans,
          [planId]: {
            ...currentPlan,
            [field]: value,
          },
        },
      };
    });
  };

  if (!authReady) {
    return (
      <div className="ds-card p-10 text-center text-sm text-[#55607A]">
        جارٍ التحقق من صلاحيات الإدارة...
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="ds-card border-[#E5484D]/30 p-8 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-[#FDECEC] text-[#E5484D] flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-extrabold text-[#20254A]">غير مصرح لك بالوصول إلى إدارة Memo AI</h3>
        <p className="text-sm text-[#55607A]">هذا القسم مخصص لحساب مدير المنصة فقط.</p>
      </div>
    );
  }

  const paidActiveCount = subscriptions.filter(
    (s) => s.status === 'active' && (s.planId === 'pro' || s.planId === 'premium')
  ).length;
  const totalLoggedMessages = usages.reduce((acc, u) => acc + (Number.isFinite(u.totalCount) ? u.totalCount : 0), 0);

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
            className="p-2.5 rounded-xl border border-[#E7EAF3] bg-white text-[#55607A] hover:text-[#20254A] cursor-pointer disabled:opacity-60"
            title="تحديث البيانات"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Inline Load Error Banner */}
      {loadError && (
        <div className="p-4 rounded-2xl bg-[#FDECEC] border border-[#E5484D]/30 text-[#B42318] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">تعذر تحميل بعض بيانات إدارة Memo AI</p>
              <p className="mt-0.5 opacity-90">{loadError}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={loadAll}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E5484D]/30 text-[#B42318] font-bold cursor-pointer hover:bg-[#FFF5F5] whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>إعادة المحاولة</span>
          </button>
        </div>
      )}

      {/* First-time default config notice */}
      {!loading && configExists === false && !loadError && (
        <div className="p-4 rounded-2xl bg-[#EEF0FD] border border-[#3346D3]/25 text-[#20254A] text-xs flex items-start gap-2.5">
          <Sparkles className="w-4 h-4 text-[#3346D3] shrink-0 mt-0.5" />
          <p>
            لم يتم حفظ وثيقة إعدادات مخصصة (<span dir="ltr" className="font-mono font-bold">memo_ai_config/main</span>) بعد — يتم عرض الإعدادات الافتراضية الآمنة الآن. اضغط <strong>حفظ جميع الإعدادات</strong> لتثبيتها في قاعدة البيانات.
          </p>
        </div>
      )}

      {/* Real Usage KPIs */}
      <div className="space-y-2">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiBlock label="المستخدمون النشطون" value={usages.length} tone="primary" icon={Users} />
          <KpiBlock label="إجمالي المحادثات" value={convCount} tone="violet" icon={MessageSquare} />
          <KpiBlock label="إجمالي الرسائل" value={Math.max(msgCount, totalLoggedMessages)} tone="cyan" icon={Activity} />
          <KpiBlock label="اشتراكات Pro/Premium" value={paidActiveCount} tone="success" icon={Crown} />
        </div>
        <p className="text-[11px] text-[#7B849A]">
          الأرقام أعلاه مستخرجة فعلياً من Firestore (حتى 500 محادثة). تفاصيل تكلفة التوكنات والفوترة الفعلية تُعرض من لوحة Google AI Studio / Cloud Billing ولا يتم عرض أي أرقام تقديرية أو وهمية.
        </p>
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

        {/* Gemini API Connection Status & Live Diagnostic (Interactions REST over HTTPS; zero quota deduction) */}
        <div className="pt-4 border-t border-[#E7EAF3] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-[#55607A] space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-bold text-[#20254A]">حالة اتصال Gemini API (Interactions REST — بدون خصم من الحصص)</p>
                {serverHealth && (
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-lg border ${
                      !serverHealth.ok
                        ? 'bg-[#FDECEC] border-[#E5484D]/30 text-[#B42318]'
                        : serverHealth.geminiConfigured
                        ? 'bg-[#E8F7F0] border-[#16A36A]/30 text-[#127A50]'
                        : 'bg-[#FEF6E7] border-[#F59E0B]/35 text-[#B45309]'
                    }`}
                  >
                    {!serverHealth.ok
                      ? 'تعذر الوصول للخادم'
                      : serverHealth.geminiConfigured
                      ? 'GEMINI_API_KEY مهيأ على الخادم'
                      : 'GEMINI_API_KEY غير مهيأ على الخادم'}
                  </span>
                )}
              </div>
              <p>
                يرسل طلباً فعلياً عبر <span dir="ltr" className="font-mono font-semibold">POST /api/memo-ai/admin/test-connection</span> إلى الخادم للتحقق من النموذج ({config.model}) دون إظهار المفتاح في المتصفح.
              </p>
            </div>
            <button
              type="button"
              disabled={diagBusy}
              onClick={handleTestGemini}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl border border-[#3346D3]/30 bg-[#EEF0FD] text-[#3346D3] hover:bg-[#E1E5FC] cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {diagResult ? <RefreshCw className={`w-4 h-4 ${diagBusy ? 'animate-spin' : ''}`} /> : <Zap className="w-4 h-4" />}
              <span>{diagBusy ? 'جارٍ الاختبار...' : diagResult ? 'إعادة الاختبار' : 'اختبار الاتصال الآن'}</span>
            </button>
          </div>
          {serverHealth && serverHealth.ok && !serverHealth.geminiConfigured && !diagResult && (
            <div className="p-3 rounded-xl bg-[#FEF6E7] border border-[#F59E0B]/35 text-xs text-[#92400E]">
              مفتاح <span dir="ltr" className="font-mono font-bold">GEMINI_API_KEY</span> غير مضبوط في متغيرات البيئة على الخادم. أضفه من لوحة Vercel (<span dir="ltr" className="font-mono">Settings → Environment Variables</span>) ثم أعد النشر، وبعدها اضغط <strong>اختبار الاتصال الآن</strong>.
            </div>
          )}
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
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold">
                  {diagResult.ok
                    ? 'نجاح الاتصال'
                    : diagResult.errorCode === 'api_key_missing'
                    ? 'المفتاح غير موجود'
                    : diagResult.errorCode === 'api_key_invalid'
                    ? 'المفتاح غير صالح'
                    : diagResult.errorCode === 'quota_exceeded'
                    ? 'تجاوز الحصة (HTTP 429)'
                    : diagResult.errorCode === 'timeout'
                    ? 'انتهت مهلة الاتصال'
                    : diagResult.errorCategory === 'method_not_allowed'
                    ? 'خطأ HTTP Method (405)'
                    : diagResult.errorCategory === 'auth'
                    ? 'خطأ مصادقة وصلاحيات'
                    : diagResult.errorCategory === 'connection'
                    ? 'فشل الاتصال بالخادم'
                    : diagResult.errorCategory === 'provider'
                    ? 'خطأ مزود Gemini'
                    : 'فشل اختبار الاتصال'}
                </span>
                {typeof diagResult.httpStatus === 'number' && (
                  <span dir="ltr" className="font-mono text-[11px] opacity-80">HTTP {diagResult.httpStatus}</span>
                )}
                {typeof diagResult.latencyMs === 'number' && (
                  <span dir="ltr" className="font-mono text-[11px] opacity-80">{diagResult.latencyMs}ms</span>
                )}
              </div>
              <p className="leading-relaxed">{diagResult.message}</p>
              <p dir="ltr" className="font-mono text-[11px] opacity-75 break-all">
                {diagResult.method || 'POST'} {diagResult.endpoint || '/api/memo-ai/admin/test-connection'} · Interactions REST
              </p>
              {!diagResult.ok && (diagResult.requestOrigin || diagResult.contentType || diagResult.allowHeader) && (
                <p dir="ltr" className="font-mono text-[10px] opacity-70 break-all">
                  {[
                    diagResult.requestOrigin ? `Origin: ${diagResult.requestOrigin}` : '',
                    diagResult.contentType ? `Content-Type: ${diagResult.contentType}` : '',
                    diagResult.allowHeader ? `Allow: ${diagResult.allowHeader}` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
              {diagResult.ok && diagResult.sample && <p className="opacity-90">عينة الرد: "{diagResult.sample}"</p>}
              {!diagResult.ok && (
                <p className="opacity-85">لم يتم حفظ أو اعتماد أي إعدادات نتيجة هذا الفحص الفاشل.</p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Egypt Paymob Payment Gateway Status */}
      {(paymobInfo || paymobError) && (
        <div className="ds-card p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E7EAF3] pb-3">
            <div className="flex items-center gap-2.5">
              <CreditCard className="w-5 h-5 text-[#3346D3]" />
              <div>
                <h3 className="text-base font-extrabold text-[#20254A]">بوابة الدفع الإلكتروني (Paymob — مصر)</h3>
                <p className="text-xs text-[#7B849A]">بطاقات بنكية / ميزة / محافظ إلكترونية · تحقق HMAC-SHA512 · منع تكرار المعاملات</p>
              </div>
            </div>
            <span
              className={`text-xs font-bold ${
                paymobError
                  ? 'text-[#B42318]'
                  : paymobInfo?.configured
                  ? 'text-[#16A36A]'
                  : 'text-[#B45309]'
              }`}
            >
              {paymobError
                ? 'تعذر الاتصال بخدمة Paymob'
                : paymobInfo?.configured
                ? 'متصلة وجاهزة'
                : 'بانتظار مفاتيح Paymob الحقيقية'}
            </span>
          </div>

          {paymobError && !paymobInfo && (
            <div className="p-3.5 rounded-xl bg-[#FDECEC] border border-[#E5484D]/30 text-xs text-[#B42318]">
              {paymobError}
            </div>
          )}

          {paymobInfo && (() => {
            const missingVars = Array.isArray(paymobInfo.missingEnvVars) ? paymobInfo.missingEnvVars : [];
            const verifiedTxs = Array.isArray(paymobInfo.verifiedPayments) ? paymobInfo.verifiedPayments : [];
            return (
              <>
                {!paymobInfo.configured ? (
                  <div className="p-4 rounded-xl bg-[#FEF6E7] border border-[#F59E0B]/30 text-xs text-[#92400E] space-y-1.5">
                    <p className="font-bold">لا يتم استخدام أي مفاتيح تجريبية أو دفع وهمي.</p>
                    <p>لتفعيل الدفع الإلكتروني الحقيقي، أضف المتغيرات التالية في <span dir="ltr" className="font-mono font-bold">Settings &gt; Secrets</span>:</p>
                    {missingVars.length > 0 && (
                      <p dir="ltr" className="font-mono text-[11px] pt-1 break-all">
                        {missingVars.join(' · ')}
                      </p>
                    )}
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
                      <p className="font-bold mt-1 tabular-nums">{paymobInfo.pendingOrdersCount ?? 0}</p>
                    </div>
                    <div className="p-3 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3]">
                      <p className="text-[#7B849A]">معاملات مؤكدة (Webhook)</p>
                      <p className="font-bold mt-1 tabular-nums">{verifiedTxs.length}</p>
                    </div>
                  </div>
                )}

                {verifiedTxs.length > 0 && (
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
                        {verifiedTxs.map((tx) => (
                          <tr key={tx.txId}>
                            <td className="px-3 py-2 font-mono" dir="ltr">{tx.txId}</td>
                            <td className="px-3 py-2">{tx.userName || tx.userEmail || tx.userUid}</td>
                            <td className="px-3 py-2 font-bold text-[#3346D3]">{PLAN_LABELS_AR[tx.planId] || tx.planId}</td>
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
              </>
            );
          })()}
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
            const p = config.plans?.[planId] || DEFAULT_MEMO_AI_CONFIG.plans[planId];
            const featuresList = Array.isArray(p.featuresAr) ? p.featuresAr : [];
            return (
              <div key={planId} className="ds-card p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-[#E7EAF3] pb-3">
                  <span className="font-extrabold text-[#20254A]">{PLAN_LABELS_AR[planId]}</span>
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#55607A] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(p.isEnabled)}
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
                    value={p.nameAr || ''}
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
                      value={p.priceEgp ?? 0}
                      onChange={(e) => updatePlanField(planId, 'priceEgp', Math.max(0, Number(e.target.value) || 0))}
                      className={inputCls}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#55607A]">حد يومي</label>
                    <input
                      type="number"
                      min={0}
                      value={p.dailyLimit ?? 0}
                      onChange={(e) => updatePlanField(planId, 'dailyLimit', Math.max(0, Math.floor(Number(e.target.value) || 0)))}
                      className={inputCls}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#55607A]">حد شهري</label>
                    <input
                      type="number"
                      min={0}
                      value={p.monthlyLimit ?? 0}
                      onChange={(e) => updatePlanField(planId, 'monthlyLimit', Math.max(0, Math.floor(Number(e.target.value) || 0)))}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#55607A]">المميزات (سطر لكل ميزة)</label>
                  <textarea
                    rows={3}
                    value={featuresList.join('\n')}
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
