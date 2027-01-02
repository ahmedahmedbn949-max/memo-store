import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  EyeOff,
  FileJson,
  FileSpreadsheet,
  Lock,
  Package,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Upload,
  Wallet,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  formatDateTimeAr,
  formatEGP,
  ORDER_STATUS_LABELS,
  PRODUCT_CATEGORIES,
} from '../../platform/constants';
import { deriveSupplierFinanceLedger, roundMoney } from '../../platform/ledger';
import {
  adminDispatchOrderToSupplier,
  adminRecordSupplierSettlement,
} from '../../platform/operations';
import { KpiBlock } from './DashboardLayout';
import {
  AUTH_TYPE_LABELS,
  CONNECTION_STATUS_LABELS,
  DEFAULT_ADAPTER_META,
  ORDER_DISPATCH_METHOD_LABELS,
  SUPPLIER_DISPATCH_STATUS_LABELS,
  SUPPLIER_STATUS_LABELS,
  SUPPLIER_TYPE_LABELS,
  SYNC_ACTION_LABELS,
  SYNC_LOG_STATUS_LABELS,
  SYNC_METHOD_LABELS,
  adminSetSupplierProductApproval,
  buildSupplierDispatchMessage,
  checkSupplierEnvStatus,
  createManualSupplierProduct,
  downloadSupplierProductsTemplate,
  fetchSupplierProductsPreview,
  importSupplierProductsBatch,
  parseManualProductsJson,
  parseSpreadsheetProducts,
  persistConnectionTestResult,
  runSupplierConnectionTest,
  type ImportableSupplierProduct,
  type SupplierConnectionTestResponse,
  type SupplierDispatchStatus,
  type SupplierIntegrationRecord,
  type SupplierRecord,
  type SyncLogRecord,
} from '../../platform/suppliers';
import { usePlatform } from '../../platform/PlatformContext';
import type { Commission, MvOrder, MvProduct, OrderStatus, Settlement } from '../../platform/types';

type DetailTab = 'overview' | 'connection' | 'import' | 'products' | 'orders' | 'logs' | 'reports';
type ImportMode = 'manual' | 'spreadsheet' | 'api';

const inputCls = 'w-full px-3.5 py-2.5 text-sm ds-input';

interface SupplierDetailViewProps {
  supplier: SupplierRecord;
  integration: SupplierIntegrationRecord | null;
  supplierProducts: MvProduct[];
  supplierOrders: MvOrder[];
  commissions: Commission[];
  settlements: Settlement[];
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
  commissions,
  settlements,
  syncLogs,
  onBack,
  onEdit,
  onReload,
}: SupplierDetailViewProps) {
  const { user, platformConfig, showToast } = usePlatform();
  const [subTab, setSubTab] = useState<DetailTab>('overview');
  const [importMode, setImportMode] = useState<ImportMode>('manual');

  // Connection diagnostics
  const [testingConn, setTestingConn] = useState(false);
  const [testResult, setTestResult] = useState<SupplierConnectionTestResponse | null>(null);
  const [envStatus, setEnvStatus] = useState<Record<string, { allowed: boolean; configured: boolean }>>({});
  const [ephemeralKey, setEphemeralKey] = useState('');
  const [ephemeralSecret, setEphemeralSecret] = useState('');

  // Product import & preview state
  const [fetchingPreview, setFetchingPreview] = useState(false);
  const [parsingSheet, setParsingSheet] = useState(false);
  const [importError, setImportError] = useState('');
  const [manualJson, setManualJson] = useState('');
  const [previewItems, setPreviewItems] = useState<ImportableSupplierProduct[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [publishApproved, setPublishApproved] = useState(false);
  const [importing, setImporting] = useState(false);
  const [togglingProductId, setTogglingProductId] = useState<string | null>(null);

  // Manual single-product creation state
  const [mName, setMName] = useState('');
  const [mSku, setMSku] = useState('');
  const [mCategory, setMCategory] = useState<string>(PRODUCT_CATEGORIES[0] || 'منتجات أخرى');
  const [mDesc, setMDesc] = useState('');
  const [mBasePrice, setMBasePrice] = useState('');
  const [mSalePrice, setMSalePrice] = useState('');
  const [mCommission, setMCommission] = useState('');
  const [mStock, setMStock] = useState('20');
  const [mShipping, setMShipping] = useState(
    String(
      typeof supplier.defaultShippingCost === 'number'
        ? supplier.defaultShippingCost
        : platformConfig.defaultShippingCost || 65
    )
  );
  const [mReturnPolicy, setMReturnPolicy] = useState(supplier.returnPolicyAr || '');
  const [mImageUrl, setMImageUrl] = useState('');
  const [mExtraImages, setMExtraImages] = useState('');
  const [mApproveNow, setMApproveNow] = useState(false);
  const [mSaving, setMSaving] = useState(false);

  // Order dispatch modal state
  const [dispatchOrder, setDispatchOrder] = useState<MvOrder | null>(null);
  const [dStatus, setDStatus] = useState<SupplierDispatchStatus>('sent');
  const [dSupOrderNum, setDSupOrderNum] = useState('');
  const [dCourier, setDCourier] = useState('');
  const [dTracking, setDTracking] = useState('');
  const [dNextOrderStatus, setDNextOrderStatus] = useState<OrderStatus>('Confirmed');
  const [dNote, setDNote] = useState('');
  const [dSaving, setDSaving] = useState(false);

  // Supplier settlement form state
  const [settleAmount, setSettleAmount] = useState('');
  const [settleRef, setSettleRef] = useState('');
  const [settleNote, setSettleNote] = useState('');
  const [settleStatus, setSettleStatus] = useState<'paid' | 'pending'>('paid');
  const [settleSaving, setSettleSaving] = useState(false);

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

  const financeLedger = useMemo(
    () =>
      deriveSupplierFinanceLedger({
        supplierId: supplier.id,
        orders: supplierOrders,
        products: supplierProducts,
        commissions,
        settlements,
      }),
    [supplier.id, supplierOrders, supplierProducts, commissions, settlements]
  );

  const supplierSettlements = useMemo(
    () =>
      settlements
        .filter((s) => s.partyType === 'supplier' && s.partyId === supplier.id)
        .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)),
    [settlements, supplier.id]
  );

  const manualPricingPreview = useMemo(() => {
    const base = Math.max(0, Number(mBasePrice) || 0);
    const sale = Math.max(0, Number(mSalePrice) || 0);
    const comm = Math.max(0, Number(mCommission) || 0);
    const feePct = Math.max(0, Math.min(50, platformConfig.defaultPlatformFeePercent || 5));
    const estFee = roundMoney((sale * feePct) / 100);
    const memoProfit = roundMoney(sale - base - comm);
    return { base, sale, comm, estFee, memoProfit };
  }, [mBasePrice, mSalePrice, mCommission, platformConfig.defaultPlatformFeePercent]);

  const stats = useMemo(() => {
    const approvedCount = supplierProducts.filter((p) => p.status === 'approved' && p.isActive).length;
    const pendingCount = supplierProducts.filter((p) => p.status === 'pending_review').length;
    const totalStock = supplierProducts.reduce((s, p) => s + (p.stock || 0), 0);
    const approvalRate = supplierProducts.length > 0 ? Math.round((approvedCount / supplierProducts.length) * 100) : 0;
    return {
      approvedCount,
      pendingCount,
      totalStock,
      deliveredCount: financeLedger.deliveredOrders,
      cancelledCount: financeLedger.cancelledOrReturnedOrders,
      grossSales: financeLedger.grossSales,
      deliveredSales: financeLedger.deliveredSales,
      totalCommission: financeLedger.affiliateCommissionsDue,
      approvalRate,
    };
  }, [supplierProducts, financeLedger]);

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

  const handleSpreadsheetFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError('');
    setParsingSheet(true);
    try {
      const items = await parseSpreadsheetProducts(file);
      setPreviewItems(items);
      setSelectedIds(new Set(items.map((p) => p.externalProductId)));
      showToast(`تمت قراءة ${items.length} منتج من الملف للمعاينة قبل الحفظ`, 'success');
    } catch (err: any) {
      setImportError(err?.message || 'تعذر قراءة ملف Excel / CSV.');
      setPreviewItems([]);
      setSelectedIds(new Set());
    } finally {
      setParsingSheet(false);
    }
  };

  const handleCreateManualProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setImportError('');
    setMSaving(true);
    try {
      const extras = mExtraImages
        .split(/[\n,;]+/)
        .map((u) => u.trim())
        .filter(Boolean);
      await createManualSupplierProduct({
        supplier,
        existingSupplierProductsCount: supplierProducts.length,
        nameAr: mName,
        descriptionAr: mDesc,
        category: mCategory,
        sku: mSku,
        basePrice: Number(mBasePrice),
        salePrice: Number(mSalePrice),
        affiliateCommission: Number(mCommission),
        platformFeePercent: platformConfig.defaultPlatformFeePercent,
        stock: Number(mStock),
        shippingCost: Number(mShipping),
        returnPolicyAr: mReturnPolicy,
        imageUrl: mImageUrl.trim(),
        extraImageUrls: extras,
        approveImmediately: mApproveNow,
        adminUid: user.uid,
        adminEmail: user.email || '',
      });
      showToast(
        mApproveNow ? 'تم إضافة المنتج واعتماده في الكتالوج بنجاح' : 'تم إضافة المنتج بحالة "بانتظار المراجعة"',
        'success'
      );
      setMName('');
      setMSku('');
      setMDesc('');
      setMBasePrice('');
      setMSalePrice('');
      setMCommission('');
      setMStock('20');
      setMImageUrl('');
      setMExtraImages('');
      setMApproveNow(false);
      await onReload();
      setSubTab('products');
    } catch (err: any) {
      setImportError(err?.message || 'تعذر إضافة المنتج يدوياً.');
    } finally {
      setMSaving(false);
    }
  };

  const openDispatchModal = (order: MvOrder) => {
    setDispatchOrder(order);
    setDStatus(order.supplierDispatchStatus || 'sent');
    setDSupOrderNum(order.supplierOrderNumber || '');
    setDCourier(order.courierName || '');
    setDTracking(order.trackingNumber || '');
    setDNextOrderStatus(order.status === 'New' ? 'Confirmed' : order.status);
    setDNote(order.supplierDispatchNote || '');
  };

  const handleSaveDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !dispatchOrder) return;
    setDSaving(true);
    try {
      await adminDispatchOrderToSupplier({
        order: dispatchOrder,
        dispatchStatus: dStatus,
        supplierOrderNumber: dSupOrderNum.trim(),
        dispatchNote: dNote.trim(),
        courierName: dCourier.trim(),
        trackingNumber: dTracking.trim(),
        nextStatus: dNextOrderStatus,
        actorUid: user.uid,
        actorEmail: user.email || '',
      });
      showToast('تم حفظ حالة التوريد وتحديث الطلب بنجاح', 'success');
      setDispatchOrder(null);
    } catch (err: any) {
      showToast(err?.message || 'تعذر تحديث بيانات التوريد للطلب.', 'error');
    } finally {
      setDSaving(false);
    }
  };

  const handleCopyDispatchMessage = async (order: MvOrder) => {
    try {
      await navigator.clipboard.writeText(buildSupplierDispatchMessage(order, supplier));
      showToast('تم نسخ ملخص الطلب لإرساله إلى المورد', 'success');
    } catch {
      showToast('تعذر النسخ التلقائي — يمكنك نسخ التفاصيل يدوياً.', 'info');
    }
  };

  const handleRecordSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const amt = roundMoney(Number(settleAmount) || 0);
    if (amt <= 0) {
      showToast('يرجى إدخال مبلغ تسوية أكبر من صفر.', 'info');
      return;
    }
    setSettleSaving(true);
    try {
      await adminRecordSupplierSettlement({
        supplierId: supplier.id,
        supplierName: supplier.name,
        grossSales: financeLedger.deliveredSales,
        affiliateCommissions: financeLedger.affiliateCommissionsDue,
        platformFees: financeLedger.platformProfitDelivered,
        shippingDeductions: financeLedger.shippingCosts,
        netAmount: amt,
        reference: settleRef.trim(),
        note: settleNote.trim(),
        status: settleStatus,
        adminUid: user.uid,
        adminEmail: user.email || '',
      });
      showToast('تم تسجيل تسوية المورد في السجل المالي بنجاح', 'success');
      setSettleAmount('');
      setSettleRef('');
      setSettleNote('');
    } catch (err: any) {
      showToast(err?.message || 'تعذر تسجيل التسوية.', 'error');
    } finally {
      setSettleSaving(false);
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
                <div className="p-3 rounded-xl bg-[#F7F8FF]">
                  <dt className="text-[#7B849A]">تكلفة الشحن الافتراضية</dt>
                  <dd className="font-bold font-mono-num text-[#20254A] mt-0.5">
                    {formatEGP(supplier.defaultShippingCost ?? platformConfig.defaultShippingCost)}
                  </dd>
                </div>
                <div className="p-3 rounded-xl bg-[#F7F8FF]">
                  <dt className="text-[#7B849A]">طريقة إرسال الطلبات</dt>
                  <dd className="font-bold text-[#20254A] mt-0.5">
                    {ORDER_DISPATCH_METHOD_LABELS[supplier.orderDispatchMethod || 'manual']}
                  </dd>
                </div>
                {supplier.productCategories && (
                  <div className="p-3 rounded-xl bg-[#F7F8FF] col-span-2">
                    <dt className="text-[#7B849A]">أقسام المنتجات</dt>
                    <dd className="font-semibold text-[#20254A] mt-0.5">{supplier.productCategories}</dd>
                  </div>
                )}
                {supplier.deliveryAreas && (
                  <div className="p-3 rounded-xl bg-[#F7F8FF] col-span-2">
                    <dt className="text-[#7B849A]">مناطق التوصيل</dt>
                    <dd className="font-semibold text-[#20254A] mt-0.5">{supplier.deliveryAreas}</dd>
                  </div>
                )}
                {supplier.wholesalePricingNote && (
                  <div className="p-3 rounded-xl bg-[#F7F8FF] col-span-2">
                    <dt className="text-[#7B849A]">ملاحظات أسعار الجملة</dt>
                    <dd className="font-semibold text-[#20254A] mt-0.5 leading-relaxed">{supplier.wholesalePricingNote}</dd>
                  </div>
                )}
                {supplier.returnPolicyAr && (
                  <div className="p-3 rounded-xl bg-[#F7F8FF] col-span-2">
                    <dt className="text-[#7B849A]">سياسة الاستبدال والاسترجاع</dt>
                    <dd className="font-semibold text-[#20254A] mt-0.5 leading-relaxed">{supplier.returnPolicyAr}</dd>
                  </div>
                )}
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

      {/* Tab: Add Manual Product / Excel & CSV Import / API & JSON Import */}
      {subTab === 'import' && (
        <div className="space-y-5">
          <div className="ds-card p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-[#20254A]">إضافة واستيراد منتجات المورد</h3>
                <p className="text-xs text-[#55607A] mt-0.5">
                  المنتجات الجديدة تُحفظ بحالة «بانتظار المراجعة» افتراضياً ولا تظهر للمسوقين إلا بعد الاعتماد. منع التكرار يعمل تلقائياً عبر المعرف الأصلي / SKU.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5 bg-[#F4F6FB] p-1 rounded-xl">
                {([
                  { key: 'manual' as const, label: 'إضافة يدوية', icon: Plus },
                  { key: 'spreadsheet' as const, label: 'Excel / CSV', icon: FileSpreadsheet },
                  { key: 'api' as const, label: 'API / JSON', icon: FileJson },
                ]).map((m) => {
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => {
                        setImportMode(m.key);
                        setImportError('');
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                        importMode === m.key
                          ? 'bg-white text-[#3346D3] shadow-xs'
                          : 'text-[#55607A] hover:text-[#20254A]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {importError && (
              <div className="p-3.5 rounded-2xl bg-[#FDECEC] border border-[#E5484D]/30 text-xs font-semibold text-[#C62828] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{importError}</span>
              </div>
            )}

            {/* Mode 1: Manual Single Product Form */}
            {importMode === 'manual' && (
              <form onSubmit={handleCreateManualProduct} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#26324B] mb-1">اسم المنتج *</label>
                    <input
                      type="text"
                      required
                      maxLength={140}
                      value={mName}
                      onChange={(e) => setMName(e.target.value)}
                      placeholder="اسم المنتج بالعربية"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#26324B] mb-1">كود المنتج / SKU</label>
                    <input
                      type="text"
                      dir="ltr"
                      maxLength={80}
                      value={mSku}
                      onChange={(e) => setMSku(e.target.value)}
                      placeholder="SUP-SKU-001"
                      className={`${inputCls} font-mono-num`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#26324B] mb-1">التصنيف</label>
                    <select
                      value={mCategory}
                      onChange={(e) => setMCategory(e.target.value)}
                      className={inputCls}
                    >
                      {PRODUCT_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#26324B] mb-1">سعر الجملة (تكلفة المورد) *</label>
                    <input
                      type="number"
                      required
                      min={0}
                      step="0.5"
                      value={mBasePrice}
                      onChange={(e) => setMBasePrice(e.target.value)}
                      placeholder="250"
                      className={`${inputCls} font-mono-num`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#26324B] mb-1">سعر البيع للعميل *</label>
                    <input
                      type="number"
                      required
                      min={1}
                      step="0.5"
                      value={mSalePrice}
                      onChange={(e) => setMSalePrice(e.target.value)}
                      placeholder="400"
                      className={`${inputCls} font-mono-num`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#26324B] mb-1">عمولة المسوق (ج.م) *</label>
                    <input
                      type="number"
                      required
                      min={0}
                      step="0.5"
                      value={mCommission}
                      onChange={(e) => setMCommission(e.target.value)}
                      placeholder="60"
                      className={`${inputCls} font-mono-num`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#26324B] mb-1">المخزون المتاح</label>
                    <input
                      type="number"
                      min={0}
                      step="1"
                      value={mStock}
                      onChange={(e) => setMStock(e.target.value)}
                      className={`${inputCls} font-mono-num`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#26324B] mb-1">تكلفة الشحن (ج.م)</label>
                    <input
                      type="number"
                      min={0}
                      max={5000}
                      step="1"
                      value={mShipping}
                      onChange={(e) => setMShipping(e.target.value)}
                      className={`${inputCls} font-mono-num`}
                    />
                  </div>
                </div>

                {/* Live MemoStore Profit Calculation */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-2xl bg-[#F7F8FF] border border-[#D7DEF5] text-xs">
                  <div>
                    <span className="text-[#7B849A]">تكلفة المورد</span>
                    <p className="font-mono-num font-bold text-[#20254A] mt-0.5">{formatEGP(manualPricingPreview.base)}</p>
                  </div>
                  <div>
                    <span className="text-[#7B849A]">عمولة المسوق</span>
                    <p className="font-mono-num font-bold text-[#16A36A] mt-0.5">{formatEGP(manualPricingPreview.comm)}</p>
                  </div>
                  <div>
                    <span className="text-[#7B849A]">رسوم المنصة ({platformConfig.defaultPlatformFeePercent}%)</span>
                    <p className="font-mono-num font-bold text-[#55607A] mt-0.5">{formatEGP(manualPricingPreview.estFee)}</p>
                  </div>
                  <div>
                    <span className="text-[#7B849A]">صافي ربح MemoStore</span>
                    <p
                      className={`font-mono-num font-extrabold mt-0.5 ${
                        manualPricingPreview.memoProfit >= 0 ? 'text-[#3346D3]' : 'text-[#C62828]'
                      }`}
                    >
                      {formatEGP(manualPricingPreview.memoProfit)}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-[#26324B] mb-1">رابط الصورة الرئيسية (HTTPS)</label>
                    <input
                      type="url"
                      dir="ltr"
                      value={mImageUrl}
                      onChange={(e) => setMImageUrl(e.target.value)}
                      placeholder="https://example.com/main.jpg"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#26324B] mb-1">روابط صور إضافية (سطر أو فاصلة — حتى 8)</label>
                    <textarea
                      rows={2}
                      dir="ltr"
                      value={mExtraImages}
                      onChange={(e) => setMExtraImages(e.target.value)}
                      placeholder="https://example.com/img-2.jpg"
                      className={inputCls}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#26324B] mb-1">وصف المنتج ومواصفاته</label>
                    <textarea
                      rows={2}
                      maxLength={4000}
                      value={mDesc}
                      onChange={(e) => setMDesc(e.target.value)}
                      placeholder="تفاصيل المنتج ومميزاته للمسوقين..."
                      className={inputCls}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#26324B] mb-1">سياسة الاسترجاع للمنتج (اختياري)</label>
                    <input
                      type="text"
                      maxLength={600}
                      value={mReturnPolicy}
                      onChange={(e) => setMReturnPolicy(e.target.value)}
                      placeholder="مثال: استبدال خلال 14 يوماً"
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#E7EAF3]">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#26324B] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={mApproveNow}
                      onChange={(e) => setMApproveNow(e.target.checked)}
                      className="w-4 h-4 accent-[#3346D3]"
                    />
                    <span>اعتماد المنتج ونشره للمسوقين مباشرة (الافتراضي: بانتظار المراجعة)</span>
                  </label>
                  <button
                    type="submit"
                    disabled={mSaving}
                    className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-xs ds-btn-primary cursor-pointer disabled:opacity-60"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{mSaving ? 'جارٍ الحفظ...' : 'إضافة المنتج للمورد'}</span>
                  </button>
                </div>
              </form>
            )}

            {/* Mode 2: Excel (.xlsx/.xls) & CSV Import */}
            {importMode === 'spreadsheet' && (
              <div className="rounded-2xl bg-[#F7F8FF] border border-[#E7EAF3] p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-sm font-extrabold text-[#20254A] flex items-center gap-2">
                      <FileSpreadsheet className="w-4 h-4 text-[#3346D3]" />
                      <span>استيراد منتجات عبر ملف Excel أو CSV</span>
                    </p>
                    <p className="text-xs text-[#55607A]">
                      يدعم الملفات بأسماء الأعمدة العربية أو الإنجليزية (sku, nameAr, basePrice, salePrice, commission, stock, imageUrl, extraImages). حد أقصى 100 منتج / 5 ميجابايت.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => downloadSupplierProductsTemplate('xlsx')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs ds-btn-secondary cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>قالب Excel</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadSupplierProductsTemplate('csv')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs ds-btn-secondary cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>قالب CSV</span>
                    </button>
                  </div>
                </div>

                <label className="flex flex-col items-center justify-center gap-2 p-7 rounded-2xl border-2 border-dashed border-[#C8D0EC] bg-white hover:border-[#3346D3] transition-colors cursor-pointer">
                  <Upload className="w-7 h-7 text-[#3346D3]" />
                  <span className="text-xs font-bold text-[#20254A]">
                    {parsingSheet ? 'جارٍ قراءة الملف...' : 'اختر ملف .xlsx أو .xls أو .csv للمعاينة قبل الاستيراد'}
                  </span>
                  <span className="text-[11px] text-[#7B849A]">لن يُحفظ أي منتج في قاعدة البيانات قبل مراجعة الجدول والضغط على تأكيد الاستيراد</span>
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    className="hidden"
                    disabled={parsingSheet}
                    onChange={handleSpreadsheetFile}
                  />
                </label>
              </div>
            )}

            {/* Mode 3: API Fetch + Manual JSON */}
            {importMode === 'api' && (
              <div className="space-y-4">
                {effectiveIntegration.adapterKey !== 'manual' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-[#F7F8FF] border border-[#E7EAF3]">
                    <p className="text-xs text-[#55607A]">
                      سحب المنتجات مباشرة من مهايئ المورد (<span className="font-mono-num font-bold text-[#3346D3]">{effectiveIntegration.adapterKey}</span>) عبر الخادم الخلفي.
                    </p>
                    <button
                      type="button"
                      onClick={handleFetchFromApi}
                      disabled={fetchingPreview}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs ds-btn-primary cursor-pointer disabled:opacity-60"
                    >
                      {fetchingPreview ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                      <span>{fetchingPreview ? 'جارٍ الجلب من المورد...' : 'جلب المنتجات من API المورد'}</span>
                    </button>
                  </div>
                )}

                <div className="rounded-2xl bg-[#F7F8FF] border border-[#E7EAF3] p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#20254A]">
                    <FileJson className="w-4 h-4 text-[#3346D3]" />
                    <span>استيراد كتالوج JSON حقيقي يدوياً (معاينة قبل النشر)</span>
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
            )}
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
        <div className="space-y-4">
          <div className="p-3.5 rounded-2xl bg-[#F7F8FF] border border-[#D7DEF5] text-xs text-[#26324B] flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-[#3346D3] shrink-0 mt-0.5" />
            <span>
              <strong>تنبيه مالي:</strong> عمولات المسوقين لا تُعتمد نهائياً للسحب إلا بعد تأكيد الإدارة لحالة <strong>Delivered</strong> وعدم وجود إلغاء أو استرجاع.
            </span>
          </div>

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
                      <th className="p-3.5 text-start">تكلفة المورد</th>
                      <th className="p-3.5 text-start">الإجمالي</th>
                      <th className="p-3.5 text-start">التوريد لدى المورد</th>
                      <th className="p-3.5 text-start">حالة الطلب</th>
                      <th className="p-3.5 text-start">إجراء</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F3FA]">
                    {supplierOrders.map((o) => {
                      const dStat = o.supplierDispatchStatus || 'not_sent';
                      const unitCost =
                        typeof o.supplierCostSnapshot === 'number'
                          ? o.supplierCostSnapshot
                          : (o.supplierCostPerUnitSnapshot || 0) * (o.quantity || 1);
                      return (
                        <tr key={o.id} className="hover:bg-[#FAFBFD]">
                          <td className="p-3.5">
                            <p className="font-mono-num text-xs font-bold text-[#3346D3]" dir="ltr">{o.orderNumber}</p>
                            <p className="text-[11px] text-[#7B849A]">{formatDateTimeAr(o.createdAt)}</p>
                          </td>
                          <td className="p-3.5 text-xs">
                            <p className="font-semibold text-[#20254A]">{o.productName} ×{o.quantity}</p>
                            {o.trackingNumber && (
                              <p className="text-[11px] font-mono-num text-[#55607A]">تتبع: {o.trackingNumber}</p>
                            )}
                          </td>
                          <td className="p-3.5 text-xs text-[#55607A]">{o.affiliateName}</td>
                          <td className="p-3.5 font-mono-num text-xs text-[#55607A]">
                            {unitCost > 0 ? formatEGP(unitCost) : '—'}
                          </td>
                          <td className="p-3.5 font-mono-num text-xs font-bold">{formatEGP(o.totalAmount)}</td>
                          <td className="p-3.5 text-xs">
                            <span
                              className={`inline-block px-2 py-0.5 text-[10px] font-bold rounded-full border ${
                                dStat === 'confirmed'
                                  ? 'bg-[#E8F7F0] text-[#16A36A] border-[#16A36A]/20'
                                  : dStat === 'sent'
                                  ? 'bg-[#EEF0FD] text-[#3346D3] border-[#3346D3]/20'
                                  : dStat === 'failed'
                                  ? 'bg-[#FDECEC] text-[#C62828] border-[#E5484D]/25'
                                  : 'bg-[#FFF6E5] text-[#B7791F] border-[#D69E2E]/25'
                              }`}
                            >
                              {SUPPLIER_DISPATCH_STATUS_LABELS[dStat]}
                            </span>
                            {o.supplierOrderNumber && (
                              <p className="text-[10px] font-mono-num text-[#55607A] mt-0.5" dir="ltr">#{o.supplierOrderNumber}</p>
                            )}
                          </td>
                          <td className="p-3.5 text-xs font-semibold">{ORDER_STATUS_LABELS[o.status] || o.status}</td>
                          <td className="p-3.5">
                            <div className="flex items-center gap-1.5 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => openDispatchModal(o)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold rounded-lg bg-[#EEF0FD] text-[#3346D3] hover:bg-[#dfe4fc] cursor-pointer"
                              >
                                <Send className="w-3 h-3" />
                                <span>إرسال / متابعة</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCopyDispatchMessage(o)}
                                className="p-1.5 rounded-lg border border-[#E7EAF3] text-[#55607A] hover:bg-[#F7F8FF] cursor-pointer"
                                title="نسخ ملخص الطلب للمورد"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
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

      {/* Tab: Performance Reports & Independent Supplier Financial Ledger */}
      {subTab === 'reports' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiBlock label="مبيعات الطلبات المسلمة" value={formatEGP(financeLedger.deliveredSales)} tone="success" />
            <KpiBlock label="تكلفة الجملة (مسلم)" value={formatEGP(financeLedger.deliveredSupplierCost)} tone="primary" />
            <KpiBlock label="صافي ربح MemoStore" value={formatEGP(financeLedger.platformProfitDelivered)} tone="violet" />
            <KpiBlock label="المتبقي للمورد" value={formatEGP(financeLedger.remainingSupplierDue)} tone="warning" />
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiBlock label="عمولات مسوقين (معلقة)" value={formatEGP(financeLedger.affiliateCommissionsPending)} tone="info" />
            <KpiBlock label="عمولات مسوقين (مستحقة)" value={formatEGP(financeLedger.affiliateCommissionsDue)} tone="success" />
            <KpiBlock label="تكاليف الشحن (مسلم)" value={formatEGP(financeLedger.shippingCosts)} tone="cyan" />
            <KpiBlock label="المرتجعات والإلغاءات" value={formatEGP(financeLedger.returnsAmount)} tone="danger" />
          </div>

          <div className="ds-card p-6 grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
            <div className="p-4 rounded-2xl bg-[#F7F8FF]">
              <p className="text-[#7B849A]">منتجات بانتظار المراجعة</p>
              <p className="text-2xl font-extrabold font-mono-num text-[#B7791F] mt-1">{stats.pendingCount}</p>
            </div>
            <div className="p-4 rounded-2xl bg-[#F7F8FF]">
              <p className="text-[#7B849A]">الطلبات المكتملة (Delivered)</p>
              <p className="text-2xl font-extrabold font-mono-num text-[#16A36A] mt-1">{financeLedger.deliveredOrders}</p>
            </div>
            <div className="p-4 rounded-2xl bg-[#F7F8FF]">
              <p className="text-[#7B849A]">عمولات مرفوضة (إلغاء/إرجاع)</p>
              <p className="text-lg font-extrabold font-mono-num text-[#C62828] mt-1.5">
                {formatEGP(financeLedger.affiliateCommissionsRejected)}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-[#F7F8FF]">
              <p className="text-[#7B849A]">إجمالي المسدد للمورد</p>
              <p className="text-lg font-extrabold font-mono-num text-[#3346D3] mt-1.5">
                {formatEGP(financeLedger.settledPaid)}
              </p>
            </div>
          </div>

          {/* Record Supplier Settlement Form */}
          <form onSubmit={handleRecordSettlement} className="ds-card p-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#20254A]">
              <Wallet className="w-4 h-4 text-[#3346D3]" />
              <span>تسجيل تسوية مالية للمورد</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#26324B] mb-1">المبلغ الصافي (ج.م) *</label>
                <input
                  type="number"
                  required
                  min={1}
                  step="0.5"
                  value={settleAmount}
                  onChange={(e) => setSettleAmount(e.target.value)}
                  placeholder={String(financeLedger.remainingSupplierDue || 0)}
                  className={`${inputCls} font-mono-num`}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#26324B] mb-1">الحالة</label>
                <select
                  value={settleStatus}
                  onChange={(e) => setSettleStatus(e.target.value as 'paid' | 'pending')}
                  className={inputCls}
                >
                  <option value="paid">تم السداد</option>
                  <option value="pending">قيد الانتظار</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#26324B] mb-1">رقم المرجع / التحويل</label>
                <input
                  type="text"
                  maxLength={120}
                  value={settleRef}
                  onChange={(e) => setSettleRef(e.target.value)}
                  placeholder="REF-12345"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#26324B] mb-1">ملاحظات التسوية</label>
                <input
                  type="text"
                  maxLength={500}
                  value={settleNote}
                  onChange={(e) => setSettleNote(e.target.value)}
                  placeholder="تسوية دفعة شهر..."
                  className={inputCls}
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={settleSaving}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs ds-btn-primary cursor-pointer disabled:opacity-60"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{settleSaving ? 'جارٍ التسجيل...' : 'تسجيل التسوية'}</span>
              </button>
            </div>
          </form>

          {/* Supplier Settlements History */}
          <div className="ds-card overflow-hidden">
            <div className="p-4 border-b border-[#E7EAF3] bg-[#FAFBFD]">
              <h4 className="text-xs font-extrabold text-[#20254A]">سجل تسويات المورد ({supplierSettlements.length})</h4>
            </div>
            {supplierSettlements.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#7B849A]">لا توجد تسويات مسجلة لهذا المورد بعد.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#F7F8FF] text-[11px] font-bold text-[#55607A]">
                    <tr>
                      <th className="p-3.5 text-start">المبلغ</th>
                      <th className="p-3.5 text-start">الحالة</th>
                      <th className="p-3.5 text-start">المرجع</th>
                      <th className="p-3.5 text-start">ملاحظات</th>
                      <th className="p-3.5 text-start">التاريخ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F3FA]">
                    {supplierSettlements.map((st) => (
                      <tr key={st.id} className="hover:bg-[#FAFBFD]">
                        <td className="p-3.5 font-mono-num text-xs font-bold text-[#20254A]">{formatEGP(st.netAmount)}</td>
                        <td className="p-3.5">
                          <span
                            className={`px-2 py-0.5 text-[10px] font-bold rounded-full border ${
                              st.status === 'paid'
                                ? 'bg-[#E8F7F0] text-[#16A36A] border-[#16A36A]/20'
                                : 'bg-[#FFF6E5] text-[#B7791F] border-[#D69E2E]/25'
                            }`}
                          >
                            {st.status === 'paid' ? 'تم السداد' : 'قيد الانتظار'}
                          </span>
                        </td>
                        <td className="p-3.5 font-mono-num text-xs text-[#55607A]">{st.reference || '—'}</td>
                        <td className="p-3.5 text-xs text-[#55607A]">{st.note || '—'}</td>
                        <td className="p-3.5 text-[11px] text-[#7B849A]">{formatDateTimeAr(st.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Order Dispatch Modal */}
      {dispatchOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#20254A]/60 backdrop-blur-xs">
          <form
            onSubmit={handleSaveDispatch}
            className="w-full max-w-lg bg-white rounded-3xl border border-[#E7EAF3] shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-[#E7EAF3] bg-[#FAFBFD] flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-[#20254A]">
                  إرسال ومتابعة الطلب لدى المورد
                </h3>
                <p className="text-xs font-mono-num text-[#3346D3] mt-0.5" dir="ltr">
                  #{dispatchOrder.orderNumber} — {dispatchOrder.productName} ×{dispatchOrder.quantity}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDispatchOrder(null)}
                className="p-2 text-[#7B849A] hover:text-[#20254A] rounded-xl cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="p-3 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3] text-xs flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-[#20254A] truncate">{dispatchOrder.customerName} — {dispatchOrder.governorate}</p>
                  <p className="text-[#55607A] font-mono-num" dir="ltr">{dispatchOrder.customerPhone}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyDispatchMessage(dispatchOrder)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] ds-btn-secondary cursor-pointer shrink-0"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>نسخ رسالة التوريد</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-[#26324B] mb-1">حالة الإرسال للمورد</label>
                  <select
                    value={dStatus}
                    onChange={(e) => setDStatus(e.target.value as SupplierDispatchStatus)}
                    className={inputCls}
                  >
                    {(Object.keys(SUPPLIER_DISPATCH_STATUS_LABELS) as SupplierDispatchStatus[]).map((k) => (
                      <option key={k} value={k}>
                        {SUPPLIER_DISPATCH_STATUS_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#26324B] mb-1">رقم الطلب لدى المورد</label>
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={80}
                    value={dSupOrderNum}
                    onChange={(e) => setDSupOrderNum(e.target.value)}
                    placeholder="TG-98765"
                    className={`${inputCls} font-mono-num`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#26324B] mb-1">شركة الشحن</label>
                  <input
                    type="text"
                    maxLength={100}
                    value={dCourier}
                    onChange={(e) => setDCourier(e.target.value)}
                    placeholder="مثال: Bosta / Aramex"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#26324B] mb-1">رقم التتبع / البوليصة</label>
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={100}
                    value={dTracking}
                    onChange={(e) => setDTracking(e.target.value)}
                    placeholder="TRK-123456"
                    className={`${inputCls} font-mono-num`}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#26324B] mb-1">تحديث حالة الطلب في MemoStore</label>
                  <select
                    value={dNextOrderStatus}
                    onChange={(e) => setDNextOrderStatus(e.target.value as OrderStatus)}
                    className={inputCls}
                  >
                    {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {ORDER_STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#26324B] mb-1">ملاحظة التوريد</label>
                  <textarea
                    rows={2}
                    maxLength={400}
                    value={dNote}
                    onChange={(e) => setDNote(e.target.value)}
                    placeholder="تفاصيل التواصل مع المورد أو سبب التأخير..."
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#E7EAF3]">
                <button
                  type="button"
                  onClick={() => setDispatchOrder(null)}
                  className="px-4 py-2 text-xs ds-btn-secondary cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={dSaving}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs ds-btn-primary cursor-pointer disabled:opacity-60"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{dSaving ? 'جارٍ الحفظ...' : 'حفظ التحديث'}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
