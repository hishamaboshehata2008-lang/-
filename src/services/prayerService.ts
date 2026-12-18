import { CalculationMethod, Coordinates, Madhab, Prayer, PrayerTimes, Qibla } from 'adhan';
import type { AsrMadhabId, CalculationMethodId, PrayerNameKey, PrayerSettings } from '@/src/types/noor';

export interface CityPreset {
  name: string;
  country: string;
  latitude: number;
  longitude: number;
  recommendedMethod: CalculationMethodId;
}

export const MAJOR_CITIES: CityPreset[] = [
  { name: 'مكة المكرمة', country: 'السعودية', latitude: 21.4225, longitude: 39.8262, recommendedMethod: 'UmmAlQura' },
  { name: 'المدينة المنورة', country: 'السعودية', latitude: 24.4672, longitude: 39.6111, recommendedMethod: 'UmmAlQura' },
  { name: 'الرياض', country: 'السعودية', latitude: 24.7136, longitude: 46.6753, recommendedMethod: 'UmmAlQura' },
  { name: 'جدة', country: 'السعودية', latitude: 21.4858, longitude: 39.1925, recommendedMethod: 'UmmAlQura' },
  { name: 'القاهرة', country: 'مصر', latitude: 30.0444, longitude: 31.2357, recommendedMethod: 'Egyptian' },
  { name: 'الإسكندرية', country: 'مصر', latitude: 31.2001, longitude: 29.9187, recommendedMethod: 'Egyptian' },
  { name: 'دبي', country: 'الإمارات', latitude: 25.2048, longitude: 55.2708, recommendedMethod: 'Dubai' },
  { name: 'أبوظبي', country: 'الإمارات', latitude: 24.4539, longitude: 54.3773, recommendedMethod: 'Dubai' },
  { name: 'الكويت', country: 'الكويت', latitude: 29.3759, longitude: 47.9774, recommendedMethod: 'Kuwait' },
  { name: 'الدوحة', country: 'قطر', latitude: 25.2854, longitude: 51.531, recommendedMethod: 'Qatar' },
  { name: 'عمّان', country: 'الأردن', latitude: 31.9454, longitude: 35.9284, recommendedMethod: 'MuslimWorldLeague' },
  { name: 'القدس', country: 'فلسطين', latitude: 31.7683, longitude: 35.2137, recommendedMethod: 'Egyptian' },
  { name: 'دمشق', country: 'سوريا', latitude: 33.5138, longitude: 36.2765, recommendedMethod: 'MuslimWorldLeague' },
  { name: 'بغداد', country: 'العراق', latitude: 33.3152, longitude: 44.3661, recommendedMethod: 'MuslimWorldLeague' },
  { name: 'الرباط', country: 'المغرب', latitude: 34.0209, longitude: -6.8416, recommendedMethod: 'MuslimWorldLeague' },
  { name: 'تونس', country: 'تونس', latitude: 36.8065, longitude: 10.1815, recommendedMethod: 'MuslimWorldLeague' },
  { name: 'الجزائر', country: 'الجزائر', latitude: 36.7538, longitude: 3.0588, recommendedMethod: 'MuslimWorldLeague' },
  { name: 'إسطنبول', country: 'تركيا', latitude: 41.0082, longitude: 28.9784, recommendedMethod: 'MuslimWorldLeague' },
  { name: 'لندن', country: 'المملكة المتحدة', latitude: 51.5072, longitude: -0.1276, recommendedMethod: 'MuslimWorldLeague' },
];

export const CALCULATION_METHODS: Array<{ id: CalculationMethodId; label: string }> = [
  { id: 'UmmAlQura', label: 'أم القرى (مكة المكرمة)' },
  { id: 'MuslimWorldLeague', label: 'رابطة العالم الإسلامي' },
  { id: 'Egyptian', label: 'الهيئة المصرية العامة للمساحة' },
  { id: 'Dubai', label: 'دبي / الإمارات' },
  { id: 'Kuwait', label: 'الكويت' },
  { id: 'Qatar', label: 'قطر' },
  { id: 'Karachi', label: 'جامعة العلوم الإسلامية بكراتشي' },
  { id: 'NorthAmerica', label: 'الجمعية الإسلامية لأمريكا الشمالية (ISNA)' },
];

export const PRAYER_LABELS: Record<PrayerNameKey, string> = {
  fajr: 'الفجر',
  sunrise: 'الشروق',
  dhuhr: 'الظهر',
  asr: 'العصر',
  maghrib: 'المغرب',
  isha: 'العشاء',
};

function getAdhanParams(methodId: CalculationMethodId, madhabId: AsrMadhabId) {
  const map = {
    UmmAlQura: () => CalculationMethod.UmmAlQura(),
    MuslimWorldLeague: () => CalculationMethod.MuslimWorldLeague(),
    Egyptian: () => CalculationMethod.Egyptian(),
    Dubai: () => CalculationMethod.Dubai(),
    Kuwait: () => CalculationMethod.Kuwait(),
    Qatar: () => CalculationMethod.Qatar(),
    Karachi: () => CalculationMethod.Karachi(),
    NorthAmerica: () => CalculationMethod.NorthAmerica(),
  };
  const params = map[methodId]();
  params.madhab = madhabId === 'Hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  return params;
}

export interface ComputedPrayerDay {
  times: Record<PrayerNameKey, Date>;
  nextPrayer: PrayerNameKey;
  nextPrayerTime: Date;
  currentPrayer: PrayerNameKey | null;
}

export function computePrayerTimes(
  settings: PrayerSettings,
  now = new Date()
): ComputedPrayerDay | null {
  if (settings.latitude === null || settings.longitude === null) {
    return null;
  }

  const coords = new Coordinates(settings.latitude, settings.longitude);
  const params = getAdhanParams(settings.method, settings.madhab);
  const pt = new PrayerTimes(coords, now, params);

  const times: Record<PrayerNameKey, Date> = {
    fajr: pt.fajr,
    sunrise: pt.sunrise,
    dhuhr: pt.dhuhr,
    asr: pt.asr,
    maghrib: pt.maghrib,
    isha: pt.isha,
  };

  const mapPrayer = (p: (typeof Prayer)[keyof typeof Prayer]): PrayerNameKey | null => {
    switch (p) {
      case Prayer.Fajr:
        return 'fajr';
      case Prayer.Sunrise:
        return 'sunrise';
      case Prayer.Dhuhr:
        return 'dhuhr';
      case Prayer.Asr:
        return 'asr';
      case Prayer.Maghrib:
        return 'maghrib';
      case Prayer.Isha:
        return 'isha';
      default:
        return null;
    }
  };

  const nextP = mapPrayer(pt.nextPrayer());
  const currentP = mapPrayer(pt.currentPrayer());

  let nextPrayer: PrayerNameKey = 'fajr';
  let nextPrayerTime: Date;

  if (nextP) {
    nextPrayer = nextP;
    nextPrayerTime = times[nextP];
  } else {
    // After Isha -> next prayer is tomorrow's Fajr
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const ptTomorrow = new PrayerTimes(coords, tomorrow, params);
    nextPrayer = 'fajr';
    nextPrayerTime = ptTomorrow.fajr;
  }

  return {
    times,
    nextPrayer,
    nextPrayerTime,
    currentPrayer: currentP,
  };
}

export function formatPrayerClock(date: Date): string {
  return new Intl.DateTimeFormat('ar-EG', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function formatCountdown(targetDate: Date, now = new Date()): string {
  const diffMs = Math.max(0, targetDate.getTime() - now.getTime());
  const totalSec = Math.floor(diffMs / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function computeQiblaBearing(lat: number, lon: number): number {
  const coords = new Coordinates(lat, lon);
  return Qibla(coords);
}

export function computeDistanceToKaabaKm(lat: number, lon: number): number {
  const kaabaLat = 21.4225;
  const kaabaLon = 39.8262;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(kaabaLat - lat);
  const dLon = toRad(kaabaLon - lon);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat)) * Math.cos(toRad(kaabaLat)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function formatHijriDate(date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat('ar-SA-u-ca-islamic', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  }
}

export function formatGregorianDate(date = new Date()): string {
  return new Intl.DateTimeFormat('ar-EG', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function requestDeviceGeolocation(): Promise<{ latitude: number; longitude: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('المتصفح لا يدعم خدمة تحديد الموقع الجغرافي.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error('تم رفض إذن الموقع الجغرافي. يمكنك اختيار مدينتك يدويًا أو السماح بالوصول للموقع من إعدادات المتصفح.'));
        } else {
          reject(new Error('تعذر تحديد الموقع الجغرافي حاليًا. حاول مرة أخرى أو اختر المدينة يدويًا.'));
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 }
    );
  });
}
