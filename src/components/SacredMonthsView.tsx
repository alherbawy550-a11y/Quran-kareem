import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpenCheck,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  MoonStar,
  ScrollText,
  Sparkles,
} from 'lucide-react';
import {
  NINETY_DAY_PREP_PLAN,
  SACRED_MONTHS_DATA,
} from '../data/sacredMonths';
import { FEATURED_IMAGE_PATHS } from '../lib/quranApi';
import { safeJsonParse } from '../lib/security';
import { SacredMonthId } from '../types/app';
import { SafeImage } from './SafeImage';

interface SacredMonthsViewProps {
  onPrepareKhutbah: (topic: string, month: SacredMonthId) => void;
}

const PREP_STORAGE_KEY = 'mishkat_sacred_prep_v1';

export const SacredMonthsView: React.FC<SacredMonthsViewProps> = ({
  onPrepareKhutbah,
}) => {
  const [activeMonth, setActiveMonth] = useState<SacredMonthId | 'plan'>('rajab');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [donePlanIds, setDonePlanIds] = useState<string[]>(() => {
    try {
      const parsed = safeJsonParse<unknown>(localStorage.getItem(PREP_STORAGE_KEY), []);
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });

  const togglePlanItem = (id: string) => {
    setDonePlanIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(PREP_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage restrictions
      }
      return next;
    });
  };

  const handleCopyEvidence = async (id: string, text: string, source: string, grade: string) => {
    try {
      await navigator.clipboard.writeText(`${text}\n— ${source} (${grade})`);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const selectedData = useMemo(
    () => SACRED_MONTHS_DATA.find((m) => m.id === activeMonth) || SACRED_MONTHS_DATA[0],
    [activeMonth]
  );

  const planCompletionPct = Math.round((donePlanIds.length / NINETY_DAY_PREP_PLAN.length) * 100);

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-10 pb-28 space-y-10">
      {/* Editorial Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-[#253B32] bg-[#0B1914] text-white min-h-[260px] flex items-end">
        <SafeImage
          src={FEATURED_IMAGE_PATHS.sacredMonthsCrescent}
          alt="هلال المواسم المباركة فوق أروقة المسجد الهادئة"
          fallbackTitle="مواسم الطاعة"
          className="absolute inset-0 w-full h-full object-cover opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#07130E]/95 via-[#07130E]/60 to-[#07130E]/20" />

        <div className="relative z-10 p-6 sm:p-10 max-w-3xl space-y-3">
          <p className="text-xs font-medium text-[#E4C98B] inline-flex items-center gap-1.5">
            <MoonStar className="w-3.5 h-3.5" />
            مواسم الخير · أدلة محققة من الكتاب والسنة الصحيحة
          </p>
          <h1 className="font-serif-ar text-3xl sm:text-5xl font-bold leading-tight text-balance">
            فضائل رجب وشعبان ورمضان
          </h1>
          <p className="text-sm sm:text-base text-white/85 leading-relaxed">
            دليل علمي هادئ يجمع الفضائل الثابتة في القرآن الكريم والسنة الصحيحة، مع تنبيه أمين على الروايات الضعيفة والموضوعة، وخطة عملية للاستعداد القلبي والعبادي طوال الأشهر الثلاثة.
          </p>
        </div>
      </section>

      {/* Switcher Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5DFD3] dark:border-[#28362F] pb-5">
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#F3EFE6] dark:bg-[#1C2722]">
          {SACRED_MONTHS_DATA.map((month) => (
            <button
              key={month.id}
              type="button"
              onClick={() => setActiveMonth(month.id)}
              className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                activeMonth === month.id
                  ? 'bg-[#144535] dark:bg-[#2E7D63] text-white shadow-sm'
                  : 'text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#1B1E1C] dark:hover:text-[#F2EFE9]'
              }`}
            >
              {month.name.replace('شهر ', '')}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setActiveMonth('plan')}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap tabular-nums ${
              activeMonth === 'plan'
                ? 'bg-[#8A6A2F] dark:bg-[#C9A45C] text-white dark:text-[#101714] shadow-sm'
                : 'text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#1B1E1C] dark:hover:text-[#F2EFE9]'
            }`}
          >
            خطة الاستعداد ({donePlanIds.length}/{NINETY_DAY_PREP_PLAN.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() =>
            onPrepareKhutbah(
              activeMonth === 'plan'
                ? 'خطة الاستعداد الإيماني من رجب وشعبان إلى رمضان'
                : selectedData.khutbahSuggestions[0],
              activeMonth === 'plan' ? 'ramadan' : selectedData.id
            )
          }
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C9A45C] hover:bg-[#D5B26E] text-[#101714] text-xs font-semibold transition-colors"
        >
          <Sparkles className="w-4 h-4" />
          إعداد خطبة عن هذا الشهر بالذكاء الاصطناعي
        </button>
      </div>

      {activeMonth === 'plan' ? (
        <section className="space-y-8">
          <div className="rounded-2xl border border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] p-6 sm:p-8 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-serif-ar text-2xl sm:text-3xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
                  خطة الاستعداد الثلاثية (90 يوماً)
                </h2>
                <p className="text-xs sm:text-sm text-[#5C615B] dark:text-[#A9B1A9] mt-1">
                  خطوات عملية متدرجة من التوبة والبذر في رجب، إلى الصيام وصفاء القلب في شعبان، حتى الحصاد والقرآن في رمضان.
                </p>
              </div>
              <div className="text-left shrink-0">
                <div className="text-2xl font-bold text-[#144535] dark:text-[#E2C27D] tabular-nums">
                  {planCompletionPct}%
                </div>
                <div className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9]">نسبة الإنجاز</div>
              </div>
            </div>
            <div className="h-2 rounded-full bg-[#EFEAE0] dark:bg-[#24322B] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-l from-[#C9A45C] to-[#144535] dark:to-[#2E7D63] transition-all duration-500"
                style={{ width: `${planCompletionPct}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {SACRED_MONTHS_DATA.map((month) => {
              const items = NINETY_DAY_PREP_PLAN.filter((p) => p.month === month.id);
              const doneCount = items.filter((p) => donePlanIds.includes(p.id)).length;
              return (
                <div
                  key={month.id}
                  className="rounded-2xl border border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] p-6 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EFEAE0] dark:border-[#24322B]">
                    <div>
                      <p className="text-[11px] text-[#8A6A2F] dark:text-[#C9A45C]">
                        {month.orderLabel.split('·')[1]?.trim() || month.orderLabel}
                      </p>
                      <h3 className="font-serif-ar text-xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
                        {month.name}
                      </h3>
                    </div>
                    <span className="text-xs font-semibold text-[#144535] dark:text-[#84C9AF] tabular-nums">
                      {doneCount}/{items.length}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {items.map((item) => {
                      const checked = donePlanIds.includes(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => togglePlanItem(item.id)}
                          className={`w-full text-right p-3 rounded-xl border flex items-start gap-3 transition-colors ${
                            checked
                              ? 'border-[#144535]/40 dark:border-[#2E7D63] bg-[#144535]/[0.06] dark:bg-[#2E7D63]/18'
                              : 'border-[#EFEAE0] dark:border-[#24322B] hover:bg-[#FAF7F0] dark:hover:bg-[#1C2822]'
                          }`}
                        >
                          {checked ? (
                            <CheckCircle2 className="w-4 h-4 text-[#144535] dark:text-[#84C9AF] shrink-0 mt-0.5" />
                          ) : (
                            <Circle className="w-4 h-4 text-[#8C918B] shrink-0 mt-0.5" />
                          )}
                          <div className="space-y-0.5">
                            <p
                              className={`text-xs sm:text-sm font-semibold ${
                                checked
                                  ? 'line-through text-[#5C615B] dark:text-[#A9B1A9]'
                                  : 'text-[#1B1E1C] dark:text-[#F2EFE9]'
                              }`}
                            >
                              {item.title}
                            </p>
                            <p className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9] leading-relaxed">
                              {item.detail}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        <div className="space-y-10">
          {/* Month Overview + Key Virtues */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 rounded-2xl border border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] p-6 sm:p-8 space-y-4">
              <p className="text-xs font-medium text-[#8A6A2F] dark:text-[#C9A45C]">
                {selectedData.orderLabel}
              </p>
              <h2 className="font-serif-ar text-3xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
                {selectedData.name}
              </h2>
              <p className="text-sm sm:text-base font-medium text-[#144535] dark:text-[#A9C9BC] leading-relaxed">
                {selectedData.tagline}
              </p>
              <p className="text-sm leading-[1.95] text-[#5C615B] dark:text-[#A9B1A9]">
                {selectedData.summary}
              </p>
            </div>

            <div className="lg:col-span-5 rounded-2xl border border-[#E5DFD3] dark:border-[#28362F] bg-[#FAF7F0] dark:bg-[#131C18] p-6 space-y-4">
              <h3 className="font-serif-ar text-xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] inline-flex items-center gap-2">
                <BookOpenCheck className="w-5 h-5 text-[#144535] dark:text-[#C9A45C]" />
                أبرز الفضائل والخصائص
              </h3>
              <ul className="space-y-2.5 text-sm text-[#2B302D] dark:text-[#DCE2DC] leading-relaxed">
                {selectedData.keyVirtues.map((virtue, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#C9A45C] mt-2.5 shrink-0" />
                    <span>{virtue}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Verified Evidences */}
          <section className="space-y-5">
            <div>
              <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] mb-1">
                التوثيق والتخريج العلمي
              </p>
              <h2 className="font-serif-ar text-2xl sm:text-3xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
                الأدلة الصحيحة من الكتاب والسنة وأقوال أهل العلم
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-5">
              {selectedData.evidences.map((ev) => (
                <article
                  key={ev.id}
                  className="rounded-2xl border border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] p-6 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#144535] dark:text-[#84C9AF]">
                      {ev.type === 'quran'
                        ? 'آية قرآنية كريمة'
                        : ev.type === 'hadith'
                          ? 'حديث نبوي شريف'
                          : 'تحقيق علمي موثّق'}
                      {' · '}
                      {ev.grade}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyEvidence(ev.id, ev.text, ev.source, ev.grade)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E5DFD3] dark:border-[#2C3E36] text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#144535] dark:hover:text-[#E2C27D] transition-colors"
                    >
                      {copiedId === ev.id ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          تم النسخ
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          نسخ الدليل
                        </>
                      )}
                    </button>
                  </div>

                  <p
                    className={`${
                      ev.type === 'quran' ? 'font-quran text-2xl sm:text-3xl leading-[2.05]' : 'font-serif-ar text-xl leading-[1.9]'
                    } text-[#1B1E1C] dark:text-[#F2EFE9]`}
                  >
                    {ev.text}
                  </p>

                  <p className="text-xs font-medium text-[#8A6A2F] dark:text-[#C9A45C]">
                    المصدر: {ev.source}
                  </p>
                  <p className="text-sm text-[#5C615B] dark:text-[#A9B1A9] leading-relaxed pt-2 border-t border-[#EFEAE0] dark:border-[#24322B]">
                    {ev.explanation}
                  </p>
                </article>
              ))}
            </div>
          </section>

          {/* Recommended Deeds + Unverified Reports Caution */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-6 rounded-2xl border border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] p-6 space-y-4">
              <h3 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
                الأعمال المشروعة والمستحبة
              </h3>
              <div className="space-y-3">
                {selectedData.recommendedDeeds.map((deed, i) => (
                  <div
                    key={i}
                    className="p-4 rounded-xl bg-[#FAF7F0] dark:bg-[#121B17] border border-[#EFEAE0] dark:border-[#24322B] space-y-1"
                  >
                    <h4 className="text-sm font-bold text-[#144535] dark:text-[#E2C27D]">
                      {deed.title}
                    </h4>
                    <p className="text-xs sm:text-sm text-[#5C615B] dark:text-[#A9B1A9] leading-relaxed">
                      {deed.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 rounded-2xl border border-[#D8C190] dark:border-[#5D4C29] bg-[#FBF7EE] dark:bg-[#1B1912] p-6 space-y-4">
              <h3 className="font-serif-ar text-2xl font-bold text-[#7A5C24] dark:text-[#E4C98B] inline-flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                تنبيهات علمية: روايات لم تثبت
              </h3>
              <div className="space-y-3">
                {selectedData.unverifiedNotes.map((note, i) => (
                  <div
                    key={i}
                    className="p-4 rounded-xl bg-white/80 dark:bg-[#14130F] border border-[#E5D4AE] dark:border-[#443820] space-y-1.5"
                  >
                    <p className="text-sm font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
                      {note.claim}
                    </p>
                    <p className="text-xs sm:text-sm text-[#5C615B] dark:text-[#CFC8B9] leading-relaxed">
                      {note.ruling}
                    </p>
                    <p className="text-[11px] font-medium text-[#8A6A2F] dark:text-[#C9A45C]">
                      المرجع: {note.reference}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Suggested Khutbahs using AI */}
          <section className="rounded-2xl border border-[#E5DFD3] dark:border-[#28362F] bg-[#144535] dark:bg-[#163026] text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <p className="text-xs text-[#E4C98B] inline-flex items-center gap-1.5">
                <ScrollText className="w-3.5 h-3.5" />
                مقترحات خطب جاهزة للإعداد
              </p>
              <h3 className="font-serif-ar text-2xl font-bold">
                حضّر خطبة موثقة عن {selectedData.name} بضغطة واحدة
              </h3>
              <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
                اختر أحد العناوين التالية لينقلك مباشرةً إلى «منبر مشكاة الذكي» ويُعدّ لك خطبة كاملة مخرّجة المصادر وجاهزة للإلقاء أو الطباعة.
              </p>
            </div>
            <div className="flex flex-col gap-2.5 lg:w-[420px] shrink-0">
              {selectedData.khutbahSuggestions.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => onPrepareKhutbah(topic, selectedData.id)}
                  className="text-right px-4 py-3 rounded-xl bg-white/10 hover:bg-white/18 border border-white/15 text-xs sm:text-sm font-medium flex items-center justify-between gap-3 transition-colors"
                >
                  <span>{topic}</span>
                  <Sparkles className="w-4 h-4 text-[#E4C98B] shrink-0" />
                </button>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
