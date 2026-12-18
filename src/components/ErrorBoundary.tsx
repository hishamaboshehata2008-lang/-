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

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('App ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="flex min-h-screen items-center justify-center bg-[#0C110F] p-6 text-[#EBF2EE]"
        >
          <div className="w-full max-w-md rounded-3xl border border-[#5E9E85]/28 bg-[#141D19] p-8 text-center space-y-4">
            <h1 className="font-display text-xl font-bold text-[#DCEBE4]">
              حدث خطأ أثناء عرض الصفحة
            </h1>
            <p className="text-xs leading-relaxed text-[#96ACA1]">
              نعتذر عن هذا الخلل المؤقت. يمكنك إعادة تحميل التطبيق للمتابعة من حيث توقفت.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] rounded-xl bg-[#3B8067] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#469176]"
            >
              إعادة تحميل التطبيق
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
