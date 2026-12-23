import React, { useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Loader2,
  MessageSquare,
  Mic,
  Paperclip,
  Send,
  Square,
  Undo2,
  X,
} from 'lucide-react';
import { KhutbahAttachment, KhutbahChatMessage, KhutbahDocument } from '../types/app';
import {
  blobToBase64,
  getBestAudioMimeType,
  getMicErrorMessage,
  postKhutbahApi,
  prepareAttachmentFiles,
  prepareAudioUpload,
} from '../lib/khutbahMedia';

interface KhutbahChatPanelProps {
  currentKhutbah: KhutbahDocument | null;
  customIntro: string;
  messages: KhutbahChatMessage[];
  canUndo: boolean;
  onUndo: () => void;
  onAppendMessage: (msg: KhutbahChatMessage) => void;
  onUpdateKhutbah: (doc: KhutbahDocument, isFinalized?: boolean) => void;
}

const QUICK_PROMPTS = [
  { label: 'قوِّ المقدمة والأسلوب', text: 'قوِّ المقدمة واجعل الانتقال إلى أول فقرة أبلغ وأسلس.' },
  { label: 'ركّب مقدمتي الخاصة', text: 'ركّب مقدمتي الخاصة على الخطبة واجعلها متناسقة تماماً مع الموضوع.', isMountIntro: true },
  { label: 'أضف آية وحديثاً صحيحاً', text: 'عزّز الخطبة الأولى بآية قرآنية وحديث صحيح ثابت مع التخريج الدقيق.' },
  { label: 'تشكيل مضبوط للإلقاء', text: 'اضبط تشكيل الآيات والأحاديث والمواضع المهمة ليسهل قراءتها على المنبر.' },
  { label: 'اختصرها لـ 10 دقائق', text: 'اختصر الخطبة لتناسب 10 دقائق مع الحفاظ على أقوى الأدلة والتأثير.' },
  { label: 'قوِّ الخاتمة والدعاء', text: 'اجعل ختام الخطبة الثانية والدعاء الجامع أكثر تأثيراً وإيجازاً.' },
];

function formatRecTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const KhutbahChatPanel: React.FC<KhutbahChatPanelProps> = ({
  currentKhutbah,
  customIntro,
  messages,
  canUndo,
  onUndo,
  onAppendMessage,
  onUpdateKhutbah,
}) => {
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<KhutbahAttachment[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastWasVoice, setLastWasVoice] = useState(false);

  // Voice recording state
  const [recording, setRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const [transcribing, setTranscribing] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length, sending]);

  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => setRecordSec((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [recording]);

  const handleFilesSelected = async (fileList: FileList | null) => {
    setError(null);
    const { items, error: fileErr } = await prepareAttachmentFiles(fileList, attachments.length);
    if (fileErr) setError(fileErr);
    if (items.length > 0) setAttachments((prev) => [...prev, ...items].slice(0, 3));
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleAudioFileSelected = async (fileList: FileList | null) => {
    const file = fileList?.[0];
    if (audioInputRef.current) audioInputRef.current.value = '';
    if (!file) return;

    setError(null);
    const prepared = await prepareAudioUpload(file);
    if (!prepared.ok) {
      setError(prepared.error);
      return;
    }

    setTranscribing(true);
    try {
      const res = await postKhutbahApi<{ transcript?: string }>('/api/khutbah/transcribe', {
        dataBase64: prepared.dataBase64,
        mimeType: prepared.mimeType,
      });
      if (!res.ok || !res.data?.transcript) {
        setError(res.error || 'تعذّر تفريغ الملف الصوتي.');
        return;
      }
      setLastWasVoice(true);
      await handleSend({ overrideText: res.data.transcript, fromVoice: true });
    } catch {
      setError('تعذّر إرسال الملف الصوتي للتفريغ.');
    } finally {
      setTranscribing(false);
    }
  };

  const handleSend = async (opts?: {
    overrideText?: string;
    mode?: 'chat' | 'mount_intro' | 'finalize';
    fromVoice?: boolean;
  }) => {
    const mode = opts?.mode || 'chat';
    const text = (opts?.overrideText ?? input).trim();
    const usedVoice = opts?.fromVoice ?? lastWasVoice;
    const sendingAttachments = [...attachments];

    if (mode === 'mount_intro' && !customIntro.trim()) {
      setError('اكتب مقدمتك الخاصة أولاً في قسم «مقدمة الخطبة» بالأعلى، أو اكتبها مباشرة في المحادثة.');
      return;
    }

    if (!text && sendingAttachments.length === 0 && mode === 'chat') {
      return;
    }

    setError(null);
    const userMsg: KhutbahChatMessage = {
      id: `m_${Date.now()}_u`,
      role: 'user',
      text:
        mode === 'mount_intro'
          ? `ركّب مقدمتي الخاصة على الخطبة: «${customIntro.trim().slice(0, 120)}${customIntro.trim().length > 120 ? '...' : ''}»`
          : mode === 'finalize'
          ? 'جهّز النسخة النهائية الكاملة للخطبة واعتمدها للإلقاء.'
          : text || 'اقرأ المرفقات وطوّر منها الخطبة.',
      attachmentNames: sendingAttachments.map((a) => a.name),
      fromVoice: usedVoice,
      createdAtMs: Date.now(),
    };
    onAppendMessage(userMsg);
    if (!opts?.overrideText) setInput('');
    setAttachments([]);
    setLastWasVoice(false);
    setSending(true);

    try {
      const response = await postKhutbahApi<{
        reply?: string;
        didUpdateKhutbah?: boolean;
        khutbah?: KhutbahDocument;
      }>('/api/khutbah/chat', {
        khutbah: currentKhutbah,
        message: text,
        customIntro: mode === 'mount_intro' ? customIntro.trim() : '',
        mode,
        history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
        attachments: sendingAttachments.map((a) => ({
          name: a.name,
          kind: a.kind,
          mimeType: a.mimeType,
          dataBase64: a.dataBase64,
          textContent: a.textContent,
        })),
      });

      if (!response.ok || !response.data?.reply) {
        setError(response.error || 'تعذّر معالجة رسالتك الآن. يرجى المحاولة مجدداً.');
        return;
      }

      if (response.data.didUpdateKhutbah && response.data.khutbah) {
        onUpdateKhutbah(response.data.khutbah, mode === 'finalize');
      }

      onAppendMessage({
        id: `m_${Date.now()}_a`,
        role: 'assistant',
        text: response.data.reply,
        didUpdateKhutbah: Boolean(response.data.didUpdateKhutbah && response.data.khutbah),
        createdAtMs: Date.now(),
      });
    } catch {
      setError('تعذّر الاتصال بخادم المحادثة. تأكد من اتصالك وأعد المحاولة.');
    } finally {
      setSending(false);
    }
  };

  const handleToggleVoice = async () => {
    setError(null);
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setError('متصفحك لا يدعم تسجيل الصوت. يمكنك الكتابة أو رفع ملف بدلاً من ذلك.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = getBestAudioMimeType();
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
      chunksRef.current = [];
      setRecordSec(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 600) {
          setError('التسجيل قصير جداً. حاول التحدث بوضوح لثوانٍ ثم إيقاف التسجيل.');
          return;
        }
        setTranscribing(true);
        try {
          const dataBase64 = await blobToBase64(blob);
          const res = await postKhutbahApi<{ transcript?: string }>('/api/khutbah/transcribe', {
            dataBase64,
            mimeType: (blob.type || 'audio/webm').split(';')[0].trim(),
          });
          if (!res.ok || !res.data?.transcript) {
            setError(res.error || 'تعذّر تحويل الصوت إلى نص.');
            return;
          }
          setLastWasVoice(true);
          // Send immediately into the chat so voice feels effortless like WhatsApp!
          await handleSend({ overrideText: res.data.transcript, fromVoice: true });
        } catch {
          setError('تعذّر إرسال التسجيل الصوتي حالياً.');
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

  return (
    <div className="rounded-2xl border border-[#C9A45C]/45 bg-white dark:bg-[#141E19] overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-[#EFEAE0] dark:border-[#24322B] bg-[#FAF7F0] dark:bg-[#101814] flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h3 className="font-serif-ar text-xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] inline-flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-[#144535] dark:text-[#C9A45C]" />
            محادثة تعديل وتطوير الخطبة (نص · صوت · صور · ملفات)
          </h3>
          <p className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9]">
            كلّمني أو أرسل رسالة صوتية أو ارفع صورة/ملف لخطبتك وسأعدّل النص مباشرة أمامك خطوة بخطوة.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {canUndo && (
            <button
              type="button"
              onClick={onUndo}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#17211C] text-xs font-medium text-[#1B1E1C] dark:text-[#E8E4DC] hover:border-[#144535]"
            >
              <Undo2 className="w-3.5 h-3.5" />
              تراجع عن آخر تعديل
            </button>
          )}
          {currentKhutbah && (
            <button
              type="button"
              disabled={sending}
              onClick={() => void handleSend({ mode: 'finalize' })}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-semibold disabled:opacity-60"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              تم — تجهيز النسخة النهائية
            </button>
          )}
        </div>
      </div>

      {/* Messages area */}
      <div className="p-4 sm:p-5 space-y-3 max-h-[340px] overflow-y-auto bg-[#FBF9F4]/60 dark:bg-[#0F1713]">
        {messages.length === 0 ? (
          <div className="py-5 text-center space-y-2">
            <p className="text-xs sm:text-sm font-medium text-[#1B1E1C] dark:text-[#E8E4DC]">
              ابدأ الحوار لتخصيص خطبتك كما تحب
            </p>
            <p className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9] max-w-lg mx-auto leading-relaxed">
              مثال: «عدّل الفقرة الثانية لتخاطب الشباب»، أو «ركّب مقدمتي الخاصة»، أو اضغط زر الميكروفون وقل ما تريد بصوتك، أو ارفع صورة ورقة خطبة ليفرّغها ويطوّرها لك!
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-start' : 'justify-end'}`}
            >
              <div
                className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm leading-relaxed space-y-1.5 ${
                  msg.role === 'user'
                    ? 'bg-[#144535] text-white rounded-tr-sm'
                    : 'bg-white dark:bg-[#17211C] border border-[#E5DFD3] dark:border-[#293831] text-[#1B1E1C] dark:text-[#EDE9E0] rounded-tl-sm'
                }`}
              >
                {msg.fromVoice && (
                  <span className="inline-flex items-center gap-1 text-[10px] text-[#E4C98B] font-medium">
                    <Mic className="w-3 h-3" />
                    رسالة صوتية
                  </span>
                )}
                {msg.attachmentNames && msg.attachmentNames.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {msg.attachmentNames.map((n, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/15 text-[10px]"
                      >
                        <Paperclip className="w-2.5 h-2.5" />
                        {n}
                      </span>
                    ))}
                  </div>
                )}
                <p className="whitespace-pre-line">{msg.text}</p>
                {msg.didUpdateKhutbah && (
                  <p className="text-[11px] font-semibold text-[#144535] dark:text-[#84C9AF] inline-flex items-center gap-1 pt-0.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    تم تحديث نص الخطبة بالأعلى
                  </p>
                )}
              </div>
            </div>
          ))
        )}

        {(sending || transcribing) && (
          <div className="flex justify-end">
            <div className="rounded-2xl rounded-tl-sm px-4 py-2.5 bg-white dark:bg-[#17211C] border border-[#E5DFD3] dark:border-[#293831] text-xs text-[#5C615B] dark:text-[#A9B1A9] inline-flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#144535] dark:text-[#C9A45C]" />
              {transcribing ? 'جاري تفريغ صوتك وإرساله...' : 'جاري تعديل الخطبة وتجهيز الرد...'}
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick Chips */}
      <div className="px-4 sm:px-5 pt-3 flex flex-wrap gap-1.5 border-t border-[#EFEAE0] dark:border-[#24322B] bg-white dark:bg-[#141E19]">
        {QUICK_PROMPTS.map((chip) => (
          <button
            key={chip.label}
            type="button"
            disabled={sending || transcribing}
            onClick={() =>
              void handleSend(
                chip.isMountIntro
                  ? { mode: 'mount_intro' }
                  : { overrideText: chip.text }
              )
            }
            className="px-2.5 py-1 rounded-lg border border-[#E5DFD3] dark:border-[#2C3E36] bg-[#FAF7F0] dark:bg-[#121B17] hover:border-[#144535] dark:hover:border-[#C9A45C] text-[11px] font-medium text-[#1B1E1C] dark:text-[#E8E4DC] disabled:opacity-50"
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Attachment Previews */}
      {attachments.length > 0 && (
        <div className="px-4 sm:px-5 pt-2.5 flex flex-wrap gap-2 bg-white dark:bg-[#141E19]">
          {attachments.map((att) => (
            <div
              key={att.id}
              className="inline-flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-lg border border-[#D8D0C1] dark:border-[#2C3E36] bg-[#FAF7F0] dark:bg-[#121B17] text-[11px]"
            >
              {att.kind === 'image' && att.previewUrl ? (
                <img src={att.previewUrl} alt={att.name} className="w-6 h-6 rounded object-cover" />
              ) : att.kind === 'image' ? (
                <ImageIcon className="w-3.5 h-3.5 text-[#144535]" />
              ) : (
                <FileText className="w-3.5 h-3.5 text-[#8A6A2F]" />
              )}
              <span className="max-w-[140px] truncate text-[#1B1E1C] dark:text-[#E8E4DC]">{att.name}</span>
              <button
                type="button"
                onClick={() => setAttachments((prev) => prev.filter((x) => x.id !== att.id))}
                className="text-[#5C615B] hover:text-red-600"
                aria-label="إزالة المرفق"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="mx-4 sm:mx-5 mt-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-[11px] text-red-800 dark:text-red-200">
          {error}
        </div>
      )}

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        className="p-4 sm:px-5 flex items-center gap-2 bg-white dark:bg-[#141E19]"
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,application/pdf,.txt,.md,text/plain"
          onChange={(e) => void handleFilesSelected(e.target.files)}
          className="hidden"
        />
        <input
          ref={audioInputRef}
          type="file"
          accept="audio/*,.mp3,.m4a,.wav,.ogg,.webm"
          onChange={(e) => void handleAudioFileSelected(e.target.files)}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={sending || transcribing || recording}
          title="إرفاق صورة خطبة أو ملف PDF أو نصي"
          className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FAF7F0] dark:bg-[#121B17] text-[#144535] dark:text-[#C9A45C] hover:border-[#144535] shrink-0 disabled:opacity-50"
        >
          <Paperclip className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => audioInputRef.current?.click()}
          disabled={sending || transcribing || recording}
          title="رفع ملف صوتي جاهز لتفريغه وتعديل الخطبة به"
          className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FAF7F0] dark:bg-[#121B17] text-[#8A6A2F] dark:text-[#E4C98B] hover:border-[#144535] shrink-0 disabled:opacity-50"
        >
          <AudioLines className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => void handleToggleVoice()}
          disabled={sending || transcribing}
          title={recording ? 'إيقاف وإرسال الرسالة الصوتية' : 'تسجيل رسالة صوتية'}
          className={`inline-flex items-center justify-center gap-1 h-10 px-3 rounded-xl border shrink-0 text-xs font-semibold transition-colors disabled:opacity-50 ${
            recording
              ? 'bg-red-600 border-red-600 text-white animate-pulse'
              : 'border-[#D8D0C1] dark:border-[#2F4038] bg-[#FAF7F0] dark:bg-[#121B17] text-[#144535] dark:text-[#C9A45C] hover:border-[#144535]'
          }`}
        >
          {recording ? (
            <>
              <Square className="w-3.5 h-3.5 fill-current" />
              <span className="font-mono tabular-nums">{formatRecTime(recordSec)}</span>
            </>
          ) : (
            <Mic className="w-4 h-4" />
          )}
        </button>

        <input
          type="text"
          maxLength={1800}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={sending || recording || transcribing}
          placeholder={
            recording
              ? 'جاري تسجيل صوتك... اضغط إيقاف للإرسال المباشر'
              : 'اكتب طلبك لتعديل الخطبة أو اسأل أي سؤال...'
          }
          className="flex-1 h-10 px-4 text-xs sm:text-sm rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9] focus:outline-none focus:ring-2 focus:ring-[#144535]/30"
        />

        <button
          type="submit"
          disabled={sending || recording || transcribing || (!input.trim() && attachments.length === 0)}
          className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white shrink-0 disabled:opacity-50"
          aria-label="إرسال"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
