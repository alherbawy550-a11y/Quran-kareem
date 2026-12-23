import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpenCheck,
  CheckCircle2,
  Circle,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { COURSE_QUIZZES, LESSONS } from '../data/content';
import { EXTRA_COURSE_QUIZZES, EXTRA_LESSONS, LESSON_COURSES } from '../data/extraLessons';
import { LessonItem } from '../types/app';
import { useAuth } from '../contexts/AuthContext';
import { VideoLessonsSection } from './VideoLessonsSection';
import { TajweedEncyclopedia, dispatchOpenAssistant } from './TajweedEncyclopedia';
import { normalizeArabicSearch } from '../lib/videoLibrary';

const BOOKMARKS_KEY = 'mishkat_saved_lessons_v1';

const ALL_LESSONS: LessonItem[] = [...LESSONS, ...EXTRA_LESSONS];
const ALL_QUIZZES = { ...COURSE_QUIZZES, ...EXTRA_COURSE_QUIZZES };

function readSavedLessonIds(): string[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export const LessonsView: React.FC = () => {
  const { completedLessons, toggleLessonComplete } = useAuth();
  const [selectedCourse, setSelectedCourse] = useState('all');
  const [lessonMode, setLessonMode] = useState<'articles' | 'tajweed' | 'videos'>('articles');
  const [activeLesson, setActiveLesson] = useState<LessonItem | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'done' | 'saved'>('all');
  const [savedIds, setSavedIds] = useState<string[]>(readSavedLessonIds);
  const [readerFontSize, setReaderFontSize] = useState(16);

  const toggleSaveLesson = (id: string) => {
    setSavedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev];
      try {
        localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const courseCounts = useMemo(() => {
    const counts: Record<string, number> = { all: ALL_LESSONS.length };
    ALL_LESSONS.forEach((l) => {
      counts[l.courseId] = (counts[l.courseId] || 0) + 1;
    });
    return counts;
  }, []);

  const normQuery = useMemo(() => normalizeArabicSearch(searchQuery), [searchQuery]);

  const filtered = useMemo(() => {
    return ALL_LESSONS.filter((l) => {
      if (selectedCourse !== 'all' && l.courseId !== selectedCourse) return false;
      if (levelFilter !== 'all' && l.level !== levelFilter) return false;
      if (statusFilter === 'done' && !completedLessons[l.id]) return false;
      if (statusFilter === 'pending' && completedLessons[l.id]) return false;
      if (statusFilter === 'saved' && !savedIds.includes(l.id)) return false;
      if (!normQuery) return true;
      const hay = normalizeArabicSearch(
        `${l.title} ${l.courseTitle} ${l.summary} ${l.reference} ${l.paragraphs.join(' ')}`
      );
      return hay.includes(normQuery);
    });
  }, [selectedCourse, levelFilter, statusFilter, normQuery, completedLessons, savedIds]);

  const completedCount = ALL_LESSONS.filter((l) => completedLessons[l.id]).length;
  const progressPercent = ALL_LESSONS.length
    ? Math.round((completedCount / ALL_LESSONS.length) * 100)
    : 0;

  if (activeLesson) {
    const done = Boolean(completedLessons[activeLesson.id]);
    const isSaved = savedIds.includes(activeLesson.id);
    const questions = ALL_QUIZZES[activeLesson.courseId] || [];
    const sameTrack = ALL_LESSONS.filter((l) => l.courseId === activeLesson.courseId);
    const idxInTrack = sameTrack.findIndex((l) => l.id === activeLesson.id);
    const prevLesson = idxInTrack > 0 ? sameTrack[idxInTrack - 1] : null;
    const nextLesson = idxInTrack >= 0 && idxInTrack < sameTrack.length - 1 ? sameTrack[idxInTrack + 1] : null;

    return (
      <div className="max-w-3xl mx-auto px-5 sm:px-8 py-8 sm:py-12 pb-28">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <button
            type="button"
            onClick={() => setActiveLesson(null)}
            className="inline-flex items-center gap-1.5 text-sm text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#144535] dark:hover:text-[#C9A45C]"
          >
            <ArrowRight className="w-4 h-4" />
            العودة لقائمة الدروس
          </button>

          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-1 border border-[#E5DFD3] dark:border-[#28362F] rounded-lg px-2 py-1 bg-white dark:bg-[#17211C] text-xs">
              <button
                type="button"
                onClick={() => setReaderFontSize((s) => Math.max(14, s - 1))}
                className="px-1.5 font-bold hover:text-[#144535]"
                aria-label="تصغير الخط"
              >
                ع-
              </button>
              <span className="text-[10px] text-[#5C615B] tabular-nums">{readerFontSize}</span>
              <button
                type="button"
                onClick={() => setReaderFontSize((s) => Math.min(22, s + 1))}
                className="px-1.5 font-bold hover:text-[#144535]"
                aria-label="تكبير الخط"
              >
                ع+
              </button>
            </div>
            <button
              type="button"
              onClick={() => toggleSaveLesson(activeLesson.id)}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                isSaved
                  ? 'border-[#C9A45C] bg-[#FBF6EA] dark:bg-[#1D1910] text-[#7A5C24] dark:text-[#E4C98B]'
                  : 'border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] text-[#5C615B] dark:text-[#A9B1A9]'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
              {isSaved ? 'محفوظ' : 'حفظ'}
            </button>
          </div>
        </div>

        <article className="border border-[#E5DFD3] dark:border-[#28362F] rounded-2xl bg-[#FEFDF9] dark:bg-[#17211C] p-6 sm:p-10">
          <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] mb-2">
            {activeLesson.courseTitle} · الدرس {activeLesson.order} · {activeLesson.durationLabel}
          </p>
          <h1 className="font-serif-ar text-3xl sm:text-4xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] leading-snug mb-4">
            {activeLesson.title}
          </h1>
          <p className="text-sm text-[#5C615B] dark:text-[#A9B1A9] border-b border-[#E5DFD3] dark:border-[#28362F] pb-6 mb-7">
            المرجع: {activeLesson.reference} · المستوى: {activeLesson.level}
          </p>

          <div
            className="space-y-5 leading-[1.98] text-[#2B302D] dark:text-[#DFE5DF]"
            style={{ fontSize: `${readerFontSize}px` }}
          >
            {activeLesson.paragraphs.map((p, idx) => (
              <p key={idx}>{p}</p>
            ))}
          </div>

          <div className="mt-8 pt-6 border-t border-[#E5DFD3] dark:border-[#28362F]">
            <h2 className="font-serif-ar text-xl font-bold text-[#144535] dark:text-[#C9A45C] mb-3">
              خلاصات عملية للتطبيق
            </h2>
            <ul className="space-y-2.5 text-sm leading-relaxed text-[#454A45] dark:text-[#C7CEC7] list-disc pr-5">
              {activeLesson.takeaways.map((t, idx) => (
                <li key={idx}>{t}</li>
              ))}
            </ul>
          </div>

          {questions.length > 0 && (
            <div className="mt-8 pt-6 border-t border-[#E5DFD3] dark:border-[#28362F] space-y-5">
              <h2 className="font-serif-ar text-xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
                اختبر فهمك للمسار
              </h2>
              {questions.map((q, qIdx) => {
                const key = `${activeLesson.courseId}-${qIdx}`;
                const picked = quizAnswers[key];
                const answered = picked !== undefined;
                const isCorrect = picked === q.correctIndex;
                return (
                  <div
                    key={key}
                    className="rounded-xl bg-[#F3EFE6]/70 dark:bg-[#1C2722] p-4 sm:p-5 space-y-3"
                  >
                    <p className="text-sm font-semibold text-[#1B1E1C] dark:text-[#F2EFE9]">
                      {q.question}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt, oIdx) => {
                        const chosen = picked === oIdx;
                        const rightOption = oIdx === q.correctIndex;
                        let style =
                          'border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#F2EFE9] hover:border-[#144535]';
                        if (answered && rightOption) {
                          style =
                            'border-[#144535] bg-[#144535] text-white dark:border-[#2E7D63] dark:bg-[#2E7D63]';
                        } else if (answered && chosen && !rightOption) {
                          style =
                            'border-red-600 bg-red-50 text-red-900 dark:bg-red-950/50 dark:text-red-200';
                        }
                        return (
                          <button
                            key={oIdx}
                            type="button"
                            onClick={() =>
                              setQuizAnswers((prev) => ({ ...prev, [key]: oIdx }))
                            }
                            className={`text-right px-3.5 py-2.5 rounded-lg border text-xs font-medium transition-colors ${style}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {answered && (
                      <p
                        className={`text-xs leading-relaxed ${
                          isCorrect
                            ? 'text-[#144535] dark:text-[#96C7B5]'
                            : 'text-red-700 dark:text-red-300'
                        }`}
                      >
                        {isCorrect ? 'إجابة صحيحة: ' : 'الإجابة الصحيحة هي المحددة بالأخضر: '}
                        {q.explanation}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-8 pt-6 border-t border-[#E5DFD3] dark:border-[#28362F] flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => void toggleLessonComplete(activeLesson.id, activeLesson.courseId)}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                done
                  ? 'bg-[#144535] text-white dark:bg-[#2E7D63]'
                  : 'border border-[#144535] text-[#144535] dark:border-[#C9A45C] dark:text-[#C9A45C] hover:bg-[#144535] hover:text-white'
              }`}
            >
              {done ? <CheckCircle2 className="w-4 h-4" /> : <Circle className="w-4 h-4" />}
              {done ? 'تم إتمام هذا الدرس' : 'تحديد الدرس كمكتمل'}
            </button>

            <button
              type="button"
              onClick={() =>
                dispatchOpenAssistant(
                  `أريد شرحاً مبسطاً وأمثلة عملية إضافية على درس: «${activeLesson.title}» (${activeLesson.courseTitle}).`,
                  'ask'
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#FBF6EA] dark:bg-[#1D1910] border border-[#C9A45C]/60 text-xs font-semibold text-[#7A5C24] dark:text-[#E4C98B] hover:border-[#8A6A2F]"
            >
              <Sparkles className="w-3.5 h-3.5" />
              اسأل المساعد الذكي عن الدرس
            </button>
          </div>
        </article>

        {/* Next / Previous Lesson Navigation */}
        {(prevLesson || nextLesson) && (
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {prevLesson ? (
              <button
                type="button"
                onClick={() => {
                  setActiveLesson(prevLesson);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="text-right p-4 rounded-xl border border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] hover:border-[#144535]"
              >
                <span className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9] inline-flex items-center gap-1">
                  <ArrowRight className="w-3 h-3" />
                  الدرس السابق
                </span>
                <p className="text-sm font-bold text-[#1B1E1C] dark:text-[#F2EFE9] mt-1">
                  {prevLesson.title}
                </p>
              </button>
            ) : (
              <div />
            )}
            {nextLesson && (
              <button
                type="button"
                onClick={() => {
                  setActiveLesson(nextLesson);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="text-left p-4 rounded-xl border border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] hover:border-[#144535]"
              >
                <span className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9] inline-flex items-center gap-1">
                  الدرس التالي
                  <ArrowLeft className="w-3 h-3" />
                </span>
                <p className="text-sm font-bold text-[#1B1E1C] dark:text-[#F2EFE9] mt-1">
                  {nextLesson.title}
                </p>
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-10 pb-28 space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#E5DFD3] dark:border-[#28362F] pb-6">
        <div className="space-y-1">
          <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C]">
            {ALL_LESSONS.length} درساً مكتوباً · {LESSON_COURSES.length - 1} مسارات علمية · موسوعة التجويد الكاملة · مرئيات تعليمية
          </p>
          <h1 className="font-serif-ar text-3xl sm:text-4xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
            أكاديمية الدروس وأحكام القرآن
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex flex-wrap items-center p-1 rounded-xl bg-[#F3EFE6] dark:bg-[#1C2722]">
            <button
              type="button"
              onClick={() => setLessonMode('articles')}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                lessonMode === 'articles'
                  ? 'bg-white dark:bg-[#144535] text-[#1B1E1C] dark:text-white shadow-sm'
                  : 'text-[#5C615B] dark:text-[#A9B1A9]'
              }`}
            >
              الدروس المكتوبة ({ALL_LESSONS.length})
            </button>
            <button
              type="button"
              onClick={() => setLessonMode('tajweed')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                lessonMode === 'tajweed'
                  ? 'bg-[#C9A45C] text-[#0D2119] shadow-sm'
                  : 'text-[#7A5C24] dark:text-[#E4C98B]'
              }`}
            >
              <BookOpenCheck className="w-3.5 h-3.5" />
              موسوعة أحكام التجويد
            </button>
            <button
              type="button"
              onClick={() => setLessonMode('videos')}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                lessonMode === 'videos'
                  ? 'bg-white dark:bg-[#144535] text-[#1B1E1C] dark:text-white shadow-sm'
                  : 'text-[#5C615B] dark:text-[#A9B1A9]'
              }`}
            >
              دروس مرئية
            </button>
          </div>
        </div>
      </div>

      {lessonMode === 'videos' ? (
        <VideoLessonsSection />
      ) : lessonMode === 'tajweed' ? (
        <TajweedEncyclopedia />
      ) : (
        <>
          {/* Progress Bar & Quick CTA to Tajweed Encyclopedia */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 rounded-2xl border border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] p-5 flex flex-col justify-center gap-2.5">
              <div className="flex items-center justify-between text-xs sm:text-sm">
                <span className="font-semibold text-[#1B1E1C] dark:text-[#F2EFE9]">
                  تقدمك في مكتبة الدروس
                </span>
                <span className="text-[#5C615B] dark:text-[#A9B1A9] tabular-nums">
                  <strong className="text-[#144535] dark:text-[#C9A45C]">{completedCount}</strong> / {ALL_LESSONS.length} ({progressPercent}%)
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-[#EFEAE0] dark:bg-[#23312A] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#144535] dark:bg-[#C9A45C] transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setLessonMode('tajweed')}
              className="lg:col-span-4 rounded-2xl border border-[#C9A45C]/60 bg-[#FBF6EA] dark:bg-[#1C1A12] p-5 text-right hover:border-[#8A6A2F] transition-colors space-y-1"
            >
              <p className="text-xs font-bold text-[#7A5C24] dark:text-[#E4C98B] inline-flex items-center gap-1.5">
                <BookOpenCheck className="w-4 h-4" />
                مرجع شامل · رواية حفص
              </p>
              <p className="font-serif-ar text-xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
                افتح موسوعة أحكام التجويد كاملة ←
              </p>
            </button>
          </div>

          {/* Search & Secondary Filters */}
          <div className="flex flex-col md:flex-row md:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#5C615B] dark:text-[#A9B1A9] absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث في الدروس: البقرة، الصلاة، الزكاة، يوسف، النيات، الراء، الأسرة..."
                className="w-full pr-10 pl-9 py-2.5 text-sm rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#F2EFE9] focus:outline-none focus:ring-2 focus:ring-[#144535]/30"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="مسح البحث"
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5C615B]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value)}
                aria-label="تصفية حسب المستوى"
                className="px-3 py-2.5 text-xs rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#F2EFE9]"
              >
                <option value="all">كل المستويات</option>
                <option value="عام">عام</option>
                <option value="مبتدئ">مبتدئ</option>
                <option value="متوسط">متوسط</option>
                <option value="متقدم">متقدم</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                aria-label="تصفية حسب الحالة"
                className="px-3 py-2.5 text-xs rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#F2EFE9]"
              >
                <option value="all">كل الدروس</option>
                <option value="pending">غير مكتملة</option>
                <option value="done">المكتملة ({completedCount})</option>
                <option value="saved">المحفوظة ({savedIds.length})</option>
              </select>
            </div>
          </div>

          {/* Course Filter Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            {LESSON_COURSES.map((c) => {
              const active = selectedCourse === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCourse(c.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#144535] border-[#144535] text-white dark:bg-[#2E7D63] dark:border-[#2E7D63]'
                      : 'bg-[#FAF7F0] dark:bg-[#16201B] border-[#E5DFD3] dark:border-[#28362F] text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#1B1E1C] dark:hover:text-[#F2EFE9]'
                  }`}
                >
                  {c.title}{' '}
                  <span className="opacity-75 tabular-nums">({courseCounts[c.id] || 0})</span>
                </button>
              );
            })}
          </div>

          {/* Lesson Grid */}
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] p-10 text-center space-y-3">
              <p className="text-sm text-[#5C615B] dark:text-[#A9B1A9]">
                لا توجد دروس مطابقة للتصفية الحالية.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCourse('all');
                  setSearchQuery('');
                  setLevelFilter('all');
                  setStatusFilter('all');
                }}
                className="px-4 py-2 rounded-lg bg-[#144535] text-white text-xs font-semibold"
              >
                عرض جميع الدروس
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filtered.map((lesson) => {
                const done = Boolean(completedLessons[lesson.id]);
                const isSaved = savedIds.includes(lesson.id);
                return (
                  <article
                    key={lesson.id}
                    className="flex flex-col border border-[#E5DFD3] dark:border-[#28362F] rounded-2xl bg-white dark:bg-[#17211C] p-6 hover:border-[#C9A45C]/70 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-[#5C615B] dark:text-[#A9B1A9] mb-2">
                      <span className="truncate">
                        {lesson.courseTitle} · {lesson.durationLabel}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {done && (
                          <span className="inline-flex items-center gap-1 text-[#144535] dark:text-[#8FD1C1] font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            مكتمل
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleSaveLesson(lesson.id)}
                          aria-label={isSaved ? 'إزالة من المحفوظات' : 'حفظ الدرس'}
                          className={`p-1 rounded hover:bg-[#F3EFE6] dark:hover:bg-[#1F2D27] ${
                            isSaved ? 'text-[#C9A45C]' : 'text-[#8B918B]'
                          }`}
                        >
                          <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    </div>
                    <h2 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] mb-2.5 leading-snug">
                      {lesson.title}
                    </h2>
                    <p className="text-sm leading-relaxed text-[#5C615B] dark:text-[#A9B1A9] flex-1 mb-5">
                      {lesson.summary}
                    </p>
                    <div className="flex items-center justify-between pt-4 border-t border-[#E5DFD3] dark:border-[#28362F]">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveLesson(lesson);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="text-sm font-semibold text-[#144535] dark:text-[#C9A45C] hover:underline"
                      >
                        اقرأ الدرس كاملاً
                      </button>
                      <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#F3EFE6] dark:bg-[#1F2D27] text-[#5C615B] dark:text-[#A9B1A9]">
                        {lesson.level}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
};
