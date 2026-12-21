import React, { useEffect, useState } from 'react';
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
import { Plus, Trash2 } from 'lucide-react';
import { DEFAULT_COMMUNITY_POSTS } from '../data/content';
import { CommunityPostRecord } from '../types/app';
import { useAuth } from '../contexts/AuthContext';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';

const CATEGORY_LABELS: Record<CommunityPostRecord['category'], string> = {
  tadabbur: 'تدبر',
  dua: 'دعاء',
  benefit: 'فائدة قرآنية',
  wellness: 'صحة وعافية',
  khatma: 'ختمة',
};

export const CommunityView: React.FC = () => {
  const { user, profile, signInWithGoogle } = useAuth();
  const [posts, setPosts] = useState<CommunityPostRecord[]>(DEFAULT_COMMUNITY_POSTS);
  const [filterCat, setFilterCat] = useState<'all' | CommunityPostRecord['category']>('all');
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<CommunityPostRecord['category']>('tadabbur');
  const [surahRef, setSurahRef] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    const q = query(
      collection(db, 'posts'),
      where('visibility', '==', 'public'),
      limit(30)
    );
    getDocs(q)
      .then((snap) => {
        if (snap.empty) return;
        const remotePosts: CommunityPostRecord[] = snap.docs
          .map((s) => {
            const d = s.data();
            const ts = d.createdAt?.toMillis ? d.createdAt.toMillis() : Date.now();
            return {
              id: s.id,
              authorId: String(d.authorId),
              authorName: String(d.authorName || 'قارئ مشكاة'),
              title: String(d.title),
              content: String(d.content),
              category: (d.category || 'tadabbur') as CommunityPostRecord['category'],
              surahRef: String(d.surahRef || ''),
              visibility: 'public' as const,
              createdAtMs: ts,
            };
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setPosts([...remotePosts, ...DEFAULT_COMMUNITY_POSTS]);
      })
      .catch(() => {
        // Keep curated defaults silently if offline
      });
  }, []);

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !title.trim() || !content.trim()) return;
    setSubmitting(true);
    setFeedback(null);

    const id = `post_${Date.now()}`;
    const cleanTitle = title.trim().slice(0, 140);
    const cleanContent = content.trim().slice(0, 2000);
    const cleanSurah = surahRef.trim().slice(0, 80);
    const authorName = (profile?.displayName || user.displayName || 'قارئ مشكاة')
      .trim()
      .slice(0, 80);

    try {
      await setDoc(doc(db, 'posts', id), {
        authorId: user.uid,
        authorName,
        title: cleanTitle,
        content: cleanContent,
        category,
        surahRef: cleanSurah,
        visibility: 'public',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const created: CommunityPostRecord = {
        id,
        authorId: user.uid,
        authorName,
        title: cleanTitle,
        content: cleanContent,
        category,
        surahRef: cleanSurah,
        visibility: 'public',
        createdAtMs: Date.now(),
      };
      setPosts((prev) => [created, ...prev]);
      setTitle('');
      setContent('');
      setSurahRef('');
      setShowForm(false);
      setFeedback('تم نشر خاطرتك بنجاح.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `posts/${id}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (postId: string) => {
    try {
      await deleteDoc(doc(db, 'posts', postId));
      setPosts((prev) => prev.filter((p) => p.id !== postId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `posts/${postId}`);
    }
  };

  const visiblePosts =
    filterCat === 'all' ? posts : posts.filter((p) => p.category === filterCat);

  return (
    <div className="max-w-4xl mx-auto px-5 sm:px-8 py-8 sm:py-10 pb-28 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5DFD3] dark:border-[#28362F] pb-6">
        <div>
          <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] mb-1">
            خواطر · فوائد · أدعية · تجارب الختمة
          </p>
          <h1 className="font-serif-ar text-3xl sm:text-4xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
            الخواطر والمنشورات
          </h1>
        </div>
        {user ? (
          <button
            type="button"
            onClick={() => setShowForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-medium self-start"
          >
            <Plus className="w-4 h-4" />
            مشاركة خاطرة
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="px-4 py-2 rounded-lg bg-[#144535] text-white text-xs font-medium self-start"
          >
            سجّل الدخول للمشاركة
          </button>
        )}
      </div>

      {feedback && (
        <p className="text-sm text-[#144535] dark:text-[#C9A45C] font-medium">{feedback}</p>
      )}

      {showForm && user && (
        <form
          onSubmit={(e) => void handleCreatePost(e)}
          className="border border-[#E5DFD3] dark:border-[#28362F] rounded-xl bg-white dark:bg-[#17211C] p-6 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9] mb-1.5">
                عنوان الخاطرة
              </label>
              <input
                type="text"
                required
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9] mb-1.5">
                التصنيف
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CommunityPostRecord['category'])}
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
              >
                {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <input
            type="text"
            maxLength={80}
            value={surahRef}
            onChange={(e) => setSurahRef(e.target.value)}
            placeholder="مرجع آية أو سورة (اختياري)"
            className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
          />

          <textarea
            required
            rows={4}
            maxLength={2000}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="شارك تدبراً نافعاً أو دعاءً أو تجربة مفيدة في الختمة..."
            className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9] leading-relaxed"
          />

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-lg bg-[#144535] text-white text-xs font-medium disabled:opacity-60"
            >
              {submitting ? 'جاري النشر...' : 'نشر'}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-lg text-xs text-[#5C615B] dark:text-[#A9B1A9]"
            >
              إلغاء
            </button>
          </div>
        </form>
      )}

      {/* Filter */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#F3EFE6] dark:bg-[#1C2722] w-fit">
        <button
          type="button"
          onClick={() => setFilterCat('all')}
          className={`px-3 py-1.5 rounded-md text-xs font-medium ${
            filterCat === 'all'
              ? 'bg-white dark:bg-[#144535] text-[#1B1E1C] dark:text-white shadow-sm'
              : 'text-[#5C615B] dark:text-[#A9B1A9]'
          }`}
        >
          الكل
        </button>
        {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilterCat(k as CommunityPostRecord['category'])}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
              filterCat === k
                ? 'bg-white dark:bg-[#144535] text-[#1B1E1C] dark:text-white shadow-sm'
                : 'text-[#5C615B] dark:text-[#A9B1A9]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Posts Feed */}
      <div className="divide-y divide-[#E5DFD3] dark:divide-[#28362F] border-t border-[#E5DFD3] dark:border-[#28362F]">
        {visiblePosts.map((post) => {
          const isMine = user && post.authorId === user.uid;
          return (
            <article key={post.id} className="py-7 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs text-[#5C615B] dark:text-[#A9B1A9]">
                <span>
                  {post.authorName} · {CATEGORY_LABELS[post.category]}
                  {post.surahRef ? ` · ${post.surahRef}` : ''}
                </span>
                {isMine && (
                  <button
                    type="button"
                    onClick={() => void handleDelete(post.id)}
                    className="inline-flex items-center gap-1 text-red-700 dark:text-red-300 hover:underline"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    حذف
                  </button>
                )}
              </div>
              <h2 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
                {post.title}
              </h2>
              <p className="text-sm sm:text-[15px] leading-[1.9] text-[#454A45] dark:text-[#C7CEC7] whitespace-pre-line">
                {post.content}
              </p>
            </article>
          );
        })}
      </div>
    </div>
  );
};
