import React, { useCallback, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  CheckCircle2,
  Clock,
  Send,
  Trash2,
  Video,
  X,
  XCircle,
} from 'lucide-react';
import { VIDEO_CATEGORIES } from '../data/mediaCatalog';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { extractYouTubeId } from '../lib/quranApi';
import { useAuth } from '../contexts/AuthContext';
import { VideoLessonItem, VideoRequestRecord } from '../types/app';

interface VideoRequestModalProps {
  open: boolean;
  onClose: () => void;
}

const STATUS_META: Record<
  VideoRequestRecord['status'],
  { label: string; cls: string; icon: React.ReactNode }
> = {
  pending: {
    label: 'قيد مراجعة الإدارة',
    cls: 'text-amber-800 bg-amber-50 border-amber-200 dark:text-amber-300 dark:bg-amber-950/30 dark:border-amber-800/50',
    icon: <Clock className="w-3 h-3" />,
  },
  approved: {
    label: 'تمت الإضافة ✓',
    cls: 'text-[#144535] bg-[#144535]/10 border-[#144535]/25 dark:text-[#98C9B7] dark:bg-[#2E7D63]/20 dark:border-[#2E7D63]/40',
    icon: <CheckCircle2 className="w-3 h-3" />,
  },
  rejected: {
    label: 'لم يُقبل',
    cls: 'text-red-800 bg-red-50 border-red-200 dark:text-red-300 dark:bg-red-950/30 dark:border-red-800/50',
    icon: <XCircle className="w-3 h-3" />,
  },
};

export const VideoRequestModal: React.FC<VideoRequestModalProps> = ({ open, onClose }) => {
  const { user, profile, signingIn, signInWithGoogle } = useAuth();
  const [title, setTitle] = useState('');
  const [instructor, setInstructor] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [category, setCategory] = useState<VideoLessonItem['category']>('egypt_recitations');
  const [durationLabel, setDurationLabel] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [myRequests, setMyRequests] = useState<VideoRequestRecord[]>([]);
  const [loadingMine, setLoadingMine] = useState(false);

  const previewYtId = extractYouTubeId(youtubeUrl);

  const loadMyRequests = useCallback(async () => {
    if (!user || !open) return;
    setLoadingMine(true);
    try {
      const snap = await getDocs(
        query(
          collection(db, 'video_requests'),
          where('requesterId', '==', user.uid),
          limit(20)
        )
      );
      const rows: VideoRequestRecord[] = snap.docs
        .map((s) => {
          const d = s.data();
          const ts = d.createdAt as { toMillis?: () => number } | undefined;
          return {
            id: s.id,
            requesterId: String(d.requesterId || ''),
            requesterName: String(d.requesterName || ''),
            title: String(d.title || ''),
            instructor: String(d.instructor || ''),
            category: (d.category as VideoLessonItem['category']) || 'general',
            youtubeId: String(d.youtubeId || ''),
            durationLabel: String(d.durationLabel || ''),
            notes: String(d.notes || ''),
            status: (d.status as VideoRequestRecord['status']) || 'pending',
            adminNote: String(d.adminNote || ''),
            createdAtMs: ts?.toMillis ? ts.toMillis() : 0,
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      setMyRequests(rows);
    } catch {
      // ignore offline or unready errors
    } finally {
      setLoadingMine(false);
    }
  }, [user, open]);

  useEffect(() => {
    if (open && user) {
      void loadMyRequests();
    }
  }, [open, user, loadMyRequests]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMsg(null);
    setFeedback(null);

    if (!user.emailVerified) {
      setErrorMsg('يرجى استخدام حساب Google موثّق لإرسال طلب إضافة فيديو.');
      return;
    }
    const ytId = extractYouTubeId(youtubeUrl);
    if (!ytId) {
      setErrorMsg('رابط YouTube غير صالح. الصق رابط فيديو YouTube كامل أو معرّف الفيديو (11 حرفاً).');
      return;
    }
    const cleanTitle = title.trim().slice(0, 140);
    const cleanInstructor = instructor.trim().slice(0, 80);
    if (!cleanTitle || !cleanInstructor) {
      setErrorMsg('يرجى كتابة عنوان الفيديو واسم الشيخ أو القارئ.');
      return;
    }

    setSubmitting(true);
    const reqId = `vreq_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const requesterName = (profile?.displayName || user.displayName || 'عضو مشكاة')
      .trim()
      .slice(0, 80);

    try {
      await setDoc(doc(db, 'video_requests', reqId), {
        requesterId: user.uid,
        requesterName,
        title: cleanTitle,
        instructor: cleanInstructor,
        category,
        youtubeId: ytId,
        durationLabel: durationLabel.trim().slice(0, 40) || 'مقترح من عضو',
        notes: notes.trim().slice(0, 600),
        status: 'pending',
        adminNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTitle('');
      setInstructor('');
      setYoutubeUrl('');
      setDurationLabel('');
      setNotes('');
      setFeedback('وصل طلبك إلى الإدارة بنجاح ✓ سيتم مراجعته وإضافته لقسم الفيديوهات قريباً بإذن الله.');
      await loadMyRequests();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `video_requests/${reqId}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeletePending = async (reqId: string) => {
    try {
      await deleteDoc(doc(db, 'video_requests', reqId));
      setMyRequests((prev) => prev.filter((r) => r.id !== reqId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `video_requests/${reqId}`);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="طلب إضافة فيديو"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[#C9A45C]/50 bg-[#FEFDF9] dark:bg-[#15201B] shadow-2xl p-5 sm:p-6 space-y-5 text-right"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E5DFD3] dark:border-[#28362F] pb-4">
          <div className="space-y-1">
            <h2 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] inline-flex items-center gap-2">
              <Video className="w-5 h-5 text-[#144535] dark:text-[#C9A45C]" />
              اطلب إضافة فيديو جديد
            </h2>
            <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">
              اقترح تلاوة خاشعة أو فيديو قبل النوم أو درساً نافعاً، وسيصل طلبك مباشرة لإدارة مشكاة لمراجعته ونشره.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق النافذة"
            className="p-1.5 rounded-lg text-[#5C615B] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!user ? (
          <div className="rounded-xl border border-dashed border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] p-6 text-center space-y-3">
            <p className="text-sm text-[#1B1E1C] dark:text-[#F2EFE9]">
              سجّل دخولك بحساب Google لإرسال طلبك وتتبع حالته عند الإدارة.
            </p>
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void signInWithGoogle()}
              className="px-5 py-2.5 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-semibold disabled:opacity-60"
            >
              {signingIn ? 'جاري الدخول...' : 'تسجيل الدخول بحساب Google'}
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-[#5C615B] dark:text-[#A9B1A9]">
                  عنوان الفيديو أو السورة *
                </label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: سورة الكهف كاملة — تلاوة هادئة"
                  className="w-full px-3.5 py-2.5 text-xs rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-[#5C615B] dark:text-[#A9B1A9]">
                  اسم القارئ / الشيخ *
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={instructor}
                  onChange={(e) => setInstructor(e.target.value)}
                  placeholder="مثال: الشيخ محمد صديق المنشاوي"
                  className="w-full px-3.5 py-2.5 text-xs rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[#5C615B] dark:text-[#A9B1A9]">
                رابط فيديو YouTube *
              </label>
              <input
                type="text"
                required
                dir="ltr"
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="w-full px-3.5 py-2.5 text-xs rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
              />
            </div>

            {previewYtId && (
              <div className="flex items-center gap-3 rounded-lg border border-[#E5DFD3] dark:border-[#28362F] bg-[#FBF9F4] dark:bg-[#101714] p-2.5">
                <img
                  src={`https://img.youtube.com/vi/${previewYtId}/hqdefault.jpg`}
                  alt="معاينة الفيديو"
                  className="w-24 aspect-video object-cover rounded shrink-0"
                />
                <div className="text-xs text-[#144535] dark:text-[#98C9B7] space-y-0.5">
                  <div className="font-semibold">تم التعرّف على الفيديو بنجاح ✓</div>
                  <code dir="ltr" className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9]">
                    {previewYtId}
                  </code>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-[#5C615B] dark:text-[#A9B1A9]">
                  القسم المناسب
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as VideoLessonItem['category'])}
                  className="w-full px-3 py-2.5 text-xs rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
                >
                  {VIDEO_CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                  <option value="general">عام</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-[#5C615B] dark:text-[#A9B1A9]">
                  وصف قصير للنوع (اختياري)
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={durationLabel}
                  onChange={(e) => setDurationLabel(e.target.value)}
                  placeholder="مثال: قبل النوم · تلاوة مجودة"
                  className="w-full px-3.5 py-2.5 text-xs rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[#5C615B] dark:text-[#A9B1A9]">
                ملاحظة للإدارة (اختياري)
              </label>
              <textarea
                rows={2}
                maxLength={600}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="سبب اقتراحك للفيديو أو أي تفاصيل مفيدة..."
                className="w-full px-3.5 py-2 text-xs rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
              />
            </div>

            {errorMsg && (
              <p className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/30 rounded-lg px-3.5 py-2">
                {errorMsg}
              </p>
            )}
            {feedback && (
              <p className="text-xs text-[#144535] dark:text-[#98C9B7] bg-[#144535]/10 dark:bg-[#2E7D63]/20 rounded-lg px-3.5 py-2.5 font-medium">
                {feedback}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-semibold disabled:opacity-60 transition-colors"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'جاري إرسال الطلب للإدارة...' : 'إرسال الطلب للإدارة'}
            </button>
          </form>
        )}

        {/* User's own submitted requests */}
        {user && (
          <div className="pt-4 border-t border-[#E5DFD3] dark:border-[#28362F] space-y-2.5">
            <h3 className="text-xs font-semibold text-[#1B1E1C] dark:text-[#F2EFE9]">
              طلباتك السابقة ({myRequests.length})
            </h3>
            {loadingMine ? (
              <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">جاري التحميل...</p>
            ) : myRequests.length === 0 ? (
              <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">
                لم تُرسل طلبات فيديو بعد.
              </p>
            ) : (
              <div className="space-y-2">
                {myRequests.map((req) => {
                  const meta = STATUS_META[req.status];
                  return (
                    <div
                      key={req.id}
                      className="rounded-xl border border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#101714] p-3 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-[#1B1E1C] dark:text-[#F2EFE9] truncate">
                            {req.title}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-medium ${meta.cls}`}
                          >
                            {meta.icon}
                            {meta.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9]">
                          {req.instructor}
                        </p>
                        {req.adminNote && (
                          <p className="text-[11px] text-[#8A6A2F] dark:text-[#C9A45C]">
                            رد الإدارة: {req.adminNote}
                          </p>
                        )}
                      </div>
                      {req.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => void handleDeletePending(req.id)}
                          aria-label="إلغاء الطلب"
                          className="p-1 rounded text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
