export type SupplierAdapterKey = 'taager' | 'generic_rest' | 'manual';
export type SupplierAuthType = 'none' | 'api_key_header' | 'bearer_token' | 'api_key_and_secret';

export interface SupplierAdapterConfig {
  adapterKey: SupplierAdapterKey;
  apiBaseUrl?: string;
  productsEndpoint?: string;
  authType: SupplierAuthType;
  apiKeyHeaderName?: string;
  apiSecretHeaderName?: string;
  secretEnvKeyName?: string;
  secretEnvSecretName?: string;
}

export interface SupplierTransientCredentials {
  apiKey?: string;
  apiSecret?: string;
}

export interface NormalizedSupplierProduct {
  externalProductId: string;
  nameAr: string;
  descriptionAr: string;
  category: string;
  basePrice: number;
  suggestedSalePrice?: number;
  suggestedCommission?: number;
  stock: number;
  imageUrl?: string;
  sku?: string;
}

export interface SupplierConnectionResult {
  ok: boolean;
  status: 'connected' | 'failed' | 'not_configured' | 'untested';
  adapterKey: SupplierAdapterKey;
  httpStatus?: number;
  latencyMs?: number;
  checkedAt: string;
  message: string;
  sampleCount?: number;
}

export interface SupplierProductsFetchResult {
  ok: boolean;
  adapterKey: SupplierAdapterKey;
  httpStatus?: number;
  latencyMs?: number;
  checkedAt: string;
  message: string;
  products: NormalizedSupplierProduct[];
}

export interface SupplierOrderDispatchInput {
  orderId: string;
  orderNumber: string;
  externalProductId: string;
  quantity: number;
  customerName: string;
  customerPhone: string;
  governorate: string;
  city: string;
  address: string;
  notes?: string;
}

export interface SupplierOrderDispatchResult {
  ok: boolean;
  supported: boolean;
  supplierOrderNumber?: string;
  checkedAt: string;
  message: string;
}

export interface SupplierAdapter {
  key: SupplierAdapterKey;
  labelAr: string;
  descriptionAr: string;
  defaultAuthType: SupplierAuthType;
  defaultApiKeyHeaderName: string;
  defaultApiSecretHeaderName: string;
  defaultProductsEndpoint: string;
  recommendedEnvKeyName: string;
  recommendedEnvSecretName: string;
  supportsLiveApi: boolean;
  testConnection(
    config: SupplierAdapterConfig,
    transient?: SupplierTransientCredentials
  ): Promise<SupplierConnectionResult>;
  fetchProducts(
    config: SupplierAdapterConfig,
    transient?: SupplierTransientCredentials
  ): Promise<SupplierProductsFetchResult>;
  // Optional future hooks — only implemented once verified against official partner API documentation
  pushOrder?(
    config: SupplierAdapterConfig,
    order: SupplierOrderDispatchInput,
    transient?: SupplierTransientCredentials
  ): Promise<SupplierOrderDispatchResult>;
}

