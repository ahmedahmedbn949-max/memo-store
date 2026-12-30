import React from 'react';

export function MemoAiMark({
  size = 36,
  className = '',
  idPrefix = 'memo-ai',
}: {
  size?: number;
  className?: string;
  idPrefix?: string;
}) {
  const gBg = `${idPrefix}-bg`;
  const gSpark = `${idPrefix}-sp`;
  const gRing = `${idPrefix}-rg`;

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
        <linearGradient id={gBg} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3346D3" />
          <stop offset="55%" stopColor="#7657E8" />
          <stop offset="100%" stopColor="#27C6DA" />
        </linearGradient>
        <linearGradient id={gSpark} x1="18" y1="16" x2="46" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#DFF8FC" />
        </linearGradient>
        <linearGradient id={gRing} x1="10" y1="54" x2="54" y2="10" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#27C6DA" stopOpacity="0.4" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="18" fill={`url(#${gBg})`} />
      <rect x="7" y="7" width="50" height="50" rx="14" stroke={`url(#${gRing})`} strokeWidth="1.5" />
      <path
        d="M32 14L36.2 26.8L49 31L36.2 35.2L32 48L27.8 35.2L15 31L27.8 26.8L32 14Z"
        fill={`url(#${gSpark})`}
      />
      <circle cx="46.5" cy="18.5" r="3" fill="#FFFFFF" fillOpacity="0.92" />
      <circle cx="19" cy="45" r="2.2" fill="#27C6DA" />
    </svg>
  );
}
