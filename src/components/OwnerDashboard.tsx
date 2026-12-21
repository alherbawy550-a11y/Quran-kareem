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
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  Bell,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  Megaphone,
  Pin,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
  Video,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { extractYouTubeId } from '../lib/quranApi';
import {
  AnnouncementRecord,
  BookResourceItem,
  CommunityPostRecord,
  VideoLessonItem,
} from '../types/app';
import { useAuth } from '../contexts/AuthContext';
import { LESSONS, LIBRARY_FILES, PROPHETIC_DRINKS } from '../data/content';
import { BOOK_CATEGORIES, CURATED_BOOKS, CURATED_VIDEOS, VIDEO_CATEGORIES } from '../data/mediaCatalog';

interface RegisteredUserSummary {
  uid: string;
  displayName: string;
  email: string;
  khatmaCount: number;
  lastSurahNumber: number;
}

interface OwnerDashboardProps {
  onPreviewNotice: (message: string) => void;
}

const FIREBASE_AUTH_SETTINGS_URL =
  'https://console.firebase.google.com/project/gen-lang-client-0400045607/authentication/settings';

const DOMAINS_TO_ALLOW = [
  'quran-kareem-sigma.vercel.app',
  'mhmdrmdanalhrbawy03-glitch.github.io',
];

const TYPE_LABELS: Record<AnnouncementRecord['type'], string> = {
  info: 'إعلان عام',
  reminder: 'تذكير روحي',
  quran: 'ورد قرآني',
  urgent: 'تنبيه هام',
};

export const OwnerDashboard: React.FC<OwnerDashboardProps> = ({ onPreviewNotice }) => {
  const { user, profile, isOwner } = useAuth();
  const [subTab, setSubTab] = useState<
    'announcements' | 'videos' | 'books' | 'posts' | 'users' | 'domains'
  >('announcements');

  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const [videos, setVideos] = useState<VideoLessonItem[]>([]);
  const [books, setBooks] = useState<BookResourceItem[]>([]);
  const [posts, setPosts] = useState<CommunityPostRecord[]>([]);
  const [usersList, setUsersList] = useState<RegisteredUserSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedDomain, setCopiedDomain] = useState<string | null>(null);

  // Announcement form
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annType, setAnnType] = useState<AnnouncementRecord['type']>('reminder');
  const [annPinned, setAnnPinned] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Video form
  const [vidTitle, setVidTitle] = useState('');
  const [vidInstructor, setVidInstructor] = useState('');
  const [vidUrl, setVidUrl] = useState('');
  const [vidCategory, setVidCategory] = useState<VideoLessonItem['category']>('tajweed');
  const [vidDuration, setVidDuration] = useState('درس مرئي');
  const [vidDesc, setVidDesc] = useState('');

  // Book form
  const [bookTitle, setBookTitle] = useState('');
  const [bookAuthor, setBookAuthor] = useState('');
  const [bookCategory, setBookCategory] = useState<BookResourceItem['category']>('tafsir');
  const [bookPages, setBookPages] = useState('');
  const [bookUrl, setBookUrl] = useState('');
  const [bookSummary, setBookSummary] = useState('');

  const loadDashboardData = useCallback(async () => {
    if (!isOwner || !user) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [annSnap, vidSnap, bookSnap, postSnap, userSnap] = await Promise.all([
        getDocs(query(collection(db, 'announcements'), limit(50))),
        getDocs(query(collection(db, 'videos'), limit(50))),
        getDocs(query(collection(db, 'books'), limit(50))),
        getDocs(query(collection(db, 'posts'), where('visibility', '==', 'public'), limit(50))),
        getDocs(query(collection(db, 'users'), limit(100))),
      ]);

      setAnnouncements(
        annSnap.docs
          .map((s) => {
            const d = s.data();
            const ts = d.createdAt as { toMillis?: () => number } | undefined;
            return {
              id: s.id,
              authorId: String(d.authorId || ''),
              authorName: String(d.authorName || 'إدارة مشكاة'),
              title: String(d.title || ''),
              message: String(d.message || ''),
              type: (d.type as AnnouncementRecord['type']) || 'info',
              active: Boolean(d.active),
              pinned: Boolean(d.pinned),
              visibility: 'public' as const,
              createdAtMs: ts?.toMillis ? ts.toMillis() : 0,
            };
          })
          .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAtMs - a.createdAtMs)
      );

      setVideos(
        vidSnap.docs.map((s) => {
          const d = s.data();
          return {
            id: s.id,
            title: String(d.title || ''),
            instructor: String(d.instructor || ''),
            category: (d.category as VideoLessonItem['category']) || 'general',
            youtubeId: String(d.youtubeId || ''),
            durationLabel: String(d.durationLabel || 'درس مرئي'),
            description: String(d.description || ''),
            isDynamic: true,
          };
        })
      );

      setBooks(
        bookSnap.docs.map((s) => {
          const d = s.data();
          return {
            id: s.id,
            title: String(d.title || ''),
            author: String(d.author || ''),
            category: (d.category as BookResourceItem['category']) || 'tafsir',
            pagesLabel: String(d.pagesLabel || ''),
            summary: String(d.summary || ''),
            externalUrl: String(d.externalUrl || ''),
            isDynamic: true,
          };
        })
      );

      setPosts(
        postSnap.docs
          .map((s) => {
            const d = s.data();
            const ts = d.createdAt as { toMillis?: () => number } | undefined;
            return {
              id: s.id,
              authorId: String(d.authorId || ''),
              authorName: String(d.authorName || 'عضو مشكاة'),
              title: String(d.title || ''),
              content: String(d.content || ''),
              category: (d.category as CommunityPostRecord['category']) || 'tadabbur',
              surahRef: String(d.surahRef || ''),
              visibility: 'public' as const,
              createdAtMs: ts?.toMillis ? ts.toMillis() : 0,
            };
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs)
      );

      setUsersList(
        userSnap.docs.map((s) => {
          const d = s.data();
          return {
            uid: s.id,
            displayName: String(d.displayName || 'مستخدم مشكاة'),
            email: String(d.email || ''),
            khatmaCount: Array.isArray(d.khatmaCompletedJuz) ? d.khatmaCompletedJuz.length : 0,
            lastSurahNumber: Number(d.lastSurahNumber || 1),
          };
        })
      );
    } catch (err) {
      console.error('Owner dashboard load error:', err);
      setErrorMsg('تعذّر تحميل بعض بيانات لوحة التحكم. تأكد من تحديث قواعد قاعدة البيانات.');
    } finally {
      setLoading(false);
    }
  }, [isOwner, user]);

  useEffect(() => {
    void loadDashboardData();
  }, [loadDashboardData]);

  if (!isOwner || !user) return null;

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = annTitle.trim().slice(0, 120);
    const cleanMessage = annMessage.trim().slice(0, 600);
    if (!cleanTitle || !cleanMessage) return;

    setSubmitting(true);
    setErrorMsg(null);
    const id = `ann_${Date.now()}`;
    const authorName = (profile?.displayName || user.displayName || 'مالك المنصة').trim().slice(0, 80);

    try {
      await setDoc(doc(db, 'announcements', id), {
        authorId: user.uid,
        authorName,
        title: cleanTitle,
        message: cleanMessage,
        type: annType,
        active: true,
        pinned: annPinned,
        visibility: 'public',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setAnnTitle('');
      setAnnMessage('');
      setAnnPinned(true);
      onPreviewNotice(`تم نشر الإشعار العام لجميع الزوار: ${cleanTitle}`);
      window.dispatchEvent(new Event('mishkat-announcements-updated'));
      await loadDashboardData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `announcements/${id}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    const ytId = extractYouTubeId(vidUrl);
    if (!ytId) {
      setErrorMsg('رابط YouTube غير صالح. الصق رابط فيديو YouTube كامل أو معرّف الفيديو (11 حرفاً).');
      return;
    }
    const cleanTitle = vidTitle.trim().slice(0, 140);
    const cleanInstructor = vidInstructor.trim().slice(0, 80);
    if (!cleanTitle || !cleanInstructor) return;

    setSubmitting(true);
    setErrorMsg(null);
    const id = `vid_${Date.now()}`;
    try {
      await setDoc(doc(db, 'videos', id), {
        authorId: user.uid,
        title: cleanTitle,
        instructor: cleanInstructor,
        category: vidCategory,
        youtubeId: ytId,
        durationLabel: vidDuration.trim().slice(0, 40) || 'درس مرئي',
        description: vidDesc.trim().slice(0, 600),
        visibility: 'public',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setVidTitle('');
      setVidInstructor('');
      setVidUrl('');
      setVidDesc('');
      onPreviewNotice(`تمت إضافة الدرس المرئي بنجاح: ${cleanTitle}`);
      window.dispatchEvent(new Event('mishkat-videos-updated'));
      await loadDashboardData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `videos/${id}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddBook = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = bookTitle.trim().slice(0, 140);
    const cleanAuthor = bookAuthor.trim().slice(0, 100);
    const cleanSummary = bookSummary.trim().slice(0, 800);
    const cleanUrl = bookUrl.trim().slice(0, 500);
    if (!cleanTitle || !cleanAuthor || !cleanSummary) return;
    if (cleanUrl && !cleanUrl.startsWith('https://')) {
      setErrorMsg('يجب أن يبدأ رابط الكتاب أو المصحف بـ https://');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    const id = `book_${Date.now()}`;
    try {
      await setDoc(doc(db, 'books', id), {
        authorId: user.uid,
        title: cleanTitle,
        author: cleanAuthor,
        category: bookCategory,
        pagesLabel: bookPages.trim().slice(0, 60) || 'مرجع رقمي',
        summary: cleanSummary,
        externalUrl: cleanUrl,
        visibility: 'public',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setBookTitle('');
      setBookAuthor('');
      setBookPages('');
      setBookUrl('');
      setBookSummary('');
      onPreviewNotice(`تمت إضافة الكتاب/المصحف إلى المكتبة: ${cleanTitle}`);
      window.dispatchEvent(new Event('mishkat-books-updated'));
      await loadDashboardData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `books/${id}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (item: AnnouncementRecord) => {
    try {
      await updateDoc(doc(db, 'announcements', item.id), {
        active: !item.active,
        updatedAt: serverTimestamp(),
      });
      window.dispatchEvent(new Event('mishkat-announcements-updated'));
      setAnnouncements((prev) =>
        prev.map((a) => (a.id === item.id ? { ...a, active: !item.active } : a))
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `announcements/${item.id}`);
    }
  };

  const handleTogglePin = async (item: AnnouncementRecord) => {
    try {
      await updateDoc(doc(db, 'announcements', item.id), {
        pinned: !item.pinned,
        updatedAt: serverTimestamp(),
      });
      window.dispatchEvent(new Event('mishkat-announcements-updated'));
      setAnnouncements((prev) =>
        prev
          .map((a) => (a.id === item.id ? { ...a, pinned: !item.pinned } : a))
          .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAtMs - a.createdAtMs)
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `announcements/${item.id}`);
    }
  };

  const handleDeleteDoc = async (col: 'announcements' | 'videos' | 'books' | 'posts', id: string) => {
    try {
      await deleteDoc(doc(db, col, id));
      if (col === 'announcements') {
        setAnnouncements((prev) => prev.filter((x) => x.id !== id));
        window.dispatchEvent(new Event('mishkat-announcements-updated'));
      } else if (col === 'videos') {
        setVideos((prev) => prev.filter((x) => x.id !== id));
        window.dispatchEvent(new Event('mishkat-videos-updated'));
      } else if (col === 'books') {
        setBooks((prev) => prev.filter((x) => x.id !== id));
        window.dispatchEvent(new Event('mishkat-books-updated'));
      } else if (col === 'posts') {
        setPosts((prev) => prev.filter((x) => x.id !== id));
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `${col}/${id}`);
    }
  };

  const copyDomain = (domain: string) => {
    navigator.clipboard?.writeText(domain).catch(() => {});
    setCopiedDomain(domain);
    setTimeout(() => setCopiedDomain(null), 1600);
  };

  const previewYtId = extractYouTubeId(vidUrl);

  return (
    <section className="space-y-6 rounded-2xl border border-[#C9A45C]/50 bg-[#FEFDF9] dark:bg-[#15201B] p-6 sm:p-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5DFD3] dark:border-[#28362F] pb-5">
        <div>
          <p className="text-xs font-medium text-[#8A6A2F] dark:text-[#C9A45C] inline-flex items-center gap-1.5 mb-1">
            <ShieldCheck className="w-4 h-4" />
            صلاحيات المالك الموثّق · {user.email}
          </p>
          <h2 className="font-serif-ar text-3xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
            لوحة تحكم المالك
          </h2>
        </div>
        <button
          type="button"
          onClick={() => void loadDashboardData()}
          className="px-4 py-2 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] text-xs font-medium text-[#1B1E1C] dark:text-[#F2EFE9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722] self-start"
        >
          {loading ? 'جاري التحديث...' : 'تحديث البيانات'}
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#E5DFD3] dark:bg-[#28362F] border border-[#E5DFD3] dark:border-[#28362F] rounded-xl overflow-hidden">
        <div className="bg-white dark:bg-[#17211C] p-4">
          <div className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">الحسابات المسجّلة</div>
          <div className="text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] tabular-nums mt-1">
            {usersList.length}
          </div>
        </div>
        <div className="bg-white dark:bg-[#17211C] p-4">
          <div className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">الإشعارات النشطة</div>
          <div className="text-2xl font-bold text-[#144535] dark:text-[#C9A45C] tabular-nums mt-1">
            {announcements.filter((a) => a.active).length}
          </div>
        </div>
        <div className="bg-white dark:bg-[#17211C] p-4">
          <div className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">الفيديوهات · الكتب</div>
          <div className="text-xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] tabular-nums mt-1">
            {CURATED_VIDEOS.length + videos.length} · {CURATED_BOOKS.length + books.length}
          </div>
        </div>
        <div className="bg-white dark:bg-[#17211C] p-4">
          <div className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">الدروس · الملفات · الوصفات</div>
          <div className="text-lg font-bold text-[#1B1E1C] dark:text-[#F2EFE9] tabular-nums mt-1.5">
            {LESSONS.length} · {LIBRARY_FILES.length} · {PROPHETIC_DRINKS.length}
          </div>
        </div>
      </div>

      {errorMsg && (
        <p className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 rounded-lg px-4 py-2.5">
          {errorMsg}
        </p>
      )}

      {/* Owner Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-lg bg-[#F3EFE6] dark:bg-[#1C2722] w-fit">
        {[
          { id: 'announcements' as const, label: 'الإشعارات العامة', icon: Megaphone },
          { id: 'videos' as const, label: 'الفيديوهات', icon: Video },
          { id: 'books' as const, label: 'الكتب والمصاحف', icon: BookOpen },
          { id: 'posts' as const, label: 'إدارة الخواطر', icon: Bell },
          { id: 'users' as const, label: 'الأعضاء', icon: Users },
          { id: 'domains' as const, label: 'فيرسل والنطاقات', icon: ExternalLink },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              subTab === tab.id
                ? 'bg-white dark:bg-[#144535] text-[#1B1E1C] dark:text-white shadow-sm'
                : 'text-[#5C615B] dark:text-[#A9B1A9]'
            }`}
          >
            <tab.icon className="w-3.5 h-3.5" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab: Announcements */}
      {subTab === 'announcements' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => void handlePublishAnnouncement(e)}
            className="border border-[#E5DFD3] dark:border-[#28362F] rounded-xl bg-white dark:bg-[#17211C] p-5 space-y-4"
          >
            <h3 className="font-serif-ar text-xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
              إرسال إشعار عام لكل زوار المنصة
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <input
                type="text"
                required
                maxLength={120}
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="عنوان الإشعار"
                className="sm:col-span-8 px-3.5 py-2.5 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
              />
              <select
                value={annType}
                onChange={(e) => setAnnType(e.target.value as AnnouncementRecord['type'])}
                className="sm:col-span-4 px-3 py-2.5 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
              >
                <option value="reminder">تذكير روحي</option>
                <option value="quran">ورد قرآني</option>
                <option value="info">إعلان عام</option>
                <option value="urgent">تنبيه هام</option>
              </select>
            </div>
            <textarea
              required
              rows={3}
              maxLength={600}
              value={annMessage}
              onChange={(e) => setAnnMessage(e.target.value)}
              placeholder="اكتب نص الإشعار الذي سيظهر أعلى المنصة وفي تنبيهات المتصفح..."
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-[#5C615B] dark:text-[#A9B1A9]">
                <input
                  type="checkbox"
                  checked={annPinned}
                  onChange={(e) => setAnnPinned(e.target.checked)}
                  className="w-4 h-4 accent-[#144535]"
                />
                تثبيت الإشعار في أعلى الصفحة
              </label>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-medium disabled:opacity-60"
              >
                <Plus className="w-4 h-4" />
                {submitting ? 'جاري النشر...' : 'نشر الإشعار للجميع'}
              </button>
            </div>
          </form>

          <div className="divide-y divide-[#E5DFD3] dark:divide-[#28362F] border border-[#E5DFD3] dark:border-[#28362F] rounded-xl bg-white dark:bg-[#17211C] overflow-hidden">
            {announcements.length === 0 ? (
              <p className="p-5 text-sm text-[#5C615B] dark:text-[#A9B1A9]">لا توجد إشعارات منشورة بعد.</p>
            ) : (
              announcements.map((item) => (
                <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <p className="text-[11px] text-[#8A6A2F] dark:text-[#C9A45C]">
                      {TYPE_LABELS[item.type]} · {item.active ? 'ظاهر' : 'موقوف'}
                      {item.pinned ? ' · مثبّت' : ''}
                    </p>
                    <h4 className="text-sm font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">{item.title}</h4>
                    <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">{item.message}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 shrink-0 text-xs">
                    <button type="button" onClick={() => void handleTogglePin(item)} className="inline-flex items-center gap-1 text-[#5C615B] dark:text-[#A9B1A9]">
                      <Pin className="w-3.5 h-3.5" />
                      {item.pinned ? 'إلغاء' : 'تثبيت'}
                    </button>
                    <button type="button" onClick={() => void handleToggleActive(item)} className="text-[#144535] dark:text-[#C9A45C] hover:underline">
                      {item.active ? 'إيقاف' : 'تفعيل'}
                    </button>
                    <button type="button" onClick={() => void handleDeleteDoc('announcements', item.id)} className="inline-flex items-center gap-1 text-red-700 dark:text-red-300 hover:underline">
                      <Trash2 className="w-3.5 h-3.5" />
                      حذف
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Tab: Videos CMS */}
      {subTab === 'videos' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => void handleAddVideo(e)}
            className="border border-[#E5DFD3] dark:border-[#28362F] rounded-xl bg-white dark:bg-[#17211C] p-5 space-y-4"
          >
            <h3 className="font-serif-ar text-xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
              إضافة درس فيديو جديد (YouTube)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                maxLength={140}
                value={vidTitle}
                onChange={(e) => setVidTitle(e.target.value)}
                placeholder="عنوان الدرس المرئي"
                className="px-3.5 py-2.5 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
              />
              <input
                type="text"
                required
                maxLength={80}
                value={vidInstructor}
                onChange={(e) => setVidInstructor(e.target.value)}
                placeholder="اسم الشيخ / المعلّم"
                className="px-3.5 py-2.5 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
              />
              <input
                type="text"
                required
                dir="ltr"
                value={vidUrl}
                onChange={(e) => setVidUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="px-3.5 py-2.5 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={vidCategory}
                  onChange={(e) => setVidCategory(e.target.value as VideoLessonItem['category'])}
                  className="px-3 py-2.5 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
                >
                  {VIDEO_CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                  <option value="general">عام</option>
                </select>
                <input
                  type="text"
                  maxLength={40}
                  value={vidDuration}
                  onChange={(e) => setVidDuration(e.target.value)}
                  placeholder="المدة / السلسلة"
                  className="px-3 py-2.5 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
                />
              </div>
            </div>
            <textarea
              rows={2}
              maxLength={600}
              value={vidDesc}
              onChange={(e) => setVidDesc(e.target.value)}
              placeholder="وصف مختصر لما يتعلمه المشاهد في الدرس..."
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
            />
            {previewYtId && (
              <p className="text-xs text-[#144535] dark:text-[#C9A45C]">
                تم التعرف على معرّف الفيديو بنجاح: <code dir="ltr">{previewYtId}</code>
              </p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-medium disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              إضافة الفيديو لقسم الدروس
            </button>
          </form>

          <div className="divide-y divide-[#E5DFD3] dark:divide-[#28362F] border border-[#E5DFD3] dark:border-[#28362F] rounded-xl bg-white dark:bg-[#17211C] overflow-hidden">
            {videos.length === 0 ? (
              <p className="p-5 text-sm text-[#5C615B] dark:text-[#A9B1A9]">
                يوجد {CURATED_VIDEOS.length} دروس مرئية مدمجة في المنصة حالياً. أي فيديو تضيفه هنا سيظهر فوراً أعلى القائمة.
              </p>
            ) : (
              videos.map((v) => (
                <div key={v.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#1B1E1C] dark:text-[#F2EFE9] truncate">{v.title}</div>
                    <div className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">{v.instructor} · {v.youtubeId}</div>
                  </div>
                  <button type="button" onClick={() => void handleDeleteDoc('videos', v.id)} className="inline-flex items-center gap-1 text-xs text-red-700 dark:text-red-300 shrink-0">
                    <Trash2 className="w-3.5 h-3.5" />
                    حذف
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Tab: Books CMS */}
      {subTab === 'books' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => void handleAddBook(e)}
            className="border border-[#E5DFD3] dark:border-[#28362F] rounded-xl bg-white dark:bg-[#17211C] p-5 space-y-4"
          >
            <h3 className="font-serif-ar text-xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
              إضافة كتاب أو مصحف جديد للمكتبة
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                maxLength={140}
                value={bookTitle}
                onChange={(e) => setBookTitle(e.target.value)}
                placeholder="عنوان الكتاب أو المصحف"
                className="px-3.5 py-2.5 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
              />
              <input
                type="text"
                required
                maxLength={100}
                value={bookAuthor}
                onChange={(e) => setBookAuthor(e.target.value)}
                placeholder="المؤلف / الجهة المصدرة"
                className="px-3.5 py-2.5 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
              />
              <select
                value={bookCategory}
                onChange={(e) => setBookCategory(e.target.value as BookResourceItem['category'])}
                className="px-3 py-2.5 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
              >
                {BOOK_CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                maxLength={60}
                value={bookPages}
                onChange={(e) => setBookPages(e.target.value)}
                placeholder="مثال: 604 صفحات · طبعة معتمدة"
                className="px-3.5 py-2.5 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
              />
            </div>
            <input
              type="url"
              dir="ltr"
              value={bookUrl}
              onChange={(e) => setBookUrl(e.target.value)}
              placeholder="https://... (رابط المصدر الرسمي أو PDF)"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
            />
            <textarea
              required
              rows={2}
              maxLength={800}
              value={bookSummary}
              onChange={(e) => setBookSummary(e.target.value)}
              placeholder="نبذة مختصرة عن الكتاب أو المصحف..."
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
            />
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-medium disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              إضافة الكتاب للمكتبة
            </button>
          </form>

          <div className="divide-y divide-[#E5DFD3] dark:divide-[#28362F] border border-[#E5DFD3] dark:border-[#28362F] rounded-xl bg-white dark:bg-[#17211C] overflow-hidden">
            {books.length === 0 ? (
              <p className="p-5 text-sm text-[#5C615B] dark:text-[#A9B1A9]">
                يوجد {CURATED_BOOKS.length} مصاحف وكتب معتمدة حالياً. أي كتاب تضيفه هنا يظهر للجميع في المكتبة.
              </p>
            ) : (
              books.map((b) => (
                <div key={b.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#1B1E1C] dark:text-[#F2EFE9] truncate">{b.title}</div>
                    <div className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">{b.author}</div>
                  </div>
                  <button type="button" onClick={() => void handleDeleteDoc('books', b.id)} className="inline-flex items-center gap-1 text-xs text-red-700 dark:text-red-300 shrink-0">
                    <Trash2 className="w-3.5 h-3.5" />
                    حذف
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Tab: Moderate Community Posts */}
      {subTab === 'posts' && (
        <div className="divide-y divide-[#E5DFD3] dark:divide-[#28362F] border border-[#E5DFD3] dark:border-[#28362F] rounded-xl bg-white dark:bg-[#17211C] overflow-hidden">
          {posts.length === 0 ? (
            <p className="p-5 text-sm text-[#5C615B] dark:text-[#A9B1A9]">لا توجد خواطر منشورة حالياً.</p>
          ) : (
            posts.map((p) => (
              <div key={p.id} className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <p className="text-[11px] text-[#8A6A2F] dark:text-[#C9A45C]">
                    {p.authorName} · {p.surahRef || 'عام'}
                  </p>
                  <h4 className="text-sm font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">{p.title}</h4>
                  <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] line-clamp-2">{p.content}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteDoc('posts', p.id)}
                  className="inline-flex items-center gap-1 text-xs text-red-700 dark:text-red-300 hover:underline shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  حذف
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab: Registered Users */}
      {subTab === 'users' && (
        <div className="divide-y divide-[#E5DFD3] dark:divide-[#28362F] border border-[#E5DFD3] dark:border-[#28362F] rounded-xl bg-white dark:bg-[#17211C] overflow-hidden">
          {usersList.length === 0 ? (
            <p className="p-5 text-sm text-[#5C615B] dark:text-[#A9B1A9]">لا توجد حسابات مسجّلة بعد.</p>
          ) : (
            usersList.map((u) => (
              <div key={u.uid} className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#1B1E1C] dark:text-[#F2EFE9]">{u.displayName}</div>
                  <div className="text-xs text-[#5C615B] dark:text-[#A9B1A9] truncate">{u.email}</div>
                </div>
                <div className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] tabular-nums">
                  الختمة: {u.khatmaCount} / 30 · آخر سورة: {u.lastSurahNumber}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab: Vercel Domains */}
      {subTab === 'domains' && (
        <div className="border border-[#E5DFD3] dark:border-[#28362F] rounded-xl bg-white dark:bg-[#17211C] p-5 space-y-4">
          <div className="space-y-1">
            <h3 className="font-serif-ar text-xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
              تفعيل تسجيل الدخول على Vercel و GitHub Pages
            </h3>
            <p className="text-xs leading-relaxed text-[#5C615B] dark:text-[#A9B1A9]">
              أضف النطاقات التالية داخل <strong>Authentication → Settings → Authorized domains</strong> بدون{' '}
              <code>https://</code> وبدون شرطة مائلة في النهاية:
            </p>
          </div>
          <div className="space-y-2">
            {DOMAINS_TO_ALLOW.map((domain) => (
              <div
                key={domain}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E5DFD3] dark:border-[#28362F] bg-[#FBF9F4] dark:bg-[#101714] px-3.5 py-2.5"
              >
                <code dir="ltr" className="text-xs sm:text-sm text-[#1B1E1C] dark:text-[#F2EFE9]">
                  {domain}
                </code>
                <button
                  type="button"
                  onClick={() => copyDomain(domain)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#144535] dark:text-[#C9A45C] hover:underline"
                >
                  {copiedDomain === domain ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      تم النسخ
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      نسخ النطاق
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
          <a
            href={FIREBASE_AUTH_SETTINGS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-medium"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            فتح إعدادات النطاقات المصرح بها في Firebase
          </a>
        </div>
      )}
    </section>
  );
};
