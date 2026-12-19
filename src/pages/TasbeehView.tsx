import React from 'react';
import { RotateCcw, Smartphone, Volume2, VolumeX } from 'lucide-react';
import { IslamicArchCrest, IslamicCornerFiligree } from '@/src/components/IslamicOrnaments';
import { TASBEEH_PHRASES } from '@/src/data/adhkar';
import { playTasbeehClickSound } from '@/src/services/notificationService';
import { toArabicDigits } from '@/src/services/quranService';
import { getTodayDateKey } from '@/src/services/storage';
import type { TasbeehState } from '@/src/types/noor';

interface TasbeehViewProps {
  state: TasbeehState;
  onUpdateState: (next: TasbeehState) => void;
  onRecordWirdTasbeeh: (delta: number) => void;
}

export const TasbeehView: React.FC<TasbeehViewProps> = ({
  state,
  onUpdateState,
  onRecordWirdTasbeeh,
}) => {
  const todayKey = getTodayDateKey();
  const todayCount = state.dailyLogs.find((l) => l.date === todayKey)?.count || 0;

  const activePhraseText =
    state.selectedPhraseId === 'custom'
      ? state.customPhrase.trim() || 'سبحان الله'
      : TASBEEH_PHRASES.find((p) => p.id === state.selectedPhraseId)?.text || TASBEEH_PHRASES[0].text;

  const progressPct =
    state.target > 0 ? Math.min(100, Math.round((state.currentCount / state.target) * 100)) : 0;

  const handleTap = () => {
    const nextCount = state.currentCount + 1;
    const hitTarget = state.target > 0 && nextCount === state.target;

    if (state.soundEnabled) {
      playTasbeehClickSound(hitTarget);
    }
    if (state.hapticEnabled && typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(hitTarget ? [30, 40, 30] : 18);
      } catch {
        // Ignore WebView vibration restrictions
      }
    }

    const existingToday = state.dailyLogs.find((l) => l.date === todayKey);
    const updatedLogs = existingToday
      ? state.dailyLogs.map((l) => (l.date === todayKey ? { ...l, count: l.count + 1 } : l))
      : [{ date: todayKey, count: 1 }, ...state.dailyLogs].slice(0, 30);

    onUpdateState({
      ...state,
      currentCount: nextCount,
      totalAllTime: state.totalAllTime + 1,
      dailyLogs: updatedLogs,
    });
    onRecordWirdTasbeeh(1);
  };

  const handleReset = () => {
    onUpdateState({
      ...state,
      currentCount: 0,
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start animate-noor-in">
      <section className="lg:col-span-7 relative overflow-hidden rounded-3xl border border-[#5E9E85]/22 bg-[#121916] p-7 sm:p-9 text-center text-[#EBF2EE] shadow-md">
        <img
          src="/src/assets/images/noor_tasbeeh_beads_1797606131468.jpg"
          alt="مسبحة فاخرة"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-12"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#111815]/88 via-[#101614]/94 to-[#0C110F]/96"
        />
        <IslamicCornerFiligree position="tr" className="z-10 text-[#78B89F]/26" />
        <IslamicCornerFiligree position="tl" className="z-10 text-[#78B89F]/26" />
        <IslamicCornerFiligree position="br" className="z-10 text-[#78B89F]/22" />
        <IslamicCornerFiligree position="bl" className="z-10 text-[#78B89F]/22" />

        <div className="relative z-10 flex flex-col items-center">
          <IslamicArchCrest className="mb-2 text-[#78B89F]/35" />
          <div className="text-xs font-semibold text-[#78B89F]">الذكر الحالي</div>
          <h1 className="mt-2.5 font-quran text-2xl sm:text-3xl text-[#DCEBE4] leading-relaxed">
            {activePhraseText}
          </h1>

          <div className="mt-6 flex items-center gap-1.5 rounded-xl bg-[#0C110F]/65 p-1.5 border border-[#5E9E85]/18">
            {([33, 99, 1000, 0] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => onUpdateState({ ...state, target: t })}
                className={`min-h-[40px] rounded-lg px-4 py-1.5 text-xs font-bold transition-colors ${
                  state.target === t
                    ? 'bg-[#3B8067] text-white'
                    : 'text-[#B7C9C0] hover:text-white'
                }`}
              >
                {t === 0 ? 'مفتوح' : toArabicDigits(t)}
              </button>
            ))}
          </div>

          <div className="relative my-9 flex items-center justify-center">
            <svg viewBox="0 0 220 220" className="h-56 w-56 -rotate-90">
              <circle
                cx="110"
                cy="110"
                r="98"
                fill="none"
                stroke="rgba(120,184,159,0.16)"
                strokeWidth="8"
              />
              {state.target > 0 && (
                <circle
                  cx="110"
                  cy="110"
                  r="98"
                  fill="none"
                  stroke="#3B8067"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 98}
                  strokeDashoffset={2 * Math.PI * 98 * (1 - progressPct / 100)}
                  className="transition-all duration-150"
                />
              )}
            </svg>

            <button
              type="button"
              onClick={handleTap}
              aria-label="اضغط للتسبيح"
              className="absolute flex h-44 w-44 flex-col items-center justify-center rounded-full border border-[#5E9E85]/35 bg-gradient-to-b from-[#18231E] to-[#0E1512] shadow-lg transition-transform active:scale-95 hover:border-[#78B89F]/55"
            >
              <span className="font-mono text-5xl font-bold text-[#DCEBE4] tabular-nums">
                {toArabicDigits(state.currentCount)}
              </span>
              <span className="mt-2 text-xs text-[#96ACA1]">
                {state.target > 0 ? `الهدف ${toArabicDigits(state.target)}` : 'اضغط للتسبيح'}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#5E9E85]/22 bg-[#0C110F]/55 px-4 py-2 text-xs font-bold text-[#DCEBE4] hover:bg-[#3B8067]/20"
            >
              <RotateCcw className="h-4 w-4" />
              <span>تصفير العداد</span>
            </button>

            <button
              type="button"
              onClick={() => onUpdateState({ ...state, soundEnabled: !state.soundEnabled })}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold transition-colors ${
                state.soundEnabled
                  ? 'border-[#5E9E85]/35 bg-[#3B8067]/22 text-[#DCEBE4]'
                  : 'border-[#5E9E85]/16 text-[#96ACA1]'
              }`}
            >
              {state.soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              <span>الصوت</span>
            </button>

            <button
              type="button"
              onClick={() => onUpdateState({ ...state, hapticEnabled: !state.hapticEnabled })}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold transition-colors ${
                state.hapticEnabled
                  ? 'border-[#5E9E85]/35 bg-[#3B8067]/22 text-[#DCEBE4]'
                  : 'border-[#5E9E85]/16 text-[#96ACA1]'
              }`}
            >
              <Smartphone className="h-4 w-4" />
              <span>الاهتزاز</span>
            </button>
          </div>
        </div>
      </section>

      <section className="lg:col-span-5 space-y-6">
        <div className="rounded-3xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-white dark:bg-[#141D19] p-6 space-y-4">
          <h2 className="text-base font-bold text-[#19382C] dark:text-[#DCEBE4]">اختيار الذكر</h2>
          <div className="grid grid-cols-1 gap-2.5">
            {TASBEEH_PHRASES.map((phrase) => {
              const active = state.selectedPhraseId === phrase.id;
              return (
                <button
                  key={phrase.id}
                  type="button"
                  onClick={() => onUpdateState({ ...state, selectedPhraseId: phrase.id })}
                  className={`min-h-[46px] rounded-xl border px-4 py-2.5 text-right text-sm font-semibold transition-colors ${
                    active
                      ? 'border-[#2F6F58] dark:border-[#5E9E85] bg-[#2F6F58]/10 dark:bg-[#3B8067]/20 text-[#19382C] dark:text-[#DCEBE4]'
                      : 'border-[#2F6F58]/12 dark:border-[#5E9E85]/14 bg-[#F1F5F0] dark:bg-[#0F1613] text-[#16231D] dark:text-[#EBF2EE]'
                  }`}
                >
                  {phrase.text}
                </button>
              );
            })}
          </div>

          <div className="pt-2">
            <label htmlFor="custom-dhikr" className="mb-1.5 block text-xs font-semibold text-[#526D61] dark:text-[#96ACA1]">
              أو اكتب ذكرًا خاصًا
            </label>
            <input
              id="custom-dhikr"
              type="text"
              value={state.customPhrase}
              onFocus={() => onUpdateState({ ...state, selectedPhraseId: 'custom' })}
              onChange={(e) =>
                onUpdateState({
                  ...state,
                  selectedPhraseId: 'custom',
                  customPhrase: e.target.value,
                })
              }
              placeholder="مثال: اللهم صلِّ على محمد..."
              className="h-11 w-full rounded-xl border border-[#2F6F58]/16 dark:border-[#5E9E85]/18 bg-[#F1F5F0] dark:bg-[#0F1613] px-3.5 text-sm text-[#16231D] dark:text-[#EBF2EE] focus:border-[#2F6F58] dark:focus:border-[#5E9E85] focus:outline-none"
            />
          </div>
        </div>

        <div className="rounded-3xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-white dark:bg-[#141D19] p-6 space-y-4">
          <h3 className="text-sm font-bold text-[#19382C] dark:text-[#DCEBE4]">إحصائيات التسبيح</h3>
          <div className="grid grid-cols-2 gap-3.5">
            <div className="rounded-xl border border-[#2F6F58]/12 dark:border-[#5E9E85]/14 bg-[#F1F5F0] dark:bg-[#0F1613] p-4">
              <div className="text-xs text-[#526D61] dark:text-[#96ACA1]">تسبيحات اليوم</div>
              <div className="mt-1 text-2xl font-bold text-[#19382C] dark:text-[#DCEBE4] tabular-nums">
                {toArabicDigits(todayCount)}
              </div>
            </div>
            <div className="rounded-xl border border-[#2F6F58]/12 dark:border-[#5E9E85]/14 bg-[#F1F5F0] dark:bg-[#0F1613] p-4">
              <div className="text-xs text-[#526D61] dark:text-[#96ACA1]">الإجمالي الكلي</div>
              <div className="mt-1 text-2xl font-bold text-[#19382C] dark:text-[#DCEBE4] tabular-nums">
                {toArabicDigits(state.totalAllTime)}
              </div>
            </div>
          </div>

          {state.dailyLogs.length > 0 && (
            <div className="space-y-1.5 border-t border-[#2F6F58]/12 dark:border-[#5E9E85]/12 pt-3">
              <div className="text-xs font-semibold text-[#526D61] dark:text-[#96ACA1]">السجل اليومي</div>
              {state.dailyLogs.slice(0, 7).map((log) => (
                <div key={log.date} className="flex items-center justify-between text-xs py-1">
                  <span className="text-[#526D61] dark:text-[#C5D8CE] tabular-nums">{log.date}</span>
                  <span className="font-bold text-[#2F6F58] dark:text-[#78B89F] tabular-nums">
                    {toArabicDigits(log.count)} تسبيحة
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
