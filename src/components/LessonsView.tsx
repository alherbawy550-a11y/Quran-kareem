import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Circle } from 'lucide-react';
import { COURSE_QUIZZES, LESSONS } from '../data/content';
import { LessonItem } from '../types/app';
import { useAuth } from '../contexts/AuthContext';
import { VideoLessonsSection } from './VideoLessonsSection';

const COURSES = [
  { id: 'all', title: 'جميع المسارات' },
  { id: 'tajweed', title: 'أساسيات التجويد' },
  { id: 'tafsir', title: 'التفسير الميسر' },
  { id: 'tadabbur', title: 'التدبر والعمل' },
  { id: 'ethics', title: 'أخلاق أهل القرآن' },
  { id: 'stories', title: 'قصص القرآن' },
];

export const LessonsView: React.FC = () => {
  const { completedLessons, toggleLessonComplete } = useAuth();
  const [selectedCourse, setSelectedCourse] = useState('all');
  const [lessonMode, setLessonMode] = useState<'articles' | 'videos'>('articles');
  const [activeLesson, setActiveLesson] = useState<LessonItem | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});

  const filtered = useMemo(() => {
    if (selectedCourse === 'all') return LESSONS;
    return LESSONS.filter((l) => l.courseId === selectedCourse);
  }, [selectedCourse]);

  const completedCount = LESSONS.filter((l) => completedLessons[l.id]).length;

  if (activeLesson) {
    const done = Boolean(completedLessons[activeLesson.id]);
    const questions = COURSE_QUIZZES[activeLesson.courseId] || [];
    return (
      <div className="max-w-3xl mx-auto px-5 sm:px-8 py-8 sm:py-12 pb-28">
        <button
          type="button"
          onClick={() => setActiveLesson(null)}
          className="inline-flex items-center gap-1.5 text-sm text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#144535] dark:hover:text-[#C9A45C] mb-8"
        >
          <ArrowRight className="w-4 h-4" />
          العودة لقائمة الدروس
        </button>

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

          <div className="space-y-5 text-[16px] leading-[1.95] text-[#2B302D] dark:text-[#DFE5DF]">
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

          <div className="mt-8 pt-6 border-t border-[#E5DFD3] dark:border-[#28362F] flex flex-wrap items-center justify-between gap-4">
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
          </div>
        </article>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-10 pb-28 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5DFD3] dark:border-[#28362F] pb-6">
        <div>
          <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] mb-1">
            التجويد · التفسير · التدبر · السيرة · مرئيات تعليمية
          </p>
          <h1 className="font-serif-ar text-3xl sm:text-4xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
            الدروس والمرئيات
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <div className="inline-flex items-center p-1 rounded-lg bg-[#F3EFE6] dark:bg-[#1C2722]">
            <button
              type="button"
              onClick={() => setLessonMode('articles')}
              className={`px-4 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                lessonMode === 'articles'
                  ? 'bg-white dark:bg-[#144535] text-[#1B1E1C] dark:text-white shadow-sm'
                  : 'text-[#5C615B] dark:text-[#A9B1A9]'
              }`}
            >
              الدروس المكتوبة
            </button>
            <button
              type="button"
              onClick={() => setLessonMode('videos')}
              className={`px-4 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                lessonMode === 'videos'
                  ? 'bg-white dark:bg-[#144535] text-[#1B1E1C] dark:text-white shadow-sm'
                  : 'text-[#5C615B] dark:text-[#A9B1A9]'
              }`}
            >
              فيديوهات ودروس مرئية
            </button>
          </div>
          {lessonMode === 'articles' && (
            <div className="text-sm text-[#5C615B] dark:text-[#A9B1A9] tabular-nums">
              التقدم: <strong className="text-[#144535] dark:text-[#C9A45C]">{completedCount}</strong> / {LESSONS.length}
            </div>
          )}
        </div>
      </div>

      {lessonMode === 'videos' ? (
        <VideoLessonsSection />
      ) : (
        <>
      {/* Course Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-lg bg-[#F3EFE6] dark:bg-[#1C2722] w-fit">
        {COURSES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setSelectedCourse(c.id)}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              selectedCourse === c.id
                ? 'bg-white dark:bg-[#144535] text-[#1B1E1C] dark:text-white shadow-sm'
                : 'text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#1B1E1C] dark:hover:text-[#F2EFE9]'
            }`}
          >
            {c.title}
          </button>
        ))}
      </div>

      {/* Lesson Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filtered.map((lesson) => {
          const done = Boolean(completedLessons[lesson.id]);
          return (
            <article
              key={lesson.id}
              className="flex flex-col border border-[#E5DFD3] dark:border-[#28362F] rounded-xl bg-white dark:bg-[#17211C] p-6"
            >
              <div className="flex items-center justify-between gap-2 text-xs text-[#5C615B] dark:text-[#A9B1A9] mb-2">
                <span>
                  {lesson.courseTitle} · {lesson.durationLabel}
                </span>
                {done && (
                  <span className="inline-flex items-center gap-1 text-[#144535] dark:text-[#C9A45C] font-medium shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    مكتمل
                  </span>
                )}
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
                  className="text-sm font-medium text-[#144535] dark:text-[#C9A45C] hover:underline"
                >
                  اقرأ الدرس كاملاً
                </button>
                <span className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">{lesson.level}</span>
              </div>
            </article>
          );
        })}
      </div>
        </>
      )}
    </div>
  );
};
