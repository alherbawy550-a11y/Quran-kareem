import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  BookOpenCheck,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Image as ImageIcon,
  Info,
  Lightbulb,
  Loader2,
  MessageSquare,
  Mic,
  Paperclip,
  Pause,
  Play,
  Printer,
  RotateCcw,
  ScrollText,
  SearchCheck,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  Undo2,
  Volume2,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { downloadKhutbahHtml, formatKhutbahPlainText } from '../lib/downloadHelper';
import {
  base64AudioToBlobUrl,
  blobToBase64,
  getBestAudioMimeType,
  getMicErrorMessage,
  postKhutbahApi,
  prepareAttachmentFiles,
} from '../lib/khutbahMedia';
import { FEATURED_IMAGE_PATHS } from '../lib/quranApi';
import { safeJsonParse, sanitizeHttpsUrl } from '../lib/security';
import {
  HadithVerificationResult,
  KhutbahAttachment,
  KhutbahChatMessage,
  KhutbahDocument,
  KhutbahIntroPresetId,
  KhutbahQualityMode,
  SacredMonthId,
} from '../types/app';
import { KhutbahChatPanel } from './KhutbahChatPanel';
import { KhutbahIntroPicker } from './KhutbahIntroPicker';
import { SafeImage } from './SafeImage';

interface KhutbahStudioViewProps {
  initialTopic?: string;
  initialMonth?: SacredMonthId | 'general';
}

const SAVED_KHUTBAHS_KEY = 'mishkat_saved_khutbahs_v1';

const STARTER_TEMPLATES: {
  label: string;
  topic: string;
  month: SacredMonthId | 'general';
  occasion: 'friday' | 'lesson' | 'ramadan' | 'short' | 'eid';
}[] = [
  { label: 'فضل رجب والأشهر الحرم', topic: 'رجب الحرام: حرمة الزمان وتجديد التوبة وترك المظالم', month: 'rajab', occasion: 'friday' },
  { label: 'شعبان ورفع الأعمال', topic: 'شعبان شهر الغفلة ورفع الأعمال وصفاء القلوب من الشحناء', month: 'shaban', occasion: 'friday' },
  { label: 'استقبال رمضان', topic: 'أهلاً رمضان: كيف نستقبل شهر القرآن بقلوب خاشعة وخطة عملية؟', month: 'ramadan', occasion: 'friday' },
  { label: 'ليلة القدر والعشر الأواخر', topic: 'العشر الأواخر وليلة القدر: اغتنام ساعات العمر الذهبية', month: 'ramadan', occasion: 'lesson' },
  { label: 'بر الوالدين', topic: 'بر الوالدين والإحسان إليهما مفتاح البركة والرضا', month: 'general', occasion: 'friday' },
  { label: 'السكينة والقرآن', topic: 'كيف يعيد القرآن الكريم السكينة والطمأنينة إلى القلوب القلقة؟', month: 'general', occasion: 'short' },
  { label: 'الشباب وحفظ الأوقات', topic: 'أوقات الشباب بين التشتت الرقمي وعمارة الآخرة', month: 'general', occasion: 'friday' },
  { label: 'التكافل وإفطار الصائمين', topic: 'الجود والصدقة وتفريج الكربات في هدي النبي ﷺ', month: 'ramadan', occasion: 'friday' },
  { label: 'الأمانة وإصلاح البيوت', topic: 'الرفق والأمانة في الأسرة المصرية ومواجهة ضغوط الحياة', month: 'general', occasion: 'friday' },
  { label: 'حفظ اللسان وفضح الشائعات', topic: 'أثر الكلمة الطيبة وحرمة الغيبة والشائعات في زمن التواصل', month: 'general', occasion: 'friday' },
];

const HADITH_SAMPLES = [
  'اللهم بارك لنا في رجب وشعبان وبلغنا رمضان',
  'صوموا تصحوا',
  'من صام رمضان إيماناً واحتساباً غفر له ما تقدم من ذنبه',
  'أول شهر رمضان رحمة وأوسطه مغفرة وآخره عتق من النار',
];

const REFINEMENT_ACTIONS = [
  { id: 'shorten', label: 'اختصار للتركيز' },
  { id: 'expand', label: 'توسيع وإثراء' },
  { id: 'more_evidence', label: 'تعزيز الأدلة والتخريج' },
  { id: 'check_authenticity', label: 'فحص وتنقية الأدلة' },
  { id: 'friday_hook', label: 'تقوية الافتتاحية والخاتمة' },
  { id: 'add_story', label: 'إضافة قصة ثابتة' },
  { id: 'youth_tone', label: 'أسلوب أقرب للشباب' },
  { id: 'diacritics', label: 'تشكيل الآيات والخطبة' },
];

const QUALITY_MODES: {
  id: KhutbahQualityMode;
  label: string;
  desc: string;
  badge: string;
}[] = [
  {
    id: 'fast',
    label: 'سريع ومتوازن',
    desc: 'يُعدّ خطبة كاملة وموثقة خلال ثوانٍ بأعلى كفاءة واستقرار.',
    badge: 'الأسرع',
  },
  {
    id: 'scholarly',
    label: 'رصين ومفصّل',
    desc: 'تفكير أعمق وتحرير متأنٍ للمحاور والأدلة والتخريج بأسلوب علمي خطابي.',
    badge: 'عميق',
  },
  {
    id: 'verified',
    label: 'مؤيّد بالبحث الحي',
    desc: 'يتحقق عبر البحث المباشر مع روابط المراجع (يتراجع تلقائياً للسريع عند ضغط البحث).',
    badge: 'بحث مباشر',
  },
];

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function getTargetMinutes(duration: 'short' | 'medium' | 'long'): number {
  if (duration === 'short') return 7;
  if (duration === 'long') return 22;
  return 14;
}

export const KhutbahStudioView: React.FC<KhutbahStudioViewProps> = ({
  initialTopic = '',
  initialMonth = 'general',
}) => {
  const { user, saveStudyNote } = useAuth();

  const [studioTab, setStudioTab] = useState<'compose' | 'chat' | 'verify'>('compose');
  const [serverReady, setServerReady] = useState<boolean | null>(null);

  // Composer State
  const [topic, setTopic] = useState(initialTopic);
  const [occasion, setOccasion] = useState<'friday' | 'lesson' | 'ramadan' | 'short' | 'eid'>('friday');
  const [duration, setDuration] = useState<'short' | 'medium' | 'long'>('medium');
  const [tone, setTone] = useState<'classic' | 'scholarly' | 'spiritual' | 'youth'>('classic');
  const [monthFocus, setMonthFocus] = useState<SacredMonthId | 'general'>(initialMonth);
  const [qualityMode, setQualityMode] = useState<KhutbahQualityMode>('fast');
  const [introPresetId, setIntroPresetId] = useState<KhutbahIntroPresetId>('auto');
  const [customIntro, setCustomIntro] = useState('');
  const [composerAttachments, setComposerAttachments] = useState<KhutbahAttachment[]>([]);
  const [extraNotes, setExtraNotes] = useState('');
  const [customRefineText, setCustomRefineText] = useState('');

  // Voice dictation for topic field
  const [topicRecording, setTopicRecording] = useState(false);
  const [topicTranscribing, setTopicTranscribing] = useState(false);
  const topicRecorderRef = useRef<MediaRecorder | null>(null);
  const topicChunksRef = useRef<Blob[]>([]);
  const composerFileRef = useRef<HTMLInputElement | null>(null);

  // Conversation & Version History State
  const [chatMessages, setChatMessages] = useState<KhutbahChatMessage[]>([]);
  const [historyStack, setHistoryStack] = useState<KhutbahDocument[]>([]);
  const [mountingIntro, setMountingIntro] = useState(false);

  const [loading, setLoading] = useState(false);
  const [genElapsedSec, setGenElapsedSec] = useState(0);
  const generateAbortRef = useRef<AbortController | null>(null);
  const [refiningAction, setRefiningAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copiedOutline, setCopiedOutline] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!loading) {
      setGenElapsedSec(0);
      return;
    }
    setGenElapsedSec(0);
    const id = window.setInterval(() => {
      setGenElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [loading]);

  const handleCancelGenerate = () => {
    if (generateAbortRef.current) {
      generateAbortRef.current.abort();
      generateAbortRef.current = null;
    }
    setLoading(false);
  };

  // AI Title Ideas state
  const [ideasLoading, setIdeasLoading] = useState(false);
  const [aiIdeas, setAiIdeas] = useState<{ title: string; angle: string; keyEvidence: string }[]>([]);
  const [ideasError, setIdeasError] = useState<string | null>(null);

  // AI TTS Voice Reader state
  const [ttsSegment, setTtsSegment] = useState<'first' | 'second' | 'dua'>('first');
  const [ttsVoice, setTtsVoice] = useState<'Charon' | 'Kore' | 'Puck'>('Charon');
  const [ttsLoading, setTtsLoading] = useState(false);
  const [ttsAudioUrl, setTtsAudioUrl] = useState<string | null>(null);
  const [ttsTruncated, setTtsTruncated] = useState(false);
  const [ttsError, setTtsError] = useState<string | null>(null);

  // Social Post Card state
  const [socialLoading, setSocialLoading] = useState(false);
  const [socialPost, setSocialPost] = useState<{ text: string; hashtags: string[] } | null>(null);
  const [socialCopied, setSocialCopied] = useState(false);
  const [socialError, setSocialError] = useState<string | null>(null);

  // Sermon AI Quality & Authenticity Audit state
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [auditResult, setAuditResult] = useState<{
    score: number;
    readinessLabel: string;
    summary: string;
    strengths: string[];
    issues: string[];
    suggestions: string[];
  } | null>(null);

  const [currentKhutbah, setCurrentKhutbah] = useState<KhutbahDocument | null>(null);
  const [savedList, setSavedList] = useState<KhutbahDocument[]>(() => {
    try {
      const parsed = safeJsonParse<unknown>(localStorage.getItem(SAVED_KHUTBAHS_KEY), []);
      return Array.isArray(parsed) ? (parsed as KhutbahDocument[]) : [];
    } catch {
      return [];
    }
  });

  // Hadith Verification Checker State
  const [hadithInput, setHadithInput] = useState('');
  const [verifyWithSearch, setVerifyWithSearch] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifyResult, setVerifyResult] = useState<HadithVerificationResult | null>(null);

  // Minbar Delivery / Teleprompter State
  const [minbarMode, setMinbarMode] = useState(false);
  const [minbarTheme, setMinbarTheme] = useState<'dark' | 'parchment'>('dark');
  const [minbarFontSize, setMinbarFontSize] = useState(26);
  const [autoScrollSpeed, setAutoScrollSpeed] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const minbarScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialTopic) {
      setTopic(initialTopic);
      setStudioTab('compose');
    }
    if (initialMonth) setMonthFocus(initialMonth);
  }, [initialTopic, initialMonth]);

  // Lightweight silent health check to warn early only if server explicitly reports unconfigured
  useEffect(() => {
    let active = true;
    fetch('/api/khutbah/health')
      .then(async (res) => {
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || !ct.includes('application/json')) return null;
        return (await res.json()) as { configured?: boolean };
      })
      .then((json) => {
        if (active && json && typeof json.configured === 'boolean') {
          setServerReady(json.configured);
        }
      })
      .catch(() => {
        // stay silent on network errors
      });
    return () => {
      active = false;
    };
  }, []);

  // Revoke previous TTS audio blob URL on change/unmount
  useEffect(() => {
    return () => {
      if (ttsAudioUrl) URL.revokeObjectURL(ttsAudioUrl);
    };
  }, [ttsAudioUrl]);

  // Reset per-sermon generated audio/social post when sermon switches
  const currentKhutbahId = currentKhutbah?.id;
  useEffect(() => {
    setTtsAudioUrl(null);
    setTtsTruncated(false);
    setTtsError(null);
    setSocialPost(null);
    setSocialError(null);
    setAuditResult(null);
    setAuditError(null);
  }, [currentKhutbahId]);

  // Minbar live elapsed timer
  useEffect(() => {
    if (!minbarMode || !timerRunning) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [minbarMode, timerRunning]);

  // Minbar smooth auto-scroll
  useEffect(() => {
    if (!minbarMode || autoScrollSpeed <= 0 || !minbarScrollRef.current) return;
    const container = minbarScrollRef.current;
    const interval = window.setInterval(() => {
      container.scrollTop += autoScrollSpeed;
    }, 55);
    return () => window.clearInterval(interval);
  }, [minbarMode, autoScrollSpeed]);

  const handleMinbarScroll = () => {
    const el = minbarScrollRef.current;
    if (!el) return;
    const max = el.scrollHeight - el.clientHeight;
    setScrollProgress(max > 0 ? Math.min(100, Math.round((el.scrollTop / max) * 100)) : 0);
  };

  const persistSavedList = (next: KhutbahDocument[]) => {
    setSavedList(next);
    try {
      localStorage.setItem(SAVED_KHUTBAHS_KEY, JSON.stringify(next.slice(0, 30)));
    } catch {
      // ignore storage quota errors
    }
  };

  const applyKhutbahUpdate = (nextDoc: KhutbahDocument, autoSaveIfFinal = false) => {
    if (currentKhutbah) {
      setHistoryStack((prev) => [...prev.slice(-10), currentKhutbah]);
    }
    setCurrentKhutbah(nextDoc);
    if (autoSaveIfFinal) {
      const nextSaved = [nextDoc, ...savedList.filter((item) => item.id !== nextDoc.id)];
      persistSavedList(nextSaved);
      setSavedNotice('تم اعتماد وإنهاء الخطبة وحفظها في «خطبي المحفوظة» وهي جاهزة الآن للإلقاء أو الطباعة!');
      if (user) {
        void saveStudyNote({
          title: `[معتمدة] ${nextDoc.title}`.slice(0, 120),
          content: formatKhutbahPlainText(nextDoc).slice(0, 3900),
          category: 'tadabbur',
          surahRef: `${nextDoc.occasion} · ${nextDoc.durationLabel}`.slice(0, 80),
        }).catch(() => undefined);
      }
    }
  };

  const handleUndoKhutbah = () => {
    if (historyStack.length === 0) return;
    const prevDoc = historyStack[historyStack.length - 1];
    setHistoryStack((prev) => prev.slice(0, -1));
    setCurrentKhutbah(prevDoc);
    setSavedNotice('تم التراجع واستعادة النسخة السابقة من الخطبة.');
  };

  const handleComposerFilesSelected = async (fileList: FileList | null) => {
    setError(null);
    const { items, error: fileErr } = await prepareAttachmentFiles(fileList, composerAttachments.length);
    if (fileErr) setError(fileErr);
    if (items.length > 0) setComposerAttachments((prev) => [...prev, ...items].slice(0, 3));
    if (composerFileRef.current) composerFileRef.current.value = '';
  };

  const handleToggleTopicDictation = async () => {
    setError(null);
    if (topicRecording) {
      topicRecorderRef.current?.stop();
      setTopicRecording(false);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('المتصفح الحالي لا يدعم تسجيل الصوت. يمكنك الكتابة مباشرة.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = getBestAudioMimeType();
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
      topicChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) topicChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(topicChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 600) return;
        setTopicTranscribing(true);
        try {
          const dataBase64 = await blobToBase64(blob);
          const res = await postKhutbahApi<{ transcript?: string }>('/api/khutbah/transcribe', {
            dataBase64,
            mimeType: blob.type || 'audio/webm',
          });
          if (!res.ok || !res.data?.transcript) {
            setError(res.error || 'تعذّر تفريغ الصوت.');
            return;
          }
          setTopic((prev) => (prev.trim() ? `${prev.trim()} ${res.data?.transcript}` : res.data?.transcript || ''));
        } catch {
          setError('تعذّر إرسال الصوت للتفريغ.');
        } finally {
          setTopicTranscribing(false);
        }
      };
      topicRecorderRef.current = recorder;
      recorder.start();
      setTopicRecording(true);
    } catch (err) {
      setError(getMicErrorMessage(err));
    }
  };

  const handleSuggestIdeas = async () => {
    if (ideasLoading) return;
    setIdeasError(null);
    setIdeasLoading(true);
    try {
      const res = await postKhutbahApi<{
        ideas?: { title: string; angle: string; keyEvidence: string }[];
      }>('/api/khutbah/assist', {
        mode: 'ideas',
        monthFocus,
        occasion,
        tone,
        hint: topic.trim(),
      });
      if (!res.ok || !res.data?.ideas?.length) {
        setIdeasError(res.error || 'تعذّر اقتراح عناوين حالياً.');
        return;
      }
      setAiIdeas(res.data.ideas);
    } catch {
      setIdeasError('تعذّر الاتصال بخدمة اقتراح العناوين.');
    } finally {
      setIdeasLoading(false);
    }
  };

  const handleListenKhutbah = async () => {
    if (!currentKhutbah || ttsLoading) return;
    setTtsError(null);
    setTtsLoading(true);

    let segmentText = '';
    if (ttsSegment === 'first') {
      segmentText = [
        currentKhutbah.openingPraise,
        ...currentKhutbah.firstKhutbah,
      ]
        .filter(Boolean)
        .join('. ');
    } else if (ttsSegment === 'second') {
      segmentText = currentKhutbah.secondKhutbah.filter(Boolean).join('. ');
    } else {
      segmentText = [currentKhutbah.closingDua, currentKhutbah.companionDua]
        .filter(Boolean)
        .join('. ');
    }

    try {
      const res = await postKhutbahApi<{
        audioBase64?: string;
        mimeType?: string;
        truncated?: boolean;
      }>('/api/khutbah/speak', {
        text: segmentText,
        voice: ttsVoice,
        style:
          ttsSegment === 'dua'
            ? 'دعاء عربي خاشع بصوت دافئ هادئ مطمئن متأنٍ'
            : 'خطيب عربي فصيح بصوت هادئ وقور واضح المخارج متمهل الإلقاء',
      });
      if (!res.ok || !res.data?.audioBase64) {
        setTtsError(res.error || 'تعذّر تجهيز الصوت الآن.');
        return;
      }
      const nextUrl = base64AudioToBlobUrl(res.data.audioBase64, res.data.mimeType || 'audio/wav');
      setTtsAudioUrl(nextUrl);
      setTtsTruncated(Boolean(res.data.truncated));
    } catch {
      setTtsError('تعذّر الاتصال بخدمة القراءة الصوتية.');
    } finally {
      setTtsLoading(false);
    }
  };

  const handleGenerateSocialPost = async () => {
    if (!currentKhutbah || socialLoading) return;
    setSocialError(null);
    setSocialLoading(true);
    try {
      const res = await postKhutbahApi<{ postText?: string; hashtags?: string[] }>(
        '/api/khutbah/assist',
        {
          mode: 'social_card',
          title: currentKhutbah.title,
          subtitle: currentKhutbah.subtitle,
          occasion: currentKhutbah.occasion,
          openingAyahText: currentKhutbah.openingAyah?.text || '',
          openingAyahRef: currentKhutbah.openingAyah?.reference || '',
          outline: currentKhutbah.outline || [],
          companionDua: currentKhutbah.companionDua || '',
        }
      );
      if (!res.ok || !res.data?.postText) {
        setSocialError(res.error || 'تعذّر تجهيز المنشور الآن.');
        return;
      }
      setSocialPost({
        text: res.data.postText,
        hashtags: res.data.hashtags || [],
      });
    } catch {
      setSocialError('تعذّر الاتصال بخدمة تجهيز المنشور.');
    } finally {
      setSocialLoading(false);
    }
  };

  const handleAuditKhutbah = async () => {
    if (!currentKhutbah || auditLoading) return;
    setAuditError(null);
    setAuditLoading(true);
    try {
      const res = await postKhutbahApi<{
        audit?: {
          score: number;
          readinessLabel: string;
          summary: string;
          strengths: string[];
          issues: string[];
          suggestions: string[];
        };
      }>('/api/khutbah/assistant', {
        action: 'audit_khutbah',
        khutbah: currentKhutbah,
      });
      if (!res.ok || !res.data?.audit) {
        setAuditError(res.error || 'تعذّر إتمام فحص الخطبة حالياً.');
        return;
      }
      setAuditResult(res.data.audit);
    } catch {
      setAuditError('تعذّر الاتصال بخدمة تدقيق الخطبة الآن.');
    } finally {
      setAuditLoading(false);
    }
  };

  const handleCopySocialPost = async () => {
    if (!socialPost) return;
    const hashLine = socialPost.hashtags.length
      ? `\n\n${socialPost.hashtags.map((h) => `#${h.replace(/\s+/g, '_')}`).join(' ')}`
      : '';
    try {
      await navigator.clipboard.writeText(`${socialPost.text}${hashLine}`);
      setSocialCopied(true);
      window.setTimeout(() => setSocialCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleMountIntroNow = async () => {
    if (!currentKhutbah || !customIntro.trim() || mountingIntro) return;
    setError(null);
    setMountingIntro(true);
    try {
      const response = await postKhutbahApi<{
        reply?: string;
        didUpdateKhutbah?: boolean;
        khutbah?: KhutbahDocument;
      }>('/api/khutbah/chat', {
        khutbah: currentKhutbah,
        customIntro: customIntro.trim(),
        mode: 'mount_intro',
        message: 'ركّب هذه المقدمة الخاصة على الخطبة الحالية بسلاسة تامة.',
      });
      if (!response.ok || !response.data?.khutbah) {
        setError(response.error || 'تعذّر تركيب المقدمة الآن.');
        return;
      }
      applyKhutbahUpdate(response.data.khutbah);
      setChatMessages((prev) => [
        ...prev,
        {
          id: `m_${Date.now()}_a`,
          role: 'assistant',
          text: response.data?.reply || 'تم تركيب مقدمتك الخاصة وتنسيق الانتقال بسلاسة.',
          didUpdateKhutbah: true,
          createdAtMs: Date.now(),
        },
      ]);
      window.setTimeout(() => {
        document.getElementById('khutbah-output')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    } catch {
      setError('تعذّر الاتصال بالخادم لتركيب المقدمة.');
    } finally {
      setMountingIntro(false);
    }
  };

  const handleMarkDone = () => {
    if (!currentKhutbah) return;
    const finalizedDoc: KhutbahDocument = {
      ...currentKhutbah,
      status: 'finalized',
      finalizedAtMs: Date.now(),
    };
    applyKhutbahUpdate(finalizedDoc, true);
  };

  const handleGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned = topic.trim();
    if (cleaned.length < 3 && composerAttachments.length === 0) {
      setError('يرجى كتابة موضوع أو عنوان واضح للخطبة، أو إرفاق صورة/ملف للخطبة لتطويرها.');
      return;
    }

    if (generateAbortRef.current) {
      generateAbortRef.current.abort();
    }
    const controller = new AbortController();
    generateAbortRef.current = controller;

    setError(null);
    setSavedNotice(null);
    setLoading(true);
    try {
      const response = await postKhutbahApi<{ khutbah?: KhutbahDocument }>(
        '/api/khutbah/generate',
        {
          topic: cleaned,
          occasion,
          duration,
          tone,
          monthFocus,
          qualityMode,
          introPresetId,
          customIntro: customIntro.trim(),
          extraNotes: extraNotes.trim(),
          attachments: composerAttachments.map((a) => ({
            name: a.name,
            kind: a.kind,
            mimeType: a.mimeType,
            dataBase64: a.dataBase64,
            textContent: a.textContent,
          })),
        },
        { signal: controller.signal, timeoutMs: 65_000 }
      );
      if (response.aborted) {
        return;
      }
      if (!response.ok || !response.data?.khutbah) {
        setError(response.error || 'تعذّر توليد الخطبة حالياً. يرجى إعادة المحاولة.');
        return;
      }
      setHistoryStack([]);
      setCurrentKhutbah(response.data.khutbah);
      setChatMessages([
        {
          id: `m_${Date.now()}_init`,
          role: 'assistant',
          text:
            composerAttachments.length > 0
              ? 'قرأت المرفقات وطوّرت منها هذه الخطبة الموثقة. تقدر تعدّل أي فقرة هنا بالكتابة أو الصوت أو ترفع صوراً إضافية، وعندما تعجبك اضغط «تم — اعتماد الخطبة»!'
              : 'جهّزت لك الخطبة كاملة بالأدلة والمحاور. يمكنك محادثتي لتعديل أي جزء، أو إرسال رسالة صوتية، أو تركيب مقدمتك الخاصة، ثم الضغط على «تم» عندما تصبح جاهزة للإلقاء!',
          didUpdateKhutbah: true,
          createdAtMs: Date.now(),
        },
      ]);
      setComposerAttachments([]);
      window.setTimeout(() => {
        document.getElementById('khutbah-output')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    } catch {
      setError('تعذّر الاتصال بخادم إعداد الخطب حالياً. تأكد من اتصالك وأعد المحاولة.');
    } finally {
      if (generateAbortRef.current === controller) {
        generateAbortRef.current = null;
      }
      setLoading(false);
    }
  };

  const handleRefine = async (action: string, customText?: string) => {
    if (!currentKhutbah || refiningAction) return;
    setError(null);
    setRefiningAction(action);
    try {
      const response = await postKhutbahApi<{ khutbah?: KhutbahDocument }>(
        '/api/khutbah/refine',
        {
          khutbah: currentKhutbah,
          action,
          customInstruction: customText || '',
        },
        { timeoutMs: 60_000 }
      );
      if (!response.ok || !response.data?.khutbah) {
        setError(response.error || 'تعذّر تعديل الخطبة حالياً.');
        return;
      }
      applyKhutbahUpdate({
        ...response.data.khutbah,
        webSources: response.data.khutbah.webSources?.length
          ? response.data.khutbah.webSources
          : currentKhutbah.webSources,
      });
      if (action === 'custom') setCustomRefineText('');
    } catch {
      setError('تعذّر الاتصال بالخادم لتعديل الخطبة.');
    } finally {
      setRefiningAction(null);
    }
  };

  const handleVerifyHadith = async (e?: React.FormEvent, preset?: string) => {
    if (e) e.preventDefault();
    const cleaned = (preset ?? hadithInput).trim();
    if (preset) setHadithInput(preset);
    if (cleaned.length < 6) {
      setVerifyError('يرجى كتابة نص الحديث أو العبارة المراد التحقق منها (6 أحرف على الأقل).');
      return;
    }

    setVerifyError(null);
    setVerifying(true);
    try {
      const response = await postKhutbahApi<{ result?: HadithVerificationResult }>('/api/khutbah/verify', {
        text: cleaned,
        useSearchGrounding: verifyWithSearch,
      });
      if (!response.ok || !response.data?.result) {
        setVerifyError(response.error || 'تعذّر التحقق من النص حالياً.');
        return;
      }
      setVerifyResult(response.data.result);
    } catch {
      setVerifyError('تعذّر الاتصال بخدمة التحقق حالياً. تأكد من اتصالك وأعد المحاولة.');
    } finally {
      setVerifying(false);
    }
  };

  const handleCopyFull = async () => {
    if (!currentKhutbah) return;
    try {
      await navigator.clipboard.writeText(formatKhutbahPlainText(currentKhutbah));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopyOutline = async () => {
    if (!currentKhutbah?.outline?.length) return;
    try {
      const text = [
        currentKhutbah.title,
        ...currentKhutbah.outline.map((item, idx) => `${idx + 1}. ${item}`),
      ].join('\n');
      await navigator.clipboard.writeText(text);
      setCopiedOutline(true);
      window.setTimeout(() => setCopiedOutline(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleSaveKhutbah = async () => {
    if (!currentKhutbah) return;
    const exists = savedList.some((item) => item.id === currentKhutbah.id);
    const next = exists ? savedList : [currentKhutbah, ...savedList];
    persistSavedList(next);

    if (user) {
      try {
        await saveStudyNote({
          title: currentKhutbah.title.slice(0, 120),
          content: formatKhutbahPlainText(currentKhutbah).slice(0, 3900),
          category: 'tadabbur',
          surahRef: `${currentKhutbah.occasion} · ${currentKhutbah.durationLabel}`.slice(0, 80),
        });
        setSavedNotice('حُفظت الخطبة محلياً وفي ملاحظات حسابك.');
        return;
      } catch {
        // local save already succeeded
      }
    }
    setSavedNotice('حُفظت الخطبة في مكتبة «خطبي المحفوظة» على هذا الجهاز.');
  };

  const handleDeleteSaved = (id: string) => {
    persistSavedList(savedList.filter((item) => item.id !== id));
  };

  const sourceTypeLabels = useMemo(
    () => ({
      quran: 'آية قرآنية',
      hadith: 'حديث نبوي',
      scholar: 'مرجع علمي',
    }),
    []
  );

  const targetSec = getTargetMinutes(duration) * 60;
  const timerOverTarget = elapsedSec >= targetSec;

  const verdictStyles: Record<HadithVerificationResult['verdictLevel'], string> = {
    authentic: 'border-[#144535]/35 bg-[#EFF6F2] text-[#144535] dark:border-[#2E7D63]/50 dark:bg-[#11241C] dark:text-[#84C9AF]',
    acceptable: 'border-[#2E6B5E]/35 bg-[#F0F7F5] text-[#1E5649] dark:border-[#3A7D6F]/50 dark:bg-[#132420] dark:text-[#8FD1C1]',
    weak: 'border-[#C9A45C]/60 bg-[#FBF6EA] text-[#7A5C24] dark:border-[#8A6A2F]/60 dark:bg-[#1D1910] dark:text-[#E4C98B]',
    fabricated: 'border-red-300 bg-red-50 text-red-800 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-200',
    unknown: 'border-[#D8D0C1] bg-[#F6F2EA] text-[#4B4F4A] dark:border-[#33423B] dark:bg-[#18221D] dark:text-[#C5CBC5]',
  };

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-10 pb-28 space-y-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-[#2B3D35] bg-[#0B1712] text-white min-h-[250px] flex items-end">
        <SafeImage
          src={FEATURED_IMAGE_PATHS.minbarKhutbahLight}
          alt="منبر مسجد خشبي مضاء بنور الصباح ومصحف كريم مفتوح"
          fallbackTitle="منبر مشكاة الذكي"
          className="absolute inset-0 w-full h-full object-cover opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#06110C]/95 via-[#071510]/65 to-[#06110C]/20" />
        <div className="relative z-10 p-6 sm:p-10 w-full flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-3xl space-y-3">
            <p className="text-xs font-medium text-[#E4C98B] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              منبر مشكاة الذكي · تحرير خطب موثّقة ومحقّق أحاديث للمشايخ والدعاة
            </p>
            <h1 className="font-serif-ar text-3xl sm:text-5xl font-bold leading-tight text-balance">
              قوة العلم والمنبر في أداة واحدة
            </h1>
            <p className="text-sm sm:text-base text-white/85 leading-relaxed">
              أنشئ خطبة جمعة أو درساً متكاملاً بآية محورية ومحاور وتخريج وتنبيهات على الروايات الضعيفة، أو افحص أي حديث شائع قبل ذكره على المنبر، ثم ألقِه بوضع المنبر وتمرير تلقائي.
            </p>
          </div>

          {/* Studio Mode Switcher */}
          <div className="inline-flex flex-wrap p-1 rounded-xl bg-black/45 backdrop-blur-sm border border-white/15 shrink-0 self-start lg:self-end">
            <button
              type="button"
              onClick={() => setStudioTab('compose')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                studioTab === 'compose'
                  ? 'bg-[#C9A45C] text-[#0A1410]'
                  : 'text-white/85 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              إعداد الخطبة
            </button>
            <button
              type="button"
              onClick={() => setStudioTab('chat')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                studioTab === 'chat'
                  ? 'bg-[#C9A45C] text-[#0A1410]'
                  : 'text-white/85 hover:text-white'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              المحادثة والصوت
            </button>
            <button
              type="button"
              onClick={() => setStudioTab('verify')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                studioTab === 'verify'
                  ? 'bg-[#C9A45C] text-[#0A1410]'
                  : 'text-white/85 hover:text-white'
              }`}
            >
              <SearchCheck className="w-3.5 h-3.5" />
              محقّق الأحاديث
            </button>
          </div>
        </div>
      </section>

      {serverReady === false && (
        <div className="rounded-xl border border-[#D8C190] dark:border-[#6B5427] bg-[#FBF7EE] dark:bg-[#1C1810] px-4 py-3 text-xs text-[#6B5220] dark:text-[#E4C98B] flex items-start gap-2.5 leading-relaxed">
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            خدمة الذكاء الاصطناعي بانتظار تفعيل المتغير <strong dir="ltr">GEMINI_API_KEY</strong> في إعدادات الخادم (Vercel Environment Variables أو لوحة Settings &gt; Secrets) ثم إعادة النشر.
          </p>
        </div>
      )}

      {/* TAB 1: KHUTBAH COMPOSER */}
      {studioTab === 'compose' && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Form Column */}
            <form
              onSubmit={(e) => void handleGenerate(e)}
              className="lg:col-span-8 rounded-2xl border border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] p-6 sm:p-8 space-y-5"
            >
              <div className="space-y-1">
                <h2 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
                  بيانات الخطبة المطلوبة
                </h2>
                <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">
                  يُوصى دائماً بمراجعة النص النهائي والأدلة قبل الإلقاء على المنبر.
                </p>
              </div>

              {/* Quick Starter Templates */}
              <div className="space-y-2">
                <span className="text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9]">
                  قوالب سريعة للمناسبات والمواسم:
                </span>
                <div className="flex flex-wrap gap-2">
                  {STARTER_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      onClick={() => {
                        setTopic(tpl.topic);
                        setMonthFocus(tpl.month);
                        setOccasion(tpl.occasion);
                      }}
                      className="px-3 py-1.5 rounded-lg border border-[#E5DFD3] dark:border-[#2C3E36] bg-[#FAF7F0] dark:bg-[#121B17] hover:border-[#144535] dark:hover:border-[#C9A45C] text-xs font-medium text-[#1B1E1C] dark:text-[#E8E4DC] transition-colors"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label className="block text-xs font-semibold text-[#1B1E1C] dark:text-[#F2EFE9]">
                    عنوان أو موضوع الخطبة (أو ارفع ملفاً/صورة بالأسفل)
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleSuggestIdeas()}
                      disabled={ideasLoading}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-[#C9A45C]/65 bg-[#FBF6EA] dark:bg-[#1D1910] text-[#7A5C24] dark:text-[#E4C98B] hover:border-[#8A6A2F] transition-colors disabled:opacity-60"
                    >
                      {ideasLoading ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Lightbulb className="w-3 h-3" />
                      )}
                      {ideasLoading ? 'جاري الاقتراح...' : 'اقترح 5 عناوين ذكية'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleTopicDictation()}
                      disabled={topicTranscribing}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                        topicRecording
                          ? 'bg-red-600 border-red-600 text-white animate-pulse'
                          : 'bg-[#FAF7F0] dark:bg-[#121B17] border-[#D8D0C1] dark:border-[#2F4038] text-[#144535] dark:text-[#C9A45C]'
                      }`}
                    >
                      {topicTranscribing ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : topicRecording ? (
                        <Square className="w-3 h-3 fill-current" />
                      ) : (
                        <Mic className="w-3 h-3" />
                      )}
                      {topicTranscribing ? 'تفريغ...' : topicRecording ? 'إيقاف' : 'إملاء صوتي'}
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  maxLength={260}
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="مثال: فضل شهر شعبان والاستعداد القلبي لرمضان"
                  className="w-full px-4 py-3 text-sm rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9] focus:outline-none focus:ring-2 focus:ring-[#144535]/35"
                />
                {ideasError && (
                  <p className="mt-2 text-[11px] text-red-700 dark:text-red-300">{ideasError}</p>
                )}
                {aiIdeas.length > 0 && (
                  <div className="mt-3 rounded-xl border border-[#C9A45C]/45 bg-[#FBF7EE] dark:bg-[#151812] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[#7A5C24] dark:text-[#E4C98B] inline-flex items-center gap-1">
                        <Lightbulb className="w-3.5 h-3.5" />
                        اختر أحد العناوين المقترحة بالذكاء الاصطناعي:
                      </span>
                      <button
                        type="button"
                        onClick={() => setAiIdeas([])}
                        className="text-[#5C615B] hover:text-[#1B1E1C] dark:hover:text-white"
                        aria-label="إغلاق الاقتراحات"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      {aiIdeas.map((idea, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setTopic(idea.title);
                            setExtraNotes(`التركيز على: ${idea.angle}${idea.keyEvidence ? ` — الدليل المقترح: ${idea.keyEvidence}` : ''}`);
                            setAiIdeas([]);
                          }}
                          className="text-right p-2.5 rounded-lg border border-[#E5DFD3] dark:border-[#2C362D] bg-white dark:bg-[#17211C] hover:border-[#144535] dark:hover:border-[#C9A45C] transition-colors space-y-0.5"
                        >
                          <p className="text-xs font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
                            {idea.title}
                          </p>
                          <p className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9]">{idea.angle}</p>
                          {idea.keyEvidence && (
                            <p className="text-[10px] text-[#144535] dark:text-[#84C9AF]">
                              المفتاح: {idea.keyEvidence}
                            </p>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9] mb-1.5">
                    المناسبة
                  </label>
                  <select
                    value={occasion}
                    onChange={(e) => setOccasion(e.target.value as typeof occasion)}
                    className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
                  >
                    <option value="friday">خطبة جمعة (خطبتان)</option>
                    <option value="lesson">درس مسجد</option>
                    <option value="ramadan">كلمة رمضانية</option>
                    <option value="short">خاطرة بعد الصلاة</option>
                    <option value="eid">خطبة عيد</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9] mb-1.5">
                    المدة التقريبية
                  </label>
                  <select
                    value={duration}
                    onChange={(e) => setDuration(e.target.value as typeof duration)}
                    className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
                  >
                    <option value="short">قصيرة (5–8 دقائق)</option>
                    <option value="medium">متوسطة (12–15 دقيقة)</option>
                    <option value="long">موسّعة (20–25 دقيقة)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9] mb-1.5">
                    الأسلوب
                  </label>
                  <select
                    value={tone}
                    onChange={(e) => setTone(e.target.value as typeof tone)}
                    className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
                  >
                    <option value="classic">خطابي رصين</option>
                    <option value="scholarly">علمي تأصيلي</option>
                    <option value="spiritual">وعظي رقائقي</option>
                    <option value="youth">تربوي للشباب</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9] mb-1.5">
                    الموسم / الشهر
                  </label>
                  <select
                    value={monthFocus}
                    onChange={(e) => setMonthFocus(e.target.value as typeof monthFocus)}
                    className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
                  >
                    <option value="general">عام</option>
                    <option value="rajab">شهر رجب</option>
                    <option value="shaban">شهر شعبان</option>
                    <option value="ramadan">شهر رمضان</option>
                  </select>
                </div>
              </div>

              {/* Quality / Speed Mode Selector */}
              <div className="space-y-2">
                <span className="text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9]">
                  وضع الإعداد والسرعة:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {QUALITY_MODES.map((m) => {
                    const active = qualityMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setQualityMode(m.id)}
                        className={`p-3 rounded-xl border text-right transition-all space-y-1 ${
                          active
                            ? 'border-[#144535] dark:border-[#C9A45C] bg-[#F1F6F3] dark:bg-[#11241C]'
                            : 'border-[#E5DFD3] dark:border-[#26352E] bg-[#FAF7F0] dark:bg-[#121B17] hover:border-[#C9A45C]/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#1B1E1C] dark:text-[#F2EFE9] inline-flex items-center gap-1">
                            {m.id === 'fast' && <Zap className="w-3.5 h-3.5 text-[#144535] dark:text-[#84C9AF]" />}
                            {m.id === 'scholarly' && <BookOpenCheck className="w-3.5 h-3.5 text-[#8A6A2F] dark:text-[#E4C98B]" />}
                            {m.id === 'verified' && <Globe className="w-3.5 h-3.5 text-[#144535] dark:text-[#C9A45C]" />}
                            {m.label}
                          </span>
                          <span className="text-[10px] font-medium text-[#8A6A2F] dark:text-[#C9A45C]">
                            {m.badge}
                          </span>
                        </div>
                        <p className="text-[11px] leading-relaxed text-[#5C615B] dark:text-[#A9B1A9]">
                          {m.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Introduction Picker & Mount */}
              <KhutbahIntroPicker
                introPresetId={introPresetId}
                customIntro={customIntro}
                onChangePreset={setIntroPresetId}
                onChangeCustomIntro={setCustomIntro}
                hasActiveKhutbah={Boolean(currentKhutbah)}
                onMountIntroNow={() => void handleMountIntroNow()}
                mountingIntro={mountingIntro}
              />

              {/* Upload Images / PDF / TXT Drafts */}
              <div className="rounded-xl border border-dashed border-[#C9A45C]/70 bg-[#FAF7F0]/70 dark:bg-[#121B17] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-[#1B1E1C] dark:text-[#F2EFE9] inline-flex items-center gap-1.5">
                      <Paperclip className="w-3.5 h-3.5 text-[#144535] dark:text-[#C9A45C]" />
                      ارفع صورة خطبة أو ملف PDF أو نصي ليطوّرها ويخرّج أدلتها
                    </p>
                    <p className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9]">
                      يمكنك رفع حتى 3 صور أو ملفات (يتم ضغط الصور تلقائياً لسرعة الإرسال).
                    </p>
                  </div>
                  <input
                    ref={composerFileRef}
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,application/pdf,.txt,.md,text/plain"
                    onChange={(e) => void handleComposerFilesSelected(e.target.files)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => composerFileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#144535]/35 dark:border-[#C9A45C]/50 bg-white dark:bg-[#17211C] text-xs font-semibold text-[#144535] dark:text-[#C9A45C] hover:bg-[#144535] hover:text-white transition-colors"
                  >
                    <Paperclip className="w-3.5 h-3.5" />
                    اختيار صور أو ملفات
                  </button>
                </div>

                {composerAttachments.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {composerAttachments.map((att) => (
                      <div
                        key={att.id}
                        className="inline-flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-lg border border-[#E5DFD3] dark:border-[#2C3E36] bg-white dark:bg-[#17211C] text-xs"
                      >
                        {att.kind === 'image' && att.previewUrl ? (
                          <img src={att.previewUrl} alt={att.name} className="w-7 h-7 rounded object-cover" />
                        ) : att.kind === 'image' ? (
                          <ImageIcon className="w-4 h-4 text-[#144535]" />
                        ) : (
                          <FileText className="w-4 h-4 text-[#8A6A2F]" />
                        )}
                        <span className="max-w-[160px] truncate">{att.name}</span>
                        <button
                          type="button"
                          onClick={() => setComposerAttachments((prev) => prev.filter((x) => x.id !== att.id))}
                          className="text-[#5C615B] hover:text-red-600"
                          aria-label="إزالة الملف"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9] mb-1.5">
                  محاور أو توجيهات إضافية (اختياري)
                </label>
                <textarea
                  rows={2}
                  maxLength={900}
                  value={extraNotes}
                  onChange={(e) => setExtraNotes(e.target.value)}
                  placeholder="مثال: التركيز على أثر الصيام في ضبط اللسان وربطه بواقع الأسرة المصرية، مع ذكر سورة البقرة: 183..."
                  className="w-full px-4 py-2.5 text-sm rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9] leading-relaxed"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-800 dark:text-red-200 leading-relaxed flex flex-wrap items-center justify-between gap-2"
                >
                  <span>{error}</span>
                  <button
                    type="button"
                    onClick={() => void handleGenerate()}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-red-700 hover:bg-red-800 text-white font-semibold shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" />
                    إعادة المحاولة
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#0B6B4F] hover:bg-[#08533D] dark:bg-[#198A68] dark:hover:bg-[#22A37D] text-white text-sm font-semibold transition-colors disabled:opacity-75"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span className="tabular-nums">
                        جاري صياغة الخطبة وتخريج الأدلة... ({genElapsedSec} ث)
                      </span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      إعداد الخطبة الآن
                    </>
                  )}
                </button>
                {loading && (
                  <button
                    type="button"
                    onClick={handleCancelGenerate}
                    className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold transition-colors"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                    إلغاء
                  </button>
                )}
                <span className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9]">
                  تشمل: آية محورية + محاور + خطبتين + تخريج + تنبيهات + نصائح إلقاء.
                </span>
              </div>
            </form>

            {/* Saved Sermons Sidebar */}
            <aside className="lg:col-span-4 rounded-2xl border border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#EFEAE0] dark:border-[#24322B] pb-3">
                <h3 className="font-serif-ar text-lg font-bold text-[#1B1E1C] dark:text-[#F2EFE9] inline-flex items-center gap-2">
                  <ScrollText className="w-4 h-4 text-[#8A6A2F] dark:text-[#C9A45C]" />
                  خطبي المحفوظة ({savedList.length})
                </h3>
              </div>

              {savedList.length === 0 ? (
                <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] leading-relaxed py-6 text-center">
                  ستظهر هنا الخطب التي تقوم بحفظها لتعود إليها في أي وقت أو تفتحها مباشرة في وضع المنبر.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-[460px] overflow-y-auto">
                  {savedList.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl border border-[#EFEAE0] dark:border-[#24322B] bg-[#FAF7F0] dark:bg-[#121B17] flex items-start justify-between gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentKhutbah(item);
                          window.setTimeout(() => {
                            document.getElementById('khutbah-output')?.scrollIntoView({ behavior: 'smooth' });
                          }, 80);
                        }}
                        className="text-right min-w-0 flex-1 space-y-1"
                      >
                        <p className="text-xs font-bold text-[#1B1E1C] dark:text-[#F2EFE9] line-clamp-2">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9]">
                          {item.occasion} · {item.readingMinutes ? `${item.readingMinutes} د` : item.durationLabel}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSaved(item.id)}
                        aria-label="حذف الخطبة"
                        className="p-1 text-[#5C615B] hover:text-red-600 dark:hover:text-red-400 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </aside>
          </div>

          {/* Generated Khutbah Output */}
          {currentKhutbah && (
            <section
              id="khutbah-output"
              className="space-y-6"
            >
              {/* Interactive Chat Editor embedded above or right below toolbar */}
              <KhutbahChatPanel
                currentKhutbah={currentKhutbah}
                customIntro={customIntro}
                messages={chatMessages}
                canUndo={historyStack.length > 0}
                onUndo={handleUndoKhutbah}
                onAppendMessage={(msg) => setChatMessages((prev) => [...prev, msg])}
                onUpdateKhutbah={(doc, isFinalized) => applyKhutbahUpdate(doc, isFinalized)}
              />

              <div className={`rounded-2xl border overflow-hidden shadow-sm ${
                currentKhutbah.status === 'finalized'
                  ? 'border-[#144535] dark:border-[#2E7D63] bg-[#FEFDF9] dark:bg-[#141E19]'
                  : 'border-[#C9A45C]/55 bg-[#FEFDF9] dark:bg-[#141E19]'
              }`}>
              {/* Output Header & Action Bar */}
              <div className="p-6 sm:p-8 border-b border-[#E5DFD3] dark:border-[#26352E] bg-[#FAF7F0] dark:bg-[#101814] space-y-5">
                {currentKhutbah.status === 'finalized' && (
                  <div className="rounded-xl bg-[#144535] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <span className="inline-flex items-center gap-2 font-bold">
                      <CheckCircle2 className="w-4 h-4 text-[#E4C98B]" />
                      تم اعتماد الخطبة — جاهزة الآن للإلقاء على المنبر أو التحميل للطباعة
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setElapsedSec(0);
                        setScrollProgress(0);
                        setTimerRunning(true);
                        setMinbarMode(true);
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-[#C9A45C] text-[#0A1410] font-bold"
                    >
                      افتح وضع المنبر الآن
                    </button>
                  </div>
                )}

                <div className="flex flex-col gap-5">
                  <div className="space-y-2.5 w-full min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-[#8E6B29] dark:text-[#CFA95E]">
                      <span>{currentKhutbah.occasion}</span>
                      <span aria-hidden="true">·</span>
                      <span>{currentKhutbah.durationLabel}</span>
                      {currentKhutbah.status === 'finalized' ? (
                        <span className="text-[#0F382B] dark:text-[#84C9AF] font-bold">· معتمدة وجاهزة</span>
                      ) : (
                        <span>· مسودة قيد التطوير</span>
                      )}
                      {currentKhutbah.estimatedWords && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="w-3.5 h-3.5" />
                            نحو {currentKhutbah.estimatedWords} كلمة (≈ {currentKhutbah.readingMinutes || 10} د إلقاء)
                          </span>
                        </>
                      )}
                    </div>
                    <h2 className="font-serif-ar text-3xl sm:text-[2.45rem] font-bold text-[#171B18] dark:text-[#F3EFE7] leading-[1.45] text-balance w-full">
                      {currentKhutbah.title}
                    </h2>
                    {currentKhutbah.subtitle && (
                      <p className="text-sm sm:text-[15px] text-[#585F59] dark:text-[#A4AEA5] leading-relaxed max-w-4xl">
                        {currentKhutbah.subtitle}
                      </p>
                    )}
                    {currentKhutbah.searchFallbackUsed && (
                      <p className="text-[11px] text-[#7A5C24] dark:text-[#E4C98B]">
                        أُعدّت الخطبة بالوضع السريع الموثق لتجاوز ضغط البحث الحي المؤقت.
                      </p>
                    )}
                  </div>

                  <div className="pt-4 border-t border-[#E2D9C8] dark:border-[#24342C] flex flex-wrap items-center gap-2">
                    {currentKhutbah.status !== 'finalized' && (
                      <button
                        type="button"
                        onClick={handleMarkDone}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F382B] hover:bg-[#0B2A20] dark:bg-[#2C785F] text-white text-xs font-bold transition-colors whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        تم — اعتماد الخطبة
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setElapsedSec(0);
                        setScrollProgress(0);
                        setTimerRunning(true);
                        setMinbarMode(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#CFA95E] hover:bg-[#D8B671] text-[#0B120F] text-xs font-bold transition-colors whitespace-nowrap"
                    >
                      <Mic className="w-4 h-4" />
                      وضع الإلقاء على المنبر
                    </button>
                    {historyStack.length > 0 && (
                      <button
                        type="button"
                        onClick={handleUndoKhutbah}
                        className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#16221C] text-xs font-medium text-[#171B18] dark:text-[#F3EFE7] whitespace-nowrap"
                        title="التراجع عن آخر تعديل"
                      >
                        <Undo2 className="w-3.5 h-3.5" />
                        تراجع
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleCopyFull()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#16221C] text-xs font-medium text-[#171B18] dark:text-[#F3EFE7] whitespace-nowrap"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-[#0F382B]" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? 'تم النسخ' : 'نسخ النص'}
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadKhutbahHtml(currentKhutbah)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#16221C] text-xs font-medium text-[#171B18] dark:text-[#F3EFE7] whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      تحميل للطباعة
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSaveKhutbah()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#0F382B]/35 dark:border-[#2C785F] bg-white dark:bg-[#16221C] text-[#0F382B] dark:text-[#84C9AF] text-xs font-medium whitespace-nowrap"
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      حفظ
                    </button>
                    <button
                      type="button"
                      disabled={socialLoading}
                      onClick={() => void handleGenerateSocialPost()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#CFA95E]/65 bg-[#FBF6EA] dark:bg-[#1D1910] text-[#7A5C24] dark:text-[#E4C98B] text-xs font-semibold disabled:opacity-60 whitespace-nowrap"
                    >
                      {socialLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Share2 className="w-3.5 h-3.5" />
                      )}
                      منشور للمشاركة
                    </button>
                    <button
                      type="button"
                      disabled={auditLoading}
                      onClick={() => void handleAuditKhutbah()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#0F382B]/40 dark:border-[#2C785F] bg-[#EFF6F2] dark:bg-[#13251E] text-[#0F382B] dark:text-[#84C9AF] text-xs font-semibold disabled:opacity-60 whitespace-nowrap"
                    >
                      {auditLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <ShieldCheck className="w-3.5 h-3.5" />
                      )}
                      فحص جودة وتوثيق الخطبة (AI)
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#16221C] text-xs text-[#585F59] dark:text-[#A4AEA5]"
                      title="طباعة"
                    >
                      <Printer className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {savedNotice && (
                  <p className="text-xs font-medium text-[#144535] dark:text-[#84C9AF]">
                    {savedNotice}
                  </p>
                )}

                {/* AI Refinement Toolbar */}
                <div className="pt-4 border-t border-[#E5DFD3] dark:border-[#24322B] space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold text-[#5C615B] dark:text-[#A9B1A9] inline-flex items-center gap-1 ml-1">
                      <Wand2 className="w-3.5 h-3.5 text-[#8A6A2F] dark:text-[#C9A45C]" />
                      تحسين وتطوير ذكي:
                    </span>
                    {REFINEMENT_ACTIONS.map((act) => (
                      <button
                        key={act.id}
                        type="button"
                        disabled={Boolean(refiningAction)}
                        onClick={() => void handleRefine(act.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#D8D0C1] dark:border-[#2C3E36] bg-white dark:bg-[#17211C] hover:border-[#144535] dark:hover:border-[#C9A45C] text-[11px] font-medium text-[#1B1E1C] dark:text-[#E8E4DC] disabled:opacity-50"
                      >
                        {refiningAction === act.id && <Loader2 className="w-3 h-3 animate-spin" />}
                        {act.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 max-w-xl">
                    <input
                      type="text"
                      maxLength={450}
                      value={customRefineText}
                      onChange={(e) => setCustomRefineText(e.target.value)}
                      placeholder="أو اكتب تعديلاً مخصصاً (مثال: أضف محوراً عن صلة الرحم...)"
                      className="flex-1 px-3.5 py-2 text-xs rounded-lg border border-[#D8D0C1] dark:border-[#2C3E36] bg-white dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#F2EFE9]"
                    />
                    <button
                      type="button"
                      disabled={!customRefineText.trim() || Boolean(refiningAction)}
                      onClick={() => void handleRefine('custom', customRefineText)}
                      className="px-4 py-2 rounded-lg bg-[#144535] dark:bg-[#2E7D63] text-white text-xs font-medium disabled:opacity-50 shrink-0"
                    >
                      {refiningAction === 'custom' ? 'جاري التعديل...' : 'تطبيق'}
                    </button>
                  </div>
                </div>

                {/* AI Voice Reader (WAV TTS) */}
                <div className="pt-4 border-t border-[#E5DFD3] dark:border-[#24322B] space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold text-[#144535] dark:text-[#84C9AF] inline-flex items-center gap-1.5 ml-1">
                      <Volume2 className="w-3.5 h-3.5" />
                      استمع للخطبة بصوت AI للتدريب على الإلقاء:
                    </span>
                    <select
                      value={ttsSegment}
                      onChange={(e) => setTtsSegment(e.target.value as 'first' | 'second' | 'dua')}
                      className="px-2.5 py-1.5 text-[11px] rounded-lg border border-[#D8D0C1] dark:border-[#2C3E36] bg-white dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#F2EFE9]"
                    >
                      <option value="first">المقدمة والخطبة الأولى</option>
                      <option value="second">الخطبة الثانية</option>
                      <option value="dua">الدعاء الجامع</option>
                    </select>
                    <select
                      value={ttsVoice}
                      onChange={(e) => setTtsVoice(e.target.value as 'Charon' | 'Kore' | 'Puck')}
                      className="px-2.5 py-1.5 text-[11px] rounded-lg border border-[#D8D0C1] dark:border-[#2C3E36] bg-white dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#F2EFE9]"
                    >
                      <option value="Charon">نبرة وقورة رصينة</option>
                      <option value="Puck">نبرة خطابية واضحة</option>
                      <option value="Kore">نبرة هادئة رقيقة</option>
                    </select>
                    <button
                      type="button"
                      disabled={ttsLoading}
                      onClick={() => void handleListenKhutbah()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-[11px] font-semibold disabled:opacity-60"
                    >
                      {ttsLoading ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          جاري توليد الصوت...
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5" />
                          تشغيل بصوت الذكاء الاصطناعي
                        </>
                      )}
                    </button>
                  </div>
                  {ttsError && (
                    <p className="text-[11px] text-red-700 dark:text-red-300">{ttsError}</p>
                  )}
                  {ttsAudioUrl && (
                    <div className="rounded-xl border border-[#D8D0C1] dark:border-[#2C3E36] bg-white dark:bg-[#17211C] p-3 flex flex-col sm:flex-row sm:items-center gap-3">
                      <audio controls src={ttsAudioUrl} className="w-full h-9" />
                      <a
                        href={ttsAudioUrl}
                        download={`${currentKhutbah.title.slice(0, 24)}-${ttsSegment}.wav`}
                        className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg border border-[#D8D0C1] dark:border-[#2C3E36] text-[11px] font-medium text-[#144535] dark:text-[#C9A45C] whitespace-nowrap shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                        حفظ WAV
                      </a>
                    </div>
                  )}
                  {ttsAudioUrl && ttsTruncated && (
                    <p className="text-[10px] text-[#5C615B] dark:text-[#A9B1A9]">
                      تم توليد أول جزء من الفقرة لتسريع التشغيل وضمان أفضل جودة صوتية.
                    </p>
                  )}
                </div>

                {/* Social Post Preview Card */}
                {socialError && (
                  <p className="text-[11px] text-red-700 dark:text-red-300">{socialError}</p>
                )}
                {socialPost && (
                  <div className="rounded-xl border border-[#C9A45C]/65 bg-white dark:bg-[#17211C] p-4 sm:p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-xs font-bold text-[#7A5C24] dark:text-[#E4C98B] inline-flex items-center gap-1.5">
                        <Share2 className="w-3.5 h-3.5" />
                        منشور جاهز للمشاركة على واتساب وفيسبوك
                      </h4>
                      <button
                        type="button"
                        onClick={() => setSocialPost(null)}
                        className="text-[#5C615B] hover:text-[#1B1E1C] dark:hover:text-white"
                        aria-label="إغلاق المنشور"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs sm:text-sm whitespace-pre-line leading-relaxed text-[#1B1E1C] dark:text-[#EDE9E0] bg-[#FAF7F0] dark:bg-[#101714] rounded-lg p-3.5 border border-[#EFEAE0] dark:border-[#24322B]">
                      {socialPost.text}
                      {socialPost.hashtags.length > 0 && (
                        <>
                          {'\n\n'}
                          <span className="text-[#144535] dark:text-[#84C9AF]">
                            {socialPost.hashtags.map((h) => `#${h.replace(/\s+/g, '_')}`).join(' ')}
                          </span>
                        </>
                      )}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopySocialPost()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#144535] dark:bg-[#2E7D63] text-white text-xs font-semibold"
                      >
                        {socialCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {socialCopied ? 'تم نسخ المنشور' : 'نسخ المنشور'}
                      </button>
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(
                          socialPost.text +
                            (socialPost.hashtags.length
                              ? `\n\n${socialPost.hashtags.map((h) => `#${h.replace(/\s+/g, '_')}`).join(' ')}`
                              : '')
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#144535]/35 dark:border-[#2E7D63] text-[#144535] dark:text-[#84C9AF] text-xs font-semibold"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        مشاركة عبر واتساب
                      </a>
                    </div>
                  </div>
                )}

                {/* AI Quality & Authenticity Audit Report Card */}
                {auditError && (
                  <p className="text-[11px] text-red-700 dark:text-red-300">{auditError}</p>
                )}
                {auditResult && (
                  <div className="rounded-xl border border-[#144535]/35 dark:border-[#2E7D63]/60 bg-white dark:bg-[#17211C] p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-xl bg-[#144535] dark:bg-[#2E7D63] text-white flex flex-col items-center justify-center shrink-0">
                          <span className="text-base font-bold leading-none">{auditResult.score}</span>
                          <span className="text-[9px] text-white/80">/ 100</span>
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5 text-xs font-bold text-[#144535] dark:text-[#84C9AF]">
                            <ShieldCheck className="w-4 h-4" />
                            تقرير تدقيق الخطبة قبل المنبر
                          </div>
                          <div className="text-[11px] font-semibold text-[#8A6A2F] dark:text-[#E4C98B] mt-0.5">
                            {auditResult.readinessLabel}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAuditResult(null)}
                        className="text-[#5C615B] hover:text-[#1B1E1C] dark:hover:text-white"
                        aria-label="إغلاق تقرير الفحص"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {auditResult.summary && (
                      <p className="text-xs sm:text-sm leading-relaxed text-[#303632] dark:text-[#E2DFD7]">
                        {auditResult.summary}
                      </p>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                      {auditResult.strengths.length > 0 && (
                        <div className="rounded-lg bg-[#EFF6F2] dark:bg-[#13251E] border border-[#CFE0D6] dark:border-[#244437] p-3 space-y-1.5">
                          <h5 className="font-bold text-[#144535] dark:text-[#84C9AF] flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            نقاط القوة
                          </h5>
                          <ul className="space-y-1 text-[#2A332E] dark:text-[#DCE6DF] list-disc pr-4">
                            {auditResult.strengths.map((item, idx) => (
                              <li key={idx}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {auditResult.issues.length > 0 && (
                        <div className="rounded-lg bg-amber-50 dark:bg-[#231B0E] border border-amber-200 dark:border-amber-800/60 p-3 space-y-1.5">
                          <h5 className="font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            تنبيهات تستحق المراجعة
                          </h5>
                          <ul className="space-y-1 text-amber-950 dark:text-amber-100 list-disc pr-4">
                            {auditResult.issues.map((item, idx) => (
                              <li key={idx}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {auditResult.suggestions.length > 0 && (
                        <div className="rounded-lg bg-[#FAF7F0] dark:bg-[#121B17] border border-[#E5DFD3] dark:border-[#26352E] p-3 space-y-1.5">
                          <h5 className="font-bold text-[#7A5C24] dark:text-[#E4C98B] flex items-center gap-1">
                            <Lightbulb className="w-3.5 h-3.5" />
                            مقترحات للارتقاء
                          </h5>
                          <ul className="space-y-1 text-[#303632] dark:text-[#E2DFD7] list-disc pr-4">
                            {auditResult.suggestions.map((item, idx) => (
                              <li key={idx}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Sermon Body */}
              <div className="p-6 sm:p-10 space-y-10">
                <article className="max-w-4xl mx-auto space-y-6">
                  {/* Opening Ayah Spotlight */}
                  {currentKhutbah.openingAyah?.text && (
                    <div className="rounded-2xl bg-[#144535] dark:bg-[#183328] text-white p-6 sm:p-7 text-center space-y-2">
                      <p className="font-quran text-2xl sm:text-3xl leading-[2.0] text-[#FBF9F4]">
                        ﴿ {currentKhutbah.openingAyah.text} ﴾
                      </p>
                      <p className="text-xs text-[#E4C98B]">{currentKhutbah.openingAyah.reference}</p>
                    </div>
                  )}

                  {/* Quick Pre-Minbar Outline Card */}
                  {currentKhutbah.outline && currentKhutbah.outline.length > 0 && (
                    <div className="rounded-xl border border-[#E5DFD3] dark:border-[#26352E] bg-[#FAF7F0] dark:bg-[#121B17] p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-bold text-[#8A6A2F] dark:text-[#E4C98B]">
                          بطاقة المحاور السريعة للمراجعة قبل الصعود
                        </h3>
                        <button
                          type="button"
                          onClick={() => void handleCopyOutline()}
                          className="text-[11px] font-medium text-[#144535] dark:text-[#84C9AF] hover:underline inline-flex items-center gap-1"
                        >
                          {copiedOutline ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          {copiedOutline ? 'تم النسخ' : 'نسخ المحاور'}
                        </button>
                      </div>
                      <ol className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs sm:text-sm text-[#1B1E1C] dark:text-[#E8E4DC] list-decimal pr-5 leading-relaxed">
                        {currentKhutbah.outline.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ol>
                    </div>
                  )}

                  <div className="space-y-4">
                    <h3 className="font-serif-ar text-2xl font-bold text-[#144535] dark:text-[#E2C27D] border-r-4 border-[#C9A45C] pr-3">
                      الخطبة الأولى
                    </h3>
                    <p className="font-serif-ar text-lg sm:text-xl leading-[2.1] text-[#144535] dark:text-[#98C9B7] font-semibold">
                      {currentKhutbah.openingPraise}
                    </p>
                    {currentKhutbah.firstKhutbah.map((para, idx) => (
                      <p
                        key={idx}
                        className="font-serif-ar text-lg sm:text-[19px] leading-[2.15] text-[#1B1E1C] dark:text-[#EDE9E0]"
                      >
                        {para}
                      </p>
                    ))}
                  </div>

                  <div className="py-4 my-6 border-y border-dashed border-[#D8D0C1] dark:border-[#304239] text-center text-sm font-medium text-[#8A6A2F] dark:text-[#C9A45C]">
                    {currentKhutbah.sittingPauseNote}
                  </div>

                  <div className="space-y-4">
                    <h3 className="font-serif-ar text-2xl font-bold text-[#144535] dark:text-[#E2C27D] border-r-4 border-[#C9A45C] pr-3">
                      الخطبة الثانية
                    </h3>
                    {currentKhutbah.secondKhutbah.map((para, idx) => (
                      <p
                        key={idx}
                        className="font-serif-ar text-lg sm:text-[19px] leading-[2.15] text-[#1B1E1C] dark:text-[#EDE9E0]"
                      >
                        {para}
                      </p>
                    ))}
                  </div>

                  {currentKhutbah.closingDua && (
                    <div className="rounded-2xl border-r-4 border-[#144535] dark:border-[#C9A45C] bg-[#F3EFE6] dark:bg-[#192620] p-6 space-y-2">
                      <h4 className="font-serif-ar text-xl font-bold text-[#144535] dark:text-[#E2C27D]">
                        الدعاء الجامع
                      </h4>
                      <p className="font-serif-ar text-lg sm:text-xl leading-[2.2] text-[#1B1E1C] dark:text-[#F2EFE9] whitespace-pre-line">
                        {currentKhutbah.closingDua}
                      </p>
                    </div>
                  )}

                  {currentKhutbah.companionDua && (
                    <div className="rounded-xl border border-dashed border-[#C9A45C]/70 bg-[#FBF7EE] dark:bg-[#1A1811] p-4 space-y-1">
                      <p className="text-[11px] font-bold text-[#8A6A2F] dark:text-[#E4C98B]">
                        دعاء قصير يحفظه المصلون ويرددونه بعد الخطبة:
                      </p>
                      <p className="font-serif-ar text-base sm:text-lg leading-relaxed text-[#1B1E1C] dark:text-[#EDE9E0]">
                        {currentKhutbah.companionDua}
                      </p>
                    </div>
                  )}
                </article>

                {/* Sources & Methodological Verification */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-8 border-t border-[#E5DFD3] dark:border-[#26352E]">
                  <div className="lg:col-span-7 space-y-4">
                    <h3 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
                      المصادر والتخريج ({currentKhutbah.sources.length})
                    </h3>
                    <div className="space-y-3">
                      {currentKhutbah.sources.map((src, i) => (
                        <div
                          key={i}
                          className="rounded-xl border border-[#EFEAE0] dark:border-[#24322B] bg-white dark:bg-[#17211C] p-4 space-y-1"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="font-semibold text-[#144535] dark:text-[#84C9AF]">
                              {sourceTypeLabels[src.type]} · {src.grade}
                            </span>
                            <span className="text-[#8A6A2F] dark:text-[#C9A45C]">{src.reference}</span>
                          </div>
                          <p className="text-sm text-[#1B1E1C] dark:text-[#EDE9E0] leading-relaxed">
                            {src.citation}
                          </p>
                        </div>
                      ))}
                    </div>

                    {currentKhutbah.webSources && currentKhutbah.webSources.length > 0 && (
                      <div className="pt-3 space-y-2">
                        <p className="text-xs font-semibold text-[#5C615B] dark:text-[#A9B1A9] inline-flex items-center gap-1.5">
                          <Globe className="w-3.5 h-3.5" />
                          روابط التحقق المستخدمة في البحث:
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {currentKhutbah.webSources.map((ws) => {
                            const safeHref = sanitizeHttpsUrl(ws.url);
                            if (!safeHref) return null;
                            return (
                              <a
                                key={safeHref}
                                href={safeHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5DFD3] dark:border-[#2C3E36] text-[11px] text-[#144535] dark:text-[#98C9B7] hover:underline"
                              >
                                <ExternalLink className="w-3 h-3 shrink-0" />
                                <span className="truncate max-w-[200px]">{ws.title}</span>
                              </a>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="lg:col-span-5 space-y-5">
                    {currentKhutbah.weakReportWarnings.length > 0 && (
                      <div className="rounded-xl border border-[#D8C190] dark:border-[#5D4C29] bg-[#FBF7EE] dark:bg-[#1B1912] p-5 space-y-3">
                        <h4 className="font-serif-ar text-lg font-bold text-[#7A5C24] dark:text-[#E4C98B] inline-flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          تنبيهات منهجية للخطيب
                        </h4>
                        <ul className="space-y-2 text-xs sm:text-sm text-[#4A4335] dark:text-[#D5CEBF] leading-relaxed list-disc pr-4">
                          {currentKhutbah.weakReportWarnings.map((w, idx) => (
                            <li key={idx}>{w}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {currentKhutbah.practicalActions.length > 0 && (
                      <div className="rounded-xl border border-[#E5DFD3] dark:border-[#24322B] bg-[#FAF7F0] dark:bg-[#121B17] p-5 space-y-3">
                        <h4 className="font-serif-ar text-lg font-bold text-[#144535] dark:text-[#E2C27D]">
                          خطوات عملية للمصلين
                        </h4>
                        <ul className="space-y-2 text-xs sm:text-sm text-[#2B302D] dark:text-[#DCE2DC] leading-relaxed list-disc pr-4">
                          {currentKhutbah.practicalActions.map((act, idx) => (
                            <li key={idx}>{act}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {currentKhutbah.deliveryTips && currentKhutbah.deliveryTips.length > 0 && (
                      <div className="rounded-xl border border-[#E5DFD3] dark:border-[#24322B] bg-[#F3EFE6]/70 dark:bg-[#15201B] p-5 space-y-3">
                        <h4 className="font-serif-ar text-lg font-bold text-[#144535] dark:text-[#84C9AF] inline-flex items-center gap-2">
                          <Mic className="w-4 h-4 shrink-0" />
                          نصائح الإلقاء للخطيب
                        </h4>
                        <ul className="space-y-2 text-xs sm:text-sm text-[#2B302D] dark:text-[#DCE2DC] leading-relaxed list-disc pr-4">
                          {currentKhutbah.deliveryTips.map((tip, idx) => (
                            <li key={idx}>{tip}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              </div>
            </section>
          )}
        </>
      )}

      {/* TAB 2: DEDICATED INTERACTIVE CHAT, VOICE & FILE EDITOR */}
      {studioTab === 'chat' && (
        <section className="max-w-5xl mx-auto space-y-6">
          <KhutbahIntroPicker
            introPresetId={introPresetId}
            customIntro={customIntro}
            onChangePreset={setIntroPresetId}
            onChangeCustomIntro={setCustomIntro}
            hasActiveKhutbah={Boolean(currentKhutbah)}
            onMountIntroNow={() => void handleMountIntroNow()}
            mountingIntro={mountingIntro}
          />

          <KhutbahChatPanel
            currentKhutbah={currentKhutbah}
            customIntro={customIntro}
            messages={chatMessages}
            canUndo={historyStack.length > 0}
            onUndo={handleUndoKhutbah}
            onAppendMessage={(msg) => setChatMessages((prev) => [...prev, msg])}
            onUpdateKhutbah={(doc, isFinalized) => {
              applyKhutbahUpdate(doc, isFinalized);
            }}
          />

          {currentKhutbah && (
            <div className="rounded-2xl border border-[#C9A45C]/55 bg-[#FEFDF9] dark:bg-[#141E19] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 min-w-0 flex-1">
                <p className="text-[11px] font-medium text-[#8E6B29] dark:text-[#CFA95E]">
                  {currentKhutbah.status === 'finalized' ? 'خطبة معتمدة وجاهزة' : 'الخطبة الحالية قيد التعديل'} · نحو {currentKhutbah.estimatedWords || 0} كلمة
                </p>
                <h3 className="font-serif-ar text-xl font-bold text-[#171B18] dark:text-[#F3EFE7] leading-snug">
                  {currentKhutbah.title}
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {currentKhutbah.status !== 'finalized' && (
                  <button
                    type="button"
                    onClick={handleMarkDone}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#144535] text-white text-xs font-bold"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    تم — اعتماد
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setStudioTab('compose')}
                  className="px-4 py-2 rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] text-xs font-medium text-[#1B1E1C] dark:text-[#F2EFE9]"
                >
                  عرض النص الكامل
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setElapsedSec(0);
                    setScrollProgress(0);
                    setTimerRunning(true);
                    setMinbarMode(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#C9A45C] text-[#0A1410] text-xs font-bold"
                >
                  وضع المنبر
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: QUICK HADITH & REPORT CHECKER */}
      {studioTab === 'verify' && (
        <section className="max-w-4xl mx-auto space-y-6">
          <form
            onSubmit={(e) => void handleVerifyHadith(e)}
            className="rounded-2xl border border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] p-6 sm:p-8 space-y-5"
          >
            <div className="space-y-1.5">
              <h2 className="font-serif-ar text-2xl sm:text-3xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] inline-flex items-center gap-2">
                <SearchCheck className="w-6 h-6 text-[#144535] dark:text-[#C9A45C]" />
                محقّق الأحاديث والروايات قبل المنبر
              </h2>
              <p className="text-xs sm:text-sm text-[#5C615B] dark:text-[#A9B1A9] leading-relaxed">
                ضع أي حديث أو عبارة منتشرة للتأكد من ثبوتها ودرجتها وتخريجها المعروف، مع بديل صحيح جاهز للاستشهاد به.
              </p>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9]">
                أمثلة شائعة للفحص الفوري:
              </span>
              <div className="flex flex-wrap gap-2">
                {HADITH_SAMPLES.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    disabled={verifying}
                    onClick={() => void handleVerifyHadith(undefined, sample)}
                    className="px-3 py-1.5 rounded-lg border border-[#E5DFD3] dark:border-[#2C3E36] bg-[#FAF7F0] dark:bg-[#121B17] hover:border-[#144535] dark:hover:border-[#C9A45C] text-xs text-[#1B1E1C] dark:text-[#E8E4DC] disabled:opacity-60"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1B1E1C] dark:text-[#F2EFE9] mb-1.5">
                نص الحديث أو العبارة
              </label>
              <textarea
                rows={3}
                required
                maxLength={700}
                value={hadithInput}
                onChange={(e) => setHadithInput(e.target.value)}
                placeholder="اكتب الحديث أو الرواية المراد فحصها هنا..."
                className="w-full px-4 py-3 text-sm rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9] leading-relaxed"
              />
            </div>

            <label className="flex items-center gap-2.5 text-xs text-[#5C615B] dark:text-[#A9B1A9] cursor-pointer">
              <input
                type="checkbox"
                checked={verifyWithSearch}
                onChange={(e) => setVerifyWithSearch(e.target.checked)}
                className="accent-[#144535]"
              />
              تعزيز الفحص بالبحث المباشر في الشبكة (اختياري)
            </label>

            {verifyError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-800 dark:text-red-200"
              >
                {verifyError}
              </div>
            )}

            <button
              type="submit"
              disabled={verifying}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-sm font-semibold disabled:opacity-60"
            >
              {verifying ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  جاري الفحص والتخريج...
                </>
              ) : (
                <>
                  <SearchCheck className="w-4 h-4" />
                  فحص وتخريج الرواية
                </>
              )}
            </button>
          </form>

          {verifyResult && (
            <div className={`rounded-2xl border p-6 sm:p-8 space-y-5 ${verdictStyles[verifyResult.verdictLevel]}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2 text-lg sm:text-xl font-serif-ar font-bold">
                  {verifyResult.verdictLevel === 'authentic' || verifyResult.verdictLevel === 'acceptable' ? (
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                  ) : verifyResult.verdictLevel === 'fabricated' ? (
                    <ShieldAlert className="w-5 h-5 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 shrink-0" />
                  )}
                  الحكم العلمي: {verifyResult.verdict}
                </div>
                <span className="text-xs font-medium opacity-90">{verifyResult.reference}</span>
              </div>

              <p className="text-sm sm:text-base font-medium leading-relaxed">
                «{verifyResult.inputText}»
              </p>

              <div className="space-y-3 pt-2 border-t border-current/15 text-xs sm:text-sm leading-relaxed">
                <p>
                  <strong>الخلاصة:</strong> {verifyResult.summary}
                </p>
                <p>
                  <strong>كلام أهل العلم:</strong> {verifyResult.scholarsNotes}
                </p>
                <p>
                  <strong>التوجيه للمنبر:</strong> {verifyResult.minbarAdvice}
                </p>
                {verifyResult.authenticAlternative && (
                  <p className="p-3.5 rounded-xl bg-white/75 dark:bg-black/25">
                    <strong>البديل الصحيح الموثّق:</strong> {verifyResult.authenticAlternative}
                  </p>
                )}
              </div>

              {verifyResult.webSources && verifyResult.webSources.length > 0 && (
                <div className="pt-2 flex flex-wrap gap-2">
                  {verifyResult.webSources.map((ws) => {
                    const safeHref = sanitizeHttpsUrl(ws.url);
                    if (!safeHref) return null;
                    return (
                      <a
                        key={safeHref}
                        href={safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-current/25 text-[11px] hover:underline"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span className="truncate max-w-[200px]">{ws.title}</span>
                      </a>
                    );
                  })}
                </div>
              )}

              <p className="text-[11px] opacity-80">
                تنبيه: هذه الأداة مساعدة للباحث والخطيب، ويُستحب دائماً مطابقة النتيجة مع أصول كتب السنة أو موسوعات الحديث المعتمدة.
              </p>
            </div>
          )}
        </section>
      )}

      {/* Full-Screen Minbar Delivery / Teleprompter Mode */}
      {minbarMode && currentKhutbah && (
        <div
          role="dialog"
          aria-modal="true"
          className={`fixed inset-0 z-50 flex flex-col transition-colors ${
            minbarTheme === 'dark'
              ? 'bg-[#0A1410] text-[#FBF9F4]'
              : 'bg-[#F8F3E8] text-[#1D1B16]'
          }`}
        >
          {/* Thin top reading progress line */}
          <div className="h-1 w-full bg-black/15 dark:bg-white/10">
            <div
              className="h-full bg-[#C9A45C] transition-all duration-150"
              style={{ width: `${scrollProgress}%` }}
            />
          </div>

          <div
            className={`px-4 sm:px-8 py-3 border-b flex flex-wrap items-center justify-between gap-3 ${
              minbarTheme === 'dark'
                ? 'border-white/12 bg-[#070F0C]'
                : 'border-[#E0D6C3] bg-[#EFE8D9]'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <span
                aria-hidden="true"
                className={`hidden sm:inline-flex items-center px-2 py-0.5 rounded-md border text-[10.5px] font-serif-ar shrink-0 ${
                  minbarTheme === 'dark'
                    ? 'border-[#CFA95E]/40 text-[#E4C98B] bg-[#CFA95E]/10'
                    : 'border-[#0F382B]/30 text-[#0F382B] bg-[#0F382B]/8'
                }`}
              >
                مشكاة
              </span>
              <span
                className={`font-serif-ar text-lg font-bold leading-snug truncate ${
                  minbarTheme === 'dark' ? 'text-[#E4C98B]' : 'text-[#0F382B]'
                }`}
              >
                {currentKhutbah.title}
              </span>
              <span
                className={`text-xs font-mono tabular-nums px-2.5 py-1 rounded-lg ${
                  timerOverTarget
                    ? 'bg-amber-500 text-black font-bold'
                    : minbarTheme === 'dark'
                    ? 'bg-white/10 text-white/90'
                    : 'bg-[#144535]/10 text-[#144535]'
                }`}
              >
                {formatTimer(elapsedSec)} / {formatTimer(targetSec)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setMinbarTheme((t) => (t === 'dark' ? 'parchment' : 'dark'))}
                className={`px-3 py-1.5 rounded-lg ${
                  minbarTheme === 'dark' ? 'bg-white/10 hover:bg-white/20' : 'bg-[#144535]/10 hover:bg-[#144535]/20'
                }`}
              >
                {minbarTheme === 'dark' ? 'ورق فاتح' : 'داكن مريح'}
              </button>
              <button
                type="button"
                onClick={() => setTimerRunning((v) => !v)}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg ${
                  minbarTheme === 'dark' ? 'bg-white/10 hover:bg-white/20' : 'bg-[#144535]/10 hover:bg-[#144535]/20'
                }`}
              >
                {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {timerRunning ? 'إيقاف' : 'تشغيل'}
              </button>
              <button
                type="button"
                onClick={() => setElapsedSec(0)}
                className={`p-1.5 rounded-lg ${
                  minbarTheme === 'dark' ? 'bg-white/10 hover:bg-white/20' : 'bg-[#144535]/10 hover:bg-[#144535]/20'
                }`}
                title="تصفير المؤقت"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <div className="hidden sm:flex items-center gap-2 px-2">
                <span className="opacity-70">الخط</span>
                <input
                  type="range"
                  min={20}
                  max={42}
                  value={minbarFontSize}
                  onChange={(e) => setMinbarFontSize(Number(e.target.value))}
                  className="w-20 accent-[#C9A45C]"
                />
              </div>

              <div className="hidden sm:flex items-center gap-2 px-2">
                <span className="opacity-70">التمرير</span>
                <select
                  value={autoScrollSpeed}
                  onChange={(e) => setAutoScrollSpeed(Number(e.target.value))}
                  className={`px-2 py-1 rounded border ${
                    minbarTheme === 'dark'
                      ? 'bg-[#14241D] text-white border-white/15'
                      : 'bg-white text-[#1B1E1C] border-[#D8D0C1]'
                  }`}
                >
                  <option value={0}>يدوي</option>
                  <option value={1}>بطيء</option>
                  <option value={2}>متوسط</option>
                  <option value={3}>أسرع</option>
                </select>
              </div>

              <button
                type="button"
                onClick={() => {
                  setAutoScrollSpeed(0);
                  setTimerRunning(false);
                  setMinbarMode(false);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#C9A45C] text-[#0A1410] font-bold"
              >
                <X className="w-4 h-4" />
                إنهاء الإلقاء
              </button>
            </div>
          </div>

          <div
            ref={minbarScrollRef}
            onScroll={handleMinbarScroll}
            className="flex-1 overflow-y-auto px-6 sm:px-14 py-10"
          >
            <div
              className="max-w-4xl mx-auto space-y-8 font-serif-ar leading-[2.2]"
              style={{ fontSize: `${minbarFontSize}px` }}
            >
              {currentKhutbah.openingAyah?.text && (
                <p
                  className={`text-center font-quran text-[1.05em] pb-4 border-b border-dashed ${
                    minbarTheme === 'dark'
                      ? 'text-[#E4C98B] border-white/15'
                      : 'text-[#144535] border-[#C9A45C]/50'
                  }`}
                >
                  ﴿ {currentKhutbah.openingAyah.text} ﴾
                </p>
              )}
              <p className={minbarTheme === 'dark' ? 'text-[#E4C98B] font-bold' : 'text-[#144535] font-bold'}>
                {currentKhutbah.openingPraise}
              </p>
              {currentKhutbah.firstKhutbah.map((p, i) => (
                <p key={`f-${i}`}>{p}</p>
              ))}
              <div
                className={`py-6 my-8 border-y border-dashed text-center text-[0.78em] ${
                  minbarTheme === 'dark'
                    ? 'border-[#C9A45C]/40 text-[#E4C98B]'
                    : 'border-[#8A6A2F]/40 text-[#8A6A2F]'
                }`}
              >
                {currentKhutbah.sittingPauseNote}
              </div>
              {currentKhutbah.secondKhutbah.map((p, i) => (
                <p key={`s-${i}`}>{p}</p>
              ))}
              <div
                className={`pt-6 border-t space-y-4 ${
                  minbarTheme === 'dark' ? 'border-white/15' : 'border-[#D8D0C1]'
                }`}
              >
                <p className={minbarTheme === 'dark' ? 'text-[#E4C98B] font-bold text-[0.85em]' : 'text-[#144535] font-bold text-[0.85em]'}>
                  الدعاء الجامع
                </p>
                <p className="whitespace-pre-line">{currentKhutbah.closingDua}</p>
              </div>
              <div className="h-28" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
