import React, { useState } from 'react';
import { Sparkles, Palette, Briefcase, Film, GraduationCap, ShieldCheck } from 'lucide-react';
import { sanitizeImageSrc } from '../lib/validation';

export function ServiceLogoMark({ logoKey, className = 'w-6 h-6' }: { logoKey: string; className?: string }) {
  switch (logoKey) {
    case 'chatgpt':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7">
          <path d="M12 2.5a4.5 4.5 0 0 1 4.1 2.65 4.5 4.5 0 0 1 3.7 6.35 4.5 4.5 0 0 1-1.9 7.1 4.5 4.5 0 0 1-7.8 0 4.5 4.5 0 0 1-1.9-7.1 4.5 4.5 0 0 1 3.7-6.35A4.5 4.5 0 0 1 12 2.5Z" />
          <circle cx="12" cy="12" r="2.6" />
        </svg>
      );
    case 'midjourney':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7">
          <path d="M4 17c3.5-5 7-9 12-11-1.5 4.5-1.5 8 1 11H4Z" />
          <path d="M3 20h18" />
        </svg>
      );
    case 'adobe':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7">
          <path d="M14.5 4H20v16L14.5 4ZM9.5 4H4v16L9.5 4ZM12 10l4 10h-2.8l-1.2-3.2H9.6" />
        </svg>
      );
    case 'canva':
      return <Palette className={className} strokeWidth={1.7} />;
    case 'microsoft':
    case 'windows':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7">
          <rect x="3.5" y="3.5" width="7.5" height="7.5" rx="1" />
          <rect x="13" y="3.5" width="7.5" height="7.5" rx="1" />
          <rect x="3.5" y="13" width="7.5" height="7.5" rx="1" />
          <rect x="13" y="13" width="7.5" height="7.5" rx="1" />
        </svg>
      );
    case 'notion':
      return <Briefcase className={className} strokeWidth={1.7} />;
    case 'netflix':
    case 'spotify':
    case 'shahid':
      return <Film className={className} strokeWidth={1.7} />;
    case 'coursera':
    case 'linkedin':
      return <GraduationCap className={className} strokeWidth={1.7} />;
    default:
      return <ShieldCheck className={className} strokeWidth={1.7} />;
  }
}

export function CategoryIcon({ slug, className = 'w-5 h-5' }: { slug: string; className?: string }) {
  switch (slug) {
    case 'ai-tools':
      return <Sparkles className={className} strokeWidth={1.7} />;
    case 'design-software':
      return <Palette className={className} strokeWidth={1.7} />;
    case 'productivity-tools':
      return <Briefcase className={className} strokeWidth={1.7} />;
    case 'entertainment':
      return <Film className={className} strokeWidth={1.7} />;
    case 'educational-platforms':
      return <GraduationCap className={className} strokeWidth={1.7} />;
    default:
      return <ShieldCheck className={className} strokeWidth={1.7} />;
  }
}

export function ResilientImage({
  src,
  alt,
  logoKey = 'custom',
  className = 'w-full h-full object-cover',
  fallbackTitle,
}: {
  src?: string;
  alt: string;
  logoKey?: string;
  className?: string;
  fallbackTitle?: string;
}) {
  const [failed, setFailed] = useState(false);
  const safeSrc = sanitizeImageSrc(src || '');

  if (!safeSrc || failed) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#191713] via-[#111111] to-[#0B0B0B] text-[#D4AF37] p-6 text-center select-none">
        <div className="w-12 h-12 rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 flex items-center justify-center mb-3">
          <ServiceLogoMark logoKey={logoKey} className="w-6 h-6" />
        </div>
        {fallbackTitle && (
          <span className="text-xs font-medium text-[#D4AF37]/80 line-clamp-1">{fallbackTitle}</span>
        )}
      </div>
    );
  }

  return (
    <img
      src={safeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}
