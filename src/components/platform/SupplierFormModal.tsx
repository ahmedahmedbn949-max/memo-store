import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, Save, ShieldCheck, X } from 'lucide-react';
import {
  AUTH_TYPE_LABELS,
  DEFAULT_ADAPTER_META,
  ORDER_DISPATCH_METHOD_LABELS,
  SUPPLIER_STATUS_LABELS,
  SUPPLIER_TYPE_LABELS,
  SYNC_METHOD_LABELS,
  type SaveSupplierInput,
  type SupplierAdapterKey,
  type SupplierAuthType,
  type SupplierIntegrationRecord,
  type SupplierOrderDispatchMethod,
  type SupplierRecord,
  type SupplierStatus,
  type SupplierSyncMethod,
  type SupplierType,
} from '../../platform/suppliers';

const inputCls = 'w-full px-3.5 py-2.5 text-sm ds-input';

interface SupplierFormModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: Omit<SaveSupplierInput, 'adminUid' | 'adminEmail'> & {
    transientApiKey?: string;
    transientApiSecret?: string;
  }) => Promise<void>;
  supplier?: SupplierRecord | null;
  integration?: SupplierIntegrationRecord | null;
  busy?: boolean;
}

export function SupplierFormModal({
  open,
  onClose,
  onSubmit,
  supplier,
  integration,
  busy = false,
}: SupplierFormModalProps) {
  const isEdit = Boolean(supplier);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [supplierType, setSupplierType] = useState<SupplierType>('taager');
  const [adapterKey, setAdapterKey] = useState<SupplierAdapterKey>('taager');
  const [status, setStatus] = useState<SupplierStatus>('active');
  const [syncMethod, setSyncMethod] = useState<SupplierSyncMethod>('api_pull');
  const [defaultMarginPercent, setDefaultMarginPercent] = useState('25');
  const [productCategories, setProductCategories] = useState('');
  const [deliveryAreas, setDeliveryAreas] = useState('');
  const [wholesalePricingNote, setWholesalePricingNote] = useState('');
  const [defaultShippingCost, setDefaultShippingCost] = useState('65');
  const [returnPolicyAr, setReturnPolicyAr] = useState('');
  const [orderDispatchMethod, setOrderDispatchMethod] = useState<SupplierOrderDispatchMethod>('manual');

  // Connection & Integration (non-secret metadata stored in Firestore)
  const [apiBaseUrl, setApiBaseUrl] = useState('');
  const [productsEndpoint, setProductsEndpoint] = useState('/products');
  const [authType, setAuthType] = useState<SupplierAuthType>('bearer_token');
  const [apiKeyHeaderName, setApiKeyHeaderName] = useState('Authorization');
  const [apiSecretHeaderName, setApiSecretHeaderName] = useState('X-API-Secret');
  const [secretEnvKeyName, setSecretEnvKeyName] = useState('SUPPLIER_TAAGER_API_KEY');
  const [secretEnvSecretName, setSecretEnvSecretName] = useState('SUPPLIER_TAAGER_API_SECRET');
  const [autoApproveProducts, setAutoApproveProducts] = useState(false);

  // Ephemeral credential fields (never saved to Firestore or localStorage — cleared on close!)
  const [transientApiKey, setTransientApiKey] = useState('');
  const [transientApiSecret, setTransientApiSecret] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [showSecret, setShowSecret] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!open) return;
    setFormError('');
    setTransientApiKey('');
    setTransientApiSecret('');
    setShowKey(false);
    setShowSecret(false);

    if (supplier) {
      const meta = DEFAULT_ADAPTER_META[supplier.adapterKey];
      setName(supplier.name);
      setDescription(supplier.description || '');
      setContactName(supplier.contactName || '');
      setContactPhone(supplier.contactPhone || '');
      setContactEmail(supplier.contactEmail || '');
      setWebsiteUrl(supplier.websiteUrl || '');
      setLogoUrl(supplier.logoUrl || '');
      setSupplierType(supplier.supplierType);
      setAdapterKey(supplier.adapterKey);
      setStatus(supplier.status);
      setSyncMethod(supplier.syncMethod);
      setDefaultMarginPercent(String(supplier.defaultMarginPercent ?? 25));
      setProductCategories(supplier.productCategories || '');
      setDeliveryAreas(supplier.deliveryAreas || '');
      setWholesalePricingNote(supplier.wholesalePricingNote || '');
      setDefaultShippingCost(
        typeof supplier.defaultShippingCost === 'number' ? String(supplier.defaultShippingCost) : '65'
      );
      setReturnPolicyAr(supplier.returnPolicyAr || '');
      setOrderDispatchMethod(supplier.orderDispatchMethod || 'manual');

      setApiBaseUrl(integration?.apiBaseUrl || supplier.apiBaseUrl || '');
      setProductsEndpoint(integration?.productsEndpoint || meta.defaultEndpoint || '/products');
      setAuthType(integration?.authType || meta.defaultAuthType);
      setApiKeyHeaderName(integration?.apiKeyHeaderName || meta.defaultKeyHeader);
      setApiSecretHeaderName(integration?.apiSecretHeaderName || meta.defaultSecretHeader);
      setSecretEnvKeyName(integration?.secretEnvKeyName || meta.envKey);
      setSecretEnvSecretName(integration?.secretEnvSecretName || meta.envSecret);
      setAutoApproveProducts(Boolean(integration?.autoApproveProducts));
    } else {
      setName('');
      setDescription('');
      setContactName('');
      setContactPhone('');
      setContactEmail('');
      setWebsiteUrl('');
      setLogoUrl('');
      setProductCategories('');
      setDeliveryAreas('');
      setWholesalePricingNote('');
      setDefaultShippingCost('65');
      setReturnPolicyAr('');
      setOrderDispatchMethod('manual');
      setSupplierType('taager');
      setAdapterKey('taager');
      setStatus('active');
      setSyncMethod('api_pull');
      setDefaultMarginPercent('25');
      setApiBaseUrl('');
      setProductsEndpoint('/products');
      setAuthType('bearer_token');
      setApiKeyHeaderName('Authorization');
      setApiSecretHeaderName('X-API-Secret');
      setSecretEnvKeyName('SUPPLIER_TAAGER_API_KEY');
      setSecretEnvSecretName('SUPPLIER_TAAGER_API_SECRET');
      setAutoApproveProducts(false);
    }
  }, [open, supplier, integration]);

  if (!open) return null;

  const handleAdapterChange = (next: SupplierAdapterKey) => {
    setAdapterKey(next);
    const meta = DEFAULT_ADAPTER_META[next];
    if (!isEdit) {
      setAuthType(meta.defaultAuthType);
      setApiKeyHeaderName(meta.defaultKeyHeader);
      setApiSecretHeaderName(meta.defaultSecretHeader);
      setProductsEndpoint(meta.defaultEndpoint);
      setSecretEnvKeyName(meta.envKey);
      setSecretEnvSecretName(meta.envSecret);
      if (next === 'manual') setSyncMethod('manual');
      else if (next === 'taager') {
        setSupplierType('taager');
        setSyncMethod('api_pull');
      } else {
        setSupplierType('rest_api');
        setSyncMethod('api_pull');
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (name.trim().length < 2) {
      setFormError('يرجى إدخال اسم مورد صالح (حرفان على الأقل).');
      return;
    }
    const margin = Number(defaultMarginPercent);
    if (!Number.isFinite(margin) || margin < 0 || margin > 200) {
      setFormError('هامش الربح الافتراضي يجب أن يكون بين 0% و200%.');
      return;
    }
    if (websiteUrl.trim() && !/^https?:\/\//i.test(websiteUrl.trim())) {
      setFormError('رابط الموقع الإلكتروني يجب أن يبدأ بـ https:// أو http://');
      return;
    }
    if (logoUrl.trim() && !/^https?:\/\//i.test(logoUrl.trim())) {
      setFormError('رابط شعار المورد يجب أن يبدأ بـ https:// أو http://');
      return;
    }
    if (adapterKey !== 'manual' && apiBaseUrl.trim() && !/^https:\/\//i.test(apiBaseUrl.trim())) {
      setFormError('لأسباب أمنية، رابط API الأساسي للمورد يجب أن يبدأ بـ https://');
      return;
    }
    if (secretEnvKeyName.trim() && !/^SUPPLIER_[A-Z0-9_]{2,55}$/.test(secretEnvKeyName.trim().toUpperCase())) {
      setFormError('اسم متغير البيئة لـ API Key يجب أن يبدأ بـ SUPPLIER_ ويستخدم حروفاً إنجليزية كبيرة وأرقاماً و _ فقط.');
      return;
    }
    if (secretEnvSecretName.trim() && !/^SUPPLIER_[A-Z0-9_]{2,55}$/.test(secretEnvSecretName.trim().toUpperCase())) {
      setFormError('اسم متغير البيئة لـ API Secret يجب أن يبدأ بـ SUPPLIER_ ويستخدم حروفاً إنجليزية كبيرة وأرقاماً و _ فقط.');
      return;
    }

    try {
      const shippingCostVal = Number(defaultShippingCost);
      await onSubmit({
        supplierId: supplier?.id,
        name: name.trim(),
        description: description.trim(),
        contactName: contactName.trim(),
        contactPhone: contactPhone.trim(),
        contactEmail: contactEmail.trim(),
        websiteUrl: websiteUrl.trim(),
        logoUrl: logoUrl.trim(),
        productCategories: productCategories.trim(),
        deliveryAreas: deliveryAreas.trim(),
        wholesalePricingNote: wholesalePricingNote.trim(),
        defaultShippingCost: Number.isFinite(shippingCostVal) && shippingCostVal >= 0 ? Math.min(5000, shippingCostVal) : 0,
        returnPolicyAr: returnPolicyAr.trim(),
        orderDispatchMethod,
        supplierType,
        adapterKey,
        status,
        syncMethod,
        defaultMarginPercent: margin,
        apiBaseUrl: apiBaseUrl.trim(),
        authType,
        apiKeyHeaderName: apiKeyHeaderName.trim(),
        apiSecretHeaderName: apiSecretHeaderName.trim(),
        productsEndpoint: productsEndpoint.trim(),
        secretEnvKeyName: secretEnvKeyName.trim().toUpperCase(),
        secretEnvSecretName: secretEnvSecretName.trim().toUpperCase(),
        autoApproveProducts,
        existingSupplier: supplier || null,
        existingIntegration: integration || null,
        transientApiKey: transientApiKey.trim() || undefined,
        transientApiSecret: transientApiSecret.trim() || undefined,
      });
      setTransientApiKey('');
      setTransientApiSecret('');
    } catch (err: any) {
      setFormError(err?.message || 'تعذر حفظ بيانات المورد.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#20254A]/60 backdrop-blur-xs">
      <div className="w-full max-w-2xl bg-white rounded-3xl border border-[#E7EAF3] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 border-b border-[#E7EAF3] bg-[#FAFBFD] flex items-center justify-between shrink-0">
          <div>
            <h3 className="text-lg font-extrabold text-[#20254A]">
              {isEdit ? `تعديل المورد: ${supplier?.name}` : 'إضافة مورد جديد'}
            </h3>
            <p className="text-xs text-[#7B849A] mt-0.5">
              إعداد بيانات المورد ورابط المهايئ (Adapter) دون حفظ أي أسرار في المتصفح أو Firestore.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[#7B849A] hover:text-[#20254A] rounded-xl cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5 flex-1">
          {formError && (
            <div className="p-3.5 rounded-2xl bg-[#FDECEC] border border-[#E5484D]/30 text-xs font-semibold text-[#C62828]">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#26324B] mb-1.5">اسم المورد *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: منصة تاجر (Taager) أو مورد الجملة الذكي"
                className={inputCls}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#26324B] mb-1.5">وصف المورد</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="مجال المنتجات، سياسة الشحن أو التجهيز، وملاحظات داخلية للإدارة..."
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#26324B] mb-1.5">مسؤول التواصل</label>
              <input
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="اسم الشخص المسؤول لدى المورد"
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#26324B] mb-1.5">رقم هاتف التواصل</label>
              <input
                type="tel"
                dir="ltr"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="01012345678"
                className={inputCls}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#26324B] mb-1.5">البريد الإلكتروني للتواصل</label>
              <input
                type="email"
                dir="ltr"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="partners@supplier.com"
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#26324B] mb-1.5">الموقع الإلكتروني</label>
              <input
                type="url"
                dir="ltr"
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="https://example.com"
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#26324B] mb-1.5">رابط شعار المورد (اختياري)</label>
              <input
                type="url"
                dir="ltr"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder="https://example.com/logo.png"
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#26324B] mb-1.5">نوع المورد</label>
              <select
                value={supplierType}
                onChange={(e) => setSupplierType(e.target.value as SupplierType)}
                className={inputCls}
              >
                {(Object.keys(SUPPLIER_TYPE_LABELS) as SupplierType[]).map((k) => (
                  <option key={k} value={k}>
                    {SUPPLIER_TYPE_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#26324B] mb-1.5">مهايئ الربط (Adapter)</label>
              <select
                value={adapterKey}
                onChange={(e) => handleAdapterChange(e.target.value as SupplierAdapterKey)}
                className={inputCls}
              >
                {(Object.keys(DEFAULT_ADAPTER_META) as SupplierAdapterKey[]).map((k) => (
                  <option key={k} value={k}>
                    {DEFAULT_ADAPTER_META[k].labelAr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#26324B] mb-1.5">حالة المورد</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as SupplierStatus)}
                className={inputCls}
              >
                {(Object.keys(SUPPLIER_STATUS_LABELS) as SupplierStatus[]).map((k) => (
                  <option key={k} value={k}>
                    {SUPPLIER_STATUS_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#26324B] mb-1.5">طريقة المزامنة</label>
              <select
                value={syncMethod}
                onChange={(e) => setSyncMethod(e.target.value as SupplierSyncMethod)}
                className={inputCls}
              >
                {(Object.keys(SYNC_METHOD_LABELS) as SupplierSyncMethod[]).map((k) => (
                  <option key={k} value={k}>
                    {SYNC_METHOD_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#26324B] mb-1.5">هامش الربح الافتراضي (%)</label>
              <input
                type="number"
                min={0}
                max={200}
                step="0.5"
                value={defaultMarginPercent}
                onChange={(e) => setDefaultMarginPercent(e.target.value)}
                className={`${inputCls} font-mono-num`}
              />
            </div>

            <div className="flex items-end pb-1">
              <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-[#26324B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoApproveProducts}
                  onChange={(e) => setAutoApproveProducts(e.target.checked)}
                  className="w-4 h-4 accent-[#3346D3]"
                />
                <span>اعتماد المنتجات تلقائياً عند الاستيراد (غير موصى به)</span>
              </label>
            </div>

            <div className="sm:col-span-2 pt-2 border-t border-[#E7EAF3]">
              <p className="text-xs font-extrabold text-[#20254A]">بيانات التوريد والشحن والطلبات</p>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#26324B] mb-1.5">أقسام المنتجات</label>
              <input
                type="text"
                maxLength={300}
                value={productCategories}
                onChange={(e) => setProductCategories(e.target.value)}
                placeholder="مثال: إلكترونيات، أجهزة منزلية، عطور"
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#26324B] mb-1.5">مناطق التوصيل</label>
              <input
                type="text"
                maxLength={400}
                value={deliveryAreas}
                onChange={(e) => setDeliveryAreas(e.target.value)}
                placeholder="مثال: جميع محافظات مصر أو القاهرة والجيزة"
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#26324B] mb-1.5">تكلفة الشحن الافتراضية (ج.م)</label>
              <input
                type="number"
                min={0}
                max={5000}
                step="1"
                value={defaultShippingCost}
                onChange={(e) => setDefaultShippingCost(e.target.value)}
                className={`${inputCls} font-mono-num`}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#26324B] mb-1.5">طريقة إرسال الطلبات للمورد</label>
              <select
                value={orderDispatchMethod}
                onChange={(e) => setOrderDispatchMethod(e.target.value as SupplierOrderDispatchMethod)}
                className={inputCls}
              >
                {(Object.keys(ORDER_DISPATCH_METHOD_LABELS) as SupplierOrderDispatchMethod[]).map((k) => (
                  <option key={k} value={k}>
                    {ORDER_DISPATCH_METHOD_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#26324B] mb-1.5">سياسة أسعار الجملة / ملاحظات التسعير</label>
              <textarea
                rows={2}
                maxLength={600}
                value={wholesalePricingNote}
                onChange={(e) => setWholesalePricingNote(e.target.value)}
                placeholder="مثال: خصم إضافي عند تجاوز 50 قطعة شهرياً، أو الدفع عند التأكيد..."
                className={inputCls}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#26324B] mb-1.5">سياسة الاستبدال والاسترجاع</label>
              <textarea
                rows={2}
                maxLength={600}
                value={returnPolicyAr}
                onChange={(e) => setReturnPolicyAr(e.target.value)}
                placeholder="مثال: استبدال خلال 14 يوماً ضد عيوب الصناعة مع الاحتفاظ بالعبوة الأصلية..."
                className={inputCls}
              />
            </div>
          </div>

          {/* Connection Settings */}
          {adapterKey !== 'manual' && (
            <div className="rounded-2xl border border-[#E7EAF3] bg-[#F7F8FF] p-4 space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-[#20254A]">
                <ShieldCheck className="w-4 h-4 text-[#3346D3]" />
                <span>إعدادات الاتصال الآمن (HTTPS API)</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#26324B] mb-1">API Base URL (HTTPS فقط)</label>
                  <input
                    type="url"
                    dir="ltr"
                    value={apiBaseUrl}
                    onChange={(e) => setApiBaseUrl(e.target.value)}
                    placeholder="https://api.supplier.com/v1"
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#26324B] mb-1">مسار المنتجات (Endpoint)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={productsEndpoint}
                    onChange={(e) => setProductsEndpoint(e.target.value)}
                    placeholder="/products"
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#26324B] mb-1">نوع المصادقة</label>
                  <select
                    value={authType}
                    onChange={(e) => setAuthType(e.target.value as SupplierAuthType)}
                    className={inputCls}
                  >
                    {(Object.keys(AUTH_TYPE_LABELS) as SupplierAuthType[]).map((k) => (
                      <option key={k} value={k}>
                        {AUTH_TYPE_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>

                {(authType === 'api_key_header' || authType === 'api_key_and_secret') && (
                  <div>
                    <label className="block text-xs font-bold text-[#26324B] mb-1">اسم Header لـ API Key</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={apiKeyHeaderName}
                      onChange={(e) => setApiKeyHeaderName(e.target.value)}
                      placeholder="X-API-Key"
                      className={inputCls}
                    />
                  </div>
                )}

                {authType === 'api_key_and_secret' && (
                  <div>
                    <label className="block text-xs font-bold text-[#26324B] mb-1">اسم Header لـ API Secret</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={apiSecretHeaderName}
                      onChange={(e) => setApiSecretHeaderName(e.target.value)}
                      placeholder="X-API-Secret"
                      className={inputCls}
                    />
                  </div>
                )}

                {authType !== 'none' && (
                  <>
                    <div>
                      <label className="block text-xs font-bold text-[#26324B] mb-1">
                        اسم متغير البيئة لـ API Key على الخادم
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={secretEnvKeyName}
                        onChange={(e) => setSecretEnvKeyName(e.target.value.toUpperCase())}
                        placeholder="SUPPLIER_TAAGER_API_KEY"
                        className={`${inputCls} font-mono-num`}
                      />
                    </div>
                    {authType === 'api_key_and_secret' && (
                      <div>
                        <label className="block text-xs font-bold text-[#26324B] mb-1">
                          اسم متغير البيئة لـ API Secret على الخادم
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={secretEnvSecretName}
                          onChange={(e) => setSecretEnvSecretName(e.target.value.toUpperCase())}
                          placeholder="SUPPLIER_TAAGER_API_SECRET"
                          className={`${inputCls} font-mono-num`}
                        />
                      </div>
                    )}
                  </>
                )}
              </div>

              {authType !== 'none' && (
                <div className="rounded-xl bg-white border border-[#D7DEF5] p-3.5 space-y-3">
                  <div className="flex items-start gap-2 text-[11px] leading-relaxed text-[#55607A]">
                    <Lock className="w-4 h-4 text-[#3346D3] shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-[#20254A]">حماية الأسرار:</strong> لن يتم حفظ قيمة API Key أو API Secret في Firestore أو المتصفح أبداً. احفظها دائماً في{' '}
                      <span dir="ltr" className="font-mono-num font-bold text-[#3346D3]">Settings &gt; Secrets</span> أو Environment Variables بالأسماء أعلاه. الحقول التالية اختيارية لاختبار الاتصال اللحظي فقط عند الحفظ.
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-[#55607A] mb-1">
                        API Key (للاختبار اللحظي فقط — لا يُحفظ)
                      </label>
                      <div className="relative">
                        <input
                          type={showKey ? 'text' : 'password'}
                          dir="ltr"
                          autoComplete="off"
                          value={transientApiKey}
                          onChange={(e) => setTransientApiKey(e.target.value)}
                          placeholder="اتركه فارغاً لاستخدام متغير الخادم"
                          className={`${inputCls} pe-10`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowKey((v) => !v)}
                          className="absolute end-2.5 top-1/2 -translate-y-1/2 text-[#7B849A] hover:text-[#20254A] cursor-pointer"
                          aria-label="إظهار أو إخفاء المفتاح"
                        >
                          {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {authType === 'api_key_and_secret' && (
                      <div>
                        <label className="block text-[11px] font-bold text-[#55607A] mb-1">
                          API Secret (للاختبار اللحظي فقط — لا يُحفظ)
                        </label>
                        <div className="relative">
                          <input
                            type={showSecret ? 'text' : 'password'}
                            dir="ltr"
                            autoComplete="off"
                            value={transientApiSecret}
                            onChange={(e) => setTransientApiSecret(e.target.value)}
                            placeholder="اتركه فارغاً لاستخدام متغير الخادم"
                            className={`${inputCls} pe-10`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowSecret((v) => !v)}
                            className="absolute end-2.5 top-1/2 -translate-y-1/2 text-[#7B849A] hover:text-[#20254A] cursor-pointer"
                            aria-label="إظهار أو إخفاء السر"
                          >
                            {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-[#E7EAF3]">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 text-xs ds-btn-secondary cursor-pointer"
              disabled={busy}
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 px-6 py-2.5 text-xs ds-btn-primary cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{busy ? 'جارٍ الحفظ...' : isEdit ? 'حفظ التعديلات' : 'إضافة المورد'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
