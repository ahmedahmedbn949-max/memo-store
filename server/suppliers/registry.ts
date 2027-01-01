import { genericRestAdapter } from './adapters/genericRestAdapter.ts';
import { manualAdapter } from './adapters/manualAdapter.ts';
import { taagerAdapter } from './adapters/taagerAdapter.ts';
import type { SupplierAdapter, SupplierAdapterKey } from './types.ts';

const ADAPTER_REGISTRY: Record<SupplierAdapterKey, SupplierAdapter> = {
  taager: taagerAdapter,
  generic_rest: genericRestAdapter,
  manual: manualAdapter,
};

export function getSupplierAdapter(key: unknown): SupplierAdapter {
  if (typeof key === 'string' && key in ADAPTER_REGISTRY) {
    return ADAPTER_REGISTRY[key as SupplierAdapterKey];
  }
  return manualAdapter;
}

export function listAvailableAdapters() {
  return Object.values(ADAPTER_REGISTRY).map((a) => ({
    key: a.key,
    labelAr: a.labelAr,
    descriptionAr: a.descriptionAr,
    defaultAuthType: a.defaultAuthType,
    defaultApiKeyHeaderName: a.defaultApiKeyHeaderName,
    defaultApiSecretHeaderName: a.defaultApiSecretHeaderName,
    defaultProductsEndpoint: a.defaultProductsEndpoint,
    recommendedEnvKeyName: a.recommendedEnvKeyName,
    recommendedEnvSecretName: a.recommendedEnvSecretName,
    supportsLiveApi: a.supportsLiveApi,
    envKeyConfigured: Boolean(a.recommendedEnvKeyName && process.env[a.recommendedEnvKeyName]?.trim()),
    envSecretConfigured: Boolean(a.recommendedEnvSecretName && process.env[a.recommendedEnvSecretName]?.trim()),
  }));
}
