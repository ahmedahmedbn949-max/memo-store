import React, { useEffect, useMemo, useState } from 'react';
import { Eye, MapPin, Phone, Search, ShoppingBag, Users, X } from 'lucide-react';
import { collection, onSnapshot } from 'firebase/firestore';
import { useStore } from '../../context/StoreContext';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { formatEGP, formatTimestampAr } from '../../lib/validation';
import type { Order, UserProfile } from '../../types';

interface CustomerRecord {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  governorate: string;
  city: string;
  address: string;
  ordersCount: number;
  validOrdersCount: number;
  totalSpent: number;
  lastOrderAt: unknown;
  orders: Order[];
}

export function AdminCustomersSection() {
  const { isAdmin, orders } = useStore();
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [queryText, setQueryText] = useState('');
  const [onlyWithOrders, setOnlyWithOrders] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerRecord | null>(null);

  useEffect(() => {
    if (!isAdmin) return;
    setLoading(true);
    const unsub = onSnapshot(
      collection(db, 'users'),
      (snap) => {
        setProfiles(snap.docs.map((d) => ({ ...(d.data() as UserProfile), uid: d.id })));
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'users');
      }
    );
    return () => unsub();
  }, [isAdmin]);

  const customers = useMemo<CustomerRecord[]>(() => {
    const map = new Map<string, CustomerRecord>();

    for (const p of profiles) {
      map.set(p.uid, {
        uid: p.uid,
        displayName: p.displayName || 'عميل',
        email: p.email || '',
        phone: p.phone || '',
        governorate: '',
        city: '',
        address: '',
        ordersCount: 0,
        validOrdersCount: 0,
        totalSpent: 0,
        lastOrderAt: p.createdAt,
        orders: [],
      });
    }

    for (const ord of orders) {
      const existing = map.get(ord.userId) || {
        uid: ord.userId,
        displayName: ord.customerName || 'عميل',
        email: ord.customerEmail || '',
        phone: ord.customerPhone || '',
        governorate: '',
        city: '',
        address: '',
        ordersCount: 0,
        validOrdersCount: 0,
        totalSpent: 0,
        lastOrderAt: ord.createdAt,
        orders: [],
      };

      existing.orders.push(ord);
      existing.ordersCount += 1;
      if (!existing.phone && ord.customerPhone) existing.phone = ord.customerPhone;
      if (!existing.email && ord.customerEmail) existing.email = ord.customerEmail;
      if (!existing.governorate && ord.shippingGovernorate) {
        existing.governorate = ord.shippingGovernorate;
        existing.city = ord.shippingCity || '';
        existing.address = ord.shippingAddress || '';
      }
      if (!existing.lastOrderAt && ord.createdAt) {
        existing.lastOrderAt = ord.createdAt;
      }

      if (ord.status !== 'cancelled') {
        existing.validOrdersCount += 1;
        existing.totalSpent += ord.totalAmount;
      }

      map.set(ord.userId, existing);
    }

    return Array.from(map.values()).sort((a, b) => b.totalSpent - a.totalSpent || b.ordersCount - a.ordersCount);
  }, [profiles, orders]);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return customers.filter((c) => {
      if (onlyWithOrders && c.ordersCount === 0) return false;
      if (!q) return true;
      const hay = `${c.displayName} ${c.email} ${c.phone} ${c.governorate} ${c.city}`.toLowerCase();
      return hay.includes(q);
    });
  }, [customers, queryText, onlyWithOrders]);

  const totalSpentAll = useMemo(
    () => customers.reduce((sum, c) => sum + c.totalSpent, 0),
    [customers]
  );

  const buyersCount = useMemo(
    () => customers.filter((c) => c.ordersCount > 0).length,
    [customers]
  );

  return (
    <div className="space-y-6">
      {/* KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#141414] border border-white/10 rounded-2xl p-5 space-y-1.5">
          <span className="text-xs text-neutral-400 block">إجمالي العملاء المسجلين</span>
          <span className="text-2xl font-bold text-white tabular-nums">{customers.length}</span>
        </div>
        <div className="bg-[#141414] border border-white/10 rounded-2xl p-5 space-y-1.5">
          <span className="text-xs text-neutral-400 block">عملاء لديهم طلبات</span>
          <span className="text-2xl font-bold text-[#D4AF37] tabular-nums">{buyersCount}</span>
        </div>
        <div className="bg-[#141414] border border-white/10 rounded-2xl p-5 space-y-1.5">
          <span className="text-xs text-neutral-400 block">إجمالي قيمة مشتريات العملاء</span>
          <span className="text-2xl font-bold text-emerald-400 tabular-nums">{formatEGP(totalSpentAll)}</span>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-neutral-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="بحث بالاسم، الهاتف، البريد، المحافظة..."
            className="w-full bg-[#141414] border border-white/15 rounded-xl pr-10 pl-3 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#D4AF37]"
          />
        </div>

        <label className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#141414] border border-white/10 rounded-xl text-xs text-neutral-200 cursor-pointer">
          <input
            type="checkbox"
            checked={onlyWithOrders}
            onChange={(e) => setOnlyWithOrders(e.target.checked)}
          />
          <span>العملاء أصحاب الطلبات فقط</span>
        </label>
      </div>

      {/* Customers Table */}
      <div className="bg-[#141414] border border-white/10 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-[#0F0F0F] border-b border-white/10 text-xs text-neutral-400">
              <tr>
                <th className="py-3.5 px-4">العميل</th>
                <th className="py-3.5 px-4">الهاتف</th>
                <th className="py-3.5 px-4">المحافظة / العنوان</th>
                <th className="py-3.5 px-4">الطلبات</th>
                <th className="py-3.5 px-4">إجمالي الإنفاق</th>
                <th className="py-3.5 px-4">التفاصيل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-neutral-400">
                    جاري تحميل بيانات العملاء...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-neutral-400">
                    لا يوجد عملاء مطابقون لمعايير البحث.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c.uid} className="hover:bg-white/[0.02]">
                    <td className="py-3.5 px-4">
                      <span className="font-semibold text-white block">{c.displayName}</span>
                      <span className="text-xs text-neutral-400 font-mono-num" dir="ltr">
                        {c.email || '—'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-neutral-300 font-mono-num" dir="ltr">
                      {c.phone || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-neutral-300">
                      {c.governorate ? `${c.governorate}${c.city ? ` · ${c.city}` : ''}` : 'لم يحدد بعد'}
                    </td>
                    <td className="py-3.5 px-4 tabular-nums text-xs text-white font-semibold">
                      {c.ordersCount}
                    </td>
                    <td className="py-3.5 px-4 tabular-nums font-bold text-[#D4AF37]">
                      {formatEGP(c.totalSpent)}
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => setSelectedCustomer(c)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#D4AF37]/40 text-[#D4AF37] text-xs font-semibold rounded-lg hover:bg-[#D4AF37] hover:text-[#0B0B0B] transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>سجل العميل</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Customer Details Modal */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-[#141414] border border-white/15 rounded-2xl max-w-2xl w-full max-h-[88vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <Users className="w-5 h-5 text-[#D4AF37]" />
                <div>
                  <h3 className="text-lg font-bold text-white">{selectedCustomer.displayName}</h3>
                  <p className="text-xs text-neutral-400 font-mono-num" dir="ltr">
                    {selectedCustomer.email || '—'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                className="p-1.5 text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="bg-[#0B0B0B] border border-white/10 rounded-xl p-4 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[#D4AF37] font-bold">
                  <Phone className="w-3.5 h-3.5" />
                  <span>بيانات الاتصال</span>
                </div>
                <p className="text-white font-mono-num" dir="ltr">
                  {selectedCustomer.phone || 'لا يوجد رقم مسجل'}
                </p>
              </div>
              <div className="bg-[#0B0B0B] border border-white/10 rounded-xl p-4 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[#D4AF37] font-bold">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>آخر عنوان شحن</span>
                </div>
                <p className="text-neutral-200 leading-relaxed">
                  {selectedCustomer.governorate
                    ? `${selectedCustomer.governorate}${selectedCustomer.city ? ` - ${selectedCustomer.city}` : ''}${
                        selectedCustomer.address ? ` (${selectedCustomer.address})` : ''
                      }`
                    : 'لا توجد عناوين شحن مسجلة بعد'}
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-[#D4AF37]" />
                  <span>سجل الطلبات ({selectedCustomer.orders.length})</span>
                </h4>
                <span className="text-xs font-bold text-[#D4AF37] tabular-nums">
                  الإجمالي: {formatEGP(selectedCustomer.totalSpent)}
                </span>
              </div>

              {selectedCustomer.orders.length === 0 ? (
                <p className="text-xs text-neutral-400 bg-[#0B0B0B] border border-white/10 rounded-xl p-5 text-center">
                  لم يقم هذا العميل بأي طلبات حتى الآن.
                </p>
              ) : (
                <div className="space-y-2">
                  {selectedCustomer.orders.map((ord) => (
                    <div
                      key={ord.id}
                      className="bg-[#0B0B0B] border border-white/10 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <span className="font-mono-num font-bold text-[#D4AF37] block" dir="ltr">
                          {ord.orderNumber}
                        </span>
                        <span className="text-neutral-400">{formatTimestampAr(ord.createdAt)}</span>
                      </div>
                      <div className="text-left">
                        <span className="font-bold text-white tabular-nums block">
                          {formatEGP(ord.totalAmount)}
                        </span>
                        <span className="text-neutral-400">{ord.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
