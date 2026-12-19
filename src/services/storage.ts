import type {
  AppSettings,
  BookmarkItem,
  DownloadPartRecord,
  DownloadedSurahRecord,
  KhatmahState,
  LastAudioPosition,
  LastReadPosition,
  PrayerSettings,
  TasbeehState,
  WirdState,
} from '@/src/types/noor';

const DB_NAME = 'noor_islamic_db';
const DB_VERSION = 2;
const STORE_AUDIO = 'downloaded_audio';
const STORE_TAFSIR = 'tafsir_cache';
const STORE_DOWNLOAD_PARTS = 'download_parts';

const KEYS = {
  SETTINGS: 'noor_app_settings_v1',
  PRAYER: 'noor_prayer_settings_v1',
  BOOKMARKS: 'noor_bookmarks_v1',
  LAST_READ: 'noor_last_read_v1',
  LAST_AUDIO: 'noor_last_audio_v1',
  TASBEEH: 'noor_tasbeeh_v1',
  WIRD: 'noor_wird_v1',
  ADHKAR_PROGRESS: 'noor_adhkar_progress_v1',
  KHATMAH: 'noor_khatmah_v1',
} as const;

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn('Failed to persist state:', key, err);
  }
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: 'dark',
  quranFontSize: 28,
  mushafNightMode: false,
  defaultReciterId: 'alafasy',
  welcomeSoundEnabled: true,
  reminders: {
    morningAdhkar: false,
    morningTime: '06:00',
    eveningAdhkar: false,
    eveningTime: '17:00',
    dailyWird: false,
    wirdTime: '20:30',
    dailyVerse: false,
    verseTime: '08:00',
    lockScreenVerseEnabled: false,
    lockScreenVerseTime: '06:00',
  },
};

export const DEFAULT_PRAYER_SETTINGS: PrayerSettings = {
  latitude: null,
  longitude: null,
  cityName: null,
  locationSource: null,
  method: 'UmmAlQura',
  madhab: 'Shafi',
  notificationsEnabled: false,
  adhanAudioEnabled: false,
  prayerMatScanEnabled: true,
  perPrayerAlerts: {
    fajr: true,
    sunrise: false,
    dhuhr: true,
    asr: true,
    maghrib: true,
    isha: true,
  },
};

export const DEFAULT_TASBEEH_STATE: TasbeehState = {
  selectedPhraseId: 'subhanallah',
  customPhrase: '',
  target: 33,
  currentCount: 0,
  totalAllTime: 0,
  soundEnabled: true,
  hapticEnabled: true,
  dailyLogs: [],
};

export function createDefaultWirdState(): WirdState {
  const today = getTodayDateKey();
  return {
    dailyPageGoal: 4,
    today: {
      date: today,
      pagesRead: 0,
      pageGoal: 4,
      adhkarMorningDone: false,
      adhkarEveningDone: false,
      tasbeehCount: 0,
    },
    history: [],
  };
}

export function loadAppSettings(): AppSettings {
  const saved = safeRead<Partial<AppSettings>>(KEYS.SETTINGS, {});
  return {
    ...DEFAULT_APP_SETTINGS,
    ...saved,
    reminders: {
      ...DEFAULT_APP_SETTINGS.reminders,
      ...(saved.reminders || {}),
    },
  };
}

export function saveAppSettings(settings: AppSettings): void {
  safeWrite(KEYS.SETTINGS, settings);
}

export function loadPrayerSettings(): PrayerSettings {
  const saved = safeRead<Partial<PrayerSettings>>(KEYS.PRAYER, {});
  return {
    ...DEFAULT_PRAYER_SETTINGS,
    ...saved,
    perPrayerAlerts: {
      ...DEFAULT_PRAYER_SETTINGS.perPrayerAlerts,
      ...(saved.perPrayerAlerts || {}),
    },
  };
}

export function savePrayerSettings(settings: PrayerSettings): void {
  safeWrite(KEYS.PRAYER, settings);
}

export function loadBookmarks(): BookmarkItem[] {
  return safeRead<BookmarkItem[]>(KEYS.BOOKMARKS, []);
}

export function saveBookmarks(items: BookmarkItem[]): void {
  safeWrite(KEYS.BOOKMARKS, items);
}

export function loadLastRead(): LastReadPosition | null {
  return safeRead<LastReadPosition | null>(KEYS.LAST_READ, null);
}

export function saveLastRead(pos: LastReadPosition): void {
  safeWrite(KEYS.LAST_READ, pos);
}

export function loadLastAudio(): LastAudioPosition | null {
  return safeRead<LastAudioPosition | null>(KEYS.LAST_AUDIO, null);
}

export function saveLastAudio(pos: LastAudioPosition): void {
  safeWrite(KEYS.LAST_AUDIO, pos);
}

export function loadTasbeehState(): TasbeehState {
  return { ...DEFAULT_TASBEEH_STATE, ...safeRead<Partial<TasbeehState>>(KEYS.TASBEEH, {}) };
}

export function saveTasbeehState(state: TasbeehState): void {
  safeWrite(KEYS.TASBEEH, state);
}

export function loadWirdState(): WirdState {
  const raw = safeRead<WirdState>(KEYS.WIRD, createDefaultWirdState());
  const todayKey = getTodayDateKey();
  if (raw.today.date !== todayKey) {
    // Roll over previous day into history without deleting previous progress!
    const archivedHistory = [raw.today, ...raw.history.filter((h) => h.date !== raw.today.date)].slice(0, 90);
    const rolled: WirdState = {
      dailyPageGoal: raw.dailyPageGoal,
      today: {
        date: todayKey,
        pagesRead: 0,
        pageGoal: raw.dailyPageGoal,
        adhkarMorningDone: false,
        adhkarEveningDone: false,
        tasbeehCount: 0,
      },
      history: archivedHistory,
    };
    safeWrite(KEYS.WIRD, rolled);
    return rolled;
  }
  return raw;
}

export function saveWirdState(state: WirdState): void {
  safeWrite(KEYS.WIRD, state);
}

export interface AdhkarDailyProgress {
  date: string;
  counts: Record<string, number>;
}

export function loadAdhkarProgress(): AdhkarDailyProgress {
  const todayKey = getTodayDateKey();
  const saved = safeRead<AdhkarDailyProgress>(KEYS.ADHKAR_PROGRESS, { date: todayKey, counts: {} });
  if (saved.date !== todayKey) {
    const reset = { date: todayKey, counts: {} };
    safeWrite(KEYS.ADHKAR_PROGRESS, reset);
    return reset;
  }
  return saved;
}

export function saveAdhkarProgress(progress: AdhkarDailyProgress): void {
  safeWrite(KEYS.ADHKAR_PROGRESS, progress);
}

export const DEFAULT_KHATMAH_STATE: KhatmahState = {
  activePlan: null,
  completedCount: 0,
  history: [],
};

export function loadKhatmahState(): KhatmahState {
  const saved = safeRead<Partial<KhatmahState>>(KEYS.KHATMAH, {});
  return {
    activePlan: saved.activePlan ?? null,
    completedCount: typeof saved.completedCount === 'number' ? saved.completedCount : 0,
    history: Array.isArray(saved.history) ? saved.history : [],
  };
}

export function saveKhatmahState(state: KhatmahState): void {
  safeWrite(KEYS.KHATMAH, state);
}

// ---------- IndexedDB for Offline Audio Blobs & Cached Tafsirs ----------

function openNoorDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_AUDIO)) {
        db.createObjectStore(STORE_AUDIO, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_TAFSIR)) {
        db.createObjectStore(STORE_TAFSIR, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_DOWNLOAD_PARTS)) {
        db.createObjectStore(STORE_DOWNLOAD_PARTS, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

interface StoredAudioEntry extends DownloadedSurahRecord {
  blob: Blob;
}

export async function saveOfflineAudio(
  record: DownloadedSurahRecord,
  blob: Blob
): Promise<void> {
  const db = await openNoorDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_AUDIO, 'readwrite');
    tx.objectStore(STORE_AUDIO).put({ ...record, blob });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getOfflineAudioBlob(key: string): Promise<Blob | null> {
  try {
    const db = await openNoorDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_AUDIO, 'readonly');
      const req = tx.objectStore(STORE_AUDIO).get(key);
      req.onsuccess = () => {
        const res = req.result as StoredAudioEntry | undefined;
        resolve(res?.blob || null);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function listDownloadedAudio(): Promise<DownloadedSurahRecord[]> {
  try {
    const db = await openNoorDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_AUDIO, 'readonly');
      const req = tx.objectStore(STORE_AUDIO).getAll();
      req.onsuccess = () => {
        const rows = (req.result as StoredAudioEntry[]) || [];
        resolve(
          rows.map(({ blob: _b, ...meta }) => meta).sort((a, b) => b.downloadedAt - a.downloadedAt)
        );
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function deleteOfflineAudio(key: string): Promise<void> {
  const db = await openNoorDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_AUDIO, 'readwrite');
    tx.objectStore(STORE_AUDIO).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// ---------- Resumable Download Parts & Audio Integrity Verification ----------

interface StoredDownloadPartEntry extends DownloadPartRecord {
  blob: Blob;
}

export async function saveDownloadPart(
  record: DownloadPartRecord,
  blob: Blob
): Promise<void> {
  try {
    const db = await openNoorDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_DOWNLOAD_PARTS, 'readwrite');
      tx.objectStore(STORE_DOWNLOAD_PARTS).put({ ...record, blob });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Non-fatal partial checkpoint write
  }
}

export async function getDownloadPart(
  key: string
): Promise<{ record: DownloadPartRecord; blob: Blob } | null> {
  try {
    const db = await openNoorDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_DOWNLOAD_PARTS, 'readonly');
      const req = tx.objectStore(STORE_DOWNLOAD_PARTS).get(key);
      req.onsuccess = () => {
        const res = req.result as StoredDownloadPartEntry | undefined;
        if (!res || !res.blob) {
          resolve(null);
          return;
        }
        const { blob, ...record } = res;
        resolve({ record, blob });
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function listDownloadParts(): Promise<DownloadPartRecord[]> {
  try {
    const db = await openNoorDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_DOWNLOAD_PARTS, 'readonly');
      const req = tx.objectStore(STORE_DOWNLOAD_PARTS).getAll();
      req.onsuccess = () => {
        const rows = (req.result as StoredDownloadPartEntry[]) || [];
        resolve(
          rows
            .map(({ blob: _b, ...meta }) => meta)
            .sort((a, b) => b.updatedAt - a.updatedAt)
        );
      };
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function deleteDownloadPart(key: string): Promise<void> {
  try {
    const db = await openNoorDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_DOWNLOAD_PARTS, 'readwrite');
      tx.objectStore(STORE_DOWNLOAD_PARTS).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore cleanup errors
  }
}

/**
 * Verifies a downloaded Quran audio Blob before marking it as available Offline.
 * Rejects empty files, truncated payloads, and HTML/JSON error responses.
 */
export async function verifyAudioBlob(
  blob: Blob,
  expectedTotalBytes = 0
): Promise<{ valid: boolean; reason?: string }> {
  if (!blob || blob.size < 8192) {
    return { valid: false, reason: 'الملف المحمّل غير مكتمل أو صغير جدًا.' };
  }
  if (expectedTotalBytes > 0 && blob.size < expectedTotalBytes) {
    return { valid: false, reason: 'لم يكتمل تنزيل الملف بالكامل.' };
  }
  if (blob.type && /^(text\/|application\/json)/i.test(blob.type)) {
    return { valid: false, reason: 'تم استلام استجابة غير صوتية من الخادم.' };
  }
  try {
    const headerBuf = await blob.slice(0, 16).arrayBuffer();
    const bytes = new Uint8Array(headerBuf);
    if (bytes.length < 4) {
      return { valid: false, reason: 'تعذر قراءة ترويسة الملف الصوتي.' };
    }
    const isHtmlOrJson = bytes[0] === 0x3c /* < */ || bytes[0] === 0x7b /* { */;
    if (isHtmlOrJson) {
      return { valid: false, reason: 'الملف المحمّل ليس ملفًا صوتيًا صالحًا.' };
    }
    const isId3 = bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33; // "ID3"
    const isMpegSync = bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0;
    const isMp4OrM4a =
      bytes.length >= 8 &&
      bytes[4] === 0x66 &&
      bytes[5] === 0x74 &&
      bytes[6] === 0x79 &&
      bytes[7] === 0x70;
    const hasAudioMime = blob.type.startsWith('audio/');
    if (!isId3 && !isMpegSync && !isMp4OrM4a && !hasAudioMime) {
      return { valid: false, reason: 'صيغة الملف الصوتي غير مدعومة أو تالفة.' };
    }
  } catch {
    return { valid: false, reason: 'تعذر التحقق من سلامة الملف الصوتي.' };
  }
  return { valid: true };
}

let persistentRequested = false;
export async function requestPersistentStorage(): Promise<boolean> {
  if (persistentRequested) return true;
  persistentRequested = true;
  try {
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      return await navigator.storage.persist();
    }
  } catch {
    // Optional API
  }
  return false;
}

export async function getStorageEstimate(): Promise<{
  usageBytes: number;
  quotaBytes: number;
} | null> {
  try {
    if (navigator.storage && typeof navigator.storage.estimate === 'function') {
      const est = await navigator.storage.estimate();
      return {
        usageBytes: typeof est.usage === 'number' ? est.usage : 0,
        quotaBytes: typeof est.quota === 'number' ? est.quota : 0,
      };
    }
  } catch {
    // Optional API
  }
  return null;
}

export async function getCachedTafsir(key: string): Promise<string | null> {
  try {
    const db = await openNoorDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_TAFSIR, 'readonly');
      const req = tx.objectStore(STORE_TAFSIR).get(key);
      req.onsuccess = () => {
        const res = req.result as { key: string; text: string } | undefined;
        resolve(res?.text || null);
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function saveCachedTafsir(key: string, text: string): Promise<void> {
  try {
    const db = await openNoorDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_TAFSIR, 'readwrite');
      tx.objectStore(STORE_TAFSIR).put({ key, text, cachedAt: Date.now() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Non-fatal cache write failure
  }
}

// ---------- Backup Export & Restore ----------

export interface NoorBackupPayload {
  app: 'noor';
  version: 1;
  exportedAt: string;
  data: {
    settings: AppSettings;
    prayerSettings: PrayerSettings;
    bookmarks: BookmarkItem[];
    lastRead: LastReadPosition | null;
    lastAudio: LastAudioPosition | null;
    tasbeeh: TasbeehState;
    wird: WirdState;
    adhkarProgress: AdhkarDailyProgress;
    khatmah?: KhatmahState;
  };
}

export function exportNoorBackup(): NoorBackupPayload {
  return {
    app: 'noor',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      settings: loadAppSettings(),
      prayerSettings: loadPrayerSettings(),
      bookmarks: loadBookmarks(),
      lastRead: loadLastRead(),
      lastAudio: loadLastAudio(),
      tasbeeh: loadTasbeehState(),
      wird: loadWirdState(),
      adhkarProgress: loadAdhkarProgress(),
      khatmah: loadKhatmahState(),
    },
  };
}

export function importNoorBackup(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object') return false;
  const payload = raw as Partial<NoorBackupPayload>;
  if (payload.app !== 'noor' || !payload.data) return false;

  const d = payload.data;
  if (d.settings) saveAppSettings(d.settings);
  if (d.prayerSettings) savePrayerSettings(d.prayerSettings);
  if (Array.isArray(d.bookmarks)) saveBookmarks(d.bookmarks);
  if (d.lastRead) saveLastRead(d.lastRead);
  if (d.lastAudio) saveLastAudio(d.lastAudio);
  if (d.tasbeeh) saveTasbeehState(d.tasbeeh);
  if (d.wird) saveWirdState(d.wird);
  if (d.adhkarProgress) saveAdhkarProgress(d.adhkarProgress);
  if (d.khatmah) saveKhatmahState(d.khatmah);
  return true;
}
