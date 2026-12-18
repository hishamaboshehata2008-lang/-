import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Loader2, Search } from 'lucide-react';
import {
  getAyahTafsir,
  loadQuranData,
  searchMuyassarTafsir,
  toArabicDigits,
  type TafsirEdition,
  type TafsirSearchResult,
} from '@/src/services/quranService';
import type { SurahItem } from '@/src/types/noor';

interface TafsirViewProps {
  initialSurah?: number;
  initialAyah?: number;
  onOpenInQuran: (surahNumber: number, ayahNumber: number) => void;
}

export const TafsirView: React.FC<TafsirViewProps> = ({
  initialSurah = 1,
  initialAyah = 1,
  onOpenInQuran,
}) => {
  const [surahs, setSurahs] = useState<SurahItem[]>([]);
  const [surahNum, setSurahNum] = useState(initialSurah);
  const [ayahNum, setAyahNum] = useState(initialAyah);
  const [edition, setEdition] = useState<TafsirEdition>('muyassar');

  const [tafsirText, setTafsirText] = useState('');
  const [sourceLabel, setSourceLabel] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<TafsirSearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    loadQuranData().then(setSurahs).catch(() => {});
  }, []);

  useEffect(() => {
    setSurahNum(initialSurah);
    setAyahNum(initialAyah);
  }, [initialSurah, initialAyah]);

  const currentSurah = useMemo(
    () => surahs.find((s) => s.n === surahNum) || null,
    [surahs, surahNum]
  );

  const currentAyah = useMemo(
    () => currentSurah?.ayahs.find((a) => a.i === ayahNum) || currentSurah?.ayahs[0] || null,
    [currentSurah, ayahNum]
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    getAyahTafsir(edition, surahNum, ayahNum)
      .then((res) => {
        if (!active) return;
        setTafsirText(res.text);
        setSourceLabel(res.sourceLabel);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'تعذر تحميل التفسير');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [edition, surahNum, ayahNum]);

  useEffect(() => {
    let active = true;
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    const t = window.setTimeout(() => {
      searchMuyassarTafsir(q, 25)
        .then((res) => {
          if (active) {
            setSearchResults(res);
            setSearching(false);
          }
        })
        .catch(() => {
          if (active) setSearching(false);
        });
    }, 220);
    return () => {
      active = false;
      window.clearTimeout(t);
    };
  }, [searchQuery]);

  return (
    <div className="space-y-7 animate-noor-in">
      <section className="rounded-3xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-white dark:bg-[#141D19] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#EEF2EC] dark:bg-[#0F1613] p-1">
            {(
              [
                { id: 'muyassar', label: 'التفسير الميسر' },
                { id: 'ibn-kathir', label: 'تفسير ابن كثير' },
                { id: 'tabari', label: 'تفسير الطبري' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setEdition(item.id)}
                className={`min-h-[42px] rounded-lg px-4 py-1.5 text-xs font-bold transition-colors ${
                  edition === item.id
                    ? 'bg-[#2F6F58] dark:bg-[#3B8067] text-white'
                    : 'text-[#526D61] dark:text-[#96ACA1] hover:text-[#16231D] dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onOpenInQuran(surahNum, ayahNum)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#2F6F58]/22 dark:border-[#5E9E85]/22 px-4 py-2 text-xs font-bold text-[#19382C] dark:text-[#DCEBE4] hover:bg-[#2F6F58]/8 dark:hover:bg-[#1B2621]"
          >
            <BookOpen className="h-4 w-4 text-[#2F6F58] dark:text-[#78B89F]" />
            <span>عرض الآية في المصحف</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="tafsir-surah" className="mb-1.5 block text-xs font-semibold text-[#526D61] dark:text-[#96ACA1]">
              السورة
            </label>
            <select
              id="tafsir-surah"
              value={surahNum}
              onChange={(e) => {
                setSurahNum(Number(e.target.value));
                setAyahNum(1);
              }}
              className="h-12 w-full rounded-xl border border-[#2F6F58]/16 dark:border-[#5E9E85]/18 bg-[#F1F5F0] dark:bg-[#0F1613] px-3.5 text-sm font-semibold text-[#16231D] dark:text-[#EBF2EE] focus:border-[#2F6F58] dark:focus:border-[#5E9E85] focus:outline-none"
            >
              {surahs.map((s) => (
                <option key={s.n} value={s.n}>
                  {toArabicDigits(s.n)}. {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tafsir-ayah" className="mb-1.5 block text-xs font-semibold text-[#526D61] dark:text-[#96ACA1]">
              رقم الآية
            </label>
            <select
              id="tafsir-ayah"
              value={ayahNum}
              onChange={(e) => setAyahNum(Number(e.target.value))}
              className="h-12 w-full rounded-xl border border-[#2F6F58]/16 dark:border-[#5E9E85]/18 bg-[#F1F5F0] dark:bg-[#0F1613] px-3.5 text-sm font-semibold text-[#16231D] dark:text-[#EBF2EE] focus:border-[#2F6F58] dark:focus:border-[#5E9E85] focus:outline-none"
            >
              {(currentSurah?.ayahs || []).map((a) => (
                <option key={a.i} value={a.i}>
                  الآية {toArabicDigits(a.i)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-white dark:bg-[#141D19] p-7 sm:p-8 space-y-6">
        {currentSurah && currentAyah && (
          <div className="border-b border-[#2F6F58]/12 dark:border-[#5E9E85]/12 pb-6">
            <div className="text-xs font-bold text-[#2F6F58] dark:text-[#78B89F]">
              {currentSurah.name} · الآية {toArabicDigits(currentAyah.i)} · صفحة {toArabicDigits(currentAyah.p)}
            </div>
            <p className="mt-4 font-quran text-2xl leading-[2.35] text-[#16231D] dark:text-[#EBF2EE]">
              ﴿{currentAyah.t.replace(/^\uFEFF/, '')}﴾
            </p>
          </div>
        )}

        <div>
          <div className="mb-3 text-xs font-semibold text-[#2F6F58] dark:text-[#78B89F]">
            {sourceLabel || 'التفسير'}
          </div>

          {loading ? (
            <div className="flex items-center gap-2 py-8 text-sm text-[#96ACA1]">
              <Loader2 className="h-4 w-4 animate-spin text-[#2F6F58] dark:text-[#78B89F]" />
              <span>جاري تحميل التفسير من المصدر الموثوق...</span>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-amber-500/25 bg-amber-950/15 p-4 text-xs text-amber-200">
              {error}
            </div>
          ) : (
            <div className="space-y-3 text-base leading-[1.95] text-[#22382E] dark:text-[#D1DFD7] whitespace-pre-line">
              {tafsirText || 'لا يتوفر نص لهذا التفسير للآية المحددة.'}
            </div>
          )}
        </div>
      </section>

      <section className="rounded-3xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-white dark:bg-[#141D19] p-6 space-y-4">
        <h2 className="text-sm font-bold text-[#19382C] dark:text-[#DCEBE4]">
          البحث في التفسير الميسر
        </h2>
        <div className="relative">
          <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#2F6F58] dark:text-[#78B89F]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث عن كلمة أو معنى في التفسير الميسر..."
            className="h-12 w-full rounded-xl border border-[#2F6F58]/16 dark:border-[#5E9E85]/18 bg-[#F1F5F0] dark:bg-[#0F1613] pr-10 pl-4 text-sm text-[#16231D] dark:text-[#EBF2EE] focus:border-[#2F6F58] dark:focus:border-[#5E9E85] focus:outline-none"
          />
        </div>

        {searching && <p className="text-xs text-[#96ACA1]">جاري البحث في التفسير...</p>}

        {searchResults.length > 0 && (
          <div className="max-h-80 space-y-2 overflow-y-auto divide-y divide-[#2F6F58]/10 dark:divide-[#5E9E85]/10">
            {searchResults.map((item) => (
              <button
                key={`${item.surahNumber}:${item.ayahNumber}`}
                type="button"
                onClick={() => {
                  setSurahNum(item.surahNumber);
                  setAyahNum(item.ayahNumber);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="w-full pt-3 pb-2.5 text-right hover:bg-[#2F6F58]/6 dark:hover:bg-[#3B8067]/12 rounded-xl px-3 transition-colors"
              >
                <div className="text-xs font-bold text-[#2F6F58] dark:text-[#78B89F]">
                  {item.surahName} · الآية {toArabicDigits(item.ayahNumber)}
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-[#526D61] dark:text-[#C5D8CE]">
                  {item.tafsirText}
                </p>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
