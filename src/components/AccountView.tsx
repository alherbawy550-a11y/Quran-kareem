import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  LogOut,
  Megaphone,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Video,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { LESSONS } from '../data/content';
import { EXTRA_LESSONS } from '../data/extraLessons';
import { CURATED_VIDEOS, VIDEO_CATEGORIES } from '../data/mediaCatalog';
import { FULL_RECITATION_CATALOG } from '../data/surahRecitations';
import { ActiveTab, AdminTab } from '../types/app';
import { AccountToolsSection } from './AccountToolsSection';

const ALL_LESSONS_LIST = [...LESSONS, ...EXTRA_LESSONS];
const ALL_MEDIA_LIST = [...CURATED_VIDEOS, ...FULL_RECITATION_CATALOG];

interface AccountViewProps {
  onOpenSurah: (surahNumber: number) => void;
  onTestReminder: (title: string) => void;
  onOpenAdmin?: (tab: AdminTab) => void;
  onNavigate?: (tab: ActiveTab) => void;
}

export const AccountView: React.FC<AccountViewProps> = ({
  onOpenSurah,
  onTestReminder,
  onOpenAdmin,
  onNavigate,
}) => {
  const {
    user,
    isOwner,
    profile,
    signingIn,
    authError,
    bookmarks,
    completedLessons,
    notes,
    signInWithGoogle,
    logOut,
    updateProfileFields,
    removeBookmark,
    toggleLessonComplete,
    clearAuthError,
  } = useAuth();

  const [displayNameDraft, setDisplayNameDraft] = useState(profile?.displayName || '');
  const [savingName, setSavingName] = useState(false);

  const completedVideoItems = useMemo(
    () => ALL_MEDIA_LIST.filter((v) => Boolean(completedLessons[v.id])),
    [completedLessons]
  );

  const completedTextLessonItems = useMemo(
    () => ALL_LESSONS_LIST.filter((l) => Boolean(completedLessons[l.id])),
    [completedLessons]
  );

  const categoryBreakdown = useMemo(() => {
    return VIDEO_CATEGORIES.filter((c) => c.id !== 'all')
      .map((cat) => {
        const total = ALL_MEDIA_LIST.filter((v) => v.category === cat.id).length;
        const done = ALL_MEDIA_LIST.filter(
          (v) => v.category === cat.id && Boolean(completedLessons[v.id])
        ).length;
        return {
          id: cat.id,
          label: cat.label,
          total,
          done,
          pct: total > 0 ? Math.round((done / total) * 100) : 0,
        };
      })
      .filter((row) => row.total > 0);
  }, [completedLessons]);

  if (!user) {
    return (
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-10 sm:py-14 pb-28 space-y-12">
        <div className="max-w-xl mx-auto border border-[#E5DFD3] dark:border-[#28362F] rounded-2xl bg-white dark:bg-[#17211C] p-8 sm:p-10 text-center space-y-5">
          <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C]">نظام الحسابات الشخصية</p>
          <h1 className="font-serif-ar text-3xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
            احفظ ختمتك وملاحظاتك عبر أجهزتك
          </h1>
          <p className="text-sm leading-relaxed text-[#5C615B] dark:text-[#A9B1A9]">
            عند تسجيل الدخول بحساب Google، تُحفظ تلقائياً علاماتك المرجعية في المصحف، آخر سورة وصفحة وصلت إليها، جدول الأجزاء المنجزة، إحصائيات الفيديوهات والدروس المكتملة، ملاحظاتك الشخصية، وعداد السبحة الإلكترونية.
          </p>
          {authError && (
            <div className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 rounded-lg px-4 py-3 space-y-2">
              <p>{authError}</p>
              {authError.includes('النطاقات المصرح بها') && (
                <a
                  href="https://console.firebase.google.com/project/gen-lang-client-0400045607/authentication/settings"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block underline font-semibold"
                >
                  افتح إعدادات النطاقات المصرح بها في Firebase
                </a>
              )}
            </div>
          )}
          <button
            type="button"
            disabled={signingIn}
            onClick={() => {
              clearAuthError();
              void signInWithGoogle();
            }}
            className="w-full sm:w-auto px-7 py-3 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-sm font-medium transition-colors disabled:opacity-60"
          >
            {signingIn ? 'جاري تسجيل الدخول...' : 'المتابعة بحساب Google'}
          </button>
        </div>

        <AccountToolsSection onTestReminder={onTestReminder} />
      </div>
    );
  }

  const completedJuz = profile?.khatmaCompletedJuz || [];
  const targetDays = profile?.khatmaTargetDays || 30;

  const khatmaPct = Math.round((completedJuz.length / 30) * 100);
  const videosPct =
    ALL_MEDIA_LIST.length > 0
      ? Math.round((completedVideoItems.length / ALL_MEDIA_LIST.length) * 100)
      : 0;
  const lessonsPct =
    ALL_LESSONS_LIST.length > 0
      ? Math.round((completedTextLessonItems.length / ALL_LESSONS_LIST.length) * 100)
      : 0;

  const toggleJuz = (juzNum: number) => {
    const exists = completedJuz.includes(juzNum);
    const next = exists
      ? completedJuz.filter((n) => n !== juzNum)
      : [...completedJuz, juzNum].sort((a, b) => a - b);
    void updateProfileFields({ khatmaCompletedJuz: next });
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = displayNameDraft.trim();
    if (!cleaned) return;
    setSavingName(true);
    try {
      await updateProfileFields({ displayName: cleaned });
    } finally {
      setSavingName(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-8 sm:py-10 pb-28 space-y-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5DFD3] dark:border-[#28362F] pb-6">
        <div>
          <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] mb-1">
            {isOwner ? 'حساب المالك · لوحة التحكم الكاملة · ' : ''}
            <span dir="ltr">{profile?.email || user.email}</span>
          </p>
          <h1 className="font-serif-ar text-3xl sm:text-4xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
            أهلاً، {profile?.displayName || user.displayName || 'مستخدم مشكاة'}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => void logOut()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#1B1E1C] dark:hover:text-[#F2EFE9] self-start"
        >
          <LogOut className="w-3.5 h-3.5" />
          تسجيل الخروج
        </button>
      </div>

      {/* Owner Control Panel Shortcut Card */}
      {isOwner && onOpenAdmin && (
        <section className="rounded-2xl border border-[#C9A45C]/60 bg-[#FEFDF9] dark:bg-[#15201B] p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#8A6A2F] dark:text-[#C9A45C] inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              صلاحيات المالك الموثّق
            </p>
            <h2 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
              لوحة التحكم والإحصائيات المستقلة
            </h2>
            <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">
              تابع الأعضاء والنشاط الأخير وإحصائيات الختمة، وأضف الفيديوهات والكتب والإشعارات العامة من صفحة واحدة.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAdmin('overview')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-medium"
            >
              <ShieldCheck className="w-4 h-4" />
              فتح لوحة التحكم
            </button>
            <button
              type="button"
              onClick={() => onOpenAdmin('videos')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#F2EFE9] text-xs font-medium hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]"
            >
              <Video className="w-3.5 h-3.5" />
              إضافة فيديو
            </button>
            <button
              type="button"
              onClick={() => onOpenAdmin('books')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#F2EFE9] text-xs font-medium hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]"
            >
              <Plus className="w-3.5 h-3.5" />
              إضافة كتاب
            </button>
            <button
              type="button"
              onClick={() => onOpenAdmin('announcements')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#F2EFE9] text-xs font-medium hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]"
            >
              <Megaphone className="w-3.5 h-3.5" />
              إشعار عام
            </button>
          </div>
        </section>
      )}

      {/* Separated 4-Card Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#E5DFD3] dark:bg-[#28362F] border border-[#E5DFD3] dark:border-[#28362F] rounded-xl overflow-hidden">
        <div className="bg-white dark:bg-[#17211C] p-5">
          <div className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mb-1">أجزاء الختمة</div>
          <div className="text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] tabular-nums">
            {completedJuz.length} / 30
          </div>
          <div className="text-[11px] text-[#8A6A2F] dark:text-[#C9A45C] mt-1 tabular-nums">
            {khatmaPct}% منجز
          </div>
        </div>

        <div className="bg-white dark:bg-[#17211C] p-5">
          <div className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mb-1">الفيديوهات المكتملة</div>
          <div className="text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] tabular-nums">
            {completedVideoItems.length} / {ALL_MEDIA_LIST.length}
          </div>
          <div className="text-[11px] text-[#8A6A2F] dark:text-[#C9A45C] mt-1 tabular-nums">
            {videosPct}% مشاهدة
          </div>
        </div>

        <div className="bg-white dark:bg-[#17211C] p-5">
          <div className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mb-1">الدروس المقروءة</div>
          <div className="text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] tabular-nums">
            {completedTextLessonItems.length} / {ALL_LESSONS_LIST.length}
          </div>
          <div className="text-[11px] text-[#8A6A2F] dark:text-[#C9A45C] mt-1 tabular-nums">
            {lessonsPct}% مكتمل
          </div>
        </div>

        <div className="bg-white dark:bg-[#17211C] p-5">
          <div className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mb-1">العلامات والملاحظات</div>
          <div className="text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] tabular-nums">
            {bookmarks.length + notes.length}
          </div>
          <div className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9] mt-1 tabular-nums">
            {bookmarks.length} آية · {notes.length} ملف
          </div>
        </div>
      </div>

      {/* Dedicated Completed Statistics & Progress Breakdown */}
      <section className="rounded-2xl border border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] p-6 sm:p-8 space-y-7">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] inline-flex items-center gap-1.5 mb-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              تقرير الإنجاز والمشاهدة
            </p>
            <h2 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
              إحصائيات المكتمل في حسابك
            </h2>
          </div>
          {onNavigate && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('videos')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5DFD3] dark:border-[#2C3E36] text-xs font-medium text-[#144535] dark:text-[#E2C27D] hover:bg-[#FAF7F0] dark:hover:bg-[#1E2B25]"
              >
                متابعة الفيديوهات
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('lessons')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5DFD3] dark:border-[#2C3E36] text-xs font-medium text-[#144535] dark:text-[#E2C27D] hover:bg-[#FAF7F0] dark:hover:bg-[#1E2B25]"
              >
                متابعة الدروس
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Core Progress Bars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              title: 'ختمة القرآن الكريم',
              value: `${completedJuz.length} من 30 جزءاً`,
              pct: khatmaPct,
            },
            {
              title: 'الفيديوهات والتلاوات المكتملة',
              value: `${completedVideoItems.length} من ${ALL_MEDIA_LIST.length}`,
              pct: videosPct,
            },
            {
              title: 'الدروس العلمية المقروءة',
              value: `${completedTextLessonItems.length} من ${ALL_LESSONS_LIST.length}`,
              pct: lessonsPct,
            },
          ].map((stat) => (
            <div
              key={stat.title}
              className="rounded-xl border border-[#EFEAE0] dark:border-[#24322B] bg-[#FAF7F0] dark:bg-[#121B17] p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#1B1E1C] dark:text-[#F2EFE9]">{stat.title}</span>
                <span className="font-bold text-[#144535] dark:text-[#E2C27D] tabular-nums">
                  {stat.pct}%
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#E5DFD3] dark:bg-[#24322B] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-l from-[#C9A45C] to-[#144535] dark:to-[#2E7D63] transition-all duration-500"
                  style={{ width: `${stat.pct}%` }}
                />
              </div>
              <p className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9] tabular-nums">
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        {/* Video Category Breakdown */}
        <div className="space-y-3 pt-4 border-t border-[#E5DFD3] dark:border-[#28362F]">
          <h3 className="text-sm font-semibold text-[#1B1E1C] dark:text-[#F2EFE9]">
            تفصيل الفيديوهات المكتملة حسب التصنيف
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3.5">
            {categoryBreakdown.map((cat) => (
              <div key={cat.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#1B1E1C] dark:text-[#E8E4DC]">{cat.label}</span>
                  <span className="text-[#5C615B] dark:text-[#A9B1A9] tabular-nums">
                    {cat.done} / {cat.total} ({cat.pct}%)
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-[#EFEAE0] dark:bg-[#24322B] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#144535] dark:bg-[#2E7D63] transition-all duration-500"
                    style={{ width: `${cat.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Completed Items Management List */}
        <div className="space-y-3 pt-4 border-t border-[#E5DFD3] dark:border-[#28362F]">
          <h3 className="text-sm font-semibold text-[#1B1E1C] dark:text-[#F2EFE9]">
            سجل الفيديوهات والدروس المكتملة ({completedVideoItems.length + completedTextLessonItems.length})
          </h3>

          {completedVideoItems.length === 0 && completedTextLessonItems.length === 0 ? (
            <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] leading-relaxed py-3">
              لم تحدد أي فيديو أو درس كمكتمل بعد. أثناء المشاهدة أو القراءة، اضغط زر «تحديد كمكتمل» ليظهر إنجازك هنا بإحصائياته الكاملة.
            </p>
          ) : (
            <div className="divide-y divide-[#EFEAE0] dark:divide-[#24322B] border-y border-[#EFEAE0] dark:border-[#24322B] max-h-80 overflow-y-auto">
              {completedVideoItems.map((video) => (
                <div
                  key={video.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs sm:text-sm font-medium text-[#1B1E1C] dark:text-[#F2EFE9] truncate">
                      {video.title}
                    </p>
                    <p className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9]">
                      فيديو · {video.instructor} · {video.durationLabel}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void toggleLessonComplete(video.id, 'videos')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5DFD3] dark:border-[#2C3E36] text-[11px] text-[#5C615B] dark:text-[#A9B1A9] hover:text-red-600 dark:hover:text-red-400 shrink-0 transition-colors"
                  >
                    <RotateCcw className="w-3 h-3" />
                    إلغاء المكتمل
                  </button>
                </div>
              ))}
              {completedTextLessonItems.map((lesson) => (
                <div
                  key={lesson.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs sm:text-sm font-medium text-[#1B1E1C] dark:text-[#F2EFE9] truncate">
                      {lesson.title}
                    </p>
                    <p className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9]">
                      درس مقروء · {lesson.courseTitle} · {lesson.durationLabel}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void toggleLessonComplete(lesson.id, lesson.courseId)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5DFD3] dark:border-[#2C3E36] text-[11px] text-[#5C615B] dark:text-[#A9B1A9] hover:text-red-600 dark:hover:text-red-400 shrink-0 transition-colors"
                  >
                    <RotateCcw className="w-3 h-3" />
                    إلغاء المكتمل
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Khatma 30 Juz Tracker */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
              خطة ختمة القرآن الكريم
            </h2>
            <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mt-1">
              اضغط على رقم الجزء لتحديده كمكتمل في ختمتك الحالية.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#5C615B] dark:text-[#A9B1A9]">
            <span>المدة المستهدفة:</span>
            <select
              value={targetDays}
              onChange={(e) =>
                void updateProfileFields({ khatmaTargetDays: Number(e.target.value) })
              }
              className="px-2.5 py-1.5 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#F2EFE9] tabular-nums"
            >
              <option value={15}>15 يوماً</option>
              <option value={30}>30 يوماً</option>
              <option value={60}>60 يوماً</option>
              <option value={90}>90 يوماً</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
          {Array.from({ length: 30 }, (_, idx) => {
            const juzNum = idx + 1;
            const done = completedJuz.includes(juzNum);
            return (
              <button
                key={juzNum}
                type="button"
                onClick={() => toggleJuz(juzNum)}
                className={`py-3 rounded-lg text-sm font-medium tabular-nums border transition-colors ${
                  done
                    ? 'bg-[#144535] border-[#144535] text-white dark:bg-[#2E7D63] dark:border-[#2E7D63]'
                    : 'bg-white dark:bg-[#17211C] border-[#E5DFD3] dark:border-[#28362F] text-[#1B1E1C] dark:text-[#F2EFE9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]'
                }`}
              >
                {juzNum}
              </button>
            );
          })}
        </div>
      </section>

      {/* Bookmarks List */}
      <section className="space-y-4 pt-6 border-t border-[#E5DFD3] dark:border-[#28362F]">
        <h2 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
          العلامات المرجعية المحفوظة
        </h2>
        {bookmarks.length === 0 ? (
          <p className="text-sm text-[#5C615B] dark:text-[#A9B1A9]">
            لم تحفظ أي آية بعد. أثناء قراءة المصحف، اضغط «حفظ علامة» أسفل أي آية لإضافتها هنا.
          </p>
        ) : (
          <div className="divide-y divide-[#E5DFD3] dark:divide-[#28362F] border-y border-[#E5DFD3] dark:border-[#28362F]">
            {bookmarks.map((b) => (
              <div key={b.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] tabular-nums">
                    سورة {b.surahName} · آية {b.ayahNumber} · صفحة {b.pageNumber}
                  </p>
                  <p className="font-quran text-xl text-[#1B1E1C] dark:text-[#F2EFE9] leading-relaxed">
                    {b.ayahText}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenSurah(b.surahNumber)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#144535] dark:text-[#C9A45C] hover:underline"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    فتح السورة
                  </button>
                  <button
                    type="button"
                    onClick={() => void removeBookmark(b.id)}
                    className="inline-flex items-center gap-1 text-xs text-red-700 dark:text-red-300 hover:underline"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    حذف
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Profile Display Name Update */}
      <section className="pt-6 border-t border-[#E5DFD3] dark:border-[#28362F]">
        <form onSubmit={(e) => void handleSaveName(e)} className="max-w-md space-y-3">
          <label className="block text-sm font-semibold text-[#1B1E1C] dark:text-[#F2EFE9]">
            تحديث الاسم المعروض في الحساب والخواطر
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              maxLength={80}
              value={displayNameDraft}
              onChange={(e) => setDisplayNameDraft(e.target.value)}
              placeholder={profile?.displayName || 'الاسم'}
              className="flex-1 px-3.5 py-2 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#F2EFE9]"
            />
            <button
              type="submit"
              disabled={savingName}
              className="px-4 py-2 rounded-lg bg-[#144535] text-white text-xs font-medium disabled:opacity-60"
            >
              {savingName ? 'حفظ...' : 'حفظ'}
            </button>
          </div>
        </form>
      </section>

      <AccountToolsSection onTestReminder={onTestReminder} />
    </div>
  );
};
