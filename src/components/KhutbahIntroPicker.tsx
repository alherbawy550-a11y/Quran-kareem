import React, { useRef, useState } from 'react';
import { BookOpen, Loader2, Mic, Square, Wand2 } from 'lucide-react';
import { KhutbahIntroPresetId } from '../types/app';
import {
  blobToBase64,
  getBestAudioMimeType,
  getMicErrorMessage,
  postKhutbahApi,
} from '../lib/khutbahMedia';

interface KhutbahIntroPickerProps {
  introPresetId: KhutbahIntroPresetId;
  customIntro: string;
  onChangePreset: (id: KhutbahIntroPresetId) => void;
  onChangeCustomIntro: (text: string) => void;
  hasActiveKhutbah?: boolean;
  onMountIntroNow?: () => void;
  mountingIntro?: boolean;
}

const INTRO_PRESETS: {
  id: KhutbahIntroPresetId;
  label: string;
  preview: string;
}[] = [
  {
    id: 'auto',
    label: 'تلقائية مناسبة للموضوع',
    preview: 'يصوغ الذكاء الاصطناعي مقدمة بليغة تتلاءم مع روح الموضوع والمناسبة.',
  },
  {
    id: 'hajah',
    label: 'خطبة الحاجة النبوية',
    preview: '«إنَّ الحمدَ للهِ، نحمدُهُ ونستعينُهُ ونستغفرُهُ…» مع الآيات الثلاث الثابتة.',
  },
  {
    id: 'seasons',
    label: 'مقدمة المواسم والأشهر',
    preview: 'استحضار فضل الأزمنة المباركة وتجديد القلوب لطاعة الله.',
  },
  {
    id: 'quranic',
    label: 'مقدمة قرآنية موجزة',
    preview: 'افتتاح مهيب بآية جامعة ثم حمد الله والصلاة على النبي ﷺ.',
  },
  {
    id: 'spiritual',
    label: 'مقدمة وعظية مؤثرة',
    preview: 'أسلوب رقيق يلامس القلوب ويستنهض الهمم نحو رحمة الله.',
  },
  {
    id: 'custom',
    label: 'مقدمتي الخاصة',
    preview: 'اكتب أو سجّل بصوتك مقدمتك الخاصة ليركّبها الذكاء الاصطناعي بسلاسة على الخطبة.',
  },
];

export const KhutbahIntroPicker: React.FC<KhutbahIntroPickerProps> = ({
  introPresetId,
  customIntro,
  onChangePreset,
  onChangeCustomIntro,
  hasActiveKhutbah = false,
  onMountIntroNow,
  mountingIntro = false,
}) => {
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const handleToggleDictate = async () => {
    setMicError(null);
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError('المتصفح الحالي لا يدعم تسجيل الصوت. يمكنك الكتابة أو اللصق مباشرة.');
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
        if (blob.size < 600) {
          setMicError('التسجيل قصير جداً. حاول التحدث لفترة أطول قليلاً.');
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
            setMicError(res.error || 'تعذّر تفريغ الصوت.');
            return;
          }
          onChangePreset('custom');
          onChangeCustomIntro(customIntro.trim() ? `${customIntro.trim()}\n${res.data.transcript}` : res.data.transcript);
        } catch {
          setMicError('تعذّر إرسال الصوت للتفريغ.');
        } finally {
          setTranscribing(false);
        }
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch (err) {
      setMicError(getMicErrorMessage(err));
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-[#EFEAE0] dark:border-[#26352E] bg-[#FAF7F0]/70 dark:bg-[#121B17] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#1B1E1C] dark:text-[#F2EFE9] inline-flex items-center gap-1.5">
          <BookOpen className="w-3.5 h-3.5 text-[#8A6A2F] dark:text-[#C9A45C]" />
          مقدمة الخطبة (اختر قالباً أو ركّب مقدمتك الخاصة)
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {INTRO_PRESETS.map((preset) => {
          const active = introPresetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChangePreset(preset.id)}
              className={`px-3 py-2 rounded-lg border text-right transition-colors ${
                active
                  ? 'border-[#144535] dark:border-[#C9A45C] bg-[#144535] dark:bg-[#2E7D63] text-white'
                  : 'border-[#E5DFD3] dark:border-[#2C3E36] bg-white dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#E8E4DC] hover:border-[#144535]/60'
              }`}
            >
              <span className="block text-[11px] font-bold leading-snug">{preset.label}</span>
            </button>
          );
        })}
      </div>

      <p className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9]">
        {INTRO_PRESETS.find((p) => p.id === introPresetId)?.preview}
      </p>

      {(introPresetId === 'custom' || customIntro.trim().length > 0) && (
        <div className="space-y-2 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-[11px] font-semibold text-[#144535] dark:text-[#98C9B7]">
              اكتب مقدمتك الخاصة أو ألصقها هنا (أو أمْلِها بصوتك):
            </label>
            <button
              type="button"
              onClick={() => void handleToggleDictate()}
              disabled={transcribing}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                recording
                  ? 'bg-red-600 border-red-600 text-white animate-pulse'
                  : 'bg-white dark:bg-[#17211C] border-[#D8D0C1] dark:border-[#2F4038] text-[#144535] dark:text-[#C9A45C]'
              }`}
            >
              {transcribing ? (
                <>
                  <Loader2 className="w-3 h-3 animate-spin" />
                  جاري التفريغ...
                </>
              ) : recording ? (
                <>
                  <Square className="w-3 h-3 fill-current" />
                  إيقاف الإملاء
                </>
              ) : (
                <>
                  <Mic className="w-3 h-3" />
                  إملاء بالصوت
                </>
              )}
            </button>
          </div>
          <textarea
            rows={3}
            maxLength={2200}
            value={customIntro}
            onChange={(e) => onChangeCustomIntro(e.target.value)}
            placeholder="مثال: إن الحمد لله نحمده ونستعينه ونستهديه، ونعوذ بالله من شرور أنفسنا..."
            className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9] leading-relaxed"
          />
          {micError && <p className="text-[11px] text-red-700 dark:text-red-300">{micError}</p>}
          {hasActiveKhutbah && onMountIntroNow && customIntro.trim().length > 5 && (
            <button
              type="button"
              disabled={mountingIntro}
              onClick={onMountIntroNow}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C9A45C] hover:bg-[#D5B26E] text-[#101714] text-xs font-bold disabled:opacity-60"
            >
              {mountingIntro ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
              ركّب هذه المقدمة على الخطبة الحالية الآن
            </button>
          )}
        </div>
      )}
    </div>
  );
};
