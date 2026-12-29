import React from 'react';
import {
  APPROVAL_STATUS_LABELS,
  COMMISSION_STATUS_LABELS,
  ORDER_STATUS_LABELS,
  PAYMENT_RECORD_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  PRODUCT_STATUS_LABELS,
  SHIPMENT_STATUS_LABELS,
  WITHDRAWAL_STATUS_LABELS,
} from '../../platform/constants';
import type {
  ApprovalStatus,
  CommissionStatus,
  OrderStatus,
  PaymentRecordStatus,
  PaymentStatus,
  ProductStatus,
  ShipmentStatus,
  WithdrawalStatus,
} from '../../platform/types';

export type StatusTone = 'primary' | 'violet' | 'cyan' | 'info' | 'green' | 'amber' | 'red' | 'neutral';

function colorClass(tone: StatusTone) {
  switch (tone) {
    case 'green':
      return 'text-[#16A36A]';
    case 'primary':
      return 'text-[#3346D3]';
    case 'violet':
      return 'text-[#7657E8]';
    case 'cyan':
      return 'text-[#0E8FA3]';
    case 'info':
      return 'text-[#2563EB]';
    case 'amber':
      return 'text-[#B45309]';
    case 'red':
      return 'text-[#E5484D]';
    default:
      return 'text-[#55607A]';
  }
}

export function StatusText({ label, tone }: { label: string; tone: StatusTone }) {
  return <span className={`text-xs font-bold whitespace-nowrap ${colorClass(tone)}`}>{label}</span>;
}

export function ApprovalStatusLabel({ status }: { status: ApprovalStatus }) {
  const tone: StatusTone =
    status === 'approved'
      ? 'green'
      : status === 'pending'
      ? 'amber'
      : status === 'rejected' || status === 'suspended'
      ? 'red'
      : 'neutral';
  return <StatusText label={APPROVAL_STATUS_LABELS[status] || status} tone={tone} />;
}

export function ProductStatusLabel({ status }: { status: ProductStatus }) {
  const tone: StatusTone =
    status === 'approved'
      ? 'green'
      : status === 'pending_review'
      ? 'amber'
      : status === 'rejected'
      ? 'red'
      : 'neutral';
  return <StatusText label={PRODUCT_STATUS_LABELS[status] || status} tone={tone} />;
}

export function OrderStatusLabel({ status }: { status: OrderStatus }) {
  const tone: StatusTone =
    status === 'Delivered'
      ? 'green'
      : status === 'Cancelled' || status === 'Returned'
      ? 'red'
      : status === 'Shipped' || status === 'Out for Delivery'
      ? 'violet'
      : status === 'Confirmed' || status === 'Processing'
      ? 'info'
      : status === 'New' || status === 'Pending Confirmation'
      ? 'amber'
      : 'neutral';
  return <StatusText label={ORDER_STATUS_LABELS[status] || status} tone={tone} />;
}

export function ShipmentStatusLabel({ status }: { status: ShipmentStatus }) {
  const tone: StatusTone =
    status === 'delivered'
      ? 'green'
      : status === 'returned' || status === 'cancelled'
      ? 'red'
      : status === 'shipped' || status === 'out_for_delivery'
      ? 'violet'
      : 'amber';
  return <StatusText label={SHIPMENT_STATUS_LABELS[status] || status} tone={tone} />;
}

export function CommissionStatusLabel({ status }: { status: CommissionStatus }) {
  const tone: StatusTone =
    status === 'available' || status === 'withdrawn'
      ? 'green'
      : status === 'pending' || status === 'under_review'
      ? 'amber'
      : status === 'rejected'
      ? 'red'
      : 'neutral';
  return <StatusText label={COMMISSION_STATUS_LABELS[status] || status} tone={tone} />;
}

export function WithdrawalStatusLabel({ status }: { status: WithdrawalStatus }) {
  const tone: StatusTone =
    status === 'completed' || status === 'approved'
      ? 'green'
      : status === 'transferring'
      ? 'info'
      : status === 'new' || status === 'under_review'
      ? 'amber'
      : 'red';
  return <StatusText label={WITHDRAWAL_STATUS_LABELS[status] || status} tone={tone} />;
}

export function PaymentStatusLabel({ status }: { status: PaymentStatus }) {
  const tone: StatusTone = status === 'paid' ? 'green' : status === 'refunded' ? 'red' : 'amber';
  return <StatusText label={PAYMENT_STATUS_LABELS[status] || status} tone={tone} />;
}

export function PaymentRecordStatusLabel({ status }: { status: PaymentRecordStatus }) {
  const tone: StatusTone =
    status === 'collected' || status === 'verified' ? 'green' : status === 'refunded' ? 'red' : 'amber';
  return <StatusText label={PAYMENT_RECORD_STATUS_LABELS[status] || status} tone={tone} />;
}

export function MediaImage({
  src,
  alt,
  className = '',
  fallbackTitle = 'MemoStore Affiliate',
}: {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}) {
  const [failed, setFailed] = React.useState(false);
  const [loaded, setLoaded] = React.useState(false);
  const imgRef = React.useRef<HTMLImageElement | null>(null);

  React.useEffect(() => {
    setFailed(false);
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`ds-gradient-subtle flex items-center justify-center text-center p-4 border border-[#E7EAF3] ${className}`}
      >
        <span className="text-xs font-bold text-[#3346D3] line-clamp-2">{fallbackTitle}</span>
      </div>
    );
  }

  return (
    <img
      ref={imgRef}
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
      className={`${className} transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0 bg-[#EEF0FD]'}`}
    />
  );
}
