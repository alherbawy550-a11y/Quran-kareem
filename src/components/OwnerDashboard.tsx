import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  Megaphone,
  Pin,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  Video,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { extractYouTubeId } from '../lib/quranApi';
import {
  ActiveTab,
  AdminTab,
  AnnouncementRecord,
  BookResourceItem,
  CommunityPostRecord,
  VideoLessonItem,
} from '../types/app';
import { OWNER_EMAIL, useAuth } from '../contexts/AuthContext';
import { BOOK_CATEGORIES, CURATED_BOOKS, CURATED_VIDEOS, VIDEO_CATEGORIES } from '../data/mediaCatalog';

interface RegisteredUserSummary {
  uid: string;
  displayName: string;
  email: string;
  khatmaCount: number;
  lastSurahNumber: number;
  fontSize: number;
  preferredReciterId: string;
  createdAtMs: number;
}

interface DynamicVideoRow extends VideoLessonItem {
  createdAtMs: number;
}

interface DynamicBookRow extends BookResourceItem {
  createdAtMs: number;
}

interface ActivityEntry {
  id: string;
  kind: 'announcement' | 'video' | 'book' | 'post' | 'user';
  title: string;
  detail: string;
  timestampMs: number;
}

interface OwnerDashboardProps {
  initialTab?: AdminTab;
  standalone?: boolean;
  onPreviewNotice: (message: string) => void;
  onNavigate?: (tab: ActiveTab) => void;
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

const ACTIVITY_META: Record<ActivityEntry['kind'], { label: string; color: string }> = {
  announcement: { label: 'إشعار عام', color: 'text-[#8A6A2F] dark:text-[#C9A45C]' },
  video: { label: 'فيديو جديد', color: 'text-[#144535] dark:text-[#84C9AF]' },
  book: { label: 'كتاب / مصحف', color: 'text-[#265D56] dark:text-[#7FB8B0]' },
  post: { label: 'خاطرة مجتمع', color: 'text-[#6A4A38] dark:text-[#D1A48A]' },
  user: { label: 'عضو جديد', color: 'text-[#3A4D46] dark:text-[#A9B8B2]' },
};

const formatDateAr = (ms: number): string => {
  if (!ms) return 'مسجّل بالمنصة';
  try {
    return new Date(ms).toLocaleDateString('ar-EG', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
};

export const OwnerDashboard: React.FC<OwnerDashboardProps> = ({
  initialTab = 'overview',
  standalone = false,
  onPreviewNotice,
  onNavigate,
}) => {
  const { user, profile, isOwner } = useAuth();
  const [subTab, setSubTab] = useState<AdminTab>(initialTab);

  useEffect(() => {
    setSubTab(initialTab);
  }, [initialTab]);

  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const [videos, setVideos] = useState<DynamicVideoRow[]>([]);
  const [books, setBooks] = useState<DynamicBookRow[]>([]);
  const [posts, setPosts] = useState<CommunityPostRecord[]>([]);
  const [usersList, setUsersList] = useState<RegisteredUserSummary[]>([]);
  const [userSearch, setUserSearch] = useState('');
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
        getDocs(query(collection(db, 'announcements'), limit(60))),
        getDocs(query(collection(db, 'videos'), limit(60))),
        getDocs(query(collection(db, 'books'), limit(60))),
        getDocs(query(collection(db, 'posts'), where('visibility', '==', 'public'), limit(60))),
        getDocs(query(collection(db, 'users'), limit(150))),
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
        vidSnap.docs
          .map((s) => {
            const d = s.data();
            const ts = d.createdAt as { toMillis?: () => number } | undefined;
            return {
              id: s.id,
              title: String(d.title || ''),
              instructor: String(d.instructor || ''),
              category: (d.category as VideoLessonItem['category']) || 'general',
              youtubeId: String(d.youtubeId || ''),
              durationLabel: String(d.durationLabel || 'درس مرئي'),
              description: String(d.description || ''),
              isDynamic: true,
              createdAtMs: ts?.toMillis ? ts.toMillis() : 0,
            };
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs)
      );

      setBooks(
        bookSnap.docs
          .map((s) => {
            const d = s.data();
            const ts = d.createdAt as { toMillis?: () => number } | undefined;
            return {
              id: s.id,
              title: String(d.title || ''),
              author: String(d.author || ''),
              category: (d.category as BookResourceItem['category']) || 'tafsir',
              pagesLabel: String(d.pagesLabel || ''),
              summary: String(d.summary || ''),
              externalUrl: String(d.externalUrl || ''),
              isDynamic: true,
              createdAtMs: ts?.toMillis ? ts.toMillis() : 0,
            };
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs)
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
        userSnap.docs
          .map((s) => {
            const d = s.data();
            const ts = d.createdAt as { toMillis?: () => number } | undefined;
            return {
              uid: s.id,
              displayName: String(d.displayName || 'مستخدم مشكاة'),
              email: String(d.email || ''),
              khatmaCount: Array.isArray(d.khatmaCompletedJuz) ? d.khatmaCompletedJuz.length : 0,
              lastSurahNumber: Number(d.lastSurahNumber || 1),
              fontSize: Number(d.fontSize || 28),
              preferredReciterId: String(d.preferredReciterId || 'afs'),
              createdAtMs: ts?.toMillis ? ts.toMillis() : 0,
            };
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs || b.khatmaCount - a.khatmaCount)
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

  const avgKhatma = useMemo(() => {
    if (usersList.length === 0) return 0;
    const sum = usersList.reduce((acc, u) => acc + u.khatmaCount, 0);
    return Number((sum / usersList.length).toFixed(1));
  }, [usersList]);

  const khatmaDistribution = useMemo(() => {
    const buckets = [
      { label: '0–5 أجزاء', count: 0 },
      { label: '6–15 جزء', count: 0 },
      { label: '16–25 جزء', count: 0 },
      { label: '26–30 جزء', count: 0 },
    ];
    usersList.forEach((u) => {
      if (u.khatmaCount <= 5) buckets[0].count += 1;
      else if (u.khatmaCount <= 15) buckets[1].count += 1;
      else if (u.khatmaCount <= 25) buckets[2].count += 1;
      else buckets[3].count += 1;
    });
    const total = Math.max(1, usersList.length);
    return buckets.map((b) => ({
      ...b,
      pct: Math.round((b.count / total) * 100),
    }));
  }, [usersList]);

  const recentActivity = useMemo<ActivityEntry[]>(() => {
    const entries: ActivityEntry[] = [];
    announcements.forEach((a) =>
      entries.push({
        id: `a-${a.id}`,
        kind: 'announcement',
        title: a.title,
        detail: `${TYPE_LABELS[a.type]} · ${a.authorName}`,
        timestampMs: a.createdAtMs,
      })
    );
    videos.forEach((v) =>
      entries.push({
        id: `v-${v.id}`,
        kind: 'video',
        title: v.title,
        detail: v.instructor,
        timestampMs: v.createdAtMs,
      })
    );
    books.forEach((b) =>
      entries.push({
        id: `b-${b.id}`,
        kind: 'book',
        title: b.title,
        detail: b.author,
        timestampMs: b.createdAtMs,
      })
    );
    posts.forEach((p) =>
      entries.push({
        id: `p-${p.id}`,
        kind: 'post',
        title: p.title,
        detail: p.authorName,
        timestampMs: p.createdAtMs,
      })
    );
    usersList.forEach((u) =>
      entries.push({
        id: `u-${u.uid}`,
        kind: 'user',
        title: u.displayName,
        detail: `أتم ${u.khatmaCount} من 30 جزء`,
        timestampMs: u.createdAtMs,
      })
    );
    return entries.sort((a, b) => b.timestampMs - a.timestampMs).slice(0, 12);
  }, [announcements, videos, books, posts, usersList]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return usersList;
    return usersList.filter(
      (u) => u.displayName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
    );
  }, [usersList, userSearch]);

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

  const handleDeleteDoc = async (
    col: 'announcements' | 'videos' | 'books' | 'posts',
    id: string
  ) => {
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
    window.setTimeout(() => setCopiedDomain(null), 1600);
  };

  const previewYtId = extractYouTubeId(vidUrl);
  const totalContentCount =
    CURATED_VIDEOS.length + videos.length + CURATED_BOOKS.length + books.length + announcements.length;

  const wrapperClass = standalone
    ? 'space-y-6'
    : 'space-y-6 rounded-2xl border border-[#C9A45C]/50 bg-[#FEFDF9] dark:bg-[#15201B] p-6 sm:p-8';

  const ActivityIcon = ({ kind }: { kind: ActivityEntry['kind'] }) => {
    if (kind === 'announcement') return <Megaphone className="w-4 h-4" />;
    if (kind === 'video') return <Video className="w-4 h-4" />;
    if (kind === 'book') return <BookOpen className="w-4 h-4" />;
    if (kind === 'post') return <Bell className="w-4 h-4" />;
    return <UserPlus className="w-4 h-4" />;
  };

  return (
    <section className={wrapperClass}>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5DFD3] dark:border-[#28362F] pb-5">
        <div>
          <p className="text-xs font-medium text-[#8A6A2F] dark:text-[#C9A45C] inline-flex items-center gap-1.5 mb-1">
            <ShieldCheck className="w-4 h-4" />
            صلاحيات المالك الموثّق · <span dir="ltr">{user.email}</span>
          </p>
          {standalone ? (
            <h1 className="font-serif-ar text-3xl sm:text-4xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
              لوحة التحكم والإحصائيات
            </h1>
          ) : (
            <h2 className="font-serif-ar text-3xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
              لوحة تحكم المالك
            </h2>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          <button
            type="button"
            onClick={() => void loadDashboardData()}
            className="px-4 py-2 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] text-xs font-medium text-[#1B1E1C] dark:text-[#F2EFE9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]"
          >
            {loading ? 'جاري التحديث...' : 'تحديث البيانات'}
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#E5DFD3] dark:bg-[#28362F] border border-[#E5DFD3] dark:border-[#28362F] rounded-xl overflow-hidden">
        <div className="bg-white dark:bg-[#17211C] p-5">
          <div className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">الأعضاء المسجّلون</div>
          <div className="text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] tabular-nums mt-1">
            {usersList.length}
          </div>
        </div>
        <div className="bg-white dark:bg-[#17211C] p-5">
          <div className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">متوسط تقدم الختمة</div>
          <div className="text-2xl font-bold text-[#144535] dark:text-[#84C9AF] tabular-nums mt-1">
            {avgKhatma} / 30 جزء
          </div>
        </div>
        <div className="bg-white dark:bg-[#17211C] p-5">
          <div className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">المحتوى المنشور</div>
          <div className="text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] tabular-nums mt-1">
            {totalContentCount}
          </div>
          <div className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9] mt-0.5 tabular-nums">
            {CURATED_VIDEOS.length + videos.length} فيديو · {CURATED_BOOKS.length + books.length} كتاب
          </div>
        </div>
        <div className="bg-white dark:bg-[#17211C] p-5">
          <div className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">خواطر المجتمع</div>
          <div className="text-2xl font-bold text-[#8A6A2F] dark:text-[#C9A45C] tabular-nums mt-1">
            {posts.length}
          </div>
          <div className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9] mt-0.5 tabular-nums">
            {announcements.filter((a) => a.active).length} إشعار نشط
          </div>
        </div>
      </div>

      {errorMsg && (
        <p className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 rounded-lg px-4 py-2.5">
          {errorMsg}
        </p>
      )}

      {/* Control Panel Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-lg bg-[#F3EFE6] dark:bg-[#1C2722] w-fit">
        {[
          { id: 'overview' as const, label: 'الإحصائيات والنشاط', icon: BarChart3 },
          { id: 'users' as const, label: 'الأعضاء', icon: Users },
          { id: 'videos' as const, label: 'الفيديوهات', icon: Video },
          { id: 'books' as const, label: 'الكتب والمصاحف', icon: BookOpen },
          { id: 'announcements' as const, label: 'الإشعارات العامة', icon: Megaphone },
          { id: 'posts' as const, label: 'إدارة الخواطر', icon: Bell },
          { id: 'domains' as const, label: 'فيرسل والنطاقات', icon: ExternalLink },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              subTab === tab.id
                ? 'bg-white dark:bg-[#144535] text-[#1B1E1C] dark:text-white shadow-sm'
                : 'text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#1B1E1C] dark:hover:text-[#F2EFE9]'
            }`}
          >
            <tab.icon className="w-3.5 h-3.5" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab: Overview Analytics & Activity Feed */}
      {subTab === 'overview' && (
        <div className="space-y-6">
          {/* Quick Actions */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setSubTab('videos')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-medium"
            >
              <Plus className="w-4 h-4" />
              إضافة فيديو جديد
            </button>
            <button
              type="button"
              onClick={() => setSubTab('books')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#8A6A2F] hover:bg-[#725725] dark:bg-[#C9A45C] dark:text-[#101714] text-white text-xs font-medium"
            >
              <Plus className="w-4 h-4" />
              إضافة كتاب / مصحف
            </button>
            <button
              type="button"
              onClick={() => setSubTab('announcements')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#F2EFE9] text-xs font-medium hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]"
            >
              <Megaphone className="w-3.5 h-3.5" />
              إرسال إشعار عام
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Khatma Progress Distribution */}
            <div className="lg:col-span-5 rounded-xl border border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] p-6 space-y-5">
              <div>
                <h2 className="font-serif-ar text-xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
                  توزيع تقدم الأعضاء في الختمة
                </h2>
                <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mt-0.5">
                  عدد الأعضاء حسب الأجزاء المنجزة من المصحف الشريف.
                </p>
              </div>
              <div className="space-y-4">
                {khatmaDistribution.map((bucket) => (
                  <div key={bucket.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#1B1E1C] dark:text-[#F2EFE9]">
                        {bucket.label}
                      </span>
                      <span className="text-[#5C615B] dark:text-[#A9B1A9] tabular-nums">
                        {bucket.count} عضو ({bucket.pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-[#F3EFE6] dark:bg-[#1C2722] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#144535] dark:bg-[#C9A45C] transition-all duration-300"
                        style={{ width: `${Math.max(bucket.count > 0 ? 6 : 0, bucket.pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Chronological Activity Feed */}
            <div className="lg:col-span-7 rounded-xl border border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E5DFD3] dark:border-[#28362F] flex items-center justify-between">
                <h2 className="font-serif-ar text-xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] inline-flex items-center gap-2">
                  <Activity className="w-5 h-5 text-[#144535] dark:text-[#C9A45C]" />
                  سجل النشاط الأخير
                </h2>
                <span className="text-xs text-[#5C615B] dark:text-[#A9B1A9] tabular-nums">
                  آخر {recentActivity.length} حدث
                </span>
              </div>
              {recentActivity.length === 0 ? (
                <p className="p-6 text-sm text-[#5C615B] dark:text-[#A9B1A9]">
                  لا يوجد نشاط مسجّل بعد.
                </p>
              ) : (
                <div className="divide-y divide-[#E5DFD3] dark:divide-[#28362F]">
                  {recentActivity.map((item) => {
                    const meta = ACTIVITY_META[item.kind];
                    return (
                      <div
                        key={item.id}
                        className="px-6 py-3.5 flex items-start justify-between gap-4"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <span
                            className={`mt-0.5 shrink-0 ${meta.color}`}
                            aria-hidden="true"
                          >
                            <ActivityIcon kind={item.kind} />
                          </span>
                          <div className="min-w-0 space-y-0.5">
                            <p className="text-sm font-semibold text-[#1B1E1C] dark:text-[#F2EFE9] truncate">
                              {item.title}
                            </p>
                            <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] truncate">
                              <span className={meta.color}>{meta.label}</span> · {item.detail}
                            </p>
                          </div>
                        </div>
                        <span className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9] whitespace-nowrap shrink-0 tabular-nums">
                          {formatDateAr(item.timestampMs)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab: Registered Users & Progress */}
      {subTab === 'users' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] tabular-nums">
              عرض {filteredUsers.length} من أصل {usersList.length} عضو مسجّل
            </p>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-[#5C615B] dark:text-[#A9B1A9] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="ابحث بالاسم أو البريد..."
                className="w-full pr-9 pl-3 py-2 text-xs rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#F2EFE9]"
              />
            </div>
          </div>

          <div className="divide-y divide-[#E5DFD3] dark:divide-[#28362F] border border-[#E5DFD3] dark:border-[#28362F] rounded-xl bg-white dark:bg-[#17211C] overflow-hidden">
            {filteredUsers.length === 0 ? (
              <p className="p-6 text-sm text-[#5C615B] dark:text-[#A9B1A9]">
                لا توجد حسابات مطابقة للبحث.
              </p>
            ) : (
              filteredUsers.map((u) => {
                const isAccountOwner = u.email.toLowerCase() === OWNER_EMAIL.toLowerCase();
                const pct = Math.min(100, Math.round((u.khatmaCount / 30) * 100));
                return (
                  <div
                    key={u.uid}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[#1B1E1C] dark:text-[#F2EFE9]">
                          {u.displayName}
                        </span>
                        <span
                          className={`text-[11px] font-medium ${
                            isAccountOwner
                              ? 'text-[#8A6A2F] dark:text-[#C9A45C]'
                              : 'text-[#5C615B] dark:text-[#A9B1A9]'
                          }`}
                        >
                          {isAccountOwner ? '· مالك المنصة' : '· عضو'}
                        </span>
                      </div>
                      <div dir="ltr" className="text-xs text-[#5C615B] dark:text-[#A9B1A9] truncate text-right">
                        {u.email}
                      </div>
                    </div>

                    <div className="sm:w-64 space-y-1.5 shrink-0">
                      <div className="flex items-center justify-between text-xs tabular-nums">
                        <span className="text-[#144535] dark:text-[#C9A45C] font-medium">
                          الختمة: {u.khatmaCount} / 30 جزء
                        </span>
                        <span className="text-[#5C615B] dark:text-[#A9B1A9]">
                          آخر سورة: {u.lastSurahNumber}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[#F3EFE6] dark:bg-[#1C2722] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#144535] dark:bg-[#C9A45C]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-serif-ar text-xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
                إضافة درس فيديو جديد (YouTube)
              </h3>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('videos')}
                  className="text-xs font-medium text-[#144535] dark:text-[#C9A45C] hover:underline"
                >
                  معاينة صفحة الفيديوهات
                </button>
              )}
            </div>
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
                  className="px-3.5 py-2.5 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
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
              <div className="flex items-center gap-3 rounded-lg border border-[#E5DFD3] dark:border-[#28362F] bg-[#FBF9F4] dark:bg-[#101714] p-2.5 w-fit">
                <img
                  src={`https://img.youtube.com/vi/${previewYtId}/hqdefault.jpg`}
                  alt="معاينة الفيديو"
                  className="w-28 aspect-video object-cover rounded"
                />
                <div className="text-xs text-[#144535] dark:text-[#C9A45C] space-y-0.5 pl-2">
                  <div>معاينة الصورة المصغرة جاهزة</div>
                  <code dir="ltr" className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9]">
                    {previewYtId}
                  </code>
                </div>
              </div>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-medium disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              {submitting ? 'جاري الإضافة...' : 'إضافة الفيديو لقسم الفيديوهات'}
            </button>
          </form>

          <div className="divide-y divide-[#E5DFD3] dark:divide-[#28362F] border border-[#E5DFD3] dark:border-[#28362F] rounded-xl bg-white dark:bg-[#17211C] overflow-hidden">
            {videos.length === 0 ? (
              <p className="p-5 text-sm text-[#5C615B] dark:text-[#A9B1A9]">
                يوجد {CURATED_VIDEOS.length} دروس مرئية مدمجة في المنصة حالياً. أي فيديو تضيفه هنا سيظهر فوراً أعلى صفحة الفيديوهات.
              </p>
            ) : (
              videos.map((v) => (
                <div key={v.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={`https://img.youtube.com/vi/${v.youtubeId}/hqdefault.jpg`}
                      alt={v.title}
                      className="w-20 aspect-video rounded object-cover shrink-0 bg-[#1C2722]"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#1B1E1C] dark:text-[#F2EFE9] truncate">
                        {v.title}
                      </div>
                      <div className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">
                        {v.instructor} · <code dir="ltr">{v.youtubeId}</code>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteDoc('videos', v.id)}
                    className="inline-flex items-center gap-1 text-xs text-red-700 dark:text-red-300 shrink-0"
                  >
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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-serif-ar text-xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
                إضافة كتاب أو مصحف جديد للمكتبة
              </h3>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('library')}
                  className="text-xs font-medium text-[#144535] dark:text-[#C9A45C] hover:underline"
                >
                  معاينة المكتبة
                </button>
              )}
            </div>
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
              {submitting ? 'جاري الإضافة...' : 'إضافة الكتاب للمكتبة'}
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
                    <div className="text-sm font-semibold text-[#1B1E1C] dark:text-[#F2EFE9] truncate">
                      {b.title}
                    </div>
                    <div className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">
                      {b.author} · {b.pagesLabel}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteDoc('books', b.id)}
                    className="inline-flex items-center gap-1 text-xs text-red-700 dark:text-red-300 shrink-0"
                  >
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

      {/* Tab: Vercel Domains */}
      {subTab === 'domains' && (
        <div className="border border-[#E5DFD3] dark:border-[#28362F] rounded-xl bg-white dark:bg-[#17211C] p-5 space-y-4">
          <div className="space-y-1">
            <h3 className="font-serif-ar text-xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
              تفعيل تسجيل الدخول على Vercel و GitHub Pages
            </h3>
            <p className="text-xs leading-relaxed text-[#5C615B] dark:text-[#A9B1A9]">
              أضف النطاقات التالية داخل <strong>Authentication → Settings → Authorized domains</strong> بدون{' '}
              <code dir="ltr">https://</code> وبدون شرطة مائلة في النهاية:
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
