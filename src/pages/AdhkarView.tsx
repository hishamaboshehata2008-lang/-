import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Loader2, RotateCcw, Square, Volume2 } from 'lucide-react';
import {
  IslamicArchCrest,
  IslamicCornerFiligree,
  IslamicRosetteBadge,
} from '@/src/components/IslamicOrnaments';
import { ADHKAR_CATEGORIES } from '@/src/data/adhkar';
import {
  playTasbeehClickSound,
  stopDhikrVoice,
  subscribeDhikrVoice,
  toggleSpeakDhikr,
} from '@/src/services/notificationService';
import { toArabicDigits } from '@/src/services/quranService';

interface AdhkarViewProps {
  counts: Record<string, number>;
  onIncrementDhikr: (categoryId: string, itemId: string, targetCount: number) => void;
  onResetCategory: (categoryId: string) => void;
}

export const AdhkarView: React.FC<AdhkarViewProps> = ({
  counts,
  onIncrementDhikr,
  onResetCategory,
}) => {
  const [selectedCatId, setSelectedCatId] = useState<string>(ADHKAR_CATEGORIES[0].id);
  const [voiceState, setVoiceState] = useState<{
    id: string | null;
    status: 'idle' | 'loading' | 'playing';
  }>({ id: null, status: 'idle' });

  useEffect(() => {
    const unsub = subscribeDhikrVoice(setVoiceState);
    return () => {
      unsub();
      stopDhikrVoice();
    };
  }, []);

  const category = useMemo(
    () => ADHKAR_CATEGORIES.find((c) => c.id === selectedCatId) || ADHKAR_CATEGORIES[0],
    [selectedCatId]
  );

  const completedItemsInCat = useMemo(
    () => category.items.filter((item) => (counts[item.id] || 0) >= item.count).length,
    [category, counts]
  );

  const pct = Math.round((completedItemsInCat / Math.max(1, category.items.length)) * 100);

  return (
    <div className="space-y-7 animate-noor-in">
      <div className="flex gap-2.5 overflow-x-auto pb-2">
        {ADHKAR_CATEGORIES.map((cat) => {
          const active = cat.id === selectedCatId;
          const doneCount = cat.items.filter((i) => (counts[i.id] || 0) >= i.count).length;
          const allDone = doneCount === cat.items.length;

          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCatId(cat.id)}
              className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                active
                  ? 'border-[#2F6F58] dark:border-[#3B8067] bg-[#2F6F58] dark:bg-[#3B8067] text-white'
                  : 'border-[#2F6F58]/16 dark:border-[#5E9E85]/18 bg-white dark:bg-[#141D19] text-[#526D61] dark:text-[#C5D8CE] hover:border-[#2F6F58]/40 dark:hover:border-[#5E9E85]/40'
              }`}
            >
              <span>{cat.title}</span>
              {allDone && <CheckCircle2 className="h-3.5 w-3.5" />}
            </button>
          );
        })}
      </div>

      <section className="relative overflow-hidden rounded-3xl border border-[#2F6F58]/18 dark:border-[#5E9E85]/20 bg-white dark:bg-[#141D19] p-6 sm:p-8 islamic-lattice">
        <IslamicCornerFiligree position="tr" />
        <IslamicCornerFiligree position="tl" />
        <IslamicArchCrest className="mb-3 text-[#2F6F58]/35 dark:text-[#78B89F]/35" />

        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#19382C] dark:text-[#DCEBE4]">
              {category.title}
            </h1>
            <p className="mt-1 text-xs text-[#526D61] dark:text-[#96ACA1]">{category.subtitle}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-[#2F6F58] dark:text-[#78B89F] tabular-nums">
              {toArabicDigits(completedItemsInCat)} / {toArabicDigits(category.items.length)} مكتمل ({toArabicDigits(pct)}٪)
            </span>
            <button
              type="button"
              onClick={() => onResetCategory(category.id)}
              title="إعادة ضبط القسم"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#2F6F58]/20 dark:border-[#5E9E85]/20 bg-white/70 dark:bg-[#101614]/70 px-3.5 py-1.5 text-xs font-semibold text-[#526D61] dark:text-[#96ACA1] hover:text-[#19382C] dark:hover:text-[#DCEBE4]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>إعادة</span>
            </button>
          </div>
        </div>

        <div className="relative mt-5 h-2 w-full overflow-hidden rounded-full bg-[#E1EAE4] dark:bg-[#1E2A24]">
          <div
            className="h-full bg-[#3B8067] transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </section>

      <div className="space-y-5">
        {category.items.map((item, idx) => {
          const current = counts[item.id] || 0;
          const remaining = Math.max(0, item.count - current);
          const done = remaining === 0;

          const isThisVoiceLoading = voiceState.id === item.id && voiceState.status === 'loading';
          const isThisVoicePlaying = voiceState.id === item.id && voiceState.status === 'playing';

          return (
            <article
              key={item.id}
              className={`relative overflow-hidden rounded-3xl border p-6 sm:p-7 transition-colors ${
                done
                  ? 'border-[#2F6F58]/30 dark:border-[#5E9E85]/30 bg-[#2F6F58]/6 dark:bg-[#3B8067]/12'
                  : 'border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-white dark:bg-[#141D19]'
              }`}
            >
              <IslamicCornerFiligree position="tr" className="text-[#2F6F58]/16 dark:text-[#78B89F]/16" />
              <IslamicCornerFiligree position="tl" className="text-[#2F6F58]/16 dark:text-[#78B89F]/16" />

              <div className="mb-4 flex items-center justify-between gap-3">
                <IslamicRosetteBadge sizeClass="h-9 w-9">
                  {toArabicDigits(idx + 1)}
                </IslamicRosetteBadge>

                <button
                  type="button"
                  onClick={() => void toggleSpeakDhikr(item.id, item.text)}
                  aria-label={isThisVoicePlaying ? 'إيقاف نطق الذكر' : 'استماع لنطق الذكر'}
                  className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    isThisVoicePlaying || isThisVoiceLoading
                      ? 'border-[#2F6F58] dark:border-[#78B89F] bg-[#2F6F58]/12 dark:bg-[#3B8067]/25 text-[#19382C] dark:text-[#DCEBE4]'
                      : 'border-[#2F6F58]/22 dark:border-[#5E9E85]/24 bg-[#F1F5F0] dark:bg-[#0F1613] text-[#2F6F58] dark:text-[#78B89F] hover:bg-[#2F6F58]/10 dark:hover:bg-[#3B8067]/18'
                  }`}
                >
                  {isThisVoiceLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : isThisVoicePlaying ? (
                    <Square className="h-3.5 w-3.5 fill-current" />
                  ) : (
                    <Volume2 className="h-4 w-4" />
                  )}
                  <span>
                    {isThisVoiceLoading
                      ? 'جاري التحضير...'
                      : isThisVoicePlaying
                      ? 'إيقاف الصوت'
                      : 'استماع للذكر'}
                  </span>
                </button>
              </div>

              <p className="font-quran text-xl sm:text-2xl leading-[2.35] text-[#16231D] dark:text-[#EBF2EE]">
                {item.text}
              </p>

              {item.benefit && (
                <p className="mt-3.5 text-xs leading-relaxed text-[#2F6F58] dark:text-[#78B89F]">
                  الفضل: {item.benefit}
                </p>
              )}

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#2F6F58]/12 dark:border-[#5E9E85]/12 pt-4">
                <span className="text-xs text-[#526D61] dark:text-[#96ACA1]">{item.source}</span>

                <button
                  type="button"
                  disabled={done}
                  onClick={() => {
                    playTasbeehClickSound(current + 1 >= item.count);
                    if (navigator.vibrate) navigator.vibrate(15);
                    onIncrementDhikr(category.id, item.id, item.count);
                  }}
                  className={`inline-flex min-h-[48px] min-w-[148px] items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold transition-transform active:scale-[0.97] ${
                    done
                      ? 'bg-[#2F6F58]/12 dark:bg-[#3B8067]/20 text-[#2F6F58] dark:text-[#78B89F] cursor-default'
                      : 'bg-[#2F6F58] dark:bg-[#3B8067] text-white shadow-sm hover:bg-[#398268] dark:hover:bg-[#469176]'
                  }`}
                >
                  {done ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      <span>تم ({toArabicDigits(item.count)})</span>
                    </>
                  ) : (
                    <span className="tabular-nums">
                      تسبيح · المتبقي {toArabicDigits(remaining)}
                    </span>
                  )}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
