import React, { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { BookOpen, Download, ExternalLink, Eye, Plus, Trash2, X } from 'lucide-react';
import { LIBRARY_FILES } from '../data/content';
import { BOOK_CATEGORIES, CURATED_BOOKS } from '../data/mediaCatalog';
import { downloadLibraryFile, downloadStudyNote } from '../lib/downloadHelper';
import { db } from '../lib/firebase';
import { BookResourceItem, LibraryFileItem, StudyNoteRecord } from '../types/app';
import { useAuth } from '../contexts/AuthContext';

const FILE_CATEGORIES = ['الكل', 'تجويد', 'أذكار', 'ختمات', 'تفسير', 'صحة'] as const;

const NOTE_CATEGORY_LABELS: Record<StudyNoteRecord['category'], string> = {
  tadabbur: 'تدبر',
  tajweed: 'تجويد',
  tafsir: 'تفسير',
  adhkar: 'أذكار',
  health: 'صحة وعافية',
};

export const LibraryView: React.FC = () => {
  const { user, notes, saveStudyNote, deleteStudyNote } = useAuth();
  const [category, setCategory] = useState<(typeof FILE_CATEGORIES)[number]>('الكل');
  const [bookCategory, setBookCategory] = useState<'all' | BookResourceItem['category']>('all');
  const [dynamicBooks, setDynamicBooks] = useState<BookResourceItem[]>([]);
  const [previewItem, setPreviewItem] = useState<LibraryFileItem | null>(null);

  const [showNoteForm, setShowNoteForm] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteCategory, setNoteCategory] = useState<StudyNoteRecord['category']>('tadabbur');
  const [noteSurahRef, setNoteSurahRef] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let mounted = true;
    const loadBooks = async () => {
      try {
        const snap = await getDocs(
          query(collection(db, 'books'), where('visibility', '==', 'public'), limit(40))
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
              externalUrl: String(d.externalUrl || ''),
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

  const filteredBooks = useMemo(() => {
    if (bookCategory === 'all') return allBooks;
    return allBooks.filter((b) => b.category === bookCategory);
  }, [allBooks, bookCategory]);

  const filteredFiles = useMemo(() => {
    if (category === 'الكل') return LIBRARY_FILES;
    return LIBRARY_FILES.filter((f) => f.category === category);
  }, [category]);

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

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-10 pb-28 space-y-14">
      <div className="border-b border-[#E5DFD3] dark:border-[#28362F] pb-6">
        <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] mb-1">
          مصاحف معتمدة · أمهات الكتب · ملفات للطباعة · ملاحظاتك الشخصية
        </p>
        <h1 className="font-serif-ar text-3xl sm:text-4xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
          المكتبة والكتب والمصاحف
        </h1>
      </div>

      {/* Books & Mushafs Catalog */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-serif-ar text-2xl sm:text-3xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] inline-flex items-center gap-2">
              <BookOpen className="w-6 h-6 text-[#144535] dark:text-[#C9A45C]" />
              المصاحف وأمهات الكتب الإسلامية
            </h2>
            <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mt-1">
              طبعات موثقة من مجمع الملك فهد والمكتبة الشاملة ومصادر السنة المعتمدة.
            </p>
          </div>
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
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredBooks.map((book) => (
            <article
              key={book.id}
              className="flex flex-col border border-[#E5DFD3] dark:border-[#28362F] rounded-xl bg-[#FEFDF9] dark:bg-[#17211C] p-6"
            >
              <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] mb-2">
                {BOOK_CATEGORIES.find((c) => c.id === book.category)?.label || book.category} · {book.pagesLabel}
              </p>
              <h3 className="font-serif-ar text-xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] mb-1 leading-snug">
                {book.title}
              </h3>
              <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mb-3">{book.author}</p>
              <p className="text-sm leading-relaxed text-[#5C615B] dark:text-[#A9B1A9] flex-1 mb-5">
                {book.summary}
              </p>
              <div className="flex items-center gap-3 pt-4 border-t border-[#E5DFD3] dark:border-[#28362F]">
                {book.externalUrl && (
                  <a
                    href={book.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-medium"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    تصفّح المصدر الرسمي
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Curated Downloadable Library */}
      <section className="space-y-6 pt-8 border-t border-[#E5DFD3] dark:border-[#28362F]">
        <h2 className="font-serif-ar text-2xl sm:text-3xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
          الملفات والأدلة الجاهزة للطباعة والتحميل
        </h2>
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
              <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mb-2">
                {file.category} · {file.format} · {file.pagesLabel}
              </p>
              <h2 className="font-serif-ar text-xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] mb-2 leading-snug">
                {file.title}
              </h2>
              <p className="text-sm leading-relaxed text-[#5C615B] dark:text-[#A9B1A9] flex-1 mb-5">
                {file.summary}
              </p>
              <div className="flex items-center gap-2 pt-4 border-t border-[#E5DFD3] dark:border-[#28362F]">
                <button
                  type="button"
                  onClick={() => downloadLibraryFile(file)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-medium transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  تحميل الملف
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewItem(file)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] text-[#1B1E1C] dark:text-[#F2EFE9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722] text-xs font-medium transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" />
                  معاينة
                </button>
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

      {/* Preview Modal */}
      {previewItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="max-w-2xl w-full max-h-[85vh] overflow-y-auto rounded-2xl bg-[#FEFDF9] dark:bg-[#17211C] border border-[#E5DFD3] dark:border-[#28362F] p-6 sm:p-8">
            <div className="flex items-start justify-between gap-4 border-b border-[#E5DFD3] dark:border-[#28362F] pb-4 mb-6">
              <div>
                <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] mb-1">
                  {previewItem.category} · {previewItem.pagesLabel}
                </p>
                <h2 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
                  {previewItem.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                aria-label="إغلاق المعاينة"
                className="p-2 rounded-lg text-[#5C615B] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-6 mb-8">
              {previewItem.sections.map((s, idx) => (
                <div key={idx}>
                  <h3 className="font-serif-ar text-lg font-bold text-[#144535] dark:text-[#C9A45C] mb-2">
                    {s.heading}
                  </h3>
                  <p className="text-sm leading-[1.95] text-[#2B302D] dark:text-[#DFE5DF]">
                    {s.body}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E5DFD3] dark:border-[#28362F]">
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="px-4 py-2 rounded-lg text-xs text-[#5C615B] dark:text-[#A9B1A9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]"
              >
                إغلاق
              </button>
              <button
                type="button"
                onClick={() => downloadLibraryFile(previewItem)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#144535] text-white text-xs font-medium"
              >
                <Download className="w-3.5 h-3.5" />
                تحميل الآن
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
