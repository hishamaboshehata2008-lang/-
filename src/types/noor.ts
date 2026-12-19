export type AppSectionId =
  | 'home'
  | 'quran'
  | 'audio'
  | 'tafsir'
  | 'prayer'
  | 'qibla'
  | 'adhkar'
  | 'tasbeeh'
  | 'wird'
  | 'khatmah'
  | 'daily-verse'
  | 'favorites'
  | 'account'
  | 'settings';

export interface AyahItem {
  n: number; // Global ayah number (1..6236)
  i: number; // Number in surah (1..N)
  t: string; // Authentic Uthmani Arabic text with full tashkeel
  j: number; // Juz number (1..30)
  p: number; // Madani Mushaf page (1..604)
  h: number; // Hizb quarter
  s?: boolean; // Sajdah tilawah marker
}

export interface SurahItem {
  n: number; // 1..114
  name: string; // Arabic name e.g. سُورَةُ ٱلْفَاتِحَةِ
  en: string;
  type: 'Meccan' | 'Medinan';
  ayahs: AyahItem[];
}

export interface MuyassarSurah {
  n: number;
  ayahs: string[];
}

export interface Reciter {
  id: string;
  name: string;
  style: string;
  country: string;
  getSurahUrl: (surahNumber: number) => string;
  getAyahUrl?: (surahNumber: number, ayahInSurah: number, globalAyahNumber: number) => string;
}

export interface DhikrItem {
  id: string;
  text: string;
  count: number;
  source: string;
  benefit?: string;
}

export interface DhikrCategory {
  id: string;
  title: string;
  subtitle: string;
  items: DhikrItem[];
}

export interface BookmarkItem {
  id: string; // e.g. "2:255"
  surahNumber: number;
  ayahNumber: number;
  surahName: string;
  text: string;
  createdAt: number;
}

export interface LastReadPosition {
  surahNumber: number;
  ayahNumber: number;
  surahName: string;
  page: number;
  updatedAt: number;
}

export interface LastAudioPosition {
  reciterId: string;
  surahNumber: number;
  currentTime: number;
  updatedAt: number;
}

export interface TasbeehLog {
  date: string; // YYYY-MM-DD
  count: number;
}

export interface TasbeehState {
  selectedPhraseId: string;
  customPhrase: string;
  target: 33 | 99 | 1000 | 0;
  currentCount: number;
  totalAllTime: number;
  soundEnabled: boolean;
  hapticEnabled: boolean;
  dailyLogs: TasbeehLog[];
}

export interface WirdDayRecord {
  date: string; // YYYY-MM-DD
  pagesRead: number;
  pageGoal: number;
  adhkarMorningDone: boolean;
  adhkarEveningDone: boolean;
  tasbeehCount: number;
}

export interface WirdState {
  dailyPageGoal: number;
  today: WirdDayRecord;
  history: WirdDayRecord[];
}

export type CalculationMethodId =
  | 'UmmAlQura'
  | 'MuslimWorldLeague'
  | 'Egyptian'
  | 'Karachi'
  | 'NorthAmerica'
  | 'Dubai'
  | 'Kuwait'
  | 'Qatar';

export type AsrMadhabId = 'Shafi' | 'Hanafi';

export type PrayerNameKey = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export interface PrayerSettings {
  latitude: number | null;
  longitude: number | null;
  cityName: string | null;
  locationSource: 'gps' | 'manual' | null;
  method: CalculationMethodId;
  madhab: AsrMadhabId;
  notificationsEnabled: boolean;
  adhanAudioEnabled: boolean;
  prayerMatScanEnabled?: boolean;
  perPrayerAlerts: Record<PrayerNameKey, boolean>;
}

export interface ReminderSettings {
  morningAdhkar: boolean;
  morningTime: string; // HH:mm
  eveningAdhkar: boolean;
  eveningTime: string;
  dailyWird: boolean;
  wirdTime: string;
  dailyVerse: boolean;
  verseTime: string;
  lockScreenVerseEnabled: boolean;
  lockScreenVerseTime: string;
}

export interface AppSettings {
  theme: 'dark' | 'light';
  quranFontSize: number; // px, 22..42
  mushafNightMode: boolean;
  defaultReciterId: string;
  welcomeSoundEnabled: boolean;
  reminders: ReminderSettings;
}

export interface DownloadedSurahRecord {
  key: string; // `${reciterId}:${surahNumber}`
  reciterId: string;
  reciterName: string;
  surahNumber: number;
  surahName: string;
  sizeBytes: number;
  downloadedAt: number;
  verified?: boolean;
}

export interface DownloadPartRecord {
  key: string; // `${reciterId}:${surahNumber}`
  reciterId: string;
  reciterName: string;
  surahNumber: number;
  surahName: string;
  bytesReceived: number;
  totalBytes: number;
  etag?: string;
  updatedAt: number;
}

export type KhatmahPrayerId = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export interface KhatmahDayPlan {
  dayNumber: number;
  dateKey: string; // YYYY-MM-DD
  startPage: number;
  endPage: number;
  completed: boolean;
  completedAt?: number;
  completedPrayers?: KhatmahPrayerId[];
}

export interface KhatmahPlan {
  id: string;
  title: string;
  durationDays: number;
  startPage: number;
  endPage: number;
  startDateKey: string;
  createdAt: number;
  days: KhatmahDayPlan[];
}

export interface KhatmahHistoryEntry {
  id: string;
  title: string;
  durationDays: number;
  completedAt: number;
  totalPages: number;
}

export interface KhatmahState {
  activePlan: KhatmahPlan | null;
  completedCount: number;
  history: KhatmahHistoryEntry[];
}

