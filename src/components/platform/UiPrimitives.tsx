import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'violet' | 'cyan' | 'danger' | 'ghost';

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
}) {
  const variantCls: Record<ButtonVariant, string> = {
    primary: 'ds-btn-primary',
    secondary: 'ds-btn-secondary',
    violet: 'ds-btn-violet',
    cyan: 'ds-btn-cyan',
    danger: 'ds-btn-danger',
    ghost: 'text-[#55607A] hover:text-[#3346D3] hover:bg-[#EEF0FD] rounded-[12px] font-semibold transition-colors',
  };
  const sizeCls = {
    sm: 'px-3.5 py-2 text-xs',
    md: 'px-5 py-2.5 text-sm',
    lg: 'px-6 py-3 text-sm',
  }[size];

  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${variantCls[variant]} ${sizeCls} ${className}`}
      {...props}
    />
  );
}

export function Card({
  className = '',
  interactive = false,
  children,
}: {
  className?: string;
  interactive?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={`${interactive ? 'ds-card-interactive' : 'ds-card'} ${className}`}>
      {children}
    </div>
  );
}

export function SectionHeading({
  kicker,
  title,
  subtitle,
  action,
}: {
  kicker?: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
      <div className="space-y-1.5">
        {kicker && <p className="text-xs font-bold text-[#7657E8]">{kicker}</p>}
        <h2 className="text-xl sm:text-2xl font-bold text-[#26324B]">{title}</h2>
        {subtitle && <p className="text-sm text-[#7B849A]">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="ds-card p-10 sm:p-12 text-center space-y-3">
      {Icon && (
        <div className="w-12 h-12 rounded-2xl bg-[#EEF0FD] text-[#3346D3] flex items-center justify-center mx-auto">
          <Icon className="w-6 h-6" />
        </div>
      )}
      <p className="text-base font-bold text-[#26324B]">{title}</p>
      {description && <p className="text-sm text-[#7B849A] max-w-md mx-auto leading-relaxed">{description}</p>}
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}

export function usePagination<T>(items: T[], pageSize = 10) {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);

  const pagedItems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }, [items, safePage, pageSize]);

  return {
    page: safePage,
    setPage,
    totalPages,
    totalItems: items.length,
    pageSize,
    pagedItems,
  };
}

export function PaginationBar({
  page,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (next: number) => void;
}) {
  if (totalItems <= pageSize) return null;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalItems);

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-[#E7EAF3] bg-[#FAFBFD] rounded-b-[16px]">
      <p className="text-xs text-[#7B849A] tabular-nums">
        عرض <span className="font-semibold text-[#26324B]">{start}–{end}</span> من{' '}
        <span className="font-semibold text-[#26324B]">{totalItems}</span>
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-[10px] border border-[#E7EAF3] bg-white text-[#26324B] hover:border-[#3346D3] hover:text-[#3346D3] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors"
        >
          <ChevronRight className="w-3.5 h-3.5" />
          <span>السابق</span>
        </button>
        <span className="text-xs font-mono-num tabular-nums text-[#55607A] px-2">
          {page} / {totalPages}
        </span>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-[10px] border border-[#E7EAF3] bg-white text-[#26324B] hover:border-[#3346D3] hover:text-[#3346D3] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors"
        >
          <span>التالي</span>
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
