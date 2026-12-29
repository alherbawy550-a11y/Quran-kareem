import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  ImagePlus,
  Loader2,
  Maximize2,
  Minimize2,
  Mic,
  Minus,
  Plus,
  RotateCcw,
  Send,
  Share2,
  ShieldAlert,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ActiveTab, KhutbahWebSource } from '../types/app';
import { useAudio } from '../contexts/AudioContext';
import {
  base64AudioToBlobUrl,
  blobToBase64,
  getBestAudioMimeType,
  getMicErrorMessage,
  postKhutbahApi,
  prepareAttachmentFiles,
} from '../lib/khutbahMedia';
import { sanitizeHttpsUrl } from '../lib/security';

export type AssistantMode = 'ask' | 'verify' | 'ayah_study';
type DrawerTab = AssistantMode | 'saved';

interface SmartAssistantResult {
  answer: string;
  verificationStatus: 'verified_high' | 'verified_medium' | 'needs_review' | 'caution_weak';
  verificationLabel: string;
  checkedPoints: string[];
  sourcesMentioned: string[];
  authenticAlternative?: string;
  caveat: string;
  followUps: string[];
  webSources: KhutbahWebSource[];
  searchUsed: boolean;
  searchFallbackUsed?: boolean;
}

interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  mode: AssistantMode;
  text: string;
  imagePreview?: string;
  result?: SmartAssistantResult;
  createdAtMs: number;
}

interface SavedAnswer {
  id: string;
  question: string;
  mode: AssistantMode;
  answer: string;
  verificationLabel: string;
  verificationStatus: SmartAssistantResult['verificationStatus'];
  sourcesMentioned: string[];
  savedAtMs: number;
}

interface SmartAssistantWidgetProps {
  activeTab: ActiveTab;
}

const CONTEXT_LABELS: Partial<Record<ActiveTab, string>> = {
  home: 'الرئيسية',
  mushaf: 'المصحف الشريف',
  recitations: 'التلاوات الصوتية',
  seasons: 'المواسم المباركة',
  khutbah: 'مُعدّ الخطب',
  lessons: 'الدروس وموسوعة التجويد',
  videos: 'الفيديوهات',
  library: 'المكتبة والكتب',
  wellness: 'زاد الصحة والمشروبات النبوية',
  tasbeeh: 'السبحة والأذكار',
  prayers: 'مواقيت الصلاة والقبلة',
  community: 'الخواطر والمجتمع',
  account: 'حسابي',
};

const MODE_LABELS: Record<AssistantMode, string> = {
  ask: 'سؤال',
  verify: 'تحقّق',
  ayah_study: 'تحليل آية',
};

const QUICK_PROMPTS: Record<AssistantMode, string[]> = {
  ask: [
    'ما الفرق بين الإخفاء الحقيقي والإظهار الحلقي بأمثلة من المصحف؟',
    'ما شروط سجود السهو ومتى يكون قبل السلام أو بعده؟',
    'ضع لي خطة هادئة لختم القرآن الكريم في 30 يوماً',
    'ما فضل قراءة سورة الملك قبل النوم؟',
  ],
  verify: [
    'اللهم بارك لنا في رجب وشعبان وبلغنا رمضان',
    'من قرأ سورة الكهف يوم الجمعة أضاء له من النور ما بين الجمعتين',
    'صوموا تصحوا',
    'هل استخدام معجون الأسنان يُفطّر الصائم؟',
  ],
  ayah_study: [
    '﴿ إِنَّ مَعَ الْعُسْرِ يُسْرًا ﴾ — الشرح: 6',
    '﴿ وَمَن يَتَّقِ اللَّهَ يَجْعَل لَّهُ مَخْرَجًا ﴾ — الطلاق: 2',
    '﴿ أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ ﴾ — الرعد: 28',
    '﴿ وَقُل رَّبِّ زِدْنِي عِلْمًا ﴾ — طه: 114',
  ],
};

const STATUS_TEXT_CLASS: Record<SmartAssistantResult['verificationStatus'], string> = {
  verified_high: 'text-[#144535] dark:text-[#84C9AF]',
  verified_medium: 'text-[#1F5A4C] dark:text-[#8FD1C1]',
  needs_review: 'text-[#8A6A2F] dark:text-[#E4C98B]',
  caution_weak: 'text-[#9F2D20] dark:text-[#F29B92]',
};

const HISTORY_STORAGE_KEY = 'mishkat_smart_assistant_v2';
const SAVED_STORAGE_KEY = 'mishkat_saved_assistant_v1';
const FONT_STORAGE_KEY = 'mishkat_assistant_font_v1';

function loadSavedMessages(): AssistantMessage[] {
  try {
    const raw = sessionStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AssistantMessage[]).slice(-24) : [];
  } catch {
    return [];
  }
}

function loadSavedAnswers(): SavedAnswer[] {
  try {
    const raw = localStorage.getItem(SAVED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedAnswer[]).slice(0, 60) : [];
  } catch {
    return [];
  }
}

function loadFontSize(): number {
  try {
    const n = Number(localStorage.getItem(FONT_STORAGE_KEY));
    if (Number.isFinite(n) && n >= 12 && n <= 19) return n;
  } catch {
    // ignore
  }
  return 13.5;
}

function formatTimeShort(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

/** Custom Islamic geometric emblem: 8-point octagonal seal framing a serene Mishkat lantern */
const MishkatEmblemIcon: React.FC<{ className?: string; animated?: boolean }> = ({
  className = 'w-6 h-6',
  animated = false,
}) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Rotating 8-point octagonal Islamic seal */}
    <g className={animated ? 'assistant-ring-spin' : undefined}>
      <rect
        x="5.5"
        y="5.5"
        width="21"
        height="21"
        rx="2.5"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeOpacity="0.72"
      />
      <rect
        x="5.5"
        y="5.5"
        width="21"
        height="21"
        rx="2.5"
        transform="rotate(45 16 16)"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeOpacity="0.72"
      />
    </g>
    {/* Central lantern silhouette */}
    <path
      d="M16 9.2V11.2M13.5 11.2H18.5M14 11.2C12.3 13 11.7 15.2 12.2 17.6C12.6 19.3 14.1 20.6 16 20.6C17.9 20.6 19.4 19.3 19.8 17.6C20.3 15.2 19.7 13 18 11.2M13.4 20.6H18.6M14.4 22.4H17.6"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Warm glowing flame core */}
    <path
      d="M16 13.4C14.85 14.9 14.65 16.5 15.35 17.35C15.7 17.8 16.3 17.8 16.65 17.35C17.35 16.5 17.15 14.9 16 13.4Z"
      fill="currentColor"
      className={animated ? 'assistant-flame-flicker' : undefined}
    />
  </svg>
);

export const SmartAssistantWidget: React.FC<SmartAssistantWidgetProps> = ({ activeTab }) => {
  const { currentTrack } = useAudio();
  const hasAudioBar = Boolean(currentTrack);

  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [tab, setTab] = useState<DrawerTab>('ask');
  const [useSearch, setUseSearch] = useState(false);
  const [input, setInput] = useState('');
  const [fontSize, setFontSize] = useState<number>(loadFontSize);
  const [messages, setMessages] = useState<AssistantMessage[]>(loadSavedMessages);
  const [savedAnswers, setSavedAnswers] = useState<SavedAnswer[]>(loadSavedAnswers);
  const [loading, setLoading] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const requestAbortRef = useRef<AbortController | null>(null);
  const lastRequestRef = useRef<{ text: string; mode: AssistantMode; useSearch: boolean } | null>(null);

  // Image attachment state
  const [imageDraft, setImageDraft] = useState<{
    name: string;
    mimeType: string;
    dataBase64: string;
    previewUrl: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Voice recording (STT) state
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  // Voice reading (TTS) state
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [ttsLoadingId, setTtsLoadingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const activeMode: AssistantMode = tab === 'saved' ? 'ask' : tab;

  // Persist messages, bookmarks & font preference
  useEffect(() => {
    try {
      // Strip base64 preview images before saving to sessionStorage to respect storage limits
      const lightMessages = messages.slice(-24).map(({ imagePreview: _img, ...rest }) => rest);
      sessionStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(lightMessages));
    } catch {
      // ignore
    }
  }, [messages]);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(savedAnswers.slice(0, 60)));
    } catch {
      // ignore
    }
  }, [savedAnswers]);

  useEffect(() => {
    try {
      localStorage.setItem(FONT_STORAGE_KEY, String(fontSize));
    } catch {
      // ignore
    }
  }, [fontSize]);

  // Keyboard shortcuts: Ctrl/Cmd+K toggles assistant, Esc closes
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === 'Escape' && open) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  // Scroll & focus on open
  useEffect(() => {
    if (open && tab !== 'saved') {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      window.setTimeout(() => inputRef.current?.focus(), 80);
    }
  }, [open, tab, messages.length, loading]);

  // Clean up TTS audio on unmount
  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    };
  }, []);

  const stopSpeaking = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    setSpeakingId(null);
  };

  const handleToggleSpeak = async (msg: AssistantMessage) => {
    if (speakingId === msg.id) {
      stopSpeaking();
      return;
    }
    if (ttsLoadingId) return;
    stopSpeaking();
    setError(null);
    setTtsLoadingId(msg.id);
    try {
      const res = await postKhutbahApi<{ audioBase64?: string; mimeType?: string }>(
        '/api/khutbah/speak',
        {
          text: msg.text.slice(0, 1200),
          voice: 'Charon',
          style: 'قارئ عربي فصيح بصوت دافئ هادئ واضح المخارج',
        }
      );
      if (!res.ok || !res.data?.audioBase64) {
        setError(res.error || 'تعذّر قراءة الإجابة صوتياً الآن.');
        return;
      }
      const url = base64AudioToBlobUrl(res.data.audioBase64, res.data.mimeType || 'audio/wav');
      audioUrlRef.current = url;
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => stopSpeaking();
      audio.onerror = () => {
        stopSpeaking();
        setError('تعذّر تشغيل الصوت.');
      };
      setSpeakingId(msg.id);
      await audio.play();
    } catch {
      stopSpeaking();
      setError('تعذّر الاتصال بخدمة القراءة الصوتية.');
    } finally {
      setTtsLoadingId(null);
    }
  };

  const handleSendRef = useRef<
    (overrideText?: string, overrideMode?: AssistantMode, overrideSearch?: boolean) => Promise<void>
  >(async () => {});

  useEffect(() => {
    if (!loading) {
      setElapsedSec(0);
      return;
    }
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [loading]);

  useEffect(() => {
    return () => {
      requestAbortRef.current?.abort();
    };
  }, []);

  const handleCancelRequest = () => {
    requestAbortRef.current?.abort();
    requestAbortRef.current = null;
    setLoading(false);
    setElapsedSec(0);
    setError('تم إلغاء الطلب. يمكنك إعادة السؤال في أي وقت.');
  };

  const handleSend = async (
    overrideText?: string,
    overrideMode?: AssistantMode,
    overrideSearch?: boolean
  ) => {
    const effectiveMode = overrideMode ?? activeMode;
    const text = (overrideText ?? input).trim();
    const attached = overrideText ? null : imageDraft;
    if (loading) return;
    if (text.length < 2 && !attached) {
      setError('اكتب سؤالك أو العبارة (حرفين على الأقل) ثم اضغط إرسال.');
      return;
    }

    const effectiveSearch = overrideSearch ?? useSearch;
    lastRequestRef.current = { text, mode: effectiveMode, useSearch: effectiveSearch };

    setError(null);
    if (tab === 'saved') setTab(effectiveMode);

    const userMsg: AssistantMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      mode: effectiveMode,
      text: text || 'افحص الصورة المرفقة واشرح مضمونها بأمانة علمية.',
      imagePreview: attached?.previewUrl,
      createdAtMs: Date.now(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!overrideText) {
      setInput('');
      setImageDraft(null);
    }

    requestAbortRef.current?.abort();
    const controller = new AbortController();
    requestAbortRef.current = controller;
    setLoading(true);
    setElapsedSec(0);

    try {
      const res = await postKhutbahApi<{ result?: SmartAssistantResult }>(
        '/api/khutbah/assistant',
        {
          question: text,
          mode: effectiveMode,
          useSearchGrounding: effectiveSearch,
          pageContext: CONTEXT_LABELS[activeTab] || 'مشكاة',
          attachment: attached
            ? { mimeType: attached.mimeType, dataBase64: attached.dataBase64 }
            : undefined,
          history: nextHistory.slice(-6).map((m) => ({
            role: m.role,
            text: m.text,
          })),
        },
        { signal: controller.signal, timeoutMs: 35_000 }
      );

      if (res.aborted) return;

      if (!res.ok || !res.data?.result) {
        setError(res.error || 'تعذّر الحصول على إجابة حالياً. حاول مجدداً.');
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          mode: effectiveMode,
          text: res.data!.result!.answer,
          result: res.data!.result,
          createdAtMs: Date.now(),
        },
      ]);
    } catch {
      setError('تعذّر الاتصال بالخادم. تحقق من اتصالك وأعد المحاولة.');
    } finally {
      if (requestAbortRef.current === controller) {
        requestAbortRef.current = null;
        setLoading(false);
      }
    }
  };

  handleSendRef.current = handleSend;

  // Listen to external triggers from Lessons, Tajweed Encyclopedia & Mushaf
  useEffect(() => {
    const onExternalOpen = (e: Event) => {
      const detail = (e as CustomEvent<{ question?: string; mode?: AssistantMode }>).detail;
      setOpen(true);
      const nextMode: AssistantMode =
        detail?.mode === 'verify' || detail?.mode === 'ayah_study' ? detail.mode : 'ask';
      setTab(nextMode);
      if (detail?.question) {
        setInput(detail.question);
        void handleSendRef.current(detail.question, nextMode);
      }
    };
    window.addEventListener('mishkat-open-assistant', onExternalOpen);
    return () => window.removeEventListener('mishkat-open-assistant', onExternalOpen);
  }, []);

  const handleImagePick = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    const file = files[0];
    if (!file.type.startsWith('image/')) {
      setError('يمكن إرفاق صور فقط (JPG / PNG / WebP) لتحليلها.');
      return;
    }
    const prepared = await prepareAttachmentFiles(files, 0);
    const item = prepared.items[0];
    if (prepared.error || !item || !item.dataBase64 || !item.previewUrl) {
      setError(prepared.error || 'تعذّر تجهيز الصورة.');
      return;
    }
    setImageDraft({
      name: item.name,
      mimeType: item.mimeType,
      dataBase64: item.dataBase64,
      previewUrl: item.previewUrl,
    });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleToggleVoice = async () => {
    setError(null);
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('المتصفح لا يدعم تسجيل الصوت مباشرة.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = getBestAudioMimeType();
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 600) return;
        setTranscribing(true);
        try {
          const dataBase64 = await blobToBase64(blob);
          const res = await postKhutbahApi<{ transcript?: string }>('/api/khutbah/transcribe', {
            dataBase64,
            mimeType: (blob.type || 'audio/webm').split(';')[0].trim(),
          });
          if (!res.ok || !res.data?.transcript) {
            setError(res.error || 'تعذّر تفريغ الصوت.');
            return;
          }
          setInput(res.data.transcript);
        } catch {
          setError('تعذّر إرسال الصوت للتفريغ.');
        } finally {
          setTranscribing(false);
        }
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch (err) {
      setError(getMicErrorMessage(err));
    }
  };

  const handleCopy = async (id: string, text: string, sources?: string[]) => {
    const srcLines = sources?.length ? `\n\nالمصادر:\n- ${sources.join('\n- ')}` : '';
    try {
      await navigator.clipboard.writeText(`${text}${srcLines}`);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  };

  const findPrecedingQuestion = (idx: number): string => {
    for (let i = idx - 1; i >= 0; i--) {
      if (messages[i]?.role === 'user') return messages[i].text;
    }
    return 'سؤال في منصة مشكاة';
  };

  const isAnswerSaved = (msgId: string) => savedAnswers.some((s) => s.id === msgId);

  const handleToggleSave = (msg: AssistantMessage, idx: number) => {
    if (!msg.result) return;
    if (isAnswerSaved(msg.id)) {
      setSavedAnswers((prev) => prev.filter((s) => s.id !== msg.id));
      return;
    }
    const item: SavedAnswer = {
      id: msg.id,
      question: findPrecedingQuestion(idx),
      mode: msg.mode,
      answer: msg.text,
      verificationLabel: msg.result.verificationLabel,
      verificationStatus: msg.result.verificationStatus,
      sourcesMentioned: msg.result.sourcesMentioned,
      savedAtMs: Date.now(),
    };
    setSavedAnswers((prev) => [item, ...prev].slice(0, 60));
  };

  const handleShareWhatsApp = (text: string, sources?: string[]) => {
    const srcBlock = sources?.length ? `\n\nالمصادر: ${sources.join(' · ')}` : '';
    const full = `${text.slice(0, 1200)}${srcBlock}\n\n— عبر منصة مشكاة للقرآن الكريم`;
    const safeUrl = sanitizeHttpsUrl(`https://wa.me/?text=${encodeURIComponent(full)}`);
    if (!safeUrl) return;
    const link = document.createElement('a');
    link.href = safeUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <>
      {/* Bespoke Animated Mishkat Seal Launcher — anchored strictly to the bottom-left corner edge */}
      {!open && (
        <div
          className={`fixed left-3.5 sm:left-4 z-40 group transition-all duration-200 ${
            hasAudioBar ? 'bottom-24' : 'bottom-4 sm:bottom-5'
          }`}
        >
          <div className="relative assistant-float">
            {/* Soft breathing golden aura ring */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-0.5 rounded-2xl border border-[#C9A45C]/65 assistant-aura-pulse"
            />
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label="افتح مساعد مشكاة الذكي والتحقق من الإجابات"
              className="relative w-[54px] h-[54px] rounded-2xl bg-gradient-to-br from-[#0F766E] via-[#0B6B4F] to-[#084539] hover:from-[#11877E] hover:via-[#0E7D5C] hover:to-[#0A5445] text-[#FDE68A] border border-[#EAB308]/80 hover:border-[#FDE047] shadow-[0_12px_30px_-6px_rgba(11,107,79,0.58),0_0_20px_-6px_rgba(234,179,8,0.5)] hover:shadow-[0_16px_36px_-6px_rgba(15,118,110,0.68),0_0_26px_-4px_rgba(250,204,21,0.7)] flex items-center justify-center transition-all duration-300 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EAB308] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FCF8EE] dark:focus-visible:ring-offset-[#091314]"
            >
              {/* Tiny golden corner diamond accent */}
              <span
                aria-hidden="true"
                className="absolute -top-1 -right-1 w-2.5 h-2.5 rotate-45 rounded-[2px] bg-gradient-to-br from-[#FFF2BF] to-[#C9972E] border border-[#144535] dark:border-[#101714] shadow-sm gold-spark"
              />
              <MishkatEmblemIcon
                animated
                className="w-7 h-7 transition-transform duration-300 group-hover:scale-110"
              />
            </button>
          </div>

          {/* Hover tooltip positioned out of layout flow so it never pushes the icon toward center */}
          <span
            aria-hidden="true"
            className="hidden sm:inline-block absolute left-full top-1/2 -translate-y-1/2 ml-2.5 pointer-events-none opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200 px-3 py-1.5 rounded-lg bg-[#144535] dark:bg-[#192822] text-[#FBF9F4] dark:text-[#F2D99B] border border-[#C9A45C]/50 text-[11px] font-semibold whitespace-nowrap shadow-lg"
          >
            اسأل مشكاة
            <span className="text-white/65 dark:text-[#A9B1A9] mr-1.5 font-normal">Ctrl+K</span>
          </span>
        </div>
      )}

      {/* Editorial Assistant Drawer */}
      {open && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label="مساعد مشكاة — السؤال والتحقق وتحليل الآيات"
          className={`fixed z-50 flex flex-col rounded-2xl border border-[#D8D0C1] dark:border-[#2C3D35] bg-[#FBF9F4] dark:bg-[#111915] shadow-[0_24px_64px_-16px_rgba(10,26,20,0.45)] overflow-hidden transition-[width,height] duration-200 ${
            expanded
              ? 'inset-3 sm:inset-auto sm:bottom-6 sm:left-6 sm:w-[min(92vw,760px)] sm:h-[min(86vh,780px)]'
              : `left-3 right-3 sm:left-6 sm:right-auto sm:w-[440px] h-[min(80vh,650px)] ${
                  hasAudioBar ? 'bottom-24' : 'bottom-4 sm:bottom-6'
                }`
          }`}
        >
          {/* Header — vibrant royal emerald & sapphire-teal sanctuary bar */}
          <div className="px-4 py-3 bg-gradient-to-l from-[#0B6B4F] via-[#0E5E5F] to-[#0F4C5C] text-[#FEFCE8] border-b border-[#EAB308]/40 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl border border-[#C9A45C]/45 bg-[#0E3327] dark:bg-[#101A15] flex items-center justify-center text-[#E8CE96] shrink-0">
                <MishkatEmblemIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="font-serif-ar text-lg font-bold leading-tight truncate text-white">
                  مساعد مشكاة
                </h2>
                <p className="text-[10.5px] text-white/75 truncate">
                  {CONTEXT_LABELS[activeTab] || 'مشكاة'} · سؤال وتحقق وتحليل آيات
                </p>
              </div>
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setFontSize((s) => Math.max(12, s - 1))}
                title="تصغير الخط"
                aria-label="تصغير خط الإجابات"
                className="w-7 h-7 rounded-lg text-white/75 hover:bg-white/10 hover:text-white flex items-center justify-center"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setFontSize((s) => Math.min(19, s + 1))}
                title="تكبير الخط"
                aria-label="تكبير خط الإجابات"
                className="w-7 h-7 rounded-lg text-white/75 hover:bg-white/10 hover:text-white flex items-center justify-center"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                title={expanded ? 'تصغير النافذة' : 'توسيع النافذة'}
                aria-label={expanded ? 'تصغير نافذة المساعد' : 'توسيع نافذة المساعد'}
                className="hidden sm:flex w-7 h-7 rounded-lg text-white/75 hover:bg-white/10 hover:text-white items-center justify-center"
              >
                {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
              {messages.length > 0 && tab !== 'saved' && (
                <button
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    setMessages([]);
                    setError(null);
                  }}
                  title="مسح المحادثة"
                  aria-label="مسح المحادثة"
                  className="w-7 h-7 rounded-lg text-white/75 hover:bg-white/10 hover:text-white flex items-center justify-center"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setOpen(false);
                }}
                aria-label="إغلاق المساعد"
                className="w-7 h-7 rounded-lg text-white/80 hover:bg-white/10 hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Clean Segmented Tabs + Search Toggle */}
          <div className="px-3 py-2 bg-[#F3EFE6] dark:bg-[#0E1512] border-b border-[#E5DFD3] dark:border-[#24322B] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1 min-w-0 overflow-x-auto">
              {(
                [
                  { id: 'ask', label: 'سؤال' },
                  { id: 'verify', label: 'تحقّق' },
                  { id: 'ayah_study', label: 'تحليل آية' },
                  {
                    id: 'saved',
                    label: savedAnswers.length > 0 ? `المحفوظات (${savedAnswers.length})` : 'المحفوظات',
                  },
                ] as { id: DrawerTab; label: string }[]
              ).map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTab(item.id);
                      setError(null);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                      active
                        ? 'bg-[#FFFFFF] dark:bg-[#1E2C25] text-[#144535] dark:text-[#E8CE96] shadow-xs border border-[#DED7C7] dark:border-[#32463C]'
                        : 'text-[#5C615B] dark:text-[#9CA79F] hover:text-[#1B1E1C] dark:hover:text-[#F2EFE9]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {tab !== 'saved' && (
              <button
                type="button"
                onClick={() => setUseSearch((v) => !v)}
                title="تفعيل البحث المباشر في الويب (قد يكون أبطأ قليلاً)"
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                  useSearch
                    ? 'bg-[#144535] text-white dark:bg-[#C9A45C] dark:text-[#101714]'
                    : 'text-[#5C615B] dark:text-[#9CA79F] hover:bg-[#E7E1D4] dark:hover:bg-[#1C2822]'
                }`}
              >
                <Globe className="w-3 h-3" />
                بحث حي
              </button>
            )}
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            {tab === 'saved' ? (
              savedAnswers.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <Bookmark className="w-7 h-7 mx-auto text-[#B7B0A1] dark:text-[#4C5C54]" />
                  <p className="text-sm font-semibold text-[#1B1E1C] dark:text-[#F2EFE9]">
                    لا توجد إجابات محفوظة بعد
                  </p>
                  <p className="text-xs text-[#5C615B] dark:text-[#9CA79F] max-w-xs mx-auto leading-relaxed">
                    اضغط زر «حفظ» أسفل أي إجابة أو تحقق علمي لتعود إليه بسرعة في أي وقت.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#E5DFD3] dark:divide-[#24322B]">
                  {savedAnswers.map((item) => (
                    <article key={item.id} className="py-4 first:pt-0 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-0.5 min-w-0">
                          <div className="text-[11px] text-[#8A6A2F] dark:text-[#C9A45C] flex items-center gap-1.5">
                            <span>{MODE_LABELS[item.mode]}</span>
                            <span aria-hidden="true">·</span>
                            <span>{item.verificationLabel}</span>
                          </div>
                          <h3 className="text-xs font-semibold text-[#1B1E1C] dark:text-[#F2EFE9] leading-snug">
                            {item.question}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSavedAnswers((prev) => prev.filter((s) => s.id !== item.id))}
                          aria-label="حذف من المحفوظات"
                          className="p-1.5 rounded-lg text-[#5C615B] hover:text-[#9F2D20] shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p
                        className="whitespace-pre-line text-[#2D332F] dark:text-[#E2DFD7] leading-[1.85]"
                        style={{ fontSize: `${fontSize}px` }}
                      >
                        {item.answer}
                      </p>
                      {item.sourcesMentioned.length > 0 && (
                        <p className="text-[11px] text-[#5C615B] dark:text-[#9CA79F]">
                          المصادر: {item.sourcesMentioned.join(' · ')}
                        </p>
                      )}
                      <div className="flex items-center gap-4 pt-1 text-[11px] text-[#5C615B] dark:text-[#9CA79F]">
                        <button
                          type="button"
                          onClick={() => void handleCopy(item.id, item.answer, item.sourcesMentioned)}
                          className="inline-flex items-center gap-1 hover:text-[#144535] dark:hover:text-[#E8CE96]"
                        >
                          {copiedId === item.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          {copiedId === item.id ? 'تم النسخ' : 'نسخ'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleShareWhatsApp(item.answer, item.sourcesMentioned)}
                          className="inline-flex items-center gap-1 hover:text-[#144535] dark:hover:text-[#E8CE96]"
                        >
                          <Share2 className="w-3 h-3" />
                          مشاركة واتساب
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )
            ) : messages.length === 0 ? (
              <div className="space-y-5 py-2">
                <div className="space-y-1.5 border-b border-[#E5DFD3] dark:border-[#24322B] pb-4">
                  <h3 className="font-serif-ar text-xl font-bold text-[#144535] dark:text-[#E8CE96]">
                    {activeMode === 'verify'
                      ? 'تحقّق من صحة الحديث أو المعلومة'
                      : activeMode === 'ayah_study'
                      ? 'تحليل وتفسير وتجويد الآية'
                      : 'بماذا أساعدك اليوم؟'}
                  </h3>
                  <p className="text-xs leading-[1.85] text-[#5C615B] dark:text-[#A9B1A9]">
                    {activeMode === 'verify'
                      ? 'ألصق حديثاً أو إجابة منتشرة أو ارفع صورة لها لبيان الدرجة العلمية والمصدر والبديل الصحيح إن كانت ضعيفة.'
                      : activeMode === 'ayah_study'
                      ? 'اكتب أي آية قرآنية أو اضغط «تحليل الآية» داخل المصحف للحصول على التفسير الميسر وأحكام التجويد ولطيفة بيانية.'
                      : 'إجابات سريعة وموثّقة في القرآن والتفسير والتجويد والفقه الميسر والسيرة، مع دعم الصوت والصور.'}
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="text-[11px] font-medium text-[#5C615B] dark:text-[#9CA79F]">
                    أمثلة جاهزة للبدء
                  </p>
                  <div className="divide-y divide-[#E5DFD3] dark:divide-[#24322B] border-y border-[#E5DFD3] dark:border-[#24322B]">
                    {QUICK_PROMPTS[activeMode].map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void handleSend(prompt, activeMode)}
                        className="w-full text-right py-2.5 px-1 text-xs text-[#1B1E1C] dark:text-[#E8E4DC] hover:text-[#144535] dark:hover:text-[#E8CE96] transition-colors leading-relaxed"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                {messages.map((msg, idx) => {
                  if (msg.role === 'user') {
                    return (
                      <div key={msg.id} className="flex justify-start">
                        <div className="max-w-[88%] space-y-1.5">
                          <div className="text-[10.5px] text-[#5C615B] dark:text-[#9CA79F] flex items-center gap-1.5 px-1">
                            <span>{MODE_LABELS[msg.mode]}</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{formatTimeShort(msg.createdAtMs)}</span>
                          </div>
                          <div className="rounded-2xl rounded-tr-sm bg-[#144535] dark:bg-[#1E3B30] text-white px-3.5 py-2.5 space-y-2">
                            {msg.imagePreview && (
                              <img
                                src={msg.imagePreview}
                                alt="صورة مرفقة للسؤال"
                                className="max-h-40 rounded-lg object-contain bg-black/20"
                              />
                            )}
                            <p
                              className="whitespace-pre-line leading-[1.75]"
                              style={{ fontSize: `${Math.max(12, fontSize - 0.5)}px` }}
                            >
                              {msg.text}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  }

                  const res = msg.result;
                  const saved = isAnswerSaved(msg.id);
                  const isSpeaking = speakingId === msg.id;
                  const isTtsLoading = ttsLoadingId === msg.id;

                  return (
                    <article
                      key={msg.id}
                      className="rounded-2xl border border-[#E5DFD3] dark:border-[#26352E] bg-[#FFFFFF] dark:bg-[#17211C] p-4 space-y-3"
                    >
                      {/* Clean zero-pill status line */}
                      {res && (
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#EFEAE0] dark:border-[#24322B] text-[11px]">
                          <span
                            className={`inline-flex items-center gap-1.5 font-semibold ${STATUS_TEXT_CLASS[res.verificationStatus]}`}
                          >
                            {res.verificationStatus === 'verified_high' ? (
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            ) : res.verificationStatus === 'caution_weak' ? (
                              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            )}
                            {res.verificationLabel}
                          </span>

                          <span className="text-[10.5px] text-[#5C615B] dark:text-[#9CA79F]">
                            {res.searchUsed
                              ? 'مدعوم ببحث الويب'
                              : res.searchFallbackUsed
                              ? 'إجابة علمية مباشرة'
                              : MODE_LABELS[msg.mode]}
                          </span>
                        </div>
                      )}

                      {/* Answer body */}
                      <p
                        className="whitespace-pre-line leading-[1.9] text-[#1B1E1C] dark:text-[#EDE9E0]"
                        style={{ fontSize: `${fontSize}px` }}
                      >
                        {msg.text}
                      </p>

                      {/* Authentic alternative if weak/fabricated */}
                      {res?.authenticAlternative && (
                        <div className="rounded-xl bg-[#F3F7F4] dark:bg-[#12221B] px-3.5 py-2.5 text-xs leading-relaxed text-[#144535] dark:text-[#84C9AF]">
                          <span className="font-semibold ml-1">البديل الصحيح الموثّق:</span>
                          {res.authenticAlternative}
                        </div>
                      )}

                      {/* Checked points */}
                      {res?.checkedPoints && res.checkedPoints.length > 0 && (
                        <div className="pt-2 border-t border-[#EFEAE0] dark:border-[#24322B] space-y-1.5">
                          <p className="text-[11px] font-semibold text-[#8A6A2F] dark:text-[#E4C98B]">
                            نقاط التحقق والمراجعة
                          </p>
                          <ul className="list-disc pr-4 space-y-1 text-xs leading-relaxed text-[#454A45] dark:text-[#C7CEC7]">
                            {res.checkedPoints.map((pt, i) => (
                              <li key={i}>{pt}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Unboxed sources metadata */}
                      {res?.sourcesMentioned && res.sourcesMentioned.length > 0 && (
                        <p className="text-[11px] text-[#5C615B] dark:text-[#9CA79F] leading-relaxed">
                          <span className="font-semibold text-[#1B1E1C] dark:text-[#DCE2DD] ml-1">
                            المصادر:
                          </span>
                          {res.sourcesMentioned.join(' · ')}
                        </p>
                      )}

                      {/* Grounded web links */}
                      {res?.webSources && res.webSources.length > 0 && (
                        <div className="flex flex-wrap gap-3 text-[11px]">
                          {res.webSources.map((ws) => {
                            const safeHref = sanitizeHttpsUrl(ws.url);
                            if (!safeHref) return null;
                            return (
                              <a
                                key={safeHref}
                                href={safeHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[#144535] dark:text-[#84C9AF] hover:underline"
                              >
                                <ExternalLink className="w-3 h-3 shrink-0" />
                                <span className="truncate max-w-[190px]">{ws.title}</span>
                              </a>
                            );
                          })}
                        </div>
                      )}

                      {res?.caveat && (
                        <p className="text-[10.5px] text-[#5C615B] dark:text-[#8F9B93] leading-relaxed">
                          {res.caveat}
                        </p>
                      )}

                      {/* Quiet action row */}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 border-t border-[#EFEAE0] dark:border-[#24322B] text-[11px] text-[#5C615B] dark:text-[#A9B1A9]">
                        <button
                          type="button"
                          onClick={() => void handleToggleSpeak(msg)}
                          className={`inline-flex items-center gap-1 hover:text-[#144535] dark:hover:text-[#E8CE96] ${
                            isSpeaking ? 'text-[#144535] dark:text-[#E8CE96] font-semibold' : ''
                          }`}
                        >
                          {isTtsLoading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : isSpeaking ? (
                            <VolumeX className="w-3.5 h-3.5" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" />
                          )}
                          {isSpeaking ? 'إيقاف الصوت' : 'استماع'}
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleCopy(msg.id, msg.text, res?.sourcesMentioned)}
                          className="inline-flex items-center gap-1 hover:text-[#144535] dark:hover:text-[#E8CE96]"
                        >
                          {copiedId === msg.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          {copiedId === msg.id ? 'نُسخت' : 'نسخ'}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleSave(msg, idx)}
                          className={`inline-flex items-center gap-1 hover:text-[#144535] dark:hover:text-[#E8CE96] ${
                            saved ? 'text-[#8A6A2F] dark:text-[#E8CE96] font-semibold' : ''
                          }`}
                        >
                          {saved ? (
                            <BookmarkCheck className="w-3.5 h-3.5" />
                          ) : (
                            <Bookmark className="w-3.5 h-3.5" />
                          )}
                          {saved ? 'محفوظة' : 'حفظ'}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleShareWhatsApp(msg.text, res?.sourcesMentioned)}
                          className="inline-flex items-center gap-1 hover:text-[#144535] dark:hover:text-[#E8CE96]"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          واتساب
                        </button>

                        {msg.mode !== 'verify' && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleSend(
                                `تحقق بدقة من صحة المعلومات والأدلة في هذه الإجابة:\n${msg.text.slice(0, 700)}`,
                                'verify',
                                true
                              )
                            }
                            className="inline-flex items-center gap-1 text-[#8A6A2F] dark:text-[#E4C98B] hover:underline"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            تحقّق
                          </button>
                        )}
                      </div>

                      {/* Follow-up suggestions */}
                      {res?.followUps && res.followUps.length > 0 && (
                        <div className="pt-2 space-y-1">
                          {res.followUps.map((fu) => (
                            <button
                              key={fu}
                              type="button"
                              onClick={() => void handleSend(fu, 'ask')}
                              className="block w-full text-right text-[11px] text-[#144535] dark:text-[#84C9AF] hover:underline py-0.5 leading-snug"
                            >
                              ← {fu}
                            </button>
                          ))}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}

            {(loading || transcribing) && tab !== 'saved' && (
              <div className="flex items-center gap-2 text-xs text-[#5C615B] dark:text-[#A9B1A9] px-1">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#144535] dark:text-[#C9A45C]" />
                <span className="flex-1">
                  {transcribing
                    ? 'جاري تحويل التسجيل الصوتي إلى نص...'
                    : activeMode === 'verify'
                    ? 'جاري فحص الدرجة العلمية والمصادر...'
                    : activeMode === 'ayah_study'
                    ? 'جاري تحليل التفسير والتجويد...'
                    : 'جاري إعداد الإجابة السريعة...'}
                  {elapsedSec > 0 && (
                    <span className="mr-1.5 text-[10.5px] opacity-75 tabular-nums">({elapsedSec} ث)</span>
                  )}
                </span>
                {loading && (
                  <button
                    type="button"
                    onClick={handleCancelRequest}
                    className="px-2 py-0.5 rounded-md border border-[#E2D9C8] dark:border-[#32463C] text-[10.5px] font-semibold text-[#9F2D20] dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30 shrink-0"
                  >
                    إلغاء
                  </button>
                )}
              </div>
            )}
            <div ref={endRef} />
          </div>

          {error && (
            <div className="mx-3 mb-2 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-[11px] text-red-800 dark:text-red-200 shrink-0 flex items-center justify-between gap-2">
              <span className="leading-relaxed">{error}</span>
              {lastRequestRef.current && !loading && (
                <button
                  type="button"
                  onClick={() => {
                    const last = lastRequestRef.current;
                    if (last) void handleSend(last.text, last.mode, last.useSearch);
                  }}
                  className="px-2.5 py-1 rounded-md bg-[#0B6B4F] text-white text-[10.5px] font-semibold whitespace-nowrap shrink-0 hover:bg-[#08533D]"
                >
                  إعادة المحاولة
                </button>
              )}
            </div>
          )}

          {/* Selected image preview strip */}
          {imageDraft && tab !== 'saved' && (
            <div className="mx-3 mb-2 flex items-center gap-2.5 rounded-xl border border-[#E5DFD3] dark:border-[#26352E] bg-white dark:bg-[#17211C] p-2 shrink-0">
              <img
                src={imageDraft.previewUrl}
                alt={imageDraft.name}
                className="w-10 h-10 rounded-lg object-cover shrink-0"
              />
              <span className="text-[11px] text-[#1B1E1C] dark:text-[#EDE9E0] truncate flex-1">
                {imageDraft.name}
              </span>
              <button
                type="button"
                onClick={() => setImageDraft(null)}
                aria-label="إزالة الصورة"
                className="p-1 text-[#5C615B] hover:text-[#9F2D20]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Composer Bar */}
          {tab !== 'saved' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSend();
              }}
              className="p-3 bg-[#FFFFFF] dark:bg-[#141E19] border-t border-[#E5DFD3] dark:border-[#24322B] flex items-center gap-1.5 shrink-0"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => void handleImagePick(e.target.files)}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={loading || recording || transcribing}
                title="إرفاق صورة حديث أو آية"
                aria-label="إرفاق صورة"
                className="w-9 h-9 rounded-xl border border-[#DED7C7] dark:border-[#2D3F36] bg-[#FBF9F4] dark:bg-[#101714] text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#144535] dark:hover:text-[#E8CE96] flex items-center justify-center shrink-0 transition-colors"
              >
                <ImagePlus className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => void handleToggleVoice()}
                disabled={loading || transcribing}
                title={recording ? 'إيقاف التسجيل' : 'تحدّث بصوتك'}
                aria-label={recording ? 'إيقاف التسجيل' : 'سؤال بالصوت'}
                className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
                  recording
                    ? 'bg-[#9F2D20] border-[#9F2D20] text-white'
                    : 'border-[#DED7C7] dark:border-[#2D3F36] bg-[#FBF9F4] dark:bg-[#101714] text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#144535] dark:hover:text-[#E8CE96]'
                }`}
              >
                {recording ? <Square className="w-3.5 h-3.5 fill-current" /> : <Mic className="w-4 h-4" />}
              </button>

              <input
                ref={inputRef}
                type="text"
                maxLength={1500}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={loading || recording || transcribing}
                placeholder={
                  activeMode === 'verify'
                    ? 'ألصق حديثاً أو إجابة للتحقق...'
                    : activeMode === 'ayah_study'
                    ? 'اكتب آية لتفسيرها وتجويدها...'
                    : 'اكتب سؤالك...'
                }
                className="flex-1 min-w-0 h-9 px-3 text-xs rounded-xl border border-[#DED7C7] dark:border-[#2D3F36] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9] focus:outline-none focus:ring-2 focus:ring-[#144535]/30 dark:focus:ring-[#C9A45C]/35"
              />

              <button
                type="submit"
                disabled={loading || recording || transcribing || (input.trim().length < 2 && !imageDraft)}
                aria-label="إرسال"
                className="w-9 h-9 rounded-xl bg-[#144535] hover:bg-[#0F3629] dark:bg-[#C9A45C] dark:hover:bg-[#D8B46D] text-white dark:text-[#101714] flex items-center justify-center shrink-0 disabled:opacity-45 transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>
      )}
    </>
  );
};
