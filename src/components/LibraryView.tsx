import React, { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import {
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileDown,
  FileText,
  LayoutGrid,
  List,
  Plus,
  Printer,
  Search,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import { LIBRARY_FILES } from '../data/content';
import { BOOK_CATEGORIES, CURATED_BOOKS } from '../data/mediaCatalog';
import { downloadLibraryFile, downloadStudyNote } from '../lib/downloadHelper';
import { db } from '../lib/firebase';
import { sanitizeHttpsUrl } from '../lib/security';
import { MishkatShareTarget } from '../lib/shareHelper';
import { normalizeArabicSearch } from '../lib/videoLibrary';
import { AdminTab, BookResourceItem, LibraryFileItem, StudyNoteRecord } from '../types/app';
import { useAuth } from '../contexts/AuthContext';

interface LibraryViewProps {
  onOpenAdmin?: (tab: AdminTab) => void;
  initialBookId?: string;
  initialFileId?: string;
  onShare?: (target: MishkatShareTarget) => void;
}

const FAV_BOOKS_STORAGE_KEY = 'mishkat_fav_books_v1';
const READ_ITEMS_STORAGE_KEY = 'mishkat_library_read_v1';
type BookSortOption = 'default' | 'direct_first' | 'title';
type ReaderTheme = 'default' | 'sepia' | 'dark';

const FILE_CATEGORIES = [
  'الكل',
  'تجويد',
  'حديث',
  'أذكار',
  'تفسير',
  'سيرة',
  'رقائق',
  'مواسم',
  'ختمات',
  'صحة',
] as const;

const NOTE_CATEGORY_LABELS: Record<StudyNoteRecord['category'], string> = {
  tadabbur: 'تدبر',
  tajweed: 'تجويد',
  tafsir: 'تفسير',
  adhkar: 'أذكار',
  health: 'صحة وعافية',
};

const BOOK_COVER_STYLES: Record<
  BookResourceItem['category'],
  { spine: string; surface: string; label: string }
> = {
  mushaf: {
    spine: 'bg-[#144535] dark:bg-[#2E7D63]',
    surface: 'from-[#144535]/[0.07] to-transparent dark:from-[#2E7D63]/20',
    label: 'مصحف شريف',
  },
  tafsir: {
    spine: 'bg-[#8A6A2F] dark:bg-[#C9A45C]',
    surface: 'from-[#C9A45C]/[0.12] to-transparent dark:from-[#C9A45C]/15',
    label: 'تفسير',
  },
  hadith: {
    spine: 'bg-[#3A4D46] dark:bg-[#5E7C70]',
    surface: 'from-[#3A4D46]/[0.08] to-transparent dark:from-[#5E7C70]/15',
    label: 'حديث وسنة',
  },
  adhkar: {
    spine: 'bg-[#265D56] dark:bg-[#4B8F86]',
    surface: 'from-[#265D56]/[0.08] to-transparent dark:from-[#4B8F86]/15',
    label: 'أذكار ودعاء',
  },
  seerah: {
    spine: 'bg-[#6A4A38] dark:bg-[#9C735B]',
    surface: 'from-[#6A4A38]/[0.09] to-transparent dark:from-[#9C735B]/15',
    label: 'سيرة وتاريخ',
  },
  tajweed: {
    spine: 'bg-[#4D6344] dark:bg-[#7A986E]',
    surface: 'from-[#4D6344]/[0.09] to-transparent dark:from-[#7A986E]/15',
    label: 'تجويد وقراءات',
  },
};

export const LibraryView: React.FC<LibraryViewProps> = ({
  onOpenAdmin,
  initialBookId,
  initialFileId,
  onShare,
}) => {
  const { user, isOwner, notes, saveStudyNote, deleteStudyNote } = useAuth();
  const [category, setCategory] = useState<(typeof FILE_CATEGORIES)[number]>('الكل');
  const [bookCategory, setBookCategory] = useState<'all' | BookResourceItem['category']>('all');
  const [shelfFilter, setShelfFilter] = useState<'all' | 'direct' | 'favorites'>('all');
  const [bookSearch, setBookSearch] = useState('');
  const [fileSearch, setFileSearch] = useState('');
  const [bookSort, setBookSort] = useState<BookSortOption>('default');
  const [bookViewMode, setBookViewMode] = useState<'grid' | 'list'>('grid');
  const [dynamicBooks, setDynamicBooks] = useState<BookResourceItem[]>([]);
  const [previewItem, setPreviewItem] = useState<LibraryFileItem | null>(null);
  const [previewBook, setPreviewBook] = useState<BookResourceItem | null>(null);
  const [readerFontSize, setReaderFontSize] = useState<number>(16);
  const [readerTheme, setReaderTheme] = useState<ReaderTheme>('default');
  const [readerSerif, setReaderSerif] = useState<boolean>(false);
  const [readerProgress, setReaderProgress] = useState<number>(0);
  const [readerCopied, setReaderCopied] = useState(false);
  const [favoriteBookIds, setFavoriteBookIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(FAV_BOOKS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });
  const [readIds, setReadIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(READ_ITEMS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });

  const [showNoteForm, setShowNoteForm] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteCategory, setNoteCategory] = useState<StudyNoteRecord['category']>('tadabbur');
  const [noteSurahRef, setNoteSurahRef] = useState('');
  const [saving, setSaving] = useState(false);

  const filesById = useMemo(() => {
    const map = new Map<string, LibraryFileItem>();
    LIBRARY_FILES.forEach((f) => map.set(f.id, f));
    return map;
  }, []);

  const toggleFavoriteBook = (bookId: string) => {
    setFavoriteBookIds((prev) => {
      const next = prev.includes(bookId) ? prev.filter((id) => id !== bookId) : [bookId, ...prev];
      try {
        localStorage.setItem(FAV_BOOKS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const toggleReadId = (id: string) => {
    setReadIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev];
      try {
        localStorage.setItem(READ_ITEMS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    let mounted = true;
    const loadBooks = async () => {
      try {
        const snap = await getDocs(
          query(collection(db, 'books'), where('visibility', '==', 'public'), limit(60))
        );
        if (!mounted) return;
        const rows = snap.docs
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
              externalUrl: sanitizeHttpsUrl(String(d.externalUrl || '')),
              isDynamic: true,
              _ts: ts?.toMillis ? ts.toMillis() : 0,
            };
          })
          .sort((a, b) => b._ts - a._ts)
          .map(({ _ts: _ignore, ...rest }) => rest);
        setDynamicBooks(rows);
      } catch {
        // Offline or rules not deployed yet
      }
    };
    void loadBooks();
    const handler = () => void loadBooks();
    window.addEventListener('mishkat-books-updated', handler);
    return () => {
      mounted = false;
      window.removeEventListener('mishkat-books-updated', handler);
    };
  }, []);

  const allBooks = useMemo(() => [...dynamicBooks, ...CURATED_BOOKS], [dynamicBooks]);

  // Open shared deep-link book or direct-download booklet automatically
  useEffect(() => {
    if (initialBookId) {
      const found = allBooks.find((b) => b.id === initialBookId);
      if (found) setPreviewBook(found);
    }
  }, [initialBookId, allBooks]);

  useEffect(() => {
    if (initialFileId) {
      const found = filesById.get(initialFileId);
      if (found) setPreviewItem(found);
    }
  }, [initialFileId, filesById]);

  const directDownloadBooksCount = useMemo(
    () => allBooks.filter((b) => Boolean(b.directFileId && filesById.has(b.directFileId))).length,
    [allBooks, filesById]
  );

  const filteredBooks = useMemo(() => {
    const q = normalizeArabicSearch(bookSearch);
    const list = allBooks.filter((b) => {
      const catMatch = bookCategory === 'all' || b.category === bookCategory;
      if (!catMatch) return false;
      if (shelfFilter === 'direct' && !(b.directFileId && filesById.has(b.directFileId))) {
        return false;
      }
      if (shelfFilter === 'favorites' && !favoriteBookIds.includes(b.id)) {
        return false;
      }
      if (!q) return true;
      return normalizeArabicSearch(`${b.title} ${b.author} ${b.summary}`).includes(q);
    });
    if (bookSort === 'title') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title, 'ar'));
    }
    if (bookSort === 'direct_first') {
      return [...list].sort(
        (a, b) =>
          Number(Boolean(b.directFileId && filesById.has(b.directFileId))) -
          Number(Boolean(a.directFileId && filesById.has(a.directFileId)))
      );
    }
    return list;
  }, [allBooks, bookCategory, bookSearch, bookSort, favoriteBookIds, filesById, shelfFilter]);

  const filteredFiles = useMemo(() => {
    const q = normalizeArabicSearch(fileSearch);
    return LIBRARY_FILES.filter((f) => {
      if (category !== 'الكل' && f.category !== category) return false;
      if (!q) return true;
      return normalizeArabicSearch(`${f.title} ${f.author || ''} ${f.summary} ${f.category}`).includes(q);
    });
  }, [category, fileSearch]);

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() || !noteContent.trim()) return;
    setSaving(true);
    try {
      await saveStudyNote({
        title: noteTitle,
        content: noteContent,
        category: noteCategory,
        surahRef: noteSurahRef,
      });
      setNoteTitle('');
      setNoteContent('');
      setNoteSurahRef('');
      setShowNoteForm(false);
    } finally {
      setSaving(false);
    }
  };

  const handleCopyReaderText = async (item: LibraryFileItem) => {
    const fullText = [
      item.title,
      item.author ? `المؤلف / الإعداد: ${item.author}` : '',
      item.summary,
      '',
      ...item.sections.flatMap((s) => [s.heading, s.body, '']),
      '— منصة مشكاة للقرآن الكريم',
    ]
      .filter(Boolean)
      .join('\n');
    try {
      await navigator.clipboard.writeText(fullText);
      setReaderCopied(true);
      window.setTimeout(() => setReaderCopied(false), 2200);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const previewBookLinkedFile = previewBook?.directFileId
    ? filesById.get(previewBook.directFileId) || null
    : null;

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-10 pb-28 space-y-14">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5DFD3] dark:border-[#28362F] pb-6">
        <div>
          <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] mb-1">
            مصاحف معتمدة · أمهات الكتب · كُتيّبات جاهزة للتحميل المباشر · ملاحظاتك الشخصية
          </p>
          <h1 className="font-serif-ar text-3xl sm:text-4xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
            المكتبة والكتب والمصاحف
          </h1>
          <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-[#5C615B] dark:text-[#A9B1A9] tabular-nums">
            <span>{allBooks.length} كتاب ومصحف معتمد</span>
            <span>·</span>
            <button
              type="button"
              onClick={() => {
                document.getElementById('direct-downloads-section')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="text-[#144535] dark:text-[#E4C98B] font-semibold hover:underline inline-flex items-center gap-1"
            >
              <FileDown className="w-3.5 h-3.5" />
              {LIBRARY_FILES.length} كُتيّب وكتاب جاهز للتحميل المباشر
            </button>
            <span>·</span>
            <span className="inline-flex items-center gap-1 text-[#8A6A2F] dark:text-[#C9A45C]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {readIds.length} مُنجَز قراءة
            </span>
          </div>
        </div>

        {isOwner && onOpenAdmin && (
          <button
            type="button"
            onClick={() => onOpenAdmin('books')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] dark:hover:bg-[#389375] text-white text-xs font-medium self-start transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            إضافة كتاب / مصحف
          </button>
        )}
      </div>

      {/* Books & Mushafs Archival Shelf */}
      <section className="space-y-6">
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <h2 className="font-serif-ar text-2xl sm:text-3xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] inline-flex items-center gap-2">
                <BookOpen className="w-6 h-6 text-[#144535] dark:text-[#C9A45C]" />
                المصاحف وأمهات الكتب الإسلامية
              </h2>
              <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mt-1">
                طبعات موثقة مع نسخ مختصرة ومفهرسة جاهزة للتحميل المباشر والقراءة بدون إنترنت.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
              <div className="relative flex-1 md:w-64">
                <Search className="w-4 h-4 text-[#5C615B] dark:text-[#A9B1A9] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={bookSearch}
                  onChange={(e) => setBookSearch(e.target.value)}
                  placeholder="ابحث باسم الكتاب أو المؤلف..."
                  className="w-full pr-9 pl-3 py-2 text-xs rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#F2EFE9] focus:outline-none focus:ring-2 focus:ring-[#144535]/40"
                />
              </div>
              <select
                value={bookSort}
                onChange={(e) => setBookSort(e.target.value as BookSortOption)}
                aria-label="ترتيب الكتب"
                className="px-2.5 py-2 text-xs rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#F2EFE9]"
              >
                <option value="default">الافتراضي</option>
                <option value="direct_first">التحميل المباشر أولاً</option>
                <option value="title">حسب العنوان</option>
              </select>
              <div className="inline-flex items-center p-1 rounded-lg bg-[#F3EFE6] dark:bg-[#1C2722]">
                <button
                  type="button"
                  onClick={() => setBookViewMode('grid')}
                  aria-label="عرض شبكة"
                  className={`p-1.5 rounded-md ${bookViewMode === 'grid' ? 'bg-white dark:bg-[#144535] text-[#144535] dark:text-white shadow-sm' : 'text-[#5C615B]'}`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setBookViewMode('list')}
                  aria-label="عرض قائمة"
                  className={`p-1.5 rounded-md ${bookViewMode === 'list' ? 'bg-white dark:bg-[#144535] text-[#144535] dark:text-white shadow-sm' : 'text-[#5C615B]'}`}
                >
                  <List className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-lg bg-[#F3EFE6] dark:bg-[#1C2722] w-fit">
              {BOOK_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setBookCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    bookCategory === cat.id
                      ? 'bg-white dark:bg-[#144535] text-[#1B1E1C] dark:text-white shadow-sm'
                      : 'text-[#5C615B] dark:text-[#A9B1A9]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Quick shelf filter chips */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setShelfFilter('all')}
                className={`px-3 py-1.5 rounded-lg border transition-colors ${
                  shelfFilter === 'all'
                    ? 'border-[#144535] bg-[#144535]/10 text-[#144535] dark:border-[#C9A45C] dark:bg-[#C9A45C]/15 dark:text-[#E4C98B] font-semibold'
                    : 'border-[#E5DFD3] dark:border-[#28362F] text-[#5C615B] dark:text-[#A9B1A9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]'
                }`}
              >
                الكل ({allBooks.length})
              </button>
              <button
                type="button"
                onClick={() => setShelfFilter('direct')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-colors ${
                  shelfFilter === 'direct'
                    ? 'border-[#144535] bg-[#144535] text-white dark:border-[#2E7D63] dark:bg-[#2E7D63] font-semibold'
                    : 'border-[#E5DFD3] dark:border-[#28362F] text-[#144535] dark:text-[#98C9B7] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]'
                }`}
              >
                <FileDown className="w-3.5 h-3.5" />
                تحميل مباشر ({directDownloadBooksCount})
              </button>
              <button
                type="button"
                onClick={() => setShelfFilter('favorites')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-colors ${
                  shelfFilter === 'favorites'
                    ? 'border-[#8A6A2F] bg-[#C9A45C]/20 text-[#7A5C24] dark:border-[#C9A45C] dark:text-[#F4DDA8] font-semibold'
                    : 'border-[#E5DFD3] dark:border-[#28362F] text-[#5C615B] dark:text-[#A9B1A9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                كتبي المفضلة ({favoriteBookIds.length})
              </button>
            </div>
          </div>
        </div>

        {filteredBooks.length === 0 ? (
          <div className="border border-dashed border-[#D8D0C1] dark:border-[#2F4038] rounded-xl p-10 text-center text-sm text-[#5C615B] dark:text-[#A9B1A9]">
            {shelfFilter === 'favorites'
              ? 'لم تُضف كتباً إلى مفضلتك بعد. اضغط أيقونة الحفظ على أي كتاب للرجوع إليه سريعاً.'
              : 'لا توجد كتب مطابقة للبحث أو التصفية الحالية.'}
          </div>
        ) : (
          <div className={bookViewMode === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6' : 'grid grid-cols-1 gap-3.5'}>
            {filteredBooks.map((book) => {
              const cover = BOOK_COVER_STYLES[book.category] || BOOK_COVER_STYLES.tafsir;
              const linkedFile = book.directFileId ? filesById.get(book.directFileId) : undefined;
              const isFav = favoriteBookIds.includes(book.id);
              return (
                <article
                  key={book.id}
                  className="group relative flex rounded-xl border border-[#E5DFD3] dark:border-[#28362F] bg-[#FEFDF9] dark:bg-[#17211C] overflow-hidden transition-shadow hover:shadow-md"
                >
                  {/* Hardcover archival spine */}
                  <div
                    aria-hidden="true"
                    className={`w-3 shrink-0 ${cover.spine}`}
                  />

                  <div className={`flex-1 flex flex-col p-6 bg-gradient-to-b ${cover.surface}`}>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#8A6A2F] dark:text-[#C9A45C] mb-3">
                      <span>{cover.label}</span>
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums text-[#5C615B] dark:text-[#A9B1A9]">
                          {book.pagesLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleFavoriteBook(book.id)}
                          aria-label={isFav ? 'إزالة من المفضلة' : 'حفظ في المفضلة'}
                          title={isFav ? 'إزالة من المفضلة' : 'حفظ في المفضلة'}
                          className={`p-1 rounded-md transition-colors ${
                            isFav
                              ? 'text-[#8A6A2F] dark:text-[#E4C98B]'
                              : 'text-[#8C908B] hover:text-[#144535] dark:hover:text-[#E4C98B]'
                          }`}
                        >
                          <Bookmark className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    </div>

                    <h3 className="font-serif-ar text-xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] leading-snug mb-1.5">
                      {book.title}
                    </h3>
                    <p className="text-xs font-medium text-[#144535] dark:text-[#98C9B7] mb-3">
                      {book.author}
                      {book.isDynamic ? ' · مضاف من الإدارة' : ''}
                    </p>
                    <p className="text-sm leading-relaxed text-[#5C615B] dark:text-[#A9B1A9] line-clamp-3 flex-1 mb-5">
                      {book.summary}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-4 border-t border-[#E5DFD3] dark:border-[#28362F]">
                      {linkedFile ? (
                        <>
                          <button
                            type="button"
                            onClick={() => downloadLibraryFile(linkedFile, 'html')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-medium transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" />
                            تحميل مباشر
                          </button>
                          <button
                            type="button"
                            onClick={() => setPreviewItem(linkedFile)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] text-[#1B1E1C] dark:text-[#F2EFE9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722] text-xs font-medium transition-colors"
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            قراءة
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => setPreviewBook(book)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] text-[#1B1E1C] dark:text-[#F2EFE9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722] text-xs font-medium transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            النبذة
                          </button>
                          {sanitizeHttpsUrl(book.externalUrl) && (
                            <a
                              href={sanitizeHttpsUrl(book.externalUrl)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-medium transition-colors"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              المصدر
                            </a>
                          )}
                        </>
                      )}

                      {onShare && (
                        <button
                          type="button"
                          onClick={() =>
                            onShare({
                              kind: 'book',
                              tab: 'library',
                              title: book.title,
                              subtitle: `${book.author} · ${cover.label}`,
                              description: book.summary,
                              badge: linkedFile
                                ? 'كتاب جاهز للتحميل المباشر في مشكاة'
                                : 'كتاب من مكتبة مشكاة المعتمدة',
                              params: { book: book.id },
                            })
                          }
                          aria-label={`مشاركة ${book.title}`}
                          title="مشاركة الكتاب من مشكاة"
                          className="mr-auto p-2 rounded-lg text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#144535] dark:hover:text-[#E4C98B] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722] transition-colors"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Curated Direct-Download Library */}
      <section
        id="direct-downloads-section"
        className="space-y-6 pt-8 border-t border-[#E5DFD3] dark:border-[#28362F]"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1.5">
            <h2 className="font-serif-ar text-2xl sm:text-3xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] inline-flex items-center gap-2">
              <FileDown className="w-6 h-6 text-[#144535] dark:text-[#C9A45C]" />
              الكتب والكُتيّبات الجاهزة للتحميل المباشر
            </h2>
            <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">
              {LIBRARY_FILES.length} إصداراً كاملاً جاهزاً للتحميل الفوري بصيغة PDF/HTML للطباعة أو TXT للقراءة على أي جهاز.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#5C615B] dark:text-[#A9B1A9] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={fileSearch}
              onChange={(e) => setFileSearch(e.target.value)}
              placeholder="ابحث داخل الكُتيّبات المباشرة..."
              className="w-full pr-9 pl-3 py-2 text-xs rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#F2EFE9] focus:outline-none focus:ring-2 focus:ring-[#144535]/40"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-lg bg-[#F3EFE6] dark:bg-[#1C2722] w-fit">
          {FILE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                category === cat
                  ? 'bg-white dark:bg-[#144535] text-[#1B1E1C] dark:text-white shadow-sm'
                  : 'text-[#5C615B] dark:text-[#A9B1A9]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredFiles.map((file) => (
            <article
              key={file.id}
              className="flex flex-col border border-[#E5DFD3] dark:border-[#28362F] rounded-xl bg-white dark:bg-[#17211C] p-6"
            >
              <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] mb-1.5">
                {file.category} · {file.format} · {file.pagesLabel}
              </p>
              <h3 className="font-serif-ar text-xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] mb-1 leading-snug">
                {file.title}
              </h3>
              {file.author && (
                <p className="text-xs font-medium text-[#144535] dark:text-[#98C9B7] mb-2.5">
                  {file.author}
                </p>
              )}
              <p className="text-sm leading-relaxed text-[#5C615B] dark:text-[#A9B1A9] flex-1 mb-5">
                {file.summary}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-4 border-t border-[#E5DFD3] dark:border-[#28362F]">
                <button
                  type="button"
                  onClick={() => downloadLibraryFile(file, 'html')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-medium transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  تحميل للطباعة
                </button>
                <button
                  type="button"
                  onClick={() => downloadLibraryFile(file, 'txt')}
                  title="تحميل نسخة نصية خفيفة"
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] text-[#1B1E1C] dark:text-[#F2EFE9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722] text-xs font-medium transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" />
                  TXT
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewItem(file)}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] text-[#1B1E1C] dark:text-[#F2EFE9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722] text-xs font-medium transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" />
                  قراءة
                </button>
                {onShare && (
                  <button
                    type="button"
                    onClick={() =>
                      onShare({
                        kind: 'file',
                        tab: 'library',
                        title: file.title,
                        subtitle: file.author || `${file.category} · ${file.pagesLabel}`,
                        description: file.summary,
                        badge: 'كُتيّب جاهز للتحميل المباشر في مشكاة',
                        params: { file: file.id },
                      })
                    }
                    aria-label={`مشاركة ${file.title}`}
                    title="مشاركة من مشكاة"
                    className="mr-auto p-2 rounded-lg text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#144535] dark:hover:text-[#E4C98B] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722] transition-colors"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Personal Saved Files / Notes */}
      <section className="pt-8 border-t border-[#E5DFD3] dark:border-[#28362F] space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-serif-ar text-2xl sm:text-3xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
              ملفاتي وملاحظاتي المحفوظة
            </h2>
            <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mt-1">
              {user
                ? 'محفوظة بأمان في حسابك ويمكنك تصدير أي ملف كملف نصي.'
                : 'سجّل الدخول لحفظ ملاحظاتك وملفاتك الشخصية ومزامنتها عبر أجهزتك.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNoteForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-medium self-start transition-colors"
          >
            <Plus className="w-4 h-4" />
            ملف أو ملاحظة جديدة
          </button>
        </div>

        {showNoteForm && (
          <form
            onSubmit={(e) => void handleSaveNote(e)}
            className="border border-[#E5DFD3] dark:border-[#28362F] rounded-xl bg-white dark:bg-[#17211C] p-6 space-y-4"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9] mb-1.5">
                  عنوان الملف / الملاحظة
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="مثال: فوائد من سورة الكهف"
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9] mb-1.5">
                  التصنيف
                </label>
                <select
                  value={noteCategory}
                  onChange={(e) => setNoteCategory(e.target.value as StudyNoteRecord['category'])}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
                >
                  {Object.entries(NOTE_CATEGORY_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9] mb-1.5">
                المرجع القرآني (اختياري)
              </label>
              <input
                type="text"
                maxLength={80}
                value={noteSurahRef}
                onChange={(e) => setNoteSurahRef(e.target.value)}
                placeholder="مثال: سورة البقرة: 255"
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9] mb-1.5">
                المحتوى
              </label>
              <textarea
                required
                rows={4}
                maxLength={4000}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="اكتب ملاحظتك أو خلاصة الدرس أو جدولك هنا..."
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9] leading-relaxed"
              />
            </div>

            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-medium disabled:opacity-60"
              >
                {saving ? 'جاري الحفظ...' : 'حفظ الملف'}
              </button>
              <button
                type="button"
                onClick={() => setShowNoteForm(false)}
                className="px-4 py-2 rounded-lg text-xs text-[#5C615B] dark:text-[#A9B1A9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]"
              >
                إلغاء
              </button>
            </div>
          </form>
        )}

        {notes.length === 0 ? (
          <div className="border border-dashed border-[#D8D0C1] dark:border-[#2F4038] rounded-xl p-10 text-center text-sm text-[#5C615B] dark:text-[#A9B1A9]">
            لا توجد ملفات أو ملاحظات شخصية محفوظة بعد. اضغط «ملف أو ملاحظة جديدة» لبدء مكتبتك الخاصة.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {notes.map((n) => (
              <div
                key={n.id}
                className="border border-[#E5DFD3] dark:border-[#28362F] rounded-xl bg-white dark:bg-[#17211C] p-5 flex flex-col"
              >
                <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] mb-1.5">
                  {NOTE_CATEGORY_LABELS[n.category]}
                  {n.surahRef ? ` · ${n.surahRef}` : ''}
                </p>
                <h3 className="font-serif-ar text-xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] mb-2">
                  {n.title}
                </h3>
                <p className="text-sm text-[#5C615B] dark:text-[#A9B1A9] leading-relaxed whitespace-pre-line flex-1 mb-4">
                  {n.content}
                </p>
                <div className="flex items-center justify-between pt-3 border-t border-[#E5DFD3] dark:border-[#28362F]">
                  <button
                    type="button"
                    onClick={() => downloadStudyNote(n)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#144535] dark:text-[#C9A45C] hover:underline"
                  >
                    <Download className="w-3.5 h-3.5" />
                    تصدير نصي
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteStudyNote(n.id)}
                    className="inline-flex items-center gap-1 text-xs text-red-700 dark:text-red-300 hover:underline"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    حذف
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Book Quick Preview Modal */}
      {previewBook && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewBook(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-xl w-full rounded-2xl bg-[#FEFDF9] dark:bg-[#17211C] border border-[#E5DFD3] dark:border-[#28362F] overflow-hidden"
          >
            <div className={`h-2 w-full ${(BOOK_COVER_STYLES[previewBook.category] || BOOK_COVER_STYLES.tafsir).spine}`} />
            <div className="p-6 sm:p-8 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C]">
                    {(BOOK_COVER_STYLES[previewBook.category] || BOOK_COVER_STYLES.tafsir).label} ·{' '}
                    {previewBook.pagesLabel}
                  </p>
                  <h2 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
                    {previewBook.title}
                  </h2>
                  <p className="text-xs font-medium text-[#144535] dark:text-[#98C9B7]">
                    {previewBook.author}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewBook(null)}
                  aria-label="إغلاق النبذة"
                  className="p-2 rounded-lg text-[#5C615B] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <p className="text-sm leading-[1.95] text-[#2B302D] dark:text-[#DFE5DF]">
                {previewBook.summary}
              </p>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-4 border-t border-[#E5DFD3] dark:border-[#28362F]">
                {onShare && (
                  <button
                    type="button"
                    onClick={() =>
                      onShare({
                        kind: 'book',
                        tab: 'library',
                        title: previewBook.title,
                        subtitle: previewBook.author,
                        description: previewBook.summary,
                        badge: 'كتاب من مكتبة مشكاة',
                        params: { book: previewBook.id },
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#C9A45C]/60 text-[#7A5C24] dark:text-[#E4C98B] text-xs font-medium ml-auto"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    مشاركة من مشكاة
                  </button>
                )}
                {previewBookLinkedFile && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewBook(null);
                        setPreviewItem(previewBookLinkedFile);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] text-[#1B1E1C] dark:text-[#F2EFE9] text-xs font-medium"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      قراءة فورية
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadLibraryFile(previewBookLinkedFile, 'html')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#144535] text-white text-xs font-medium"
                    >
                      <Download className="w-3.5 h-3.5" />
                      تحميل مباشر
                    </button>
                  </>
                )}
                {!previewBookLinkedFile && sanitizeHttpsUrl(previewBook.externalUrl) && (
                  <a
                    href={sanitizeHttpsUrl(previewBook.externalUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#144535] text-white text-xs font-medium"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    تصفّح المصدر الرسمي
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewBook(null)}
                  className="px-4 py-2 rounded-lg text-xs text-[#5C615B] dark:text-[#A9B1A9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]"
                >
                  إغلاق
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Upgraded In-App Booklet Reader Modal */}
      {previewItem && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewItem(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`max-w-3xl w-full max-h-[88vh] flex flex-col rounded-2xl border overflow-hidden shadow-2xl transition-colors ${
              readerTheme === 'sepia'
                ? 'bg-[#F5EBD6] text-[#3B2E1A] border-[#D8C5A0]'
                : readerTheme === 'dark'
                ? 'bg-[#0E1512] text-[#ECEAE4] border-[#28362F]'
                : 'bg-[#FEFDF9] dark:bg-[#141D18] text-[#1B1E1C] dark:text-[#F2EFE9] border-[#E5DFD3] dark:border-[#28362F]'
            }`}
          >
            {/* Live reading scroll progress line */}
            <div className="h-1 w-full bg-black/10 shrink-0">
              <div
                className="h-full bg-gradient-to-l from-[#C9A45C] to-[#144535] transition-[width] duration-150"
                style={{ width: `${readerProgress}%` }}
              />
            </div>

            {/* Reader Top Bar */}
            <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-current/10">
              <div className="space-y-1 min-w-0">
                <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C]">
                  {previewItem.category} · {previewItem.pagesLabel}
                </p>
                <h2 className="font-serif-ar text-2xl font-bold leading-snug">
                  {previewItem.title}
                </h2>
                {previewItem.author && (
                  <p className="text-xs font-medium opacity-80">{previewItem.author}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setPreviewItem(null);
                  setReaderProgress(0);
                }}
                aria-label="إغلاق القارئ"
                className="p-2 rounded-lg hover:bg-black/10 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Reader Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-2.5 border-b border-current/10 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setReaderFontSize((s) => Math.max(13, s - 2))}
                  className="px-2 py-1 rounded-md border border-current/20 hover:bg-black/5"
                >
                  A-
                </button>
                <span className="tabular-nums w-7 text-center opacity-75">{readerFontSize}</span>
                <button
                  type="button"
                  onClick={() => setReaderFontSize((s) => Math.min(26, s + 2))}
                  className="px-2 py-1 rounded-md border border-current/20 hover:bg-black/5"
                >
                  A+
                </button>
                <button
                  type="button"
                  onClick={() => setReaderSerif((f) => !f)}
                  className={`px-2.5 py-1 rounded-md border border-current/20 ${readerSerif ? 'font-serif-ar font-bold bg-[#144535] text-white border-[#144535]' : ''}`}
                >
                  {readerSerif ? 'خط تراثي' : 'خط حديث'}
                </button>
                <div className="inline-flex items-center gap-1 mr-1">
                  {([
                    { id: 'default', label: 'عادي' },
                    { id: 'sepia', label: 'ورقي' },
                    { id: 'dark', label: 'ليلي' },
                  ] as const).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setReaderTheme(t.id)}
                      className={`px-2 py-1 rounded-md border text-[11px] ${
                        readerTheme === t.id
                          ? 'bg-[#C9A45C] text-[#101714] border-[#C9A45C] font-semibold'
                          : 'border-current/20 opacity-75 hover:opacity-100'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => toggleReadId(previewItem.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border ${
                    readIds.includes(previewItem.id)
                      ? 'bg-[#144535] text-white border-[#144535]'
                      : 'border-current/20 hover:bg-black/5'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {readIds.includes(previewItem.id) ? 'تمت القراءة' : 'تحديد كمقروء'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyReaderText(previewItem)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-current/20 hover:bg-black/5"
                >
                  {readerCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {readerCopied ? 'تم النسخ' : 'نسخ'}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-current/20 hover:bg-black/5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  طباعة
                </button>
              </div>
            </div>

            {/* Reader Content with Scroll Progress */}
            <div
              onScroll={(e) => {
                const el = e.currentTarget;
                const maxScroll = el.scrollHeight - el.clientHeight;
                setReaderProgress(maxScroll > 0 ? Math.min(100, Math.round((el.scrollTop / maxScroll) * 100)) : 100);
              }}
              className={`flex-1 overflow-y-auto px-6 sm:px-9 py-6 space-y-6 ${readerSerif ? 'font-serif-ar' : ''}`}
            >
              <p
                className="opacity-85 border-r-2 border-[#C9A45C] pr-4 leading-relaxed"
                style={{ fontSize: `${Math.max(13, readerFontSize - 1)}px` }}
              >
                {previewItem.summary}
              </p>

              {previewItem.sections.map((s, idx) => (
                <div
                  key={idx}
                  className="space-y-2 pb-5 border-b border-current/10 last:border-b-0"
                >
                  <h3 className="font-serif-ar text-xl font-bold text-[#144535] dark:text-[#E4C98B]">
                    {idx + 1}. {s.heading}
                  </h3>
                  <p
                    className="whitespace-pre-line leading-[2.05]"
                    style={{ fontSize: `${readerFontSize}px` }}
                  >
                    {s.body}
                  </p>
                </div>
              ))}
            </div>

            {/* Reader Footer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 px-6 py-4 border-t border-[#E5DFD3] dark:border-[#28362F] bg-[#FBF9F4] dark:bg-[#101714]">
              <div className="flex flex-wrap items-center gap-2">
                {onShare && (
                  <button
                    type="button"
                    onClick={() =>
                      onShare({
                        kind: 'file',
                        tab: 'library',
                        title: previewItem.title,
                        subtitle: previewItem.author || previewItem.category,
                        description: previewItem.summary,
                        badge: 'كُتيّب جاهز للتحميل المباشر في مشكاة',
                        params: { file: previewItem.id },
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#C9A45C]/60 text-[#7A5C24] dark:text-[#E4C98B] text-xs font-medium"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    مشاركة من مشكاة
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => downloadLibraryFile(previewItem, 'txt')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] text-[#1B1E1C] dark:text-[#F2EFE9] text-xs font-medium hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]"
                >
                  <FileText className="w-3.5 h-3.5" />
                  تحميل TXT
                </button>
                <button
                  type="button"
                  onClick={() => downloadLibraryFile(previewItem, 'html')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-medium"
                >
                  <Download className="w-3.5 h-3.5" />
                  تحميل PDF / HTML
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
