import React from 'react';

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
        <div dir="rtl" className="min-h-screen bg-[#0B0B0B] text-[#F5F5F0] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#141414] border border-[#D4AF37]/30 rounded-2xl p-8 text-center">
            <h1 className="text-xl font-bold text-[#D4AF37] mb-3">تنبيه النظام</h1>
            <p className="text-sm text-neutral-300 leading-relaxed mb-6">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 bg-[#D4AF37] text-[#0B0B0B] font-semibold rounded-xl hover:bg-[#E5C158] transition-colors cursor-pointer"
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
