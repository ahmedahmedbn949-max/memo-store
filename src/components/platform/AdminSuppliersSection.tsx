import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Edit3,
  Eye,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Truck,
} from 'lucide-react';
import { getArabicFirestoreErrorMessage } from '../../firebase';
import { KpiBlock } from './DashboardLayout';
import { SupplierDetailView } from './SupplierDetailView';
import { SupplierFormModal } from './SupplierFormModal';
import { PaginationBar, usePagination } from './UiPrimitives';
import {
  CONNECTION_STATUS_LABELS,
  SUPPLIER_STATUS_LABELS,
  SUPPLIER_TYPE_LABELS,
  deleteSupplierRecord,
  loadSuppliersBundle,
  runSupplierConnectionTest,
  persistConnectionTestResult,
  saveSupplierWithIntegration,
  updateSupplierStatus,
  type SaveSupplierInput,
  type SupplierConnectionStatus,
  type SupplierIntegrationRecord,
  type SupplierRecord,
  type SupplierStatus,
  type SupplierType,
  type SyncLogRecord,
} from '../../platform/suppliers';
import { usePlatform } from '../../platform/PlatformContext';

class AdminSuppliersErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error('[AdminSuppliers] Render error:', { name: error?.name, message: error?.message });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="ds-card border-[#E5484D]/30 p-8 text-center space-y-3">
          <AlertTriangle className="w-8 h-8 text-[#E5484D] mx-auto" />
          <h3 className="text-lg font-extrabold text-[#20254A]">تعذر عرض قسم إدارة الموردين</h3>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false })}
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

export function AdminSuppliersSection() {
  return (
    <AdminSuppliersErrorBoundary>
      <AdminSuppliersSectionInner />
    </AdminSuppliersErrorBoundary>
  );
}

function AdminSuppliersSectionInner() {
  const { user, authReady, isAdmin, products, orders, commissions, settlements, showToast } = usePlatform();

  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([]);
  const [integrations, setIntegrations] = useState<Record<string, SupplierIntegrationRecord>>({});
  const [syncLogs, setSyncLogs] = useState<SyncLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | SupplierStatus>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | SupplierType>('all');
  const [connFilter, setConnFilter] = useState<'all' | SupplierConnectionStatus>('all');

  // Views & Modals
  const [selectedSupplierId, setSelectedSupplierId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<SupplierRecord | null>(null);
  const [deletingSupplier, setDeletingSupplier] = useState<SupplierRecord | null>(null);
  const [busy, setBusy] = useState(false);

  const loadAll = useCallback(async () => {
    if (!authReady || !user || !isAdmin) return;
    setLoading(true);
    setLoadError(null);
    try {
      const data = await loadSuppliersBundle();
      setSuppliers(data.suppliers);
      setIntegrations(data.integrations);
      setSyncLogs(data.syncLogs);
    } catch (err) {
      setLoadError(getArabicFirestoreErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [authReady, user, isAdmin]);

  useEffect(() => {
    if (authReady && user && isAdmin) {
      loadAll();
    } else if (authReady) {
      setLoading(false);
    }
  }, [authReady, user, isAdmin, loadAll]);

  // Derived real product & order counts linked to each supplier (zero mock numbers)
  const supplierMetrics = useMemo(() => {
    const productIdsBySupplier = new Map<string, Set<string>>();
    const countProductsBySupplier = new Map<string, number>();
    const countOrdersBySupplier = new Map<string, number>();
    let totalImportedProducts = 0;
    let totalAvailableProducts = 0;

    for (const p of products) {
      if (!p.supplierId) continue;
      totalImportedProducts += 1;
      if (p.status === 'approved' && p.isActive) totalAvailableProducts += 1;

      countProductsBySupplier.set(p.supplierId, (countProductsBySupplier.get(p.supplierId) || 0) + 1);
      if (!productIdsBySupplier.has(p.supplierId)) productIdsBySupplier.set(p.supplierId, new Set());
      productIdsBySupplier.get(p.supplierId)!.add(p.id);
    }

    let totalSupplierOrders = 0;
    const productSupplierMap = new Map<string, string>();
    for (const [supId, prodIds] of productIdsBySupplier.entries()) {
      for (const pid of prodIds) productSupplierMap.set(pid, supId);
    }
    for (const o of orders) {
      const matchedSupId = (o.supplierId && o.supplierId.trim()) || productSupplierMap.get(o.productId);
      if (matchedSupId) {
        countOrdersBySupplier.set(matchedSupId, (countOrdersBySupplier.get(matchedSupId) || 0) + 1);
        totalSupplierOrders += 1;
      }
    }

    return {
      productIdsBySupplier,
      countProductsBySupplier,
      countOrdersBySupplier,
      totalImportedProducts,
      totalAvailableProducts,
      totalSupplierOrders,
    };
  }, [products, orders]);

  const filteredSuppliers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (typeFilter !== 'all' && s.supplierType !== typeFilter) return false;
      if (connFilter !== 'all' && s.connectionStatus !== connFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        (s.description || '').toLowerCase().includes(q) ||
        SUPPLIER_TYPE_LABELS[s.supplierType].toLowerCase().includes(q)
      );
    });
  }, [suppliers, search, statusFilter, typeFilter, connFilter]);

  const pager = usePagination(filteredSuppliers, 10);

  if (!authReady || loading) {
    return (
      <div className="ds-card p-10 text-center space-y-3">
        <RefreshCw className="w-7 h-7 text-[#3346D3] animate-spin mx-auto" />
        <p className="text-sm font-semibold text-[#55607A]">جارٍ تحميل بيانات الموردين...</p>
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="ds-card p-8 text-center space-y-2 border-[#E5484D]/30">
        <AlertTriangle className="w-8 h-8 text-[#E5484D] mx-auto" />
        <h3 className="text-base font-extrabold text-[#20254A]">غير مصرح بالوصول</h3>
        <p className="text-xs text-[#55607A]">قسم إدارة الموردين متاح لمدير المنصة فقط.</p>
      </div>
    );
  }

  const handleSaveSupplier = async (
    payload: Omit<SaveSupplierInput, 'adminUid' | 'adminEmail'> & {
      transientApiKey?: string;
      transientApiSecret?: string;
    }
  ) => {
    setBusy(true);
    try {
      const { transientApiKey, transientApiSecret, ...firestoreInput } = payload;
      const savedId = await saveSupplierWithIntegration({
        ...firestoreInput,
        adminUid: user.uid,
        adminEmail: user.email || '',
      });

      // Optional one-time live connection test if admin supplied transient credentials or API base URL
      if (transientApiKey || transientApiSecret) {
        try {
          const testRes = await runSupplierConnectionTest(user, {
            adapterKey: payload.adapterKey,
            authType: payload.authType,
            apiBaseUrl: payload.apiBaseUrl,
            productsEndpoint: payload.productsEndpoint,
            apiKeyHeaderName: payload.apiKeyHeaderName,
            apiSecretHeaderName: payload.apiSecretHeaderName,
            secretEnvKeyName: payload.secretEnvKeyName,
            secretEnvSecretName: payload.secretEnvSecretName,
            transientApiKey,
            transientApiSecret,
          });
          const loaded = await loadSuppliersBundle();
          const savedSup = loaded.suppliers.find((s) => s.id === savedId);
          const savedInt = loaded.integrations[savedId];
          if (savedSup && savedInt) {
            await persistConnectionTestResult({
              supplier: savedSup,
              integration: savedInt,
              result: testRes,
              adminUid: user.uid,
              adminEmail: user.email || '',
            });
          }
          showToast(
            testRes.ok ? 'تم حفظ المورد ونجح اختبار الاتصال الفعلي' : `تم حفظ المورد (فشل اختبار الاتصال: ${testRes.message})`,
            testRes.ok ? 'success' : 'info'
          );
        } catch {
          showToast('تم حفظ المورد بأمان دون تخزين الأسرار. تعذر إتمام اختبار الاتصال اللحظي.', 'info');
        }
      } else {
        showToast(payload.supplierId ? 'تم تحديث بيانات المورد بنجاح' : 'تم إضافة المورد بنجاح', 'success');
      }

      setFormOpen(false);
      setEditingSupplier(null);
      await loadAll();
    } finally {
      setBusy(false);
    }
  };

  const handleToggleStatus = async (sup: SupplierRecord) => {
    const nextStatus: SupplierStatus = sup.status === 'active' ? 'paused' : 'active';
    setBusy(true);
    try {
      await updateSupplierStatus({
        supplier: sup,
        status: nextStatus,
        adminUid: user.uid,
        adminEmail: user.email || '',
      });
      showToast(`تم تغيير حالة المورد إلى: ${SUPPLIER_STATUS_LABELS[nextStatus]}`, 'success');
      await loadAll();
    } catch {
      showToast('تعذر تحديث حالة المورد.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingSupplier) return;
    setBusy(true);
    try {
      await deleteSupplierRecord(deletingSupplier.id);
      showToast('تم حذف المورد وإعدادات الربط بنجاح (المنتجات والطلبات السابقة محفوظة)', 'success');
      if (selectedSupplierId === deletingSupplier.id) setSelectedSupplierId(null);
      setDeletingSupplier(null);
      await loadAll();
    } catch {
      showToast('تعذر حذف المورد.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const selectedSupplier = selectedSupplierId ? suppliers.find((s) => s.id === selectedSupplierId) || null : null;

  if (selectedSupplier) {
    const supProducts = products.filter((p) => p.supplierId === selectedSupplier.id);
    const supProdIds = supplierMetrics.productIdsBySupplier.get(selectedSupplier.id) || new Set<string>();
    const supOrders = orders.filter((o) => o.supplierId === selectedSupplier.id || supProdIds.has(o.productId));
    const supLogs = syncLogs.filter((l) => l.supplierId === selectedSupplier.id);

    return (
      <>
        <SupplierDetailView
          supplier={selectedSupplier}
          integration={integrations[selectedSupplier.id] || null}
          supplierProducts={supProducts}
          supplierOrders={supOrders}
          commissions={commissions}
          settlements={settlements}
          syncLogs={supLogs}
          onBack={() => setSelectedSupplierId(null)}
          onEdit={() => {
            setEditingSupplier(selectedSupplier);
            setFormOpen(true);
          }}
          onReload={loadAll}
        />
        <SupplierFormModal
          open={formOpen}
          onClose={() => {
            setFormOpen(false);
            setEditingSupplier(null);
          }}
          onSubmit={handleSaveSupplier}
          supplier={editingSupplier}
          integration={editingSupplier ? integrations[editingSupplier.id] || null : null}
          busy={busy}
        />
      </>
    );
  }

  const activeSuppliersCount = suppliers.filter((s) => s.status === 'active').length;

  const statusBadge = (s: SupplierStatus) => {
    if (s === 'active') return 'bg-[#E8F7F0] text-[#16A36A] border-[#16A36A]/20';
    if (s === 'paused') return 'bg-[#FFF6E5] text-[#B7791F] border-[#D69E2E]/25';
    return 'bg-[#F1F3FA] text-[#55607A] border-[#D7DEF5]';
  };

  const connBadge = (s: SupplierConnectionStatus) => {
    if (s === 'connected') return 'bg-[#E8F7F0] text-[#16A36A] border-[#16A36A]/20';
    if (s === 'failed') return 'bg-[#FDECEC] text-[#C62828] border-[#E5484D]/25';
    if (s === 'not_configured') return 'bg-[#FFF6E5] text-[#B7791F] border-[#D69E2E]/25';
    return 'bg-[#EEF0FD] text-[#3346D3] border-[#3346D3]/20';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#26324B] flex items-center gap-2.5">
            <Truck className="w-6 h-6 text-[#3346D3]" />
            <span>إدارة الموردين</span>
          </h2>
          <p className="text-sm text-[#55607A] mt-1">
            ربط الموردين الخارجيين عبر مهايئات مستقلة (Taager / REST API / كتالوج يدوي) مع حماية الأسرار ومراجعة المنتجات قبل النشر.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs ds-btn-secondary cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>تحديث</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingSupplier(null);
              setFormOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs ds-btn-primary cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة مورد</span>
          </button>
        </div>
      </div>

      {loadError && (
        <div className="p-4 rounded-2xl bg-[#FDECEC] border border-[#E5484D]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#C62828]">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={loadAll}
            className="px-3.5 py-1.5 rounded-lg bg-white border border-[#E5484D]/30 font-bold cursor-pointer"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* KPI Dashboard Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        <KpiBlock label="إجمالي الموردين" value={suppliers.length} tone="primary" />
        <KpiBlock label="الموردون النشطون" value={activeSuppliersCount} tone="success" />
        <KpiBlock label="المنتجات المستوردة" value={supplierMetrics.totalImportedProducts} tone="violet" />
        <KpiBlock label="المنتجات المتاحة للمسوقين" value={supplierMetrics.totalAvailableProducts} tone="cyan" />
        <KpiBlock label="الطلبات المرتبطة بالموردين" value={supplierMetrics.totalSupplierOrders} tone="info" />
      </div>

      {/* Filters */}
      <div className="ds-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#7B849A] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث باسم المورد أو الوصف..."
            className="w-full ps-10 pe-3.5 py-2.5 text-xs ds-input"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | SupplierStatus)}
          className="px-3 py-2.5 text-xs ds-input"
        >
          <option value="all">كل حالات المورد</option>
          {(Object.keys(SUPPLIER_STATUS_LABELS) as SupplierStatus[]).map((k) => (
            <option key={k} value={k}>
              {SUPPLIER_STATUS_LABELS[k]}
            </option>
          ))}
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'all' | SupplierType)}
          className="px-3 py-2.5 text-xs ds-input"
        >
          <option value="all">كل أنواع الموردين</option>
          {(Object.keys(SUPPLIER_TYPE_LABELS) as SupplierType[]).map((k) => (
            <option key={k} value={k}>
              {SUPPLIER_TYPE_LABELS[k]}
            </option>
          ))}
        </select>
        <select
          value={connFilter}
          onChange={(e) => setConnFilter(e.target.value as 'all' | SupplierConnectionStatus)}
          className="px-3 py-2.5 text-xs ds-input"
        >
          <option value="all">كل حالات الاتصال</option>
          {(Object.keys(CONNECTION_STATUS_LABELS) as SupplierConnectionStatus[]).map((k) => (
            <option key={k} value={k}>
              {CONNECTION_STATUS_LABELS[k]}
            </option>
          ))}
        </select>
      </div>

      {/* Suppliers Table (Desktop) + Cards (Mobile) */}
      <div className="ds-card overflow-hidden">
        {filteredSuppliers.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <Truck className="w-12 h-12 text-[#C8D0EC] mx-auto" />
            <h3 className="text-base font-extrabold text-[#20254A]">
              {suppliers.length === 0 ? 'لا يوجد موردون مضافون بعد' : 'لا توجد نتائج مطابقة للبحث'}
            </h3>
            <p className="text-xs text-[#55607A] max-w-md mx-auto">
              {suppliers.length === 0
                ? 'ابدأ بإضافة أول مورد (مثل Taager أو مورد REST API أو كتالوج يدوي) لإدارة الربط واستيراد المنتجات بأمان.'
                : 'جرّب تغيير كلمات البحث أو إعادة ضبط الفلاتر.'}
            </p>
            {suppliers.length === 0 && (
              <button
                type="button"
                onClick={() => {
                  setEditingSupplier(null);
                  setFormOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs ds-btn-primary cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة أول مورد</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F7F8FF] text-[11px] font-bold text-[#55607A]">
                  <tr>
                    <th className="p-4 text-start">المورد</th>
                    <th className="p-4 text-start">نوع المورد</th>
                    <th className="p-4 text-start">حالة المورد</th>
                    <th className="p-4 text-start">حالة الاتصال</th>
                    <th className="p-4 text-start">المنتجات</th>
                    <th className="p-4 text-start">الطلبات</th>
                    <th className="p-4 text-start">آخر مزامنة</th>
                    <th className="p-4 text-start">الإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3FA]">
                  {pager.pagedItems.map((s) => {
                    const pCount = supplierMetrics.countProductsBySupplier.get(s.id) ?? 0;
                    const oCount = supplierMetrics.countOrdersBySupplier.get(s.id) ?? 0;
                    return (
                      <tr key={s.id} className="hover:bg-[#FAFBFD] transition-colors">
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-[#EEF0FD] border border-[#D7DEF5] flex items-center justify-center overflow-hidden shrink-0">
                              {s.logoUrl ? (
                                <img src={s.logoUrl} alt={s.name} className="w-full h-full object-cover" />
                              ) : (
                                <span className="text-sm font-extrabold text-[#3346D3]">{s.name.charAt(0)}</span>
                              )}
                            </div>
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => setSelectedSupplierId(s.id)}
                                className="font-bold text-[#20254A] hover:text-[#3346D3] cursor-pointer text-start"
                              >
                                {s.name}
                              </button>
                              <p className="text-[11px] text-[#7B849A] font-mono-num">
                                Adapter: {s.adapterKey} · هامش: {s.defaultMarginPercent}%
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="p-4 text-xs text-[#55607A]">{SUPPLIER_TYPE_LABELS[s.supplierType]}</td>
                        <td className="p-4">
                          <span className={`px-2.5 py-0.5 text-[11px] font-bold rounded-full border ${statusBadge(s.status)}`}>
                            {SUPPLIER_STATUS_LABELS[s.status]}
                          </span>
                        </td>
                        <td className="p-4">
                          <span className={`px-2.5 py-0.5 text-[11px] font-bold rounded-full border ${connBadge(s.connectionStatus)}`}>
                            {CONNECTION_STATUS_LABELS[s.connectionStatus]}
                          </span>
                        </td>
                        <td className="p-4 font-mono-num text-xs font-bold text-[#20254A]">{pCount}</td>
                        <td className="p-4 font-mono-num text-xs font-bold text-[#3346D3]">{oCount}</td>
                        <td className="p-4 text-[11px] text-[#7B849A] whitespace-nowrap">
                          {s.lastSyncedAt ? new Date(s.lastSyncedAt).toLocaleString('ar-EG') : 'لم تتم بعد'}
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedSupplierId(s.id)}
                              className="p-2 rounded-lg text-[#3346D3] hover:bg-[#EEF0FD] cursor-pointer"
                              title="عرض التفاصيل"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingSupplier(s);
                                setFormOpen(true);
                              }}
                              className="p-2 rounded-lg text-[#55607A] hover:bg-[#F1F3FA] cursor-pointer"
                              title="تعديل"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleToggleStatus(s)}
                              className="p-2 rounded-lg text-[#B7791F] hover:bg-[#FFF6E5] cursor-pointer"
                              title={s.status === 'active' ? 'إيقاف مؤقت' : 'تفعيل'}
                            >
                              {s.status === 'active' ? <PauseCircle className="w-4 h-4" /> : <PlayCircle className="w-4 h-4" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingSupplier(s)}
                              className="p-2 rounded-lg text-[#C62828] hover:bg-[#FDECEC] cursor-pointer"
                              title="حذف"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="lg:hidden divide-y divide-[#F1F3FA]">
              {pager.pagedItems.map((s) => {
                const pCount = supplierMetrics.countProductsBySupplier.get(s.id) ?? 0;
                const oCount = supplierMetrics.countOrdersBySupplier.get(s.id) ?? 0;
                return (
                  <div key={s.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#EEF0FD] border border-[#D7DEF5] flex items-center justify-center overflow-hidden shrink-0">
                          {s.logoUrl ? (
                            <img src={s.logoUrl} alt={s.name} className="w-full h-full object-cover" />
                          ) : (
                            <span className="text-sm font-extrabold text-[#3346D3]">{s.name.charAt(0)}</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-[#20254A] truncate">{s.name}</p>
                          <p className="text-[11px] text-[#7B849A]">{SUPPLIER_TYPE_LABELS[s.supplierType]}</p>
                        </div>
                      </div>
                      <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full border shrink-0 ${statusBadge(s.status)}`}>
                        {SUPPLIER_STATUS_LABELS[s.status]}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className={`px-2 py-0.5 font-bold rounded-full border ${connBadge(s.connectionStatus)}`}>
                        {CONNECTION_STATUS_LABELS[s.connectionStatus]}
                      </span>
                      <span className="text-[#55607A]">منتجات: <strong className="font-mono-num">{pCount}</strong></span>
                      <span className="text-[#55607A]">طلبات: <strong className="font-mono-num">{oCount}</strong></span>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setSelectedSupplierId(s.id)}
                        className="flex-1 py-2 text-xs ds-btn-primary cursor-pointer"
                      >
                        عرض التفاصيل
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSupplier(s);
                          setFormOpen(true);
                        }}
                        className="px-3 py-2 text-xs ds-btn-secondary cursor-pointer"
                      >
                        تعديل
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingSupplier(s)}
                        className="p-2 rounded-xl border border-[#E5484D]/30 text-[#C62828] cursor-pointer"
                        aria-label="حذف"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {pager.totalPages > 1 && (
              <div className="p-4 border-t border-[#E7EAF3]">
                <PaginationBar
                  page={pager.page}
                  totalPages={pager.totalPages}
                  totalItems={pager.totalItems}
                  pageSize={pager.pageSize}
                  onPageChange={pager.setPage}
                />
              </div>
            )}
          </>
        )}
      </div>

      {/* Add / Edit Modal */}
      <SupplierFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingSupplier(null);
        }}
        onSubmit={handleSaveSupplier}
        supplier={editingSupplier}
        integration={editingSupplier ? integrations[editingSupplier.id] || null : null}
        busy={busy}
      />

      {/* Delete Confirmation Modal */}
      {deletingSupplier && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#20254A]/60 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-3xl border border-[#E7EAF3] shadow-2xl p-6 space-y-4">
            <h3 className="text-lg font-extrabold text-[#20254A]">تأكيد حذف المورد</h3>
            <p className="text-sm text-[#55607A] leading-relaxed">
              هل أنت متأكد من حذف المورد <strong>"{deletingSupplier.name}"</strong> وإعدادات ربطه؟ لن يتم حذف أي منتجات أو طلبات سابقة مرتبطة به.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeletingSupplier(null)}
                className="px-4 py-2 text-xs ds-btn-secondary cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmDelete}
                className="px-5 py-2 text-xs font-bold rounded-xl bg-[#E5484D] text-white hover:bg-[#c9373c] cursor-pointer disabled:opacity-60"
              >
                {busy ? 'جارٍ الحذف...' : 'حذف المورد'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
