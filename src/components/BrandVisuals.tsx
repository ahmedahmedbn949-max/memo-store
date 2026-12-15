import React, { useState } from 'react';
import {
  BookOpen,
  Car,
  Cpu,
  Dumbbell,
  Headphones,
  Home,
  LampDesk,
  Package,
  Scissors,
  Shirt,
  Smartphone,
  Tag,
  Watch,
} from 'lucide-react';
import { sanitizeImageSrc } from '../lib/validation';

export function ServiceLogoMark({ logoKey, className = 'w-6 h-6' }: { logoKey: string; className?: string }) {
  switch (logoKey) {
    case 'electronics':
      return <Cpu className={className} strokeWidth={1.7} />;
    case 'mobile-accessories':
      return <Smartphone className={className} strokeWidth={1.7} />;
    case 'audio-smartwatches':
    case 'smart-electronics':
    case 'smartwatch':
    case 'audio':
      return <Headphones className={className} strokeWidth={1.7} />;
    case 'home-appliances':
      return <Home className={className} strokeWidth={1.7} />;
    case 'clothing':
      return <Shirt className={className} strokeWidth={1.7} />;
    case 'ebooks':
      return <BookOpen className={className} strokeWidth={1.7} />;
    case 'offers':
      return <Tag className={className} strokeWidth={1.7} />;
    case 'home-gadgets':
    case 'home':
      return <LampDesk className={className} strokeWidth={1.7} />;
    case 'personal-care':
    case 'grooming':
      return <Scissors className={className} strokeWidth={1.7} />;
    case 'fitness-gear':
    case 'fitness':
      return <Dumbbell className={className} strokeWidth={1.7} />;
    case 'car-tech':
    case 'car':
      return <Car className={className} strokeWidth={1.7} />;
    default:
      return <Package className={className} strokeWidth={1.7} />;
  }
}

export function CategoryIcon({ slug, className = 'w-5 h-5' }: { slug: string; className?: string }) {
  switch (slug) {
    case 'electronics':
      return <Cpu className={className} strokeWidth={1.7} />;
    case 'mobile-accessories':
      return <Smartphone className={className} strokeWidth={1.7} />;
    case 'audio-smartwatches':
      return <Headphones className={className} strokeWidth={1.7} />;
    case 'home-appliances':
      return <Home className={className} strokeWidth={1.7} />;
    case 'clothing':
      return <Shirt className={className} strokeWidth={1.7} />;
    case 'ebooks':
      return <BookOpen className={className} strokeWidth={1.7} />;
    case 'offers':
      return <Tag className={className} strokeWidth={1.7} />;
    case 'smart-electronics':
      return <Watch className={className} strokeWidth={1.7} />;
    case 'home-gadgets':
      return <LampDesk className={className} strokeWidth={1.7} />;
    case 'personal-care':
      return <Scissors className={className} strokeWidth={1.7} />;
    case 'fitness-gear':
      return <Dumbbell className={className} strokeWidth={1.7} />;
    case 'car-tech':
      return <Car className={className} strokeWidth={1.7} />;
    default:
      return <Package className={className} strokeWidth={1.7} />;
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
