import type {
  SupplierAdapter,
  SupplierAdapterConfig,
  SupplierConnectionResult,
  SupplierProductsFetchResult,
  SupplierTransientCredentials,
} from '../types.ts';

export const manualAdapter: SupplierAdapter = {
  key: 'manual',
  labelAr: 'كتالوج يدوي / استيراد ملف JSON',
  descriptionAr: 'مناسب للموردين بدون API مباشر. يتم استيراد المنتجات يدوياً عبر معاينة JSON ومراجعتها قبل النشر.',
  defaultAuthType: 'none',
  defaultApiKeyHeaderName: '',
  defaultApiSecretHeaderName: '',
  defaultProductsEndpoint: '',
  recommendedEnvKeyName: '',
  recommendedEnvSecretName: '',
  supportsLiveApi: false,

  async testConnection(
    _config: SupplierAdapterConfig,
    _transient?: SupplierTransientCredentials
  ): Promise<SupplierConnectionResult> {
    return {
      ok: false,
      status: 'untested',
      adapterKey: 'manual',
      checkedAt: new Date().toISOString(),
      message: 'هذا المورد مضبوط في وضع الكتالوج اليدوي ولا يستخدم اتصال API حي.',
    };
  },

  async fetchProducts(
    _config: SupplierAdapterConfig,
    _transient?: SupplierTransientCredentials
  ): Promise<SupplierProductsFetchResult> {
    return {
      ok: false,
      adapterKey: 'manual',
      checkedAt: new Date().toISOString(),
      message: 'الاستيراد التلقائي عبر API غير متاح للوضع اليدوي. استخدم خيار معاينة JSON داخل صفحة تفاصيل المورد.',
      products: [],
    };
  },
};
