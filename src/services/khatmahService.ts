import { formatHijriDate } from '@/src/services/prayerService';
import type { KhatmahDayPlan, SurahItem } from '@/src/types/noor';

export const TOTAL_MUSHAF_PAGES = 604;

export interface PageEndpoint {
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  juz: number;
}

export interface PageBoundary {
  first: PageEndpoint;
  last: PageEndpoint;
}

export type MushafPageMap = Record<number, PageBoundary>;

export const KHATMAH_PRESETS = [
  { days: 7, label: '٧ أيام', sub: 'أسبوع واحد · ~٨٦ صفحة/يوم' },
  { days: 15, label: '١٥ يومًا', sub: 'نصف شهر · ~٤٠ صفحة/يوم' },
  { days: 30, label: '٣٠ يومًا', sub: 'شهر كامل · جزء يوميًا' },
  { days: 60, label: '٦٠ يومًا', sub: 'شهران · نصف جزء يوميًا' },
  { days: 90, label: '٩٠ يومًا', sub: 'ثلاثة أشهر · ~٧ صفحات/يوم' },
] as const;

export const KHATMAH_PRAYER_SEGMENTS = [
  { id: 'fajr', label: 'الفجر' },
  { id: 'dhuhr', label: 'الظهر' },
  { id: 'asr', label: 'العصر' },
  { id: 'maghrib', label: 'المغرب' },
  { id: 'isha', label: 'العشاء' },
] as const;

export const KHATMAH_COMPLETION_DUA =
  'اللَّهُمَّ ارْحَمْنِي بِالْقُرْآنِ وَاجْعَلْهُ لِي إِمَامًا وَنُورًا وَهُدًى وَرَحْمَةً، اللَّهُمَّ ذَكِّرْنِي مِنْهُ مَا نَسِيتُ وَعَلِّمْنِي مِنْهُ مَا جَهِلْتُ، وَارْزُقْنِي تِلَاوَتَهُ آنَاءَ اللَّيْلِ وَأَطْرَافَ النَّهَارِ، وَاجْعَلْهُ لِي حُجَّةً يَا رَبَّ الْعَالَمِينَ.';

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function addDaysToDateKey(dateKey: string, offsetDays: number): string {
  const date = parseDateKey(dateKey);
  date.setDate(date.getDate() + offsetDays);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatKhatmahDate(dateKey: string): string {
  try {
    const dt = parseDateKey(dateKey);
    return new Intl.DateTimeFormat('ar-EG', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    }).format(dt);
  } catch {
    return dateKey;
  }
}

export function formatKhatmahHijriDate(dateKey: string): string {
  return formatHijriDate(parseDateKey(dateKey));
}

/**
 * Evenly distributes [startPage..endPage] across durationDays without skipping or duplicating pages.
 */
export function buildKhatmahDays(
  startPage: number,
  endPage: number,
  durationDays: number,
  startDateKey: string
): KhatmahDayPlan[] {
  const safeStart = Math.max(1, Math.min(TOTAL_MUSHAF_PAGES, Math.floor(startPage)));
  const safeEnd = Math.max(safeStart, Math.min(TOTAL_MUSHAF_PAGES, Math.floor(endPage)));
  const totalPages = safeEnd - safeStart + 1;
  const safeDays = Math.max(1, Math.min(totalPages, Math.floor(durationDays)));

  const days: KhatmahDayPlan[] = [];
  let cursor = safeStart;

  for (let idx = 0; idx < safeDays; idx++) {
    const remainingPages = safeEnd - cursor + 1;
    const remainingDays = safeDays - idx;
    const count = Math.ceil(remainingPages / remainingDays);
    const dayStart = cursor;
    const dayEnd = Math.min(safeEnd, dayStart + count - 1);
    cursor = dayEnd + 1;

    days.push({
      dayNumber: idx + 1,
      dateKey: addDaysToDateKey(startDateKey, idx),
      startPage: dayStart,
      endPage: dayEnd,
      completed: false,
      completedPrayers: [],
    });
  }

  return days;
}

export function buildMushafPageMap(surahs: SurahItem[]): MushafPageMap {
  const map: MushafPageMap = {};
  for (const surah of surahs) {
    for (const ayah of surah.ayahs) {
      const endpoint: PageEndpoint = {
        surahNumber: surah.n,
        surahName: surah.name,
        ayahNumber: ayah.i,
        juz: ayah.j,
      };
      if (!map[ayah.p]) {
        map[ayah.p] = { first: endpoint, last: endpoint };
      } else {
        map[ayah.p].last = endpoint;
      }
    }
  }
  return map;
}
