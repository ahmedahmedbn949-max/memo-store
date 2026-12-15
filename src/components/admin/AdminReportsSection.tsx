import React, { useMemo, useState } from 'react';
import { BarChart3, Download, MapPin, Package, TrendingUp } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatEGP } from '../../lib/validation';
import type { OrderStatus } from '../../types';

type DateRangeKey = 'all' | 'today' | '7d' | '30d';

const STATUS_LABELS: Record<OrderStatus, string> = {
  new: 'جديد',
  confirming: 'قيد التأكيد',
  confirmed: 'تم التأكيد',
  preparing: 'قيد التجهيز',
  awaiting_payment: 'بانتظار الدفع',
  payment_submitted: 'بانتظار المراجعة',
  payment_verified: 'تم تأكيد الدفع',
  shipped: 'تم الشحن',
  delivered: 'تم التسليم',
  cancelled: 'ملغي',
};

function getOrderDate(createdAt: unknown): Date | null {
  if (!createdAt) return null;
  if (typeof (createdAt as { toDate?: () => Date }).toDate === 'function') {
    return (createdAt as { toDate: () => Date }).toDate();
  }
  const d = new Date(createdAt as string | number);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function AdminReportsSection() {
  const { orders, products } = useStore();
  const [range, setRange] = useState<DateRangeKey>('30d');

  const filteredOrders = useMemo(() => {
    if (range === 'all') return orders;
    const now = new Date();
    const start = new Date(now);
    if (range === 'today') {
      start.setHours(0, 0, 0, 0);
    } else if (range === '7d') {
      start.setDate(now.getDate() - 7);
    } else {
      start.setDate(now.getDate() - 30);
    }

    return orders.filter((o) => {
      const dt = getOrderDate(o.createdAt);
      return dt ? dt >= start : false;
    });
  }, [orders, range]);

  const metrics = useMemo(() => {
    const productMap = new Map(products.map((p) => [p.id, p]));
    const activeOrders = filteredOrders.filter((o) => o.status !== 'cancelled');
    const deliveredOrders = filteredOrders.filter((o) => o.status === 'delivered');
    const cancelledOrders = filteredOrders.filter((o) => o.status === 'cancelled');

    let grossSubtotal = 0;
    let totalDiscounts = 0;
    let totalShipping = 0;
    let totalCollected = 0;
    let totalCostOfGoods = 0;
    let totalUnits = 0;
    let unitsWithCost = 0;

    const statusCounts: Record<string, { count: number; amount: number }> = {};
    const productStats = new Map<string, { id: string; nameAr: string; units: number; revenue: number; cost: number }>();
    const govStats = new Map<string, { name: string; count: number; revenue: number }>();

    for (const o of filteredOrders) {
      if (!statusCounts[o.status]) {
        statusCounts[o.status] = { count: 0, amount: 0 };
      }
      statusCounts[o.status].count += 1;
      statusCounts[o.status].amount += o.totalAmount;
    }

    for (const o of activeOrders) {
      grossSubtotal += o.subtotal;
      totalDiscounts += o.discountAmount;
      totalShipping += o.shippingCost || 0;
      totalCollected += o.totalAmount;

      const govName = o.shippingGovernorate || 'غير محدد';
      const prevGov = govStats.get(govName) || { name: govName, count: 0, revenue: 0 };
      prevGov.count += 1;
      prevGov.revenue += o.totalAmount;
      govStats.set(govName, prevGov);

      for (const item of o.items) {
        const prod = productMap.get(item.productId);
        const unitCost = prod?.costPrice && prod.costPrice > 0 ? prod.costPrice : 0;
        totalUnits += item.quantity;
        if (unitCost > 0) {
          unitsWithCost += item.quantity;
          totalCostOfGoods += unitCost * item.quantity;
        }

        const prevProd = productStats.get(item.productId) || {
          id: item.productId,
          nameAr: item.nameAr,
          units: 0,
          revenue: 0,
          cost: 0,
        };
        prevProd.units += item.quantity;
        prevProd.revenue += item.unitPrice * item.quantity;
        prevProd.cost += unitCost * item.quantity;
        productStats.set(item.productId, prevProd);
      }
    }

    const netProductRevenue = Math.max(0, grossSubtotal - totalDiscounts);
    const estimatedProfit = netProductRevenue - totalCostOfGoods;
    const costCoveragePct = totalUnits > 0 ? Math.round((unitsWithCost / totalUnits) * 100) : 0;

    return {
      activeCount: activeOrders.length,
      deliveredCount: deliveredOrders.length,
      cancelledCount: cancelledOrders.length,
      grossSubtotal,
      totalDiscounts,
      totalShipping,
      totalCollected,
      netProductRevenue,
      totalCostOfGoods,
      estimatedProfit,
      costCoveragePct,
      statusEntries: Object.entries(statusCounts).sort((a, b) => b[1].count - a[1].count),
      topProducts: Array.from(productStats.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 8),
      topGovs: Array.from(govStats.values()).sort((a, b) => b.count - a.count).slice(0, 8),
    };
  }, [filteredOrders, products]);

  const handleExportCsv = () => {
    const header = [
      'رقم الطلب',
      'الحالة',
      'العميل',
      'الهاتف',
      'المحافظة',
      'المجموع الفرعي',
      'الشحن',
      'الخصم',
      'الإجمالي',
      'طريقة الدفع',
    ];
    const rows = filteredOrders.map((o) => [
      o.orderNumber,
      STATUS_LABELS[o.status] || o.status,
      o.customerName,
      o.customerPhone,
      o.shippingGovernorate || '',
      String(o.subtotal),
      String(o.shippingCost || 0),
      String(o.discountAmount),
      String(o.totalAmount),
      o.paymentMethod,
    ]);
    const csvContent =
      '\uFEFF' +
      [header, ...rows]
        .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `memostore-report-${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header & Date Filter */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { key: 'today', label: 'اليوم' },
              { key: '7d', label: 'آخر 7 أيام' },
              { key: '30d', label: 'آخر 30 يوماً' },
              { key: 'all', label: 'كل الفترات' },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setRange(item.key)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                range === item.key
                  ? 'bg-[#D4AF37] text-[#0B0B0B]'
                  : 'bg-[#141414] border border-white/10 text-neutral-300 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2 border border-[#D4AF37]/40 text-[#D4AF37] text-xs font-bold rounded-xl hover:bg-[#D4AF37] hover:text-[#0B0B0B] transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>تصدير التقرير (CSV)</span>
        </button>
      </div>

      {/* Revenue & Profit KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#141414] border border-[#D4AF37]/30 rounded-2xl p-5 space-y-1.5">
          <span className="text-xs text-neutral-400 block">إجمالي قيمة الطلبات (بعد الخصم والشحن)</span>
          <span className="text-2xl font-bold text-[#D4AF37] tabular-nums block">
            {formatEGP(metrics.totalCollected)}
          </span>
          <span className="text-[11px] text-neutral-500 block tabular-nums">
            من {metrics.activeCount} طلب غير ملغي · {metrics.deliveredCount} مسلم
          </span>
        </div>

        <div className="bg-[#141414] border border-white/10 rounded-2xl p-5 space-y-1.5">
          <span className="text-xs text-neutral-400 block">صافي مبيعات المنتجات (بدون شحن)</span>
          <span className="text-2xl font-bold text-white tabular-nums block">
            {formatEGP(metrics.netProductRevenue)}
          </span>
          <span className="text-[11px] text-neutral-500 block tabular-nums">
            الخصومات: {formatEGP(metrics.totalDiscounts)} · الشحن: {formatEGP(metrics.totalShipping)}
          </span>
        </div>

        <div className="bg-[#141414] border border-white/10 rounded-2xl p-5 space-y-1.5">
          <span className="text-xs text-neutral-400 block">تكلفة البضاعة المسجلة</span>
          <span className="text-2xl font-bold text-neutral-200 tabular-nums block">
            {formatEGP(metrics.totalCostOfGoods)}
          </span>
          <span className="text-[11px] text-neutral-500 block tabular-nums">
            تغطية سعر التكلفة: {metrics.costCoveragePct}% من القطع المباعة
          </span>
        </div>

        <div className="bg-[#141414] border border-emerald-500/25 rounded-2xl p-5 space-y-1.5">
          <span className="text-xs text-neutral-400 block">الربح التقديري (المبيعات − التكلفة)</span>
          <span className="text-2xl font-bold text-emerald-400 tabular-nums block">
            {formatEGP(metrics.estimatedProfit)}
          </span>
          <span className="text-[11px] text-neutral-500 block tabular-nums">
            الطلبات الملغاة في الفترة: {metrics.cancelledCount}
          </span>
        </div>
      </div>

      {/* Status Breakdown + Top Governorates */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#141414] border border-white/10 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-[#D4AF37]">
            <BarChart3 className="w-4 h-4" />
            <h3 className="text-sm font-bold text-white">توزيع الطلبات حسب الحالة</h3>
          </div>
          {metrics.statusEntries.length === 0 ? (
            <p className="text-xs text-neutral-400 py-6 text-center">لا توجد طلبات في هذه الفترة.</p>
          ) : (
            <div className="space-y-2.5 text-xs">
              {metrics.statusEntries.map(([st, data]) => (
                <div
                  key={st}
                  className="flex items-center justify-between bg-[#0B0B0B] border border-white/10 rounded-xl px-4 py-2.5"
                >
                  <span className="font-semibold text-white">
                    {STATUS_LABELS[st as OrderStatus] || st}
                  </span>
                  <div className="flex items-center gap-4 tabular-nums">
                    <span className="text-neutral-400">{data.count} طلب</span>
                    <span className="font-bold text-[#D4AF37]">{formatEGP(data.amount)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#141414] border border-white/10 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-[#D4AF37]">
            <MapPin className="w-4 h-4" />
            <h3 className="text-sm font-bold text-white">أكثر المحافظات طلباً</h3>
          </div>
          {metrics.topGovs.length === 0 ? (
            <p className="text-xs text-neutral-400 py-6 text-center">لا توجد بيانات محافظات في هذه الفترة.</p>
          ) : (
            <div className="space-y-2.5 text-xs">
              {metrics.topGovs.map((gov) => (
                <div
                  key={gov.name}
                  className="flex items-center justify-between bg-[#0B0B0B] border border-white/10 rounded-xl px-4 py-2.5"
                >
                  <span className="font-semibold text-white">{gov.name}</span>
                  <div className="flex items-center gap-4 tabular-nums">
                    <span className="text-neutral-400">{gov.count} طلب</span>
                    <span className="font-bold text-[#D4AF37]">{formatEGP(gov.revenue)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Top Selling Products */}
      <div className="bg-[#141414] border border-white/10 rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-white/10 flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-[#D4AF37]" />
          <h3 className="text-sm font-bold text-white">أعلى المنتجات مبيعاً وإيراداً</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-[#0F0F0F] border-b border-white/10 text-xs text-neutral-400">
              <tr>
                <th className="py-3 px-4">المنتج</th>
                <th className="py-3 px-4">الكمية المباعة</th>
                <th className="py-3 px-4">الإيرادات</th>
                <th className="py-3 px-4">التكلفة المسجلة</th>
                <th className="py-3 px-4">هامش الربح</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {metrics.topProducts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs text-neutral-400">
                    لا توجد مبيعات مسجلة في هذه الفترة.
                  </td>
                </tr>
              ) : (
                metrics.topProducts.map((p) => (
                  <tr key={p.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-4 font-semibold text-white flex items-center gap-2">
                      <Package className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                      <span>{p.nameAr}</span>
                    </td>
                    <td className="py-3 px-4 tabular-nums text-xs text-neutral-200">{p.units} قطعة</td>
                    <td className="py-3 px-4 tabular-nums font-bold text-[#D4AF37]">
                      {formatEGP(p.revenue)}
                    </td>
                    <td className="py-3 px-4 tabular-nums text-xs text-neutral-400">
                      {p.cost > 0 ? formatEGP(p.cost) : 'غير مسجلة'}
                    </td>
                    <td className="py-3 px-4 tabular-nums text-xs font-bold text-emerald-400">
                      {p.cost > 0 ? formatEGP(p.revenue - p.cost) : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
