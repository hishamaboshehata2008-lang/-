import React from 'react';
import { Check, Minus, Plus, RotateCcw } from 'lucide-react';
import { IslamicArchCrest, IslamicCornerFiligree } from '@/src/components/IslamicOrnaments';
import { playIslamicReminderEndSound } from '@/src/services/notificationService';
import { toArabicDigits } from '@/src/services/quranService';
import type { WirdState } from '@/src/types/noor';

interface WirdViewProps {
  state: WirdState;
  completionPct: number;
  onUpdateState: (next: WirdState) => void;
  onArchiveAndResetToday: () => void;
}

export const WirdView: React.FC<WirdViewProps> = ({
  state,
  completionPct,
  onUpdateState,
  onArchiveAndResetToday,
}) => {
  const { today, history, dailyPageGoal } = state;

  const setGoal = (goal: number) => {
    const safeGoal = Math.max(1, Math.min(100, goal));
    onUpdateState({
      ...state,
      dailyPageGoal: safeGoal,
      today: { ...today, pageGoal: safeGoal },
    });
  };

  const adjustPages = (delta: number) => {
    const nextPages = Math.max(0, today.pagesRead + delta);
    if (delta > 0 && today.pagesRead < dailyPageGoal && nextPages >= dailyPageGoal) {
      void playIslamicReminderEndSound();
    }
    onUpdateState({
      ...state,
      today: {
        ...today,
        pagesRead: nextPages,
      },
    });
  };

  const toggleAdhkarFlag = (which: 'adhkarMorningDone' | 'adhkarEveningDone') => {
    const nextVal = !today[which];
    if (nextVal) {
      void playIslamicReminderEndSound();
    }
    onUpdateState({
      ...state,
      today: {
        ...today,
        [which]: nextVal,
      },
    });
  };

  const recent7 = [today, ...history].slice(0, 7);

  return (
    <div className="space-y-8 animate-noor-in">
      <section className="relative overflow-hidden rounded-3xl border border-[#5E9E85]/22 bg-gradient-to-l from-[#17241E] to-[#101614] p-7 sm:p-8 text-[#EBF2EE] shadow-md islamic-lattice">
        <IslamicCornerFiligree position="tr" className="text-[#78B89F]/26" />
        <IslamicCornerFiligree position="tl" className="text-[#78B89F]/26" />
        <IslamicArchCrest className="mb-3 text-[#78B89F]/35" />
        <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#78B89F]">الورد اليومي للعبادة</div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#DCEBE4]">
              نسبة إنجاز اليوم: {toArabicDigits(completionPct)}٪
            </h1>
            <p className="text-xs text-[#B7C9C0]">
              تلاوة القرآن ({toArabicDigits(today.pagesRead)}/{toArabicDigits(dailyPageGoal)} صفحات) · أذكار الصباح والمساء · التسبيح ({toArabicDigits(today.tasbeehCount)})
            </p>
          </div>

          <div className="relative flex h-24 w-24 shrink-0 items-center justify-center self-center sm:self-auto">
            <svg viewBox="0 0 88 88" className="h-full w-full -rotate-90">
              <circle cx="44" cy="44" r="37" fill="none" stroke="rgba(120,184,159,0.18)" strokeWidth="7" />
              <circle
                cx="44"
                cy="44"
                r="37"
                fill="none"
                stroke="#3B8067"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 37}
                strokeDashoffset={2 * Math.PI * 37 * (1 - completionPct / 100)}
                className="transition-all duration-500"
              />
            </svg>
            <span className="absolute font-mono text-lg font-bold text-[#DCEBE4] tabular-nums">
              {toArabicDigits(completionPct)}٪
            </span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 rounded-3xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-white dark:bg-[#141D19] p-6 sm:p-7 space-y-6">
          <div>
            <h2 className="text-base font-bold text-[#19382C] dark:text-[#DCEBE4]">
              ورد تلاوة القرآن الكريم
            </h2>
            <p className="mt-1 text-xs text-[#526D61] dark:text-[#96ACA1]">
              حدّد عدد الصفحات اليومي وتابع ما قرأته.
            </p>
          </div>

          <div>
            <div className="mb-2.5 text-xs font-semibold text-[#526D61] dark:text-[#96ACA1]">
              الهدف اليومي (صفحات):
            </div>
            <div className="flex flex-wrap gap-2.5">
              {[2, 4, 6, 10, 20].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGoal(g)}
                  className={`min-h-[42px] rounded-xl border px-4 py-1.5 text-xs font-bold transition-colors ${
                    dailyPageGoal === g
                      ? 'border-[#2F6F58] dark:border-[#3B8067] bg-[#2F6F58] dark:bg-[#3B8067] text-white'
                      : 'border-[#2F6F58]/18 dark:border-[#5E9E85]/18 text-[#526D61] dark:text-[#C5D8CE]'
                  }`}
                >
                  {toArabicDigits(g)} صفحات
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-[#F1F5F0] dark:bg-[#0F1613] p-5">
            <div>
              <div className="text-xs text-[#526D61] dark:text-[#96ACA1]">الصفحات المقروءة اليوم</div>
              <div className="mt-1 text-2xl font-bold text-[#19382C] dark:text-[#DCEBE4] tabular-nums">
                {toArabicDigits(today.pagesRead)} / {toArabicDigits(dailyPageGoal)}
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => adjustPages(-1)}
                aria-label="إنقاص صفحة"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#2F6F58]/22 dark:border-[#5E9E85]/22 text-[#19382C] dark:text-[#DCEBE4] hover:bg-[#2F6F58]/10"
              >
                <Minus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => adjustPages(1)}
                aria-label="إضافة صفحة"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#2F6F58] dark:bg-[#3B8067] text-white hover:bg-[#398268] dark:hover:bg-[#469176]"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>

        <section className="lg:col-span-6 rounded-3xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-white dark:bg-[#141D19] p-6 sm:p-7 space-y-5">
          <h2 className="text-base font-bold text-[#19382C] dark:text-[#DCEBE4]">
            الأذكار والتسبيح اليومي
          </h2>

          <button
            type="button"
            onClick={() => toggleAdhkarFlag('adhkarMorningDone')}
            className={`flex min-h-[56px] w-full items-center justify-between rounded-xl border px-5 py-3.5 text-right transition-colors ${
              today.adhkarMorningDone
                ? 'border-[#2F6F58]/35 dark:border-[#5E9E85]/35 bg-[#2F6F58]/10 dark:bg-[#3B8067]/18 text-[#19382C] dark:text-[#DCEBE4]'
                : 'border-[#2F6F58]/14 dark:border-[#5E9E85]/14 bg-[#F1F5F0] dark:bg-[#0F1613] text-[#16231D] dark:text-[#EBF2EE]'
            }`}
          >
            <span className="text-sm font-bold">أذكار الصباح</span>
            <span className="flex h-6 w-6 items-center justify-center rounded-full border border-current">
              {today.adhkarMorningDone && <Check className="h-4 w-4" />}
            </span>
          </button>

          <button
            type="button"
            onClick={() => toggleAdhkarFlag('adhkarEveningDone')}
            className={`flex min-h-[56px] w-full items-center justify-between rounded-xl border px-5 py-3.5 text-right transition-colors ${
              today.adhkarEveningDone
                ? 'border-[#2F6F58]/35 dark:border-[#5E9E85]/35 bg-[#2F6F58]/10 dark:bg-[#3B8067]/18 text-[#19382C] dark:text-[#DCEBE4]'
                : 'border-[#2F6F58]/14 dark:border-[#5E9E85]/14 bg-[#F1F5F0] dark:bg-[#0F1613] text-[#16231D] dark:text-[#EBF2EE]'
            }`}
          >
            <span className="text-sm font-bold">أذكار المساء</span>
            <span className="flex h-6 w-6 items-center justify-center rounded-full border border-current">
              {today.adhkarEveningDone && <Check className="h-4 w-4" />}
            </span>
          </button>

          <div className="flex items-center justify-between rounded-xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/14 bg-[#F1F5F0] dark:bg-[#0F1613] px-5 py-3.5">
            <div>
              <div className="text-sm font-bold text-[#16231D] dark:text-[#EBF2EE]">التسبيح اليومي</div>
              <div className="text-xs text-[#526D61] dark:text-[#96ACA1]">يُحتسب تلقائيًا من السبحة والأذكار</div>
            </div>
            <span className="text-base font-bold text-[#2F6F58] dark:text-[#78B89F] tabular-nums">
              {toArabicDigits(today.tasbeehCount)} تسبيحة
            </span>
          </div>

          <button
            type="button"
            onClick={onArchiveAndResetToday}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#2F6F58]/20 dark:border-[#5E9E85]/20 px-4 py-2 text-xs font-semibold text-[#526D61] dark:text-[#96ACA1] hover:text-[#19382C] dark:hover:text-[#DCEBE4]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>حفظ سجل اليوم وبدء عداد جديد</span>
          </button>
        </section>
      </div>

      <section className="rounded-3xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-white dark:bg-[#141D19] p-6 sm:p-7 space-y-4">
        <h2 className="text-base font-bold text-[#19382C] dark:text-[#DCEBE4]">السجل اليومي والأسبوعي</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-[#2F6F58]/14 dark:border-[#5E9E85]/14 text-[#526D61] dark:text-[#96ACA1]">
                <th className="py-3 pl-4 font-semibold">التاريخ</th>
                <th className="py-3 pl-4 font-semibold">صفحات القرآن</th>
                <th className="py-3 pl-4 font-semibold">أذكار الصباح</th>
                <th className="py-3 pl-4 font-semibold">أذكار المساء</th>
                <th className="py-3 font-semibold">التسبيح</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2F6F58]/10 dark:divide-[#5E9E85]/10">
              {recent7.map((rec) => (
                <tr key={rec.date}>
                  <td className="py-3.5 pl-4 font-semibold tabular-nums">{rec.date}</td>
                  <td className="py-3.5 pl-4 tabular-nums">
                    {toArabicDigits(rec.pagesRead)} / {toArabicDigits(rec.pageGoal)}
                  </td>
                  <td className="py-3.5 pl-4">{rec.adhkarMorningDone ? 'مكتمل' : '—'}</td>
                  <td className="py-3.5 pl-4">{rec.adhkarEveningDone ? 'مكتمل' : '—'}</td>
                  <td className="py-3.5 font-bold text-[#2F6F58] dark:text-[#78B89F] tabular-nums">
                    {toArabicDigits(rec.tasbeehCount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
