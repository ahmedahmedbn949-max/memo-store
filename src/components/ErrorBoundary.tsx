import React from 'react';
import { BrandLogoMark } from './platform/BrandLogo';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'حدث خطأ غير متوقع في التطبيق.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[ErrorBoundary] Uncaught UI error:', {
      name: error?.name || 'Error',
      message: error?.message || String(error),
      componentStack: info?.componentStack?.split('\n').slice(0, 6).join('\n'),
    });
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'عذراً، حدث خطأ أثناء تحميل البيانات. يرجى تحديث الصفحة والمحاولة مرة أخرى.';
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error?.includes('Missing or insufficient permissions')) {
          friendly = 'لا تملك صلاحية الوصول لهذه العملية. يرجى تسجيل الدخول بالحساب الصحيح.';
        }
      } catch {
        // Plain error string
      }

      return (
        <div dir="rtl" className="min-h-screen bg-[#F7F8FF] text-[#26324B] flex items-center justify-center p-6">
          <div className="max-w-md w-full ds-card p-8 text-center space-y-4">
            <BrandLogoMark size={48} className="mx-auto" idPrefix="eb-mark" />
            <h1 className="text-xl font-bold text-[#20254A]">تنبيه النظام</h1>
            <p className="text-sm text-[#55607A] leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 ds-btn-primary cursor-pointer"
            >
              إعادة تحميل الصفحة
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
