import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Clock,
  Headphones,
  MapPin,
  Sparkles,
} from 'lucide-react';
import { ALL_SECTIONS } from '@/src/components/AppShell';
import {
  IslamicArchCrest,
  IslamicCornerFiligree,
  IslamicDivider,
} from '@/src/components/IslamicOrnaments';
import {
  computePrayerTimes,
  formatCountdown,
  formatGregorianDate,
  formatHijriDate,
  formatPrayerClock,
  PRAYER_LABELS,
} from '@/src/services/prayerService';
import { getDailyVerseForDate, toArabicDigits, type DailyVerseData } from '@/src/services/quranService';
import type {
  AppSectionId,
  KhatmahState,
  LastAudioPosition,
  LastReadPosition,
  PrayerNameKey,
  PrayerSettings,
  WirdState,
} from '@/src/types/noor';

interface HomeViewProps {
  onNavigate: (section: AppSectionId) => void;
  onResumeQuran: (surahNumber: number, ayahNumber: number) => void;
  prayerSettings: PrayerSettings;
  lastRead: LastReadPosition | null;
  lastAudio: LastAudioPosition | null;
  wirdState: WirdState;
  khatmahState: KhatmahState;
  dailyCompletionPct: number;
}

function getArabicGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 12) return 'صباح النور والبركة';
  if (hour >= 12 && hour < 17) return 'طاب يومكم بذكر الله';
  return 'مساء الطمأنينة والسكينة';
}

export const HomeView: React.FC<HomeViewProps> = ({
  onNavigate,
  onResumeQuran,
  prayerSettings,
  lastRead,
  lastAudio,
  wirdState,
  khatmahState,
  dailyCompletionPct,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [dailyVerse, setDailyVerse] = useState<DailyVerseData | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    getDailyVerseForDate(new Date())
      .then(setDailyVerse)
      .catch(() => {});
  }, []);

  const computedPrayer = computePrayerTimes(prayerSettings, now);
  const hijri = formatHijriDate(now);
  const gregorian = formatGregorianDate(now);
  const prayerKeys: PrayerNameKey[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];

  return (
    <div className="space-y-8 animate-noor-in">
      {/* Hero Banner with Next Prayer & Greeting */}
      <section className="relative overflow-hidden rounded-3xl border border-[#2F6F58]/20 dark:border-[#5E9E85]/20 bg-[#121916] text-[#EBF2EE] shadow-lg">
        <img
          src="/src/assets/images/noor_emerald_mihrab_1797607089507.jpg"
          alt="محراب إسلامي فاخر"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-25"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-l from-[#0C110F]/95 via-[#111815]/88 to-[#111815]/80"
        />
        <IslamicCornerFiligree position="tr" className="z-10 text-[#C9A760]/42" />
        <IslamicCornerFiligree position="tl" className="z-10 text-[#C9A760]/42" />
        <IslamicCornerFiligree position="br" className="z-10 text-[#C9A760]/32" />
        <IslamicCornerFiligree position="bl" className="z-10 text-[#C9A760]/32" />

        <div className="relative z-10 p-7 sm:p-9 lg:p-10">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-3 max-w-xl">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#78B89F]">
                <Calendar className="h-3.5 w-3.5" />
                <span>{hijri}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#9DB2A7]">{gregorian}</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#DCEBE4] leading-snug">
                {getArabicGreeting()}
              </h1>
              <p className="text-sm text-[#B7C9C0] leading-relaxed">
                ﴿أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ﴾ — واصل وردك اليومي وتلاوة كتاب الله الكريم.
              </p>
            </div>

            {/* Next Prayer Real Countdown Card */}
            <div className="rounded-2xl border border-[#5E9E85]/22 bg-[#0C110F]/75 p-6 backdrop-blur-md lg:min-w-[310px]">
              {computedPrayer ? (
                <div>
                  <div className="flex items-center justify-between text-xs text-[#96ACA1]">
                    <span>الصلاة القادمة</span>
                    <span className="flex items-center gap-1 text-[#78B89F]">
                      <MapPin className="h-3.5 w-3.5" />
                      {prayerSettings.cityName || 'موقعك الحالي'}
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-baseline justify-between gap-4">
                    <span className="font-display text-2xl font-bold text-[#DCEBE4]">
                      {PRAYER_LABELS[computedPrayer.nextPrayer]}
                    </span>
                    <span className="text-base font-semibold text-[#C5D8CE] tabular-nums">
                      {formatPrayerClock(computedPrayer.nextPrayerTime)}
                    </span>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-[#5E9E85]/16 pt-3.5">
                    <span className="text-xs text-[#96ACA1]">المتبقي</span>
                    <span
                      dir="ltr"
                      className="font-mono text-lg font-bold tracking-wider text-[#78B89F] tabular-nums"
                    >
                      {formatCountdown(computedPrayer.nextPrayerTime, now)}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="space-y-3.5">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#DCEBE4]">
                    <Clock className="h-4 w-4 text-[#78B89F]" />
                    <span>مواقيت الصلاة</span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#9DB2A7]">
                    حدّد موقعك الجغرافي أو اختر مدينتك لحساب مواقيت الصلاة واتجاه القبلة بدقة فلكية.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('prayer')}
                    className="min-h-[44px] w-full rounded-xl bg-[#3B8067] px-4 py-2 text-xs font-bold text-white hover:bg-[#469176] transition"
                  >
                    تحديد الموقع وحساب المواقيت
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 6-Prayer Spacious Summary Strip */}
          {computedPrayer && (
            <div className="mt-8 grid grid-cols-3 sm:grid-cols-6 gap-2.5 border-t border-[#5E9E85]/18 pt-5">
              {prayerKeys.map((key) => {
                const isNext = computedPrayer.nextPrayer === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onNavigate('prayer')}
                    className={`rounded-xl px-3 py-2.5 text-center transition-colors ${
                      isNext
                        ? 'bg-[#3B8067]/25 border border-[#5E9E85]/45 text-[#DCEBE4]'
                        : 'bg-[#0C110F]/45 border border-white/6 text-[#B7C9C0] hover:bg-[#0C110F]/70'
                    }`}
                  >
                    <div className="text-[11px] opacity-80">{PRAYER_LABELS[key]}</div>
                    <div className="mt-1 text-xs font-bold tabular-nums">
                      {formatPrayerClock(computedPrayer.times[key])}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Primary Action Row */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Daily Wird & Completion Ring */}
        <div className="lg:col-span-5 rounded-3xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-white dark:bg-[#141D19] p-6 sm:p-7 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <h2 className="text-base font-bold text-[#19382C] dark:text-[#DCEBE4]">الورد والإنجاز اليومي</h2>
              <p className="text-xs leading-relaxed text-[#526D61] dark:text-[#96ACA1]">
                القراءة: {toArabicDigits(wirdState.today.pagesRead)} من {toArabicDigits(wirdState.dailyPageGoal)} صفحات · التسبيح: {toArabicDigits(wirdState.today.tasbeehCount)}
              </p>
            </div>
            <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
              <svg viewBox="0 0 64 64" className="h-full w-full -rotate-90">
                <circle
                  cx="32"
                  cy="32"
                  r="26"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="5"
                  className="text-[#E1EAE4] dark:text-[#1F2D27]"
                />
                <circle
                  cx="32"
                  cy="32"
                  r="26"
                  fill="none"
                  stroke="#3B8067"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 26}
                  strokeDashoffset={2 * Math.PI * 26 * (1 - dailyCompletionPct / 100)}
                  className="transition-all duration-500"
                />
              </svg>
              <span className="absolute text-xs font-bold text-[#19382C] dark:text-[#DCEBE4] tabular-nums">
                {toArabicDigits(dailyCompletionPct)}٪
              </span>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            {lastRead ? (
              <button
                type="button"
                onClick={() => onResumeQuran(lastRead.surahNumber, lastRead.ayahNumber)}
                className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#2F6F58] dark:bg-[#3B8067] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#398268] dark:hover:bg-[#469176] transition"
              >
                <BookOpen className="h-4 w-4" />
                <span className="truncate">
                  متابعة {lastRead.surahName} · آية {toArabicDigits(lastRead.ayahNumber)}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('quran')}
                className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#2F6F58] dark:bg-[#3B8067] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#398268] dark:hover:bg-[#469176] transition"
              >
                <BookOpen className="h-4 w-4" />
                <span>افتح المصحف الشريف</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigate('wird')}
              className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-[#2F6F58]/22 dark:border-[#5E9E85]/22 px-4 py-2.5 text-xs font-semibold text-[#19382C] dark:text-[#DCEBE4] hover:bg-[#2F6F58]/6 dark:hover:bg-[#1C2823] transition"
            >
              <span>متابعة الورد</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('khatmah')}
              className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-[#2F6F58]/22 dark:border-[#5E9E85]/22 px-4 py-2.5 text-xs font-semibold text-[#2F6F58] dark:text-[#78B89F] hover:bg-[#2F6F58]/6 dark:hover:bg-[#1C2823] transition"
            >
              <span>
                {khatmahState.activePlan
                  ? `الختمة (${toArabicDigits(khatmahState.activePlan.days.filter((d) => d.completed).length)}/${toArabicDigits(khatmahState.activePlan.days.length)})`
                  : 'خطة ختمة'}
              </span>
            </button>
          </div>
        </div>

        {/* Daily Verified Ayah */}
        <div className="relative overflow-hidden lg:col-span-7 rounded-3xl border border-[#B5904B]/24 dark:border-[#C9A760]/24 bg-white dark:bg-[#141D19] p-6 sm:p-7 flex flex-col justify-between islamic-lattice">
          <IslamicCornerFiligree position="tr" className="text-[#9E7C3B]/32 dark:text-[#C9A760]/32" />
          <IslamicCornerFiligree position="tl" className="text-[#9E7C3B]/32 dark:text-[#C9A760]/32" />
          <div className="relative">
            <IslamicArchCrest className="mb-2.5 text-[#9E7C3B]/42 dark:text-[#C9A760]/40" />
            <div className="flex items-center justify-between text-xs text-[#2F6F58] dark:text-[#78B89F]">
              <span className="font-bold">آية اليوم</span>
              {dailyVerse && (
                <span>
                  {dailyVerse.surahName} · الآية {toArabicDigits(dailyVerse.ayahNumber)}
                </span>
              )}
            </div>

            {dailyVerse ? (
              <p className="mt-4 font-quran text-xl sm:text-2xl leading-[2.3] text-[#16231D] dark:text-[#EBF2EE]">
                ﴿{dailyVerse.ayahText}﴾
              </p>
            ) : (
              <p className="mt-4 text-sm text-[#526D61] dark:text-[#96ACA1]">جاري تحميل آية اليوم...</p>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#2F6F58]/12 dark:border-[#5E9E85]/12 pt-4">
            <div className="flex items-center gap-3 text-xs text-[#526D61] dark:text-[#96ACA1]">
              {lastAudio && (
                <button
                  type="button"
                  onClick={() => onNavigate('audio')}
                  className="inline-flex min-h-[40px] items-center gap-1.5 text-[#2F6F58] dark:text-[#78B89F] hover:underline"
                >
                  <Headphones className="h-3.5 w-3.5" />
                  <span>متابعة آخر تلاوة</span>
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => onNavigate('daily-verse')}
              className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-bold text-[#19382C] dark:text-[#DCEBE4] hover:underline"
            >
              <span>التفسير والمشاركة كصورة</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Spacious Shortcuts Grid */}
      <section className="space-y-4">
        <IslamicDivider label="أقسام التطبيق" className="text-[#9E7C3B]/48 dark:text-[#C9A760]/42" />
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[#19382C] dark:text-[#DCEBE4]">الخدمات القرآنية واليومية</span>
          <span className="text-xs text-[#526D61] dark:text-[#96ACA1]">وصول سريع لجميع الخدمات</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {ALL_SECTIONS.filter((s) => s.id !== 'home').map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="group flex min-h-[84px] items-center gap-4 rounded-2xl border border-[#B5904B]/18 dark:border-[#C9A760]/18 bg-white dark:bg-[#141D19] p-5 text-right transition-all hover:border-[#B5904B]/48 dark:hover:border-[#C9A760]/45 hover:bg-[#FAF6EC] dark:hover:bg-[#18211C] active:scale-[0.98]"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#2F6F58]/10 dark:bg-[#3B8067]/18 text-[#2F6F58] dark:text-[#DFBE73] group-hover:bg-[#B5904B]/14 dark:group-hover:bg-[#C9A760]/20 transition-colors">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-[#16231D] dark:text-[#EBF2EE]">
                    {item.label}
                  </div>
                </div>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => onNavigate('adhkar')}
            className="group flex min-h-[84px] items-center gap-4 rounded-2xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-white dark:bg-[#141D19] p-5 text-right transition-all hover:border-[#2F6F58]/40 dark:hover:border-[#5E9E85]/35 hover:bg-[#EFF5F1] dark:hover:bg-[#18231E] active:scale-[0.98]"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#2F6F58]/10 dark:bg-[#3B8067]/18 text-[#2F6F58] dark:text-[#78B89F]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-[#16231D] dark:text-[#EBF2EE]">
                الأذكار المتنوعة
              </div>
            </div>
          </button>
        </div>
      </section>
    </div>
  );
};
