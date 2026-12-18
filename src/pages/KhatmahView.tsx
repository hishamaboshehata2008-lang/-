import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  IslamicArchCrest,
  IslamicCornerFiligree,
  IslamicDivider,
  IslamicRosetteBadge,
} from '@/src/components/IslamicOrnaments';
import {
  addDaysToDateKey,
  buildKhatmahDays,
  buildMushafPageMap,
  formatKhatmahDate,
  formatKhatmahHijriDate,
  KHATMAH_COMPLETION_DUA,
  KHATMAH_PRAYER_SEGMENTS,
  KHATMAH_PRESETS,
  TOTAL_MUSHAF_PAGES,
  type MushafPageMap,
} from '@/src/services/khatmahService';
import { playIslamicReminderEndSound } from '@/src/services/notificationService';
import { loadQuranData, toArabicDigits } from '@/src/services/quranService';
import { getTodayDateKey } from '@/src/services/storage';
import type {
  KhatmahDayPlan,
  KhatmahPlan,
  KhatmahPrayerId,
  KhatmahState,
  LastReadPosition,
  SurahItem,
} from '@/src/types/noor';

interface KhatmahViewProps {
  state: KhatmahState;
  lastRead: LastReadPosition | null;
  onUpdateState: (next: KhatmahState) => void;
  onAddWirdPages: (pages: number) => void;
  onOpenInQuran: (surahNumber: number, ayahNumber: number) => void;
}

const DAYS_PER_TABLE_PAGE = 15;

export const KhatmahView: React.FC<KhatmahViewProps> = ({
  state,
  lastRead,
  onUpdateState,
  onAddWirdPages,
  onOpenInQuran,
}) => {
  const [surahs, setSurahs] = useState<SurahItem[]>([]);
  const [loadingQuran, setLoadingQuran] = useState(true);

  const [plannerOpen, setPlannerOpen] = useState(!state.activePlan);
  const [rescheduleMode, setRescheduleMode] = useState(false);

  // Planner form state
  const [planTitle, setPlanTitle] = useState('ختمة القرآن الكريم');
  const [durationDays, setDurationDays] = useState<number>(30);
  const [startPage, setStartPage] = useState<number>(1);
  const [rescheduleDays, setRescheduleDays] = useState<number>(20);

  // Schedule table filters & pagination
  const [scheduleFilter, setScheduleFilter] = useState<'all' | 'remaining' | 'completed'>('all');
  const [tablePage, setTablePage] = useState(1);

  useEffect(() => {
    loadQuranData()
      .then((data) => {
        setSurahs(data);
        setLoadingQuran(false);
      })
      .catch(() => {
        setLoadingQuran(false);
      });
  }, []);

  useEffect(() => {
    if (!state.activePlan) {
      setPlannerOpen(true);
    }
  }, [state.activePlan]);

  const pageMap: MushafPageMap = useMemo(() => buildMushafPageMap(surahs), [surahs]);

  const juzStartPages = useMemo(() => {
    const map: Record<number, number> = {};
    for (const s of surahs) {
      for (const a of s.ayahs) {
        if (map[a.j] === undefined) {
          map[a.j] = a.p;
        }
      }
    }
    return map;
  }, [surahs]);

  const activePlan = state.activePlan;

  const planStats = useMemo(() => {
    if (!activePlan) return null;
    const totalDays = activePlan.days.length;
    const completedDays = activePlan.days.filter((d) => d.completed).length;
    const totalPages = activePlan.endPage - activePlan.startPage + 1;
    const completedPages = activePlan.days.reduce(
      (sum, d) => (d.completed ? sum + (d.endPage - d.startPage + 1) : sum),
      0
    );
    const pct = totalPages > 0 ? Math.min(100, Math.round((completedPages / totalPages) * 100)) : 0;
    const isFinished = totalDays > 0 && completedDays === totalDays;
    const lastDay = activePlan.days[activePlan.days.length - 1];
    const todayKey = getTodayDateKey();
    const currentDay =
      activePlan.days.find((d) => !d.completed && d.dateKey >= todayKey) ||
      activePlan.days.find((d) => !d.completed) ||
      activePlan.days[activePlan.days.length - 1] ||
      null;

    return {
      totalDays,
      completedDays,
      remainingDays: Math.max(0, totalDays - completedDays),
      totalPages,
      completedPages,
      remainingPages: Math.max(0, totalPages - completedPages),
      pct,
      isFinished,
      expectedEndDateKey: lastDay?.dateKey || activePlan.startDateKey,
      currentDay,
    };
  }, [activePlan]);

  const getDayBoundsText = (day: KhatmahDayPlan) => {
    const startInfo = pageMap[day.startPage]?.first;
    const endInfo = pageMap[day.endPage]?.last;
    if (!startInfo || !endInfo) {
      return `الصفحات ${toArabicDigits(day.startPage)} – ${toArabicDigits(day.endPage)}`;
    }
    return `من ${startInfo.surahName} (${toArabicDigits(startInfo.ayahNumber)}) إلى ${endInfo.surahName} (${toArabicDigits(endInfo.ayahNumber)})`;
  };

  const openDayInQuran = (day: KhatmahDayPlan) => {
    const startInfo = pageMap[day.startPage]?.first;
    if (startInfo) {
      onOpenInQuran(startInfo.surahNumber, startInfo.ayahNumber);
    } else {
      onOpenInQuran(1, 1);
    }
  };

  const handleCreatePlan = (e: React.FormEvent) => {
    e.preventDefault();
    const safeStart = Math.max(1, Math.min(TOTAL_MUSHAF_PAGES, startPage));
    const maxAllowedDays = Math.min(365, TOTAL_MUSHAF_PAGES - safeStart + 1);
    const safeDays = Math.max(1, Math.min(maxAllowedDays, Math.round(durationDays) || 30));
    const todayKey = getTodayDateKey();
    const days = buildKhatmahDays(safeStart, TOTAL_MUSHAF_PAGES, safeDays, todayKey);

    const newPlan: KhatmahPlan = {
      id: `khatmah-${Date.now()}`,
      title: planTitle.trim() || 'ختمة القرآن الكريم',
      durationDays: days.length,
      startPage: safeStart,
      endPage: TOTAL_MUSHAF_PAGES,
      startDateKey: todayKey,
      createdAt: Date.now(),
      days,
    };

    onUpdateState({
      ...state,
      activePlan: newPlan,
    });
    setPlannerOpen(false);
    setRescheduleMode(false);
    setTablePage(1);
    setScheduleFilter('all');
  };

  const handleRescheduleRemaining = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlan) return;
    const completedDays = activePlan.days.filter((d) => d.completed);
    const firstUncompleted = activePlan.days.find((d) => !d.completed);
    if (!firstUncompleted) return;

    const resumePage = firstUncompleted.startPage;
    const remainingTotalPages = TOTAL_MUSHAF_PAGES - resumePage + 1;
    const safeDays = Math.max(1, Math.min(Math.min(365, remainingTotalPages), Math.round(rescheduleDays) || 15));
    const todayKey = getTodayDateKey();

    const newRemainingDays = buildKhatmahDays(resumePage, TOTAL_MUSHAF_PAGES, safeDays, todayKey).map(
      (d, idx) => ({
        ...d,
        dayNumber: completedDays.length + idx + 1,
      })
    );

    const mergedDays = [...completedDays, ...newRemainingDays].map((d, idx) => ({
      ...d,
      dayNumber: idx + 1,
    }));

    onUpdateState({
      ...state,
      activePlan: {
        ...activePlan,
        durationDays: mergedDays.length,
        days: mergedDays,
      },
    });
    setRescheduleMode(false);
    setTablePage(1);
  };

  const handleToggleDayComplete = (dayNumber: number) => {
    if (!activePlan) return;
    let toggledToDone = false;
    let dayPages = 0;

    const nextDays = activePlan.days.map((d) => {
      if (d.dayNumber !== dayNumber) return d;
      const nextDone = !d.completed;
      toggledToDone = nextDone;
      dayPages = d.endPage - d.startPage + 1;
      return {
        ...d,
        completed: nextDone,
        completedAt: nextDone ? Date.now() : undefined,
        completedPrayers: nextDone ? KHATMAH_PRAYER_SEGMENTS.map((p) => p.id) : [],
      };
    });

    if (toggledToDone) {
      void playIslamicReminderEndSound();
      if (dayPages > 0) {
        onAddWirdPages(dayPages);
      }
    }

    onUpdateState({
      ...state,
      activePlan: {
        ...activePlan,
        days: nextDays,
      },
    });
  };

  const handleToggleDayPrayer = (dayNumber: number, prayerId: KhatmahPrayerId) => {
    if (!activePlan) return;
    let completedWholeDay = false;
    let dayPages = 0;

    const nextDays = activePlan.days.map((d) => {
      if (d.dayNumber !== dayNumber) return d;
      const current = new Set<KhatmahPrayerId>(d.completedPrayers || []);
      if (current.has(prayerId)) {
        current.delete(prayerId);
      } else {
        current.add(prayerId);
      }
      const nextList = Array.from(current);
      const allFiveDone = nextList.length === KHATMAH_PRAYER_SEGMENTS.length;
      if (allFiveDone && !d.completed) {
        completedWholeDay = true;
        dayPages = d.endPage - d.startPage + 1;
      }
      return {
        ...d,
        completedPrayers: nextList,
        completed: allFiveDone,
        completedAt: allFiveDone ? Date.now() : undefined,
      };
    });

    if (completedWholeDay) {
      void playIslamicReminderEndSound();
      if (dayPages > 0) {
        onAddWirdPages(dayPages);
      }
    }

    onUpdateState({
      ...state,
      activePlan: {
        ...activePlan,
        days: nextDays,
      },
    });
  };

  const handleArchiveCompletedKhatmah = () => {
    if (!activePlan) return;
    const totalPages = activePlan.endPage - activePlan.startPage + 1;
    onUpdateState({
      activePlan: null,
      completedCount: state.completedCount + 1,
      history: [
        {
          id: activePlan.id,
          title: activePlan.title,
          durationDays: activePlan.durationDays,
          completedAt: Date.now(),
          totalPages,
        },
        ...state.history,
      ].slice(0, 30),
    });
    setPlannerOpen(true);
  };

  const handleDeleteActivePlan = () => {
    onUpdateState({
      ...state,
      activePlan: null,
    });
    setRescheduleMode(false);
    setPlannerOpen(true);
  };

  // Preview math for planner form
  const safePreviewStart = Math.max(1, Math.min(TOTAL_MUSHAF_PAGES, startPage));
  const previewRemainingPages = TOTAL_MUSHAF_PAGES - safePreviewStart + 1;
  const safePreviewDays = Math.max(1, Math.min(previewRemainingPages, Math.round(durationDays) || 1));
  const previewPagesPerDay = previewRemainingPages / safePreviewDays;
  const previewPerPrayer = previewPagesPerDay / 5;
  const previewEndDateKey = addDaysToDateKey(getTodayDateKey(), safePreviewDays - 1);

  // Filtered schedule rows
  const filteredDays = useMemo(() => {
    if (!activePlan) return [];
    if (scheduleFilter === 'completed') return activePlan.days.filter((d) => d.completed);
    if (scheduleFilter === 'remaining') return activePlan.days.filter((d) => !d.completed);
    return activePlan.days;
  }, [activePlan, scheduleFilter]);

  const totalTablePages = Math.max(1, Math.ceil(filteredDays.length / DAYS_PER_TABLE_PAGE));
  const safeTablePage = Math.min(tablePage, totalTablePages);
  const visibleDays = filteredDays.slice(
    (safeTablePage - 1) * DAYS_PER_TABLE_PAGE,
    safeTablePage * DAYS_PER_TABLE_PAGE
  );

  return (
    <div className="space-y-8 animate-noor-in">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-[#5E9E85]/22 bg-gradient-to-l from-[#17241E] to-[#101614] p-7 sm:p-8 text-[#EBF2EE] shadow-md islamic-lattice">
        <IslamicCornerFiligree position="tr" className="text-[#78B89F]/26" />
        <IslamicCornerFiligree position="tl" className="text-[#78B89F]/26" />
        <IslamicArchCrest className="mb-3 text-[#78B89F]/35" />

        {activePlan && planStats ? (
          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2.5 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#78B89F]">
                <span>خطة تختيم القرآن الكريم</span>
                <span aria-hidden="true">·</span>
                <span>{toArabicDigits(planStats.totalDays)} يومًا</span>
                {state.completedCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>الختمات السابقة: {toArabicDigits(state.completedCount)}</span>
                  </>
                )}
              </div>

              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#DCEBE4]">
                {activePlan.title}
              </h1>

              <p className="text-xs sm:text-sm text-[#B7C9C0] leading-relaxed tabular-nums">
                تمت قراءة {toArabicDigits(planStats.completedPages)} من {toArabicDigits(planStats.totalPages)} صفحة
                {' · '}
                أنجزت {toArabicDigits(planStats.completedDays)} يومًا وتبقّى {toArabicDigits(planStats.remainingDays)} يومًا
                {' · '}
                الختم المتوقع: {formatKhatmahDate(planStats.expectedEndDateKey)} ({formatKhatmahHijriDate(planStats.expectedEndDateKey)})
              </p>

              <div className="pt-2 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setPlannerOpen((p) => !p);
                    setRescheduleMode(false);
                  }}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#5E9E85]/35 bg-[#1C2C25] px-4 py-2 text-xs font-bold text-[#DCEBE4] hover:bg-[#24382F] transition-colors"
                >
                  <Plus className="h-3.5 w-3.5 text-[#78B89F]" />
                  <span>{plannerOpen ? 'إغلاق إعداد الخطة' : 'خطة ختمة جديدة'}</span>
                </button>

                {!planStats.isFinished && planStats.remainingDays > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setRescheduleDays(Math.max(3, planStats.remainingDays));
                      setRescheduleMode((p) => !p);
                      setPlannerOpen(false);
                    }}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#5E9E85]/28 bg-transparent px-4 py-2 text-xs font-semibold text-[#C5D8CE] hover:bg-[#5E9E85]/14 transition-colors"
                  >
                    <RefreshCw className="h-3.5 w-3.5 text-[#78B89F]" />
                    <span>تعديل مدة المتبقي</span>
                  </button>
                )}
              </div>
            </div>

            {/* Completion Ring */}
            <div className="relative flex h-28 w-28 shrink-0 items-center justify-center self-center lg:self-auto">
              <svg viewBox="0 0 96 96" className="h-full w-full -rotate-90">
                <circle cx="48" cy="48" r="40" fill="none" stroke="rgba(120,184,159,0.18)" strokeWidth="7" />
                <circle
                  cx="48"
                  cy="48"
                  r="40"
                  fill="none"
                  stroke="#3B8067"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 40}
                  strokeDashoffset={2 * Math.PI * 40 * (1 - planStats.pct / 100)}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute text-center">
                <div className="font-mono text-xl font-bold text-[#DCEBE4] tabular-nums">
                  {toArabicDigits(planStats.pct)}٪
                </div>
                <div className="text-[10px] text-[#96ACA1]">مكتمل</div>
              </div>
            </div>
          </div>
        ) : (
          <div className="relative space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#78B89F]">
              <span>المصحف الشريف · ٦٠٤ صفحة</span>
              {state.completedCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>عدد الختمات المكتملة: {toArabicDigits(state.completedCount)}</span>
                </>
              )}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#DCEBE4]">
              تختيم القرآن الكريم حسب المدة التي تناسبك
            </h1>
            <p className="text-xs sm:text-sm leading-relaxed text-[#B7C9C0]">
              اختر عدد الأيام الذي تريده (أسبوع، أسبوعين، شهر، أو أي مدة مخصصة حتى ٣٦٥ يومًا)، وسنُقسّم لك المصحف يوميًا وبعد كل صلاة مع تحديد السورة والآية بدقة.
            </p>
          </div>
        )}
      </section>

      {/* Finished Khatmah Celebration & Authentic Dua */}
      {activePlan && planStats?.isFinished && (
        <section className="relative overflow-hidden rounded-3xl border border-[#2F6F58]/30 dark:border-[#5E9E85]/35 bg-white dark:bg-[#141D19] p-6 sm:p-8 space-y-5 islamic-lattice">
          <IslamicCornerFiligree position="tr" className="text-[#2F6F58]/24 dark:text-[#78B89F]/24" />
          <IslamicCornerFiligree position="tl" className="text-[#2F6F58]/24 dark:text-[#78B89F]/24" />
          <div className="relative space-y-3 text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-[#2F6F58] dark:text-[#78B89F]">
              <Sparkles className="h-4 w-4" />
              <span>تقبّل الله طاعتكم · تمت بحمد الله ختمة القرآن الكريم</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#19382C] dark:text-[#DCEBE4]">
              دعاء ختم القرآن الكريم
            </h2>
            <p className="font-quran text-xl sm:text-2xl leading-[2.2] text-[#16231D] dark:text-[#EBF2EE]">
              {KHATMAH_COMPLETION_DUA}
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={handleArchiveCompletedKhatmah}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#2F6F58] dark:bg-[#3B8067] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#398268] dark:hover:bg-[#469176] transition"
              >
                <Check className="h-4 w-4" />
                <span>حفظ في سجل الختمات وبدء ختمة جديدة</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Reschedule Remaining Days Form */}
      {rescheduleMode && activePlan && planStats && !planStats.isFinished && (
        <section className="rounded-3xl border border-[#2F6F58]/20 dark:border-[#5E9E85]/22 bg-white dark:bg-[#141D19] p-6 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#19382C] dark:text-[#DCEBE4]">
                إعادة جدولة الصفحات المتبقية ({toArabicDigits(planStats.remainingPages)} صفحة)
              </h2>
              <p className="mt-1 text-xs text-[#526D61] dark:text-[#96ACA1]">
                سيتم الحفاظ على الأيام التي أتممتها، وإعادة توزيع المتبقي بدءًا من اليوم.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRescheduleMode(false)}
              className="min-h-[40px] rounded-xl border border-[#2F6F58]/20 dark:border-[#5E9E85]/20 px-4 py-1.5 text-xs font-semibold text-[#526D61] dark:text-[#96ACA1]"
            >
              إلغاء
            </button>
          </div>

          <form onSubmit={handleRescheduleRemaining} className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
            <div className="sm:col-span-5 space-y-2">
              <label htmlFor="reschedule-days" className="block text-xs font-semibold text-[#526D61] dark:text-[#96ACA1]">
                عدد الأيام الجديدة للمتبقي
              </label>
              <input
                id="reschedule-days"
                type="number"
                min={1}
                max={Math.min(365, planStats.remainingPages)}
                value={rescheduleDays}
                onChange={(e) => setRescheduleDays(Math.max(1, Number(e.target.value) || 1))}
                className="h-11 w-full rounded-xl border border-[#2F6F58]/22 dark:border-[#5E9E85]/24 bg-[#F1F5F0] dark:bg-[#0F1613] px-3.5 text-sm font-bold text-[#16231D] dark:text-[#EBF2EE] tabular-nums focus:border-[#2F6F58] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-4 text-xs text-[#526D61] dark:text-[#96ACA1] py-2 tabular-nums">
              المعدل الجديد: ~{toArabicDigits((planStats.remainingPages / Math.max(1, rescheduleDays)).toFixed(1))} صفحة يوميًا
            </div>

            <div className="sm:col-span-3">
              <button
                type="submit"
                className="min-h-[44px] w-full rounded-xl bg-[#2F6F58] dark:bg-[#3B8067] px-5 py-2 text-xs font-bold text-white hover:bg-[#398268] dark:hover:bg-[#469176] transition"
              >
                تحديث الجدول
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Create / Customize Khatmah Planner */}
      {plannerOpen && (
        <section className="rounded-3xl border border-[#2F6F58]/16 dark:border-[#5E9E85]/18 bg-white dark:bg-[#141D19] p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#19382C] dark:text-[#DCEBE4]">
                إعداد خطة ختمة جديدة
              </h2>
              <p className="mt-1 text-xs text-[#526D61] dark:text-[#96ACA1]">
                اختر المدة الجاهزة أو اكتب أي عدد من الأيام يناسبك وسيتولى التطبيق حساب الورد اليومي وتقسيمه بدقة.
              </p>
            </div>
            {activePlan && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDeleteActivePlan}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-red-500/25 px-3.5 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>حذف الحالية</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPlannerOpen(false)}
                  className="min-h-[40px] rounded-xl border border-[#2F6F58]/20 dark:border-[#5E9E85]/20 px-4 py-1.5 text-xs font-semibold text-[#526D61] dark:text-[#96ACA1]"
                >
                  إغلاق
                </button>
              </div>
            )}
          </div>

          <form onSubmit={handleCreatePlan} className="space-y-6">
            {/* Quick Duration Presets */}
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-[#526D61] dark:text-[#96ACA1]">
                مدد مقترحة شائعة:
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {KHATMAH_PRESETS.map((preset) => {
                  const selected = durationDays === preset.days;
                  return (
                    <button
                      key={preset.days}
                      type="button"
                      onClick={() => setDurationDays(preset.days)}
                      className={`min-h-[68px] rounded-2xl border p-3.5 text-right transition-colors ${
                        selected
                          ? 'border-[#2F6F58] dark:border-[#5E9E85] bg-[#2F6F58] dark:bg-[#3B8067] text-white'
                          : 'border-[#2F6F58]/16 dark:border-[#5E9E85]/18 bg-[#F1F5F0] dark:bg-[#0F1613] text-[#16231D] dark:text-[#EBF2EE] hover:border-[#2F6F58]/40'
                      }`}
                    >
                      <div className="text-sm font-bold tabular-nums">{preset.label}</div>
                      <div className={`mt-1 text-[11px] ${selected ? 'text-white/85' : 'text-[#526D61] dark:text-[#96ACA1]'}`}>
                        {preset.sub}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Days Slider + Input + Title + Start Point */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5 rounded-2xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-[#F1F5F0] dark:bg-[#0F1613] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <label htmlFor="custom-khatmah-days" className="text-xs font-bold text-[#19382C] dark:text-[#DCEBE4]">
                    أو حدد المدة التي تريدها (بالأيام)
                  </label>
                  <span className="text-sm font-bold text-[#2F6F58] dark:text-[#78B89F] tabular-nums">
                    {toArabicDigits(durationDays)} يومًا
                  </span>
                </div>
                <input
                  type="range"
                  min={3}
                  max={Math.min(365, previewRemainingPages)}
                  value={Math.min(durationDays, previewRemainingPages)}
                  onChange={(e) => setDurationDays(Number(e.target.value))}
                  className="w-full accent-[#3B8067]"
                />
                <div className="flex items-center gap-3">
                  <input
                    id="custom-khatmah-days"
                    type="number"
                    min={1}
                    max={365}
                    value={durationDays}
                    onChange={(e) => setDurationDays(Math.max(1, Math.min(365, Number(e.target.value) || 1)))}
                    className="h-11 w-28 rounded-xl border border-[#2F6F58]/22 dark:border-[#5E9E85]/24 bg-white dark:bg-[#141D19] px-3 text-center text-sm font-bold text-[#16231D] dark:text-[#EBF2EE] tabular-nums focus:border-[#2F6F58] focus:outline-none"
                  />
                  <span className="text-xs text-[#526D61] dark:text-[#96ACA1]">
                    يمكنك اختيار أي مدة من ٣ أيام إلى ٣٦٥ يومًا (سنة).
                  </span>
                </div>
              </div>

              <div className="lg:col-span-4 rounded-2xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-[#F1F5F0] dark:bg-[#0F1613] p-5 space-y-3">
                <label htmlFor="khatmah-start-juz" className="block text-xs font-bold text-[#19382C] dark:text-[#DCEBE4]">
                  نقطة بداية الختمة
                </label>
                <select
                  id="khatmah-start-juz"
                  value={startPage}
                  onChange={(e) => setStartPage(Number(e.target.value))}
                  className="h-11 w-full rounded-xl border border-[#2F6F58]/22 dark:border-[#5E9E85]/24 bg-white dark:bg-[#141D19] px-3 text-xs font-semibold text-[#16231D] dark:text-[#EBF2EE] focus:border-[#2F6F58] focus:outline-none"
                >
                  <option value={1}>من بداية المصحف (سورة الفاتحة · صفحة ١)</option>
                  {lastRead && lastRead.page > 1 && (
                    <option value={lastRead.page}>
                      من آخر موضع قراءة ({lastRead.surahName} · صفحة {toArabicDigits(lastRead.page)})
                    </option>
                  )}
                  {Array.from({ length: 30 }, (_, idx) => idx + 1).map((juzNum) => {
                    const p = juzStartPages[juzNum] || (juzNum - 1) * 20 + 2;
                    return (
                      <option key={juzNum} value={p}>
                        من الجزء {toArabicDigits(juzNum)} (صفحة {toArabicDigits(p)})
                      </option>
                    );
                  })}
                </select>
                <p className="text-[11px] text-[#526D61] dark:text-[#96ACA1]">
                  إجمالي الصفحات المطلوبة: {toArabicDigits(previewRemainingPages)} صفحة
                </p>
              </div>

              <div className="lg:col-span-3 rounded-2xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-[#F1F5F0] dark:bg-[#0F1613] p-5 space-y-3">
                <label htmlFor="khatmah-title" className="block text-xs font-bold text-[#19382C] dark:text-[#DCEBE4]">
                  اسم الختمة
                </label>
                <input
                  id="khatmah-title"
                  type="text"
                  value={planTitle}
                  onChange={(e) => setPlanTitle(e.target.value)}
                  placeholder="ختمة القرآن الكريم"
                  className="h-11 w-full rounded-xl border border-[#2F6F58]/22 dark:border-[#5E9E85]/24 bg-white dark:bg-[#141D19] px-3 text-xs font-semibold text-[#16231D] dark:text-[#EBF2EE] focus:border-[#2F6F58] focus:outline-none"
                />
                <div className="flex flex-wrap gap-1.5">
                  {['ختمة الشهر', 'ختمة رمضان', 'ختمة التدبر'].map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setPlanTitle(name)}
                      className="rounded-lg border border-[#2F6F58]/18 dark:border-[#5E9E85]/20 px-2 py-1 text-[11px] text-[#526D61] dark:text-[#96ACA1] hover:text-[#19382C] dark:hover:text-[#DCEBE4]"
                    >
                      {name}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Live Calculation Preview Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border border-[#2F6F58]/22 dark:border-[#5E9E85]/24 bg-[#EFF5F1] dark:bg-[#101815] p-5">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-8">
                <div>
                  <div className="text-[11px] text-[#526D61] dark:text-[#96ACA1]">المعدل اليومي</div>
                  <div className="mt-0.5 text-base font-bold text-[#19382C] dark:text-[#DCEBE4] tabular-nums">
                    ~{toArabicDigits(previewPagesPerDay.toFixed(1))} صفحة/يوم
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#526D61] dark:text-[#96ACA1]">بعد كل صلاة</div>
                  <div className="mt-0.5 text-base font-bold text-[#2F6F58] dark:text-[#78B89F] tabular-nums">
                    ~{toArabicDigits(Math.max(0.5, previewPerPrayer).toFixed(1))} صفحات
                  </div>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <div className="text-[11px] text-[#526D61] dark:text-[#96ACA1]">تاريخ الختم المتوقع</div>
                  <div className="mt-0.5 text-sm font-bold text-[#19382C] dark:text-[#DCEBE4]">
                    {formatKhatmahDate(previewEndDateKey)} · {formatKhatmahHijriDate(previewEndDateKey)}
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#2F6F58] dark:bg-[#3B8067] px-7 py-2.5 text-sm font-bold text-white hover:bg-[#398268] dark:hover:bg-[#469176] transition"
              >
                <BookOpen className="h-4 w-4" />
                <span>{activePlan ? 'اعتماد الخطة الجديدة' : 'بدء خطة الختمة'}</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Active Day Focus Card */}
      {activePlan && planStats?.currentDay && !planStats.isFinished && (
        <section className="rounded-3xl border border-[#2F6F58]/16 dark:border-[#5E9E85]/18 bg-white dark:bg-[#141D19] p-6 sm:p-8 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#2F6F58] dark:text-[#78B89F]">
                <Calendar className="h-3.5 w-3.5" />
                <span>الورد الحالي في الختمة</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  اليوم {toArabicDigits(planStats.currentDay.dayNumber)} من {toArabicDigits(planStats.totalDays)}
                </span>
                <span aria-hidden="true">·</span>
                <span>{formatKhatmahDate(planStats.currentDay.dateKey)}</span>
              </div>

              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#19382C] dark:text-[#DCEBE4] tabular-nums">
                الصفحات {toArabicDigits(planStats.currentDay.startPage)} إلى {toArabicDigits(planStats.currentDay.endPage)}{' '}
                ({toArabicDigits(planStats.currentDay.endPage - planStats.currentDay.startPage + 1)} صفحة)
              </h2>

              <p className="text-sm text-[#3E584D] dark:text-[#B7C9C0]">
                {loadingQuran ? 'جاري تحديد السور والآيات...' : getDayBoundsText(planStats.currentDay)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => openDayInQuran(planStats.currentDay!)}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-[#2F6F58]/24 dark:border-[#5E9E85]/26 px-5 py-2.5 text-xs font-bold text-[#19382C] dark:text-[#DCEBE4] hover:bg-[#2F6F58]/10 dark:hover:bg-[#5E9E85]/14 transition-colors"
              >
                <BookOpen className="h-4 w-4 text-[#2F6F58] dark:text-[#78B89F]" />
                <span>فتح في المصحف</span>
              </button>

              <button
                type="button"
                onClick={() => handleToggleDayComplete(planStats.currentDay!.dayNumber)}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#2F6F58] dark:bg-[#3B8067] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#398268] dark:hover:bg-[#469176] transition"
              >
                <Check className="h-4 w-4" />
                <span>أتممت ورد اليوم</span>
              </button>
            </div>
          </div>

          {/* 5-Prayer Breakdown for the Active Day */}
          <div className="border-t border-[#2F6F58]/12 dark:border-[#5E9E85]/14 pt-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#526D61] dark:text-[#96ACA1]">
              <span className="font-semibold text-[#19382C] dark:text-[#DCEBE4]">
                توزيع ورد اليوم على الصلوات الخمس (اختياري للمتابعة السريعة)
              </span>
              <span className="tabular-nums">
                ~{toArabicDigits(((planStats.currentDay.endPage - planStats.currentDay.startPage + 1) / 5).toFixed(1))} صفحة بعد كل صلاة
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {KHATMAH_PRAYER_SEGMENTS.map((prayer) => {
                const checked = (planStats.currentDay?.completedPrayers || []).includes(prayer.id);
                return (
                  <button
                    key={prayer.id}
                    type="button"
                    onClick={() => handleToggleDayPrayer(planStats.currentDay!.dayNumber, prayer.id)}
                    className={`flex min-h-[48px] items-center justify-between rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors ${
                      checked
                        ? 'border-[#2F6F58] dark:border-[#5E9E85] bg-[#2F6F58]/14 dark:bg-[#3B8067]/24 text-[#19382C] dark:text-[#DCEBE4]'
                        : 'border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-[#F1F5F0] dark:bg-[#0F1613] text-[#526D61] dark:text-[#96ACA1] hover:text-[#19382C] dark:hover:text-[#DCEBE4]'
                    }`}
                  >
                    <span>{prayer.label}</span>
                    <span className="flex h-5 w-5 items-center justify-center rounded-full border border-current">
                      {checked && <Check className="h-3 w-3" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Complete Khatmah Schedule Table */}
      {activePlan && (
        <section className="rounded-3xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-white dark:bg-[#141D19] p-6 sm:p-8 space-y-5">
          <IslamicDivider label="جدول أيام الختمة" className="text-[#2F6F58]/35 dark:text-[#78B89F]/35" />

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-1 rounded-xl bg-[#EEF2EC] dark:bg-[#0F1613] p-1">
              {(
                [
                  { id: 'all', label: `الكل (${toArabicDigits(activePlan.days.length)})` },
                  {
                    id: 'remaining',
                    label: `المتبقي (${toArabicDigits(activePlan.days.filter((d) => !d.completed).length)})`,
                  },
                  {
                    id: 'completed',
                    label: `المكتمل (${toArabicDigits(activePlan.days.filter((d) => d.completed).length)})`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setScheduleFilter(tab.id);
                    setTablePage(1);
                  }}
                  className={`min-h-[40px] rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                    scheduleFilter === tab.id
                      ? 'bg-[#2F6F58] dark:bg-[#3B8067] text-white'
                      : 'text-[#526D61] dark:text-[#96ACA1] hover:text-[#16231D] dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {totalTablePages > 1 && (
              <div className="flex items-center gap-2 text-xs text-[#526D61] dark:text-[#96ACA1] tabular-nums">
                <button
                  type="button"
                  disabled={safeTablePage <= 1}
                  onClick={() => setTablePage((p) => Math.max(1, p - 1))}
                  aria-label="الصفحة السابقة"
                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[#2F6F58]/18 dark:border-[#5E9E85]/20 disabled:opacity-35"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <span>
                  صفحة {toArabicDigits(safeTablePage)} من {toArabicDigits(totalTablePages)}
                </span>
                <button
                  type="button"
                  disabled={safeTablePage >= totalTablePages}
                  onClick={() => setTablePage((p) => Math.min(totalTablePages, p + 1))}
                  aria-label="الصفحة التالية"
                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[#2F6F58]/18 dark:border-[#5E9E85]/20 disabled:opacity-35"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          {visibleDays.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#526D61] dark:text-[#96ACA1]">
              لا توجد أيام ضمن هذا التصنيف حاليًا.
            </p>
          ) : (
            <div className="divide-y divide-[#2F6F58]/12 dark:divide-[#5E9E85]/12">
              {visibleDays.map((day) => {
                const isCurrent = planStats?.currentDay?.dayNumber === day.dayNumber && !day.completed;
                const pagesCount = day.endPage - day.startPage + 1;
                return (
                  <div
                    key={day.dayNumber}
                    className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 py-4 px-3 rounded-xl transition-colors ${
                      isCurrent ? 'bg-[#EFF5F1] dark:bg-[#19241F]' : ''
                    }`}
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <IslamicRosetteBadge sizeClass="h-10 w-10 mt-0.5">
                        {toArabicDigits(day.dayNumber)}
                      </IslamicRosetteBadge>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#19382C] dark:text-[#DCEBE4] tabular-nums">
                          <span>{formatKhatmahDate(day.dateKey)}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            صفحة {toArabicDigits(day.startPage)} – {toArabicDigits(day.endPage)} ({toArabicDigits(pagesCount)} ص)
                          </span>
                          {isCurrent && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#2F6F58] dark:text-[#78B89F]">الورد الحالي</span>
                            </>
                          )}
                        </div>
                        <div className="text-xs text-[#526D61] dark:text-[#96ACA1] truncate">
                          {getDayBoundsText(day)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-auto">
                      <button
                        type="button"
                        onClick={() => openDayInQuran(day)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#2F6F58]/20 dark:border-[#5E9E85]/22 px-3.5 py-1.5 text-xs font-semibold text-[#19382C] dark:text-[#DCEBE4] hover:bg-[#2F6F58]/10 transition-colors"
                      >
                        <BookOpen className="h-3.5 w-3.5 text-[#2F6F58] dark:text-[#78B89F]" />
                        <span>قراءة</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleDayComplete(day.dayNumber)}
                        className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-bold transition-colors ${
                          day.completed
                            ? 'bg-[#2F6F58]/15 dark:bg-[#3B8067]/28 text-[#19382C] dark:text-[#DCEBE4] border border-[#2F6F58]/30 dark:border-[#5E9E85]/35'
                            : 'bg-[#2F6F58] dark:bg-[#3B8067] text-white hover:bg-[#398268] dark:hover:bg-[#469176]'
                        }`}
                      >
                        {day.completed ? <RotateCcw className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
                        <span>{day.completed ? 'مكتمل' : 'إتمام'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Completed Khatmah History */}
      {state.history.length > 0 && (
        <section className="rounded-3xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-white dark:bg-[#141D19] p-6 sm:p-7 space-y-4">
          <h2 className="text-base font-bold text-[#19382C] dark:text-[#DCEBE4]">
            سجل الختمات المكتملة ({toArabicDigits(state.completedCount)})
          </h2>
          <div className="divide-y divide-[#2F6F58]/10 dark:divide-[#5E9E85]/12">
            {state.history.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                <div className="font-bold text-[#16231D] dark:text-[#EBF2EE]">{item.title}</div>
                <div className="text-[#526D61] dark:text-[#96ACA1] tabular-nums">
                  {toArabicDigits(item.durationDays)} يومًا · {toArabicDigits(item.totalPages)} صفحة ·{' '}
                  {new Intl.DateTimeFormat('ar-EG', { dateStyle: 'medium' }).format(new Date(item.completedAt))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
