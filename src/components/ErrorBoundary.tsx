import React from 'react';
import { RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'حدث خطأ غير متوقع في التطبيق.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('App ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen flex items-center justify-center bg-[#FBF9F4] dark:bg-[#101714] px-6 py-12"
        >
          <div className="max-w-md w-full bg-white dark:bg-[#1C2722] border border-[#E5DFD3] dark:border-[#28362F] rounded-2xl p-8 text-center">
            <h1 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] mb-3">
              تعذّر عرض هذه الصفحة
            </h1>
            <p className="text-sm text-[#5C615B] dark:text-[#A9B1A9] mb-6 leading-relaxed">
              واجهنا عارضاً مؤقتاً أثناء تحميل البيانات. يمكنك إعادة تحديث الصفحة للمتابعة.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] dark:hover:bg-[#389375] text-white text-sm font-medium transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              إعادة التحميل
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
