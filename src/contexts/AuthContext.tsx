import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isFirestoreOfflineError,
} from '../lib/firebase';
import { safeJsonParse } from '../lib/security';
import {
  BookmarkRecord,
  StudyNoteRecord,
  UserProfile,
} from '../types/app';

export const OWNER_EMAIL = 'm86133832@gmail.com';
export const OWNER_EMAILS = [
  'm86133832@gmail.com',
  'mhmdrmdanalhrbawy03@gmail.com',
];

export function isOwnerEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return OWNER_EMAILS.includes(normalized);
}

const DEFAULT_PROFILE: Omit<UserProfile, 'uid' | 'displayName' | 'email'> = {
  lastSurahNumber: 1,
  lastAyahNumber: 1,
  lastPageNumber: 1,
  khatmaTargetDays: 30,
  khatmaCompletedJuz: [],
  fontSize: 30,
  preferredReciterId: 'alafasy',
};

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `id_${Date.now()}`;
}

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

interface AuthContextValue {
  user: User | null;
  isOwner: boolean;
  authReady: boolean;
  signingIn: boolean;
  profile: UserProfile | null;
  bookmarks: BookmarkRecord[];
  completedLessons: Record<string, boolean>;
  notes: StudyNoteRecord[];
  todayHabits: string[];
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  logOut: () => Promise<void>;
  updateProfileFields: (
    fields: Partial<
      Pick<
        UserProfile,
        | 'displayName'
        | 'lastSurahNumber'
        | 'lastAyahNumber'
        | 'lastPageNumber'
        | 'khatmaTargetDays'
        | 'khatmaCompletedJuz'
        | 'fontSize'
        | 'preferredReciterId'
      >
    >
  ) => Promise<void>;
  toggleBookmark: (item: {
    surahNumber: number;
    surahName: string;
    ayahNumber: number;
    pageNumber: number;
    ayahText: string;
    note?: string;
  }) => Promise<boolean>;
  removeBookmark: (bookmarkId: string) => Promise<void>;
  toggleLessonComplete: (lessonId: string, courseId: string) => Promise<void>;
  saveStudyNote: (note: {
    id?: string;
    title: string;
    content: string;
    category: StudyNoteRecord['category'];
    surahRef: string;
  }) => Promise<void>;
  deleteStudyNote: (noteId: string) => Promise<void>;
  toggleDailyHabit: (habitId: string) => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [bookmarks, setBookmarks] = useState<BookmarkRecord[]>([]);
  const [completedLessons, setCompletedLessons] = useState<Record<string, boolean>>({});
  const [notes, setNotes] = useState<StudyNoteRecord[]>([]);
  const [todayHabits, setTodayHabits] = useState<string[]>([]);

  // Load local guest state immediately with safe JSON parsing and shape checks
  useEffect(() => {
    try {
      const parsedBookmarks = safeJsonParse<unknown>(localStorage.getItem('mishkat_guest_bookmarks'), []);
      if (Array.isArray(parsedBookmarks)) setBookmarks(parsedBookmarks as BookmarkRecord[]);

      const parsedLessons = safeJsonParse<unknown>(localStorage.getItem('mishkat_guest_lessons'), {});
      if (parsedLessons && typeof parsedLessons === 'object' && !Array.isArray(parsedLessons)) {
        setCompletedLessons(parsedLessons as Record<string, boolean>);
      }

      const parsedNotes = safeJsonParse<unknown>(localStorage.getItem('mishkat_guest_notes'), []);
      if (Array.isArray(parsedNotes)) setNotes(parsedNotes as StudyNoteRecord[]);

      const parsedHabits = safeJsonParse<unknown>(
        localStorage.getItem(`mishkat_guest_habits_${getTodayDateKey()}`),
        []
      );
      if (Array.isArray(parsedHabits)) {
        setTodayHabits(parsedHabits.filter((item): item is string => typeof item === 'string'));
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const loadUserData = useCallback(async (firebaseUser: User) => {
    const uid = firebaseUser.uid;
    const userPath = `users/${uid}`;
    const cacheKey = `mishkat_cached_profile_${uid}`;

    const buildFallbackProfile = (): UserProfile => {
      try {
        const cached = safeJsonParse<Partial<UserProfile> | null>(
          localStorage.getItem(cacheKey),
          null
        );
        if (cached && typeof cached === 'object') {
          return {
            uid,
            displayName:
              String(cached.displayName || firebaseUser.displayName || 'مستخدم مشكاة').slice(0, 80),
            email: String(cached.email || firebaseUser.email || '').slice(0, 160),
            lastSurahNumber: Number(cached.lastSurahNumber || 1),
            lastAyahNumber: Number(cached.lastAyahNumber || 1),
            lastPageNumber: Number(cached.lastPageNumber || 1),
            khatmaTargetDays: Number(cached.khatmaTargetDays || 30),
            khatmaCompletedJuz: Array.isArray(cached.khatmaCompletedJuz)
              ? cached.khatmaCompletedJuz
              : [],
            fontSize: Number(cached.fontSize || 30),
            preferredReciterId: String(cached.preferredReciterId || 'alafasy'),
          };
        }
      } catch {
        // ignore storage read errors
      }
      return {
        uid,
        displayName:
          (firebaseUser.displayName || 'مستخدم مشكاة').trim().slice(0, 80) || 'مستخدم مشكاة',
        email: (firebaseUser.email || '').trim().slice(0, 160),
        ...DEFAULT_PROFILE,
      };
    };

    const persistProfileCache = (p: UserProfile) => {
      try {
        localStorage.setItem(cacheKey, JSON.stringify(p));
      } catch {
        // ignore quota errors
      }
    };

    let loadedProfile: UserProfile;
    let isOfflineSession = false;

    try {
      const userSnap = await getDoc(doc(db, 'users', uid));
      if (userSnap.exists()) {
        const d = userSnap.data();
        loadedProfile = {
          uid,
          displayName: String(d.displayName || firebaseUser.displayName || 'مستخدم مشكاة').slice(0, 80),
          email: String(d.email || firebaseUser.email || '').slice(0, 160),
          lastSurahNumber: Number(d.lastSurahNumber || 1),
          lastAyahNumber: Number(d.lastAyahNumber || 1),
          lastPageNumber: Number(d.lastPageNumber || 1),
          khatmaTargetDays: Number(d.khatmaTargetDays || 30),
          khatmaCompletedJuz: Array.isArray(d.khatmaCompletedJuz) ? d.khatmaCompletedJuz : [],
          fontSize: Number(d.fontSize || 30),
          preferredReciterId: String(d.preferredReciterId || 'alafasy'),
        };
      } else {
        loadedProfile = {
          uid,
          displayName: (firebaseUser.displayName || 'مستخدم مشكاة').trim().slice(0, 80) || 'مستخدم مشكاة',
          email: (firebaseUser.email || '').trim().slice(0, 160),
          ...DEFAULT_PROFILE,
        };
        if (firebaseUser.emailVerified && loadedProfile.email) {
          await setDoc(doc(db, 'users', uid), {
            ...loadedProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
      setProfile(loadedProfile);
      persistProfileCache(loadedProfile);
      setAuthError(null);
    } catch (error) {
      if (isFirestoreOfflineError(error)) {
        isOfflineSession = true;
        const fallback = buildFallbackProfile();
        setProfile(fallback);
        setAuthError(null);
        console.warn('Firestore temporarily unreachable; using cached profile until online.');
      } else {
        handleFirestoreError(error, OperationType.GET, userPath);
      }
    }

    if (isOfflineSession) {
      return;
    }

    // Load bookmarks
    try {
      const bq = query(
        collection(db, 'users', uid, 'bookmarks'),
        where('ownerId', '==', uid),
        limit(100)
      );
      const bSnap = await getDocs(bq);
      setBookmarks(
        bSnap.docs.map((s) => {
          const d = s.data();
          return {
            id: s.id,
            ownerId: String(d.ownerId),
            surahNumber: Number(d.surahNumber),
            surahName: String(d.surahName),
            ayahNumber: Number(d.ayahNumber),
            pageNumber: Number(d.pageNumber || 1),
            ayahText: String(d.ayahText),
            note: String(d.note || ''),
          };
        })
      );
    } catch (error) {
      if (isFirestoreOfflineError(error)) {
        console.warn('Bookmarks temporarily offline; keeping local state.');
      } else {
        handleFirestoreError(error, OperationType.LIST, `users/${uid}/bookmarks`);
      }
    }

    // Load completed lessons
    try {
      const lq = query(
        collection(db, 'users', uid, 'lessonProgress'),
        where('ownerId', '==', uid),
        limit(100)
      );
      const lSnap = await getDocs(lq);
      const map: Record<string, boolean> = {};
      lSnap.docs.forEach((s) => {
        const d = s.data();
        if (d.completed) map[String(d.lessonId)] = true;
      });
      setCompletedLessons(map);
    } catch (error) {
      if (isFirestoreOfflineError(error)) {
        console.warn('Lesson progress temporarily offline; keeping local state.');
      } else {
        handleFirestoreError(error, OperationType.LIST, `users/${uid}/lessonProgress`);
      }
    }

    // Load personal study notes
    try {
      const nq = query(
        collection(db, 'users', uid, 'notes'),
        where('ownerId', '==', uid),
        limit(100)
      );
      const nSnap = await getDocs(nq);
      setNotes(
        nSnap.docs.map((s) => {
          const d = s.data();
          return {
            id: s.id,
            ownerId: String(d.ownerId),
            title: String(d.title),
            content: String(d.content),
            category: d.category as StudyNoteRecord['category'],
            surahRef: String(d.surahRef || ''),
          };
        })
      );
    } catch (error) {
      if (isFirestoreOfflineError(error)) {
        console.warn('Study notes temporarily offline; keeping local state.');
      } else {
        handleFirestoreError(error, OperationType.LIST, `users/${uid}/notes`);
      }
    }

    // Load today's habits
    const todayKey = getTodayDateKey();
    try {
      const hSnap = await getDoc(doc(db, 'users', uid, 'habits', todayKey));
      if (hSnap.exists()) {
        const d = hSnap.data();
        setTodayHabits(Array.isArray(d.completedIds) ? d.completedIds.map(String) : []);
      } else {
        setTodayHabits([]);
      }
    } catch (error) {
      if (isFirestoreOfflineError(error)) {
        console.warn('Habits temporarily offline; keeping local state.');
      } else {
        handleFirestoreError(error, OperationType.GET, `users/${uid}/habits/${todayKey}`);
      }
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        loadUserData(firebaseUser).catch((err) => {
          console.error('Failed loading user data:', err);
          setAuthError('تم تسجيل الدخول لكن تعذرت مزامنة بعض البيانات حالياً.');
        });
      } else {
        setProfile(null);
      }
    });
    return unsubscribe;
  }, [loadUserData]);

  // Automatically resync user data when browser reconnects after being offline
  useEffect(() => {
    if (!user) return;
    const handleReconnect = () => {
      loadUserData(user).catch(() => {
        // keep current state silently on transient retry failure
      });
    };
    window.addEventListener('online', handleReconnect);
    return () => window.removeEventListener('online', handleReconnect);
  }, [user, loadUserData]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('تم إغلاق نافذة تسجيل الدخول قبل الإتمام.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('قام المتصفح بحظر نافذة تسجيل الدخول. يُرجى السماح بالنوافذ المنبثقة ثم إعادة المحاولة.');
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError(
          `هذا النطاق (${host}) غير مضاف في النطاقات المصرح بها داخل Firebase Auth. افتح إعدادات Authentication وأضف ${host} ثم أعد المحاولة.`
        );
      } else if (code === 'auth/operation-not-allowed') {
        setAuthError('تسجيل الدخول بحساب Google غير مفعّل في إعدادات Firebase Authentication.');
      } else if (code === 'auth/network-request-failed') {
        setAuthError('تعذر الاتصال بخادم تسجيل الدخول. تحقق من الإنترنت وأعد المحاولة.');
      } else {
        setAuthError(`تعذّر تسجيل الدخول بحساب Google (${code || 'خطأ غير متوقع'}).`);
      }
    } finally {
      setSigningIn(false);
    }
  }, []);

  const logOut = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
  }, []);

  const updateProfileFields = useCallback(
    async (
      fields: Partial<
        Pick<
          UserProfile,
          | 'displayName'
          | 'lastSurahNumber'
          | 'lastAyahNumber'
          | 'lastPageNumber'
          | 'khatmaTargetDays'
          | 'khatmaCompletedJuz'
          | 'fontSize'
          | 'preferredReciterId'
        >
      >
    ) => {
      setProfile((prev) => {
        if (!prev) return prev;
        return { ...prev, ...fields };
      });
      if (!user) return;

      const sanitized: Record<string, unknown> = {};
      if (fields.displayName !== undefined) {
        sanitized.displayName = fields.displayName.trim().slice(0, 80) || 'مستخدم مشكاة';
      }
      if (fields.lastSurahNumber !== undefined) {
        sanitized.lastSurahNumber = Math.max(1, Math.min(114, Math.round(fields.lastSurahNumber)));
      }
      if (fields.lastAyahNumber !== undefined) {
        sanitized.lastAyahNumber = Math.max(1, Math.min(286, Math.round(fields.lastAyahNumber)));
      }
      if (fields.lastPageNumber !== undefined) {
        sanitized.lastPageNumber = Math.max(1, Math.min(604, Math.round(fields.lastPageNumber)));
      }
      if (fields.khatmaTargetDays !== undefined) {
        sanitized.khatmaTargetDays = Math.max(7, Math.min(365, Math.round(fields.khatmaTargetDays)));
      }
      if (fields.khatmaCompletedJuz !== undefined) {
        const cleanJuz = Array.from(
          new Set(fields.khatmaCompletedJuz.map((n) => Math.round(n)).filter((n) => n >= 1 && n <= 30))
        ).slice(0, 30);
        sanitized.khatmaCompletedJuz = cleanJuz;
      }
      if (fields.fontSize !== undefined) {
        sanitized.fontSize = Math.max(20, Math.min(48, Math.round(fields.fontSize)));
      }
      if (fields.preferredReciterId !== undefined) {
        sanitized.preferredReciterId = fields.preferredReciterId.replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 64);
      }

      if (Object.keys(sanitized).length === 0) return;
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          ...sanitized,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
      }
    },
    [user]
  );

  const toggleBookmark = useCallback(
    async (item: {
      surahNumber: number;
      surahName: string;
      ayahNumber: number;
      pageNumber: number;
      ayahText: string;
      note?: string;
    }): Promise<boolean> => {
      const id = sanitizeId(`s${item.surahNumber}_a${item.ayahNumber}`);
      const exists = bookmarks.some((b) => b.id === id);

      if (exists) {
        const next = bookmarks.filter((b) => b.id !== id);
        setBookmarks(next);
        if (user) {
          try {
            await deleteDoc(doc(db, 'users', user.uid, 'bookmarks', id));
          } catch (error) {
            handleFirestoreError(error, OperationType.DELETE, `users/${user.uid}/bookmarks/${id}`);
          }
        } else {
          localStorage.setItem('mishkat_guest_bookmarks', JSON.stringify(next));
        }
        return false;
      }

      const record: BookmarkRecord = {
        id,
        ownerId: user?.uid || 'guest',
        surahNumber: Math.max(1, Math.min(114, Math.round(item.surahNumber))),
        surahName: item.surahName.trim().slice(0, 80) || 'سورة',
        ayahNumber: Math.max(1, Math.min(286, Math.round(item.ayahNumber))),
        pageNumber: Math.max(1, Math.min(604, Math.round(item.pageNumber || 1))),
        ayahText: item.ayahText.trim().slice(0, 1500),
        note: (item.note || '').trim().slice(0, 500),
      };

      const next = [record, ...bookmarks];
      setBookmarks(next);

      if (user) {
        try {
          await setDoc(doc(db, 'users', user.uid, 'bookmarks', id), {
            ownerId: user.uid,
            surahNumber: record.surahNumber,
            surahName: record.surahName,
            ayahNumber: record.ayahNumber,
            pageNumber: record.pageNumber,
            ayahText: record.ayahText,
            note: record.note,
            createdAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `users/${user.uid}/bookmarks/${id}`);
        }
      } else {
        localStorage.setItem('mishkat_guest_bookmarks', JSON.stringify(next));
      }
      return true;
    },
    [bookmarks, user]
  );

  const removeBookmark = useCallback(
    async (bookmarkId: string) => {
      const next = bookmarks.filter((b) => b.id !== bookmarkId);
      setBookmarks(next);
      if (user) {
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'bookmarks', bookmarkId));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `users/${user.uid}/bookmarks/${bookmarkId}`);
        }
      } else {
        localStorage.setItem('mishkat_guest_bookmarks', JSON.stringify(next));
      }
    },
    [bookmarks, user]
  );

  const toggleLessonComplete = useCallback(
    async (lessonId: string, courseId: string) => {
      const cleanLessonId = sanitizeId(lessonId).slice(0, 64);
      const cleanCourseId = sanitizeId(courseId).slice(0, 64);
      const nextCompleted = !completedLessons[cleanLessonId];

      const nextMap = { ...completedLessons };
      if (nextCompleted) {
        nextMap[cleanLessonId] = true;
      } else {
        delete nextMap[cleanLessonId];
      }
      setCompletedLessons(nextMap);

      if (user) {
        const path = `users/${user.uid}/lessonProgress/${cleanLessonId}`;
        try {
          const ref = doc(db, 'users', user.uid, 'lessonProgress', cleanLessonId);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              completed: nextCompleted,
              note: String(snap.data().note || '').slice(0, 800),
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              lessonId: cleanLessonId,
              courseId: cleanCourseId,
              completed: nextCompleted,
              note: '',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      } else {
        localStorage.setItem('mishkat_guest_lessons', JSON.stringify(nextMap));
      }
    },
    [completedLessons, user]
  );

  const saveStudyNote = useCallback(
    async (note: {
      id?: string;
      title: string;
      content: string;
      category: StudyNoteRecord['category'];
      surahRef: string;
    }) => {
      const id = note.id ? sanitizeId(note.id) : sanitizeId(`note_${Date.now()}`);
      const cleanTitle = note.title.trim().slice(0, 120);
      const cleanContent = note.content.trim().slice(0, 4000);
      const cleanSurahRef = note.surahRef.trim().slice(0, 80);
      if (!cleanTitle || !cleanContent) return;

      const record: StudyNoteRecord = {
        id,
        ownerId: user?.uid || 'guest',
        title: cleanTitle,
        content: cleanContent,
        category: note.category,
        surahRef: cleanSurahRef,
      };

      const exists = notes.some((n) => n.id === id);
      const next = exists
        ? notes.map((n) => (n.id === id ? record : n))
        : [record, ...notes];
      setNotes(next);

      if (user) {
        const path = `users/${user.uid}/notes/${id}`;
        try {
          const ref = doc(db, 'users', user.uid, 'notes', id);
          if (exists) {
            await updateDoc(ref, {
              title: cleanTitle,
              content: cleanContent,
              category: note.category,
              surahRef: cleanSurahRef,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              title: cleanTitle,
              content: cleanContent,
              category: note.category,
              surahRef: cleanSurahRef,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      } else {
        localStorage.setItem('mishkat_guest_notes', JSON.stringify(next));
      }
    },
    [notes, user]
  );

  const deleteStudyNote = useCallback(
    async (noteId: string) => {
      const next = notes.filter((n) => n.id !== noteId);
      setNotes(next);
      if (user) {
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'notes', noteId));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `users/${user.uid}/notes/${noteId}`);
        }
      } else {
        localStorage.setItem('mishkat_guest_notes', JSON.stringify(next));
      }
    },
    [notes, user]
  );

  const toggleDailyHabit = useCallback(
    async (habitId: string) => {
      const todayKey = getTodayDateKey();
      const exists = todayHabits.includes(habitId);
      const next = exists
        ? todayHabits.filter((h) => h !== habitId)
        : [...todayHabits, habitId].slice(0, 25);
      setTodayHabits(next);

      if (user) {
        const path = `users/${user.uid}/habits/${todayKey}`;
        try {
          const ref = doc(db, 'users', user.uid, 'habits', todayKey);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              completedIds: next,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              dateKey: todayKey,
              completedIds: next,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      } else {
        localStorage.setItem(`mishkat_guest_habits_${todayKey}`, JSON.stringify(next));
      }
    },
    [todayHabits, user]
  );

  const isOwner = Boolean(
    user &&
      [
        user.email,
        profile?.email,
        ...(user.providerData || []).map((p) => p.email),
      ].some((e) => isOwnerEmail(e))
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        isOwner,
        authReady,
        signingIn,
        profile,
        bookmarks,
        completedLessons,
        notes,
        todayHabits,
        authError,
        signInWithGoogle,
        logOut,
        updateProfileFields,
        toggleBookmark,
        removeBookmark,
        toggleLessonComplete,
        saveStudyNote,
        deleteStudyNote,
        toggleDailyHabit,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
