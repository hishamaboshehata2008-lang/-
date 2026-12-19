import { GoogleGenAI } from '@google/genai';
import { CalculationMethod, Coordinates, Madhab, PrayerTimes } from 'adhan';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { Readable } from 'stream';
import { fileURLToPath } from 'url';
import {
  generateVAPIDKeys,
  sendNotification,
  setVapidDetails,
  type PushSubscription,
} from 'web-push';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CACHE_DIR = path.resolve(__dirname, '.noor-cache');
const DHIKR_CACHE_DIR = path.join(CACHE_DIR, 'adhkar');
const WELCOME_WAV_FILE = path.join(CACHE_DIR, 'welcome-narrator-v1.wav');
const ADHAN_MP3_FILE = path.join(CACHE_DIR, 'adhan-makkah.mp3');
const DHIKR_COMPLETE_WAV_FILE = path.join(CACHE_DIR, 'dhikr-complete-v1.wav');
const VAPID_FILE = path.join(CACHE_DIR, 'vapid.json');
const SUBSCRIPTIONS_FILE = path.join(CACHE_DIR, 'push-subscriptions.json');

function ensureCacheDir() {
  if (!fs.existsSync(CACHE_DIR)) {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
  }
}

// Dedicated module-scope Gemini Audio client (v1beta required for TTS models)
const audioAi = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const visionAi = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

let cachedWelcomeWav: Buffer | null = null;
let welcomeGenerationPromise: Promise<Buffer | null> | null = null;
let cachedAdhanMp3: Buffer | null = null;
let adhanFetchPromise: Promise<Buffer | null> | null = null;
let cachedDhikrCompleteWav: Buffer | null = null;
let dhikrCompletePromise: Promise<Buffer | null> | null = null;

async function getOrCreateWelcomeNarratorWav(): Promise<Buffer | null> {
  if (cachedWelcomeWav) return cachedWelcomeWav;
  ensureCacheDir();
  if (fs.existsSync(WELCOME_WAV_FILE)) {
    cachedWelcomeWav = fs.readFileSync(WELCOME_WAV_FILE);
    return cachedWelcomeWav;
  }
  if (!audioAi) return null;

  if (!welcomeGenerationPromise) {
    welcomeGenerationPromise = (async () => {
      try {
        const result = await synthesizeArabicTtsWav(
          'السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ... مَرْحَبًا بِكَ فِي تَطْبِيقِنَا نُور.',
          'Warm, deep, dignified classical Arabic storyteller and audiobook narrator, rich resonant baritone voice, unhurried poetic cadence, serene spiritual atmosphere',
          'welcome'
        );
        if (!result.wav) return null;
        fs.writeFileSync(WELCOME_WAV_FILE, result.wav);
        cachedWelcomeWav = result.wav;
        return result.wav;
      } finally {
        welcomeGenerationPromise = null;
      }
    })();
  }
  return welcomeGenerationPromise;
}

const ADHAN_SOURCE_URLS = [
  'https://cdn.aladhan.com/audio/adhans/a1.mp3',
  'https://cdn.aladhan.com/audio/adhans/a4.mp3',
];

async function getOrFetchAdhanAudio(): Promise<{ buffer: Buffer; mime: string } | null> {
  if (cachedAdhanMp3) return { buffer: cachedAdhanMp3, mime: 'audio/mpeg' };
  ensureCacheDir();
  if (fs.existsSync(ADHAN_MP3_FILE)) {
    const buf = fs.readFileSync(ADHAN_MP3_FILE);
    if (buf.length > 4096) {
      cachedAdhanMp3 = buf;
      return { buffer: buf, mime: 'audio/mpeg' };
    }
  }

  if (!adhanFetchPromise) {
    adhanFetchPromise = (async () => {
      for (const sourceUrl of ADHAN_SOURCE_URLS) {
        try {
          const resp = await fetch(sourceUrl, {
            headers: {
              'User-Agent': 'Mozilla/5.0 (compatible; NoorApp/1.0)',
              Accept: 'audio/mpeg,audio/*;q=0.9,*/*;q=0.1',
            },
          });
          if (!resp.ok) continue;
          const ct = (resp.headers.get('content-type') || '').toLowerCase();
          if (ct && !ct.includes('audio') && !ct.includes('octet-stream')) continue;
          const arr = await resp.arrayBuffer();
          const buf = Buffer.from(arr);
          if (buf.length > 16384) {
            fs.writeFileSync(ADHAN_MP3_FILE, buf);
            cachedAdhanMp3 = buf;
            return buf;
          }
        } catch {
          // try next Adhan mirror
        }
      }
      return null;
    })().finally(() => {
      adhanFetchPromise = null;
    });
  }

  const mp3 = await adhanFetchPromise;
  if (mp3) return { buffer: mp3, mime: 'audio/mpeg' };
  return null;
}

async function getOrCreateDhikrCompleteWav(): Promise<Buffer | null> {
  if (cachedDhikrCompleteWav) return cachedDhikrCompleteWav;
  ensureCacheDir();
  if (fs.existsSync(DHIKR_COMPLETE_WAV_FILE)) {
    const buf = fs.readFileSync(DHIKR_COMPLETE_WAV_FILE);
    if (buf.length > 1024) {
      cachedDhikrCompleteWav = buf;
      return buf;
    }
  }
  if (!audioAi) return null;

  if (!dhikrCompletePromise) {
    dhikrCompletePromise = (async () => {
      try {
        const result = await synthesizeArabicTtsWav(
          'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ... تَقَبَّلَ اللَّهُ ذِكْرَكُمْ.',
          'Serene, tranquil, reverent classical Arabic reciter tone, calm peaceful pace, spiritual warmth',
          'dhikr-complete'
        );
        if (!result.wav) return null;
        fs.writeFileSync(DHIKR_COMPLETE_WAV_FILE, result.wav);
        cachedDhikrCompleteWav = result.wav;
        return result.wav;
      } finally {
        dhikrCompletePromise = null;
      }
    })();
  }
  return dhikrCompletePromise;
}

const TTS_MODELS = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'] as const;
const ttsModelCooldownUntil = new Map<string, number>();

function isRateLimitError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { status?: number; code?: string; message?: string; body?: string };
  if (e.status === 429 || e.code === 'too_many_requests') return true;
  const text = `${e.message || ''} ${e.body || ''}`;
  return /429|rate limit|too_many_requests|quota/i.test(text);
}

function parseRetryAfterMs(err: unknown): number {
  const defaultMs = 30 * 60 * 1000;
  if (!err || typeof err !== 'object') return defaultMs;
  const e = err as { message?: string; body?: string };
  const text = `${e.message || ''} ${e.body || ''}`;
  const match = text.match(/retry in\s+(?:(\d+)h)?(?:(\d+)m)?(?:(\d+(?:\.\d+)?)s)?/i);
  if (!match) return defaultMs;
  const hours = Number(match[1] || 0);
  const mins = Number(match[2] || 0);
  const secs = Number(match[3] || 0);
  const totalMs = (hours * 3600 + mins * 60 + secs) * 1000;
  return totalMs > 5000 ? Math.min(totalMs, 6 * 60 * 60 * 1000) : defaultMs;
}

function getAvailableTtsModels(): string[] {
  const now = Date.now();
  return TTS_MODELS.filter((m) => (ttsModelCooldownUntil.get(m) || 0) <= now);
}

function getEarliestRetryAfterSec(): number {
  const now = Date.now();
  let earliest = Infinity;
  for (const m of TTS_MODELS) {
    const until = ttsModelCooldownUntil.get(m) || 0;
    if (until > now && until < earliest) earliest = until;
  }
  return earliest === Infinity ? 60 : Math.max(10, Math.ceil((earliest - now) / 1000));
}

async function synthesizeArabicTtsWav(
  text: string,
  style: string,
  label: string
): Promise<{ wav: Buffer | null; rateLimited: boolean }> {
  if (!audioAi) return { wav: null, rateLimited: false };

  const candidates = getAvailableTtsModels();
  if (candidates.length === 0) {
    return { wav: null, rateLimited: true };
  }

  let sawRateLimit = false;
  for (const model of candidates) {
    try {
      const interaction = await audioAi.interactions.create({
        model,
        input: [
          {
            type: 'text',
            text,
            annotations: [
              {
                type: 'speech_metadata',
                style,
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: 'ar-EG',
              voice: 'Charon',
            },
          ],
        },
        store: false,
      });

      const base64Audio = interaction.output_audio?.data;
      if (base64Audio) {
        return { wav: Buffer.from(base64Audio, 'base64'), rateLimited: false };
      }
    } catch (err) {
      if (isRateLimitError(err)) {
        sawRateLimit = true;
        const retryMs = parseRetryAfterMs(err);
        ttsModelCooldownUntil.set(model, Date.now() + retryMs);
        console.warn(`[TTS] ${model} rate-limited during ${label}; cooling down for ${Math.round(retryMs / 60000)}m.`);
      } else {
        console.warn(`[TTS] ${model} failed during ${label}:`, err instanceof Error ? err.message : err);
      }
    }
  }

  return { wav: null, rateLimited: sawRateLimit };
}

const dhikrSpeechMemoryCache = new Map<string, Buffer>();
const dhikrSpeechInFlight = new Map<string, Promise<{ wav: Buffer | null; rateLimited: boolean }>>();

function prepareDhikrTextForSpeech(rawText: string): string {
  return rawText
    .replace(/[﴿﴾[\]]/g, ' ')
    .replace(/\s*\*\s*/g, '، ')
    .replace(/\s*·\s*/g, '، ')
    .replace(/\.\.\./g, '، ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

async function getOrCreateDhikrSpeechWav(
  rawId: string,
  rawText: string
): Promise<{ wav: Buffer | null; rateLimited: boolean }> {
  const safeId = (rawId || 'dhikr').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'dhikr';
  const speechText = prepareDhikrTextForSpeech(rawText);
  if (!speechText) return { wav: null, rateLimited: false };

  const hash = crypto.createHash('sha256').update(speechText).digest('hex').slice(0, 12);
  const cacheKey = `${safeId}-${hash}`;

  const memHit = dhikrSpeechMemoryCache.get(cacheKey);
  if (memHit) return { wav: memHit, rateLimited: false };

  ensureCacheDir();
  if (!fs.existsSync(DHIKR_CACHE_DIR)) {
    fs.mkdirSync(DHIKR_CACHE_DIR, { recursive: true });
  }
  const diskFile = path.join(DHIKR_CACHE_DIR, `${cacheKey}.wav`);
  if (fs.existsSync(diskFile)) {
    const buf = fs.readFileSync(diskFile);
    if (buf.length > 1024) {
      if (dhikrSpeechMemoryCache.size > 64) {
        const oldest = dhikrSpeechMemoryCache.keys().next().value;
        if (oldest) dhikrSpeechMemoryCache.delete(oldest);
      }
      dhikrSpeechMemoryCache.set(cacheKey, buf);
      return { wav: buf, rateLimited: false };
    }
  }

  if (!audioAi) return { wav: null, rateLimited: false };

  const existing = dhikrSpeechInFlight.get(cacheKey);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const result = await synthesizeArabicTtsWav(
        speechText,
        'Reverent, serene classical Arabic reciter voice with crystal-clear pronunciation and accurate Arabic diacritics, unhurried devotional cadence',
        'dhikr'
      );
      if (!result.wav) return result;
      fs.writeFileSync(diskFile, result.wav);
      if (dhikrSpeechMemoryCache.size > 64) {
        const oldest = dhikrSpeechMemoryCache.keys().next().value;
        if (oldest) dhikrSpeechMemoryCache.delete(oldest);
      }
      dhikrSpeechMemoryCache.set(cacheKey, result.wav);
      return result;
    } finally {
      dhikrSpeechInFlight.delete(cacheKey);
    }
  })();

  dhikrSpeechInFlight.set(cacheKey, promise);
  return promise;
}

// ---------------- VAPID & Web Push Persistence ----------------
interface VapidKeys {
  publicKey: string;
  privateKey: string;
}

function loadOrCreateVapidKeys(): VapidKeys {
  ensureCacheDir();
  if (fs.existsSync(VAPID_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(VAPID_FILE, 'utf-8')) as VapidKeys;
      if (parsed.publicKey && parsed.privateKey) return parsed;
    } catch {
      // regenerate below
    }
  }
  const generated = generateVAPIDKeys();
  fs.writeFileSync(VAPID_FILE, JSON.stringify(generated, null, 2));
  return generated;
}

const vapidKeys = loadOrCreateVapidKeys();
setVapidDetails('mailto:support@noor-app.local', vapidKeys.publicKey, vapidKeys.privateKey);

type PrayerKey = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

interface StoredSubscriber {
  endpoint: string;
  subscription: PushSubscription;
  timezoneOffsetMinutes: number;
  prayerSettings: {
    latitude: number | null;
    longitude: number | null;
    cityName: string | null;
    method: string;
    madhab: string;
    notificationsEnabled: boolean;
    perPrayerAlerts: Record<PrayerKey, boolean>;
  };
  reminders: {
    morningAdhkar: boolean;
    morningTime: string;
    eveningAdhkar: boolean;
    eveningTime: string;
    dailyWird: boolean;
    wirdTime: string;
    dailyVerse: boolean;
    verseTime: string;
    lockScreenVerseEnabled: boolean;
    lockScreenVerseTime: string;
  };
  updatedAt: number;
}

const subscribers = new Map<string, StoredSubscriber>();
const sentPushKeys = new Set<string>();

function loadSubscribersFromDisk() {
  ensureCacheDir();
  if (!fs.existsSync(SUBSCRIPTIONS_FILE)) return;
  try {
    const raw = JSON.parse(fs.readFileSync(SUBSCRIPTIONS_FILE, 'utf-8')) as StoredSubscriber[];
    if (Array.isArray(raw)) {
      for (const item of raw) {
        if (item?.endpoint && item?.subscription?.endpoint) {
          subscribers.set(item.endpoint, item);
        }
      }
    }
  } catch {
    // ignore corrupt cache
  }
}

function saveSubscribersToDisk() {
  ensureCacheDir();
  try {
    fs.writeFileSync(SUBSCRIPTIONS_FILE, JSON.stringify(Array.from(subscribers.values()), null, 2));
  } catch {
    // ignore disk error
  }
}

loadSubscribersFromDisk();

// ---------------- Daily Verse & Prayer Helpers for Server Push ----------------
const DAILY_VERSE_REFS: Array<{ surah: number; ayah: number }> = [
  { surah: 2, ayah: 186 },
  { surah: 2, ayah: 286 },
  { surah: 3, ayah: 139 },
  { surah: 13, ayah: 28 },
  { surah: 14, ayah: 7 },
  { surah: 16, ayah: 97 },
  { surah: 24, ayah: 35 },
  { surah: 29, ayah: 69 },
  { surah: 39, ayah: 53 },
  { surah: 40, ayah: 60 },
  { surah: 55, ayah: 60 },
  { surah: 65, ayah: 3 },
  { surah: 94, ayah: 5 },
  { surah: 93, ayah: 5 },
  { surah: 2, ayah: 152 },
  { surah: 3, ayah: 159 },
  { surah: 8, ayah: 46 },
  { surah: 17, ayah: 80 },
  { surah: 25, ayah: 74 },
  { surah: 42, ayah: 36 },
  { surah: 49, ayah: 13 },
  { surah: 57, ayah: 4 },
  { surah: 64, ayah: 11 },
  { surah: 73, ayah: 8 },
  { surah: 103, ayah: 2 },
  { surah: 3, ayah: 173 },
  { surah: 11, ayah: 88 },
  { surah: 20, ayah: 114 },
  { surah: 33, ayah: 56 },
  { surah: 41, ayah: 34 },
];

interface QuranSurahData {
  n: number;
  name: string;
  ayahs: Array<{ i: number; t: string }>;
}

let serverQuranCache: QuranSurahData[] | null = null;

function getServerDailyVerse(localDate: Date): { title: string; body: string } | null {
  try {
    if (!serverQuranCache) {
      const quranPath = path.resolve(__dirname, 'public/data/quran-uthmani.json');
      if (!fs.existsSync(quranPath)) return null;
      serverQuranCache = JSON.parse(fs.readFileSync(quranPath, 'utf-8')) as QuranSurahData[];
    }
    const startOfYear = new Date(Date.UTC(localDate.getUTCFullYear(), 0, 0));
    const currentDayStart = new Date(
      Date.UTC(localDate.getUTCFullYear(), localDate.getUTCMonth(), localDate.getUTCDate())
    );
    const dayOfYear = Math.floor((currentDayStart.getTime() - startOfYear.getTime()) / (1000 * 60 * 60 * 24));
    const ref = DAILY_VERSE_REFS[Math.abs(dayOfYear) % DAILY_VERSE_REFS.length];
    const surah = serverQuranCache.find((s) => s.n === ref.surah) || serverQuranCache[0];
    const ayah = surah.ayahs.find((a) => a.i === ref.ayah) || surah.ayahs[0];
    const cleanText = ayah.t.replace(/^\uFEFF/, '');
    return {
      title: `آية اليوم · ${surah.name} (${ayah.i})`,
      body: `﴿${cleanText}﴾`,
    };
  } catch {
    return null;
  }
}

const PRAYER_LABELS_AR: Record<PrayerKey, string> = {
  fajr: 'الفجر',
  sunrise: 'الشروق',
  dhuhr: 'الظهر',
  asr: 'العصر',
  maghrib: 'المغرب',
  isha: 'العشاء',
};

function getAdhanParams(methodId: string, madhabId: string) {
  const map: Record<string, () => ReturnType<typeof CalculationMethod.UmmAlQura>> = {
    UmmAlQura: () => CalculationMethod.UmmAlQura(),
    MuslimWorldLeague: () => CalculationMethod.MuslimWorldLeague(),
    Egyptian: () => CalculationMethod.Egyptian(),
    Karachi: () => CalculationMethod.Karachi(),
    NorthAmerica: () => CalculationMethod.NorthAmerica(),
    Dubai: () => CalculationMethod.Dubai(),
    Kuwait: () => CalculationMethod.Kuwait(),
    Qatar: () => CalculationMethod.Qatar(),
  };
  const params = (map[methodId] || map.UmmAlQura)();
  params.madhab = madhabId === 'Hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  return params;
}

async function sendWebPushPayload(
  sub: StoredSubscriber,
  payload: {
    title: string;
    body: string;
    tag: string;
    section: string;
    silent?: boolean;
    requireInteraction?: boolean;
    renotify?: boolean;
  },
  highUrgency = false
) {
  try {
    await sendNotification(sub.subscription, JSON.stringify(payload), {
      TTL: 3600,
      urgency: highUrgency ? 'high' : 'normal',
    });
  } catch (err: unknown) {
    const statusCode = (err as { statusCode?: number })?.statusCode;
    if (statusCode === 404 || statusCode === 410) {
      subscribers.delete(sub.endpoint);
      saveSubscribersToDisk();
    }
  }
}

async function runPushSchedulerTick() {
  if (subscribers.size === 0) return;

  const nowMs = Date.now();
  const prayerKeys: PrayerKey[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];

  for (const sub of subscribers.values()) {
    const tzOffsetMs = (Number.isFinite(sub.timezoneOffsetMinutes) ? sub.timezoneOffsetMinutes : 0) * 60000;
    const localNow = new Date(nowMs - tzOffsetMs);
    const yyyy = localNow.getUTCFullYear();
    const mm = String(localNow.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(localNow.getUTCDate()).padStart(2, '0');
    const dateKey = `${yyyy}-${mm}-${dd}`;
    const hhmm = `${String(localNow.getUTCHours()).padStart(2, '0')}:${String(localNow.getUTCMinutes()).padStart(2, '0')}`;

    // 1. Check Prayer Times
    if (
      sub.prayerSettings?.notificationsEnabled &&
      typeof sub.prayerSettings.latitude === 'number' &&
      typeof sub.prayerSettings.longitude === 'number'
    ) {
      try {
        const coords = new Coordinates(sub.prayerSettings.latitude, sub.prayerSettings.longitude);
        const params = getAdhanParams(sub.prayerSettings.method, sub.prayerSettings.madhab);
        const adhanDate = new Date(yyyy, localNow.getUTCMonth(), localNow.getUTCDate());
        const pt = new PrayerTimes(coords, adhanDate, params);

        for (const key of prayerKeys) {
          if (!sub.prayerSettings.perPrayerAlerts?.[key]) continue;
          const pDate = pt[key];
          const diffMs = nowMs - pDate.getTime();
          const dedupeKey = `${sub.endpoint}|prayer|${dateKey}|${key}`;
          if (diffMs >= -15000 && diffMs <= 55000 && !sentPushKeys.has(dedupeKey)) {
            sentPushKeys.add(dedupeKey);
            void sendWebPushPayload(
              sub,
              {
                title: `حان موعد صلاة ${PRAYER_LABELS_AR[key]}`,
                body: sub.prayerSettings.cityName
                  ? `${sub.prayerSettings.cityName} · حيَّ على الصلاة`
                  : 'حيَّ على الصلاة · تطبيق نور',
                tag: `noor-prayer-${dateKey}-${key}`,
                section: 'prayer',
                requireInteraction: true,
              },
              true
            );
          }
        }
      } catch {
        // ignore adhan compute errors
      }
    }

    // 2. Check Daily Reminders (Wird, Adhkar, Daily Verse)
    const r = sub.reminders;
    if (r) {
      const remList: Array<{ enabled: boolean; time: string; id: string; title: string; body: string; section: string }> = [
        {
          enabled: r.morningAdhkar,
          time: r.morningTime,
          id: 'morning',
          title: 'أذكار الصباح · نور',
          body: 'ابدأ يومك بأذكار الصباح والتحصينات النبوية.',
          section: 'adhkar',
        },
        {
          enabled: r.eveningAdhkar,
          time: r.eveningTime,
          id: 'evening',
          title: 'أذكار المساء · نور',
          body: 'حان وقت أذكار المساء في تطبيق نور.',
          section: 'adhkar',
        },
        {
          enabled: r.dailyWird,
          time: r.wirdTime,
          id: 'wird',
          title: 'تذكير الورد اليومي',
          body: 'لا تنسَ قراءة وردك اليومي من كتاب الله اليوم.',
          section: 'wird',
        },
        {
          enabled: r.dailyVerse,
          time: r.verseTime,
          id: 'verse',
          title: 'آية اليوم · نور',
          body: 'افتح تطبيق نور لتتأمل آية اليوم وتفسيرها الميسر.',
          section: 'daily-verse',
        },
      ];

      for (const rem of remList) {
        const dedupeKey = `${sub.endpoint}|rem|${dateKey}|${rem.id}`;
        if (rem.enabled && rem.time === hhmm && !sentPushKeys.has(dedupeKey)) {
          sentPushKeys.add(dedupeKey);
          void sendWebPushPayload(
            sub,
            {
              title: rem.title,
              body: rem.body,
              tag: `noor-rem-${dateKey}-${rem.id}`,
              section: rem.section,
              requireInteraction: true,
            },
            true
          );
        }
      }

      // 3. Daily Lock-Screen Verse Refresh
      const lockTime = r.lockScreenVerseTime || '06:00';
      const lockDedupeKey = `${sub.endpoint}|lockverse|${dateKey}`;
      if (r.lockScreenVerseEnabled && lockTime === hhmm && !sentPushKeys.has(lockDedupeKey)) {
        sentPushKeys.add(lockDedupeKey);
        const verse = getServerDailyVerse(localNow);
        if (verse) {
          void sendWebPushPayload(sub, {
            title: verse.title,
            body: verse.body,
            tag: 'noor-daily-lockscreen-ayah',
            section: 'daily-verse',
            silent: true,
            requireInteraction: true,
            renotify: false,
          });
        }
      }
    }
  }

  // Keep memory bounded across days
  if (sentPushKeys.size > 5000) {
    sentPushKeys.clear();
  }
}

// ---------------- Express App Setup ----------------
const ALLOWED_AUDIO_HOSTS = new Set([
  'download.quranicaudio.com',
  'cdn.islamic.network',
  'everyayah.com',
  'cdn.mp3quran.net',
  'server7.mp3quran.net',
  'server8.mp3quran.net',
  'server12.mp3quran.net',
]);

const ALLOWED_TAFSIR_EDITIONS = new Set(['14', '15', '16']);
const tafsirMemoryCache = new Map<string, { text: string; resourceName: string; cachedAt: number }>();

function stripHtmlCleanly(rawHtml: string): string {
  return rawHtml
    .replace(/<\/(p|div|h[1-6]|li|br)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '6mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', app: 'noor' });
  });

  // Arabic Storyteller Welcome Voice (Gemini TTS cached WAV)
  app.get('/api/welcome-voice', async (_req, res) => {
    const wav = await getOrCreateWelcomeNarratorWav();
    if (!wav) {
      res.status(503).json({ error: 'Welcome voice synthesis unavailable' });
      return;
    }
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Content-Length', String(wav.length));
    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.send(wav);
  });

  // Authentic Recorded Adhan Voice (cached MP3)
  app.get('/api/islamic-sound/adhan', async (_req, res) => {
    const audio = await getOrFetchAdhanAudio();
    if (!audio) {
      res.status(503).json({ error: 'Adhan audio unavailable' });
      return;
    }
    res.setHeader('Content-Type', audio.mime);
    res.setHeader('Content-Length', String(audio.buffer.length));
    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.send(audio.buffer);
  });

  // Islamic Reminder & Dhikr Completion Voice (Gemini TTS cached WAV)
  app.get('/api/islamic-sound/dhikr-complete', async (_req, res) => {
    const wav = await getOrCreateDhikrCompleteWav();
    if (!wav) {
      res.status(503).json({ error: 'Islamic completion audio unavailable' });
      return;
    }
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Content-Length', String(wav.length));
    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.send(wav);
  });

  // Spoken Arabic Dhikr TTS Endpoint (Gemini TTS cached per dhikr on disk & memory)
  app.post('/api/adhkar/speak', async (req, res) => {
    const id = typeof req.body?.id === 'string' ? req.body.id : 'dhikr';
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!text || text.length > 1800) {
      res.status(400).json({ error: 'نص الذكر غير صالح' });
      return;
    }

    const result = await getOrCreateDhikrSpeechWav(id, text);
    if (!result.wav) {
      if (result.rateLimited) {
        const retryAfterSec = getEarliestRetryAfterSec();
        res.setHeader('Retry-After', String(retryAfterSec));
        res.status(429).json({
          error: 'تم الوصول إلى الحد اليومي المؤقت لصوت الأذكار',
          fallback: 'browser_tts',
          retryAfterSec,
        });
        return;
      }
      res.status(503).json({
        error: 'Dhikr speech synthesis unavailable',
        fallback: 'browser_tts',
      });
      return;
    }
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Content-Length', String(result.wav.length));
    res.setHeader('Cache-Control', 'public, max-age=2592000');
    res.send(result.wav);
  });

  // Verify Prayer Mat (سجادة الصلاة) from camera frame via Gemini Vision
  app.post('/api/prayer-mat/verify', async (req, res) => {
    if (!visionAi) {
      res.status(503).json({ error: 'خدمة التحقق بالكاميرا غير متاحة حاليًا.' });
      return;
    }

    const rawImage = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';
    const mimeType =
      typeof req.body?.mimeType === 'string' && req.body.mimeType.startsWith('image/')
        ? req.body.mimeType
        : 'image/jpeg';

    const cleanBase64 = rawImage.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');
    if (!cleanBase64 || cleanBase64.length < 200) {
      res.status(400).json({ error: 'صورة الكاميرا غير واضحة أو فارغة.' });
      return;
    }

    try {
      const candidates: Array<{ model: string; thinking?: 'low' }> = [
        { model: 'gemini-4-hydrogen', thinking: 'low' },
        { model: 'gemini-3.5-flash-lite' },
      ];

      let rawJson = '{}';
      let lastErr: unknown = null;

      for (const candidate of candidates) {
        try {
          const interaction = await visionAi.interactions.create({
            model: candidate.model,
            input: [
              {
                type: 'image',
                mime_type: mimeType,
                data: cleanBase64,
              },
              {
                type: 'text',
                text:
                  'افحص هذه الصورة الملتقطة من الكاميرا بدقة. هل يظهر في الصورة سجادة صلاة / مصلى (prayer mat / prayer rug) واضحة؟ قد تكون سجادة صلاة مزخرفة بمحراب أو نقوش إسلامية أو سجادة صلاة سادة أو سجادة جيب مفروشة للصلاة. أجب بـ isPrayerMat=true فقط إذا كانت سجادة صلاة حقيقية أو مصلى للصلاة، و isPrayerMat=false إذا كانت الصورة جدارًا أو سقفًا أو يدًا أو وجهًا أو مكتبًا أو شاشة أو ظلامًا. اكتب سببًا موجزًا بالعربية في reasonArabic.',
              },
            ],
            ...(candidate.thinking ? { generation_config: { thinking_level: candidate.thinking } } : {}),
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  isPrayerMat: { type: 'boolean', description: 'True if a prayer mat/rug is clearly visible.' },
                  confidence: { type: 'number', description: 'Confidence from 0 to 1.' },
                  reasonArabic: { type: 'string', description: 'Short Arabic feedback message for the user.' },
                },
                required: ['isPrayerMat', 'confidence', 'reasonArabic'],
              },
            },
            store: false,
          });
          rawJson = interaction.output_text?.trim() || '{}';
          lastErr = null;
          break;
        } catch (candidateErr) {
          lastErr = candidateErr;
        }
      }

      if (lastErr) throw lastErr;

      const parsed = JSON.parse(rawJson) as {
        isPrayerMat?: boolean;
        confidence?: number;
        reasonArabic?: string;
      };

      const isPrayerMat = Boolean(parsed.isPrayerMat) && (Number(parsed.confidence) || 0) >= 0.45;
      res.json({
        isPrayerMat,
        confidence: Number(parsed.confidence) || 0,
        message:
          parsed.reasonArabic ||
          (isPrayerMat
            ? 'تم التعرف على سجادة الصلاة بنجاح.'
            : 'لم يتم رصد سجادة صلاة واضحة، وجّه الكاميرا نحو السجادة.'),
      });
    } catch (err) {
      console.error('Prayer mat verify error:', err);
      res.status(502).json({ error: 'تعذر تحليل صورة الكاميرا حاليًا، حاول التقاط الصورة مجددًا.' });
    }
  });

  // Web Push Public Key & Subscription Management
  app.get('/api/push/vapid-public-key', (_req, res) => {
    res.json({ publicKey: vapidKeys.publicKey });
  });

  app.post('/api/push/subscribe', (req, res) => {
    try {
      const body = req.body as Partial<StoredSubscriber>;
      const endpoint = body?.subscription?.endpoint;
      if (
        !endpoint ||
        typeof endpoint !== 'string' ||
        !endpoint.startsWith('https://') ||
        !body.subscription?.keys?.p256dh ||
        !body.subscription?.keys?.auth
      ) {
        res.status(400).json({ error: 'بيانات اشتراك الإشعارات غير مكتملة' });
        return;
      }

      const record: StoredSubscriber = {
        endpoint,
        subscription: body.subscription,
        timezoneOffsetMinutes: Number(body.timezoneOffsetMinutes) || 0,
        prayerSettings: body.prayerSettings || {
          latitude: null,
          longitude: null,
          cityName: null,
          method: 'UmmAlQura',
          madhab: 'Shafi',
          notificationsEnabled: false,
          perPrayerAlerts: {
            fajr: true,
            sunrise: false,
            dhuhr: true,
            asr: true,
            maghrib: true,
            isha: true,
          },
        },
        reminders: body.reminders || {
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
        updatedAt: Date.now(),
      };

      subscribers.set(endpoint, record);
      saveSubscribersToDisk();
      res.json({ ok: true });
    } catch {
      res.status(400).json({ error: 'تعذر حفظ اشتراك الإشعارات' });
    }
  });

  app.post('/api/push/unsubscribe', (req, res) => {
    const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint : '';
    if (endpoint) {
      subscribers.delete(endpoint);
      saveSubscribersToDisk();
    }
    res.json({ ok: true });
  });

  app.post('/api/push/test-lockscreen-verse', async (req, res) => {
    const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint : '';
    const sub = endpoint ? subscribers.get(endpoint) : undefined;
    if (!sub) {
      res.status(404).json({ error: 'يرجى تفعيل إذن الإشعارات أولًا' });
      return;
    }
    const tzOffsetMs = (Number.isFinite(sub.timezoneOffsetMinutes) ? sub.timezoneOffsetMinutes : 0) * 60000;
    const localNow = new Date(Date.now() - tzOffsetMs);
    const verse = getServerDailyVerse(localNow);
    if (!verse) {
      res.status(500).json({ error: 'تعذر قراءة آية اليوم' });
      return;
    }
    await sendWebPushPayload(
      sub,
      {
        title: verse.title,
        body: verse.body,
        tag: 'noor-daily-lockscreen-ayah',
        section: 'daily-verse',
        silent: false,
        requireInteraction: true,
        renotify: true,
      },
      true
    );
    res.json({ ok: true });
  });

  app.post('/api/push/test-alert', async (req, res) => {
    const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint : '';
    const sub = endpoint ? subscribers.get(endpoint) : undefined;
    if (!sub) {
      res.status(404).json({ error: 'يرجى تفعيل إذن الإشعارات أولًا' });
      return;
    }
    await sendWebPushPayload(
      sub,
      {
        title: 'نور | NOOR — إشعارات الخلفية مفعّلة',
        body: 'ستصلك تنبيهات مواقيت الصلاة والورد اليومي وآية شاشة القفل تلقائيًا.',
        tag: 'noor-test-alert',
        section: 'settings',
        requireInteraction: false,
      },
      true
    );
    res.json({ ok: true });
  });

  // Verified Quran.com Tafsir Proxy (Ibn Kathir=14, Tabari=15, Muyassar=16)
  app.get('/api/tafsir/:editionId/:ayahKey', async (req, res) => {
    try {
      const { editionId, ayahKey } = req.params;
      if (!ALLOWED_TAFSIR_EDITIONS.has(editionId)) {
        res.status(400).json({ error: 'معرف التفسير غير مدعوم' });
        return;
      }
      if (!/^\d{1,3}:\d{1,3}$/.test(ayahKey)) {
        res.status(400).json({ error: 'صيغة الآية غير صحيحة' });
        return;
      }

      const cacheKey = `${editionId}:${ayahKey}`;
      const cached = tafsirMemoryCache.get(cacheKey);
      if (cached) {
        res.json({ editionId, ayahKey, ...cached });
        return;
      }

      const upstream = await fetch(`https://api.quran.com/api/v4/tafsirs/${editionId}/by_ayah/${ayahKey}`);
      if (!upstream.ok) {
        res.status(upstream.status).json({ error: 'تعذر جلب التفسير من المصدر الموثوق' });
        return;
      }

      const data = (await upstream.json()) as {
        tafsir?: { text?: string; resource_name?: string };
      };
      const rawText = data?.tafsir?.text || '';
      const cleanText = stripHtmlCleanly(rawText);
      const resourceName = data?.tafsir?.resource_name || '';

      if (tafsirMemoryCache.size > 800) {
        const firstKey = tafsirMemoryCache.keys().next().value;
        if (firstKey) tafsirMemoryCache.delete(firstKey);
      }
      tafsirMemoryCache.set(cacheKey, {
        text: cleanText,
        resourceName,
        cachedAt: Date.now(),
      });

      res.json({ editionId, ayahKey, text: cleanText, resourceName });
    } catch (err) {
      console.error('Tafsir fetch error:', err);
      res.status(502).json({ error: 'حدث خطأ أثناء الاتصال بمصدر التفسير' });
    }
  });

  // Strictly allowlisted MP3 proxy with HTTP Range support (206 Partial Content) for Online streaming & resumable Offline downloads
  const VALID_AUDIO_CONTENT_TYPE_RE = /^(audio\/|application\/octet-stream|binary\/octet-stream)/i;

  function parseAllowedAudioTarget(rawTarget: unknown): URL | null {
    const target = typeof rawTarget === 'string' ? rawTarget : '';
    if (!target) return null;
    try {
      const parsed = new URL(target);
      if (parsed.protocol !== 'https:' || !ALLOWED_AUDIO_HOSTS.has(parsed.hostname)) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  async function handleAudioProxy(req: express.Request, res: express.Response, isHead: boolean) {
    try {
      const rawTarget = typeof req.query.url === 'string' ? req.query.url : '';
      if (!rawTarget) {
        res.status(400).json({ error: 'Missing url parameter' });
        return;
      }
      const parsed = parseAllowedAudioTarget(rawTarget);
      if (!parsed) {
        res.status(403).json({ error: 'Audio host not allowed' });
        return;
      }

      const upstreamHeaders: Record<string, string> = {
        'User-Agent': 'Mozilla/5.0 (compatible; NoorApp/1.0)',
        Accept: 'audio/mpeg,audio/*;q=0.9,*/*;q=0.1',
      };
      const rangeHeader = req.headers.range;
      if (typeof rangeHeader === 'string' && /^bytes=\d*-\d*$/i.test(rangeHeader.trim())) {
        upstreamHeaders.Range = rangeHeader.trim();
      }

      const controller = new AbortController();
      res.on('close', () => {
        if (!res.writableEnded) {
          controller.abort();
        }
      });

      const upstream = await fetch(parsed.toString(), {
        method: isHead ? 'HEAD' : 'GET',
        headers: upstreamHeaders,
        signal: controller.signal,
      });

      if (!upstream.ok && upstream.status !== 206) {
        res.status(upstream.status || 502).json({ error: 'Audio upstream error' });
        return;
      }

      const contentType = upstream.headers.get('content-type') || 'audio/mpeg';
      if (!VALID_AUDIO_CONTENT_TYPE_RE.test(contentType)) {
        res.status(502).json({ error: 'Upstream did not return valid audio data' });
        return;
      }

      const contentLength = upstream.headers.get('content-length');
      const contentRange = upstream.headers.get('content-range');
      const acceptRanges = upstream.headers.get('accept-ranges') || 'bytes';
      const etag = upstream.headers.get('etag');

      res.status(upstream.status === 206 ? 206 : 200);
      res.setHeader('Content-Type', contentType.includes('audio/') ? contentType : 'audio/mpeg');
      res.setHeader('Accept-Ranges', acceptRanges);
      if (contentLength) {
        res.setHeader('Content-Length', contentLength);
      }
      if (contentRange) {
        res.setHeader('Content-Range', contentRange);
      }
      if (etag) {
        res.setHeader('ETag', etag);
      }
      res.setHeader('Cache-Control', 'no-transform, public, max-age=86400');

      if (isHead || !upstream.body) {
        res.end();
        return;
      }

      const nodeStream = Readable.fromWeb(
        upstream.body as unknown as import('stream/web').ReadableStream
      );
      nodeStream.on('error', () => {
        if (!res.headersSent) {
          res.status(502).json({ error: 'Audio stream interrupted' });
        } else {
          res.end();
        }
      });
      res.on('close', () => {
        if (!res.writableEnded) {
          nodeStream.destroy();
        }
      });
      nodeStream.pipe(res);
    } catch (err) {
      const name = (err as { name?: string })?.name;
      if (name === 'AbortError') return;
      console.error('Audio proxy error:', err);
      if (!res.headersSent) {
        res.status(502).json({ error: 'Audio download failed' });
      }
    }
  }

  app.head('/api/audio-proxy', (req, res) => {
    void handleAudioProxy(req, res, true);
  });

  app.get('/api/audio-proxy', (req, res) => {
    void handleAudioProxy(req, res, false);
  });

  app.get('/api/connectivity', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      online: true,
      serverTime: new Date().toISOString(),
      audioHosts: Array.from(ALLOWED_AUDIO_HOSTS),
    });
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
        allowedHosts: true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Not built');
      }
    });
  }

  // Run background push scheduler every 20s for closed-app Prayer, Wird, and Lock-Screen Ayah delivery
  setInterval(() => {
    void runPushSchedulerTick();
  }, 20_000);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Noor server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
