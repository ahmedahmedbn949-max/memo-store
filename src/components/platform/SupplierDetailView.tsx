import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  Edit3,
  ExternalLink,
  EyeOff,
  FileJson,
  Lock,
  Package,
  RefreshCw,
  ShieldCheck,
  XCircle,
  Zap,
} from 'lucide-react';
import { formatDateTimeAr, formatEGP, ORDER_STATUS_LABELS } from '../../platform/constants';
import { KpiBlock } from './DashboardLayout';
import {
  AUTH_TYPE_LABELS,
  CONNECTION_STATUS_LABELS,
  DEFAULT_ADAPTER_META,
  SUPPLIER_STATUS_LABELS,
  SUPPLIER_TYPE_LABELS,
  SYNC_ACTION_LABELS,
  SYNC_LOG_STATUS_LABELS,
  SYNC_METHOD_LABELS,
  adminSetSupplierProductApproval,
  checkSupplierEnvStatus,
  fetchSupplierProductsPreview,
  importSupplierProductsBatch,
  parseManualProductsJson,
  persistConnectionTestResult,
  runSupplierConnectionTest,
  type ImportableSupplierProduct,
  type SupplierConnectionTestResponse,
  type SupplierIntegrationRecord,
  type SupplierRecord,
  type SyncLogRecord,
} from '../../platform/suppliers';
import { usePlatform } from '../../platform/PlatformContext';
import type { MvOrder, MvProduct } from '../../platform/types';

type DetailTab = 'overview' | 'connection' | 'import' | 'products' | 'orders' | 'logs' | 'reports';

const inputCls = 'w-full px-3.5 py-2.5 text-sm ds-input';

interface SupplierDetailViewProps {
  supplier: SupplierRecord;
  integration: SupplierIntegrationRecord | null;
  supplierProducts: MvProduct[];
  supplierOrders: MvOrder[];
  syncLogs: SyncLogRecord[];
  onBack: () => void;
  onEdit: () => void;
  onReload: () => Promise<void>;
}

export function SupplierDetailView({
  supplier,
  integration,
  supplierProducts,
  supplierOrders,
  syncLogs,
  onBack,
  onEdit,
  onReload,
}: SupplierDetailViewProps) {
  const { user, platformConfig, showToast } = usePlatform();
  const [subTab, setSubTab] = useState<DetailTab>('overview');

  // Connection diagnostics
  const [testingConn, setTestingConn] = useState(false);
  const [testResult, setTestResult] = useState<SupplierConnectionTestResponse | null>(null);
  const [envStatus, setEnvStatus] = useState<Record<string, { allowed: boolean; configured: boolean }>>({});
  const [ephemeralKey, setEphemeralKey] = useState('');
  const [ephemeralSecret, setEphemeralSecret] = useState('');

  // Product import & preview state
  const [fetchingPreview, setFetchingPreview] = useState(false);
  const [importError, setImportError] = useState('');
  const [manualJson, setManualJson] = useState('');
  const [previewItems, setPreviewItems] = useState<ImportableSupplierProduct[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [publishApproved, setPublishApproved] = useState(false);
  const [importing, setImporting] = useState(false);
  const [togglingProductId, setTogglingProductId] = useState<string | null>(null);

  const effectiveIntegration: SupplierIntegrationRecord = integration || {
    supplierId: supplier.id,
    adapterKey: supplier.adapterKey,
    authType: DEFAULT_ADAPTER_META[supplier.adapterKey].defaultAuthType,
    apiBaseUrl: supplier.apiBaseUrl || '',
    productsEndpoint: DEFAULT_ADAPTER_META[supplier.adapterKey].defaultEndpoint,
    secretEnvKeyName: DEFAULT_ADAPTER_META[supplier.adapterKey].envKey,
    secretEnvSecretName: DEFAULT_ADAPTER_META[supplier.adapterKey].envSecret,
    syncMethod: supplier.syncMethod,
    autoApproveProducts: false,
    lastTestStatus: 'untested',
    updatedByUid: supplier.createdByUid,
  };

  useEffect(() => {
    if (!user) return;
    const names = [effectiveIntegration.secretEnvKeyName || '', effectiveIntegration.secretEnvSecretName || ''].filter(Boolean);
    if (names.length === 0) return;
    let active = true;
    checkSupplierEnvStatus(user, names)
      .then((res) => {
        if (active) setEnvStatus(res);
      })
      .catch(() => {
        // Ignore non-critical env indicator failure
      });
    return () => {
      active = false;
    };
  }, [user, effectiveIntegration.secretEnvKeyName, effectiveIntegration.secretEnvSecretName]);

  const existingByExternalId = useMemo(() => {
    const map = new Map<string, MvProduct>();
    for (const p of supplierProducts) {
      if (p.externalProductId) map.set(p.externalProductId.trim(), p);
    }
    return map;
  }, [supplierProducts]);

  const stats = useMemo(() => {
    const approvedCount = supplierProducts.filter((p) => p.status === 'approved' && p.isActive).length;
    const pendingCount = supplierProducts.filter((p) => p.status === 'pending_review').length;
    const totalStock = supplierProducts.reduce((s, p) => s + (p.stock || 0), 0);
    const deliveredOrders = supplierOrders.filter((o) => o.status === 'Delivered');
    const cancelledOrders = supplierOrders.filter((o) => o.status === 'Cancelled' || o.status === 'Returned');
    const grossSales = supplierOrders.reduce((s, o) => s + (o.totalAmount || 0), 0);
    const deliveredSales = deliveredOrders.reduce((s, o) => s + (o.totalAmount || 0), 0);
    const totalCommission = deliveredOrders.reduce((s, o) => s + (o.totalAffiliateCommission || 0), 0);
    const approvalRate = supplierProducts.length > 0 ? Math.round((approvedCount / supplierProducts.length) * 100) : 0;
    return {
      approvedCount,
      pendingCount,
      totalStock,
      deliveredCount: deliveredOrders.length,
      cancelledCount: cancelledOrders.length,
      grossSales,
      deliveredSales,
      totalCommission,
      approvalRate,
    };
  }, [supplierProducts, supplierOrders]);

  const handleTestConnection = async () => {
    if (!user) return;
    setTestingConn(true);
    setTestResult(null);
    try {
      const result = await runSupplierConnectionTest(user, {
        adapterKey: effectiveIntegration.adapterKey,
        authType: effectiveIntegration.authType,
        apiBaseUrl: effectiveIntegration.apiBaseUrl || supplier.apiBaseUrl,
        productsEndpoint: effectiveIntegration.productsEndpoint,
        apiKeyHeaderName: effectiveIntegration.apiKeyHeaderName,
        apiSecretHeaderName: effectiveIntegration.apiSecretHeaderName,
        secretEnvKeyName: effectiveIntegration.secretEnvKeyName,
        secretEnvSecretName: effectiveIntegration.secretEnvSecretName,
        transientApiKey: ephemeralKey.trim() || undefined,
        transientApiSecret: ephemeralSecret.trim() || undefined,
      });
      setTestResult(result);
      await persistConnectionTestResult({
        supplier,
        integration: effectiveIntegration,
        result,
        adminUid: user.uid,
        adminEmail: user.email || '',
      });
      await onReload();
      if (result.ok) {
        showToast('نجح اختبار الاتصال الفعلي مع المورد', 'success');
      } else {
        showToast(result.message, 'error');
      }
    } catch (err: any) {
      showToast(err?.message || 'تعذر تنفيذ اختبار الاتصال.', 'error');
    } finally {
      setTestingConn(false);
    }
  };

  const handleFetchFromApi = async () => {
    if (!user) return;
    setFetchingPreview(true);
    setImportError('');
    try {
      const res = await fetchSupplierProductsPreview(user, {
        adapterKey: effectiveIntegration.adapterKey,
        authType: effectiveIntegration.authType,
        apiBaseUrl: effectiveIntegration.apiBaseUrl || supplier.apiBaseUrl,
        productsEndpoint: effectiveIntegration.productsEndpoint,
        apiKeyHeaderName: effectiveIntegration.apiKeyHeaderName,
        apiSecretHeaderName: effectiveIntegration.apiSecretHeaderName,
        secretEnvKeyName: effectiveIntegration.secretEnvKeyName,
        secretEnvSecretName: effectiveIntegration.secretEnvSecretName,
        transientApiKey: ephemeralKey.trim() || undefined,
        transientApiSecret: ephemeralSecret.trim() || undefined,
      });
      if (!res.ok) {
        setImportError(res.message);
        setPreviewItems([]);
        setSelectedIds(new Set());
        return;
      }
      setPreviewItems(res.products);
      setSelectedIds(new Set(res.products.map((p) => p.externalProductId)));
      showToast(res.message, 'success');
    } catch (err: any) {
      setImportError(err?.message || 'فشل جلب المنتجات من واجهة المورد.');
    } finally {
      setFetchingPreview(false);
    }
  };

  const handleParseManualJson = () => {
    setImportError('');
    try {
      const items = parseManualProductsJson(manualJson);
      setPreviewItems(items);
      setSelectedIds(new Set(items.map((p) => p.externalProductId)));
      showToast(`تم تجهيز ${items.length} منتج للمعاينة قبل النشر`, 'success');
    } catch (err: any) {
      setImportError(err?.message || 'تعذر قراءة بيانات JSON.');
    }
  };

  const handleConfirmImport = async () => {
    if (!user) return;
    const chosen = previewItems.filter((p) => selectedIds.has(p.externalProductId));
    if (chosen.length === 0) {
      showToast('اختر منتجاً واحداً على الأقل للاستيراد.', 'info');
      return;
    }
    setImporting(true);
    try {
      const res = await importSupplierProductsBatch({
        supplier,
        items: chosen,
        existingProducts: supplierProducts,
        platformFeePercent: platformConfig.defaultPlatformFeePercent,
        defaultShippingCost: platformConfig.defaultShippingCost,
        publishApproved,
        adminUid: user.uid,
        adminEmail: user.email || '',
      });
      showToast(
        `تم الاستيراد بنجاح: ${res.created} جديد، ${res.updated} محدّث، ${res.skipped} متجاوز.`,
        'success'
      );
      setPreviewItems([]);
      setSelectedIds(new Set());
      setManualJson('');
      await onReload();
      setSubTab('products');
    } catch (err: any) {
      showToast(err?.message || 'تعذر حفظ المنتجات المستوردة.', 'error');
    } finally {
      setImporting(false);
    }
  };

  const handleToggleProductApproval = async (p: MvProduct, approve: boolean) => {
    setTogglingProductId(p.id);
    try {
      await adminSetSupplierProductApproval(p.id, approve);
      showToast(approve ? 'تم اعتماد المنتج وإظهاره للمسوقين' : 'تم إخفاء المنتج عن المسوقين', 'success');
    } catch {
      showToast('تعذر تحديث حالة المنتج.', 'error');
    } finally {
      setTogglingProductId(null);
    }
  };

  const statusBadge = (s: SupplierRecord['status']) => {
    if (s === 'active') return 'bg-[#E8F7F0] text-[#16A36A] border-[#16A36A]/20';
    if (s === 'paused') return 'bg-[#FFF6E5] text-[#B7791F] border-[#D69E2E]/25';
    return 'bg-[#F1F3FA] text-[#55607A] border-[#D7DEF5]';
  };

  const connBadge = (s: SupplierRecord['connectionStatus']) => {
    if (s === 'connected') return 'bg-[#E8F7F0] text-[#16A36A] border-[#16A36A]/20';
    if (s === 'failed') return 'bg-[#FDECEC] text-[#C62828] border-[#E5484D]/25';
    if (s === 'not_configured') return 'bg-[#FFF6E5] text-[#B7791F] border-[#D69E2E]/25';
    return 'bg-[#EEF0FD] text-[#3346D3] border-[#3346D3]/20';
  };

  const subTabs: Array<{ key: DetailTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { key: 'overview', label: 'البيانات الأساسية', icon: Activity },
    { key: 'connection', label: 'إعدادات الربط والاختبار', icon: ShieldCheck },
    { key: 'import', label: 'استيراد المنتجات', icon: Download },
    { key: 'products', label: `المنتجات (${supplierProducts.length})`, icon: Package },
    { key: 'orders', label: `الطلبات (${supplierOrders.length})`, icon: ClipboardList },
    { key: 'logs', label: `سجلات المزامنة (${syncLogs.length})`, icon: Clock },
    { key: 'reports', label: 'تقارير الأداء', icon: BarChart3 },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="ds-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-4 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="p-2 rounded-xl border border-[#E7EAF3] hover:bg-[#F7F8FF] text-[#20254A] shrink-0 cursor-pointer"
            aria-label="العودة لقائمة الموردين"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
          <div className="w-12 h-12 rounded-2xl bg-[#EEF0FD] border border-[#D7DEF5] flex items-center justify-center overflow-hidden shrink-0">
            {supplier.logoUrl ? (
              <img src={supplier.logoUrl} alt={supplier.name} className="w-full h-full object-cover" />
            ) : (
              <span className="text-lg font-extrabold text-[#3346D3]">{supplier.name.charAt(0)}</span>
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-extrabold text-[#20254A] truncate">{supplier.name}</h2>
              <span className={`px-2.5 py-0.5 text-[11px] font-bold rounded-full border ${statusBadge(supplier.status)}`}>
                {SUPPLIER_STATUS_LABELS[supplier.status]}
              </span>
              <span className={`px-2.5 py-0.5 text-[11px] font-bold rounded-full border ${connBadge(supplier.connectionStatus)}`}>
                {CONNECTION_STATUS_LABELS[supplier.connectionStatus]}
              </span>
            </div>
            <p className="text-xs text-[#55607A] mt-1">
              {SUPPLIER_TYPE_LABELS[supplier.supplierType]} · مهايئ:{' '}
              <span className="font-mono-num font-semibold text-[#3346D3]">{supplier.adapterKey}</span> · هامش الربح الافتراضي:{' '}
              <span className="font-mono-num font-bold">{supplier.defaultMarginPercent}%</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {supplier.websiteUrl && (
            <a
              href={supplier.websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs ds-btn-secondary"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>زيارة الموقع</span>
            </a>
          )}
          <button
            type="button"
            onClick={() => setSubTab('import')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs ds-btn-secondary cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>استيراد منتجات</span>
          </button>
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs ds-btn-primary cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>تعديل</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {subTabs.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setSubTab(t.key)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#3346D3] text-white border-[#3346D3] shadow-sm'
                  : 'bg-white text-[#55607A] border-[#E7EAF3] hover:bg-[#F7F8FF] hover:text-[#20254A]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab: Overview */}
      {subTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiBlock label="المنتجات المستوردة" value={supplierProducts.length} tone="primary" />
            <KpiBlock label="المنتجات المعتمدة" value={stats.approvedCount} tone="success" />
            <KpiBlock label="الطلبات المرتبطة" value={supplierOrders.length} tone="cyan" />
            <KpiBlock label="إجمالي مبيعات الطلبات" value={formatEGP(stats.grossSales)} tone="violet" />
          </div>

          <div className="ds-card p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h3 className="text-sm font-extrabold text-[#20254A]">معلومات المورد الأساسية</h3>
              <p className="text-sm text-[#55607A] leading-relaxed">
                {supplier.description || 'لا يوجد وصف مضاف لهذا المورد بعد.'}
              </p>
              <dl className="grid grid-cols-2 gap-3 text-xs pt-2">
                <div className="p-3 rounded-xl bg-[#F7F8FF]">
                  <dt className="text-[#7B849A]">طريقة المزامنة</dt>
                  <dd className="font-bold text-[#20254A] mt-0.5">{SYNC_METHOD_LABELS[supplier.syncMethod]}</dd>
                </div>
                <div className="p-3 rounded-xl bg-[#F7F8FF]">
                  <dt className="text-[#7B849A]">هامش الربح الافتراضي</dt>
                  <dd className="font-bold font-mono-num text-[#3346D3] mt-0.5">{supplier.defaultMarginPercent}%</dd>
                </div>
                <div className="p-3 rounded-xl bg-[#F7F8FF]">
                  <dt className="text-[#7B849A]">آخر مزامنة</dt>
                  <dd className="font-bold text-[#20254A] mt-0.5">
                    {supplier.lastSyncedAt ? new Date(supplier.lastSyncedAt).toLocaleString('ar-EG') : 'لم تتم بعد'}
                  </dd>
                </div>
                <div className="p-3 rounded-xl bg-[#F7F8FF]">
                  <dt className="text-[#7B849A]">نوع المهايئ</dt>
                  <dd className="font-bold text-[#20254A] mt-0.5">{DEFAULT_ADAPTER_META[supplier.adapterKey].labelAr}</dd>
                </div>
                {(supplier.contactName || supplier.contactPhone || supplier.contactEmail) && (
                  <div className="p-3 rounded-xl bg-[#F7F8FF] col-span-2 space-y-1">
                    <dt className="text-[#7B849A]">بيانات الاتصال بالمورد</dt>
                    <dd className="font-semibold text-[#20254A] flex flex-wrap items-center gap-x-4 gap-y-1">
                      {supplier.contactName && <span>{supplier.contactName}</span>}
                      {supplier.contactPhone && (
                        <span className="font-mono-num" dir="ltr">{supplier.contactPhone}</span>
                      )}
                      {supplier.contactEmail && (
                        <span className="font-mono-num text-[#3346D3]" dir="ltr">{supplier.contactEmail}</span>
                      )}
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-extrabold text-[#20254A]">حالة الاتصال الأخيرة</h3>
              <div className={`p-4 rounded-2xl border ${connBadge(supplier.connectionStatus)}`}>
                <p className="text-sm font-extrabold">{CONNECTION_STATUS_LABELS[supplier.connectionStatus]}</p>
                <p className="text-xs mt-1.5 leading-relaxed">
                  {supplier.connectionMessage || 'لم يتم تشغيل اختبار اتصال فعلي مع هذا المورد حتى الآن.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubTab('connection')}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs ds-btn-primary cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>الذهاب لاختبار الاتصال الفعلي</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Connection Settings & Live Test */}
      {subTab === 'connection' && (
        <div className="ds-card p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-[#20254A]">إعدادات الربط وفحص الاتصال الفعلي</h3>
              <p className="text-xs text-[#55607A] mt-0.5">
                جميع اتصالات الموردين تتم عبر الخادم الخلفي فقط (`HTTPS`) ولا يتم عرض أي نجاح إلا بعد استجابة فعلية من خادم المورد.
              </p>
            </div>
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={testingConn}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs ds-btn-primary cursor-pointer disabled:opacity-60"
            >
              {testingConn ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
              <span>{testingConn ? 'جارٍ اختبار الاتصال...' : 'اختبار الاتصال الفعلي'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-2xl bg-[#F7F8FF] border border-[#E7EAF3] space-y-2">
              <p className="font-bold text-[#20254A]">بيانات الواجهة</p>
              <p>Adapter: <span className="font-mono-num font-bold text-[#3346D3]">{effectiveIntegration.adapterKey}</span></p>
              <p>API Base URL: <span dir="ltr" className="font-mono-num text-[#26324B]">{effectiveIntegration.apiBaseUrl || 'غير مضبوط'}</span></p>
              <p>Endpoint: <span dir="ltr" className="font-mono-num text-[#26324B]">{effectiveIntegration.productsEndpoint || '—'}</span></p>
              <p>المصادقة: <span className="font-semibold">{AUTH_TYPE_LABELS[effectiveIntegration.authType]}</span></p>
            </div>

            <div className="p-4 rounded-2xl bg-[#F7F8FF] border border-[#E7EAF3] space-y-2">
              <p className="font-bold text-[#20254A] flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#3346D3]" />
                <span>حالة متغيرات البيئة على الخادم</span>
              </p>
              {[effectiveIntegration.secretEnvKeyName, effectiveIntegration.secretEnvSecretName]
                .filter(Boolean)
                .map((envName) => {
                  const st = envStatus[envName!];
                  return (
                    <div key={envName} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white border border-[#E7EAF3]">
                      <span dir="ltr" className="font-mono-num font-bold text-[#20254A]">{envName}</span>
                      <span className={`font-bold ${st?.configured ? 'text-[#16A36A]' : 'text-[#B7791F]'}`}>
                        {st ? (st.configured ? 'مضبوط ✓' : 'غير مضبوط') : 'قيد الفحص'}
                      </span>
                    </div>
                  );
                })}
              {!effectiveIntegration.secretEnvKeyName && !effectiveIntegration.secretEnvSecretName && (
                <p className="text-[#7B849A]">لا توجد متغيرات سرية مرتبطة بهذا الوضع.</p>
              )}
            </div>
          </div>

          {effectiveIntegration.adapterKey !== 'manual' && effectiveIntegration.authType !== 'none' && (
            <div className="p-4 rounded-2xl border border-[#D7DEF5] bg-[#FAFBFD] grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#55607A] mb-1">
                  API Key مؤقت لهذا الاختبار فقط (اختياري — لا يُحفظ)
                </label>
                <input
                  type="password"
                  dir="ltr"
                  autoComplete="off"
                  value={ephemeralKey}
                  onChange={(e) => setEphemeralKey(e.target.value)}
                  placeholder="اتركه فارغاً لاستخدام متغير الخادم"
                  className={inputCls}
                />
              </div>
              {effectiveIntegration.authType === 'api_key_and_secret' && (
                <div>
                  <label className="block text-[11px] font-bold text-[#55607A] mb-1">
                    API Secret مؤقت لهذا الاختبار فقط (اختياري — لا يُحفظ)
                  </label>
                  <input
                    type="password"
                    dir="ltr"
                    autoComplete="off"
                    value={ephemeralSecret}
                    onChange={(e) => setEphemeralSecret(e.target.value)}
                    placeholder="اتركه فارغاً لاستخدام متغير الخادم"
                    className={inputCls}
                  />
                </div>
              )}
            </div>
          )}

          {testResult && (
            <div
              className={`p-4 rounded-2xl border flex items-start gap-3 ${
                testResult.ok
                  ? 'bg-[#E8F7F0] border-[#16A36A]/30 text-[#0F5132]'
                  : 'bg-[#FDECEC] border-[#E5484D]/30 text-[#842029]'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-5 h-5 shrink-0 mt-0.5" />
              )}
              <div className="space-y-1 text-xs">
                <p className="font-extrabold">{testResult.ok ? 'نجح الاتصال الفعلي' : 'فشل التحقق من الاتصال'}</p>
                <p className="leading-relaxed">{testResult.message}</p>
                <p className="font-mono-num opacity-80">
                  {testResult.httpStatus ? `HTTP ${testResult.httpStatus} · ` : ''}
                  {typeof testResult.latencyMs === 'number' ? `${testResult.latencyMs}ms · ` : ''}
                  {new Date(testResult.checkedAt).toLocaleString('ar-EG')}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab: Import Products with Preview & Deduplication */}
      {subTab === 'import' && (
        <div className="space-y-5">
          <div className="ds-card p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-[#20254A]">استيراد ومعاينة المنتجات</h3>
                <p className="text-xs text-[#55607A] mt-0.5">
                  تتم المعاينة أولاً قبل الحفظ، مع منع التكرار تلقائياً عبر المعرف الأصلي للمنتج لدى المورد (`externalProductId`) وتحديث السعر والمخزون للمنتجات المستوردة مسبقاً.
                </p>
              </div>
              {effectiveIntegration.adapterKey !== 'manual' && (
                <button
                  type="button"
                  onClick={handleFetchFromApi}
                  disabled={fetchingPreview}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs ds-btn-primary cursor-pointer disabled:opacity-60"
                >
                  {fetchingPreview ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                  <span>{fetchingPreview ? 'جارٍ الجلب من المورد...' : 'جلب المنتجات من API المورد'}</span>
                </button>
              )}
            </div>

            {importError && (
              <div className="p-3.5 rounded-2xl bg-[#FDECEC] border border-[#E5484D]/30 text-xs font-semibold text-[#C62828] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{importError}</span>
              </div>
            )}

            <div className="rounded-2xl bg-[#F7F8FF] border border-[#E7EAF3] p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#20254A]">
                <FileJson className="w-4 h-4 text-[#3346D3]" />
                <span>أو استيراد كتالوج JSON حقيقي يدوياً (معاينة قبل النشر)</span>
              </div>
              <textarea
                rows={4}
                dir="ltr"
                value={manualJson}
                onChange={(e) => setManualJson(e.target.value)}
                placeholder={'[{"id":"SKU-101","name":"اسم المنتج","price":250,"stock":40,"category":"الإلكترونيات","imageUrl":"https://..."}]'}
                className={`${inputCls} font-mono-num text-xs`}
              />
              <button
                type="button"
                onClick={handleParseManualJson}
                disabled={!manualJson.trim()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs ds-btn-secondary cursor-pointer disabled:opacity-50"
              >
                <FileJson className="w-3.5 h-3.5" />
                <span>تحليل ومعاينة المنتجات</span>
              </button>
            </div>
          </div>

          {previewItems.length > 0 && (
            <div className="ds-card overflow-hidden">
              <div className="p-4 border-b border-[#E7EAF3] bg-[#FAFBFD] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedIds(
                        selectedIds.size === previewItems.length
                          ? new Set()
                          : new Set(previewItems.map((p) => p.externalProductId))
                      )
                    }
                    className="font-bold text-[#3346D3] hover:underline cursor-pointer"
                  >
                    {selectedIds.size === previewItems.length ? 'إلغاء تحديد الكل' : 'تحديد الكل'}
                  </button>
                  <span className="text-[#55607A]">
                    المحدد: <strong className="font-mono-num text-[#20254A]">{selectedIds.size}</strong> من {previewItems.length}
                  </span>
                  <label className="inline-flex items-center gap-2 font-semibold text-[#26324B] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={publishApproved}
                      onChange={(e) => setPublishApproved(e.target.checked)}
                      className="w-4 h-4 accent-[#3346D3]"
                    />
                    <span>اعتماد ونشر مباشر للمسوقين (الافتراضي: بانتظار المراجعة)</span>
                  </label>
                </div>

                <button
                  type="button"
                  onClick={handleConfirmImport}
                  disabled={importing || selectedIds.size === 0}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2 text-xs ds-btn-primary cursor-pointer disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{importing ? 'جارٍ الاستيراد...' : `تأكيد استيراد (${selectedIds.size})`}</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#F7F8FF] text-[11px] font-bold text-[#55607A]">
                    <tr>
                      <th className="p-3 text-start w-10">اختيار</th>
                      <th className="p-3 text-start">المنتج</th>
                      <th className="p-3 text-start">المعرف الأصلي</th>
                      <th className="p-3 text-start">التصنيف</th>
                      <th className="p-3 text-start">التكلفة</th>
                      <th className="p-3 text-start">سعر البيع المتوقع</th>
                      <th className="p-3 text-start">المخزون</th>
                      <th className="p-3 text-start">الإجراء</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F3FA]">
                    {previewItems.map((item) => {
                      const exists = existingByExternalId.has(item.externalProductId);
                      const checked = selectedIds.has(item.externalProductId);
                      const estSale =
                        item.suggestedSalePrice && item.suggestedSalePrice > 0
                          ? item.suggestedSalePrice
                          : Math.round(item.basePrice * (1 + supplier.defaultMarginPercent / 100));
                      return (
                        <tr key={item.externalProductId} className="hover:bg-[#FAFBFD]">
                          <td className="p-3">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                const next = new Set(selectedIds);
                                if (next.has(item.externalProductId)) next.delete(item.externalProductId);
                                else next.add(item.externalProductId);
                                setSelectedIds(next);
                              }}
                              className="w-4 h-4 accent-[#3346D3] cursor-pointer"
                            />
                          </td>
                          <td className="p-3 font-bold text-[#20254A]">{item.nameAr}</td>
                          <td className="p-3 font-mono-num text-xs text-[#55607A]" dir="ltr">{item.externalProductId}</td>
                          <td className="p-3 text-xs text-[#55607A]">{item.category}</td>
                          <td className="p-3 font-mono-num text-xs">{formatEGP(item.basePrice)}</td>
                          <td className="p-3 font-mono-num text-xs font-bold text-[#3346D3]">{formatEGP(estSale)}</td>
                          <td className="p-3 font-mono-num text-xs">{item.stock}</td>
                          <td className="p-3">
                            <span
                              className={`px-2 py-0.5 text-[11px] font-bold rounded-full border ${
                                exists
                                  ? 'bg-[#FFF6E5] text-[#B7791F] border-[#D69E2E]/25'
                                  : 'bg-[#E8F7F0] text-[#16A36A] border-[#16A36A]/20'
                              }`}
                            >
                              {exists ? 'تحديث سعر/مخزون' : 'منتج جديد'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab: Imported Products */}
      {subTab === 'products' && (
        <div className="ds-card overflow-hidden">
          {supplierProducts.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Package className="w-10 h-10 text-[#C8D0EC] mx-auto" />
              <p className="text-sm font-bold text-[#20254A]">لا توجد منتجات مستوردة من هذا المورد بعد</p>
              <button
                type="button"
                onClick={() => setSubTab('import')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs ds-btn-primary cursor-pointer mt-2"
              >
                <Download className="w-3.5 h-3.5" />
                <span>بدء استيراد المنتجات</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F7F8FF] text-[11px] font-bold text-[#55607A]">
                  <tr>
                    <th className="p-3.5 text-start">المنتج</th>
                    <th className="p-3.5 text-start">المعرف الأصلي</th>
                    <th className="p-3.5 text-start">سعر البيع</th>
                    <th className="p-3.5 text-start">العمولة</th>
                    <th className="p-3.5 text-start">المخزون</th>
                    <th className="p-3.5 text-start">الحالة</th>
                    <th className="p-3.5 text-start">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3FA]">
                  {supplierProducts.map((p) => {
                    const isLive = p.status === 'approved' && p.isActive;
                    return (
                      <tr key={p.id} className="hover:bg-[#FAFBFD]">
                        <td className="p-3.5 font-bold text-[#20254A]">{p.nameAr}</td>
                        <td className="p-3.5 font-mono-num text-xs text-[#55607A]" dir="ltr">{p.externalProductId || '—'}</td>
                        <td className="p-3.5 font-mono-num text-xs font-bold">{formatEGP(p.salePrice)}</td>
                        <td className="p-3.5 font-mono-num text-xs text-[#16A36A]">{formatEGP(p.affiliateCommission)}</td>
                        <td className="p-3.5 font-mono-num text-xs">{p.stock}</td>
                        <td className="p-3.5">
                          <span
                            className={`px-2 py-0.5 text-[11px] font-bold rounded-full border ${
                              isLive
                                ? 'bg-[#E8F7F0] text-[#16A36A] border-[#16A36A]/20'
                                : 'bg-[#FFF6E5] text-[#B7791F] border-[#D69E2E]/25'
                            }`}
                          >
                            {isLive ? 'معتمد وظاهر للمسوقين' : 'بانتظار الاعتماد / مخفي'}
                          </span>
                        </td>
                        <td className="p-3.5">
                          <button
                            type="button"
                            disabled={togglingProductId === p.id}
                            onClick={() => handleToggleProductApproval(p, !isLive)}
                            className={`inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-bold rounded-lg border cursor-pointer ${
                              isLive
                                ? 'border-[#E7EAF3] text-[#55607A] hover:bg-[#F7F8FF]'
                                : 'border-[#16A36A]/30 bg-[#E8F7F0] text-[#16A36A] hover:bg-[#d7f0e4]'
                            }`}
                          >
                            {isLive ? <EyeOff className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                            <span>{isLive ? 'إخفاء' : 'اعتماد'}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab: Orders */}
      {subTab === 'orders' && (
        <div className="ds-card overflow-hidden">
          {supplierOrders.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#7B849A]">
              لا توجد طلبات مرتبطة بمنتجات هذا المورد حتى الآن.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F7F8FF] text-[11px] font-bold text-[#55607A]">
                  <tr>
                    <th className="p-3.5 text-start">رقم الطلب</th>
                    <th className="p-3.5 text-start">المنتج</th>
                    <th className="p-3.5 text-start">المسوّق</th>
                    <th className="p-3.5 text-start">الكمية</th>
                    <th className="p-3.5 text-start">الإجمالي</th>
                    <th className="p-3.5 text-start">الحالة</th>
                    <th className="p-3.5 text-start">التاريخ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3FA]">
                  {supplierOrders.map((o) => (
                    <tr key={o.id} className="hover:bg-[#FAFBFD]">
                      <td className="p-3.5 font-mono-num text-xs font-bold text-[#3346D3]" dir="ltr">{o.orderNumber}</td>
                      <td className="p-3.5 text-xs font-semibold text-[#20254A]">{o.productName}</td>
                      <td className="p-3.5 text-xs text-[#55607A]">{o.affiliateName}</td>
                      <td className="p-3.5 font-mono-num text-xs">{o.quantity}</td>
                      <td className="p-3.5 font-mono-num text-xs font-bold">{formatEGP(o.totalAmount)}</td>
                      <td className="p-3.5 text-xs font-semibold">{ORDER_STATUS_LABELS[o.status] || o.status}</td>
                      <td className="p-3.5 text-[11px] text-[#7B849A]">{formatDateTimeAr(o.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab: Sync Logs */}
      {subTab === 'logs' && (
        <div className="ds-card overflow-hidden">
          {syncLogs.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#7B849A]">لا توجد سجلات مزامنة مسجّلة لهذا المورد بعد.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F7F8FF] text-[11px] font-bold text-[#55607A]">
                  <tr>
                    <th className="p-3.5 text-start">الإجراء</th>
                    <th className="p-3.5 text-start">الحالة</th>
                    <th className="p-3.5 text-start">التفاصيل</th>
                    <th className="p-3.5 text-start">النتائج</th>
                    <th className="p-3.5 text-start">التوقيت</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3FA]">
                  {syncLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#FAFBFD]">
                      <td className="p-3.5 text-xs font-bold text-[#20254A]">{SYNC_ACTION_LABELS[log.action] || log.action}</td>
                      <td className="p-3.5">
                        <span
                          className={`px-2 py-0.5 text-[11px] font-bold rounded-full border ${
                            log.status === 'success'
                              ? 'bg-[#E8F7F0] text-[#16A36A] border-[#16A36A]/20'
                              : log.status === 'failed'
                              ? 'bg-[#FDECEC] text-[#C62828] border-[#E5484D]/25'
                              : log.status === 'partial'
                              ? 'bg-[#FFF6E5] text-[#B7791F] border-[#D69E2E]/25'
                              : 'bg-[#EEF0FD] text-[#3346D3] border-[#3346D3]/20'
                          }`}
                        >
                          {SYNC_LOG_STATUS_LABELS[log.status] || log.status}
                        </span>
                      </td>
                      <td className="p-3.5 text-xs text-[#55607A] max-w-md">{log.message}</td>
                      <td className="p-3.5 font-mono-num text-[11px] text-[#55607A] whitespace-nowrap">
                        {log.itemsTotal > 0 || log.itemsCreated > 0 || log.itemsUpdated > 0
                          ? `جديد: ${log.itemsCreated} · محدّث: ${log.itemsUpdated} · متجاوز: ${log.itemsSkipped}`
                          : log.httpStatus
                          ? `HTTP ${log.httpStatus}`
                          : '—'}
                      </td>
                      <td className="p-3.5 text-[11px] text-[#7B849A] whitespace-nowrap">{formatDateTimeAr(log.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab: Performance Reports */}
      {subTab === 'reports' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiBlock label="مبيعات الطلبات المسلمة" value={formatEGP(stats.deliveredSales)} tone="success" />
            <KpiBlock label="عمولات المسوقين (مسلم)" value={formatEGP(stats.totalCommission)} tone="primary" />
            <KpiBlock label="نسبة اعتماد المنتجات" value={`${stats.approvalRate}%`} tone="cyan" />
            <KpiBlock label="إجمالي المخزون المتاح" value={stats.totalStock} tone="violet" />
          </div>
          <div className="ds-card p-6 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-2xl bg-[#F7F8FF]">
              <p className="text-[#7B849A]">منتجات بانتظار المراجعة</p>
              <p className="text-2xl font-extrabold font-mono-num text-[#B7791F] mt-1">{stats.pendingCount}</p>
            </div>
            <div className="p-4 rounded-2xl bg-[#F7F8FF]">
              <p className="text-[#7B849A]">الطلبات المكتملة (Delivered)</p>
              <p className="text-2xl font-extrabold font-mono-num text-[#16A36A] mt-1">{stats.deliveredCount}</p>
            </div>
            <div className="p-4 rounded-2xl bg-[#F7F8FF]">
              <p className="text-[#7B849A]">الطلبات الملغاة أو المرتجعة</p>
              <p className="text-2xl font-extrabold font-mono-num text-[#C62828] mt-1">{stats.cancelledCount}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
