import { useEffect } from 'react';
import { updateSeoHead, type SeoMetaOptions } from '../lib/analytics';

/**
 * Dynamically updates document title, meta description, OpenGraph, Twitter tags,
 * canonical URL, and JSON-LD structured data based on the viewed product, category, or page.
 */
export function useSeoMeta(options: SeoMetaOptions) {
  const jsonLdSerialized = options.jsonLd ? JSON.stringify(options.jsonLd) : '';

  useEffect(() => {
    updateSeoHead({
      title: options.title,
      description: options.description,
      canonicalPath: options.canonicalPath,
      ogType: options.ogType,
      ogImage: options.ogImage,
      jsonLd: jsonLdSerialized ? (JSON.parse(jsonLdSerialized) as Record<string, unknown>) : null,
    });
  }, [
    options.title,
    options.description,
    options.canonicalPath,
    options.ogType,
    options.ogImage,
    jsonLdSerialized,
  ]);
}
