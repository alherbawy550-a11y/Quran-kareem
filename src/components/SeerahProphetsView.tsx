import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Download,
  GraduationCap,
  Heart,
  History,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  ScrollText,
  Search,
  Share2,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ENCYCLOPEDIA_QUIZ,
  SEERAH_BATTLES,
  SEERAH_CHAPTERS,
  SEERAH_ERA_LABELS,
  SHAMAIL_ENTRIES,
  type QuranVerseRef,
  type SeerahEra,
} from '../data/seerahData';
import {
  PROPHETS_DATA,
  PROPHET_GROUP_LABELS,
  type ProphetGroup,
} from '../data/prophetsData';
import {
  RIGHTEOUS_DATA,
  RIGHTEOUS_GROUP_LABELS,
  type RighteousGroup,
} from '../data/righteousData';
import {
  COMPANIONS_FIQH_QUIZ,
  FIQH_CATEGORY_LABELS,
  FIQH_EDUCATIONAL_LESSONS,
  MOTHERS_OF_BELIEVERS,
  TEN_PROMISED_PARADISE,
  type FiqhCategory,
} from '../data/companionsFiqhData';
import type { MishkatShareTarget } from '../lib/shareHelper';

const ALL_QUIZ_QUESTIONS = [...ENCYCLOPEDIA_QUIZ, ...COMPANIONS_FIQH_QUIZ];

export type SeerahSubTab =
  | 'seerah'
  | 'prophets'
  | 'promised'
  | 'mothers'
  | 'righteous'
  | 'battles'
  | 'fiqh'
  | 'shamail'
  | 'quiz';

interface SeerahProphetsViewProps {
  initialSubTab?: SeerahSubTab;
  onOpenSurah: (surahNumber: number, ayahNumber?: number) => void;
  onShare: (target: MishkatShareTarget) => void;
}

const PROGRESS_STORAGE_KEY = 'mishkat_seerah_progress_v1';
const BOOKMARKS_STORAGE_KEY = 'mishkat_seerah_bookmarks_v1';
const QUIZ_BEST_STORAGE_KEY = 'mishkat_seerah_quiz_best_v1';

function normalizeArabic(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[إأآا]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .trim();
}

function loadStringArray(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveStringArray(key: string, value: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota failures
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const SeerahProphetsView: React.FC<SeerahProphetsViewProps> = ({
  initialSubTab,
  onOpenSurah,
  onShare,
}) => {
  const [subTab, setSubTab] = useState<SeerahSubTab>(initialSubTab || 'seerah');
  const [searchQuery, setSearchQuery] = useState('');
  const [seerahEra, setSeerahEra] = useState<'all' | SeerahEra>('all');
  const [prophetGroup, setProphetGroup] = useState<'all' | ProphetGroup>('all');
  const [righteousGroup, setRighteousGroup] = useState<'all' | RighteousGroup>('all');
  const [fiqhCategory, setFiqhCategory] = useState<'all' | FiqhCategory>('all');
  const [shamailFilter, setShamailFilter] = useState<'all' | 'physical' | 'character' | 'household' | 'miracles'>('all');
  const [bookmarksOnly, setBookmarksOnly] = useState(false);

  const [selectedId, setSelectedId] = useState<string>(SEERAH_CHAPTERS[0].id);
  const [mobileReaderOpen, setMobileReaderOpen] = useState(false);
  const [fontScale, setFontScale] = useState<number>(18);
  const [toast, setToast] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const [readIds, setReadIds] = useState<string[]>(() => loadStringArray(PROGRESS_STORAGE_KEY));
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>(() => loadStringArray(BOOKMARKS_STORAGE_KEY));

  // Quiz state
  const [quizCategory, setQuizCategory] = useState<'all' | 'seerah' | 'prophets' | 'battles' | 'righteous'>('all');
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);
  const [quizBest, setQuizBest] = useState<number>(() => {
    try {
      const v = Number(localStorage.getItem(QUIZ_BEST_STORAGE_KEY));
      return Number.isFinite(v) && v >= 0 ? v : 0;
    } catch {
      return 0;
    }
  });

  const readerTopRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialSubTab) {
      setSubTab(initialSubTab);
      if (initialSubTab === 'seerah') setSelectedId(SEERAH_CHAPTERS[0].id);
      if (initialSubTab === 'prophets') setSelectedId(PROPHETS_DATA[0].id);
      if (initialSubTab === 'promised') setSelectedId(TEN_PROMISED_PARADISE[0].id);
      if (initialSubTab === 'mothers') setSelectedId(MOTHERS_OF_BELIEVERS[0].id);
      if (initialSubTab === 'righteous') setSelectedId(RIGHTEOUS_DATA[0].id);
      if (initialSubTab === 'battles') setSelectedId(SEERAH_BATTLES[0].id);
      if (initialSubTab === 'fiqh') setSelectedId(FIQH_EDUCATIONAL_LESSONS[0].id);
      setMobileReaderOpen(false);
    }
  }, [initialSubTab]);

  useEffect(() => {
    saveStringArray(PROGRESS_STORAGE_KEY, readIds);
  }, [readIds]);

  useEffect(() => {
    saveStringArray(BOOKMARKS_STORAGE_KEY, bookmarkedIds);
  }, [bookmarkedIds]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  const stopSpeech = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
  };

  const toggleReadAloud = (id: string, text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      showToast('المتصفح الحالي لا يدعم القراءة الصوتية.');
      return;
    }
    if (speakingId === id) {
      stopSpeech();
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ar-SA';
    utterance.rate = 0.96;
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(id);
    window.speechSynthesis.speak(utterance);
  };

  const totalReadableCount =
    SEERAH_CHAPTERS.length +
    PROPHETS_DATA.length +
    TEN_PROMISED_PARADISE.length +
    MOTHERS_OF_BELIEVERS.length +
    RIGHTEOUS_DATA.length +
    SEERAH_BATTLES.length +
    FIQH_EDUCATIONAL_LESSONS.length;
  const completedCount = useMemo(() => {
    const validSet = new Set([
      ...SEERAH_CHAPTERS.map((c) => c.id),
      ...PROPHETS_DATA.map((p) => p.id),
      ...TEN_PROMISED_PARADISE.map((c) => c.id),
      ...MOTHERS_OF_BELIEVERS.map((m) => m.id),
      ...RIGHTEOUS_DATA.map((r) => r.id),
      ...SEERAH_BATTLES.map((b) => b.id),
      ...FIQH_EDUCATIONAL_LESSONS.map((f) => f.id),
    ]);
    return readIds.filter((id) => validSet.has(id)).length;
  }, [readIds]);
  const progressPct = totalReadableCount > 0 ? Math.round((completedCount / totalReadableCount) * 100) : 0;

  const toggleRead = (id: string) => {
    setReadIds((prev) => {
      const exists = prev.includes(id);
      if (exists) return prev.filter((x) => x !== id);
      showToast('أُضيف إلى سجل قراءتك.');
      return [...prev, id];
    });
  };

  const toggleBookmark = (id: string) => {
    setBookmarkedIds((prev) => {
      const exists = prev.includes(id);
      if (exists) {
        showToast('أُزيل من المحفوظات.');
        return prev.filter((x) => x !== id);
      }
      showToast('حُفظت القصة في المفضلة.');
      return [...prev, id];
    });
  };

  const normalizedQuery = useMemo(() => normalizeArabic(searchQuery), [searchQuery]);

  const filteredSeerah = useMemo(() => {
    return SEERAH_CHAPTERS.filter((ch) => {
      if (seerahEra !== 'all' && ch.era !== seerahEra) return false;
      if (bookmarksOnly && !bookmarkedIds.includes(ch.id)) return false;
      if (!normalizedQuery) return true;
      const hay = normalizeArabic(
        `${ch.title} ${ch.subtitle} ${ch.summary} ${ch.yearLabel} ${ch.location} ${ch.paragraphs.join(' ')}`
      );
      return hay.includes(normalizedQuery);
    });
  }, [seerahEra, bookmarksOnly, bookmarkedIds, normalizedQuery]);

  const filteredProphets = useMemo(() => {
    return PROPHETS_DATA.filter((p) => {
      if (prophetGroup !== 'all' && p.group !== prophetGroup) return false;
      if (bookmarksOnly && !bookmarkedIds.includes(p.id)) return false;
      if (!normalizedQuery) return true;
      const hay = normalizeArabic(
        `${p.name} ${p.title} ${p.summary} ${p.peopleAndPlace} ${p.lineage} ${p.paragraphs.join(' ')}`
      );
      return hay.includes(normalizedQuery);
    });
  }, [prophetGroup, bookmarksOnly, bookmarkedIds, normalizedQuery]);

  const filteredRighteous = useMemo(() => {
    return RIGHTEOUS_DATA.filter((r) => {
      if (righteousGroup !== 'all' && r.group !== righteousGroup) return false;
      if (bookmarksOnly && !bookmarkedIds.includes(r.id)) return false;
      if (!normalizedQuery) return true;
      const hay = normalizeArabic(
        `${r.name} ${r.subtitle} ${r.summary} ${r.eraAndPlace} ${r.paragraphs.join(' ')}`
      );
      return hay.includes(normalizedQuery);
    });
  }, [righteousGroup, bookmarksOnly, bookmarkedIds, normalizedQuery]);

  const filteredBattles = useMemo(() => {
    return SEERAH_BATTLES.filter((b) => {
      if (bookmarksOnly && !bookmarkedIds.includes(b.id)) return false;
      if (!normalizedQuery) return true;
      const hay = normalizeArabic(
        `${b.title} ${b.location} ${b.yearLabel} ${b.summary} ${b.paragraphs.join(' ')}`
      );
      return hay.includes(normalizedQuery);
    });
  }, [bookmarksOnly, bookmarkedIds, normalizedQuery]);

  const filteredShamail = useMemo(() => {
    return SHAMAIL_ENTRIES.filter((item) => {
      if (shamailFilter !== 'all' && item.category !== shamailFilter) return false;
      if (!normalizedQuery) return true;
      const hay = normalizeArabic(
        `${item.title} ${item.summary} ${item.details.join(' ')} ${item.source}`
      );
      return hay.includes(normalizedQuery);
    });
  }, [shamailFilter, normalizedQuery]);

  const filteredPromised = useMemo(() => {
    return TEN_PROMISED_PARADISE.filter((c) => {
      if (bookmarksOnly && !bookmarkedIds.includes(c.id)) return false;
      if (!normalizedQuery) return true;
      const hay = normalizeArabic(
        `${c.name} ${c.title} ${c.lineage} ${c.summary} ${c.virtues.join(' ')} ${c.paragraphs.join(' ')}`
      );
      return hay.includes(normalizedQuery);
    });
  }, [bookmarksOnly, bookmarkedIds, normalizedQuery]);

  const filteredMothers = useMemo(() => {
    return MOTHERS_OF_BELIEVERS.filter((m) => {
      if (bookmarksOnly && !bookmarkedIds.includes(m.id)) return false;
      if (!normalizedQuery) return true;
      const hay = normalizeArabic(
        `${m.name} ${m.title} ${m.lineage} ${m.wisdomOfMarriage} ${m.summary} ${m.paragraphs.join(' ')}`
      );
      return hay.includes(normalizedQuery);
    });
  }, [bookmarksOnly, bookmarkedIds, normalizedQuery]);

  const filteredFiqh = useMemo(() => {
    return FIQH_EDUCATIONAL_LESSONS.filter((f) => {
      if (fiqhCategory !== 'all' && f.category !== fiqhCategory) return false;
      if (bookmarksOnly && !bookmarkedIds.includes(f.id)) return false;
      if (!normalizedQuery) return true;
      const hay = normalizeArabic(
        `${f.title} ${f.subtitle} ${f.categoryLabel} ${f.rulingSummary} ${f.summary} ${f.paragraphs.join(' ')}`
      );
      return hay.includes(normalizedQuery);
    });
  }, [fiqhCategory, bookmarksOnly, bookmarkedIds, normalizedQuery]);

  const quizQuestions = useMemo(() => {
    if (quizCategory === 'all') return ALL_QUIZ_QUESTIONS;
    return ALL_QUIZ_QUESTIONS.filter((q) => q.category === quizCategory);
  }, [quizCategory]);

  const handleSelectTab = (tab: SeerahSubTab) => {
    stopSpeech();
    setSubTab(tab);
    setBookmarksOnly(false);
    setMobileReaderOpen(false);
    if (tab === 'seerah') setSelectedId(filteredSeerah[0]?.id || SEERAH_CHAPTERS[0].id);
    if (tab === 'prophets') setSelectedId(filteredProphets[0]?.id || PROPHETS_DATA[0].id);
    if (tab === 'promised') setSelectedId(filteredPromised[0]?.id || TEN_PROMISED_PARADISE[0].id);
    if (tab === 'mothers') setSelectedId(filteredMothers[0]?.id || MOTHERS_OF_BELIEVERS[0].id);
    if (tab === 'righteous') setSelectedId(filteredRighteous[0]?.id || RIGHTEOUS_DATA[0].id);
    if (tab === 'battles') setSelectedId(filteredBattles[0]?.id || SEERAH_BATTLES[0].id);
    if (tab === 'fiqh') setSelectedId(filteredFiqh[0]?.id || FIQH_EDUCATIONAL_LESSONS[0].id);
  };

  const openItem = (id: string) => {
    stopSpeech();
    setSelectedId(id);
    setMobileReaderOpen(true);
    setTimeout(() => {
      readerTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const copyFormatted = async (title: string, subtitle: string, paragraphs: string[], lessons: string[], footer: string) => {
    const body = [
      `✦ ${title}`,
      subtitle,
      '',
      ...paragraphs,
      '',
      '— الدروس والعبر:',
      ...lessons.map((l) => `• ${l}`),
      '',
      footer,
      'منصة مشكاة للقرآن الكريم',
    ].join('\n');
    try {
      await navigator.clipboard.writeText(body);
      showToast('تم نسخ القصة كاملةً بنجاح.');
    } catch {
      showToast('تعذّر النسخ التلقائي.');
    }
  };

  const downloadBookletHtml = (
    title: string,
    subtitle: string,
    metaLine: string,
    paragraphs: string[],
    highlightsTitle: string,
    highlights: string[],
    lessons: string[],
    sources: string[],
    quranRefs: QuranVerseRef[]
  ) => {
    const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(title)} — منصة مشكاة</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap');
  * { box-sizing: border-box; }
  body { margin: 0; padding: 36px 20px; background: #F7F4EE; color: #1C1917; font-family: 'IBM Plex Sans Arabic', Tahoma, sans-serif; line-height: 2; }
  .sheet { position: relative; max-width: 780px; margin: 0 auto; background: #FFFFFF; border: 1px solid #DDD6C8; border-radius: 16px; padding: 48px 44px; overflow: hidden; }
  .watermark { position: fixed; top: 50%; left: 50%; transform: translate(-50%,-50%) rotate(-24deg); font-family: 'Amiri', serif; font-size: 96px; color: rgba(15,82,63,0.045); pointer-events: none; white-space: nowrap; }
  .kicker { font-size: 13px; color: #8A6216; letter-spacing: .04em; font-weight: 600; margin-bottom: 8px; }
  h1 { font-family: 'Amiri', serif; font-size: 36px; line-height: 1.35; margin: 0 0 8px; color: #0E3B2E; }
  .subtitle { font-size: 17px; color: #57534E; margin: 0 0 18px; }
  .meta { font-size: 13px; color: #78716C; padding: 12px 0; border-top: 1px solid #E7E2D7; border-bottom: 1px solid #E7E2D7; margin-bottom: 28px; }
  p { font-size: 18px; margin: 0 0 18px; text-align: justify; }
  h2 { font-family: 'Amiri', serif; font-size: 24px; color: #0E3B2E; margin: 28px 0 12px; padding-bottom: 6px; border-bottom: 1px solid #E7E2D7; }
  ul { padding-right: 22px; margin: 0 0 18px; }
  li { font-size: 16.5px; margin-bottom: 8px; }
  .verse { background: #F7F4EE; border: 1px solid #E5DEC9; border-radius: 10px; padding: 14px 18px; margin-bottom: 12px; font-family: 'Amiri', serif; font-size: 21px; color: #0D3328; }
  .verse small { display: block; font-family: 'IBM Plex Sans Arabic', sans-serif; font-size: 12px; color: #78716C; margin-top: 4px; }
  .footer { margin-top: 32px; padding-top: 16px; border-top: 1px solid #E7E2D7; font-size: 13px; color: #78716C; display: flex; justify-content: space-between; }
  @media print { body { background: #fff; padding: 0; } .sheet { border: none; padding: 20px; } }
</style>
</head>
<body>
<div class="watermark">منصة مشكاة</div>
<article class="sheet">
  <div class="kicker">موسوعة مشكاة · السيرة النبوية وقصص الأنبياء والصالحين</div>
  <h1>${escapeHtml(title)}</h1>
  <div class="subtitle">${escapeHtml(subtitle)}</div>
  <div class="meta">${escapeHtml(metaLine)}</div>
  ${paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('\n')}
  ${
    quranRefs.length > 0
      ? `<h2>الشواهد القرآنية</h2>${quranRefs
          .map(
            (q) =>
              `<div class="verse">﴿ ${escapeHtml(q.text)} ﴾<small>سورة ${escapeHtml(q.surahName)} · ${escapeHtml(q.label)}</small></div>`
          )
          .join('')}`
      : ''
  }
  ${
    highlights.length > 0
      ? `<h2>${escapeHtml(highlightsTitle)}</h2><ul>${highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}</ul>`
      : ''
  }
  <h2>الدروس والعبر</h2>
  <ul>${lessons.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>
  <div class="footer">
    <span>المصادر: ${escapeHtml(sources.join(' · '))}</span>
    <span>منصة مشكاة للقرآن الكريم</span>
  </div>
</article>
</body>
</html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mishkat-${encodeURIComponent(title).slice(0, 32)}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('تم تنزيل نسخة قابلة للطباعة بعلامة مشكاة.');
  };

  // Resolve active reading item for structured two-column sections
  const activeSeerah =
    filteredSeerah.find((c) => c.id === selectedId) ||
    SEERAH_CHAPTERS.find((c) => c.id === selectedId) ||
    filteredSeerah[0] ||
    SEERAH_CHAPTERS[0];

  const activeProphet =
    filteredProphets.find((p) => p.id === selectedId) ||
    PROPHETS_DATA.find((p) => p.id === selectedId) ||
    filteredProphets[0] ||
    PROPHETS_DATA[0];

  const activeRighteous =
    filteredRighteous.find((r) => r.id === selectedId) ||
    RIGHTEOUS_DATA.find((r) => r.id === selectedId) ||
    filteredRighteous[0] ||
    RIGHTEOUS_DATA[0];

  const activeBattle =
    filteredBattles.find((b) => b.id === selectedId) ||
    SEERAH_BATTLES.find((b) => b.id === selectedId) ||
    filteredBattles[0] ||
    SEERAH_BATTLES[0];

  const activePromised =
    filteredPromised.find((c) => c.id === selectedId) ||
    TEN_PROMISED_PARADISE.find((c) => c.id === selectedId) ||
    filteredPromised[0] ||
    TEN_PROMISED_PARADISE[0];

  const activeMother =
    filteredMothers.find((m) => m.id === selectedId) ||
    MOTHERS_OF_BELIEVERS.find((m) => m.id === selectedId) ||
    filteredMothers[0] ||
    MOTHERS_OF_BELIEVERS[0];

  const activeFiqh =
    filteredFiqh.find((f) => f.id === selectedId) ||
    FIQH_EDUCATIONAL_LESSONS.find((f) => f.id === selectedId) ||
    filteredFiqh[0] ||
    FIQH_EDUCATIONAL_LESSONS[0];

  const handleQuizAnswer = (idx: number) => {
    if (selectedOption !== null) return;
    setSelectedOption(idx);
    const q = quizQuestions[quizIndex];
    if (q && idx === q.correctIndex) {
      setQuizScore((s) => s + 1);
    }
  };

  const handleQuizNext = () => {
    if (quizIndex + 1 >= quizQuestions.length) {
      const pct = Math.round((quizScore / quizQuestions.length) * 100);
      if (pct > quizBest) {
        setQuizBest(pct);
        try {
          localStorage.setItem(QUIZ_BEST_STORAGE_KEY, String(pct));
        } catch {
          // ignore
        }
      }
      setQuizDone(true);
    } else {
      setQuizIndex((i) => i + 1);
      setSelectedOption(null);
    }
  };

  const resetQuiz = (nextCat?: typeof quizCategory) => {
    if (nextCat) setQuizCategory(nextCat);
    setQuizIndex(0);
    setSelectedOption(null);
    setQuizScore(0);
    setQuizDone(false);
  };

  const tabItems: { id: SeerahSubTab; label: string; count?: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'seerah', label: 'السيرة النبوية', count: `${SEERAH_CHAPTERS.length}`, icon: History },
    { id: 'prophets', label: 'الأنبياء الـ25', count: `${PROPHETS_DATA.length}`, icon: ScrollText },
    { id: 'promised', label: 'المبشرون بالجنة', count: `${TEN_PROMISED_PARADISE.length}`, icon: Crown },
    { id: 'mothers', label: 'أمهات المؤمنين', count: `${MOTHERS_OF_BELIEVERS.length}`, icon: Heart },
    { id: 'righteous', label: 'الصالحون والصحابة', count: `${RIGHTEOUS_DATA.length}`, icon: Sparkles },
    { id: 'battles', label: 'الغزوات', count: `${SEERAH_BATTLES.length}`, icon: Swords },
    { id: 'fiqh', label: 'دروس تعليمية وفقهية', count: `${FIQH_EDUCATIONAL_LESSONS.length}`, icon: GraduationCap },
    { id: 'shamail', label: 'الشمائل والمعجزات', count: `${SHAMAIL_ENTRIES.length}`, icon: BookOpen },
    { id: 'quiz', label: 'اختبر معلوماتك', count: `${ALL_QUIZ_QUESTIONS.length}`, icon: Award },
  ];

  const renderReaderToolbar = (
    itemId: string,
    title: string,
    subtitle: string,
    metaLine: string,
    paragraphs: string[],
    highlightsTitle: string,
    highlights: string[],
    lessons: string[],
    sources: string[],
    quranRefs: QuranVerseRef[]
  ) => {
    const isRead = readIds.includes(itemId);
    const isBookmarked = bookmarkedIds.includes(itemId);
    const isSpeaking = speakingId === itemId;
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-6 border-b border-stone-200/80 dark:border-white/10">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => toggleRead(itemId)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
              isRead
                ? 'bg-emerald-700 text-white border-emerald-700 dark:bg-emerald-600 dark:border-emerald-500'
                : 'bg-white dark:bg-white/5 text-stone-700 dark:text-stone-200 border-stone-200 dark:border-white/10 hover:border-emerald-600/50'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {isRead ? 'تمت القراءة' : 'تحديد كمقروء'}
          </button>
          <button
            type="button"
            onClick={() => toggleBookmark(itemId)}
            aria-label={isBookmarked ? 'إزالة من المفضلة' : 'حفظ في المفضلة'}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
              isBookmarked
                ? 'bg-amber-600 text-white border-amber-600'
                : 'bg-white dark:bg-white/5 text-stone-700 dark:text-stone-200 border-stone-200 dark:border-white/10 hover:border-amber-500/50'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            {isBookmarked ? 'محفوظة' : 'حفظ'}
          </button>
          <button
            type="button"
            onClick={() => toggleReadAloud(itemId, `${title}. ${subtitle}. ${paragraphs.join(' ')}`)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
              isSpeaking
                ? 'bg-teal-700 text-white border-teal-700'
                : 'bg-white dark:bg-white/5 text-stone-700 dark:text-stone-200 border-stone-200 dark:border-white/10 hover:border-teal-600/50'
            }`}
          >
            {isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            {isSpeaking ? 'إيقاف الاستماع' : 'استماع'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex items-center rounded-xl border border-stone-200 dark:border-white/10 bg-white dark:bg-white/5 overflow-hidden">
            <button
              type="button"
              onClick={() => setFontScale((s) => Math.max(15, s - 1))}
              aria-label="تصغير الخط"
              className="px-2.5 py-1.5 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10 cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 text-[11px] font-semibold tabular-nums text-stone-600 dark:text-stone-300">
              {fontScale}px
            </span>
            <button
              type="button"
              onClick={() => setFontScale((s) => Math.min(24, s + 1))}
              aria-label="تكبير الخط"
              className="px-2.5 py-1.5 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => copyFormatted(title, subtitle, paragraphs, lessons, `المصادر: ${sources.join(' · ')}`)}
            aria-label="نسخ القصة"
            className="p-2 rounded-xl border border-stone-200 dark:border-white/10 bg-white dark:bg-white/5 text-stone-600 dark:text-stone-300 hover:border-emerald-600/40 cursor-pointer"
            title="نسخ القصة كاملة"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              downloadBookletHtml(
                title,
                subtitle,
                metaLine,
                paragraphs,
                highlightsTitle,
                highlights,
                lessons,
                sources,
                quranRefs
              )
            }
            aria-label="تنزيل نسخة للطباعة"
            className="p-2 rounded-xl border border-stone-200 dark:border-white/10 bg-white dark:bg-white/5 text-stone-600 dark:text-stone-300 hover:border-emerald-600/40 cursor-pointer"
            title="تنزيل كتيّب للطباعة"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              onShare({
                kind: 'site',
                tab: 'seerah',
                title,
                subtitle,
                description: paragraphs[0]?.slice(0, 150),
                badge: 'موسوعة السيرة والأنبياء — مشكاة',
              })
            }
            aria-label="مشاركة"
            className="p-2 rounded-xl border border-stone-200 dark:border-white/10 bg-white dark:bg-white/5 text-stone-600 dark:text-stone-300 hover:border-emerald-600/40 cursor-pointer"
            title="مشاركة"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  };

  const renderQuranRefs = (refs: QuranVerseRef[]) => {
    if (!refs.length) return null;
    return (
      <section className="mt-8 pt-6 border-t border-stone-200/80 dark:border-white/10">
        <h3 className="font-amiri text-xl font-bold text-[#0F3D31] dark:text-[#E8C97A] mb-4">
          الشواهد القرآنية المرتبطة
        </h3>
        <div className="space-y-3">
          {refs.map((q) => (
            <div
              key={`${q.surah}-${q.ayah}`}
              className="rounded-2xl bg-[#F8F5EE] dark:bg-white/[0.04] border border-[#E4DCCA] dark:border-white/10 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="min-w-0">
                <p className="font-quran text-xl sm:text-2xl leading-[2] text-[#0E3329] dark:text-[#F6F1E6]">
                  ﴿ {q.text} ﴾
                </p>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 tabular-nums">
                  سورة {q.surahName} · {q.label}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenSurah(q.surah, q.ayah)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#0F4C3C] hover:bg-[#0B3A2E] text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <BookOpen className="w-3.5 h-3.5" />
                اقرأ في المصحف
              </button>
            </div>
          ))}
        </div>
      </section>
    );
  };

  const renderPrevNext = (items: { id: string; label: string }[], currentId: string) => {
    const idx = items.findIndex((x) => x.id === currentId);
    if (idx === -1 || items.length < 2) return null;
    const prev = idx > 0 ? items[idx - 1] : null;
    const next = idx < items.length - 1 ? items[idx + 1] : null;
    return (
      <div className="mt-10 pt-6 border-t border-stone-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
        {prev ? (
          <button
            type="button"
            onClick={() => openItem(prev.id)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-stone-200 dark:border-white/10 bg-white dark:bg-white/[0.04] hover:border-emerald-600/40 text-sm font-medium text-stone-800 dark:text-stone-100 cursor-pointer transition-colors"
          >
            <ArrowRight className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <span className="truncate max-w-[200px]">السابق: {prev.label}</span>
          </button>
        ) : (
          <div />
        )}
        {next && (
          <button
            type="button"
            onClick={() => openItem(next.id)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-stone-200 dark:border-white/10 bg-[#0F4C3C] hover:bg-[#0B3A2E] text-sm font-semibold text-white cursor-pointer transition-colors"
          >
            <span className="truncate max-w-[200px]">التالي: {next.label}</span>
            <ArrowLeft className="w-4 h-4 shrink-0" />
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#0F3D31] text-white text-sm font-medium shadow-lg border border-amber-300/30 flex items-center gap-2"
        >
          <Check className="w-4 h-4 text-amber-300" />
          {toast}
        </div>
      )}

      {/* Editorial Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-[#DFD5C0] dark:border-white/10 min-h-[250px] sm:min-h-[290px] flex items-end">
        <img
          src="./assets/seerah-madinah-golden.jpg"
          alt="ساحة معمارية مستوحاة من عمارة المدينة المنورة وقت الشروق"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#08221B]/95 via-[#0B2D24]/72 to-[#0B2D24]/30" />
        <div className="relative z-10 w-full p-6 sm:p-9 lg:p-11 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wide text-[#F2D384] mb-2">
              الموسوعة التاريخية والسيرة الموثقة · مشكاة
            </p>
            <h1 className="font-amiri text-3xl sm:text-4xl lg:text-5xl font-bold text-[#FAF7F0] leading-[1.2] text-balance">
              السيرة النبوية وقصص الأنبياء والصالحين
            </h1>
            <p className="mt-3 text-sm sm:text-base text-[#E6DFD1] leading-relaxed max-w-xl">
              سفرٌ موثق يجمع سيرة خاتم الأنبياء ﷺ كاملةً من عام الفيل إلى الرفيق الأعلى، وقصص الأنبياء الخمسة والعشرين في القرآن الكريم، وسير الصالحين والصحابة الكرام مع ربط مباشر بآيات المصحف الشريف.
            </p>
            <p className="mt-4 text-xs text-[#DFCFA8] tabular-nums">
              {SEERAH_CHAPTERS.length} فصلاً في السيرة · {PROPHETS_DATA.length} نبياً · {TEN_PROMISED_PARADISE.length} مبشرين بالجنة · {MOTHERS_OF_BELIEVERS.length} من أمهات المؤمنين · {FIQH_EDUCATIONAL_LESSONS.length} درساً فقهياً وتعليمياً · {ALL_QUIZ_QUESTIONS.length} سؤالاً تفاعلياً
            </p>
          </div>

          {/* Reading progress readout */}
          <div className="w-full lg:w-64 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 p-4 text-[#FAF7F0] shrink-0">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-[#E8DFCB]">تقدّم قراءتك</span>
              <span className="font-bold text-[#F2D384] tabular-nums">{progressPct}%</span>
            </div>
            <div className="h-2 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-l from-[#F2D384] to-[#2EC4A6] transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#DED5C0] tabular-nums">
              <span>{completedCount} من {totalReadableCount} مادة</span>
              <span>{bookmarkedIds.length} محفوظة</span>
            </div>
          </div>
        </div>
      </section>

      {/* Primary Section Tabs */}
      <nav
        aria-label="أقسام موسوعة السيرة والقصص"
        className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-stone-200 dark:border-white/10 scrollbar-none"
      >
        {tabItems.map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSelectTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors border-b-2 -mb-[1px] ${
                active
                  ? 'border-[#0F4C3C] dark:border-[#E8C97A] text-[#0F4C3C] dark:text-[#F2D384]'
                  : 'border-transparent text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
              {tab.count && (
                <span className="text-[11px] font-medium tabular-nums opacity-70">{tab.count}</span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Search & quick bookmark filter (all tabs except quiz) */}
      {subTab !== 'quiz' && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-lg">
            <Search className="w-4 h-4 text-stone-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث في السيرة أو أسماء الأنبياء أو الغزوات أو الصالحين..."
              className="w-full pr-10 pl-9 py-2.5 rounded-xl text-sm bg-white dark:bg-white/[0.04] border border-stone-200 dark:border-white/10 text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:border-[#0F4C3C] dark:focus:border-[#E8C97A]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="مسح البحث"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {subTab === 'seerah' &&
              (Object.keys(SEERAH_ERA_LABELS) as ('all' | SeerahEra)[]).map((era) => (
                <button
                  key={era}
                  type="button"
                  onClick={() => setSeerahEra(era)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                    seerahEra === era
                      ? 'bg-[#0F4C3C] text-white border-[#0F4C3C] dark:bg-[#E8C97A] dark:text-[#10261F] dark:border-[#E8C97A]'
                      : 'bg-white dark:bg-white/[0.04] text-stone-700 dark:text-stone-300 border-stone-200 dark:border-white/10 hover:border-emerald-700/40'
                  }`}
                >
                  {SEERAH_ERA_LABELS[era]}
                </button>
              ))}

            {subTab === 'prophets' &&
              (Object.keys(PROPHET_GROUP_LABELS) as ('all' | ProphetGroup)[]).map((grp) => (
                <button
                  key={grp}
                  type="button"
                  onClick={() => setProphetGroup(grp)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                    prophetGroup === grp
                      ? 'bg-[#0F4C3C] text-white border-[#0F4C3C] dark:bg-[#E8C97A] dark:text-[#10261F] dark:border-[#E8C97A]'
                      : 'bg-white dark:bg-white/[0.04] text-stone-700 dark:text-stone-300 border-stone-200 dark:border-white/10 hover:border-emerald-700/40'
                  }`}
                >
                  {PROPHET_GROUP_LABELS[grp]}
                </button>
              ))}

            {subTab === 'righteous' &&
              (Object.keys(RIGHTEOUS_GROUP_LABELS) as ('all' | RighteousGroup)[]).map((grp) => (
                <button
                  key={grp}
                  type="button"
                  onClick={() => setRighteousGroup(grp)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                    righteousGroup === grp
                      ? 'bg-[#0F4C3C] text-white border-[#0F4C3C] dark:bg-[#E8C97A] dark:text-[#10261F] dark:border-[#E8C97A]'
                      : 'bg-white dark:bg-white/[0.04] text-stone-700 dark:text-stone-300 border-stone-200 dark:border-white/10 hover:border-emerald-700/40'
                  }`}
                >
                  {RIGHTEOUS_GROUP_LABELS[grp]}
                </button>
              ))}

            {subTab === 'fiqh' &&
              (Object.keys(FIQH_CATEGORY_LABELS) as ('all' | FiqhCategory)[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFiqhCategory(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                    fiqhCategory === cat
                      ? 'bg-[#0F4C3C] text-white border-[#0F4C3C] dark:bg-[#E8C97A] dark:text-[#10261F] dark:border-[#E8C97A]'
                      : 'bg-white dark:bg-white/[0.04] text-stone-700 dark:text-stone-300 border-stone-200 dark:border-white/10 hover:border-emerald-700/40'
                  }`}
                >
                  {FIQH_CATEGORY_LABELS[cat]}
                </button>
              ))}

            {subTab === 'shamail' &&
              ([
                ['all', 'الجميع'],
                ['physical', 'الصفات الخَلقية'],
                ['character', 'الأخلاق والعبادة'],
                ['household', 'أهل البيت وأمهات المؤمنين'],
                ['miracles', 'المعجزات الثابتة'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setShamailFilter(key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                    shamailFilter === key
                      ? 'bg-[#0F4C3C] text-white border-[#0F4C3C] dark:bg-[#E8C97A] dark:text-[#10261F] dark:border-[#E8C97A]'
                      : 'bg-white dark:bg-white/[0.04] text-stone-700 dark:text-stone-300 border-stone-200 dark:border-white/10 hover:border-emerald-700/40'
                  }`}
                >
                  {label}
                </button>
              ))}

            {subTab !== 'shamail' && (
              <button
                type="button"
                onClick={() => setBookmarksOnly((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                  bookmarksOnly
                    ? 'bg-amber-600 text-white border-amber-600'
                    : 'bg-white dark:bg-white/[0.04] text-stone-700 dark:text-stone-300 border-stone-200 dark:border-white/10 hover:border-amber-500/40'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                المحفوظات
              </button>
            )}
          </div>
        </div>
      )}

      {/* Optional visual header strip for Prophets / Righteous */}
      {subTab === 'prophets' && (
        <div className="relative overflow-hidden rounded-2xl border border-[#DFD5C0] dark:border-white/10 h-36 sm:h-44 flex items-end">
          <img
            src="./assets/prophets-desert-dawn.jpg"
            alt="كثبان وجبال الصحراء العربية عند شروق الشمس"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1C140C]/85 via-[#2B1F12]/40 to-transparent" />
          <div className="relative z-10 p-5 sm:p-6">
            <h2 className="font-amiri text-2xl sm:text-3xl font-bold text-[#FAF6EC]">
              قصص الأنبياء والرسل الـ25 في القرآن الكريم
            </h2>
            <p className="text-xs sm:text-sm text-[#E9DFCE] mt-1">
              مرتبةً زمنياً من أبي البشر آدم عليه السلام إلى خاتم المرسلين محمد ﷺ · مع ربط مباشر بآيات المصحف الشريف
            </p>
          </div>
        </div>
      )}

      {subTab === 'righteous' && (
        <div className="relative overflow-hidden rounded-2xl border border-[#DFD5C0] dark:border-white/10 h-36 sm:h-44 flex items-end">
          <img
            src="./assets/righteous-manuscripts-hall.jpg"
            alt="قاعة دراسة تراثية إسلامية مضاءة بأشعة الشمس"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#14201B]/88 via-[#1B2B25]/45 to-transparent" />
          <div className="relative z-10 p-5 sm:p-6">
            <h2 className="font-amiri text-2xl sm:text-3xl font-bold text-[#FAF6EC]">
              قصص الصالحين والصحابة وأمهات المؤمنين
            </h2>
            <p className="text-xs sm:text-sm text-[#E6E0D3] mt-1">
              سيرٌ قرآنية ونبوية موثقة عن قدوات الثبات والحكمة والإخلاص والعدل
            </p>
          </div>
        </div>
      )}

      <div ref={readerTopRef} className="scroll-mt-24" />

      {/* 1. SEERAH FULL CHRONOLOGICAL SECTION */}
      {subTab === 'seerah' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside className={`lg:col-span-4 space-y-2 ${mobileReaderOpen ? 'hidden lg:block' : 'block'}`}>
            <div className="flex items-center justify-between px-1 pb-2 border-b border-stone-200 dark:border-white/10">
              <span className="text-xs font-semibold text-stone-500 dark:text-stone-400">
                الخط الزمني للسيرة النبوية ({filteredSeerah.length})
              </span>
              <span className="text-[11px] text-stone-400 tabular-nums">عام الفيل ← 11 هـ</span>
            </div>
            <div className="space-y-1.5 max-h-[680px] overflow-y-auto pl-1">
              {filteredSeerah.length === 0 ? (
                <p className="text-sm text-stone-500 py-8 text-center">لا توجد فصول مطابقة لبحثك.</p>
              ) : (
                filteredSeerah.map((ch) => {
                  const active = activeSeerah.id === ch.id;
                  const done = readIds.includes(ch.id);
                  const saved = bookmarkedIds.includes(ch.id);
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => openItem(ch.id)}
                      className={`w-full text-right rounded-2xl p-3.5 transition-colors cursor-pointer border ${
                        active
                          ? 'bg-[#0F4C3C]/[0.07] dark:bg-[#E8C97A]/[0.1] border-[#0F4C3C]/35 dark:border-[#E8C97A]/40'
                          : 'bg-white dark:bg-white/[0.03] border-stone-200/80 dark:border-white/10 hover:border-stone-300 dark:hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
                          <span className="font-bold text-[#8A6216] dark:text-[#E8C97A]">
                            {String(ch.order).padStart(2, '0')}
                          </span>
                          <span>·</span>
                          <span>{ch.yearLabel}</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {saved && <Bookmark className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />}
                          {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
                        </div>
                      </div>
                      <h3 className="mt-1 font-amiri text-lg font-bold text-stone-900 dark:text-stone-100 leading-snug">
                        {ch.title}
                      </h3>
                      <p className="mt-1 text-xs text-stone-500 dark:text-stone-400 line-clamp-2">
                        {ch.eraLabel} · {ch.readingMinutes} دقائق قراءة
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          <article className={`lg:col-span-8 rounded-3xl bg-[#FCFBF8] dark:bg-[#0D1A16] border border-[#E2DACB] dark:border-white/10 p-6 sm:p-9 ${!mobileReaderOpen ? 'hidden lg:block' : 'block'}`}>
            <button
              type="button"
              onClick={() => setMobileReaderOpen(false)}
              className="lg:hidden inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F4C3C] dark:text-[#E8C97A] mb-4 cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              العودة إلى فصول السيرة
            </button>

            <p className="text-xs font-semibold text-[#8A6216] dark:text-[#E8C97A] tabular-nums mb-2">
              الفصل {String(activeSeerah.order).padStart(2, '0')} · {activeSeerah.eraLabel} · {activeSeerah.yearLabel}
            </p>
            <h2 className="font-amiri text-3xl sm:text-4xl font-bold text-[#0E3329] dark:text-[#FAF6EC] leading-[1.28] text-balance">
              {activeSeerah.title}
            </h2>
            <p className="mt-2 text-base text-stone-600 dark:text-stone-300 leading-relaxed">
              {activeSeerah.subtitle}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-500 dark:text-stone-400">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" />
                {activeSeerah.location}
              </span>
              <span>·</span>
              <span className="tabular-nums">{activeSeerah.readingMinutes} دقائق قراءة</span>
            </div>

            <div className="mt-6">
              {renderReaderToolbar(
                activeSeerah.id,
                activeSeerah.title,
                activeSeerah.subtitle,
                `${activeSeerah.eraLabel} · ${activeSeerah.yearLabel} · ${activeSeerah.location}`,
                activeSeerah.paragraphs,
                'أبرز أحداث المرحلة',
                activeSeerah.keyHighlights,
                activeSeerah.lessons,
                activeSeerah.sources,
                activeSeerah.quranRefs
              )}
            </div>

            <div className="space-y-5 max-w-3xl text-stone-800 dark:text-stone-200" style={{ fontSize: `${fontScale}px`, lineHeight: 2.05 }}>
              {activeSeerah.paragraphs.map((para, idx) => (
                <p key={idx} className="leading-[2.05]">
                  {para}
                </p>
              ))}
            </div>

            {renderQuranRefs(activeSeerah.quranRefs)}

            <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-stone-200/80 dark:border-white/10">
              <div>
                <h3 className="font-amiri text-xl font-bold text-[#0F3D31] dark:text-[#E8C97A] mb-3">
                  أبرز أحداث المرحلة
                </h3>
                <ul className="space-y-2.5 text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                  {activeSeerah.keyHighlights.map((h, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-[#9B6B16] dark:text-[#E8C97A] mt-1">◆</span>
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="font-amiri text-xl font-bold text-[#0F3D31] dark:text-[#E8C97A] mb-3">
                  الدروس والفوائد التربوية
                </h3>
                <ul className="space-y-2.5 text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                  {activeSeerah.lessons.map((l, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-emerald-700 dark:text-emerald-400 mt-1">✦</span>
                      <span>{l}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <p className="mt-6 pt-4 border-t border-stone-200/70 dark:border-white/10 text-xs text-stone-500 dark:text-stone-400">
              المصادر المعتمدة: {activeSeerah.sources.join(' · ')}
            </p>

            {renderPrevNext(
              SEERAH_CHAPTERS.map((c) => ({ id: c.id, label: c.title })),
              activeSeerah.id
            )}
          </article>
        </div>
      )}

      {/* 2. ALL 25 PROPHETS SECTION */}
      {subTab === 'prophets' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside className={`lg:col-span-4 space-y-2 ${mobileReaderOpen ? 'hidden lg:block' : 'block'}`}>
            <div className="flex items-center justify-between px-1 pb-2 border-b border-stone-200 dark:border-white/10">
              <span className="text-xs font-semibold text-stone-500 dark:text-stone-400">
                فهرس الأنبياء ({filteredProphets.length})
              </span>
              <span className="text-[11px] text-stone-400 tabular-nums">ترتيب زمني</span>
            </div>
            <div className="space-y-1.5 max-h-[680px] overflow-y-auto pl-1">
              {filteredProphets.length === 0 ? (
                <p className="text-sm text-stone-500 py-8 text-center">لا توجد قصص مطابقة لبحثك.</p>
              ) : (
                filteredProphets.map((p) => {
                  const active = activeProphet.id === p.id;
                  const done = readIds.includes(p.id);
                  const saved = bookmarkedIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => openItem(p.id)}
                      className={`w-full text-right rounded-2xl p-3.5 transition-colors cursor-pointer border ${
                        active
                          ? 'bg-[#0F4C3C]/[0.07] dark:bg-[#E8C97A]/[0.1] border-[#0F4C3C]/35 dark:border-[#E8C97A]/40'
                          : 'bg-white dark:bg-white/[0.03] border-stone-200/80 dark:border-white/10 hover:border-stone-300 dark:hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
                          <span className="font-bold text-[#8A6216] dark:text-[#E8C97A]">
                            {String(p.order).padStart(2, '0')}
                          </span>
                          <span>·</span>
                          <span>{p.groupLabel}</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {saved && <Bookmark className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />}
                          {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
                        </div>
                      </div>
                      <h3 className="mt-1 font-amiri text-xl font-bold text-stone-900 dark:text-stone-100 leading-snug">
                        {p.name}
                      </h3>
                      <p className="text-xs text-stone-500 dark:text-stone-400 line-clamp-1 mt-0.5">
                        {p.title}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          <article className={`lg:col-span-8 rounded-3xl bg-[#FCFBF8] dark:bg-[#0D1A16] border border-[#E2DACB] dark:border-white/10 p-6 sm:p-9 ${!mobileReaderOpen ? 'hidden lg:block' : 'block'}`}>
            <button
              type="button"
              onClick={() => setMobileReaderOpen(false)}
              className="lg:hidden inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F4C3C] dark:text-[#E8C97A] mb-4 cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              العودة إلى قائمة الأنبياء
            </button>

            <p className="text-xs font-semibold text-[#8A6216] dark:text-[#E8C97A] tabular-nums mb-2">
              {String(activeProphet.order).padStart(2, '0')} / 25 · {activeProphet.groupLabel} · {activeProphet.eraLabel}
            </p>
            <h2 className="font-amiri text-3xl sm:text-4xl font-bold text-[#0E3329] dark:text-[#FAF6EC] leading-[1.28]">
              {activeProphet.name}
            </h2>
            <p className="mt-1.5 text-base text-stone-600 dark:text-stone-300">{activeProphet.title}</p>

            {/* Archival Metadata Definition List */}
            <dl className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 py-3.5 border-y border-stone-200/80 dark:border-white/10 text-xs">
              <div>
                <dt className="text-stone-400 dark:text-stone-500">النسب الشريف</dt>
                <dd className="text-stone-800 dark:text-stone-200 font-medium mt-0.5">{activeProphet.lineage}</dd>
              </div>
              <div>
                <dt className="text-stone-400 dark:text-stone-500">القوم والمكان</dt>
                <dd className="text-stone-800 dark:text-stone-200 font-medium mt-0.5">{activeProphet.peopleAndPlace}</dd>
              </div>
            </dl>

            <div className="mt-6">
              {renderReaderToolbar(
                activeProphet.id,
                activeProphet.name,
                activeProphet.title,
                `${activeProphet.groupLabel} · ${activeProphet.peopleAndPlace} · ${activeProphet.eraLabel}`,
                activeProphet.paragraphs,
                'المعجزات والآيات الباهرة',
                activeProphet.miracles,
                activeProphet.lessons,
                ['القرآن الكريم', 'قصص الأنبياء لابن كثير'],
                activeProphet.quranRefs
              )}
            </div>

            <div className="space-y-5 max-w-3xl text-stone-800 dark:text-stone-200" style={{ fontSize: `${fontScale}px`, lineHeight: 2.05 }}>
              {activeProphet.paragraphs.map((para, idx) => (
                <p key={idx} className="leading-[2.05]">
                  {para}
                </p>
              ))}
            </div>

            {renderQuranRefs(activeProphet.quranRefs)}

            <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-stone-200/80 dark:border-white/10">
              <div>
                <h3 className="font-amiri text-xl font-bold text-[#0F3D31] dark:text-[#E8C97A] mb-3">
                  المعجزات والآيات
                </h3>
                <ul className="space-y-2.5 text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                  {activeProphet.miracles.map((m, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-[#9B6B16] dark:text-[#E8C97A] mt-1">◆</span>
                      <span>{m}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="font-amiri text-xl font-bold text-[#0F3D31] dark:text-[#E8C97A] mb-3">
                  الدروس والعبر الإيمانية
                </h3>
                <ul className="space-y-2.5 text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                  {activeProphet.lessons.map((l, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-emerald-700 dark:text-emerald-400 mt-1">✦</span>
                      <span>{l}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {renderPrevNext(
              PROPHETS_DATA.map((p) => ({ id: p.id, label: p.name })),
              activeProphet.id
            )}
          </article>
        </div>
      )}

      {/* 3. RIGHTEOUS & COMPANIONS SECTION */}
      {subTab === 'righteous' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside className={`lg:col-span-4 space-y-2 ${mobileReaderOpen ? 'hidden lg:block' : 'block'}`}>
            <div className="flex items-center justify-between px-1 pb-2 border-b border-stone-200 dark:border-white/10">
              <span className="text-xs font-semibold text-stone-500 dark:text-stone-400">
                فهرس القصص ({filteredRighteous.length})
              </span>
              <span className="text-[11px] text-stone-400">قرآن · سنة · صحابة</span>
            </div>
            <div className="space-y-1.5 max-h-[680px] overflow-y-auto pl-1">
              {filteredRighteous.length === 0 ? (
                <p className="text-sm text-stone-500 py-8 text-center">لا توجد قصص مطابقة لبحثك.</p>
              ) : (
                filteredRighteous.map((r) => {
                  const active = activeRighteous.id === r.id;
                  const done = readIds.includes(r.id);
                  const saved = bookmarkedIds.includes(r.id);
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => openItem(r.id)}
                      className={`w-full text-right rounded-2xl p-3.5 transition-colors cursor-pointer border ${
                        active
                          ? 'bg-[#0F4C3C]/[0.07] dark:bg-[#E8C97A]/[0.1] border-[#0F4C3C]/35 dark:border-[#E8C97A]/40'
                          : 'bg-white dark:bg-white/[0.03] border-stone-200/80 dark:border-white/10 hover:border-stone-300 dark:hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-stone-500 dark:text-stone-400">{r.groupLabel}</span>
                        <div className="flex items-center gap-1 shrink-0">
                          {saved && <Bookmark className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />}
                          {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
                        </div>
                      </div>
                      <h3 className="mt-1 font-amiri text-xl font-bold text-stone-900 dark:text-stone-100 leading-snug">
                        {r.name}
                      </h3>
                      <p className="text-xs text-stone-500 dark:text-stone-400 line-clamp-1 mt-0.5">
                        {r.subtitle}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          <article className={`lg:col-span-8 rounded-3xl bg-[#FCFBF8] dark:bg-[#0D1A16] border border-[#E2DACB] dark:border-white/10 p-6 sm:p-9 ${!mobileReaderOpen ? 'hidden lg:block' : 'block'}`}>
            <button
              type="button"
              onClick={() => setMobileReaderOpen(false)}
              className="lg:hidden inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F4C3C] dark:text-[#E8C97A] mb-4 cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              العودة إلى القائمة
            </button>

            <p className="text-xs font-semibold text-[#8A6216] dark:text-[#E8C97A] mb-2">
              {activeRighteous.groupLabel} · {activeRighteous.eraAndPlace}
            </p>
            <h2 className="font-amiri text-3xl sm:text-4xl font-bold text-[#0E3329] dark:text-[#FAF6EC] leading-[1.28]">
              {activeRighteous.name}
            </h2>
            <p className="mt-1.5 text-base text-stone-600 dark:text-stone-300">{activeRighteous.subtitle}</p>
            <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">المصدر: {activeRighteous.source}</p>

            <div className="mt-6">
              {renderReaderToolbar(
                activeRighteous.id,
                activeRighteous.name,
                activeRighteous.subtitle,
                `${activeRighteous.groupLabel} · ${activeRighteous.eraAndPlace}`,
                activeRighteous.paragraphs,
                'أبرز المعاني',
                [],
                activeRighteous.lessons,
                [activeRighteous.source],
                activeRighteous.quranRefs
              )}
            </div>

            {activeRighteous.keyQuote && (
              <blockquote className="my-6 py-5 border-y border-[#E2D9C6] dark:border-white/15 text-center font-amiri text-2xl sm:text-[26px] leading-[1.8] text-[#0E3329] dark:text-[#F2D384]">
                « {activeRighteous.keyQuote} »
              </blockquote>
            )}

            <div className="space-y-5 max-w-3xl text-stone-800 dark:text-stone-200" style={{ fontSize: `${fontScale}px`, lineHeight: 2.05 }}>
              {activeRighteous.paragraphs.map((para, idx) => (
                <p key={idx} className="leading-[2.05]">
                  {para}
                </p>
              ))}
            </div>

            {renderQuranRefs(activeRighteous.quranRefs)}

            <div className="mt-8 pt-6 border-t border-stone-200/80 dark:border-white/10">
              <h3 className="font-amiri text-xl font-bold text-[#0F3D31] dark:text-[#E8C97A] mb-3">
                الفوائد التربوية والعبر
              </h3>
              <ul className="space-y-2.5 text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                {activeRighteous.lessons.map((l, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-emerald-700 dark:text-emerald-400 mt-1">✦</span>
                    <span>{l}</span>
                  </li>
                ))}
              </ul>
            </div>

            {renderPrevNext(
              RIGHTEOUS_DATA.map((r) => ({ id: r.id, label: r.name })),
              activeRighteous.id
            )}
          </article>
        </div>
      )}

      {/* 4. BATTLES & EXPEDITIONS SECTION */}
      {subTab === 'battles' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside className={`lg:col-span-4 space-y-2 ${mobileReaderOpen ? 'hidden lg:block' : 'block'}`}>
            <div className="flex items-center justify-between px-1 pb-2 border-b border-stone-200 dark:border-white/10">
              <span className="text-xs font-semibold text-stone-500 dark:text-stone-400">
                الغزوات والمحطات الكبرى ({filteredBattles.length})
              </span>
              <span className="text-[11px] text-stone-400 tabular-nums">2 هـ ← 9 هـ</span>
            </div>
            <div className="space-y-1.5">
              {filteredBattles.map((b) => {
                const active = activeBattle.id === b.id;
                const done = readIds.includes(b.id);
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => openItem(b.id)}
                    className={`w-full text-right rounded-2xl p-3.5 transition-colors cursor-pointer border ${
                      active
                        ? 'bg-[#0F4C3C]/[0.07] dark:bg-[#E8C97A]/[0.1] border-[#0F4C3C]/35 dark:border-[#E8C97A]/40'
                        : 'bg-white dark:bg-white/[0.03] border-stone-200/80 dark:border-white/10 hover:border-stone-300 dark:hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
                      <span>{b.dateLabel}</span>
                      {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
                    </div>
                    <h3 className="mt-1 font-amiri text-xl font-bold text-stone-900 dark:text-stone-100 leading-snug">
                      {b.title}
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 line-clamp-1">{b.outcome}</p>
                  </button>
                );
              })}
            </div>
          </aside>

          <article className={`lg:col-span-8 rounded-3xl bg-[#FCFBF8] dark:bg-[#0D1A16] border border-[#E2DACB] dark:border-white/10 p-6 sm:p-9 ${!mobileReaderOpen ? 'hidden lg:block' : 'block'}`}>
            <button
              type="button"
              onClick={() => setMobileReaderOpen(false)}
              className="lg:hidden inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F4C3C] dark:text-[#E8C97A] mb-4 cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              العودة إلى الغزوات
            </button>

            <p className="text-xs font-semibold text-[#8A6216] dark:text-[#E8C97A] tabular-nums mb-2">
              {activeBattle.dateLabel} · {activeBattle.location}
            </p>
            <h2 className="font-amiri text-3xl sm:text-4xl font-bold text-[#0E3329] dark:text-[#FAF6EC] leading-[1.28]">
              {activeBattle.title}
            </h2>

            <dl className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4 py-3.5 border-y border-stone-200/80 dark:border-white/10 text-xs">
              <div>
                <dt className="text-stone-400 dark:text-stone-500">جيش المسلمين</dt>
                <dd className="text-stone-800 dark:text-stone-200 font-semibold mt-0.5 tabular-nums">{activeBattle.muslimCount}</dd>
              </div>
              <div>
                <dt className="text-stone-400 dark:text-stone-500">الطرف المقابل</dt>
                <dd className="text-stone-800 dark:text-stone-200 font-semibold mt-0.5 tabular-nums">{activeBattle.opponentCount}</dd>
              </div>
              <div>
                <dt className="text-stone-400 dark:text-stone-500">النتيجة التاريخية</dt>
                <dd className="text-emerald-800 dark:text-emerald-400 font-semibold mt-0.5">{activeBattle.outcome}</dd>
              </div>
            </dl>

            <div className="mt-6">
              {renderReaderToolbar(
                activeBattle.id,
                activeBattle.title,
                activeBattle.outcome,
                `${activeBattle.dateLabel} · ${activeBattle.location}`,
                activeBattle.paragraphs,
                'نقاط التحول الحاسمة',
                activeBattle.turningPoints,
                activeBattle.lessons,
                activeBattle.sources,
                activeBattle.quranRefs
              )}
            </div>

            <div className="space-y-5 max-w-3xl text-stone-800 dark:text-stone-200" style={{ fontSize: `${fontScale}px`, lineHeight: 2.05 }}>
              {activeBattle.paragraphs.map((para, idx) => (
                <p key={idx} className="leading-[2.05]">
                  {para}
                </p>
              ))}
            </div>

            {renderQuranRefs(activeBattle.quranRefs)}

            <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-stone-200/80 dark:border-white/10">
              <div>
                <h3 className="font-amiri text-xl font-bold text-[#0F3D31] dark:text-[#E8C97A] mb-3">
                  نقاط التحول الحاسمة
                </h3>
                <ul className="space-y-2.5 text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                  {activeBattle.turningPoints.map((tp, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-[#9B6B16] dark:text-[#E8C97A] mt-1">◆</span>
                      <span>{tp}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="font-amiri text-xl font-bold text-[#0F3D31] dark:text-[#E8C97A] mb-3">
                  الدروس المستفادة
                </h3>
                <ul className="space-y-2.5 text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                  {activeBattle.lessons.map((l, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-emerald-700 dark:text-emerald-400 mt-1">✦</span>
                      <span>{l}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {renderPrevNext(
              SEERAH_BATTLES.map((b) => ({ id: b.id, label: b.title })),
              activeBattle.id
            )}
          </article>
        </div>
      )}

      {/* 5A. TEN PROMISED PARADISE SECTION */}
      {subTab === 'promised' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside className={`lg:col-span-4 space-y-2 ${mobileReaderOpen ? 'hidden lg:block' : 'block'}`}>
            <div className="flex items-center justify-between px-1 pb-2 border-b border-stone-200 dark:border-white/10">
              <span className="text-xs font-semibold text-stone-500 dark:text-stone-400">
                العشرة المبشرون بالجنة ({filteredPromised.length})
              </span>
              <span className="text-[11px] text-stone-400">حديث الترمذي الصحيح</span>
            </div>
            <div className="space-y-1.5 max-h-[680px] overflow-y-auto pl-1">
              {filteredPromised.length === 0 ? (
                <p className="text-sm text-stone-500 py-8 text-center">لا توجد نتائج مطابقة.</p>
              ) : (
                filteredPromised.map((c) => {
                  const active = activePromised.id === c.id;
                  const done = readIds.includes(c.id);
                  const saved = bookmarkedIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => openItem(c.id)}
                      className={`w-full text-right rounded-2xl p-3.5 transition-colors cursor-pointer border ${
                        active
                          ? 'bg-[#0F4C3C]/[0.07] dark:bg-[#E8C97A]/[0.1] border-[#0F4C3C]/35 dark:border-[#E8C97A]/40'
                          : 'bg-white dark:bg-white/[0.03] border-stone-200/80 dark:border-white/10 hover:border-stone-300 dark:hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-[#8A6216] dark:text-[#E8C97A] tabular-nums">
                          {String(c.order).padStart(2, '0')} / 10
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {saved && <Bookmark className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />}
                          {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
                        </div>
                      </div>
                      <h3 className="mt-1 font-amiri text-xl font-bold text-stone-900 dark:text-stone-100 leading-snug">
                        {c.name}
                      </h3>
                      <p className="text-xs text-stone-500 dark:text-stone-400 line-clamp-1 mt-0.5">{c.title}</p>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          <article className={`lg:col-span-8 rounded-3xl bg-[#FCFBF8] dark:bg-[#0D1A16] border border-[#E2DACB] dark:border-white/10 p-6 sm:p-9 ${!mobileReaderOpen ? 'hidden lg:block' : 'block'}`}>
            <button
              type="button"
              onClick={() => setMobileReaderOpen(false)}
              className="lg:hidden inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F4C3C] dark:text-[#E8C97A] mb-4 cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              العودة إلى قائمة العشرة المبشرين بالجنة
            </button>

            <p className="text-xs font-semibold text-[#8A6216] dark:text-[#E8C97A] tabular-nums mb-2">
              {String(activePromised.order).padStart(2, '0')} / 10 · العشرة المبشرون بالجنة
            </p>
            <h2 className="font-amiri text-3xl sm:text-4xl font-bold text-[#0E3329] dark:text-[#FAF6EC] leading-[1.28]">
              {activePromised.name}
            </h2>
            <p className="mt-1.5 text-base text-stone-600 dark:text-stone-300">{activePromised.title}</p>

            <dl className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 py-3.5 border-y border-stone-200/80 dark:border-white/10 text-xs">
              <div>
                <dt className="text-stone-400 dark:text-stone-500">النسب الكامل</dt>
                <dd className="text-stone-800 dark:text-stone-200 font-medium mt-0.5">{activePromised.lineage}</dd>
              </div>
              <div>
                <dt className="text-stone-400 dark:text-stone-500">الحياة والوفاة</dt>
                <dd className="text-stone-800 dark:text-stone-200 font-medium mt-0.5 tabular-nums">{activePromised.lifeSpan}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-stone-400 dark:text-stone-500">قصة الإسلام والسابقة</dt>
                <dd className="text-stone-800 dark:text-stone-200 font-medium mt-0.5">{activePromised.conversionStory}</dd>
              </div>
            </dl>

            <div className="mt-6">
              {renderReaderToolbar(
                activePromised.id,
                activePromised.name,
                activePromised.title,
                `${activePromised.lineage} · ${activePromised.lifeSpan}`,
                activePromised.paragraphs,
                'المناقب والفضائل الثابتة',
                activePromised.virtues,
                activePromised.lessons,
                activePromised.sources,
                activePromised.quranRefs
              )}
            </div>

            <blockquote className="my-6 py-5 border-y border-[#E2D9C6] dark:border-white/15 text-center font-amiri text-2xl sm:text-[26px] leading-[1.8] text-[#0E3329] dark:text-[#F2D384]">
              « {activePromised.keyQuote} »
            </blockquote>

            <div className="space-y-5 max-w-3xl text-stone-800 dark:text-stone-200" style={{ fontSize: `${fontScale}px`, lineHeight: 2.05 }}>
              {activePromised.paragraphs.map((para, idx) => (
                <p key={idx} className="leading-[2.05]">
                  {para}
                </p>
              ))}
            </div>

            {renderQuranRefs(activePromised.quranRefs)}

            <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-stone-200/80 dark:border-white/10">
              <div>
                <h3 className="font-amiri text-xl font-bold text-[#0F3D31] dark:text-[#E8C97A] mb-3">
                  الفضائل والمناقب الثابتة
                </h3>
                <ul className="space-y-2.5 text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                  {activePromised.virtues.map((v, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-[#9B6B16] dark:text-[#E8C97A] mt-1">◆</span>
                      <span>{v}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="font-amiri text-xl font-bold text-[#0F3D31] dark:text-[#E8C97A] mb-3">
                  أبرز الأدوار والمواقف
                </h3>
                <ul className="space-y-2.5 text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                  {activePromised.keyRoles.map((r, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-emerald-700 dark:text-emerald-400 mt-1">✦</span>
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-stone-200/70 dark:border-white/10">
              <h3 className="font-amiri text-xl font-bold text-[#0F3D31] dark:text-[#E8C97A] mb-3">
                الدروس العملية والتربوية
              </h3>
              <ul className="space-y-2 text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                {activePromised.lessons.map((l, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-teal-700 dark:text-teal-400 mt-0.5">•</span>
                    <span>{l}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs text-stone-500 dark:text-stone-400">
                المصادر: {activePromised.sources.join(' · ')}
              </p>
            </div>

            {renderPrevNext(
              TEN_PROMISED_PARADISE.map((c) => ({ id: c.id, label: c.name })),
              activePromised.id
            )}
          </article>
        </div>
      )}

      {/* 5B. MOTHERS OF THE BELIEVERS SECTION */}
      {subTab === 'mothers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside className={`lg:col-span-4 space-y-2 ${mobileReaderOpen ? 'hidden lg:block' : 'block'}`}>
            <div className="flex items-center justify-between px-1 pb-2 border-b border-stone-200 dark:border-white/10">
              <span className="text-xs font-semibold text-stone-500 dark:text-stone-400">
                أمهات المؤمنين ({filteredMothers.length})
              </span>
              <span className="text-[11px] text-stone-400">رضي الله عنهن</span>
            </div>
            <div className="space-y-1.5 max-h-[680px] overflow-y-auto pl-1">
              {filteredMothers.length === 0 ? (
                <p className="text-sm text-stone-500 py-8 text-center">لا توجد نتائج مطابقة.</p>
              ) : (
                filteredMothers.map((m) => {
                  const active = activeMother.id === m.id;
                  const done = readIds.includes(m.id);
                  const saved = bookmarkedIds.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => openItem(m.id)}
                      className={`w-full text-right rounded-2xl p-3.5 transition-colors cursor-pointer border ${
                        active
                          ? 'bg-[#0F4C3C]/[0.07] dark:bg-[#E8C97A]/[0.1] border-[#0F4C3C]/35 dark:border-[#E8C97A]/40'
                          : 'bg-white dark:bg-white/[0.03] border-stone-200/80 dark:border-white/10 hover:border-stone-300 dark:hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-[#8A6216] dark:text-[#E8C97A] tabular-nums">
                          {String(m.order).padStart(2, '0')} · {m.marriageYear}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {saved && <Bookmark className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />}
                          {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
                        </div>
                      </div>
                      <h3 className="mt-1 font-amiri text-xl font-bold text-stone-900 dark:text-stone-100 leading-snug">
                        {m.name}
                      </h3>
                      <p className="text-xs text-stone-500 dark:text-stone-400 line-clamp-1 mt-0.5">{m.title}</p>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          <article className={`lg:col-span-8 rounded-3xl bg-[#FCFBF8] dark:bg-[#0D1A16] border border-[#E2DACB] dark:border-white/10 p-6 sm:p-9 ${!mobileReaderOpen ? 'hidden lg:block' : 'block'}`}>
            <button
              type="button"
              onClick={() => setMobileReaderOpen(false)}
              className="lg:hidden inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F4C3C] dark:text-[#E8C97A] mb-4 cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              العودة إلى قائمة أمهات المؤمنين
            </button>

            <p className="text-xs font-semibold text-[#8A6216] dark:text-[#E8C97A] tabular-nums mb-2">
              {String(activeMother.order).padStart(2, '0')} / {MOTHERS_OF_BELIEVERS.length} · أمهات المؤمنين وأهل البيت
            </p>
            <h2 className="font-amiri text-3xl sm:text-4xl font-bold text-[#0E3329] dark:text-[#FAF6EC] leading-[1.28]">
              {activeMother.name}
            </h2>
            <p className="mt-1.5 text-base text-stone-600 dark:text-stone-300">{activeMother.title}</p>

            <dl className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 py-3.5 border-y border-stone-200/80 dark:border-white/10 text-xs">
              <div>
                <dt className="text-stone-400 dark:text-stone-500">النسب الكريم</dt>
                <dd className="text-stone-800 dark:text-stone-200 font-medium mt-0.5">{activeMother.lineage}</dd>
              </div>
              <div>
                <dt className="text-stone-400 dark:text-stone-500">الزواج والوفاة</dt>
                <dd className="text-stone-800 dark:text-stone-200 font-medium mt-0.5 tabular-nums">
                  {activeMother.marriageYear} · توفيت {activeMother.deathYear}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-stone-400 dark:text-stone-500">الحكمة التربوية والاجتماعية من الزواج المبارك</dt>
                <dd className="text-stone-800 dark:text-stone-200 font-medium mt-0.5 leading-relaxed">
                  {activeMother.wisdomOfMarriage}
                </dd>
              </div>
            </dl>

            <div className="mt-6">
              {renderReaderToolbar(
                activeMother.id,
                activeMother.name,
                activeMother.title,
                `${activeMother.lineage} · ${activeMother.marriageYear}`,
                activeMother.paragraphs,
                'الفضائل والأثر العلمي',
                activeMother.virtuesAndKnowledge,
                activeMother.lessons,
                activeMother.sources,
                activeMother.quranRefs
              )}
            </div>

            <div className="space-y-5 max-w-3xl text-stone-800 dark:text-stone-200" style={{ fontSize: `${fontScale}px`, lineHeight: 2.05 }}>
              {activeMother.paragraphs.map((para, idx) => (
                <p key={idx} className="leading-[2.05]">
                  {para}
                </p>
              ))}
            </div>

            {renderQuranRefs(activeMother.quranRefs)}

            <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-stone-200/80 dark:border-white/10">
              <div>
                <h3 className="font-amiri text-xl font-bold text-[#0F3D31] dark:text-[#E8C97A] mb-3">
                  الفضائل والمكانة العلمية
                </h3>
                <ul className="space-y-2.5 text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                  {activeMother.virtuesAndKnowledge.map((v, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-[#9B6B16] dark:text-[#E8C97A] mt-1">◆</span>
                      <span>{v}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="font-amiri text-xl font-bold text-[#0F3D31] dark:text-[#E8C97A] mb-3">
                  الدروس التربوية والفقهية
                </h3>
                <ul className="space-y-2.5 text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                  {activeMother.lessons.map((l, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-emerald-700 dark:text-emerald-400 mt-1">✦</span>
                      <span>{l}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <p className="mt-6 pt-4 border-t border-stone-200/70 dark:border-white/10 text-xs text-stone-500 dark:text-stone-400">
              المصادر: {activeMother.sources.join(' · ')}
            </p>

            {renderPrevNext(
              MOTHERS_OF_BELIEVERS.map((m) => ({ id: m.id, label: m.name })),
              activeMother.id
            )}
          </article>
        </div>
      )}

      {/* 5C. EDUCATIONAL & FIQH LESSONS SECTION */}
      {subTab === 'fiqh' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside className={`lg:col-span-4 space-y-2 ${mobileReaderOpen ? 'hidden lg:block' : 'block'}`}>
            <div className="flex items-center justify-between px-1 pb-2 border-b border-stone-200 dark:border-white/10">
              <span className="text-xs font-semibold text-stone-500 dark:text-stone-400">
                فهرس الدروس التعليمية والفقهية ({filteredFiqh.length})
              </span>
              <span className="text-[11px] text-stone-400">ميسّر وموثّق</span>
            </div>
            <div className="space-y-1.5 max-h-[680px] overflow-y-auto pl-1">
              {filteredFiqh.length === 0 ? (
                <p className="text-sm text-stone-500 py-8 text-center">لا توجد دروس مطابقة لبحثك.</p>
              ) : (
                filteredFiqh.map((f) => {
                  const active = activeFiqh.id === f.id;
                  const done = readIds.includes(f.id);
                  const saved = bookmarkedIds.includes(f.id);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => openItem(f.id)}
                      className={`w-full text-right rounded-2xl p-3.5 transition-colors cursor-pointer border ${
                        active
                          ? 'bg-[#0F4C3C]/[0.07] dark:bg-[#E8C97A]/[0.1] border-[#0F4C3C]/35 dark:border-[#E8C97A]/40'
                          : 'bg-white dark:bg-white/[0.03] border-stone-200/80 dark:border-white/10 hover:border-stone-300 dark:hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-[#8A6216] dark:text-[#E8C97A] font-semibold">
                          {f.categoryLabel}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {saved && <Bookmark className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />}
                          {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
                        </div>
                      </div>
                      <h3 className="mt-1 font-amiri text-xl font-bold text-stone-900 dark:text-stone-100 leading-snug">
                        {f.title}
                      </h3>
                      <p className="text-xs text-stone-500 dark:text-stone-400 line-clamp-1 mt-0.5">{f.subtitle}</p>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          <article className={`lg:col-span-8 rounded-3xl bg-[#FCFBF8] dark:bg-[#0D1A16] border border-[#E2DACB] dark:border-white/10 p-6 sm:p-9 ${!mobileReaderOpen ? 'hidden lg:block' : 'block'}`}>
            <button
              type="button"
              onClick={() => setMobileReaderOpen(false)}
              className="lg:hidden inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F4C3C] dark:text-[#E8C97A] mb-4 cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              العودة إلى الدروس الفقهية
            </button>

            <p className="text-xs font-semibold text-[#8A6216] dark:text-[#E8C97A] tabular-nums mb-2">
              الدرس {String(activeFiqh.order).padStart(2, '0')} · {activeFiqh.categoryLabel}
            </p>
            <h2 className="font-amiri text-3xl sm:text-4xl font-bold text-[#0E3329] dark:text-[#FAF6EC] leading-[1.28]">
              {activeFiqh.title}
            </h2>
            <p className="mt-1.5 text-base text-stone-600 dark:text-stone-300">{activeFiqh.subtitle}</p>

            {/* Clear Fiqh Principle Summary */}
            <div className="mt-5 rounded-2xl bg-[#F4F0E6] dark:bg-white/[0.04] border border-[#E2D8C1] dark:border-white/10 p-4 sm:p-5">
              <p className="text-xs font-bold text-[#0F4C3C] dark:text-[#E8C97A] mb-1">
                الخلاصة الفقهية الميسّرة
              </p>
              <p className="text-sm sm:text-base text-stone-800 dark:text-stone-200 leading-relaxed font-medium">
                {activeFiqh.rulingSummary}
              </p>
            </div>

            <div className="mt-6">
              {renderReaderToolbar(
                activeFiqh.id,
                activeFiqh.title,
                activeFiqh.subtitle,
                `${activeFiqh.categoryLabel} · خلاصة فقهية ميسرة`,
                activeFiqh.paragraphs,
                'خطوات التطبيق العملي',
                activeFiqh.practicalSteps,
                activeFiqh.commonMistakes,
                activeFiqh.sources,
                activeFiqh.quranRefs
              )}
            </div>

            <div className="space-y-5 max-w-3xl text-stone-800 dark:text-stone-200" style={{ fontSize: `${fontScale}px`, lineHeight: 2.05 }}>
              {activeFiqh.paragraphs.map((para, idx) => (
                <p key={idx} className="leading-[2.05]">
                  {para}
                </p>
              ))}
            </div>

            {renderQuranRefs(activeFiqh.quranRefs)}

            <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-stone-200/80 dark:border-white/10">
              <div>
                <h3 className="font-amiri text-xl font-bold text-[#0F3D31] dark:text-[#E8C97A] mb-3">
                  خطوات التطبيق العملي
                </h3>
                <ul className="space-y-2.5 text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                  {activeFiqh.practicalSteps.map((s, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-emerald-700 dark:text-emerald-400 mt-1">✦</span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="font-amiri text-xl font-bold text-[#8A3B1E] dark:text-[#F0AE89] mb-3">
                  أخطاء شائعة يُنبَّه عليها
                </h3>
                <ul className="space-y-2.5 text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                  {activeFiqh.commonMistakes.map((m, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-amber-700 dark:text-amber-400 mt-1">◆</span>
                      <span>{m}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <p className="mt-6 pt-4 border-t border-stone-200/70 dark:border-white/10 text-xs text-stone-500 dark:text-stone-400">
              المصادر: {activeFiqh.sources.join(' · ')}
            </p>

            {renderPrevNext(
              FIQH_EDUCATIONAL_LESSONS.map((f) => ({ id: f.id, label: f.title })),
              activeFiqh.id
            )}
          </article>
        </div>
      )}

      {/* 6. SHAMAIL, AHL AL-BAYT & MIRACLES */}
      {subTab === 'shamail' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredShamail.map((item) => (
            <article
              key={item.id}
              className="rounded-3xl bg-[#FCFBF8] dark:bg-[#0D1A16] border border-[#E2DACB] dark:border-white/10 p-6 sm:p-7 flex flex-col"
            >
              <p className="text-xs font-semibold text-[#8A6216] dark:text-[#E8C97A] mb-2">
                {item.categoryLabel}
              </p>
              <h3 className="font-amiri text-2xl font-bold text-[#0E3329] dark:text-[#FAF6EC] leading-snug">
                {item.title}
              </h3>
              <p className="mt-2.5 text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                {item.summary}
              </p>
              <ul className="mt-4 pt-4 border-t border-stone-200/80 dark:border-white/10 space-y-2.5 text-sm text-stone-700 dark:text-stone-300 leading-relaxed flex-1">
                {item.details.map((d, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-emerald-700 dark:text-emerald-400 mt-1 shrink-0">✦</span>
                    <span>{d}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-5 pt-3 border-t border-stone-200/60 dark:border-white/10 text-xs text-stone-500 dark:text-stone-400">
                المصدر: {item.source}
              </p>
            </article>
          ))}
        </div>
      )}

      {/* 7. INTERACTIVE QUIZ */}
      {subTab === 'quiz' && (
        <section className="max-w-3xl mx-auto rounded-3xl bg-[#FCFBF8] dark:bg-[#0D1A16] border border-[#E2DACB] dark:border-white/10 p-6 sm:p-9 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-stone-200/80 dark:border-white/10">
            <div>
              <h2 className="font-amiri text-2xl sm:text-3xl font-bold text-[#0E3329] dark:text-[#FAF6EC]">
                اختبر معلوماتك في السيرة وقصص الأنبياء
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 tabular-nums">
                أفضل نتيجة لك: {quizBest}% · الأسئلة: {quizQuestions.length}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['all', 'الكل'],
                  ['seerah', 'السيرة'],
                  ['prophets', 'الأنبياء'],
                  ['battles', 'الغزوات'],
                  ['righteous', 'الصالحون'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => resetQuiz(key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer border whitespace-nowrap shrink-0 transition-colors ${
                    quizCategory === key
                      ? 'bg-[#0F4C3C] text-white border-[#0F4C3C] dark:bg-[#E8C97A] dark:text-[#10261F] dark:border-[#E8C97A]'
                      : 'bg-white dark:bg-white/[0.04] text-stone-700 dark:text-stone-300 border-stone-200 dark:border-white/10'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {quizDone ? (
            <div className="text-center py-6 space-y-4">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-[#0F4C3C]/10 dark:bg-[#E8C97A]/15 flex items-center justify-center">
                <Award className="w-8 h-8 text-[#0F4C3C] dark:text-[#E8C97A]" />
              </div>
              <h3 className="font-amiri text-3xl font-bold text-[#0E3329] dark:text-[#FAF6EC]">
                أحسنت! نتيجتك {quizScore} من {quizQuestions.length}
              </h3>
              <p className="text-sm text-stone-600 dark:text-stone-300 tabular-nums">
                النسبة المئوية: {Math.round((quizScore / quizQuestions.length) * 100)}%
              </p>
              <button
                type="button"
                onClick={() => resetQuiz()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F4C3C] hover:bg-[#0B3A2E] text-white text-sm font-semibold cursor-pointer transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                إعادة الاختبار
              </button>
            </div>
          ) : quizQuestions[quizIndex] ? (
            <div className="space-y-5">
              <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                <span>
                  السؤال {quizIndex + 1} من {quizQuestions.length} · {quizQuestions[quizIndex].categoryLabel}
                </span>
                <span>النقاط: {quizScore}</span>
              </div>
              <div className="h-1.5 rounded-full bg-stone-200 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#0F4C3C] dark:bg-[#E8C97A] transition-all duration-300"
                  style={{ width: `${((quizIndex + 1) / quizQuestions.length) * 100}%` }}
                />
              </div>

              <h3 className="font-amiri text-2xl sm:text-[26px] font-bold text-stone-900 dark:text-stone-100 leading-relaxed">
                {quizQuestions[quizIndex].question}
              </h3>

              <div className="grid grid-cols-1 gap-2.5">
                {quizQuestions[quizIndex].options.map((opt, idx) => {
                  const chosen = selectedOption === idx;
                  const isCorrect = idx === quizQuestions[quizIndex].correctIndex;
                  let cls =
                    'bg-white dark:bg-white/[0.04] border-stone-200 dark:border-white/10 text-stone-800 dark:text-stone-100 hover:border-[#0F4C3C]/50';
                  if (selectedOption !== null) {
                    if (isCorrect) {
                      cls = 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-600 text-emerald-900 dark:text-emerald-200';
                    } else if (chosen) {
                      cls = 'bg-rose-50 dark:bg-rose-950/50 border-rose-500 text-rose-900 dark:text-rose-200';
                    } else {
                      cls = 'bg-white/60 dark:bg-white/[0.02] border-stone-200/70 dark:border-white/5 text-stone-400';
                    }
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={selectedOption !== null}
                      onClick={() => handleQuizAnswer(idx)}
                      className={`w-full text-right rounded-2xl border px-4 py-3.5 text-sm sm:text-base font-medium transition-colors cursor-pointer disabled:cursor-default ${cls}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {selectedOption !== null && (
                <div className="rounded-2xl bg-[#F8F5EE] dark:bg-white/[0.04] border border-[#E4DCCA] dark:border-white/10 p-4 space-y-1.5">
                  <p className="text-sm font-semibold text-[#0E3329] dark:text-[#F2D384]">
                    {selectedOption === quizQuestions[quizIndex].correctIndex ? 'إجابة صحيحة' : 'توضيح الإجابة الصحيحة'}
                  </p>
                  <p className="text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                    {quizQuestions[quizIndex].explanation}
                  </p>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">
                    المصدر: {quizQuestions[quizIndex].source}
                  </p>
                  <div className="pt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={handleQuizNext}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F4C3C] hover:bg-[#0B3A2E] text-white text-xs font-semibold cursor-pointer"
                    >
                      {quizIndex + 1 >= quizQuestions.length ? 'عرض النتيجة النهائية' : 'السؤال التالي'}
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </section>
      )}
    </div>
  );
};
