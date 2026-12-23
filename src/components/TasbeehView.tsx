import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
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
  CheckCircle2,
  Copy,
  Flame,
  Heart,
  Plus,
  RotateCcw,
  Search,
  Share2,
  Sparkles,
  Trash2,
  Vibrate,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ADHKAR_ITEMS, TASBEEH_PRESETS } from '../data/content';
import { NAMES_OF_ALLAH } from '../data/namesOfAllah';
import { TasbeehStateRecord } from '../types/app';
import { useAuth } from '../contexts/AuthContext';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import {
  SalawatReminderSettings,
  getTodayKey,
  loadSalawatSettings,
  saveSalawatSettings,
} from '../lib/prayerAlerts';
import { MishkatShareTarget } from '../lib/shareHelper';

interface TasbeehViewProps {
  onShare?: (target: MishkatShareTarget) => void;
}

const ADHKAR_CATS = [
  { id: 'morning', label: 'أذكار الصباح' },
  { id: 'evening', label: 'أذكار المساء' },
  { id: 'after_prayer', label: 'بعد الصلاة' },
  { id: 'sleep', label: 'النوم' },
  { id: 'wakeup', label: 'الاستيقاظ' },
] as const;

const STORAGE_KEY = 'mishkat_tasbeeh_v1';
const DAILY_STATS_KEY = 'mishkat_tasbeeh_daily_v2';
const TARGET_OPTIONS = [33, 99, 100, 1000, 0]; // 0 = مفتوح

interface DailyTasbeehStats {
  dateKey: string;
  todayCount: number;
  dailyGoal: number;
  streak: number;
  lastActiveDate: string;
}

function loadDailyStats(): DailyTasbeehStats {
  const today = getTodayKey();
  try {
    const raw = localStorage.getItem(DAILY_STATS_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<DailyTasbeehStats>;
      if (p.dateKey === today) {
        return {
          dateKey: today,
          todayCount: Math.max(0, Number(p.todayCount || 0)),
          dailyGoal: Math.max(33, Number(p.dailyGoal || 300)),
          streak: Math.max(0, Number(p.streak || 0)),
          lastActiveDate: String(p.lastActiveDate || ''),
        };
      }
      // Compute whether yesterday was active for streak
      const y = new Date();
      y.setDate(y.getDate() - 1);
      const yesterday = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
      return {
        dateKey: today,
        todayCount: 0,
        dailyGoal: Math.max(33, Number(p.dailyGoal || 300)),
        streak: p.lastActiveDate === yesterday ? Math.max(0, Number(p.streak || 0)) : 0,
        lastActiveDate: String(p.lastActiveDate || ''),
      };
    }
  } catch {
    // ignore
  }
  return { dateKey: today, todayCount: 0, dailyGoal: 300, streak: 0, lastActiveDate: '' };
}

function buildInitialCounters(): TasbeehStateRecord[] {
  return TASBEEH_PRESETS.map((p) => ({
    id: p.id,
    title: p.title,
    arabicText: p.arabicText,
    category: p.category,
    target: p.target,
    count: 0,
    totalCount: 0,
    virtue: p.virtue,
  }));
}

export const TasbeehView: React.FC<TasbeehViewProps> = ({ onShare }) => {
  const { user } = useAuth();
  const [viewMode, setViewMode] = useState<'tasbeeh' | 'adhkar' | 'names'>('tasbeeh');
  const [nameQuery, setNameQuery] = useState('');
  const [adhkarCategory, setAdhkarCategory] =
    useState<(typeof ADHKAR_CATS)[number]['id']>('morning');
  const [adhkarCounts, setAdhkarCounts] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    ADHKAR_ITEMS.forEach((item) => {
      initial[item.id] = item.count;
    });
    return initial;
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [counters, setCounters] = useState<TasbeehStateRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as TasbeehStateRecord[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return buildInitialCounters();
  });

  const [dailyStats, setDailyStats] = useState<DailyTasbeehStats>(loadDailyStats);
  const [salawat, setSalawat] = useState<SalawatReminderSettings>(loadSalawatSettings);
  const [selectedId, setSelectedId] = useState<string>(counters[0]?.id || 'subhanallah');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mishkat_tasbeeh_sound') !== 'off';
    } catch {
      return true;
    }
  });
  const [hapticsEnabled, setHapticsEnabled] = useState<boolean>(true);
  const [autoAdvance, setAutoAdvance] = useState<boolean>(true);
  const [rippling, setRippling] = useState(false);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customText, setCustomText] = useState('');
  const [customTarget, setCustomTarget] = useState(33);
  const [roundNotice, setRoundNotice] = useState<string | null>(null);

  const syncTimerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const selected = counters.find((c) => c.id === selectedId) || counters[0];

  // Keep Salawat shortcut synced
  useEffect(() => {
    const onSalawatUpdate = () => setSalawat(loadSalawatSettings());
    window.addEventListener('mishkat-salawat-updated', onSalawatUpdate);
    return () => window.removeEventListener('mishkat-salawat-updated', onSalawatUpdate);
  }, []);

  // Load counters from Firestore when signed in
  useEffect(() => {
    if (!user) return;
    const uid = user.uid;
    const q = query(
      collection(db, 'users', uid, 'tasbeehCounters'),
      where('ownerId', '==', uid),
      limit(50)
    );
    getDocs(q)
      .then((snap) => {
        if (snap.empty) return;
        const remoteMap = new Map<string, TasbeehStateRecord>();
        snap.docs.forEach((s) => {
          const d = s.data();
          remoteMap.set(s.id, {
            id: s.id,
            title: String(d.title),
            arabicText: String(d.arabicText),
            category: d.category as TasbeehStateRecord['category'],
            target: Number(d.target || 33),
            count: Number(d.count || 0),
            totalCount: Number(d.totalCount || 0),
          });
        });

        setCounters((prev) => {
          const merged = prev.map((item) => {
            const remote = remoteMap.get(item.id);
            if (!remote) return item;
            remoteMap.delete(item.id);
            return { ...item, ...remote };
          });
          remoteMap.forEach((customItem) => merged.push(customItem));
          return merged;
        });
      })
      .catch((error) => {
        handleFirestoreError(error, OperationType.LIST, `users/${uid}/tasbeehCounters`);
      });
  }, [user]);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(counters));
    } catch {
      // ignore storage errors
    }
  }, [counters]);

  useEffect(() => {
    try {
      localStorage.setItem(DAILY_STATS_KEY, JSON.stringify(dailyStats));
    } catch {
      // ignore
    }
  }, [dailyStats]);

  useEffect(() => {
    try {
      localStorage.setItem('mishkat_tasbeeh_sound', soundEnabled ? 'on' : 'off');
    } catch {
      // ignore
    }
  }, [soundEnabled]);

  const flushToFirestore = useCallback(
    async (record: TasbeehStateRecord) => {
      if (!user) return;
      const uid = user.uid;
      const id = record.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
      const path = `users/${uid}/tasbeehCounters/${id}`;
      try {
        const ref = doc(db, 'users', uid, 'tasbeehCounters', id);
        const snap = await getDoc(ref);
        if (snap.exists()) {
          await updateDoc(ref, {
            title: record.title.slice(0, 80),
            arabicText: record.arabicText.slice(0, 400),
            target: Math.max(0, Math.min(10000, Math.round(record.target))),
            count: Math.max(0, Math.min(100000, Math.round(record.count))),
            totalCount: Math.max(0, Math.min(10000000, Math.round(record.totalCount))),
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            ownerId: uid,
            title: record.title.slice(0, 80),
            arabicText: record.arabicText.slice(0, 400),
            category: record.category,
            target: Math.max(0, Math.min(10000, Math.round(record.target))),
            count: Math.max(0, Math.min(100000, Math.round(record.count))),
            totalCount: Math.max(0, Math.min(10000000, Math.round(record.totalCount))),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    [user]
  );

  const scheduleSync = useCallback(
    (updated: TasbeehStateRecord) => {
      if (!user) return;
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = window.setTimeout(() => {
        void flushToFirestore(updated);
      }, 1500);
    },
    [user, flushToFirestore]
  );

  useEffect(() => {
    return () => {
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    };
  }, []);

  // Pleasant tactile wood-bead click sound
  const playBeadClick = useCallback(
    (isRoundComplete = false) => {
      if (!soundEnabled) return;
      try {
        if (!audioCtxRef.current) {
          audioCtxRef.current = new window.AudioContext();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') void ctx.resume();

        if (isRoundComplete) {
          [523.25, 659.25, 783.99].forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.09);
            gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.09);
            gain.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + i * 0.09 + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.09 + 0.35);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(ctx.currentTime + i * 0.09);
            osc.stop(ctx.currentTime + i * 0.09 + 0.4);
          });
          return;
        }

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(420, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(160, ctx.currentTime + 0.045);
        gain.gain.setValueAtTime(0.075, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.055);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.06);
      } catch {
        // ignore Web Audio blocks
      }
    },
    [soundEnabled]
  );

  const handleIncrement = useCallback(() => {
    if (!selected) return;
    const isTargetHit = selected.target > 0 && selected.count + 1 === selected.target;
    playBeadClick(isTargetHit);

    if (hapticsEnabled) {
      try {
        navigator.vibrate?.(isTargetHit ? [40, 40, 70] : 16);
      } catch {
        // ignore
      }
    }

    setRippling(true);
    window.setTimeout(() => setRippling(false), 380);

    // Update daily stats & streak
    setDailyStats((prev) => {
      const today = getTodayKey();
      const isFirstToday = prev.lastActiveDate !== today;
      return {
        ...prev,
        dateKey: today,
        todayCount: prev.todayCount + 1,
        streak: isFirstToday ? prev.streak + 1 : Math.max(1, prev.streak),
        lastActiveDate: today,
      };
    });

    setCounters((prev) => {
      const next = prev.map((c) => {
        if (c.id !== selected.id) return c;
        const nextCount = c.count + 1;
        const nextTotal = c.totalCount + 1;
        const updated = { ...c, count: nextCount, totalCount: nextTotal };
        scheduleSync(updated);
        return updated;
      });
      return next;
    });

    if (isTargetHit) {
      const idx = counters.findIndex((c) => c.id === selected.id);
      const nextItem =
        autoAdvance && idx >= 0 && idx < counters.length - 1 ? counters[idx + 1] : null;
      setRoundNotice(
        nextItem
          ? `تقبّل الله! أتممت ${selected.target} من «${selected.title}» — الانتقال إلى «${nextItem.title}»`
          : `تقبّل الله! أتممت ${selected.target} من «${selected.title}»`
      );
      window.setTimeout(() => setRoundNotice(null), 3200);
      if (nextItem) {
        window.setTimeout(() => setSelectedId(nextItem.id), 650);
      }
    }
  }, [autoAdvance, counters, hapticsEnabled, playBeadClick, scheduleSync, selected]);

  // Keyboard shortcut: Space / Enter increments when in Tasbeeh mode (not typing in input)
  useEffect(() => {
    if (viewMode !== 'tasbeeh') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        handleIncrement();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleIncrement, viewMode]);

  const handleResetCurrent = () => {
    if (!selected) return;
    setCounters((prev) =>
      prev.map((c) => {
        if (c.id !== selected.id) return c;
        const updated = { ...c, count: 0 };
        scheduleSync(updated);
        return updated;
      })
    );
  };

  const handleChangeTarget = (targetVal: number) => {
    if (!selected) return;
    setCounters((prev) =>
      prev.map((c) => {
        if (c.id !== selected.id) return c;
        const updated = { ...c, target: targetVal };
        scheduleSync(updated);
        return updated;
      })
    );
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const title = customTitle.trim().slice(0, 80);
    const arabicText = customText.trim().slice(0, 400);
    if (!title || !arabicText) return;
    const id = `custom_${Date.now()}`;
    const newItem: TasbeehStateRecord = {
      id,
      title,
      arabicText,
      category: 'custom',
      target: Math.max(0, Math.min(10000, Math.round(customTarget || 33))),
      count: 0,
      totalCount: 0,
    };
    setCounters((prev) => [...prev, newItem]);
    setSelectedId(id);
    setCustomTitle('');
    setCustomText('');
    setCustomTarget(33);
    setShowCustomForm(false);
    void flushToFirestore(newItem);
  };

  const handleDeleteCustom = (id: string) => {
    setCounters((prev) => {
      const next = prev.filter((c) => c.id !== id);
      if (selectedId === id && next[0]) setSelectedId(next[0].id);
      return next;
    });
  };

  const toggleQuickSalawat = () => {
    const next = { ...salawat, enabled: !salawat.enabled };
    setSalawat(next);
    saveSalawatSettings(next);
  };

  const grandTotal = useMemo(
    () => counters.reduce((acc, c) => acc + c.totalCount, 0),
    [counters]
  );
  const completedRounds =
    selected && selected.target > 0 ? Math.floor(selected.totalCount / selected.target) : 0;
  const displayCount =
    selected && selected.target > 0 && selected.count > selected.target
      ? selected.count % selected.target || selected.target
      : selected?.count || 0;
  const progressRatio =
    selected && selected.target > 0
      ? Math.min(1, displayCount / Math.max(1, selected.target))
      : 0.25;
  const dailyPct = Math.min(100, Math.round((dailyStats.todayCount / Math.max(1, dailyStats.dailyGoal)) * 100));

  const radius = 112;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progressRatio);

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-10 pb-28 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5DFD3] dark:border-[#28362F] pb-6">
        <div>
          <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] mb-1">
            ألا بذكر الله تطمئن القلوب
          </p>
          <h1 className="font-serif-ar text-3xl sm:text-4xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
            السبحة الذكية وحصن المسلم
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center p-1 rounded-lg bg-[#F3EFE6] dark:bg-[#1C2722]">
            <button
              type="button"
              onClick={() => setViewMode('tasbeeh')}
              className={`px-4 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'tasbeeh'
                  ? 'bg-white dark:bg-[#144535] text-[#1B1E1C] dark:text-white shadow-sm'
                  : 'text-[#5C615B] dark:text-[#A9B1A9]'
              }`}
            >
              السبحة الحرة
            </button>
            <button
              type="button"
              onClick={() => setViewMode('adhkar')}
              className={`px-4 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'adhkar'
                  ? 'bg-white dark:bg-[#144535] text-[#1B1E1C] dark:text-white shadow-sm'
                  : 'text-[#5C615B] dark:text-[#A9B1A9]'
              }`}
            >
              الأذكار اليومية
            </button>
            <button
              type="button"
              onClick={() => setViewMode('names')}
              className={`px-4 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'names'
                  ? 'bg-white dark:bg-[#144535] text-[#1B1E1C] dark:text-white shadow-sm'
                  : 'text-[#5C615B] dark:text-[#A9B1A9]'
              }`}
            >
              أسماء الله (99)
            </button>
          </div>
        </div>
      </div>

      {/* Daily Progress & Streak Strip (Tasbeeh mode) */}
      {viewMode === 'tasbeeh' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-[#E5DFD3] dark:border-[#28362F] bg-[#FEFDF9] dark:bg-[#17211C] p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-[#5C615B] dark:text-[#A9B1A9]">
              <span>تسبيحات اليوم</span>
              <span className="tabular-nums font-semibold text-[#144535] dark:text-[#E4C98B]">
                {dailyPct}%
              </span>
            </div>
            <p className="text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] tabular-nums">
              {dailyStats.todayCount.toLocaleString('ar-EG')}{' '}
              <span className="text-xs font-normal text-[#5C615B] dark:text-[#A9B1A9]">
                / {dailyStats.dailyGoal.toLocaleString('ar-EG')}
              </span>
            </p>
            <div className="h-1.5 rounded-full bg-[#EFEAE0] dark:bg-[#23312A] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#144535] dark:bg-[#C9A45C] transition-all duration-300"
                style={{ width: `${dailyPct}%` }}
              />
            </div>
          </div>

          <div className="rounded-xl border border-[#E5DFD3] dark:border-[#28362F] bg-[#FEFDF9] dark:bg-[#17211C] p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">أيام المداومة</p>
              <p className="text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] tabular-nums mt-1">
                {dailyStats.streak.toLocaleString('ar-EG')}{' '}
                <span className="text-xs font-normal text-[#5C615B] dark:text-[#A9B1A9]">يوم</span>
              </p>
            </div>
            <Flame className="w-6 h-6 text-[#C9A45C]" />
          </div>

          <div className="rounded-xl border border-[#E5DFD3] dark:border-[#28362F] bg-[#FEFDF9] dark:bg-[#17211C] p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">الإجمالي التراكمي</p>
              <p className="text-2xl font-bold text-[#144535] dark:text-[#E4C98B] tabular-nums mt-1">
                {grandTotal.toLocaleString('ar-EG')}
              </p>
            </div>
            <Sparkles className="w-6 h-6 text-[#144535] dark:text-[#C9A45C]" />
          </div>

          <button
            type="button"
            onClick={toggleQuickSalawat}
            className={`rounded-xl border p-4 text-right flex items-center justify-between transition-colors ${
              salawat.enabled
                ? 'border-[#144535] bg-[#144535] text-white dark:border-[#C9A45C] dark:bg-[#1F3A2F]'
                : 'border-[#C9A45C]/60 bg-[#FEFDF9] dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#F2EFE9] hover:bg-[#C9A45C]/10'
            }`}
          >
            <div>
              <p className={`text-xs ${salawat.enabled ? 'text-white/80' : 'text-[#8A6A2F] dark:text-[#C9A45C]'}`}>
                تذكير صلِّ على النبي ﷺ
              </p>
              <p className="text-sm font-bold mt-1">
                {salawat.enabled ? `مفعّل كل ${salawat.intervalMinutes} د` : 'اضغط للتفعيل'}
              </p>
            </div>
            <Heart className={`w-6 h-6 ${salawat.enabled ? 'text-[#E4C98B] fill-current' : 'text-[#C9A45C]'}`} />
          </button>
        </div>
      )}

      {viewMode === 'names' ? (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-sm text-[#5C615B] dark:text-[#A9B1A9]">
              ﴿وَلِلَّهِ الْأَسْمَاءُ الْحُسْنَىٰ فَادْعُوهُ بِهَا﴾ — تصفّح الأسماء ومعانيها الميسرة.
            </p>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-[#5C615B] dark:text-[#A9B1A9] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={nameQuery}
                onChange={(e) => setNameQuery(e.target.value)}
                placeholder="ابحث عن اسم أو معنى..."
                className="w-full pr-9 pl-3 py-2 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#F2EFE9]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {NAMES_OF_ALLAH.filter((item) => {
              const q = nameQuery.trim();
              if (!q) return true;
              const plainName = item.name.replace(/[\u064B-\u065F]/g, '');
              return (
                item.name.includes(q) ||
                plainName.includes(q) ||
                item.meaning.includes(q) ||
                String(item.number) === q
              );
            }).map((item) => (
              <article
                key={item.number}
                className="border border-[#E5DFD3] dark:border-[#28362F] rounded-xl bg-[#FEFDF9] dark:bg-[#17211C] p-5 flex flex-col gap-2"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="font-quran text-3xl text-[#144535] dark:text-[#C9A45C] leading-relaxed">
                    {item.name}
                  </h2>
                  <span className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] tabular-nums shrink-0">
                    {item.number}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#5C615B] dark:text-[#A9B1A9]">
                  {item.meaning}
                </p>
              </article>
            ))}
          </div>
        </div>
      ) : viewMode === 'adhkar' ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-lg bg-[#F3EFE6] dark:bg-[#1C2722] w-fit">
            {ADHKAR_CATS.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setAdhkarCategory(cat.id)}
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  adhkarCategory === cat.id
                    ? 'bg-white dark:bg-[#144535] text-[#1B1E1C] dark:text-white shadow-sm'
                    : 'text-[#5C615B] dark:text-[#A9B1A9]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            {ADHKAR_ITEMS.filter((item) => item.category === adhkarCategory).map((item) => {
              const remaining = adhkarCounts[item.id] ?? item.count;
              const finished = remaining === 0;
              return (
                <article
                  key={item.id}
                  className={`border rounded-2xl p-6 transition-colors ${
                    finished
                      ? 'border-[#144535]/40 bg-[#144535]/5 dark:border-[#2E7D63]/50 dark:bg-[#2E7D63]/15'
                      : 'border-[#E5DFD3] dark:border-[#28362F] bg-[#FEFDF9] dark:bg-[#17211C]'
                  }`}
                >
                  <p className="font-quran text-xl sm:text-2xl leading-[2.25] text-[#1B1E1C] dark:text-[#F2EFE9] mb-3">
                    {item.text}
                  </p>
                  <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] mb-5">{item.source}</p>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E5DFD3]/70 dark:border-[#28362F]/70">
                    <button
                      type="button"
                      disabled={finished}
                      onClick={() => {
                        playBeadClick(remaining === 1);
                        if (hapticsEnabled) navigator.vibrate?.(16);
                        setAdhkarCounts((prev) => ({
                          ...prev,
                          [item.id]: Math.max(0, (prev[item.id] ?? item.count) - 1),
                        }));
                      }}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold transition-colors tabular-nums bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white"
                    >
                      {finished ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          اكتمل بحمد الله
                        </>
                      ) : (
                        <>اضغط للعد · المتبقي {remaining} من {item.count}</>
                      )}
                    </button>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setAdhkarCounts((prev) => ({ ...prev, [item.id]: item.count }))
                        }
                        className="inline-flex items-center gap-1 text-xs text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#1B1E1C] dark:hover:text-[#F2EFE9]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        إعادة
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(item.text).catch(() => {});
                          setCopiedId(item.id);
                          setTimeout(() => setCopiedId(null), 1500);
                        }}
                        className="inline-flex items-center gap-1 text-xs text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#144535] dark:hover:text-[#C9A45C]"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        {copiedId === item.id ? 'تم النسخ' : 'نسخ'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Main Counter Stage */}
          <section className="lg:col-span-7 border border-[#E5DFD3] dark:border-[#28362F] rounded-2xl bg-[#FEFDF9] dark:bg-[#17211C] p-6 sm:p-10 flex flex-col items-center text-center space-y-5">
            <div className="space-y-2">
              <p className="font-quran text-2xl sm:text-3xl text-[#1B1E1C] dark:text-[#F2EFE9] leading-[2.2] min-h-[72px] flex items-center justify-center max-w-lg">
                {selected?.arabicText}
              </p>
              {selected?.virtue && (
                <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] max-w-md mx-auto">
                  {selected.virtue}
                </p>
              )}
            </div>

            {/* Target Chips */}
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <span className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9] ml-1">الهدف:</span>
              {TARGET_OPTIONS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => handleChangeTarget(t)}
                  className={`px-3 py-1 rounded-full text-xs font-medium tabular-nums border transition-colors ${
                    (selected?.target || 0) === t
                      ? 'bg-[#144535] border-[#144535] text-white dark:bg-[#C9A45C] dark:border-[#C9A45C] dark:text-[#101714]'
                      : 'border-[#E5DFD3] dark:border-[#28362F] text-[#5C615B] dark:text-[#A9B1A9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]'
                  }`}
                >
                  {t === 0 ? 'مفتوح ∞' : t}
                </button>
              ))}
            </div>

            {/* Circular Tactile Counter */}
            <div className="relative flex items-center justify-center my-1">
              {rippling && (
                <span
                  aria-hidden="true"
                  className="absolute w-60 h-60 rounded-full border-2 border-[#C9A45C]/55 animate-ripple-ring pointer-events-none"
                />
              )}
              <svg className="w-64 h-64 -rotate-90" viewBox="0 0 256 256" aria-hidden="true">
                <circle
                  cx="128"
                  cy="128"
                  r={radius}
                  fill="none"
                  stroke="var(--line)"
                  strokeWidth="9"
                />
                <circle
                  cx="128"
                  cy="128"
                  r={radius}
                  fill="none"
                  stroke="#C9A45C"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className="transition-[stroke-dashoffset] duration-150"
                />
              </svg>
              <button
                type="button"
                onClick={handleIncrement}
                aria-label={`تسبيح ${selected?.title || ''}`}
                className="absolute w-48 h-48 rounded-full bg-gradient-to-b from-[#17513E] to-[#0F3629] hover:from-[#1B5C47] hover:to-[#124031] active:scale-[0.95] dark:from-[#2E7D63] dark:to-[#1E5946] text-white flex flex-col items-center justify-center transition-transform duration-100 shadow-[0_14px_34px_-12px_rgba(20,69,53,0.65)] border-2 border-[#C9A45C]/40 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#C9A45C]/60 select-none"
              >
                <span className="text-5xl font-bold tabular-nums leading-none">
                  {selected?.count || 0}
                </span>
                <span className="text-xs text-[#F4DDA8] mt-2 tabular-nums">
                  {selected && selected.target > 0 ? `من ${selected.target}` : 'عدّ مفتوح'}
                </span>
                <span className="text-[11px] text-white/70 mt-2">
                  اضغط أو مسافة للعد
                </span>
              </button>
            </div>

            {roundNotice && (
              <p className="text-sm font-medium text-[#144535] dark:text-[#E4C98B] bg-[#144535]/10 dark:bg-[#C9A45C]/15 px-4 py-2 rounded-xl">
                {roundNotice}
              </p>
            )}

            {/* Utility Row */}
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={handleResetCurrent}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] text-xs font-medium text-[#1B1E1C] dark:text-[#F2EFE9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                تصفير الدورة
              </button>
              <button
                type="button"
                onClick={() => setSoundEnabled((s) => !s)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors ${
                  soundEnabled
                    ? 'border-[#144535] bg-[#144535]/10 text-[#144535] dark:border-[#C9A45C] dark:text-[#E4C98B]'
                    : 'border-[#D8D0C1] dark:border-[#2F4038] text-[#5C615B] dark:text-[#A9B1A9]'
                }`}
              >
                {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                {soundEnabled ? 'صوت الخرز' : 'صامت'}
              </button>
              <button
                type="button"
                onClick={() => setHapticsEnabled((h) => !h)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors ${
                  hapticsEnabled
                    ? 'border-[#144535] bg-[#144535]/10 text-[#144535] dark:border-[#C9A45C] dark:text-[#E4C98B]'
                    : 'border-[#D8D0C1] dark:border-[#2F4038] text-[#5C615B] dark:text-[#A9B1A9]'
                }`}
              >
                <Vibrate className="w-3.5 h-3.5" />
                اهتزاز
              </button>
              <button
                type="button"
                onClick={() => setAutoAdvance((a) => !a)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors ${
                  autoAdvance
                    ? 'border-[#144535] bg-[#144535]/10 text-[#144535] dark:border-[#C9A45C] dark:text-[#E4C98B]'
                    : 'border-[#D8D0C1] dark:border-[#2F4038] text-[#5C615B] dark:text-[#A9B1A9]'
                }`}
              >
                انتقال تلقائي
              </button>
              {onShare && selected && (
                <button
                  type="button"
                  onClick={() =>
                    onShare({
                      kind: 'site',
                      tab: 'tasbeeh',
                      title: selected.arabicText,
                      subtitle: `سبحة مشكاة — ${selected.title}`,
                      description: selected.virtue || 'ألا بذكر الله تطمئن القلوب.',
                      badge: 'ذكر وتذكير من منصة مشكاة',
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#C9A45C]/60 text-[#7A5C24] dark:text-[#E4C98B] text-xs font-medium"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  مشاركة الذكر
                </button>
              )}
            </div>

            <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] tabular-nums">
              مجموع «{selected?.title}»: {selected?.totalCount || 0} · الجولات المكتملة: {completedRounds} ·{' '}
              {user ? 'مزامنة سحابية تلقائية' : 'محفوظ على جهازك'}
            </p>
          </section>

          {/* Presets & Custom Dhikr */}
          <aside className="lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif-ar text-xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
                الأذكار والتسابيح
              </h2>
              <button
                type="button"
                onClick={() => setShowCustomForm((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#144535] dark:text-[#C9A45C] hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                ذكر مخصص
              </button>
            </div>

            {showCustomForm && (
              <form
                onSubmit={handleAddCustom}
                className="border border-[#E5DFD3] dark:border-[#28362F] rounded-xl bg-white dark:bg-[#17211C] p-4 space-y-3"
              >
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="عنوان مختصر للذكر"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
                />
                <input
                  type="text"
                  required
                  maxLength={400}
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  placeholder="نص الذكر الكامل"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
                />
                <div className="flex items-center gap-3">
                  <label className="text-xs text-[#5C615B] dark:text-[#A9B1A9] shrink-0">
                    الهدف:
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={10000}
                    value={customTarget}
                    onChange={(e) => setCustomTarget(Number(e.target.value))}
                    className="w-24 px-3 py-1.5 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9] tabular-nums"
                  />
                  <button
                    type="submit"
                    className="mr-auto px-4 py-1.5 rounded-lg bg-[#144535] text-white text-xs font-medium"
                  >
                    إضافة
                  </button>
                </div>
              </form>
            )}

            <div className="divide-y divide-[#E5DFD3] dark:divide-[#28362F] border border-[#E5DFD3] dark:border-[#28362F] rounded-xl bg-white dark:bg-[#17211C] overflow-hidden">
              {counters.map((item) => {
                const active = item.id === selected?.id;
                const isCustom = item.id.startsWith('custom_');
                return (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between gap-2 px-4 py-3.5 transition-colors ${
                      active
                        ? 'bg-[#144535]/10 dark:bg-[#2E7D63]/25'
                        : 'hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className="flex-1 min-w-0 text-right"
                    >
                      <div className="text-sm font-semibold text-[#1B1E1C] dark:text-[#F2EFE9] truncate">
                        {item.title}
                      </div>
                      <div className="text-xs text-[#5C615B] dark:text-[#A9B1A9] tabular-nums">
                        {item.target > 0 ? `الهدف ${item.target}` : 'مفتوح'} · الإجمالي {item.totalCount}
                      </div>
                    </button>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm font-bold text-[#144535] dark:text-[#C9A45C] tabular-nums">
                        {item.count}
                      </span>
                      {isCustom && (
                        <button
                          type="button"
                          onClick={() => handleDeleteCustom(item.id)}
                          aria-label={`حذف ${item.title}`}
                          className="p-1 text-[#8C908B] hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
