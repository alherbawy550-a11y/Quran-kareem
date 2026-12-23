import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  Mic,
  RotateCcw,
  SearchCheck,
  Send,
  ShieldAlert,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { ActiveTab, KhutbahWebSource } from '../types/app';
import {
  blobToBase64,
  getBestAudioMimeType,
  getMicErrorMessage,
  postKhutbahApi,
} from '../lib/khutbahMedia';
import { sanitizeHttpsUrl } from '../lib/security';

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
  mode: 'ask' | 'verify';
  text: string;
  result?: SmartAssistantResult;
  createdAtMs: number;
}

interface SmartAssistantWidgetProps {
  activeTab: ActiveTab;
}

const CONTEXT_LABELS: Partial<Record<ActiveTab, string>> = {
  home: 'الرئيسية',
  mushaf: 'المصحف الشريف',
  recitations: 'التلاوات الصوتية',
  seasons: 'المواسم المباركة',
  khutbah: 'مُعدّ الخطب الذكي',
  lessons: 'الدروس وموسوعة التجويد',
  videos: 'الفيديوهات',
  library: 'المكتبة والكتب',
  wellness: 'زاد الصحة والمشروبات النبوية',
  tasbeeh: 'السبحة والأذكار',
  prayers: 'مواقيت الصلاة والقبلة',
  community: 'الخواطر والمجتمع',
  account: 'حسابي',
};

const QUICK_PROMPTS: Record<'ask' | 'verify', string[]> = {
  ask: [
    'اشرح لي الفرق بين الإخفاء الحقيقي والإظهار الحلقي بأمثلة',
    'ما هو فضل قراءة سورة الملك قبل النوم؟',
    'ما شروط سجود السهو في الصلاة؟',
    'كيف أبدأ ختمة قرآن منتظمة في 30 يوماً؟',
  ],
  verify: [
    'تحقق من حديث: اللهم بارك لنا في رجب وشعبان وبلغنا رمضان',
    'تحقق من صحة حديث: من قرأ سورة الكهف يوم الجمعة أضاء له من النور',
    'تحقق من حديث: صوموا تصحوا',
    'تحقق من: هل غسل الأسنان بالمعجون يُفطّر الصائم؟',
  ],
};

const STATUS_STYLES: Record<SmartAssistantResult['verificationStatus'], string> = {
  verified_high:
    'border-[#144535]/30 bg-[#EFF6F2] text-[#144535] dark:border-[#2E7D63]/50 dark:bg-[#11241C] dark:text-[#8FD1C1]',
  verified_medium:
    'border-[#2E6B5E]/30 bg-[#F0F7F5] text-[#1E5649] dark:border-[#3A7D6F]/50 dark:bg-[#132420] dark:text-[#98D2C3]',
  needs_review:
    'border-[#C9A45C]/55 bg-[#FBF6EA] text-[#7A5C24] dark:border-[#8A6A2F]/60 dark:bg-[#1D1910] dark:text-[#E4C98B]',
  caution_weak:
    'border-red-300 bg-red-50 text-red-800 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-200',
};

const HISTORY_STORAGE_KEY = 'mishkat_smart_assistant_v1';

function loadSavedMessages(): AssistantMessage[] {
  try {
    const raw = sessionStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AssistantMessage[]).slice(-20) : [];
  } catch {
    return [];
  }
}

export const SmartAssistantWidget: React.FC<SmartAssistantWidgetProps> = ({ activeTab }) => {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'ask' | 'verify'>('ask');
  const [useSearch, setUseSearch] = useState(true);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<AssistantMessage[]>(loadSavedMessages);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(messages.slice(-20)));
    } catch {
      // ignore
    }
  }, [messages]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [open, messages.length, loading]);

  const handleSendRef = useRef<(overrideText?: string, overrideMode?: 'ask' | 'verify') => Promise<void>>(
    async () => {}
  );

  const handleSend = async (overrideText?: string, overrideMode?: 'ask' | 'verify') => {
    const text = (overrideText ?? input).trim();
    const effectiveMode = overrideMode ?? mode;
    if (text.length < 3 || loading) return;

    setError(null);
    const userMsg: AssistantMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      mode: effectiveMode,
      text,
      createdAtMs: Date.now(),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!overrideText) setInput('');
    setLoading(true);

    try {
      const res = await postKhutbahApi<{ result?: SmartAssistantResult }>('/api/khutbah/assistant', {
        question: text,
        mode: effectiveMode,
        useSearchGrounding: effectiveMode === 'verify' ? true : useSearch,
        pageContext: CONTEXT_LABELS[activeTab] || 'مشكاة',
        history: nextHistory.slice(-6).map((m) => ({
          role: m.role,
          text: m.text,
        })),
      });

      if (!res.ok || !res.data?.result) {
        setError(res.error || 'تعذّر الحصول على إجابة حالياً. حاول مرة أخرى.');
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
      setError('تعذّر الاتصال بالمساعد الذكي. تحقق من الاتصال وحاول مجدداً.');
    } finally {
      setLoading(false);
    }
  };

  handleSendRef.current = handleSend;

  useEffect(() => {
    const onExternalOpen = (e: Event) => {
      const detail = (e as CustomEvent<{ question?: string; mode?: 'ask' | 'verify' }>).detail;
      setOpen(true);
      if (detail?.mode) setMode(detail.mode);
      if (detail?.question) {
        setInput(detail.question);
        void handleSendRef.current(detail.question, detail.mode || 'ask');
      }
    };
    window.addEventListener('mishkat-open-assistant', onExternalOpen);
    return () => window.removeEventListener('mishkat-open-assistant', onExternalOpen);
  }, []);

  const handleToggleVoice = async () => {
    setError(null);
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('متصفحك لا يدعم تسجيل الصوت. اكتب سؤالك مباشرة.');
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

  const handleCopy = async (id: string, msg: AssistantMessage) => {
    const srcLines = msg.result?.sourcesMentioned?.length
      ? `\n\nالمصادر:\n- ${msg.result.sourcesMentioned.join('\n- ')}`
      : '';
    try {
      await navigator.clipboard.writeText(`${msg.text}${srcLines}`);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <>
      {/* Floating Launcher Icon (Bottom-Left in RTL, above persistent audio bar) */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="افتح المساعد الذكي والتحقق من الإجابات"
          title="المساعد الذكي والتحقق من الإجابات"
          className="fixed bottom-24 left-4 sm:left-6 z-40 group inline-flex items-center gap-2 h-13 px-4 rounded-full bg-gradient-to-l from-[#144535] to-[#0D2F23] dark:from-[#C9A45C] dark:to-[#B58F46] text-white dark:text-[#0D2119] shadow-xl border border-[#C9A45C]/60 dark:border-[#E4C98B]/60 hover:scale-[1.03] active:scale-[0.98] transition-transform"
        >
          <Sparkles className="w-5 h-5 shrink-0 text-[#E4C98B] dark:text-[#0D2119]" />
          <span className="text-xs font-bold whitespace-nowrap hidden sm:inline">
            المساعد الذكي
          </span>
        </button>
      )}

      {/* Assistant Drawer */}
      {open && (
        <div
          role="dialog"
          aria-label="مساعد مشكاة الذكي والتحقق من الإجابات"
          className="fixed bottom-4 left-3 right-3 sm:left-6 sm:right-auto sm:bottom-6 z-50 sm:w-[440px] h-[min(82vh,650px)] flex flex-col rounded-2xl border border-[#C9A45C]/60 bg-[#FEFDF9] dark:bg-[#121B17] shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3.5 bg-gradient-to-l from-[#144535] to-[#0D2F23] text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#C9A45C]/20 border border-[#C9A45C]/50 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-[#E4C98B]" />
              </div>
              <div className="min-w-0">
                <h2 className="font-serif-ar text-lg font-bold leading-none truncate">
                  مساعد مشكاة الذكي
                </h2>
                <p className="text-[10px] text-white/75 mt-1 truncate">
                  إجابات موثّقة · تحقق من الآيات والأحاديث والمصادر
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setMessages([]);
                    setError(null);
                  }}
                  title="مسح المحادثة"
                  aria-label="مسح المحادثة"
                  className="p-2 rounded-lg text-white/75 hover:bg-white/10 hover:text-white"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="إغلاق المساعد الذكي"
                className="p-2 rounded-lg text-white/80 hover:bg-white/10 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Mode Tabs */}
          <div className="px-3 py-2.5 bg-[#FAF7F0] dark:bg-[#0F1713] border-b border-[#E5DFD3] dark:border-[#24322B] flex items-center justify-between gap-2">
            <div className="inline-flex p-0.5 rounded-lg bg-[#EAE3D5] dark:bg-[#1B2621]">
              <button
                type="button"
                onClick={() => setMode('ask')}
                className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  mode === 'ask'
                    ? 'bg-white dark:bg-[#144535] text-[#144535] dark:text-white shadow-sm'
                    : 'text-[#5C615B] dark:text-[#A9B1A9]'
                }`}
              >
                سؤال وإجابة
              </button>
              <button
                type="button"
                onClick={() => setMode('verify')}
                className={`inline-flex items-center gap-1 px-3 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  mode === 'verify'
                    ? 'bg-[#C9A45C] text-[#0D2119] shadow-sm'
                    : 'text-[#5C615B] dark:text-[#A9B1A9]'
                }`}
              >
                <SearchCheck className="w-3 h-3" />
                تحقّق من صحة إجابة
              </button>
            </div>

            {mode === 'ask' && (
              <label className="inline-flex items-center gap-1.5 text-[10px] text-[#5C615B] dark:text-[#A9B1A9] cursor-pointer whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={useSearch}
                  onChange={(e) => setUseSearch(e.target.checked)}
                  className="accent-[#144535]"
                />
                توثيق بالبحث
              </label>
            )}
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#FBF9F4] dark:bg-[#101814]">
            {messages.length === 0 ? (
              <div className="space-y-4 py-2">
                <div className="rounded-xl border border-[#E5DFD3] dark:border-[#24322B] bg-white dark:bg-[#17211C] p-3.5 text-xs text-[#454A45] dark:text-[#C7CEC7] leading-relaxed space-y-1.5">
                  <p className="font-bold text-[#144535] dark:text-[#E4C98B]">
                    {mode === 'verify'
                      ? 'وضع التحقق وتدقيق الإجابات والأحاديث'
                      : 'كيف يمكنني مساعدتك اليوم؟'}
                  </p>
                  <p>
                    {mode === 'verify'
                      ? 'ألصق أي حديث أو آية أو إجابة دينية منتشرة وسأفحص صحتها وتخريجها بالبحث الحي في المصادر الموثوقة مع بيان البديل الصحيح عند الضعف.'
                      : 'اسأل في القرآن والتفسير وأحكام التجويد والفقه الميسر والسيرة، أو بدّل إلى تبويب «تحقّق من صحة إجابة» للتدقيق العلمي.'}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium text-[#5C615B] dark:text-[#A9B1A9]">
                    اقتراحات سريعة:
                  </p>
                  <div className="grid grid-cols-1 gap-1.5">
                    {QUICK_PROMPTS[mode].map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void handleSend(prompt, mode)}
                        className="text-right px-3 py-2 rounded-xl border border-[#E5DFD3] dark:border-[#26352E] bg-white dark:bg-[#17211C] hover:border-[#144535] dark:hover:border-[#C9A45C] text-[11px] text-[#1B1E1C] dark:text-[#E8E4DC] transition-colors"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                if (msg.role === 'user') {
                  return (
                    <div key={msg.id} className="flex justify-start">
                      <div className="max-w-[88%] rounded-2xl rounded-tr-sm bg-[#144535] dark:bg-[#2E7D63] text-white px-3.5 py-2.5 text-xs leading-relaxed space-y-1">
                        {msg.mode === 'verify' && (
                          <span className="inline-flex items-center gap-1 text-[10px] text-[#E4C98B] font-medium">
                            <SearchCheck className="w-3 h-3" />
                            طلب تحقق
                          </span>
                        )}
                        <p className="whitespace-pre-line">{msg.text}</p>
                      </div>
                    </div>
                  );
                }

                const res = msg.result;
                const badgeStyle = res ? STATUS_STYLES[res.verificationStatus] : '';
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div className="w-full max-w-[96%] rounded-2xl rounded-tl-sm border border-[#E5DFD3] dark:border-[#26352E] bg-white dark:bg-[#17211C] p-3.5 text-xs text-[#1B1E1C] dark:text-[#EDE9E0] space-y-2.5 shadow-sm">
                      {res && (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[10px] font-bold ${badgeStyle}`}
                          >
                            {res.verificationStatus === 'verified_high' ? (
                              <CheckCircle2 className="w-3 h-3 shrink-0" />
                            ) : res.verificationStatus === 'caution_weak' ? (
                              <ShieldAlert className="w-3 h-3 shrink-0" />
                            ) : (
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                            )}
                            {res.verificationLabel}
                          </span>

                          {res.searchUsed && (
                            <span className="inline-flex items-center gap-1 text-[10px] text-[#5C615B] dark:text-[#A9B1A9]">
                              <Globe className="w-3 h-3" />
                              مؤيّد بالبحث
                            </span>
                          )}
                        </div>
                      )}

                      <p className="whitespace-pre-line leading-[1.85] text-[12.5px]">
                        {msg.text}
                      </p>

                      {res?.authenticAlternative && (
                        <div className="rounded-lg bg-[#EFF6F2] dark:bg-[#12241C] border border-[#144535]/20 p-2.5 text-[11px] text-[#144535] dark:text-[#8FD1C1]">
                          <strong>البديل الصحيح الموثّق:</strong> {res.authenticAlternative}
                        </div>
                      )}

                      {res?.checkedPoints && res.checkedPoints.length > 0 && (
                        <div className="pt-2 border-t border-[#EFEAE0] dark:border-[#24322B] space-y-1">
                          <p className="text-[10px] font-bold text-[#8A6A2F] dark:text-[#E4C98B]">
                            نقاط التحقق والمراجعة:
                          </p>
                          <ul className="list-disc pr-4 space-y-0.5 text-[11px] text-[#454A45] dark:text-[#C7CEC7]">
                            {res.checkedPoints.map((pt, i) => (
                              <li key={i}>{pt}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {res?.sourcesMentioned && res.sourcesMentioned.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {res.sourcesMentioned.map((src, i) => (
                            <span
                              key={i}
                              className="px-2 py-0.5 rounded bg-[#F3EFE6] dark:bg-[#1F2D27] text-[10px] text-[#454A45] dark:text-[#C7CEC7]"
                            >
                              {src}
                            </span>
                          ))}
                        </div>
                      )}

                      {res?.webSources && res.webSources.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {res.webSources.map((ws) => {
                            const safeHref = sanitizeHttpsUrl(ws.url);
                            if (!safeHref) return null;
                            return (
                              <a
                                key={safeHref}
                                href={safeHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[#D8D0C1] dark:border-[#2F4038] text-[10px] text-[#144535] dark:text-[#8FD1C1] hover:underline"
                              >
                                <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                                <span className="truncate max-w-[160px]">{ws.title}</span>
                              </a>
                            );
                          })}
                        </div>
                      )}

                      {res?.caveat && (
                        <p className="text-[10px] text-[#5C615B] dark:text-[#98A39B] leading-relaxed pt-1 border-t border-dashed border-[#E5DFD3] dark:border-[#26342D]">
                          {res.caveat}
                        </p>
                      )}

                      {/* Actions */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => void handleCopy(msg.id, msg)}
                          className="inline-flex items-center gap-1 text-[10px] text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#144535]"
                        >
                          {copiedId === msg.id ? <Check className="w-3 h-3 text-[#144535]" /> : <Copy className="w-3 h-3" />}
                          {copiedId === msg.id ? 'نُسخت' : 'نسخ'}
                        </button>
                        {msg.mode !== 'verify' && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleSend(`تحقق بدقة من صحة المعلومات والأدلة الواردة في هذه الإجابة:\n${msg.text.slice(0, 700)}`, 'verify')
                            }
                            className="inline-flex items-center gap-1 text-[10px] text-[#8A6A2F] dark:text-[#E4C98B] hover:underline"
                          >
                            <RotateCcw className="w-3 h-3" />
                            أعد التحقق منها بالبحث
                          </button>
                        )}
                      </div>

                      {res?.followUps && res.followUps.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {res.followUps.map((fu) => (
                            <button
                              key={fu}
                              type="button"
                              onClick={() => void handleSend(fu, 'ask')}
                              className="text-right px-2.5 py-1 rounded-lg bg-[#FAF7F0] dark:bg-[#121B17] border border-[#E5DFD3] dark:border-[#28362F] text-[10px] text-[#144535] dark:text-[#8FD1C1] hover:border-[#144535]"
                            >
                              {fu}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}

            {(loading || transcribing) && (
              <div className="flex justify-end">
                <div className="rounded-2xl rounded-tl-sm border border-[#E5DFD3] dark:border-[#26352E] bg-white dark:bg-[#17211C] px-3.5 py-2.5 text-[11px] text-[#5C615B] dark:text-[#A9B1A9] inline-flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#144535] dark:text-[#C9A45C]" />
                  {transcribing
                    ? 'جاري تحويل صوتك إلى نص...'
                    : mode === 'verify'
                    ? 'جاري البحث والتحقق العلمي من المصادر...'
                    : 'جاري تجهيز الإجابة الموثّقة...'}
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {error && (
            <div className="mx-3 mb-2 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3 py-1.5 text-[11px] text-red-800 dark:text-red-200">
              {error}
            </div>
          )}

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend();
            }}
            className="p-3 bg-white dark:bg-[#141E19] border-t border-[#E5DFD3] dark:border-[#24322B] flex items-center gap-2"
          >
            <button
              type="button"
              onClick={() => void handleToggleVoice()}
              disabled={loading || transcribing}
              aria-label={recording ? 'إيقاف التسجيل' : 'سؤال بالصوت'}
              className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
                recording
                  ? 'bg-red-600 border-red-600 text-white animate-pulse'
                  : 'border-[#D8D0C1] dark:border-[#2F4038] bg-[#FAF7F0] dark:bg-[#121B17] text-[#144535] dark:text-[#C9A45C]'
              }`}
            >
              {recording ? <Square className="w-3.5 h-3.5 fill-current" /> : <Mic className="w-4 h-4" />}
            </button>

            <input
              type="text"
              maxLength={1500}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading || recording || transcribing}
              placeholder={
                mode === 'verify'
                  ? 'ألصق الحديث أو الإجابة للتحقق منها...'
                  : 'اسأل في القرآن أو التجويد أو الفقه...'
              }
              className="flex-1 h-9 px-3 text-xs rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9] focus:outline-none focus:ring-2 focus:ring-[#144535]/30"
            />

            <button
              type="submit"
              disabled={loading || recording || transcribing || input.trim().length < 3}
              aria-label="إرسال"
              className="w-9 h-9 rounded-xl bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white flex items-center justify-center shrink-0 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
