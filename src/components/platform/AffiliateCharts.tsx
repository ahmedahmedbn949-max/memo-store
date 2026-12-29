import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, TrendingUp } from 'lucide-react';
import { formatEGP } from '../../platform/constants';
import type { Commission, MvOrder } from '../../platform/types';

type TimeGranularity = 'daily' | 'weekly' | 'monthly';

function toDateObj(ts?: { toDate?: () => Date; toMillis?: () => number; seconds?: number }): Date | null {
  if (!ts) return null;
  if (typeof ts.toDate === 'function') return ts.toDate();
  if (typeof ts.toMillis === 'function') return new Date(ts.toMillis());
  if (typeof ts.seconds === 'number') return new Date(ts.seconds * 1000);
  return null;
}

function getBucketKey(date: Date, mode: TimeGranularity): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  if (mode === 'daily') return `${y}-${m}-${d}`;
  if (mode === 'monthly') return `${y}-${m}`;
  // Week starting Saturday (Arabic locale standard) or Monday ISO bucket
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const diff = (start.getDay() + 1) % 7; // Saturday = 0
  start.setDate(start.getDate() - diff);
  return `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
}

function formatBucketLabel(key: string, mode: TimeGranularity): string {
  if (mode === 'monthly') {
    const [y, m] = key.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('ar-EG', { month: 'short', year: '2-digit' });
  }
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (mode === 'daily') {
    return dt.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' });
  }
  return `أسبوع ${dt.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' })}`;
}

export function AffiliatePerformanceCharts({
  orders,
  commissions,
}: {
  orders: MvOrder[];
  commissions: Commission[];
}) {
  const [mode, setMode] = useState<TimeGranularity>('daily');

  const series = useMemo(() => {
    const buckets = new Map<string, { key: string; label: string; sales: number; profits: number; ordersCount: number }>();

    const now = new Date();
    const count = mode === 'daily' ? 14 : mode === 'weekly' ? 8 : 6;
    for (let i = count - 1; i >= 0; i--) {
      const d = new Date(now);
      if (mode === 'daily') {
        d.setDate(now.getDate() - i);
      } else if (mode === 'weekly') {
        d.setDate(now.getDate() - i * 7);
      } else {
        d.setMonth(now.getMonth() - i);
      }
      const key = getBucketKey(d, mode);
      if (!buckets.has(key)) {
        buckets.set(key, { key, label: formatBucketLabel(key, mode), sales: 0, profits: 0, ordersCount: 0 });
      }
    }

    for (const o of orders) {
      if (o.status === 'Cancelled' || o.status === 'Returned') continue;
      const dt = toDateObj(o.createdAt);
      if (!dt) continue;
      const key = getBucketKey(dt, mode);
      const entry = buckets.get(key) || { key, label: formatBucketLabel(key, mode), sales: 0, profits: 0, ordersCount: 0 };
      entry.sales += o.subtotal || 0;
      entry.ordersCount += 1;
      buckets.set(key, entry);
    }

    for (const c of commissions) {
      if (c.status === 'rejected') continue;
      const dt = toDateObj(c.createdAt);
      if (!dt) continue;
      const key = getBucketKey(dt, mode);
      const entry = buckets.get(key) || { key, label: formatBucketLabel(key, mode), sales: 0, profits: 0, ordersCount: 0 };
      entry.profits += c.amount || 0;
      buckets.set(key, entry);
    }

    return Array.from(buckets.values())
      .sort((a, b) => a.key.localeCompare(b.key))
      .slice(-count)
      .map((item) => ({
        ...item,
        sales: Math.round(item.sales),
        profits: Math.round(item.profits),
      }));
  }, [orders, commissions, mode]);

  const hasData = series.some((d) => d.sales > 0 || d.profits > 0 || d.ordersCount > 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#26324B]">تحليل المبيعات والأرباح</h2>
          <p className="text-xs text-[#7B849A]">بيانات حقيقية محسوبة مباشرة من طلباتك وعمولاتك</p>
        </div>
        <div className="inline-flex items-center p-1 rounded-xl bg-white border border-[#E7EAF3] self-start">
          {(
            [
              { id: 'daily', label: 'يومي' },
              { id: 'weekly', label: 'أسبوعي' },
              { id: 'monthly', label: 'شهري' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setMode(item.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                mode === item.id
                  ? 'bg-[#3346D3] text-white shadow-sm'
                  : 'text-[#55607A] hover:text-[#3346D3]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 ds-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#26324B]">منحنى المبيعات</h3>
              <p className="text-xs text-[#7B849A]">إجمالي قيمة الطلبات غير الملغاة (ج.م)</p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-[#EEF0FD] text-[#3346D3] flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>

          {!hasData ? (
            <div className="h-56 flex items-center justify-center text-xs text-[#7B849A] bg-[#F7F8FF] rounded-2xl border border-[#E7EAF3]">
              سيظهر منحنى المبيعات تلقائياً فور تسجيل أول طلب.
            </div>
          ) : (
            <div className="h-60 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series} margin={{ top: 10, right: 12, left: 0, bottom: 4 }}>
                  <defs>
                    <linearGradient id="affSalesGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3346D3" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#3346D3" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7EAF3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#7B849A', fontSize: 10, fontFamily: 'Cairo, sans-serif' }}
                    axisLine={{ stroke: '#E7EAF3' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#7B849A', fontSize: 10, fontFamily: 'IBM Plex Mono, monospace' }}
                    axisLine={false}
                    tickLine={false}
                    width={46}
                  />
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
                    formatter={(val) => [formatEGP(Number(val)), 'المبيعات']}
                  />
                  <Area
                    type="monotone"
                    dataKey="sales"
                    stroke="#3346D3"
                    strokeWidth={2.5}
                    fill="url(#affSalesGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="xl:col-span-5 ds-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#26324B]">العمولات والأرباح</h3>
              <p className="text-xs text-[#7B849A]">مقارنة الأرباح خلال الفترة المختارة</p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-[#E8F7F0] text-[#16A36A] flex items-center justify-center shrink-0">
              <BarChart3 className="w-4 h-4" />
            </div>
          </div>

          {!hasData ? (
            <div className="h-56 flex items-center justify-center text-xs text-[#7B849A] bg-[#F7F8FF] rounded-2xl border border-[#E7EAF3]">
              لا توجد عمولات مسجلة لعرضها في هذه الفترة بعد.
            </div>
          ) : (
            <div className="h-60 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={series} margin={{ top: 10, right: 8, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7EAF3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#7B849A', fontSize: 10, fontFamily: 'Cairo, sans-serif' }}
                    axisLine={{ stroke: '#E7EAF3' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#7B849A', fontSize: 10, fontFamily: 'IBM Plex Mono, monospace' }}
                    axisLine={false}
                    tickLine={false}
                    width={42}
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
                    formatter={(val) => [formatEGP(Number(val)), 'الأرباح']}
                  />
                  <Bar dataKey="profits" fill="#16A36A" radius={[8, 8, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
