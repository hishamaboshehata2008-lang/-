import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Hash,
  Headphones,
  LayoutList,
  Loader2,
  MapPin,
  Minus,
  Moon,
  Pause,
  Play,
  Plus,
  Repeat,
  ScrollText,
  Search,
  Share2,
  Sun,
  X,
} from 'lucide-react';
import { useAudioPlayer } from '@/src/context/AudioContext';
import { RECITERS } from '@/src/data/reciters';
import {
  getAyahTafsir,
  loadQuranData,
  normalizeArabicForSearch,
  searchQuranAyahs,
  toArabicDigits,
  type AyahSearchResult,
} from '@/src/services/quranService';
import type { AyahItem, BookmarkItem, LastReadPosition, SurahItem } from '@/src/types/noor';

const BISMILLAH_PREFIX = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ ';

function cleanAyahTextForDisplay(surahNum: number, ayah: AyahItem): string {
  const clean = ayah.t.replace(/^\uFEFF/, '');
  if (surahNum !== 1 && surahNum !== 9 && ayah.i === 1 && clean.startsWith(BISMILLAH_PREFIX)) {
    return clean.slice(BISMILLAH_PREFIX.length).trim();
  }
  return clean;
}

const MushafCornerOrnament: React.FC<{ position: 'tr' | 'tl' | 'br' | 'bl'; className?: string }> = ({
  position,
  className = '',
}) => {
  const transformMap: Record<'tr' | 'tl' | 'br' | 'bl', string> = {
    tr: 'scale(1, 1)',
    tl: 'scale(-1, 1)',
    br: 'scale(1, -1)',
    bl: 'scale(-1, -1)',
  };
  const posMap: Record<'tr' | 'tl' | 'br' | 'bl', string> = {
    tr: 'top-0 right-0',
    tl: 'top-0 left-0',
    br: 'bottom-0 right-0',
    bl: 'bottom-0 left-0',
  };
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 40 40"
      style={{ transform: transformMap[position] }}
      className={`pointer-events-none absolute ${posMap[position]} h-7 w-7 sm:h-9 sm:w-9 ${className}`}
    >
      <path d="M38,2 L12,2 C6,2 2,6 2,12 L2,38" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M32,6 L14,6 C9,6 6,9 6,14 L6,32"
        fill="none"
        stroke="currentColor"
        strokeWidth="0.9"
        opacity="0.7"
      />
      <circle cx="11" cy="11" r="2.2" fill="currentColor" opacity="0.8" />
      <path
        d="M17,11 C17,14.3 14.3,17 11,17"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.1"
        opacity="0.75"
      />
    </svg>
  );
};

const SurahCartouche: React.FC<{
  name: string;
  revelationType: 'Meccan' | 'Medinan';
  ayahCount: number;
  hizb: number;
  nightMode: boolean;
}> = ({ name, revelationType, ayahCount, hizb, nightMode }) => {
  const accentText = nightMode ? 'text-[#DCEBE4]' : 'text-[#19382C]';
  const subText = nightMode ? 'text-[#78B89F]' : 'text-[#2F6F58]';
  const frameBorder = nightMode ? 'border-[#5E9E85]/40 bg-[#101915]' : 'border-[#2F6F58]/45 bg-[#EFE4C7]/85';

  return (
    <header className={`relative mb-5 border-y-2 border-x ${frameBorder} px-4 py-3 text-center`}>
      <div className="pointer-events-none absolute inset-y-1 inset-x-1 border border-[#5E9E85]/22" />
      <div className="relative flex items-center justify-between gap-2">
        <span className={`hidden sm:inline-block text-xs font-bold ${subText}`}>
          {revelationType === 'Meccan' ? 'مكية' : 'مدنية'}
        </span>

        <div className="mx-auto flex items-center gap-3">
          <svg aria-hidden="true" viewBox="0 0 24 24" className={`h-4 w-4 shrink-0 ${subText}`}>
            <path d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5Z" fill="currentColor" opacity="0.75" />
          </svg>
          <h1 className={`font-display text-2xl sm:text-3xl font-bold leading-tight ${accentText}`}>
            {name}
          </h1>
          <svg aria-hidden="true" viewBox="0 0 24 24" className={`h-4 w-4 shrink-0 ${subText}`}>
            <path d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5Z" fill="currentColor" opacity="0.75" />
          </svg>
        </div>

        <span className={`hidden sm:inline-block text-xs font-bold tabular-nums ${subText}`}>
          آياتها {toArabicDigits(ayahCount)}
        </span>
      </div>

      <div className={`mt-1 flex sm:hidden items-center justify-center gap-2 text-[11px] font-semibold ${subText}`}>
        <span>{revelationType === 'Meccan' ? 'مكية' : 'مدنية'}</span>
        <span aria-hidden="true">·</span>
        <span>آياتها {toArabicDigits(ayahCount)}</span>
        <span aria-hidden="true">·</span>
        <span>الحزب {toArabicDigits(hizb)}</span>
      </div>
    </header>
  );
};

interface QuranViewProps {
  initialSurah?: number;
  initialAyah?: number;
  lastRead: LastReadPosition | null;
  bookmarks: BookmarkItem[];
  quranFontSize: number;
  mushafNightMode: boolean;
  onChangeFontSize: (size: number) => void;
  onToggleMushafMode: () => void;
  onSaveLastRead: (pos: LastReadPosition) => void;
  onToggleBookmark: (item: BookmarkItem) => void;
  onOpenInTafsir: (surahNumber: number, ayahNumber: number) => void;
  onIncrementWirdPages: (delta: number) => void;
  defaultReciterId: string;
}

export const QuranView: React.FC<QuranViewProps> = ({
  initialSurah,
  initialAyah,
  lastRead,
  bookmarks,
  quranFontSize,
  mushafNightMode,
  onChangeFontSize,
  onToggleMushafMode,
  onSaveLastRead,
  onToggleBookmark,
  onOpenInTafsir,
  onIncrementWirdPages,
  defaultReciterId,
}) => {
  const {
    playSurah,
    playAyah,
    track,
    isPlaying,
    isLoading,
    togglePlayPause,
    repeatMode,
    setRepeatMode,
    currentTime,
    duration,
  } = useAudioPlayer();

  const [surahs, setSurahs] = useState<SurahItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedSurahNum, setSelectedSurahNum] = useState<number | null>(initialSurah || null);
  const [selectedAyah, setSelectedAyah] = useState<AyahItem | null>(null);
  const [viewMode, setViewMode] = useState<'mushaf' | 'list'>('mushaf');
  const [readerReciterId, setReaderReciterId] = useState<string>(defaultReciterId);

  // Floating Orb ("كورة صغيرة") state
  const [orbOpen, setOrbOpen] = useState(false);
  const [orbStatusMsg, setOrbStatusMsg] = useState<string | null>(null);
  const [inlineTafsir, setInlineTafsir] = useState<{
    ayahNumber: number;
    ayahText: string;
    tafsirText: string;
    loading: boolean;
  } | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'Meccan' | 'Medinan'>('all');
  const [juzFilter, setJuzFilter] = useState<number | 'all'>('all');
  const [ayahSearchResults, setAyahSearchResults] = useState<AyahSearchResult[]>([]);
  const [searchingAyahs, setSearchingAyahs] = useState(false);

  const [jumpAyahInput, setJumpAyahInput] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    setReaderReciterId(defaultReciterId);
  }, [defaultReciterId]);

  useEffect(() => {
    loadQuranData()
      .then((data) => {
        setSurahs(data);
        setLoading(false);
      })
      .catch((err) => {
        setLoadError(err instanceof Error ? err.message : 'تعذر تحميل المصحف');
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    if (initialSurah) {
      setSelectedSurahNum(initialSurah);
      setOrbOpen(false);
      setInlineTafsir(null);
      if (initialAyah && surahs.length > 0) {
        const s = surahs.find((item) => item.n === initialSurah);
        const a = s?.ayahs.find((item) => item.i === initialAyah) || null;
        setSelectedAyah(a);
      }
    }
  }, [initialSurah, initialAyah, surahs]);

  useEffect(() => {
    let active = true;
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setAyahSearchResults([]);
      return;
    }
    setSearchingAyahs(true);
    const timer = window.setTimeout(() => {
      searchQuranAyahs(trimmed, 30)
        .then((res) => {
          if (active) {
            setAyahSearchResults(res);
            setSearchingAyahs(false);
          }
        })
        .catch(() => {
          if (active) setSearchingAyahs(false);
        });
    }, 200);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [searchQuery]);

  useEffect(() => {
    if (selectedSurahNum && selectedAyah) {
      const timer = window.setTimeout(() => {
        const el = document.getElementById(`ayah-${selectedSurahNum}-${selectedAyah.i}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 140);
      return () => window.clearTimeout(timer);
    }
  }, [selectedSurahNum, selectedAyah]);

  const filteredSurahs = useMemo(() => {
    const cleanQ = normalizeArabicForSearch(searchQuery);
    return surahs.filter((s) => {
      if (typeFilter !== 'all' && s.type !== typeFilter) return false;
      if (juzFilter !== 'all' && !s.ayahs.some((a) => a.j === juzFilter)) return false;
      if (!cleanQ) return true;
      return (
        normalizeArabicForSearch(s.name).includes(cleanQ) ||
        String(s.n) === searchQuery.trim()
      );
    });
  }, [surahs, searchQuery, typeFilter, juzFilter]);

  const activeSurah = useMemo(
    () => surahs.find((s) => s.n === selectedSurahNum) || null,
    [surahs, selectedSurahNum]
  );

  // Determine active target ayah for Orb actions (selected ayah > lastRead in this surah > ayah 1)
  const targetAyah = useMemo(() => {
    if (!activeSurah) return null;
    if (selectedAyah) return selectedAyah;
    if (lastRead && lastRead.surahNumber === activeSurah.n) {
      return activeSurah.ayahs.find((a) => a.i === lastRead.ayahNumber) || activeSurah.ayahs[0];
    }
    return activeSurah.ayahs[0] || null;
  }, [activeSurah, selectedAyah, lastRead]);

  // Group active Surah's ayahs by real printed Mushaf Page number (1..604)
  const mushafPages = useMemo(() => {
    if (!activeSurah) return [];
    const pagesMap = new Map<number, AyahItem[]>();
    for (const ayah of activeSurah.ayahs) {
      const bucket = pagesMap.get(ayah.p) || [];
      bucket.push(ayah);
      pagesMap.set(ayah.p, bucket);
    }
    return Array.from(pagesMap.entries()).map(([pageNum, ayahs]) => ({
      pageNum,
      juz: ayahs[0]?.j || 1,
      hizb: Math.ceil((ayahs[0]?.h || 1) / 4),
      ayahs,
    }));
  }, [activeSurah]);

  const openSurah = (surah: SurahItem, ayahNum = 1) => {
    setSelectedSurahNum(surah.n);
    setOrbOpen(false);
    setInlineTafsir(null);
    setOrbStatusMsg(null);
    const ayah = surah.ayahs.find((a) => a.i === ayahNum) || surah.ayahs[0];
    setSelectedAyah(ayahNum > 1 ? ayah : null);
    if (ayah) {
      onSaveLastRead({
        surahNumber: surah.n,
        ayahNumber: ayah.i,
        surahName: surah.name,
        page: ayah.p,
        updatedAt: Date.now(),
      });
    }
  };

  const showTempOrbStatus = (msg: string) => {
    setOrbStatusMsg(msg);
    window.setTimeout(() => {
      setOrbStatusMsg((curr) => (curr === msg ? null : curr));
    }, 2400);
  };

  const handleOpenInlineTafsir = async (surah: SurahItem, ayah: AyahItem) => {
    setInlineTafsir({
      ayahNumber: ayah.i,
      ayahText: cleanAyahTextForDisplay(surah.n, ayah),
      tafsirText: 'جاري تحميل التفسير الميسر...',
      loading: true,
    });
    try {
      const res = await getAyahTafsir('muyassar', surah.n, ayah.i);
      setInlineTafsir({
        ayahNumber: ayah.i,
        ayahText: cleanAyahTextForDisplay(surah.n, ayah),
        tafsirText: res.text || 'لا يوجد نص تفسير متاح لهذه الآية.',
        loading: false,
      });
    } catch {
      setInlineTafsir({
        ayahNumber: ayah.i,
        ayahText: cleanAyahTextForDisplay(surah.n, ayah),
        tafsirText: 'تعذر تحميل التفسير حاليًا.',
        loading: false,
      });
    }
  };

  const handleJumpAyah = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSurah) return;
    const num = Number(jumpAyahInput);
    if (!Number.isFinite(num) || num < 1 || num > activeSurah.ayahs.length) return;
    const ayah = activeSurah.ayahs[num - 1];
    if (ayah) {
      setSelectedAyah(ayah);
      onSaveLastRead({
        surahNumber: activeSurah.n,
        ayahNumber: ayah.i,
        surahName: activeSurah.name,
        page: ayah.p,
        updatedAt: Date.now(),
      });
      setOrbOpen(false);
    }
    setJumpAyahInput('');
  };

  const handleShareAyah = async (surah: SurahItem, ayah: AyahItem) => {
    const shareText = `﴿${cleanAyahTextForDisplay(surah.n, ayah)}﴾\n[${surah.name} - الآية ${toArabicDigits(ayah.i)}]\nعبر تطبيق نور | NOOR`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${surah.name} - آية ${ayah.i}`, text: shareText });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareText);
      setCopiedKey(`${surah.n}:${ayah.i}`);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const isBookmarked = (surahNum: number, ayahNum: number) =>
    bookmarks.some((b) => b.id === `${surahNum}:${ayahNum}`);

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#2F6F58]/16 dark:border-[#5E9E85]/18 bg-white dark:bg-[#141D19] p-12 text-center">
        <p className="text-sm font-semibold text-[#19382C] dark:text-[#DCEBE4]">
          جاري تحميل المصحف الشريف (١١٤ سورة بالرسم العثماني)...
        </p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="rounded-2xl border border-red-500/30 bg-red-950/20 p-6 text-center text-sm text-red-300">
        {loadError}
      </div>
    );
  }

  // ---------- FULL-WIDTH PURE DISTRACTION-FREE MUSHAF READER ----------
  // Nothing appears on screen except the full-width printed Mushaf + the small floating orb!
  if (activeSurah && targetAyah) {
    const firstAyah = activeSurah.ayahs[0];
    const hizbStart = firstAyah ? Math.ceil(firstAyah.h / 4) : 1;
    const isThisSurahTrack = track?.surahNumber === activeSurah.n && !track?.ayahNumber;
    const formatClock = (sec: number) => {
      if (!Number.isFinite(sec) || sec <= 0) return '00:00';
      const mins = Math.floor(sec / 60);
      const rem = Math.floor(sec % 60);
      return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
    };

    const handleReaderAudioToggle = () => {
      if (isThisSurahTrack) {
        togglePlayPause();
      } else {
        void playSurah(activeSurah.n, activeSurah.name, readerReciterId);
      }
    };

    const handleReaderReciterChange = (newReciterId: string) => {
      setReaderReciterId(newReciterId);
      if (isThisSurahTrack) {
        void playSurah(activeSurah.n, activeSurah.name, newReciterId);
      }
    };

    return (
      <div
        className={`fixed inset-0 z-50 overflow-y-auto transition-colors ${
          mushafNightMode ? 'bg-[#0C110F] text-[#EBF2EE]' : 'bg-[#EFE5CD] text-[#16231D]'
        }`}
      >
        <div className="w-full px-2 sm:px-6 lg:px-10 py-3 sm:py-6 pb-24">
          {viewMode === 'mushaf' ? (
            <div className="w-full space-y-6">
              {mushafPages.map((pageBlock, pageIdx) => (
                <article
                  key={pageBlock.pageNum}
                  className={`w-full rounded-[6px] border p-3 sm:p-6 lg:p-8 transition-colors ${
                    mushafNightMode
                      ? 'mushaf-paper-dark border-[#5E9E85]/30'
                      : 'mushaf-paper-light border-[#8B6C31]/38'
                  }`}
                >
                  {/* Outer Mushaf Page Margin Header */}
                  <div
                    className={`mb-2.5 flex items-center justify-between px-2 text-xs sm:text-sm font-bold ${
                      mushafNightMode ? 'text-[#78B89F]' : 'text-[#2F6F58]'
                    }`}
                  >
                    <span>
                      الجزء {toArabicDigits(pageBlock.juz)} · الحزب {toArabicDigits(pageBlock.hizb)}
                    </span>
                    <span className="font-display text-sm sm:text-base">{activeSurah.name}</span>
                  </div>

                  {/* Double Illuminated Islamic Mushaf Frame */}
                  <div
                    className={`relative border-2 p-1.5 sm:p-2.5 ${
                      mushafNightMode ? 'border-[#5E9E85]/38' : 'border-[#2F6F58]/48'
                    }`}
                  >
                    <div
                      className={`relative border px-3.5 py-5 sm:px-8 sm:py-8 lg:px-12 lg:py-10 ${
                        mushafNightMode ? 'border-[#5E9E85]/22' : 'border-[#2F6F58]/26'
                      }`}
                    >
                      <MushafCornerOrnament
                        position="tr"
                        className={mushafNightMode ? 'text-[#78B89F]/55' : 'text-[#2F6F58]/60'}
                      />
                      <MushafCornerOrnament
                        position="tl"
                        className={mushafNightMode ? 'text-[#78B89F]/55' : 'text-[#2F6F58]/60'}
                      />
                      <MushafCornerOrnament
                        position="br"
                        className={mushafNightMode ? 'text-[#78B89F]/55' : 'text-[#2F6F58]/60'}
                      />
                      <MushafCornerOrnament
                        position="bl"
                        className={mushafNightMode ? 'text-[#78B89F]/55' : 'text-[#2F6F58]/60'}
                      />

                      {pageIdx === 0 && (
                        <>
                          <SurahCartouche
                            name={activeSurah.name}
                            revelationType={activeSurah.type}
                            ayahCount={activeSurah.ayahs.length}
                            hizb={hizbStart}
                            nightMode={mushafNightMode}
                          />

                          {activeSurah.n !== 1 && activeSurah.n !== 9 && (
                            <div
                              className={`mb-5 text-center font-quran text-2xl sm:text-3xl ${
                                mushafNightMode ? 'text-[#DCEBE4]' : 'text-[#19382C]'
                              }`}
                            >
                              بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                            </div>
                          )}
                        </>
                      )}

                      {/* Full-Width Continuous Printed Mushaf Text */}
                      <div
                        className="font-quran text-justify leading-[2.45] sm:leading-[2.6]"
                        style={{ fontSize: `${quranFontSize}px` }}
                      >
                        {pageBlock.ayahs.map((ayah) => {
                          const isSelected = selectedAyah?.n === ayah.n;
                          const bookmarked = isBookmarked(activeSurah.n, ayah.i);
                          const isStopMark =
                            lastRead?.surahNumber === activeSurah.n && lastRead?.ayahNumber === ayah.i;
                          const displayText = cleanAyahTextForDisplay(activeSurah.n, ayah);

                          return (
                            <span
                              key={ayah.n}
                              id={`ayah-${activeSurah.n}-${ayah.i}`}
                              role="button"
                              tabIndex={0}
                              onClick={() => setSelectedAyah(isSelected ? null : ayah)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  setSelectedAyah(isSelected ? null : ayah);
                                }
                              }}
                              className={`cursor-pointer rounded px-0.5 transition-colors ${
                                isSelected
                                  ? mushafNightMode
                                    ? 'bg-[#3B8067]/32 text-[#DCEBE4]'
                                    : 'bg-[#2F6F58]/18 text-[#19382C]'
                                  : isStopMark
                                  ? mushafNightMode
                                    ? 'bg-[#3B8067]/16'
                                    : 'bg-[#2F6F58]/10'
                                  : 'hover:bg-[#2F6F58]/10'
                              }`}
                            >
                              {displayText}{' '}
                              <span
                                className={`inline-block px-0.5 select-none ${
                                  bookmarked || isStopMark
                                    ? 'text-[#2F6F58] dark:text-[#78B89F] font-bold underline decoration-[#5E9E85]'
                                    : mushafNightMode
                                    ? 'text-[#78B89F]'
                                    : 'text-[#2F6F58]'
                                }`}
                              >
                                {ayah.s ? '۩ ' : ''}﴿{toArabicDigits(ayah.i)}﴾
                              </span>{' '}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div
                    className={`mt-3 flex items-center justify-center gap-3 text-xs sm:text-sm font-bold tabular-nums ${
                      mushafNightMode ? 'text-[#78B89F]' : 'text-[#2F6F58]'
                    }`}
                  >
                    <span className="h-px w-12 bg-current opacity-35" />
                    <span>{toArabicDigits(pageBlock.pageNum)}</span>
                    <span className="h-px w-12 bg-current opacity-35" />
                  </div>
                </article>
              ))}
            </div>
          ) : (
            /* Full-Width Verse-by-Verse List Mode */
            <article
              className={`w-full rounded-3xl border p-5 sm:p-10 shadow-sm transition-colors ${
                mushafNightMode
                  ? 'border-[#5E9E85]/24 bg-[#101614] text-[#EBF2EE]'
                  : 'border-[#2F6F58]/24 bg-[#FCFDF9] text-[#16231D]'
              }`}
            >
              <header className="mb-7 rounded-2xl border border-[#2F6F58]/22 dark:border-[#5E9E85]/24 bg-gradient-to-l from-[#2F6F58]/8 via-transparent to-[#2F6F58]/8 px-6 py-5 text-center">
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#19382C] dark:text-[#DCEBE4]">
                  {activeSurah.name}
                </h1>
                <div className="mt-1.5 text-xs opacity-80">
                  {activeSurah.type === 'Meccan' ? 'مكية' : 'مدنية'} · {toArabicDigits(activeSurah.ayahs.length)} آية
                </div>
              </header>

              {activeSurah.n !== 1 && activeSurah.n !== 9 && (
                <div className="mb-7 text-center font-quran text-2xl sm:text-3xl text-[#2F6F58] dark:text-[#78B89F]">
                  بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                </div>
              )}

              <div className="divide-y divide-[#2F6F58]/14 dark:divide-[#5E9E85]/16">
                {activeSurah.ayahs.map((ayah) => {
                  const bookmarked = isBookmarked(activeSurah.n, ayah.i);
                  const isSelected = selectedAyah?.n === ayah.n;
                  const displayText = cleanAyahTextForDisplay(activeSurah.n, ayah);
                  return (
                    <div
                      key={ayah.n}
                      id={`ayah-${activeSurah.n}-${ayah.i}`}
                      onClick={() => setSelectedAyah(isSelected ? null : ayah)}
                      className={`cursor-pointer py-6 px-4 rounded-xl transition-colors ${
                        isSelected ? 'bg-[#2F6F58]/12 dark:bg-[#5E9E85]/14' : 'hover:bg-[#2F6F58]/5'
                      }`}
                    >
                      <p className="font-quran text-right leading-[2.45]" style={{ fontSize: `${quranFontSize}px` }}>
                        {displayText}{' '}
                        <span className="inline-block px-1 text-[#2F6F58] dark:text-[#78B89F]">
                          ﴿{toArabicDigits(ayah.i)}﴾
                        </span>
                        {ayah.s && (
                          <span className="mr-2 inline-block text-xs font-sans font-bold text-[#2F6F58] dark:text-[#78B89F]">
                            ۩ موضع سجدة
                          </span>
                        )}
                      </p>
                      <div className="mt-2.5 text-[11px] opacity-75">
                        صفحة {toArabicDigits(ayah.p)} · الجزء {toArabicDigits(ayah.j)}
                        {bookmarked ? ' · محفوظة بالمفضلة' : ''}
                      </div>
                    </div>
                  );
                })}
              </div>
            </article>
          )}
        </div>

        {/* Inline Tafsir Modal (opened from the Small Floating Orb) */}
        {inlineTafsir && (
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
            onClick={() => setInlineTafsir(null)}
          >
            <div
              className="w-full max-w-2xl rounded-3xl border border-[#5E9E85]/35 bg-[#121916] p-6 sm:p-7 text-[#EBF2EE] shadow-2xl space-y-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 border-b border-[#5E9E85]/18 pb-3">
                <div>
                  <div className="text-xs font-semibold text-[#78B89F]">التفسير الميسر</div>
                  <h3 className="text-base font-bold text-[#DCEBE4]">
                    {activeSurah.name} · الآية {toArabicDigits(inlineTafsir.ayahNumber)}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setInlineTafsir(null)}
                  aria-label="إغلاق التفسير"
                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[#5E9E85]/24 text-[#96ACA1] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="font-quran text-xl leading-[2.2] text-[#DCEBE4]">
                ﴿{inlineTafsir.ayahText}﴾
              </p>

              <div className="max-h-60 overflow-y-auto rounded-2xl border border-[#5E9E85]/18 bg-[#0C110F] p-4 text-sm leading-relaxed text-[#C5D8CE]">
                {inlineTafsir.loading ? (
                  <span className="inline-flex items-center gap-2 text-[#78B89F]">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>جاري تحميل التفسير...</span>
                  </span>
                ) : (
                  inlineTafsir.tafsirText
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={inlineTafsir.ayahNumber <= 1}
                    onClick={() => {
                      const prev = activeSurah.ayahs.find((a) => a.i === inlineTafsir.ayahNumber - 1);
                      if (prev) {
                        setSelectedAyah(prev);
                        void handleOpenInlineTafsir(activeSurah, prev);
                      }
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[#5E9E85]/25 px-3 text-xs font-semibold text-[#C5D8CE] disabled:opacity-35"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                    <span>الآية السابقة</span>
                  </button>
                  <button
                    type="button"
                    disabled={inlineTafsir.ayahNumber >= activeSurah.ayahs.length}
                    onClick={() => {
                      const next = activeSurah.ayahs.find((a) => a.i === inlineTafsir.ayahNumber + 1);
                      if (next) {
                        setSelectedAyah(next);
                        void handleOpenInlineTafsir(activeSurah, next);
                      }
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[#5E9E85]/25 px-3 text-xs font-semibold text-[#C5D8CE] disabled:opacity-35"
                  >
                    <span>الآية التالية</span>
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const num = inlineTafsir.ayahNumber;
                    setInlineTafsir(null);
                    setOrbOpen(false);
                    onOpenInTafsir(activeSurah.n, num);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#3B8067] px-4 text-xs font-bold text-white hover:bg-[#469176]"
                >
                  <ScrollText className="h-3.5 w-3.5" />
                  <span>فتح التفسير الكامل (ابن كثير والطبري)</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* FLOATING ORB MENU PANEL (Opens ONLY when clicking the Small Orb) */}
        {orbOpen && (
          <div
            className="fixed inset-0 z-[58] bg-black/25 backdrop-blur-[1px]"
            onClick={() => setOrbOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="fixed bottom-22 left-4 right-4 sm:right-auto sm:left-6 sm:w-[390px] max-h-[80vh] overflow-y-auto rounded-3xl border border-[#5E9E85]/35 bg-[#121916]/96 p-5 text-[#EBF2EE] shadow-2xl backdrop-blur-md space-y-4"
            >
              {/* Header inside Orb Menu */}
              <div className="flex items-center justify-between gap-2 border-b border-[#5E9E85]/18 pb-3">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#78B89F] truncate">{activeSurah.name}</div>
                  <div className="text-[11px] text-[#96ACA1] tabular-nums">
                    الآية المحددة: {toArabicDigits(targetAyah.i)} من {toArabicDigits(activeSurah.ayahs.length)} · صفحة {toArabicDigits(targetAyah.p)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOrbOpen(false)}
                  aria-label="إغلاق القائمة"
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-[#96ACA1] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {orbStatusMsg && (
                <div className="rounded-xl border border-[#5E9E85]/35 bg-[#3B8067]/22 px-3 py-2 text-xs font-semibold text-[#DCEBE4]">
                  {orbStatusMsg}
                </div>
              )}

              {/* Primary Requested Options: Bookmark/Stop, Tafsir, Audio Reciter */}
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSaveLastRead({
                        surahNumber: activeSurah.n,
                        ayahNumber: targetAyah.i,
                        surahName: activeSurah.name,
                        page: targetAyah.p,
                        updatedAt: Date.now(),
                      });
                      showTempOrbStatus(`تم تسجيل موضع الوقوف عند الآية ${toArabicDigits(targetAyah.i)}`);
                    }}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#3B8067] px-3 py-2 text-xs font-bold text-white hover:bg-[#469176]"
                  >
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span>تسجيل مكان الوقوف</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onToggleBookmark({
                        id: `${activeSurah.n}:${targetAyah.i}`,
                        surahNumber: activeSurah.n,
                        ayahNumber: targetAyah.i,
                        surahName: activeSurah.name,
                        text: cleanAyahTextForDisplay(activeSurah.n, targetAyah),
                        createdAt: Date.now(),
                      });
                      showTempOrbStatus(
                        isBookmarked(activeSurah.n, targetAyah.i)
                          ? 'تمت إزالة العلامة من المفضلة'
                          : `تم وضع علامة على الآية ${toArabicDigits(targetAyah.i)}`
                      );
                    }}
                    className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold ${
                      isBookmarked(activeSurah.n, targetAyah.i)
                        ? 'border-[#78B89F] bg-[#3B8067]/28 text-[#DCEBE4]'
                        : 'border-[#5E9E85]/28 text-[#C5D8CE] hover:bg-[#5E9E85]/14'
                    }`}
                  >
                    <Bookmark
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isBookmarked(activeSurah.n, targetAyah.i) ? 'fill-current text-[#78B89F]' : ''
                      }`}
                    />
                    <span>وضع علامة</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setOrbOpen(false);
                      void handleOpenInlineTafsir(activeSurah, targetAyah);
                    }}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#5E9E85]/28 bg-[#0C110F] px-3 py-2 text-xs font-semibold text-[#DCEBE4] hover:bg-[#5E9E85]/14"
                  >
                    <ScrollText className="h-3.5 w-3.5 text-[#78B89F]" />
                    <span>تفسير الآية {toArabicDigits(targetAyah.i)}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleShareAyah(activeSurah, targetAyah)}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#5E9E85]/28 bg-[#0C110F] px-3 py-2 text-xs font-semibold text-[#DCEBE4] hover:bg-[#5E9E85]/14"
                  >
                    {copiedKey === `${activeSurah.n}:${targetAyah.i}` ? (
                      <Check className="h-3.5 w-3.5 text-[#78B89F]" />
                    ) : (
                      <Share2 className="h-3.5 w-3.5 text-[#78B89F]" />
                    )}
                    <span>{copiedKey === `${activeSurah.n}:${targetAyah.i}` ? 'تم النسخ' : 'مشاركة الآية'}</span>
                  </button>
                </div>
              </div>

              {/* Reciter & Audio Playback Section */}
              <div className="rounded-2xl border border-[#5E9E85]/20 bg-[#0C110F] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold text-[#78B89F]">
                  <span className="inline-flex items-center gap-1.5">
                    <Headphones className="h-3.5 w-3.5" />
                    <span>القراءة بصوت الشيخ</span>
                  </span>
                  {isThisSurahTrack && duration > 0 && (
                    <span className="tabular-nums text-[11px]">
                      {formatClock(currentTime)} / {formatClock(duration)}
                    </span>
                  )}
                </div>

                <select
                  aria-label="اختيار القارئ"
                  value={isThisSurahTrack ? track.reciterId : readerReciterId}
                  onChange={(e) => handleReaderReciterChange(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#5E9E85]/24 bg-[#141D19] px-3 text-xs font-semibold text-[#EBF2EE] focus:outline-none"
                >
                  {RECITERS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleReaderAudioToggle}
                    className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#3B8067] px-3 text-xs font-bold text-white hover:bg-[#469176]"
                  >
                    {isThisSurahTrack && isLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : isThisSurahTrack && isPlaying ? (
                      <Pause className="h-3.5 w-3.5 fill-current" />
                    ) : (
                      <Play className="h-3.5 w-3.5 fill-current" />
                    )}
                    <span>
                      {isThisSurahTrack && isPlaying
                        ? 'إيقاف السورة'
                        : isThisSurahTrack
                        ? 'استئناف'
                        : 'سماع السورة'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      playAyah(
                        activeSurah.n,
                        activeSurah.name,
                        targetAyah.i,
                        targetAyah.n,
                        readerReciterId
                      )
                    }
                    className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-[#5E9E85]/28 px-3 text-xs font-semibold text-[#DCEBE4] hover:bg-[#5E9E85]/14"
                  >
                    <Play className="h-3 w-3 fill-current text-[#78B89F]" />
                    <span>الآية</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRepeatMode(repeatMode === 'surah' ? 'none' : 'surah')}
                    aria-label="تكرار السورة"
                    className={`flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border ${
                      repeatMode === 'surah'
                        ? 'border-[#78B89F] bg-[#3B8067]/28 text-[#DCEBE4]'
                        : 'border-[#5E9E85]/24 text-[#96ACA1]'
                    }`}
                  >
                    <Repeat className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Font Size, Night Paper, View Mode, Jump to Ayah */}
              <div className="space-y-2.5 border-t border-[#5E9E85]/16 pt-3">
                <div className="grid grid-cols-3 gap-2">
                  <div className="flex h-10 items-center justify-between rounded-xl border border-[#5E9E85]/22 bg-[#0C110F] px-1">
                    <button
                      type="button"
                      aria-label="تصغير الخط"
                      onClick={() => onChangeFontSize(Math.max(20, quranFontSize - 2))}
                      className="flex h-9 w-8 items-center justify-center text-[#DCEBE4]"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="text-xs font-bold tabular-nums">{toArabicDigits(quranFontSize)}</span>
                    <button
                      type="button"
                      aria-label="تكبير الخط"
                      onClick={() => onChangeFontSize(Math.min(48, quranFontSize + 2))}
                      className="flex h-9 w-8 items-center justify-center text-[#DCEBE4]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={onToggleMushafMode}
                    className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#5E9E85]/22 bg-[#0C110F] text-xs font-semibold text-[#DCEBE4]"
                  >
                    {mushafNightMode ? <Sun className="h-3.5 w-3.5 text-[#78B89F]" /> : <Moon className="h-3.5 w-3.5 text-[#78B89F]" />}
                    <span>{mushafNightMode ? 'ورق' : 'ليلي'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setViewMode(viewMode === 'mushaf' ? 'list' : 'mushaf')}
                    className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#5E9E85]/22 bg-[#0C110F] text-xs font-semibold text-[#DCEBE4]"
                  >
                    {viewMode === 'mushaf' ? (
                      <LayoutList className="h-3.5 w-3.5 text-[#78B89F]" />
                    ) : (
                      <BookOpen className="h-3.5 w-3.5 text-[#78B89F]" />
                    )}
                    <span>{viewMode === 'mushaf' ? 'قائمة' : 'مصحف'}</span>
                  </button>
                </div>

                <form onSubmit={handleJumpAyah} className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Hash className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#78B89F]" />
                    <input
                      type="number"
                      min={1}
                      max={activeSurah.ayahs.length}
                      value={jumpAyahInput}
                      onChange={(e) => setJumpAyahInput(e.target.value)}
                      placeholder={`انتقال لآية (١-${toArabicDigits(activeSurah.ayahs.length)})`}
                      className="h-10 w-full rounded-xl border border-[#5E9E85]/22 bg-[#0C110F] pr-8 pl-2.5 text-xs text-[#EBF2EE] placeholder:text-[#789286] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="h-10 rounded-xl bg-[#3B8067] px-3.5 text-xs font-bold text-white"
                  >
                    انتقال
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onIncrementWirdPages(1);
                      showTempOrbStatus('تمت إضافة صفحة إلى وردك اليومي');
                    }}
                    className="h-10 rounded-xl border border-[#5E9E85]/26 px-3 text-xs font-bold text-[#78B89F]"
                  >
                    +١ ورد
                  </button>
                </form>

                {/* Surah Navigation & Exit Fullscreen Mushaf */}
                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    disabled={activeSurah.n <= 1}
                    onClick={() => {
                      const prev = surahs.find((s) => s.n === activeSurah.n - 1);
                      if (prev) openSurah(prev, 1);
                    }}
                    className="inline-flex h-10 items-center gap-1 rounded-xl border border-[#5E9E85]/22 px-3 text-xs font-semibold text-[#C5D8CE] disabled:opacity-35"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                    <span>السابقة</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSurahNum(null);
                      setSelectedAyah(null);
                      setOrbOpen(false);
                    }}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#5E9E85]/35 bg-[#192821] px-4 text-xs font-bold text-[#DCEBE4] hover:bg-[#23372E]"
                  >
                    <ArrowRight className="h-3.5 w-3.5 text-[#78B89F]" />
                    <span>فهرس السور</span>
                  </button>

                  <button
                    type="button"
                    disabled={activeSurah.n >= 114}
                    onClick={() => {
                      const next = surahs.find((s) => s.n === activeSurah.n + 1);
                      if (next) openSurah(next, 1);
                    }}
                    className="inline-flex h-10 items-center gap-1 rounded-xl border border-[#5E9E85]/22 px-3 text-xs font-semibold text-[#C5D8CE] disabled:opacity-35"
                  >
                    <span>التالية</span>
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SMALL FLOATING ORB ("كورة صغيرة") — ONLY CONTROL VISIBLE OVER MUSHAF */}
        <button
          type="button"
          onClick={() => setOrbOpen((prev) => !prev)}
          aria-label="خيارات المصحف"
          title="خيارات المصحف"
          className={`fixed bottom-5 left-5 z-[60] flex h-13 w-13 items-center justify-center rounded-full border-2 shadow-xl transition-transform active:scale-95 ${
            orbOpen
              ? 'border-[#78B89F] bg-[#162820] text-[#DCEBE4] scale-105'
              : 'border-[#78B89F]/70 bg-[#2F6F58]/92 dark:bg-[#3B8067]/92 text-white hover:scale-105 backdrop-blur-md'
          }`}
        >
          {orbOpen ? (
            <X className="h-5 w-5" />
          ) : (
            <svg viewBox="0 0 32 32" className="h-6 w-6">
              <rect
                x="7.5"
                y="7.5"
                width="17"
                height="17"
                rx="2"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
              />
              <rect
                x="7.5"
                y="7.5"
                width="17"
                height="17"
                rx="2"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                transform="rotate(45 16 16)"
              />
              <circle cx="16" cy="16" r="2.6" fill="currentColor" />
            </svg>
          )}
        </button>
      </div>
    );
  }

  // ---------- SURAH INDEX & FULL-QURAN SEARCH VIEW ----------
  return (
    <div className="space-y-7 animate-noor-in">
      {lastRead && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#2F6F58]/24 dark:border-[#5E9E85]/26 bg-gradient-to-l from-[#2F6F58]/10 dark:from-[#3B8067]/14 to-transparent p-6">
          <div>
            <div className="text-xs font-semibold text-[#2F6F58] dark:text-[#78B89F]">آخر موضع قراءة</div>
            <div className="mt-1.5 text-base font-bold text-[#16231D] dark:text-[#EBF2EE]">
              {lastRead.surahName} · الآية {toArabicDigits(lastRead.ayahNumber)} · صفحة {toArabicDigits(lastRead.page)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const target = surahs.find((s) => s.n === lastRead.surahNumber);
              if (target) openSurah(target, lastRead.ayahNumber);
            }}
            className="min-h-[44px] rounded-xl bg-[#2F6F58] dark:bg-[#3B8067] px-5 py-2 text-xs font-bold text-white hover:bg-[#398268] dark:hover:bg-[#469176] transition"
          >
            متابعة القراءة
          </button>
        </div>
      )}

      <div className="rounded-2xl border border-[#2F6F58]/16 dark:border-[#5E9E85]/18 bg-white dark:bg-[#141D19] p-5 sm:p-6 space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#2F6F58] dark:text-[#78B89F]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث باسم السورة، رقمها، أو بأي كلمة في آيات القرآن الكريم..."
            className="h-12 w-full rounded-xl border border-[#2F6F58]/20 dark:border-[#5E9E85]/22 bg-[#F1F5F0] dark:bg-[#0F1613] pr-10 pl-4 text-sm text-[#16231D] dark:text-[#EBF2EE] placeholder:text-[#789286] focus:border-[#2F6F58] dark:focus:border-[#78B89F] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1 rounded-xl bg-[#EEF2EC] dark:bg-[#0F1613] p-1">
            {(
              [
                { id: 'all', label: 'جميع السور (١١٤)' },
                { id: 'Meccan', label: 'مكية' },
                { id: 'Medinan', label: 'مدنية' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTypeFilter(tab.id)}
                className={`min-h-[40px] rounded-lg px-4 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                  typeFilter === tab.id
                    ? 'bg-[#2F6F58] dark:bg-[#3B8067] text-white'
                    : 'text-[#526D61] dark:text-[#96ACA1] hover:text-[#16231D] dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2.5">
            <label htmlFor="juz-select" className="text-xs font-semibold text-[#526D61] dark:text-[#96ACA1]">
              تصفية بالجزء:
            </label>
            <select
              id="juz-select"
              value={juzFilter}
              onChange={(e) => setJuzFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
              className="h-11 rounded-xl border border-[#2F6F58]/20 dark:border-[#5E9E85]/22 bg-[#F1F5F0] dark:bg-[#0F1613] px-3.5 text-xs font-semibold text-[#16231D] dark:text-[#EBF2EE] focus:border-[#2F6F58] dark:focus:border-[#78B89F] focus:outline-none"
            >
              <option value="all">كل الأجزاء (٣٠)</option>
              {Array.from({ length: 30 }, (_, idx) => idx + 1).map((j) => (
                <option key={j} value={j}>
                  الجزء {toArabicDigits(j)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {searchQuery.trim().length >= 2 && (
        <section className="rounded-2xl border border-[#2F6F58]/16 dark:border-[#5E9E85]/18 bg-white dark:bg-[#141D19] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#19382C] dark:text-[#DCEBE4]">
              نتائج البحث في الآيات ({toArabicDigits(ayahSearchResults.length)})
            </h3>
            {searchingAyahs && <span className="text-xs text-[#96ACA1]">جاري البحث...</span>}
          </div>

          {ayahSearchResults.length === 0 && !searchingAyahs ? (
            <p className="text-xs text-[#526D61] dark:text-[#96ACA1]">
              لا توجد آيات مطابقة لعبارة البحث.
            </p>
          ) : (
            <div className="max-h-80 space-y-2 overflow-y-auto divide-y divide-[#2F6F58]/10 dark:divide-[#5E9E85]/12">
              {ayahSearchResults.map((res) => (
                <button
                  key={res.ayah.n}
                  type="button"
                  onClick={() => {
                    const surah = surahs.find((s) => s.n === res.surahNumber);
                    if (surah) openSurah(surah, res.ayah.i);
                  }}
                  className="w-full pt-3 pb-2.5 text-right hover:bg-[#2F6F58]/6 dark:hover:bg-[#5E9E85]/8 rounded-xl px-3 transition-colors"
                >
                  <div className="text-xs font-bold text-[#2F6F58] dark:text-[#78B89F]">
                    {res.surahName} · الآية {toArabicDigits(res.ayah.i)}
                  </div>
                  <div className="mt-1 font-quran text-lg text-[#16231D] dark:text-[#EBF2EE]">
                    {res.ayah.t}
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredSurahs.map((surah) => (
          <button
            key={surah.n}
            type="button"
            onClick={() => openSurah(surah, 1)}
            className="flex min-h-[82px] items-center justify-between gap-4 rounded-2xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-white dark:bg-[#141D19] p-5 text-right transition-all hover:border-[#2F6F58]/35 dark:hover:border-[#78B89F]/35 hover:bg-[#F1F5F0] dark:hover:bg-[#19241F]"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#2F6F58]/22 dark:border-[#5E9E85]/24 bg-[#2F6F58]/8 dark:bg-[#3B8067]/15 text-sm font-bold text-[#19382C] dark:text-[#DCEBE4] tabular-nums">
                {toArabicDigits(surah.n)}
              </div>
              <div className="min-w-0">
                <div className="truncate font-display text-lg font-bold text-[#16231D] dark:text-[#EBF2EE]">
                  {surah.name}
                </div>
                <div className="text-xs text-[#526D61] dark:text-[#96ACA1]">
                  {surah.type === 'Meccan' ? 'مكية' : 'مدنية'} · {toArabicDigits(surah.ayahs.length)} آية
                </div>
              </div>
            </div>
            <ChevronLeft className="h-4 w-4 shrink-0 text-[#2F6F58] dark:text-[#78B89F]" />
          </button>
        ))}
      </div>
    </div>
  );
};
