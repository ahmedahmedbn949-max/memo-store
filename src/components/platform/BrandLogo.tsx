import React from 'react';

export function BrandLogoMark({
  size = 36,
  className = '',
  idPrefix = 'msa',
}: {
  size?: number;
  className?: string;
  idPrefix?: string;
}) {
  const gradBg = `${idPrefix}-bg`;
  const gradA = `${idPrefix}-a`;
  const gradB = `${idPrefix}-b`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradBg} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#20254A" />
          <stop offset="100%" stopColor="#2B326B" />
        </linearGradient>
        <linearGradient id={gradA} x1="12" y1="48" x2="36" y2="14" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3346D3" />
          <stop offset="100%" stopColor="#7657E8" />
        </linearGradient>
        <linearGradient id={gradB} x1="28" y1="44" x2="54" y2="14" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7657E8" />
          <stop offset="100%" stopColor="#27C6DA" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${gradBg})`} />
      <path
        d="M14 46V20.5C14 17.46 17.64 15.9 19.84 18.02L32 29.7L26.9 35.1L21 29.4V46C21 47.66 19.66 49 18 49H17C15.34 49 14 47.66 14 46Z"
        fill={`url(#${gradA})`}
      />
      <path
        d="M27.4 35.6L43.2 19.4H37.5C35.84 19.4 34.5 18.06 34.5 16.4V16C34.5 14.34 35.84 13 37.5 13H49.5C51.43 13 53 14.57 53 16.5V28.5C53 30.16 51.66 31.5 50 31.5H49.6C47.94 31.5 46.6 30.16 46.6 28.5V23.4L32.4 38.1C31.02 39.53 28.73 39.55 27.32 38.15C26.64 37.47 26.67 36.36 27.4 35.6Z"
        fill={`url(#${gradB})`}
      />
      <rect x="43" y="34" width="7" height="15" rx="3.5" fill="#27C6DA" />
    </svg>
  );
}

export function BrandLogo({
  variant = 'full',
  theme = 'light',
  className = '',
  idPrefix = 'msa-logo',
}: {
  variant?: 'full' | 'compact' | 'mark';
  theme?: 'light' | 'dark';
  className?: string;
  idPrefix?: string;
}) {
  if (variant === 'mark') {
    return <BrandLogoMark size={38} className={className} idPrefix={idPrefix} />;
  }

  const size = variant === 'compact' ? 32 : 40;
  const textMain = theme === 'dark' ? 'text-white' : 'text-[#20254A]';
  const textAccent = theme === 'dark' ? 'text-[#27C6DA]' : 'text-[#3346D3]';
  const textSize = variant === 'compact' ? 'text-base sm:text-lg' : 'text-xl';

  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none ${className}`} dir="ltr">
      <BrandLogoMark size={size} idPrefix={idPrefix} />
      <span className={`font-brand font-extrabold tracking-tight ${textSize} leading-none`}>
        <span className={textMain}>MemoStore</span>{' '}
        <span className={textAccent}>Affiliate</span>
      </span>
    </span>
  );
}
