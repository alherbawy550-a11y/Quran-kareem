import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpenCheck,
  Check,
  Copy,
  HelpCircle,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  HAFS_SPECIAL_WORDS,
  MADD_TABLE,
  MAKHARIJ_GROUPS,
  TAJWEED_MASTER_QUIZ,
  TAJWEED_RULES,
  TAJWEED_SECTIONS,
  TajweedSectionId,
  WAQF_MARKS,
} from '../data/tajweedEncyclopedia';
import { normalizeArabicSearch } from '../lib/videoLibrary';

export function dispatchOpenAssistant(question: string, mode: 'ask' | 'verify' = 'ask') {
  window.dispatchEvent(
    new CustomEvent('mishkat-open-assistant', {
      detail: { question, mode },
    })
  );
}

export const TajweedEncyclopedia: React.FC = () => {
  const [section, setSection] = useState<TajweedSectionId>('all');
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});

  const normQuery = useMemo(() => normalizeArabicSearch(query), [query]);

  const filteredRules = useMemo(() => {
    return TAJWEED_RULES.filter((r) => {
      if (section !== 'all' && r.section !== section) return false;
      if (!normQuery) return true;
      const hay = normalizeArabicSearch(
        [
          r.title,
          r.summary,
          r.badge,
          r.letters || '',
          r.details.join(' '),
          r.examples.map((e) => `${e.ayah} ${e.note}`).join(' '),
        ].join(' ')
      );
      return hay.includes(normQuery);
    });
  }, [section, normQuery]);

  const showMakharij =
    (section === 'all' || section === 'makharij') &&
    (!normQuery ||
      normalizeArabicSearch(
        MAKHARIJ_GROUPS.map((g) => `${g.name} ${g.letters} ${g.description} ${g.subPoints.map((s) => s.area + s.letters).join(' ')}`).join(' ')
      ).includes(normQuery));

  const showMaddTable =
    (section === 'all' || section === 'madd') &&
    (!normQuery ||
      normalizeArabicSearch(
        MADD_TABLE.map((m) => `${m.type} ${m.category} ${m.condition} ${m.example}`).join(' ')
      ).includes(normQuery));

  const showWaqfMarks =
    (section === 'all' || section === 'waqf') &&
    (!normQuery ||
      normalizeArabicSearch(
        WAQF_MARKS.map((w) => `${w.symbol} ${w.name} ${w.ruling} ${w.example} ${w.tip}`).join(' ')
      ).includes(normQuery));

  const showHafsWords =
    (section === 'all' || section === 'hafs') &&
    (!normQuery ||
      normalizeArabicSearch(
        HAFS_SPECIAL_WORDS.map((h) => `${h.word} ${h.surahRef} ${h.rule} ${h.howToRead}`).join(' ')
      ).includes(normQuery));

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  };

  const correctQuizCount = TAJWEED_MASTER_QUIZ.filter(
    (q, idx) => quizAnswers[idx] === q.correctIndex
  ).length;
  const answeredQuizCount = Object.keys(quizAnswers).length;

  return (
    <div className="space-y-8">
      {/* Intro Banner */}
      <div className="rounded-2xl border border-[#C9A45C]/45 bg-gradient-to-l from-[#144535] to-[#0D2F23] text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-3xl">
          <p className="text-xs font-medium text-[#E4C98B] inline-flex items-center gap-1.5">
            <BookOpenCheck className="w-4 h-4" />
            موسوعة شاملة وفق رواية حفص عن عاصم · تحفة الأطفال والمقدمة الجزرية
          </p>
          <h2 className="font-serif-ar text-2xl sm:text-4xl font-bold leading-snug">
            موسوعة أحكام القرآن والتجويد الكاملة
          </h2>
          <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
            دليل مرجعي منظّم يجمع كل أبواب التجويد: المخارج الـ17، الصفات، النون والميم واللام والراء، جدول المدود الكامل، القلقلة والنبر، رموز الوقف والابتداء، الروم والإشمام، السكتات والكلمات الخاصة في حفص، واختباراً شاملاً.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            dispatchOpenAssistant('لدي سؤال في أحكام التجويد ومخارج الحروف — اشرح لي بأمثلة قرآنية واضحة.', 'ask')
          }
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#C9A45C] hover:bg-[#D8B46D] text-[#0D2119] text-xs sm:text-sm font-bold shrink-0 transition-colors"
        >
          <Sparkles className="w-4 h-4" />
          اسأل المساعد الذكي في التجويد
        </button>
      </div>

      {/* Search & Section Filter */}
      <div className="space-y-4">
        <div className="relative max-w-xl">
          <Search className="w-4 h-4 text-[#5C615B] dark:text-[#A9B1A9] absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث عن أي حكم: إخفاء، مد لازم، قلقلة، راء، مجراها، وقف..."
            className="w-full pr-10 pl-9 py-2.5 text-sm rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#F2EFE9] focus:outline-none focus:ring-2 focus:ring-[#144535]/30"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="مسح البحث"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5C615B] hover:text-[#1B1E1C] dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {TAJWEED_SECTIONS.map((sec) => {
            const active = section === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setSection(sec.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#144535] border-[#144535] text-white dark:bg-[#2E7D63] dark:border-[#2E7D63]'
                    : 'bg-[#FAF7F0] dark:bg-[#16201B] border-[#E5DFD3] dark:border-[#28362F] text-[#454A45] dark:text-[#C7CEC7] hover:border-[#144535] dark:hover:border-[#C9A45C]'
                }`}
              >
                {sec.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Makharij Al-Huruf (Interactive 5/17 Map) */}
      {showMakharij && (
        <section className="space-y-4">
          <div className="flex items-end justify-between gap-2 border-b border-[#E5DFD3] dark:border-[#28362F] pb-2">
            <h3 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
              مخارج الحروف العامة الخمسة والفرعية السبعة عشر
            </h3>
            <span className="text-xs text-[#8A6A2F] dark:text-[#C9A45C]">مذهب ابن الجزري</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {MAKHARIJ_GROUPS.map((group) => (
              <div
                key={group.id}
                className="rounded-xl border border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-serif-ar text-xl font-bold text-[#144535] dark:text-[#E4C98B]">
                    {group.name}
                  </h4>
                  <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#F3EFE6] dark:bg-[#1F2D27] text-[#5C615B] dark:text-[#A9B1A9] whitespace-nowrap">
                    {group.countLabel}
                  </span>
                </div>
                <p className="text-xs font-bold text-[#8A6A2F] dark:text-[#C9A45C] bg-[#FBF7EE] dark:bg-[#1B1A13] px-3 py-1.5 rounded-lg">
                  {group.letters}
                </p>
                <p className="text-xs text-[#454A45] dark:text-[#C7CEC7] leading-relaxed">
                  {group.description}
                </p>
                <ul className="space-y-1.5 pt-2 border-t border-[#EFEAE0] dark:border-[#26342D] text-[11px] text-[#2B302D] dark:text-[#DCE2DC]">
                  {group.subPoints.map((sp, i) => (
                    <li key={i} className="leading-relaxed">
                      <strong className="text-[#144535] dark:text-[#8FD1C1]">{sp.area}:</strong>{' '}
                      <span className="font-semibold">({sp.letters})</span> — {sp.tip}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Rules Cards Grid */}
      {filteredRules.length > 0 && (
        <section className="space-y-4">
          <h3 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] border-b border-[#E5DFD3] dark:border-[#28362F] pb-2">
            شرح القواعد والأحكام التفصيلية ({filteredRules.length})
          </h3>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {filteredRules.map((rule) => (
              <article
                key={rule.id}
                className="rounded-2xl border border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] p-6 flex flex-col gap-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <span className="inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#144535]/10 text-[#144535] dark:bg-[#2E7D63]/25 dark:text-[#8FD1C1]">
                      {rule.badge}
                    </span>
                    <h4 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] leading-snug">
                      {rule.title}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopy(
                        rule.id,
                        `${rule.title}\n${rule.summary}\n${rule.details.join('\n- ')}`
                      )
                    }
                    title="نسخ الحكم"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5DFD3] dark:border-[#2D3E36] text-[11px] text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#144535]"
                  >
                    {copiedId === rule.id ? <Check className="w-3.5 h-3.5 text-[#144535]" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedId === rule.id ? 'تم النسخ' : 'نسخ'}
                  </button>
                </div>

                {(rule.letters || rule.duration) && (
                  <div className="flex flex-wrap gap-2 text-xs">
                    {rule.letters && (
                      <span className="px-3 py-1 rounded-lg bg-[#FBF7EE] dark:bg-[#1D1B13] border border-[#E8D7B0] dark:border-[#4F4226] text-[#7A5C24] dark:text-[#E4C98B] font-medium">
                        الحروف: {rule.letters}
                      </span>
                    )}
                    {rule.duration && (
                      <span className="px-3 py-1 rounded-lg bg-[#EFF6F2] dark:bg-[#13241D] text-[#144535] dark:text-[#8FD1C1] font-medium">
                        المقدار: {rule.duration}
                      </span>
                    )}
                  </div>
                )}

                <p className="text-sm text-[#454A45] dark:text-[#C7CEC7] leading-relaxed">
                  {rule.summary}
                </p>

                <ul className="space-y-1.5 text-xs sm:text-[13px] leading-relaxed text-[#2B302D] dark:text-[#DCE2DC] list-disc pr-5">
                  {rule.details.map((d, idx) => (
                    <li key={idx}>{d}</li>
                  ))}
                </ul>

                {rule.examples.length > 0 && (
                  <div className="space-y-2 pt-2">
                    {rule.examples.map((ex, i) => (
                      <div
                        key={i}
                        className="rounded-xl bg-[#F3EFE6]/75 dark:bg-[#111A16] border-r-4 border-[#C9A45C] px-4 py-2.5"
                      >
                        <p className="font-quran text-lg sm:text-xl text-[#144535] dark:text-[#E4C98B]">
                          ﴿{ex.ayah}﴾
                          {ex.surahRef && (
                            <span className="font-sans text-[10px] text-[#5C615B] dark:text-[#A9B1A9] mr-2">
                              [{ex.surahRef}]
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-[#454A45] dark:text-[#C7CEC7] mt-0.5">
                          {ex.note}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {rule.commonMistake && (
                  <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 px-3.5 py-2.5 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      <strong>خطأ شائع يُحذر منه:</strong> {rule.commonMistake}
                    </span>
                  </div>
                )}

                <div className="pt-2 mt-auto border-t border-[#EFEAE0] dark:border-[#24322B] flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      dispatchOpenAssistant(
                        `اشرح لي حكم «${rule.title}» بأمثلة إضافية مبسطة من القرآن الكريم وكيف أتدرب عليه.`,
                        'ask'
                      )
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#144535] dark:text-[#C9A45C] hover:underline"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    اطلب أمثلة إضافية من المساعد الذكي
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Full Madd Comparison Table */}
      {showMaddTable && (
        <section className="space-y-4">
          <h3 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] border-b border-[#E5DFD3] dark:border-[#28362F] pb-2">
            الجدول الشامل لجميع أنواع المدود ومقاديرها ({MADD_TABLE.length} نوعاً)
          </h3>
          <div className="overflow-x-auto rounded-2xl border border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C]">
            <table className="w-full text-right text-xs sm:text-sm">
              <thead className="bg-[#FAF7F0] dark:bg-[#111A16] border-b border-[#E5DFD3] dark:border-[#28362F] text-[#5C615B] dark:text-[#A9B1A9]">
                <tr>
                  <th className="py-3 px-4 font-semibold">نوع المد</th>
                  <th className="py-3 px-4 font-semibold">القسم</th>
                  <th className="py-3 px-4 font-semibold">المقدار</th>
                  <th className="py-3 px-4 font-semibold">السبب / الضابط</th>
                  <th className="py-3 px-4 font-semibold">مثال قرآني</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEAE0] dark:divide-[#24322B]">
                {MADD_TABLE.map((row) => (
                  <tr key={row.type} className="hover:bg-[#FBF9F4] dark:hover:bg-[#1B2621]">
                    <td className="py-3 px-4 font-bold text-[#1B1E1C] dark:text-[#F2EFE9] whitespace-nowrap">
                      {row.type}
                    </td>
                    <td className="py-3 px-4 text-[#5C615B] dark:text-[#A9B1A9] whitespace-nowrap">
                      {row.category}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#144535]/10 text-[#144535] dark:bg-[#2E7D63]/25 dark:text-[#8FD1C1] text-xs font-semibold">
                        {row.counts}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-[#454A45] dark:text-[#C7CEC7] min-w-[200px]">
                      {row.condition}
                    </td>
                    <td className="py-3 px-4 font-quran text-base text-[#144535] dark:text-[#E4C98B] whitespace-nowrap">
                      {row.example}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Mushaf Pause Marks */}
      {showWaqfMarks && (
        <section className="space-y-4">
          <h3 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] border-b border-[#E5DFD3] dark:border-[#28362F] pb-2">
            رموز وعلامات الوقف في المصحف الشريف
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {WAQF_MARKS.map((mark) => (
              <div
                key={mark.symbol}
                className="rounded-xl border border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] p-5 space-y-2.5"
              >
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center justify-center min-w-[44px] h-11 px-2 rounded-xl bg-[#144535] dark:bg-[#C9A45C] text-white dark:text-[#0D2119] font-serif-ar text-xl font-bold">
                    {mark.symbol}
                  </span>
                  <div>
                    <h4 className="font-bold text-sm text-[#1B1E1C] dark:text-[#F2EFE9]">
                      {mark.name}
                    </h4>
                    <p className="text-[11px] text-[#8A6A2F] dark:text-[#E4C98B]">{mark.ruling}</p>
                  </div>
                </div>
                <p className="font-quran text-base leading-relaxed text-[#144535] dark:text-[#96C7B5] bg-[#FAF7F0] dark:bg-[#111A16] rounded-lg px-3 py-2">
                  {mark.example}
                </p>
                <p className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9]">{mark.tip}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Hafs Special Words */}
      {showHafsWords && (
        <section className="space-y-4">
          <h3 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] border-b border-[#E5DFD3] dark:border-[#28362F] pb-2">
            الكلمات والمواضع الخاصة برواية حفص عن عاصم
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {HAFS_SPECIAL_WORDS.map((item) => (
              <div
                key={item.word}
                className="rounded-xl border border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] p-5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-quran text-xl text-[#144535] dark:text-[#E4C98B]">
                    ﴿{item.word}﴾
                  </span>
                  <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#F3EFE6] dark:bg-[#1F2D27] text-[#5C615B] dark:text-[#A9B1A9]">
                    {item.surahRef}
                  </span>
                </div>
                <p className="text-xs font-bold text-[#8A6A2F] dark:text-[#C9A45C]">{item.rule}</p>
                <p className="text-xs text-[#454A45] dark:text-[#C7CEC7] leading-relaxed">
                  {item.howToRead}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {!showMakharij &&
        !showMaddTable &&
        !showWaqfMarks &&
        !showHafsWords &&
        filteredRules.length === 0 && (
          <div className="rounded-2xl border border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] p-10 text-center space-y-3">
            <p className="text-sm text-[#5C615B] dark:text-[#A9B1A9]">
              لم يُعثر على حكم مطابق لبحثك «{query}».
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setSection('all');
                }}
                className="px-4 py-2 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] text-xs font-medium"
              >
                عرض جميع الأحكام
              </button>
              <button
                type="button"
                onClick={() => dispatchOpenAssistant(`ما حكم التجويد في: ${query}؟`, 'ask')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#144535] text-white text-xs font-semibold"
              >
                <Sparkles className="w-3.5 h-3.5" />
                اسأل المساعد الذكي عنه
              </button>
            </div>
          </div>
        )}

      {/* Comprehensive Interactive Tajweed Quiz */}
      <section className="rounded-2xl border border-[#C9A45C]/45 bg-[#FEFDF9] dark:bg-[#151F1A] p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h3 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] inline-flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-[#144535] dark:text-[#C9A45C]" />
              اختبار إتقان أحكام التجويد الشامل
            </h3>
            <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">
              اختبر معلوماتك في المخارج والمدود والوقف ورواية حفص مع تصحيح فوري وشرح.
            </p>
          </div>
          {answeredQuizCount > 0 && (
            <div className="flex items-center gap-3 text-xs font-semibold">
              <span className="px-3 py-1 rounded-full bg-[#144535] text-white tabular-nums">
                النتيجة: {correctQuizCount} / {TAJWEED_MASTER_QUIZ.length}
              </span>
              <button
                type="button"
                onClick={() => setQuizAnswers({})}
                className="text-[#8A6A2F] dark:text-[#E4C98B] hover:underline"
              >
                إعادة الاختبار
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {TAJWEED_MASTER_QUIZ.map((q, qIdx) => {
            const picked = quizAnswers[qIdx];
            const answered = picked !== undefined;
            const isCorrect = picked === q.correctIndex;
            return (
              <div
                key={qIdx}
                className="rounded-xl border border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] p-4 space-y-3"
              >
                <p className="text-xs sm:text-sm font-semibold text-[#1B1E1C] dark:text-[#F2EFE9]">
                  {qIdx + 1}. {q.question}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {q.options.map((opt, oIdx) => {
                    let cls =
                      'border-[#D8D0C1] dark:border-[#2F4038] bg-[#FAF7F0] dark:bg-[#121B17] text-[#1B1E1C] dark:text-[#F2EFE9] hover:border-[#144535]';
                    if (answered && oIdx === q.correctIndex) {
                      cls = 'border-[#144535] bg-[#144535] text-white dark:bg-[#2E7D63] dark:border-[#2E7D63]';
                    } else if (answered && picked === oIdx && oIdx !== q.correctIndex) {
                      cls = 'border-red-600 bg-red-50 text-red-900 dark:bg-red-950/50 dark:text-red-200';
                    }
                    return (
                      <button
                        key={oIdx}
                        type="button"
                        onClick={() => setQuizAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))}
                        className={`text-right px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${cls}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {answered && (
                  <p
                    className={`text-[11px] leading-relaxed ${
                      isCorrect
                        ? 'text-[#144535] dark:text-[#8FD1C1]'
                        : 'text-red-700 dark:text-red-300'
                    }`}
                  >
                    {isCorrect ? 'إجابة صحيحة: ' : 'التوضيح: '}
                    {q.explanation}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
