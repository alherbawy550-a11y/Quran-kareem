export interface SurahSummary {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  numberOfAyahs: number;
  revelationType: 'Meccan' | 'Medinan';
}

export interface AyahItem {
  number: number;
  numberInSurah: number;
  text: string;
  juz: number;
  page: number;
  hizbQuarter: number;
  sajda?: boolean | object;
  tafsir?: string;
}

export type RiwayahId =
  | 'hafs'
  | 'warsh'
  | 'qaloon'
  | 'shouba'
  | 'bazzi'
  | 'qumbul'
  | 'doori_amr'
  | 'soosi'
  | 'khalaf'
  | 'khallad'
  | 'doori_kisai'
  | 'abuharith'
  | 'hisham'
  | 'dhakwan'
  | 'ruways'
  | 'rawh';

export interface SurahDetail {
  number: number;
  name: string;
  englishName: string;
  revelationType: 'Meccan' | 'Medinan';
  numberOfAyahs: number;
  ayahs: AyahItem[];
  riwayahId?: RiwayahId;
  riwayahLabel?: string;
}

export interface MushafPage {
  pageNumber: number;
  ayahs: (AyahItem & {
    surah: {
      number: number;
      name: string;
      revelationType: 'Meccan' | 'Medinan';
    };
  })[];
}

export interface Reciter {
  id: string;
  name: string;
  style: string;
  country: string;
  serverBase: string;
  description: string;
  isEgyptian?: boolean;
  riwayahTag?: 'murattal' | 'mujawwad' | 'muallim';
  riwayahId?: RiwayahId;
  riwayahName?: string;
  availableSurahs?: number[];
}

export interface LessonItem {
  id: string;
  courseId: string;
  courseTitle: string;
  order: number;
  title: string;
  durationLabel: string;
  level: string;
  reference: string;
  summary: string;
  paragraphs: string[];
  takeaways: string[];
}

export interface LibraryFileItem {
  id: string;
  title: string;
  category: 'تجويد' | 'أذكار' | 'ختمات' | 'تفسير' | 'صحة' | 'حديث' | 'سيرة' | 'رقائق' | 'مواسم';
  format: 'HTML للطباعة' | 'ملف نصي';
  pagesLabel: string;
  summary: string;
  author?: string;
  sections: { heading: string; body: string }[];
}

export interface PropheticDrinkItem {
  id: string;
  name: string;
  category: 'مشروب دافئ' | 'منقوع طبيعي' | 'غذاء ومشروب قرآني';
  reference: string;
  timing: string;
  summary: string;
  ingredients: string[];
  preparation: string[];
  note: string;
}

export interface HabitDefinition {
  id: string;
  title: string;
  subtitle: string;
  category: 'قرآن' | 'ذكر' | 'صحة';
}

export interface TasbeehPreset {
  id: string;
  title: string;
  arabicText: string;
  category: 'tasbeeh' | 'morning' | 'evening' | 'after_prayer' | 'custom';
  target: number;
  virtue: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  lastSurahNumber: number;
  lastAyahNumber: number;
  lastPageNumber: number;
  khatmaTargetDays: number;
  khatmaCompletedJuz: number[];
  fontSize: number;
  preferredReciterId: string;
}

export interface BookmarkRecord {
  id: string;
  ownerId: string;
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  pageNumber: number;
  ayahText: string;
  note: string;
}

export interface StudyNoteRecord {
  id: string;
  ownerId: string;
  title: string;
  content: string;
  category: 'tadabbur' | 'tajweed' | 'tafsir' | 'adhkar' | 'health';
  surahRef: string;
  updatedAtLabel?: string;
}

export interface TasbeehStateRecord {
  id: string;
  title: string;
  arabicText: string;
  category: 'tasbeeh' | 'morning' | 'evening' | 'after_prayer' | 'custom';
  target: number;
  count: number;
  totalCount: number;
  virtue?: string;
}

export interface CommunityPostRecord {
  id: string;
  authorId: string;
  authorName: string;
  title: string;
  content: string;
  category: 'tadabbur' | 'dua' | 'benefit' | 'wellness' | 'khatma';
  surahRef: string;
  visibility: 'public';
  createdAtMs: number;
}

export interface AnnouncementRecord {
  id: string;
  authorId: string;
  authorName: string;
  title: string;
  message: string;
  type: 'info' | 'reminder' | 'quran' | 'urgent';
  active: boolean;
  pinned: boolean;
  visibility: 'public';
  createdAtMs: number;
}

export interface VideoLessonItem {
  id: string;
  title: string;
  instructor: string;
  category:
    | 'egypt_recitations'
    | 'sleep'
    | 'tajweed'
    | 'tafsir'
    | 'seerah'
    | 'stories'
    | 'adhkar'
    | 'general';
  youtubeId: string;
  durationLabel: string;
  description: string;
  isDynamic?: boolean;
  sourceType?: 'youtube' | 'audio';
  audioUrl?: string;
  surahNumber?: number;
  reciterId?: string;
  revelationLabel?: 'مكية' | 'مدنية';
  ayahCount?: number;
}

export interface VideoRequestRecord {
  id: string;
  requesterId: string;
  requesterName: string;
  title: string;
  instructor: string;
  category: VideoLessonItem['category'];
  youtubeId: string;
  durationLabel: string;
  notes: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote: string;
  createdAtMs: number;
}

export interface BookResourceItem {
  id: string;
  title: string;
  author: string;
  category: 'mushaf' | 'tafsir' | 'hadith' | 'adhkar' | 'seerah' | 'tajweed';
  pagesLabel: string;
  summary: string;
  externalUrl: string;
  directFileId?: string;
  isDynamic?: boolean;
}

export interface QuranSearchResult {
  number: number;
  numberInSurah: number;
  text: string;
  surah: {
    number: number;
    name: string;
    englishName: string;
    revelationType: 'Meccan' | 'Medinan';
  };
}

export interface RadioStation {
  id: string;
  name: string;
  description: string;
  streamUrl: string;
}

export interface PrayerCity {
  id: string;
  nameAr: string;
  city: string;
  country: string;
  lat: number;
  lng: number;
  defaultMethod?: number;
}

export interface PrayerTimingsData {
  Fajr: string;
  Sunrise: string;
  Dhuhr: string;
  Asr: string;
  Maghrib: string;
  Isha: string;
  hijriDate: string;
  gregorianDate: string;
}

export interface AdhkarItem {
  id: string;
  category: 'morning' | 'evening' | 'after_prayer' | 'sleep' | 'wakeup';
  text: string;
  count: number;
  source: string;
}

export interface DailyVerseItem {
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  text: string;
  reflection: string;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export type SacredMonthId = 'rajab' | 'shaban' | 'ramadan';

export interface KhutbahSourceItem {
  type: 'quran' | 'hadith' | 'scholar';
  citation: string;
  reference: string;
  grade: string;
}

export interface KhutbahWebSource {
  title: string;
  url: string;
}

export type KhutbahQualityMode = 'fast' | 'scholarly' | 'verified';
export type KhutbahIntroPresetId = 'auto' | 'hajah' | 'seasons' | 'quranic' | 'spiritual' | 'custom';

export interface KhutbahAttachment {
  id: string;
  name: string;
  kind: 'image' | 'pdf' | 'text';
  mimeType: string;
  dataBase64?: string;
  textContent?: string;
  previewUrl?: string;
}

export interface KhutbahChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  attachmentNames?: string[];
  fromVoice?: boolean;
  didUpdateKhutbah?: boolean;
  createdAtMs: number;
}

export interface KhutbahDocument {
  id: string;
  title: string;
  subtitle: string;
  occasion: string;
  durationLabel: string;
  openingAyah?: {
    text: string;
    reference: string;
  };
  outline?: string[];
  openingPraise: string;
  firstKhutbah: string[];
  sittingPauseNote: string;
  secondKhutbah: string[];
  closingDua: string;
  companionDua?: string;
  sources: KhutbahSourceItem[];
  weakReportWarnings: string[];
  practicalActions: string[];
  deliveryTips?: string[];
  webSources?: KhutbahWebSource[];
  estimatedWords?: number;
  readingMinutes?: number;
  qualityMode?: KhutbahQualityMode;
  searchFallbackUsed?: boolean;
  status?: 'draft' | 'finalized';
  finalizedAtMs?: number;
  introPresetId?: KhutbahIntroPresetId;
  customIntroUsed?: boolean;
  createdAtMs: number;
  monthFocus?: SacredMonthId | 'general';
}

export interface HadithVerificationResult {
  inputText: string;
  verdict: 'صحيح' | 'حسن' | 'ضعيف' | 'موضوع / باطل' | 'قول مأثور / حكمة' | 'يحتاج مراجعة متخصصة';
  verdictLevel: 'authentic' | 'acceptable' | 'weak' | 'fabricated' | 'unknown';
  summary: string;
  reference: string;
  scholarsNotes: string;
  minbarAdvice: string;
  authenticAlternative?: string;
  webSources?: KhutbahWebSource[];
  searchFallbackUsed?: boolean;
}

export type AdminTab =
  | 'overview'
  | 'announcements'
  | 'videos'
  | 'video_requests'
  | 'books'
  | 'posts'
  | 'users'
  | 'domains';

export type ActiveTab =
  | 'home'
  | 'mushaf'
  | 'recitations'
  | 'seerah'
  | 'seasons'
  | 'khutbah'
  | 'lessons'
  | 'videos'
  | 'library'
  | 'wellness'
  | 'tasbeeh'
  | 'prayers'
  | 'community'
  | 'account'
  | 'admin';
