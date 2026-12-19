import { DAILY_VERSE_REFS } from '@/src/data/adhkar';
import { hasBackendApi, resolveApiUrl } from '@/src/services/apiBase';
import { getCachedTafsir, saveCachedTafsir } from '@/src/services/storage';
import type { AyahItem, MuyassarSurah, SurahItem } from '@/src/types/noor';

let cachedQuran: SurahItem[] | null = null;
let cachedMuyassar: MuyassarSurah[] | null = null;
let quranLoadPromise: Promise<SurahItem[]> | null = null;
let muyassarLoadPromise: Promise<MuyassarSurah[]> | null = null;

export function toArabicDigits(num: number | string): string {
  const map = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return String(num).replace(/\d/g, (d) => map[Number(d)]);
}

/**
 * Normalizes Arabic text for diacritic-insensitive search across Uthmani script.
 */
export function normalizeArabicForSearch(input: string): string {
  return input
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '') // strip tashkeel, superscript alef, Quranic marks, tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .trim();
}

export async function loadQuranData(): Promise<SurahItem[]> {
  if (cachedQuran) return cachedQuran;
  if (!quranLoadPromise) {
    quranLoadPromise = fetch('/data/quran-uthmani.json')
      .then((res) => {
        if (!res.ok) throw new Error('تعذر تحميل بيانات القرآن الكريم');
        return res.json() as Promise<SurahItem[]>;
      })
      .then((data) => {
        cachedQuran = data;
        return data;
      })
      .catch((err) => {
        quranLoadPromise = null;
        throw err;
      });
  }
  return quranLoadPromise;
}

export async function loadMuyassarData(): Promise<MuyassarSurah[]> {
  if (cachedMuyassar) return cachedMuyassar;
  if (!muyassarLoadPromise) {
    muyassarLoadPromise = fetch('/data/tafsir-muyassar.json')
      .then((res) => {
        if (!res.ok) throw new Error('تعذر تحميل التفسير الميسر');
        return res.json() as Promise<MuyassarSurah[]>;
      })
      .then((data) => {
        cachedMuyassar = data;
        return data;
      })
      .catch((err) => {
        muyassarLoadPromise = null;
        throw err;
      });
  }
  return muyassarLoadPromise;
}

export interface AyahSearchResult {
  surahNumber: number;
  surahName: string;
  ayah: AyahItem;
}

export async function searchQuranAyahs(query: string, limit = 40): Promise<AyahSearchResult[]> {
  const clean = normalizeArabicForSearch(query);
  if (clean.length < 2) return [];
  const quran = await loadQuranData();
  const results: AyahSearchResult[] = [];
  for (const surah of quran) {
    for (const ayah of surah.ayahs) {
      if (normalizeArabicForSearch(ayah.t).includes(clean)) {
        results.push({ surahNumber: surah.n, surahName: surah.name, ayah });
        if (results.length >= limit) return results;
      }
    }
  }
  return results;
}

export interface TafsirSearchResult {
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  ayahText: string;
  tafsirText: string;
}

export async function searchMuyassarTafsir(query: string, limit = 30): Promise<TafsirSearchResult[]> {
  const clean = normalizeArabicForSearch(query);
  if (clean.length < 2) return [];
  const [quran, muyassar] = await Promise.all([loadQuranData(), loadMuyassarData()]);
  const results: TafsirSearchResult[] = [];

  for (let sIdx = 0; sIdx < muyassar.length; sIdx++) {
    const tSurah = muyassar[sIdx];
    const qSurah = quran[sIdx];
    if (!qSurah) continue;

    for (let aIdx = 0; aIdx < tSurah.ayahs.length; aIdx++) {
      const tText = tSurah.ayahs[aIdx];
      if (normalizeArabicForSearch(tText).includes(clean)) {
        const ayah = qSurah.ayahs[aIdx];
        if (ayah) {
          results.push({
            surahNumber: qSurah.n,
            surahName: qSurah.name,
            ayahNumber: ayah.i,
            ayahText: ayah.t,
            tafsirText: tText,
          });
          if (results.length >= limit) return results;
        }
      }
    }
  }
  return results;
}

export type TafsirEdition = 'muyassar' | 'ibn-kathir' | 'tabari';

export async function getAyahTafsir(
  edition: TafsirEdition,
  surahNumber: number,
  ayahNumber: number
): Promise<{ text: string; sourceLabel: string; fromCache?: boolean }> {
  if (edition === 'muyassar') {
    const muyassar = await loadMuyassarData();
    const s = muyassar.find((item) => item.n === surahNumber);
    const text = s?.ayahs[ayahNumber - 1] || '';
    return {
      text,
      sourceLabel: 'التفسير الميسر · مجمع الملك فهد لطباعة المصحف الشريف',
      fromCache: true,
    };
  }

  const editionId = edition === 'ibn-kathir' ? '14' : '15';
  const sourceLabel =
    edition === 'ibn-kathir'
      ? 'تفسير القرآن العظيم (ابن كثير) · مصدر موثق'
      : 'جامع البيان في تأويل القرآن (الطبري) · مصدر موثق';
  const ayahKey = `${surahNumber}:${ayahNumber}`;
  const cacheKey = `${editionId}:${ayahKey}`;

  const cached = await getCachedTafsir(cacheKey);
  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;

  if (!isOnline) {
    if (cached) {
      return { text: cached, sourceLabel, fromCache: true };
    }
    throw new Error('أنت غير متصل بالإنترنت. يرجى استخدام التفسير الميسر المتاح دون إنترنت.');
  }

  // Online-first: try Backend when available, then official Quran.com v4 API directly (for standalone APK)
  const tafsirCandidates: Array<{ url: string; direct: boolean }> = hasBackendApi()
    ? [
        { url: resolveApiUrl(`/api/tafsir/${editionId}/${ayahKey}`), direct: false },
        { url: `https://api.quran.com/api/v4/tafsirs/${editionId}/by_ayah/${ayahKey}`, direct: true },
      ]
    : [{ url: `https://api.quran.com/api/v4/tafsirs/${editionId}/by_ayah/${ayahKey}`, direct: true }];

  for (const candidate of tafsirCandidates) {
    try {
      const res = await fetch(candidate.url, { cache: 'no-store' });
      if (!res.ok) continue;
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('json')) continue;
      const raw = (await res.json()) as { text?: string; tafsir?: { text?: string } };
      const rawText = candidate.direct ? raw.tafsir?.text || '' : raw.text || '';
      const text = candidate.direct
        ? rawText
            .replace(/<[^>]+>/g, ' ')
            .replace(/&nbsp;/g, ' ')
            .replace(/&amp;/g, '&')
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'")
            .replace(/\s+/g, ' ')
            .trim()
        : rawText;
      if (text) {
        await saveCachedTafsir(cacheKey, text);
        return { text, sourceLabel, fromCache: false };
      }
    } catch {
      // Try next source
    }
  }

  if (cached) {
    return { text: cached, sourceLabel, fromCache: true };
  }
  throw new Error('تعذر جلب التفسير حاليًا. تأكد من اتصالك بالإنترنت أو استخدم التفسير الميسر المتاح دون إنترنت.');
}

export interface DailyVerseData {
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  ayahText: string;
  tafsirText: string;
  page: number;
  juz: number;
}

export async function getDailyVerseForDate(date = new Date()): Promise<DailyVerseData> {
  const [quran, muyassar] = await Promise.all([loadQuranData(), loadMuyassarData()]);
  const startOfYear = new Date(date.getFullYear(), 0, 0);
  const diff = date.getTime() - startOfYear.getTime();
  const dayOfYear = Math.floor(diff / (1000 * 60 * 60 * 24));
  const ref = DAILY_VERSE_REFS[dayOfYear % DAILY_VERSE_REFS.length];

  const surah = quran.find((s) => s.n === ref.surah) || quran[0];
  const ayah = surah.ayahs.find((a) => a.i === ref.ayah) || surah.ayahs[0];
  const tSurah = muyassar.find((s) => s.n === surah.n);
  const tafsirText = tSurah?.ayahs[ayah.i - 1] || '';

  return {
    surahNumber: surah.n,
    surahName: surah.name,
    ayahNumber: ayah.i,
    ayahText: ayah.t,
    tafsirText,
    page: ayah.p,
    juz: ayah.j,
  };
}
