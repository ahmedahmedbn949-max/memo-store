import React, { useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Edit3,
  Eye,
  Package,
  Plus,
  RotateCcw,
  Search,
  ShoppingBag,
  Store,
  Trash2,
  TrendingUp,
  X,
  XCircle,
} from 'lucide-react';
import {
  EGYPT_GOVERNORATES,
  formatDateAr,
  formatEGP,
  PAYOUT_METHOD_LABELS,
} from '../../platform/constants';
import {
  adminCreateMerchant,
  adminDeleteMerchant,
  adminUpdateMerchantDetails,
  adminUpdateMerchantStatus,
} from '../../platform/operations';
import { getArabicFirestoreErrorMessage } from '../../firebase';
import type {
  ApprovalStatus,
  Merchant,
  MvOrder,
  MvProduct,
  PayoutMethod,
} from '../../platform/types';
import { KpiBlock } from './DashboardLayout';
import { MediaImage, OrderStatusLabel, ProductStatusLabel } from './StatusLabel';
import { PaginationBar, usePagination } from './UiPrimitives';

const inputCls = 'w-full px-3.5 py-2.5 text-sm ds-input';

export const MERCHANT_STATUS_LABELS: Record<ApprovalStatus, string> = {
  pending: 'قيد المراجعة',
  approved: 'نشط',
  rejected: 'مرفوض',
  suspended: 'موقوف',
};

function MerchantStatusBadge({ status }: { status: ApprovalStatus }) {
  const styles: Record<ApprovalStatus, string> = {
    pending: 'bg-[#FEF6E7] text-[#B45309] border-[#F59E0B]/30',
    approved: 'bg-[#E8F7F0] text-[#16A36A] border-[#16A36A]/25',
    rejected: 'bg-[#FDECEC] text-[#E5484D] border-[#E5484D]/25',
    suspended: 'bg-[#F1F3FA] text-[#55607A] border-[#D5DAE8]',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap ${styles[status]}`}
    >
      {MERCHANT_STATUS_LABELS[status]}
    </span>
  );
}

function ModalShell({
  title,
  onClose,
  maxWidth = 'max-w-2xl',
  children,
}: {
  title: string;
  onClose: () => void;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 bg-[#20254A]/45 backdrop-blur-xs flex items-center justify-center p-4"
      dir="rtl"
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidth} max-h-[90vh] overflow-y-auto bg-white rounded-2xl border border-[#E7EAF3] shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 bg-white border-b border-[#E7EAF3] px-5 py-4 flex items-center justify-between gap-3">
          <h3 className="text-base font-extrabold text-[#20254A] truncate">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#7B849A] hover:text-[#20254A] hover:bg-[#F7F8FF] cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

interface AdminMerchantsSectionProps {
  merchants: Merchant[];
  products: MvProduct[];
  orders: MvOrder[];
  defaultPlatformFeePercent: number;
  adminUid: string;
  adminEmail: string;
  search: string;
  onSearchChange: (val: string) => void;
  onSwitchToApiSuppliers?: () => void;
  showToast: (text: string, type?: 'success' | 'error' | 'info') => void;
}

export function AdminMerchantsSection({
  merchants,
  products,
  orders,
  defaultPlatformFeePercent,
  adminUid,
  adminEmail,
  search,
  onSearchChange,
  onSwitchToApiSuppliers,
  showToast,
}: AdminMerchantsSectionProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | ApprovalStatus>('all');
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingMerchant, setEditingMerchant] = useState<Merchant | null>(null);
  const [detailMerchant, setDetailMerchant] = useState<Merchant | null>(null);
  const [detailTab, setDetailTab] = useState<'info' | 'products' | 'sales'>('info');
  const [actionModal, setActionModal] = useState<{ merchant: Merchant; status: ApprovalStatus } | null>(null);
  const [actionFeePercent, setActionFeePercent] = useState(String(defaultPlatformFeePercent));
  const [actionReason, setActionReason] = useState('');
  const [deletingMerchant, setDeletingMerchant] = useState<Merchant | null>(null);
  const [busy, setBusy] = useState(false);

  // Per-merchant metrics derived live from products and orders collections
  const metricsByMerchant = useMemo(() => {
    const map = new Map<
      string,
      {
        products: MvProduct[];
        orders: MvOrder[];
        deliveredOrders: MvOrder[];
        deliveredSales: number;
        grossSales: number;
        platformFee: number;
        merchantNet: number;
      }
    >();

    for (const m of merchants) {
      map.set(m.id, {
        products: [],
        orders: [],
        deliveredOrders: [],
        deliveredSales: 0,
        grossSales: 0,
        platformFee: 0,
        merchantNet: 0,
      });
    }

    for (const p of products) {
      const entry = map.get(p.merchantId);
      if (entry) entry.products.push(p);
    }

    for (const o of orders) {
      const entry = map.get(o.merchantId);
      if (!entry) continue;
      entry.orders.push(o);
      entry.grossSales += o.totalAmount || 0;
      if (o.status === 'Delivered') {
        entry.deliveredOrders.push(o);
        entry.deliveredSales += o.totalAmount || 0;
        entry.platformFee += o.totalPlatformFee || 0;
        entry.merchantNet += o.totalMerchantNet || 0;
      }
    }

    return map;
  }, [merchants, products, orders]);

  const kpis = useMemo(() => {
    let active = 0;
    let pending = 0;
    let blocked = 0;
    let totalDeliveredSales = 0;

    for (const m of merchants) {
      if (m.status === 'approved') active += 1;
      else if (m.status === 'pending') pending += 1;
      else blocked += 1;
      totalDeliveredSales += metricsByMerchant.get(m.id)?.deliveredSales ?? 0;
    }

    return { active, pending, blocked, totalDeliveredSales };
  }, [merchants, metricsByMerchant]);

  const filteredMerchants = useMemo(() => {
    const q = search.trim().toLowerCase();
    return merchants.filter((m) => {
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (!q) return true;
      return (
        m.businessName.toLowerCase().includes(q) ||
        m.ownerName.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q) ||
        m.governorate.toLowerCase().includes(q) ||
        m.activityType.toLowerCase().includes(q)
      );
    });
  }, [merchants, statusFilter, search]);

  const pager = usePagination(filteredMerchants, 10);

  const openStatusAction = (merchant: Merchant, status: ApprovalStatus) => {
    setActionFeePercent(String(merchant.platformFeePercent ?? defaultPlatformFeePercent));
    setActionReason(merchant.rejectionReason || '');
    setActionModal({ merchant, status });
  };

  const handleConfirmStatusAction = async () => {
    if (!actionModal) return;
    setBusy(true);
    try {
      const feeNum = Number(actionFeePercent);
      await adminUpdateMerchantStatus({
        merchant: actionModal.merchant,
        status: actionModal.status,
        platformFeePercent:
          actionModal.status === 'approved' && Number.isFinite(feeNum) ? feeNum : undefined,
        rejectionReason:
          actionModal.status === 'rejected' || actionModal.status === 'suspended'
            ? actionReason
            : '',
        adminUid,
        adminEmail,
      });
      showToast(
        `تم تحديث حالة المورد إلى: ${MERCHANT_STATUS_LABELS[actionModal.status]}`,
        'success'
      );
      setActionModal(null);
      setActionReason('');
    } catch (err) {
      showToast(getArabicFirestoreErrorMessage(err, 'تعذر تحديث حالة المورد.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingMerchant) return;
    setBusy(true);
    try {
      await adminDeleteMerchant({
        merchant: deletingMerchant,
        adminUid,
        adminEmail,
      });
      showToast('تم حذف سجل المورد بنجاح مع الاحتفاظ بسجلات الطلبات السابقة.', 'info');
      if (detailMerchant?.id === deletingMerchant.id) setDetailMerchant(null);
      setDeletingMerchant(null);
    } catch (err) {
      showToast(getArabicFirestoreErrorMessage(err, 'تعذر حذف المورد.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const liveDetailMerchant = detailMerchant
    ? merchants.find((m) => m.id === detailMerchant.id) || detailMerchant
    : null;
  const detailMetrics = liveDetailMerchant
    ? metricsByMerchant.get(liveDetailMerchant.id)
    : undefined;

  return (
    <div className="space-y-6">
      {/* Header & primary action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#20254A]">إدارة الموردين</h2>
          <p className="text-xs sm:text-sm text-[#7B849A]">
            مراجعة طلبات الموردين والتجار والمصانع، إدارة الحالات، عرض المنتجات، ومتابعة المبيعات مباشرة من قاعدة البيانات.
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          {onSwitchToApiSuppliers && (
            <button
              type="button"
              onClick={onSwitchToApiSuppliers}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs ds-btn-secondary cursor-pointer"
            >
              <span>موردو API (خارجي)</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setEditingMerchant(null);
              setFormModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs ds-btn-primary cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة مورد جديد</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        <KpiBlock label="إجمالي الموردين" value={merchants.length} tone="primary" icon={Store} />
        <KpiBlock label="الموردون النشطون" value={kpis.active} tone="success" icon={CheckCircle2} />
        <KpiBlock label="قيد المراجعة" value={kpis.pending} tone="warning" icon={Eye} />
        <KpiBlock label="مرفوض / موقوف" value={kpis.blocked} tone="danger" icon={Ban} />
        <KpiBlock
          label="إجمالي المبيعات المسلمة"
          value={formatEGP(kpis.totalDeliveredSales)}
          tone="cyan"
          icon={TrendingUp}
        />
      </div>

      {/* Status Filters & Search */}
      <div className="flex flex-col lg:flex-row gap-3 justify-between">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {(['all', 'pending', 'approved', 'rejected', 'suspended'] as const).map((s) => {
            const count =
              s === 'all'
                ? merchants.length
                : merchants.filter((m) => m.status === s).length;
            return (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setStatusFilter(s);
                  pager.setPage(1);
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  statusFilter === s
                    ? 'bg-[#3346D3] text-white shadow-sm'
                    : 'bg-white border border-[#E7EAF3] text-[#55607A] hover:text-[#3346D3]'
                }`}
              >
                {s === 'all' ? 'الكل' : MERCHANT_STATUS_LABELS[s]} ({count})
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-[#3346D3] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={search}
            onChange={(e) => {
              onSearchChange(e.target.value);
              pager.setPage(1);
            }}
            placeholder="بحث بالاسم أو المالك أو الهاتف أو المحافظة..."
            className={`${inputCls} pr-9`}
          />
        </div>
      </div>

      {/* Desktop Table & Mobile Cards */}
      <div className="ds-card overflow-hidden">
        {filteredMerchants.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#EEF0FD] text-[#3346D3] flex items-center justify-center mx-auto">
              <Store className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-[#26324B]">لا يوجد موردون مطابقون للبحث</p>
            <p className="text-xs text-[#7B849A]">
              جرّب تغيير حالة التصفية أو أضف مورداً جديداً مباشرة من زر «إضافة مورد جديد».
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-sm text-right">
                <thead className="ds-table-head text-xs">
                  <tr>
                    <th className="py-3.5 px-4 font-semibold">المورد / النشاط</th>
                    <th className="py-3.5 px-4 font-semibold">المسؤول / التواصل</th>
                    <th className="py-3.5 px-4 font-semibold">نسبة المنصة</th>
                    <th className="py-3.5 px-4 font-semibold">المنتجات / الطلبات</th>
                    <th className="py-3.5 px-4 font-semibold">المبيعات المسلمة</th>
                    <th className="py-3.5 px-4 font-semibold">الحالة</th>
                    <th className="py-3.5 px-4 font-semibold">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3FA]">
                  {pager.pagedItems.map((mer) => {
                    const stats = metricsByMerchant.get(mer.id);
                    const pCount = stats?.products.length ?? 0;
                    const oCount = stats?.orders.length ?? 0;
                    const deliveredSales = stats?.deliveredSales ?? 0;
                    return (
                      <tr key={mer.id} className="hover:bg-[#FAFBFD] transition-colors">
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            onClick={() => {
                              setDetailMerchant(mer);
                              setDetailTab('info');
                            }}
                            className="text-right font-bold text-[#26324B] hover:text-[#3346D3] cursor-pointer"
                          >
                            {mer.businessName}
                          </button>
                          <p className="text-xs text-[#7B849A] mt-0.5">
                            {mer.activityType} · {mer.governorate}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#55607A]">
                          <p className="font-medium text-[#26324B]">{mer.ownerName}</p>
                          <p className="font-mono-num tabular-nums text-[#7B849A]" dir="ltr">
                            {mer.phone}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 font-mono-num tabular-nums font-bold text-[#3346D3]">
                          {mer.platformFeePercent ?? defaultPlatformFeePercent}%
                        </td>
                        <td className="py-3.5 px-4 text-xs font-mono-num tabular-nums text-[#55607A]">
                          <button
                            type="button"
                            onClick={() => {
                              setDetailMerchant(mer);
                              setDetailTab('products');
                            }}
                            className="hover:text-[#3346D3] hover:underline cursor-pointer"
                          >
                            {pCount} منتج
                          </button>
                          {' · '}
                          <button
                            type="button"
                            onClick={() => {
                              setDetailMerchant(mer);
                              setDetailTab('sales');
                            }}
                            className="hover:text-[#3346D3] hover:underline cursor-pointer"
                          >
                            {oCount} طلب
                          </button>
                        </td>
                        <td className="py-3.5 px-4 text-xs font-mono-num tabular-nums font-bold text-[#16A36A]">
                          {formatEGP(deliveredSales)}
                        </td>
                        <td className="py-3.5 px-4">
                          <MerchantStatusBadge status={mer.status} />
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => {
                                setDetailMerchant(mer);
                                setDetailTab('info');
                              }}
                              className="p-1.5 rounded-lg text-[#55607A] hover:text-[#3346D3] hover:bg-[#EEF0FD] cursor-pointer"
                              title="عرض الملف والمنتجات والمبيعات"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMerchant(mer);
                                setFormModalOpen(true);
                              }}
                              className="p-1.5 rounded-lg text-[#55607A] hover:text-[#3346D3] hover:bg-[#EEF0FD] cursor-pointer"
                              title="تعديل بيانات المورد"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            {mer.status !== 'approved' && (
                              <button
                                type="button"
                                onClick={() => openStatusAction(mer, 'approved')}
                                className="p-1.5 rounded-lg text-[#16A36A] hover:bg-[#E8F7F0] cursor-pointer"
                                title={mer.status === 'pending' ? 'قبول وتفعيل المورد' : 'إعادة تفعيل المورد'}
                              >
                                {mer.status === 'pending' ? (
                                  <CheckCircle2 className="w-4 h-4" />
                                ) : (
                                  <RotateCcw className="w-4 h-4" />
                                )}
                              </button>
                            )}
                            {mer.status === 'pending' && (
                              <button
                                type="button"
                                onClick={() => openStatusAction(mer, 'rejected')}
                                className="p-1.5 rounded-lg text-[#E5484D] hover:bg-[#FDECEC] cursor-pointer"
                                title="رفض الطلب"
                              >
                                <XCircle className="w-4 h-4" />
                              </button>
                            )}
                            {mer.status === 'approved' && (
                              <button
                                type="button"
                                onClick={() => openStatusAction(mer, 'suspended')}
                                className="p-1.5 rounded-lg text-[#B45309] hover:bg-[#FEF6E7] cursor-pointer"
                                title="إيقاف الحساب"
                              >
                                <Ban className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setDeletingMerchant(mer)}
                              className="p-1.5 rounded-lg text-[#E5484D] hover:bg-[#FDECEC] cursor-pointer"
                              title="حذف المورد"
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
              {pager.pagedItems.map((mer) => {
                const stats = metricsByMerchant.get(mer.id);
                const pCount = stats?.products.length ?? 0;
                const oCount = stats?.orders.length ?? 0;
                const deliveredSales = stats?.deliveredSales ?? 0;
                return (
                  <div key={mer.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-bold text-[#26324B] truncate">{mer.businessName}</p>
                        <p className="text-xs text-[#7B849A] mt-0.5">
                          {mer.activityType} · {mer.governorate}
                        </p>
                      </div>
                      <MerchantStatusBadge status={mer.status} />
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs bg-[#F7F8FF] rounded-xl p-2.5 text-center">
                      <div>
                        <p className="text-[#7B849A]">المنتجات</p>
                        <p className="font-mono-num font-bold text-[#26324B] mt-0.5">{pCount}</p>
                      </div>
                      <div>
                        <p className="text-[#7B849A]">الطلبات</p>
                        <p className="font-mono-num font-bold text-[#26324B] mt-0.5">{oCount}</p>
                      </div>
                      <div>
                        <p className="text-[#7B849A]">المبيعات</p>
                        <p className="font-mono-num font-bold text-[#16A36A] mt-0.5">
                          {formatEGP(deliveredSales)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-xs text-[#55607A]">
                      <span>{mer.ownerName}</span>
                      <span className="font-mono-num" dir="ltr">
                        {mer.phone}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setDetailMerchant(mer);
                          setDetailTab('info');
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#EEF0FD] text-[#3346D3] cursor-pointer"
                      >
                        التفاصيل
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMerchant(mer);
                          setFormModalOpen(true);
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#E7EAF3] text-[#26324B] cursor-pointer"
                      >
                        تعديل
                      </button>
                      {mer.status !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => openStatusAction(mer, 'approved')}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#E8F7F0] text-[#16A36A] cursor-pointer"
                        >
                          {mer.status === 'pending' ? 'قبول وتفعيل' : 'تفعيل'}
                        </button>
                      )}
                      {mer.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => openStatusAction(mer, 'rejected')}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#FDECEC] text-[#E5484D] cursor-pointer"
                        >
                          رفض
                        </button>
                      )}
                      {mer.status === 'approved' && (
                        <button
                          type="button"
                          onClick={() => openStatusAction(mer, 'suspended')}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#FEF6E7] text-[#B45309] cursor-pointer"
                        >
                          إيقاف
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDeletingMerchant(mer)}
                        className="p-1.5 rounded-lg text-[#E5484D] hover:bg-[#FDECEC] mr-auto cursor-pointer"
                        aria-label="حذف المورد"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <PaginationBar
              page={pager.page}
              totalPages={pager.totalPages}
              totalItems={pager.totalItems}
              pageSize={pager.pageSize}
              onPageChange={pager.setPage}
            />
          </>
        )}
      </div>

      {/* Add / Edit Merchant Modal */}
      {formModalOpen && (
        <MerchantFormModal
          merchant={editingMerchant}
          defaultFeePercent={defaultPlatformFeePercent}
          adminUid={adminUid}
          adminEmail={adminEmail}
          onClose={() => {
            setFormModalOpen(false);
            setEditingMerchant(null);
          }}
          onSaved={(msg) => {
            setFormModalOpen(false);
            setEditingMerchant(null);
            showToast(msg, 'success');
          }}
        />
      )}

      {/* Detail Modal: Info / Products / Sales Stats */}
      {liveDetailMerchant && (
        <ModalShell
          title={`ملف المورد: ${liveDetailMerchant.businessName}`}
          maxWidth="max-w-3xl"
          onClose={() => setDetailMerchant(null)}
        >
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                <MerchantStatusBadge status={liveDetailMerchant.status} />
                <span className="text-xs text-[#7B849A]">
                  تاريخ التسجيل: {formatDateAr(liveDetailMerchant.createdAt)}
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    setEditingMerchant(liveDetailMerchant);
                    setFormModalOpen(true);
                  }}
                  className="px-3 py-1.5 text-xs ds-btn-secondary inline-flex items-center gap-1 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  تعديل
                </button>
                {liveDetailMerchant.status !== 'approved' && (
                  <button
                    type="button"
                    onClick={() => openStatusAction(liveDetailMerchant, 'approved')}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#16A36A] text-white cursor-pointer"
                  >
                    {liveDetailMerchant.status === 'pending' ? 'قبول وتفعيل' : 'إعادة تفعيل'}
                  </button>
                )}
                {liveDetailMerchant.status === 'approved' && (
                  <button
                    type="button"
                    onClick={() => openStatusAction(liveDetailMerchant, 'suspended')}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#FEF6E7] text-[#B45309] border border-[#F59E0B]/30 cursor-pointer"
                  >
                    إيقاف
                  </button>
                )}
              </div>
            </div>

            {/* Sub Tabs */}
            <div className="flex items-center gap-2 border-b border-[#E7EAF3] pb-2 overflow-x-auto">
              {[
                { key: 'info' as const, label: 'البيانات الأساسية' },
                {
                  key: 'products' as const,
                  label: `المنتجات (${detailMetrics?.products.length ?? 0})`,
                },
                {
                  key: 'sales' as const,
                  label: `المبيعات والطلبات (${detailMetrics?.orders.length ?? 0})`,
                },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setDetailTab(t.key)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                    detailTab === t.key
                      ? 'bg-[#EEF0FD] text-[#3346D3]'
                      : 'text-[#55607A] hover:text-[#26324B]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {detailTab === 'info' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3]">
                  <p className="text-[#7B849A]">المسؤول</p>
                  <p className="text-[#26324B] font-semibold mt-1">{liveDetailMerchant.ownerName}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3]">
                  <p className="text-[#7B849A]">الهاتف</p>
                  <p className="text-[#26324B] font-mono-num font-semibold mt-1" dir="ltr">
                    {liveDetailMerchant.phone}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3]">
                  <p className="text-[#7B849A]">البريد الإلكتروني</p>
                  <p className="text-[#26324B] font-mono-num mt-1 break-all" dir="ltr">
                    {liveDetailMerchant.email}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3]">
                  <p className="text-[#7B849A]">نسبة عمولة المنصة</p>
                  <p className="text-[#3346D3] font-mono-num font-bold mt-1">
                    {liveDetailMerchant.platformFeePercent ?? defaultPlatformFeePercent}%
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3] col-span-full">
                  <p className="text-[#7B849A]">العنوان والنشاط</p>
                  <p className="text-[#26324B] font-semibold mt-1">
                    {liveDetailMerchant.activityType} · {liveDetailMerchant.governorate} —{' '}
                    {liveDetailMerchant.address}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3]">
                  <p className="text-[#7B849A]">السجل التجاري</p>
                  <p className="text-[#26324B] font-mono-num mt-1">
                    {liveDetailMerchant.commercialReg || '—'}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3]">
                  <p className="text-[#7B849A]">البطاقة الضريبية</p>
                  <p className="text-[#26324B] font-mono-num mt-1">
                    {liveDetailMerchant.taxId || '—'}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3] col-span-full">
                  <p className="text-[#7B849A]">بيانات التحصيل</p>
                  <p className="text-[#26324B] font-medium mt-1">
                    {liveDetailMerchant.payoutMethod
                      ? PAYOUT_METHOD_LABELS[liveDetailMerchant.payoutMethod]
                      : '—'}{' '}
                    · {liveDetailMerchant.payoutDetails || '—'}
                  </p>
                </div>
                {liveDetailMerchant.rejectionReason && (
                  <div className="p-3.5 rounded-xl bg-[#FDECEC] border border-[#E5484D]/25 col-span-full">
                    <p className="text-[#E5484D] font-bold">ملاحظة / سبب الرفض أو الإيقاف</p>
                    <p className="text-[#26324B] mt-1">{liveDetailMerchant.rejectionReason}</p>
                  </div>
                )}
              </div>
            )}

            {detailTab === 'products' && (
              <div className="space-y-2.5">
                {!detailMetrics || detailMetrics.products.length === 0 ? (
                  <div className="py-10 text-center text-xs text-[#7B849A] space-y-2">
                    <Package className="w-8 h-8 mx-auto text-[#B5BCCF]" />
                    <p>لا توجد منتجات مسجلة لهذا المورد حتى الآن.</p>
                  </div>
                ) : (
                  detailMetrics.products.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center gap-3 p-3 rounded-xl border border-[#E7EAF3] bg-[#FAFBFD]"
                    >
                      <MediaImage
                        src={p.imageUrl}
                        alt={p.nameAr}
                        className="w-12 h-12 rounded-lg object-cover shrink-0 border border-[#E7EAF3]"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-[#26324B] truncate">{p.nameAr}</p>
                        <p className="text-xs text-[#7B849A]">
                          {p.category} · المخزون:{' '}
                          <span className="font-mono-num font-semibold text-[#26324B]">
                            {p.stock}
                          </span>
                        </p>
                      </div>
                      <div className="text-left shrink-0 space-y-1">
                        <p className="text-xs font-mono-num font-bold text-[#3346D3]">
                          {formatEGP(p.salePrice)}
                        </p>
                        <ProductStatusLabel status={p.status} />
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {detailTab === 'sales' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3]">
                    <p className="text-[#7B849A]">إجمالي الطلبات</p>
                    <p className="text-lg font-extrabold font-mono-num text-[#20254A] mt-1">
                      {detailMetrics?.orders.length ?? 0}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#E8F7F0] border border-[#16A36A]/20">
                    <p className="text-[#16A36A]">مبيعات مسلمة</p>
                    <p className="text-lg font-extrabold font-mono-num text-[#16A36A] mt-1">
                      {formatEGP(detailMetrics?.deliveredSales ?? 0)}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#EEF0FD] border border-[#3346D3]/20">
                    <p className="text-[#3346D3]">حصة المنصة (مسلم)</p>
                    <p className="text-lg font-extrabold font-mono-num text-[#3346D3] mt-1">
                      {formatEGP(detailMetrics?.platformFee ?? 0)}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#E9FAFC] border border-[#27C6DA]/30">
                    <p className="text-[#0E8FA3]">صافي المورد (مسلم)</p>
                    <p className="text-lg font-extrabold font-mono-num text-[#0E8FA3] mt-1">
                      {formatEGP(detailMetrics?.merchantNet ?? 0)}
                    </p>
                  </div>
                </div>

                {!detailMetrics || detailMetrics.orders.length === 0 ? (
                  <div className="py-8 text-center text-xs text-[#7B849A] space-y-2">
                    <ShoppingBag className="w-8 h-8 mx-auto text-[#B5BCCF]" />
                    <p>لا توجد طلبات مسجلة لمنتجات هذا المورد بعد.</p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#F1F3FA] border border-[#E7EAF3] rounded-xl overflow-hidden">
                    {detailMetrics.orders.slice(0, 15).map((o) => (
                      <div
                        key={o.id}
                        className="p-3 flex items-center justify-between gap-3 text-xs hover:bg-[#FAFBFD]"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-[#26324B] truncate">
                            #{o.orderNumber} — {o.productName}
                          </p>
                          <p className="text-[#7B849A] mt-0.5">
                            {o.customerName} · {formatDateAr(o.createdAt)} · الكمية: {o.quantity}
                          </p>
                        </div>
                        <div className="text-left shrink-0 space-y-1">
                          <p className="font-mono-num font-bold text-[#26324B]">
                            {formatEGP(o.totalAmount)}
                          </p>
                          <OrderStatusLabel status={o.status} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </ModalShell>
      )}

      {/* Status Action Modal */}
      {actionModal && (
        <ModalShell
          title={`تحديث حالة المورد: ${actionModal.merchant.businessName}`}
          maxWidth="max-w-lg"
          onClose={() => setActionModal(null)}
        >
          <div className="space-y-4">
            <p className="text-sm text-[#55607A]">
              سيتم تغيير حالة المورد إلى:{' '}
              <strong className="text-[#20254A]">
                {MERCHANT_STATUS_LABELS[actionModal.status]}
              </strong>
            </p>
            {actionModal.status === 'approved' && (
              <label className="block space-y-1.5 text-sm">
                <span className="text-[#26324B] font-medium">
                  نسبة عمولة المنصة الافتراضية لهذا المورد (%)
                </span>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step={0.5}
                  value={actionFeePercent}
                  onChange={(e) => setActionFeePercent(e.target.value)}
                  className={inputCls}
                />
              </label>
            )}
            {(actionModal.status === 'rejected' || actionModal.status === 'suspended') && (
              <label className="block space-y-1.5 text-sm">
                <span className="text-[#26324B] font-medium">
                  {actionModal.status === 'rejected' ? 'سبب الرفض' : 'سبب الإيقاف (اختياري)'}
                </span>
                <textarea
                  rows={3}
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  className={inputCls}
                  placeholder="اكتب السبب ليظهر للمورد..."
                />
              </label>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActionModal(null)}
                className="px-4 py-2 text-xs ds-btn-secondary cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmStatusAction}
                className="px-4 py-2 text-xs ds-btn-primary cursor-pointer"
              >
                {busy ? 'جارٍ الحفظ...' : 'تأكيد التحديث'}
              </button>
            </div>
          </div>
        </ModalShell>
      )}

      {/* Delete Confirmation Modal */}
      {deletingMerchant && (
        <ModalShell
          title="تأكيد حذف المورد"
          maxWidth="max-w-md"
          onClose={() => setDeletingMerchant(null)}
        >
          <div className="space-y-4">
            <p className="text-sm text-[#55607A] leading-relaxed">
              هل تريد حذف سجل المورد{' '}
              <strong className="text-[#26324B]">{deletingMerchant.businessName}</strong>؟
              <br />
              <span className="text-xs text-[#7B849A]">
                ملاحظة: لن يتم حذف الطلبات أو العمولات أو المنتجات التاريخية المرتبطة به حفاظاً على سلامة السجل المالي.
              </span>
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingMerchant(null)}
                className="px-4 py-2 text-xs ds-btn-secondary cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-lg bg-[#E5484D] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {busy ? 'جارٍ الحذف...' : 'حذف نهائي'}
              </button>
            </div>
          </div>
        </ModalShell>
      )}
    </div>
  );
}

function MerchantFormModal({
  merchant,
  defaultFeePercent,
  adminUid,
  adminEmail,
  onClose,
  onSaved,
}: {
  merchant: Merchant | null;
  defaultFeePercent: number;
  adminUid: string;
  adminEmail: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [businessName, setBusinessName] = useState(merchant?.businessName || '');
  const [activityType, setActivityType] = useState(merchant?.activityType || '');
  const [ownerName, setOwnerName] = useState(merchant?.ownerName || '');
  const [phone, setPhone] = useState(merchant?.phone || '');
  const [email, setEmail] = useState(merchant?.email || '');
  const [governorate, setGovernorate] = useState(merchant?.governorate || EGYPT_GOVERNORATES[0]);
  const [address, setAddress] = useState(merchant?.address || '');
  const [commercialReg, setCommercialReg] = useState(merchant?.commercialReg || '');
  const [taxId, setTaxId] = useState(merchant?.taxId || '');
  const [payoutMethod, setPayoutMethod] = useState<PayoutMethod>(
    merchant?.payoutMethod || 'mobile_wallet'
  );
  const [payoutDetails, setPayoutDetails] = useState(merchant?.payoutDetails || '');
  const [platformFeePercent, setPlatformFeePercent] = useState(
    String(merchant?.platformFeePercent ?? defaultFeePercent)
  );
  const [status, setStatus] = useState<ApprovalStatus>(merchant?.status || 'approved');
  const [rejectionReason, setRejectionReason] = useState(merchant?.rejectionReason || '');
  const [ownerUid, setOwnerUid] = useState(merchant?.ownerUid || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (businessName.trim().length < 2) return setError('يرجى إدخال اسم المورد / النشاط التجاري.');
    if (activityType.trim().length < 2) return setError('يرجى إدخال نوع النشاط.');
    if (ownerName.trim().length < 2) return setError('يرجى إدخال اسم المسؤول.');
    if (phone.trim().length < 8) return setError('يرجى إدخال رقم هاتف صحيح (8 أرقام على الأقل).');
    if (email.trim().length < 3) return setError('يرجى إدخال بريد إلكتروني صحيح.');
    if (address.trim().length < 4) return setError('يرجى إدخال العنوان بالتفصيل.');

    const feeNum = Number(platformFeePercent);
    if (!Number.isFinite(feeNum) || feeNum < 0 || feeNum > 50) {
      return setError('نسبة عمولة المنصة يجب أن تكون بين 0 و 50%.');
    }

    setSaving(true);
    try {
      if (merchant) {
        await adminUpdateMerchantDetails({
          merchant,
          businessName,
          activityType,
          ownerName,
          phone,
          email,
          governorate,
          address,
          commercialReg,
          taxId,
          payoutMethod,
          payoutDetails,
          platformFeePercent: feeNum,
          status,
          rejectionReason,
          adminUid,
          adminEmail,
        });
        onSaved('تم تحديث بيانات المورد بنجاح.');
      } else {
        await adminCreateMerchant({
          ownerUid: ownerUid.trim() || undefined,
          businessName,
          activityType,
          ownerName,
          phone,
          email,
          governorate,
          address,
          commercialReg,
          taxId,
          payoutMethod,
          payoutDetails,
          platformFeePercent: feeNum,
          status,
          rejectionReason,
          adminUid,
          adminEmail,
        });
        onSaved('تمت إضافة المورد الجديد بنجاح في قاعدة البيانات.');
      }
    } catch (err) {
      setError(getArabicFirestoreErrorMessage(err, 'تعذر حفظ بيانات المورد. يرجى التحقق من المدخلات.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title={merchant ? `تعديل المورد: ${merchant.businessName}` : 'إضافة مورد جديد'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-[#FDECEC] border border-[#E5484D]/25 text-xs font-semibold text-[#E5484D]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
          <label className="space-y-1">
            <span className="text-xs font-semibold text-[#26324B]">اسم المورد / النشاط *</span>
            <input
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className={inputCls}
              placeholder="مثال: مصنع النيل للإلكترونيات"
              required
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-[#26324B]">نوع النشاط *</span>
            <input
              value={activityType}
              onChange={(e) => setActivityType(e.target.value)}
              className={inputCls}
              placeholder="مثال: إكسسوارات موبايل"
              required
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-[#26324B]">اسم المسؤول *</span>
            <input
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              className={inputCls}
              required
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-[#26324B]">رقم الهاتف *</span>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={inputCls}
              dir="ltr"
              placeholder="01012345678"
              required
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-[#26324B]">البريد الإلكتروني *</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputCls}
              dir="ltr"
              required
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-[#26324B]">المحافظة *</span>
            <select
              value={governorate}
              onChange={(e) => setGovernorate(e.target.value)}
              className={inputCls}
            >
              {EGYPT_GOVERNORATES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="text-xs font-semibold text-[#26324B]">العنوان بالتفصيل *</span>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className={inputCls}
              required
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-[#26324B]">السجل التجاري (اختياري)</span>
            <input
              value={commercialReg}
              onChange={(e) => setCommercialReg(e.target.value)}
              className={inputCls}
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-[#26324B]">البطاقة الضريبية (اختياري)</span>
            <input
              value={taxId}
              onChange={(e) => setTaxId(e.target.value)}
              className={inputCls}
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-[#26324B]">طريقة التحصيل</span>
            <select
              value={payoutMethod}
              onChange={(e) => setPayoutMethod(e.target.value as PayoutMethod)}
              className={inputCls}
            >
              <option value="mobile_wallet">{PAYOUT_METHOD_LABELS.mobile_wallet}</option>
              <option value="bank_transfer">{PAYOUT_METHOD_LABELS.bank_transfer}</option>
              <option value="other">{PAYOUT_METHOD_LABELS.other}</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-[#26324B]">بيانات التحصيل</span>
            <input
              value={payoutDetails}
              onChange={(e) => setPayoutDetails(e.target.value)}
              className={inputCls}
              placeholder="رقم المحفظة أو الحساب البنكي"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-[#26324B]">نسبة عمولة المنصة (%)</span>
            <input
              type="number"
              min={0}
              max={50}
              step={0.5}
              value={platformFeePercent}
              onChange={(e) => setPlatformFeePercent(e.target.value)}
              className={inputCls}
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-[#26324B]">حالة الحساب</span>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ApprovalStatus)}
              className={inputCls}
            >
              <option value="pending">{MERCHANT_STATUS_LABELS.pending}</option>
              <option value="approved">{MERCHANT_STATUS_LABELS.approved}</option>
              <option value="rejected">{MERCHANT_STATUS_LABELS.rejected}</option>
              <option value="suspended">{MERCHANT_STATUS_LABELS.suspended}</option>
            </select>
          </label>
          {!merchant && (
            <label className="space-y-1 sm:col-span-2">
              <span className="text-xs font-semibold text-[#26324B]">
                معرّف حساب المستخدم UID (اختياري لربط المورد بحساب مسجل)
              </span>
              <input
                value={ownerUid}
                onChange={(e) => setOwnerUid(e.target.value)}
                className={inputCls}
                dir="ltr"
                placeholder="اتركه فارغاً لإنشاء سجل مورد يدوي"
              />
            </label>
          )}
          {(status === 'rejected' || status === 'suspended') && (
            <label className="space-y-1 sm:col-span-2">
              <span className="text-xs font-semibold text-[#26324B]">سبب الرفض أو الإيقاف</span>
              <textarea
                rows={2}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                className={inputCls}
              />
            </label>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-[#E7EAF3]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs ds-btn-secondary cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-xs ds-btn-primary cursor-pointer"
          >
            {saving ? 'جارٍ الحفظ...' : merchant ? 'حفظ التعديلات' : 'إضافة المورد'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
