import React, { useCallback, useEffect, useState } from 'react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { Megaphone, X } from 'lucide-react';
import { db } from '../lib/firebase';
import { AnnouncementRecord } from '../types/app';

const DISMISSED_KEY = 'mishkat_dismissed_ann_v1';
const SEEN_KEY = 'mishkat_seen_ann_v1';

interface GlobalAnnouncementsBannerProps {
  onNotify?: (message: string) => void;
}

export const GlobalAnnouncementsBanner: React.FC<GlobalAnnouncementsBannerProps> = ({
  onNotify,
}) => {
  const [activeItem, setActiveItem] = useState<AnnouncementRecord | null>(null);
  const [dismissedIds, setDismissedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(DISMISSED_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const fetchAnnouncements = useCallback(async () => {
    try {
      const snap = await getDocs(
        query(collection(db, 'announcements'), where('visibility', '==', 'public'), limit(20))
      );
      const list: AnnouncementRecord[] = snap.docs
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
        .filter((a) => a.active)
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAtMs - a.createdAtMs);

      const firstVisible = list.find((a) => !dismissedIds.includes(a.id)) || null;
      setActiveItem(firstVisible);

      // Push browser notification once for the newest active announcement
      const newest = list[0];
      if (newest && onNotify) {
        try {
          const seenRaw = localStorage.getItem(SEEN_KEY);
          const seen = seenRaw ? (JSON.parse(seenRaw) as string[]) : [];
          if (!seen.includes(newest.id)) {
            localStorage.setItem(SEEN_KEY, JSON.stringify([...seen, newest.id].slice(-30)));
            onNotify(`${newest.title}: ${newest.message}`);
          }
        } catch {
          // ignore storage errors
        }
      }
    } catch {
      // Quietly fail if offline or rules not yet deployed
    }
  }, [dismissedIds, onNotify]);

  useEffect(() => {
    void fetchAnnouncements();
    const handler = () => void fetchAnnouncements();
    window.addEventListener('mishkat-announcements-updated', handler);
    return () => window.removeEventListener('mishkat-announcements-updated', handler);
  }, [fetchAnnouncements]);

  if (!activeItem) return null;

  const dismiss = () => {
    const next = [...dismissedIds, activeItem.id].slice(-30);
    setDismissedIds(next);
    setActiveItem(null);
    try {
      localStorage.setItem(DISMISSED_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  return (
    <div
      role="status"
      className={`border-b border-[#E5DFD3] dark:border-[#28362F] px-5 sm:px-8 py-2.5 text-xs ${
        activeItem.type === 'urgent'
          ? 'bg-[#8A6A2F]/15 text-[#4B3814] dark:bg-[#C9A45C]/15 dark:text-[#F6DFB0]'
          : 'bg-[#144535]/8 text-[#144535] dark:bg-[#2E7D63]/18 dark:text-[#D5EDE4]'
      }`}
    >
      <div className="max-w-7xl mx-auto flex items-start sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-2 min-w-0">
          <Megaphone className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" />
          <p className="leading-relaxed">
            <strong className="font-semibold">{activeItem.title}</strong>
            {' · '}
            <span>{activeItem.message}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="إخفاء الإشعار"
          className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
