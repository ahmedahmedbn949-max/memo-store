import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, PieChart as PieChartIcon } from 'lucide-react';
import { formatEGP, ORDER_STATUS_LABELS } from '../../platform/constants';
import type { MvOrder, OrderStatus } from '../../platform/types';

const STATUS_BAR_COLORS: Partial<Record<OrderStatus, string>> = {
  New: '#27C6DA',
  'Pending Confirmation': '#7657E8',
  Confirmed: '#2563EB',
  Processing: '#3346D3',
  Shipped: '#7657E8',
  'Out for Delivery': '#27C6DA',
  Delivered: '#16A36A',
  Cancelled: '#E5484D',
  Returned: '#F59E0B',
};

export function AdminAnalyticsCharts({ orders }: { orders: MvOrder[] }) {
  const statusData = useMemo(() => {
    const counts = new Map<OrderStatus, number>();
    for (const o of orders) {
      counts.set(o.status, (counts.get(o.status) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([status, count]) => ({
        status,
        label: ORDER_STATUS_LABELS[status] || status,
        count,
        fill: STATUS_BAR_COLORS[status] || '#3346D3',
      }))
      .sort((a, b) => b.count - a.count);
  }, [orders]);

  const financialData = useMemo(() => {
    const valid = orders.filter((o) => o.status !== 'Cancelled' && o.status !== 'Returned');
    const merchantNet = valid.reduce((s, o) => s + (o.totalMerchantNet || 0), 0);
    const affiliateComm = valid.reduce((s, o) => s + (o.totalAffiliateCommission || 0), 0);
    const platformFee = valid.reduce((s, o) => s + (o.totalPlatformFee || 0), 0);
    return [
      { name: 'مستحق التجار', value: Math.round(merchantNet), color: '#3346D3' },
      { name: 'عمولات المسوقين', value: Math.round(affiliateComm), color: '#7657E8' },
      { name: 'حصة المنصة', value: Math.round(platformFee), color: '#27C6DA' },
    ].filter((d) => d.value > 0);
  }, [orders]);

  const totalFinancial = financialData.reduce((s, d) => s + d.value, 0);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Orders by Status Bar Chart */}
      <div className="xl:col-span-7 ds-card p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#26324B]">توزيع حالات الطلبات</h3>
            <p className="text-xs text-[#7B849A] mt-0.5">مبني مباشرة على بيانات الطلبات الفعلية في النظام</p>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#EEF0FD] text-[#3346D3] flex items-center justify-center shrink-0">
            <BarChart3 className="w-4 h-4" />
          </div>
        </div>

        {statusData.length === 0 ? (
          <div className="h-60 flex items-center justify-center text-xs text-[#7B849A] bg-[#F7F8FF] rounded-2xl border border-[#E7EAF3]">
            لا توجد طلبات مسجلة لعرض الرسم البياني حالياً.
          </div>
        ) : (
          <div className="h-64 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusData} margin={{ top: 10, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7EAF3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#7B849A', fontSize: 11, fontFamily: 'Cairo, sans-serif' }}
                  axisLine={{ stroke: '#E7EAF3' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#7B849A', fontSize: 11, fontFamily: 'IBM Plex Mono, monospace' }}
                  axisLine={false}
                  tickLine={false}
                  width={34}
                />
                <Tooltip
                  cursor={{ fill: '#F7F8FF' }}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E7EAF3',
                    borderRadius: 12,
                    boxShadow: '0 8px 24px rgba(38,50,75,0.1)',
                    fontSize: 12,
                    fontFamily: 'Cairo, sans-serif',
                    direction: 'rtl',
                  }}
                  formatter={(value) => [`${value} طلب`, 'العدد']}
                />
                <Bar dataKey="count" radius={[8, 8, 0, 0]} maxBarSize={44}>
                  {statusData.map((entry) => (
                    <Cell key={entry.status} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Financial Split Donut Chart */}
      <div className="xl:col-span-5 ds-card p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#26324B]">توزيع المبيعات المالية</h3>
            <p className="text-xs text-[#7B849A] mt-0.5">مستحق التجار · عمولات المسوقين · حصة المنصة</p>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#F2EEFD] text-[#7657E8] flex items-center justify-center shrink-0">
            <PieChartIcon className="w-4 h-4" />
          </div>
        </div>

        {financialData.length === 0 ? (
          <div className="h-60 flex items-center justify-center text-xs text-[#7B849A] bg-[#F7F8FF] rounded-2xl border border-[#E7EAF3]">
            ستظهر النسب المالية تلقائياً فور تسجيل أول طلب غير ملغى.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="h-44 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={financialData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={74}
                    paddingAngle={3}
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  >
                    {financialData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E7EAF3',
                      borderRadius: 12,
                      boxShadow: '0 8px 24px rgba(38,50,75,0.1)',
                      fontSize: 12,
                      fontFamily: 'Cairo, sans-serif',
                      direction: 'rtl',
                    }}
                    formatter={(value) => [formatEGP(Number(value)), 'القيمة']}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2 pt-2 border-t border-[#E7EAF3]">
              {financialData.map((item) => {
                const pct = totalFinancial > 0 ? Math.round((item.value / totalFinancial) * 100) : 0;
                return (
                  <div key={item.name} className="flex items-center justify-between text-xs gap-2">
                    <span className="flex items-center gap-2 text-[#26324B] font-medium">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span>{item.name}</span>
                    </span>
                    <span className="font-mono-num tabular-nums text-[#26324B] font-semibold">
                      {formatEGP(item.value)}{' '}
                      <span className="text-[#7B849A] font-normal">({pct}%)</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
