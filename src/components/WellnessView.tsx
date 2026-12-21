import React, { useState } from 'react';
import { CheckCircle2, Circle } from 'lucide-react';
import { DAILY_HABITS, PROPHETIC_DRINKS } from '../data/content';
import { FEATURED_IMAGE_PATHS } from '../lib/quranApi';
import { useAuth } from '../contexts/AuthContext';
import { SafeImage } from './SafeImage';

const DRINK_FILTERS = ['الكل', 'مشروب دافئ', 'منقوع طبيعي', 'غذاء ومشروب قرآني'] as const;

export const WellnessView: React.FC = () => {
  const { user, todayHabits, toggleDailyHabit } = useAuth();
  const [filter, setFilter] = useState<(typeof DRINK_FILTERS)[number]>('الكل');

  const drinks =
    filter === 'الكل'
      ? PROPHETIC_DRINKS
      : PROPHETIC_DRINKS.filter((d) => d.category === filter);

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-10 pb-28 space-y-14">
      {/* Intro Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch border-b border-[#E5DFD3] dark:border-[#28362F] pb-12">
        <div className="lg:col-span-6 flex flex-col justify-center">
          <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] mb-2">
            الصحة · الهدي الغذائي · الرقية الشرعية
          </p>
          <h1 className="font-serif-ar text-3xl sm:text-4xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] leading-snug mb-4">
            زاد الصحة والمشروبات القرآنية والنبوية
          </h1>
          <p className="text-sm sm:text-base leading-[1.9] text-[#5C615B] dark:text-[#A9B1A9] mb-5">
            تجمع هذه الصفحة بين روتين السكينة اليومي والوصفات الطبيعية المستلهمة من القرآن والسنة كالعسل، والزنجبيل، والحبة السوداء، ومنقوع التمر، والتين والزيتون، مع التأكيد على مبدأ الاعتدال والتوازن.
          </p>
          <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">
            تنبيه: المعلومات هنا إرشادية غذائية وتراثية داعمة للعافية العامة ولا تغني عن استشارة الطبيب المختص.
          </p>
        </div>
        <div className="lg:col-span-6">
          <div className="overflow-hidden rounded-2xl border border-[#E5DFD3] dark:border-[#28362F] h-full min-h-[260px]">
            <SafeImage
              src={FEATURED_IMAGE_PATHS.propheticInfusions}
              alt="مشروب الزنجبيل الدافئ مع عسل طبيعي وتمر وتين وحبة البركة"
              fallbackTitle="زاد الصحة والمشروبات النبوية"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Daily Habits Checklist */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="font-serif-ar text-2xl sm:text-3xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
              جدول عادات اليوم
            </h2>
            <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mt-1">
              {user
                ? 'تُحفظ عاداتك اليومية تلقائياً في حسابك.'
                : 'سجّل الدخول لحفظ سجل عاداتك اليومي.'}
            </p>
          </div>
          <span className="text-sm font-semibold text-[#144535] dark:text-[#C9A45C] tabular-nums">
            {todayHabits.length} من {DAILY_HABITS.length} مكتمل اليوم
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {DAILY_HABITS.map((habit) => {
            const done = todayHabits.includes(habit.id);
            return (
              <button
                key={habit.id}
                type="button"
                onClick={() => void toggleDailyHabit(habit.id)}
                className={`flex items-start gap-3 p-4 rounded-xl border text-right transition-colors ${
                  done
                    ? 'border-[#144535] bg-[#144535]/8 dark:border-[#2E7D63] dark:bg-[#2E7D63]/20'
                    : 'border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]'
                }`}
              >
                <span className="mt-0.5 shrink-0 text-[#144535] dark:text-[#C9A45C]">
                  {done ? <CheckCircle2 className="w-5 h-5" /> : <Circle className="w-5 h-5 opacity-55" />}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#1B1E1C] dark:text-[#F2EFE9]">
                    {habit.title}
                  </div>
                  <div className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mt-0.5">
                    {habit.category} · {habit.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Drinks & Infusions Grid */}
      <section className="space-y-6 pt-6 border-t border-[#E5DFD3] dark:border-[#28362F]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h2 className="font-serif-ar text-2xl sm:text-3xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
            المشروبات والمنقوعات الطبيعية
          </h2>
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#F3EFE6] dark:bg-[#1C2722]">
            {DRINK_FILTERS.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(cat)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  filter === cat
                    ? 'bg-white dark:bg-[#144535] text-[#1B1E1C] dark:text-white shadow-sm'
                    : 'text-[#5C615B] dark:text-[#A9B1A9]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {drinks.map((drink) => (
            <article
              key={drink.id}
              className="border border-[#E5DFD3] dark:border-[#28362F] rounded-xl bg-white dark:bg-[#17211C] p-6 space-y-4"
            >
              <div>
                <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] mb-1">
                  {drink.category} · {drink.timing}
                </p>
                <h3 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
                  {drink.name}
                </h3>
                <p className="text-xs text-[#144535] dark:text-[#96C7B5] mt-1 font-medium">
                  {drink.reference}
                </p>
              </div>

              <p className="text-sm leading-relaxed text-[#5C615B] dark:text-[#A9B1A9]">
                {drink.summary}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#E5DFD3]/70 dark:border-[#28362F]/70 text-xs">
                <div>
                  <h4 className="font-semibold text-[#1B1E1C] dark:text-[#F2EFE9] mb-2">المكونات</h4>
                  <ul className="space-y-1.5 text-[#5C615B] dark:text-[#A9B1A9] list-disc pr-4">
                    {drink.ingredients.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold text-[#1B1E1C] dark:text-[#F2EFE9] mb-2">طريقة التحضير</h4>
                  <ol className="space-y-1.5 text-[#5C615B] dark:text-[#A9B1A9] list-decimal pr-4">
                    {drink.preparation.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </div>
              </div>

              <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] pt-3 border-t border-[#E5DFD3]/70 dark:border-[#28362F]/70">
                ملاحظة: {drink.note}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Brief Ruqyah & Serenity Section */}
      <section className="pt-8 border-t border-[#E5DFD3] dark:border-[#28362F]">
        <div className="max-w-3xl space-y-5">
          <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C]">شفاء الصدور</p>
          <h2 className="font-serif-ar text-2xl sm:text-3xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
            من أدعية الرقية والسكينة الثابتة
          </h2>
          <div className="divide-y divide-[#E5DFD3] dark:divide-[#28362F] border-y border-[#E5DFD3] dark:border-[#28362F]">
            {[
              {
                text: 'اللَّهُمَّ رَبَّ النَّاسِ، أَذْهِبِ الْبَاسَ، اشْفِهِ وَأَنْتَ الشَّافِي، لَا شِفَاءَ إِلَّا شِفَاؤُكَ، شِفَاءً لَا يُغَادِرُ سَقَمًا.',
                meta: 'متفق عليه · ثلاث مرات',
              },
              {
                text: 'بِسْمِ اللَّهِ (ثلاثاً)، أَعُوذُ بِاللَّهِ وَقُدْرَتِهِ مِنْ شَرِّ مَا أَجِدُ وَأُحَاذِرُ (سبع مرات).',
                meta: 'صحيح مسلم · يُقال عند موضع الألم',
              },
              {
                text: '﴿وَنُنَزِّلُ مِنَ الْقُرْآنِ مَا هُوَ شِفَاءٌ وَرَحْمَةٌ لِّلْمُؤْمِنِينَ﴾',
                meta: 'سورة الإسراء · الآية 82',
              },
            ].map((item, idx) => (
              <div key={idx} className="py-5">
                <p className="font-quran text-xl sm:text-2xl text-[#1B1E1C] dark:text-[#F2EFE9] leading-[2.2]">
                  {item.text}
                </p>
                <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mt-2">{item.meta}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
