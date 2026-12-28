declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
    _fbq?: unknown;
  }
}

let initializedGaId = '';
let initializedPixelId = '';

export function initMarketingTrackers(gaId?: string, metaPixelId?: string) {
  if (gaId && gaId.trim() && gaId !== initializedGaId) {
    initializedGaId = gaId.trim();
    if (/^(G|GTM)-[A-Z0-9]+$/i.test(initializedGaId)) {
      const existingScript = document.querySelector(
        `script[src*="googletagmanager.com/gtag/js?id=${encodeURIComponent(initializedGaId)}"]`
      );
      if (!existingScript) {
        const script = document.createElement('script');
        script.async = true;
        script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(initializedGaId)}`;
        document.head.appendChild(script);
      }
      window.dataLayer = window.dataLayer || [];
      if (typeof window.gtag !== 'function') {
        window.gtag = function () {
          // eslint-disable-next-line prefer-rest-params
          window.dataLayer?.push(arguments);
        };
        window.gtag('js', new Date());
      }
      if (!existingScript) {
        window.gtag('config', initializedGaId);
      }
    }
  }

  if (metaPixelId && metaPixelId.trim() && metaPixelId !== initializedPixelId) {
    initializedPixelId = metaPixelId.trim();
    if (/^\d{8,20}$/.test(initializedPixelId)) {
      const script = document.createElement('script');
      script.async = true;
      script.src = 'https://connect.facebook.net/en_US/fbevents.js';
      document.head.appendChild(script);
      window.fbq = function (...args: unknown[]) {
        (window.fbq as unknown as { queue?: unknown[] }).queue =
          (window.fbq as unknown as { queue?: unknown[] }).queue || [];
        (window.fbq as unknown as { queue: unknown[] }).queue.push(args);
      };
      window.fbq('init', initializedPixelId);
      window.fbq('track', 'PageView');
    }
  }
}

export function trackConversionEvent(eventName: string, params?: Record<string, unknown>) {
  try {
    if (typeof window.gtag === 'function') {
      window.gtag('event', eventName, params);
    }
    if (typeof window.fbq === 'function') {
      window.fbq('trackCustom', eventName, params);
    }
  } catch {
    // Non-blocking analytics
  }
}

export interface SeoMetaOptions {
  title: string;
  description: string;
  canonicalPath?: string;
  ogType?: 'website' | 'product';
  ogImage?: string;
  jsonLd?: Record<string, unknown> | null;
}

export function updateSeoHead(opts: SeoMetaOptions) {
  document.title = opts.title;

  const setMeta = (selector: string, attr: 'name' | 'property', key: string, content: string) => {
    let el = document.querySelector(selector) as HTMLMetaElement | null;
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attr, key);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  setMeta('meta[name="description"]', 'name', 'description', opts.description);
  setMeta('meta[property="og:title"]', 'property', 'og:title', opts.title);
  setMeta('meta[property="og:description"]', 'property', 'og:description', opts.description);
  setMeta('meta[property="og:type"]', 'property', 'og:type', opts.ogType || 'website');
  setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', opts.title);
  setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', opts.description);

  if (opts.ogImage && (opts.ogImage.startsWith('http') || opts.ogImage.startsWith('/'))) {
    const resolvedImage = opts.ogImage.startsWith('/')
      ? window.location.origin + opts.ogImage
      : opts.ogImage;
    setMeta('meta[property="og:image"]', 'property', 'og:image', resolvedImage);
  }

  const canonicalUrl = window.location.origin + (opts.canonicalPath || window.location.pathname);
  let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.rel = 'canonical';
    document.head.appendChild(link);
  }
  link.href = canonicalUrl;
  setMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);

  const existingDynamicLd = document.getElementById('memostore-dynamic-jsonld');
  if (existingDynamicLd) {
    existingDynamicLd.remove();
  }
  if (opts.jsonLd) {
    const script = document.createElement('script');
    script.id = 'memostore-dynamic-jsonld';
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(opts.jsonLd);
    document.head.appendChild(script);
  }
}

