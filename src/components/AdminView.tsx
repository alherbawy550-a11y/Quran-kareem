import React from 'react';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { ActiveTab, AdminTab } from '../types/app';
import { useAuth } from '../contexts/AuthContext';
import { OwnerDashboard } from './OwnerDashboard';

interface AdminViewProps {
  initialTab?: AdminTab;
  onPreviewNotice: (message: string) => void;
  onNavigate: (tab: ActiveTab) => void;
}

export const AdminView: React.FC<AdminViewProps> = ({
  initialTab = 'overview',
  onPreviewNotice,
  onNavigate,
}) => {
  const { user, isOwner, signingIn, signInWithGoogle } = useAuth();

  if (!user || !isOwner) {
    return (
      <div className="max-w-xl mx-auto px-5 py-16 pb-28">
        <div className="border border-[#E5DFD3] dark:border-[#28362F] rounded-2xl bg-white dark:bg-[#17211C] p-8 sm:p-10 text-center space-y-5">
          <div className="w-12 h-12 mx-auto rounded-full bg-[#F3EFE6] dark:bg-[#1C2722] flex items-center justify-center text-[#144535] dark:text-[#C9A45C]">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="font-serif-ar text-3xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
            لوحة التحكم مخصّصة للمالك
          </h1>
          <p className="text-sm leading-relaxed text-[#5C615B] dark:text-[#A9B1A9]">
            {user
              ? 'هذا الحساب لا يملك صلاحية إدارة المحتوى أو عرض إحصائيات الأعضاء.'
              : 'يرجى تسجيل الدخول بحساب مالك المنصة للوصول إلى لوحة التحكم وإدارة المحتوى والإحصائيات.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {!user && (
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void signInWithGoogle()}
                className="px-6 py-2.5 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-medium disabled:opacity-60"
              >
                {signingIn ? 'جاري الدخول...' : 'تسجيل الدخول بحساب Google'}
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] text-xs font-medium text-[#1B1E1C] dark:text-[#F2EFE9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              العودة للرئيسية
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-10 pb-28">
      <OwnerDashboard
        initialTab={initialTab}
        standalone
        onPreviewNotice={onPreviewNotice}
        onNavigate={onNavigate}
      />
    </div>
  );
};
