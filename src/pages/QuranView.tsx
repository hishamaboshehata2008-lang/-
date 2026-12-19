import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Hash,
  Headphones,
  Home,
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
import { ReciterPicker } from '@/src/components/ReciterPicker';
import { useAudioPlayer } from '@/src/context/AudioContext';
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

const MushafCornerOrnament: React.FC<{
  position: 'tr' | 'tl' | 'br' | 'bl';
  className?: string;
}> = ({ position, className = '' }) => {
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
      viewBox="0 0 44 44"
      style={{ transform: transformMap[position] }}
      className={`pointer-events-none absolute ${posMap[position]} h-8 w-8 sm:h-11 sm:w-11 ${className}`}
    >
      <path
        d="M42,2 L14,2 C7,2 2,7 2,14 L2,42"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M36,6 L16,6 C10,6 6,10 6,16 L6,36"
        fill="none"
        stroke="currentColor"
        strokeWidth="0.95"
        opacity="0.72"
      />
      <circle cx="12" cy="12" r="2.6" fill="currentColor" opacity="0.82" />
      <path
        d="M19,11 C19,15.4 15.4,19 11,19"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.15"
        opacity="0.78"
      />
      <path
        d="M27,6 C25,9 22,10 19,10 M6,27 C9,25 10,22 10,19"
        fill="none"
        stroke="currentColor"
        strokeWidth="0.8"
        opacity="0.6"
      />
    </svg>
  );
};

const AyahRosetteMarker: React.FC<{
  number: number;
  isSajdah?: boolean;
  bookmarked: boolean;
  isStopMark: boolean;
  nightMode: boolean;
}> = ({ number, isSajdah, bookmarked, isStopMark, nightMode }) => {
  const digits = toArabicDigits(number);
  const strokeColor = isStopMark
    ? nightMode
      ? '#E5B95C'
      : '#9B6316'
    : bookmarked
    ? nightMode
      ? '#6EC4A3'
      : '#1F6A50'
    : nightMode
    ? '#C9A760'
    : '#9C7A35';
  const fillBg = isStopMark
    ? nightMode
      ? 'rgba(229,185,92,0.22)'
      : 'rgba(205,152,48,0.2)'
    : bookmarked
    ? nightMode
      ? 'rgba(110,196,163,0.2)'
      : 'rgba(31,106,80,0.14)'
    : nightMode
    ? 'rgba(201,167,96,0.1)'
    : 'rgba(182,147,79,0.14)';
  const numColor = nightMode ? '#F3E8CE' : '#2D210E';
  const wide = digits.length >= 3;

  return (
    <span
      className="relative inline-flex items-center justify-center align-middle mx-1 select-none"
      style={{
        width: wide ? '1.62em' : '1.38em',
        height: '1.38em',
      }}
    >
      {isSajdah && (
        <span
          className={`absolute -top-3 text-[0.55em] leading-none ${
            nightMode ? 'text-[#E5B95C]' : 'text-[#8C6523]'
          }`}
          title="موضع سجدة تلاوة"
        >
          ۩
        </span>
      )}
      <svg
        viewBox="0 0 36 36"
        aria-hidden="true"
        className="h-full w-full"
      >
        <circle cx="18" cy="18" r="13.5" fill={fillBg} stroke={strokeColor} strokeWidth="1.5" />
        <circle
          cx="18"
          cy="18"
          r="10.8"
          fill="none"
          stroke={strokeColor}
          strokeWidth="0.7"
          strokeDasharray="1.6 1.8"
        />
        <path
          d="M18 1.5 L20.4 4.5 L15.6 4.5 Z M18 34.5 L20.4 31.5 L15.6 31.5 Z M1.5 18 L4.5 20.4 L4.5 15.6 Z M34.5 18 L31.5 20.4 L31.5 15.6 Z"
          fill={strokeColor}
          opacity="0.88"
        />
      </svg>
      <span
        className="absolute inset-0 flex items-center justify-center font-sans font-bold leading-none tabular-nums"
        style={{
          color: numColor,
          fontSize: wide ? '0.38em' : digits.length === 2 ? '0.43em' : '0.48em',
          paddingTop: '0.06em',
        }}
      >
        {digits}
      </span>
    </span>
  );
};

const SurahCartouche: React.FC<{
  name: string;
  revelationType: 'Meccan' | 'Medinan';
  ayahCount: number;
  hizb: number;
  nightMode: boolean;
}> = ({ name, revelationType, ayahCount, hizb, nightMode }) => {
  const accentText = nightMode ? 'text-[#F5EAD0]' : 'text-[#21180B]';
  const subText = nightMode ? 'text-[#C9A760]' : 'text-[#7F6128]';
  const frameStyle = nightMode
    ? 'border-[#B6934F]/55 bg-gradient-to-l from-[#241D14] via-[#2B2217] to-[#241D14]'
    : 'border-[#9B7A3B]/65 bg-gradient-to-l from-[#EBDCBA] via-[#F7EED6] to-[#EBDCBA]';
  const innerLine = nightMode ? 'border-[#C9A760]/32' : 'border-[#2D5948]/28';

  return (
    <header
      className={`relative mb-6 rounded-[4px] border-y-[2.5px] border-x-[2px] ${frameStyle} px-4 py-3.5 text-center shadow-sm`}
    >
      <div className={`pointer-events-none absolute inset-[3px] border ${innerLine}`} />
      <div className="relative flex items-center justify-between gap-2">
        <div className={`hidden sm:flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-[11px] font-bold ${innerLine} ${subText}`}>
          <span>{revelationType === 'Meccan' ? 'مكية' : 'مدنية'}</span>
        </div>

        <div className="mx-auto flex items-center gap-3 sm:gap-4">
          <svg aria-hidden="true" viewBox="0 0 28 28" className={`h-5 w-5 shrink-0 ${subText}`}>
            <rect
              x="7"
              y="7"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
            />
            <rect
              x="7"
              y="7"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              transform="rotate(45 14 14)"
            />
            <circle cx="14" cy="14" r="2.2" fill="currentColor" />
          </svg>
          <h1 className={`font-display text-2xl sm:text-3xl font-bold leading-tight ${accentText}`}>
            {name}
          </h1>
          <svg aria-hidden="true" viewBox="0 0 28 28" className={`h-5 w-5 shrink-0 ${subText}`}>
            <rect
              x="7"
              y="7"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
            />
            <rect
              x="7"
              y="7"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              transform="rotate(45 14 14)"
            />
            <circle cx="14" cy="14" r="2.2" fill="currentColor" />
          </svg>
        </div>

        <div className={`hidden sm:flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-[11px] font-bold tabular-nums ${innerLine} ${subText}`}>
          <span>آياتها {toArabicDigits(ayahCount)}</span>
        </div>
      </div>

      <div className={`mt-1.5 flex sm:hidden items-center justify-center gap-2 text-[11px] font-semibold ${subText}`}>
        <span>{revelationType === 'Meccan' ? 'مكية' : 'مدنية'}</span>
        <span aria-hidden="true">·</span>
        <span>آياتها {toArabicDigits(ayahCount)}</span>
        <span aria-hidden="true">·</span>
        <span>الحزب {toArabicDigits(hizb)}</span>
      </div>
    </header>
  );
};

interface PopoverCoords {
  left: number;
  top: number;
  arrowLeft: number;
  placement: 'above' | 'below';
}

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
  onClearTarget?: () => void;
  onExitToHome?: () => void;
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
  onClearTarget,
  onExitToHome,
}) => {
  const {
    playSurah,
    playAyah,
    track,
    isPlaying,
    isLoading,
    error: audioError,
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
  const [popoverCoords, setPopoverCoords] = useState<PopoverCoords | null>(null);
  const [viewMode, setViewMode] = useState<'mushaf' | 'list'>('mushaf');
  const [readerReciterId, setReaderReciterId] = useState<string>(defaultReciterId);

  useEffect(() => {
    setReaderReciterId(defaultReciterId);
  }, [defaultReciterId]);

  const [orbOpen, setOrbOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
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

  const readerScrollRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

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
      setPopoverCoords(null);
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

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 2300);
  }, []);

  const exitToSurahIndex = useCallback(() => {
    setSelectedSurahNum(null);
    setSelectedAyah(null);
    setPopoverCoords(null);
    setOrbOpen(false);
    setInlineTafsir(null);
    onClearTarget?.();
  }, [onClearTarget]);

  const exitToHome = useCallback(() => {
    setSelectedSurahNum(null);
    setSelectedAyah(null);
    setPopoverCoords(null);
    setOrbOpen(false);
    setInlineTafsir(null);
    onClearTarget?.();
    onExitToHome?.();
  }, [onClearTarget, onExitToHome]);

  const computePopoverCoords = useCallback((el: HTMLElement): PopoverCoords => {
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const popoverWidth = Math.min(344, vw - 20);
    const popoverHeight = 76;
    const anchorX = rect.left + rect.width / 2;

    let left = anchorX - popoverWidth / 2;
    left = Math.max(10, Math.min(left, vw - popoverWidth - 10));

    let placement: 'above' | 'below' = 'above';
    let top = rect.top - popoverHeight - 10;
    if (top < 62) {
      placement = 'below';
      top = rect.bottom + 10;
    }

    const arrowLeft = Math.max(20, Math.min(anchorX - left, popoverWidth - 20));
    return { left, top, arrowLeft, placement };
  }, []);

  const activeSurah = useMemo(
    () => surahs.find((s) => s.n === selectedSurahNum) || null,
    [surahs, selectedSurahNum]
  );

  // Scroll to initial jumped ayah when opening from index / search / bookmark
  useEffect(() => {
    if (selectedSurahNum && selectedAyah && !popoverCoords) {
      const timer = window.setTimeout(() => {
        const el = document.getElementById(`ayah-${selectedSurahNum}-${selectedAyah.i}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 150);
      return () => window.clearTimeout(timer);
    }
  }, [selectedSurahNum, selectedAyah, popoverCoords]);

  // Reposition floating popover on scroll / resize while open
  useEffect(() => {
    if (!activeSurah || !selectedAyah || !popoverCoords) return;
    const scroller = readerScrollRef.current;

    const reposition = () => {
      const el = document.getElementById(`ayah-${activeSurah.n}-${selectedAyah.i}`);
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.bottom < 40 || rect.top > window.innerHeight - 40) {
        setPopoverCoords(null);
        return;
      }
      setPopoverCoords(computePopoverCoords(el));
    };

    scroller?.addEventListener('scroll', reposition, { passive: true });
    window.addEventListener('resize', reposition);
    return () => {
      scroller?.removeEventListener('scroll', reposition);
      window.removeEventListener('resize', reposition);
    };
  }, [activeSurah, selectedAyah, popoverCoords !== null, computePopoverCoords]);

  // Keyboard Escape handler: closes popover / tafsir / orb first, otherwise exits back to Surah Index
  useEffect(() => {
    if (!activeSurah) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (inlineTafsir) {
        setInlineTafsir(null);
      } else if (orbOpen) {
        setOrbOpen(false);
      } else if (popoverCoords) {
        setPopoverCoords(null);
      } else {
        exitToSurahIndex();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeSurah, inlineTafsir, orbOpen, popoverCoords, exitToSurahIndex]);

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

  const targetAyah = useMemo(() => {
    if (!activeSurah) return null;
    if (selectedAyah) return selectedAyah;
    if (lastRead && lastRead.surahNumber === activeSurah.n) {
      return activeSurah.ayahs.find((a) => a.i === lastRead.ayahNumber) || activeSurah.ayahs[0];
    }
    return activeSurah.ayahs[0] || null;
  }, [activeSurah, selectedAyah, lastRead]);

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
    setPopoverCoords(null);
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
    window.setTimeout(() => {
      readerScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    }, 10);
  };

  const handleAyahClick = (ayah: AyahItem, e: React.MouseEvent<HTMLElement>) => {
    e.stopPropagation();
    const isSameAndOpen = selectedAyah?.n === ayah.n && popoverCoords !== null;
    if (isSameAndOpen) {
      setPopoverCoords(null);
      setSelectedAyah(null);
      return;
    }
    setOrbOpen(false);
    setSelectedAyah(ayah);
    setPopoverCoords(computePopoverCoords(e.currentTarget));
  };

  const handleOpenInlineTafsir = async (surah: SurahItem, ayah: AyahItem) => {
    setPopoverCoords(null);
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
      setPopoverCoords(null);
      onSaveLastRead({
        surahNumber: activeSurah.n,
        ayahNumber: ayah.i,
        surahName: activeSurah.name,
        page: ayah.p,
        updatedAt: Date.now(),
      });
      setOrbOpen(false);
      window.setTimeout(() => {
        document.getElementById(`ayah-${activeSurah.n}-${ayah.i}`)?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }, 100);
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
      showToast('تم نسخ الآية لمشاركتها');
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

  // ---------- AUTHENTIC FULL-WIDTH PRINTED MUSHAF READER ----------
  if (activeSurah && targetAyah) {
    const firstAyah = activeSurah.ayahs[0];
    const hizbStart = firstAyah ? Math.ceil(firstAyah.h / 4) : 1;
    const isThisSurahTrack = track?.surahNumber === activeSurah.n && !track?.ayahNumber;
    const isPopoverAyahPlaying =
      Boolean(selectedAyah) &&
      track?.surahNumber === activeSurah.n &&
      track?.ayahNumber === selectedAyah?.i &&
      isPlaying;
    const isPopoverAyahLoading =
      Boolean(selectedAyah) &&
      track?.surahNumber === activeSurah.n &&
      track?.ayahNumber === selectedAyah?.i &&
      isLoading;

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

    const handleToggleAyahBookmark = (ayah: AyahItem) => {
      const wasBookmarked = isBookmarked(activeSurah.n, ayah.i);
      onToggleBookmark({
        id: `${activeSurah.n}:${ayah.i}`,
        surahNumber: activeSurah.n,
        ayahNumber: ayah.i,
        surahName: activeSurah.name,
        text: cleanAyahTextForDisplay(activeSurah.n, ayah),
        createdAt: Date.now(),
      });
      showToast(
        wasBookmarked
          ? 'تمت إزالة العلامة من المفضلة'
          : `تم وضع علامة على الآية ${toArabicDigits(ayah.i)}`
      );
    };

    const handleMarkStop = (ayah: AyahItem) => {
      onSaveLastRead({
        surahNumber: activeSurah.n,
        ayahNumber: ayah.i,
        surahName: activeSurah.name,
        page: ayah.p,
        updatedAt: Date.now(),
      });
      showToast(`تم تسجيل موضع الوقوف عند الآية ${toArabicDigits(ayah.i)}`);
    };

    const handleListenAyah = (ayah: AyahItem) => {
      const isSamePlayingAyah =
        track?.surahNumber === activeSurah.n && track?.ayahNumber === ayah.i;
      if (isSamePlayingAyah) {
        togglePlayPause();
      } else {
        void playAyah(activeSurah.n, activeSurah.name, ayah.i, ayah.n, readerReciterId);
      }
    };

    const popoverWidth =
      typeof window !== 'undefined' ? Math.min(344, window.innerWidth - 20) : 330;

    return (
      <div
        ref={readerScrollRef}
        onClick={() => {
          if (popoverCoords) setPopoverCoords(null);
        }}
        className={`fixed inset-0 z-50 overflow-y-auto overflow-x-hidden transition-colors ${
          mushafNightMode
            ? 'mushaf-desk-dark text-[#F0E6CE]'
            : 'mushaf-desk-light text-[#1C150C]'
        }`}
      >
        {/* Subtle Always-Reachable Top Exit Bar matching real Mushaf parchment & gold */}
        <div
          onClick={(e) => e.stopPropagation()}
          className={`sticky top-0 z-40 flex h-12 w-full items-center justify-between gap-2 border-b px-3 sm:px-6 backdrop-blur-md transition-colors ${
            mushafNightMode
              ? 'border-[#C9A760]/22 bg-[#14100B]/88 text-[#F0E6CE]'
              : 'border-[#9B7A3B]/28 bg-[#F4EAD2]/88 text-[#2D210E]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={exitToSurahIndex}
              aria-label="العودة إلى فهرس السور"
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors shrink-0 ${
                mushafNightMode
                  ? 'border-[#C9A760]/35 bg-[#1F1912] text-[#F0E6CE] hover:bg-[#2B2217]'
                  : 'border-[#9B7A3B]/45 bg-[#FBF5E6] text-[#2D210E] hover:bg-[#EFE2C3]'
              }`}
            >
              <ArrowRight className="h-3.5 w-3.5" />
              <span>رجوع</span>
            </button>

            {onExitToHome && (
              <button
                type="button"
                onClick={exitToHome}
                aria-label="العودة إلى الرئيسية"
                title="الرئيسية"
                className={`inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl border px-2 text-xs font-semibold transition-colors shrink-0 ${
                  mushafNightMode
                    ? 'border-[#C9A760]/28 bg-transparent text-[#D6C193] hover:bg-[#241D14]'
                    : 'border-[#9B7A3B]/35 bg-transparent text-[#6A4F1E] hover:bg-[#EFE2C3]'
                }`}
              >
                <Home className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="min-w-0 text-center">
            <span className="font-display text-sm sm:text-base font-bold truncate block">
              {activeSurah.name}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleMushafMode}
            aria-label={mushafNightMode ? 'التبديل إلى ورق المصحف' : 'التبديل إلى القراءة الليلية'}
            title={mushafNightMode ? 'ورق المصحف' : 'ليلي هادئ'}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors shrink-0 ${
              mushafNightMode
                ? 'border-[#C9A760]/30 bg-[#1F1912] text-[#E5C882]'
                : 'border-[#9B7A3B]/38 bg-[#FBF5E6] text-[#7A5B24]'
            }`}
          >
            {mushafNightMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{mushafNightMode ? 'ورق' : 'ليلي'}</span>
          </button>
        </div>

        {/* Transient Confirmation Toast */}
        {toastMsg && (
          <div className="pointer-events-none fixed top-15 left-1/2 z-[65] -translate-x-1/2 rounded-full border border-[#C9A760]/55 bg-[#201911]/95 px-4 py-1.5 text-xs font-bold text-[#F5E9CC] shadow-xl backdrop-blur-md">
            {toastMsg}
          </div>
        )}

        {/* Full-Width Printed Mushaf Pages */}
        <div className="w-full px-2 sm:px-5 lg:px-10 py-3 sm:py-6 pb-28">
          {viewMode === 'mushaf' ? (
            <div className="w-full space-y-6">
              {mushafPages.map((pageBlock, pageIdx) => (
                <article
                  key={pageBlock.pageNum}
                  className={`relative mx-auto w-full rounded-[8px] border p-2.5 sm:p-6 lg:p-8 transition-colors ${
                    mushafNightMode
                      ? 'mushaf-paper-dark border-[#B6934F]/36'
                      : 'mushaf-paper-light border-[#9B7A3B]/48'
                  }`}
                >
                  {/* Layered physical page-edge accent lines on left/right */}
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none hidden sm:block absolute inset-y-2 -left-1.5 w-1 rounded-l border-y border-l ${
                      mushafNightMode
                        ? 'border-[#B6934F]/25 bg-[#120E0A]'
                        : 'border-[#9B7A3B]/35 bg-[#E7D5AE]'
                    }`}
                  />
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none hidden sm:block absolute inset-y-2 -right-1.5 w-1 rounded-r border-y border-r ${
                      mushafNightMode
                        ? 'border-[#B6934F]/25 bg-[#120E0A]'
                        : 'border-[#9B7A3B]/35 bg-[#E7D5AE]'
                    }`}
                  />

                  {/* Authentic Printed Mushaf Running Header */}
                  <div
                    className={`mb-2.5 flex items-center justify-between border-b pb-1.5 px-1.5 text-xs sm:text-sm font-bold ${
                      mushafNightMode
                        ? 'border-[#C9A760]/25 text-[#D8BC7A]'
                        : 'border-[#9B7A3B]/32 text-[#6F521F]'
                    }`}
                  >
                    <span>
                      الجزء {toArabicDigits(pageBlock.juz)} · الحزب {toArabicDigits(pageBlock.hizb)}
                    </span>
                    <span className="font-display text-sm sm:text-base">{activeSurah.name}</span>
                  </div>

                  {/* Double Illuminated Gold/Emerald Mushaf Frame */}
                  <div
                    className={`relative border-[2px] p-1 sm:p-2 ${
                      mushafNightMode
                        ? 'border-[#B6934F]/48'
                        : 'border-[#9B7A3B]/62'
                    }`}
                  >
                    <div
                      className={`relative border px-3 py-5 sm:px-8 sm:py-8 lg:px-12 lg:py-10 ${
                        mushafNightMode
                          ? 'border-[#6A8E7A]/34'
                          : 'border-[#2E5948]/38'
                      }`}
                    >
                      <MushafCornerOrnament
                        position="tr"
                        className={mushafNightMode ? 'text-[#C9A760]/68' : 'text-[#9B7A3B]/75'}
                      />
                      <MushafCornerOrnament
                        position="tl"
                        className={mushafNightMode ? 'text-[#C9A760]/68' : 'text-[#9B7A3B]/75'}
                      />
                      <MushafCornerOrnament
                        position="br"
                        className={mushafNightMode ? 'text-[#C9A760]/68' : 'text-[#9B7A3B]/75'}
                      />
                      <MushafCornerOrnament
                        position="bl"
                        className={mushafNightMode ? 'text-[#C9A760]/68' : 'text-[#9B7A3B]/75'}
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
                                mushafNightMode ? 'text-[#F3E8CE]' : 'text-[#1C150C]'
                              }`}
                            >
                              بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                            </div>
                          )}
                        </>
                      )}

                      {/* Continuous Justified Quranic Mushaf Text */}
                      <div
                        className="font-quran text-justify leading-[2.45] sm:leading-[2.6]"
                        style={{ fontSize: `${quranFontSize}px` }}
                      >
                        {pageBlock.ayahs.map((ayah) => {
                          const isSelected = selectedAyah?.n === ayah.n;
                          const bookmarked = isBookmarked(activeSurah.n, ayah.i);
                          const isStopMark =
                            lastRead?.surahNumber === activeSurah.n &&
                            lastRead?.ayahNumber === ayah.i;
                          const isPlayingThis =
                            track?.surahNumber === activeSurah.n &&
                            track?.ayahNumber === ayah.i &&
                            isPlaying;
                          const displayText = cleanAyahTextForDisplay(activeSurah.n, ayah);

                          return (
                            <span
                              key={ayah.n}
                              id={`ayah-${activeSurah.n}-${ayah.i}`}
                              role="button"
                              tabIndex={0}
                              onClick={(e) => handleAyahClick(ayah, e)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  const el = e.currentTarget;
                                  setSelectedAyah(ayah);
                                  setPopoverCoords(computePopoverCoords(el));
                                }
                              }}
                              className={`cursor-pointer rounded-md px-0.5 transition-colors ${
                                isSelected || isPlayingThis
                                  ? mushafNightMode
                                    ? 'bg-[#C9A760]/24 text-[#FFF7E2]'
                                    : 'bg-[#C8A252]/30 text-[#1A1308]'
                                  : isStopMark
                                  ? mushafNightMode
                                    ? 'bg-[#C9A760]/12 border-b-2 border-[#C9A760]/60'
                                    : 'bg-[#D7B973]/22 border-b-2 border-[#9B7A3B]/65'
                                  : bookmarked
                                  ? mushafNightMode
                                    ? 'bg-[#3B8067]/18'
                                    : 'bg-[#2F6F58]/10'
                                  : mushafNightMode
                                  ? 'hover:bg-[#C9A760]/12'
                                  : 'hover:bg-[#C8A252]/16'
                              }`}
                            >
                              {displayText}
                              <AyahRosetteMarker
                                number={ayah.i}
                                isSajdah={Boolean(ayah.s)}
                                bookmarked={bookmarked}
                                isStopMark={isStopMark}
                                nightMode={mushafNightMode}
                              />{' '}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Authentic Bottom Centered Page Medallion */}
                  <div
                    className={`mt-3.5 flex items-center justify-center gap-3 text-xs sm:text-sm font-bold tabular-nums ${
                      mushafNightMode ? 'text-[#C9A760]' : 'text-[#7B5D27]'
                    }`}
                  >
                    <span className="h-px w-14 bg-current opacity-45" />
                    <span
                      className={`inline-flex min-w-[34px] items-center justify-center rounded-full border px-2.5 py-0.5 ${
                        mushafNightMode
                          ? 'border-[#C9A760]/45 bg-[#1C160F]'
                          : 'border-[#9B7A3B]/50 bg-[#F7EED7]'
                      }`}
                    >
                      {toArabicDigits(pageBlock.pageNum)}
                    </span>
                    <span className="h-px w-14 bg-current opacity-45" />
                  </div>
                </article>
              ))}
            </div>
          ) : (
            /* Full-Width Verse-by-Verse List Mode (Matching Authentic Parchment Palette) */
            <article
              className={`mx-auto w-full rounded-2xl border p-4 sm:p-8 shadow-lg transition-colors ${
                mushafNightMode
                  ? 'mushaf-paper-dark border-[#B6934F]/36'
                  : 'mushaf-paper-light border-[#9B7A3B]/48'
              }`}
            >
              <SurahCartouche
                name={activeSurah.name}
                revelationType={activeSurah.type}
                ayahCount={activeSurah.ayahs.length}
                hizb={hizbStart}
                nightMode={mushafNightMode}
              />

              {activeSurah.n !== 1 && activeSurah.n !== 9 && (
                <div
                  className={`mb-6 text-center font-quran text-2xl sm:text-3xl ${
                    mushafNightMode ? 'text-[#F3E8CE]' : 'text-[#1C150C]'
                  }`}
                >
                  بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                </div>
              )}

              <div
                className={`divide-y ${
                  mushafNightMode ? 'divide-[#C9A760]/18' : 'divide-[#9B7A3B]/24'
                }`}
              >
                {activeSurah.ayahs.map((ayah) => {
                  const bookmarked = isBookmarked(activeSurah.n, ayah.i);
                  const isStopMark =
                    lastRead?.surahNumber === activeSurah.n && lastRead?.ayahNumber === ayah.i;
                  const isSelected = selectedAyah?.n === ayah.n;
                  const displayText = cleanAyahTextForDisplay(activeSurah.n, ayah);
                  return (
                    <div
                      key={ayah.n}
                      id={`ayah-${activeSurah.n}-${ayah.i}`}
                      onClick={(e) => handleAyahClick(ayah, e)}
                      className={`cursor-pointer py-5 px-3 sm:px-4 rounded-xl transition-colors ${
                        isSelected
                          ? mushafNightMode
                            ? 'bg-[#C9A760]/20'
                            : 'bg-[#C8A252]/24'
                          : mushafNightMode
                          ? 'hover:bg-[#C9A760]/10'
                          : 'hover:bg-[#C8A252]/12'
                      }`}
                    >
                      <p
                        className="font-quran text-right leading-[2.45]"
                        style={{ fontSize: `${quranFontSize}px` }}
                      >
                        {displayText}
                        <AyahRosetteMarker
                          number={ayah.i}
                          isSajdah={Boolean(ayah.s)}
                          bookmarked={bookmarked}
                          isStopMark={isStopMark}
                          nightMode={mushafNightMode}
                        />
                      </p>
                      <div
                        className={`mt-2 text-[11px] font-semibold ${
                          mushafNightMode ? 'text-[#C9A760]/85' : 'text-[#7F6128]'
                        }`}
                      >
                        صفحة {toArabicDigits(ayah.p)} · الجزء {toArabicDigits(ayah.j)}
                        {isStopMark ? ' · موضع الوقوف' : ''}
                        {bookmarked ? ' · محفوظة بالمفضلة' : ''}
                      </div>
                    </div>
                  );
                })}
              </div>
            </article>
          )}
        </div>

        {/* FLOATING RECTANGULAR AYAH POPOVER (Directly Above Tapped Ayah) */}
        {selectedAyah && popoverCoords && (
          <div
            ref={popoverRef}
            onClick={(e) => e.stopPropagation()}
            style={{
              left: `${popoverCoords.left}px`,
              top: `${popoverCoords.top}px`,
              width: `${popoverWidth}px`,
            }}
            role="menu"
            aria-label={`خيارات الآية ${toArabicDigits(selectedAyah.i)}`}
            className={`fixed z-[62] rounded-2xl border shadow-2xl animate-mushaf-popover ${
              mushafNightMode
                ? 'border-[#C9A760]/60 bg-[#1B150E]/96 text-[#F5EAD0]'
                : 'border-[#8D6C30]/65 bg-[#1F2D25]/96 text-[#FBF5E4]'
            } backdrop-blur-md`}
          >
            {/* Pointer arrow aimed straight at the tapped ayah */}
            <div
              aria-hidden="true"
              style={{ left: `${popoverCoords.arrowLeft}px` }}
              className={`absolute h-3 w-3 -translate-x-1/2 rotate-45 border ${
                mushafNightMode
                  ? 'border-[#C9A760]/60 bg-[#1B150E]'
                  : 'border-[#8D6C30]/65 bg-[#1F2D25]'
              } ${
                popoverCoords.placement === 'above'
                  ? '-bottom-1.5 border-t-0 border-l-0'
                  : '-top-1.5 border-b-0 border-r-0'
              }`}
            />

            <div className="relative grid grid-cols-4 divide-x divide-x-reverse divide-[#C9A760]/22 p-1.5">
              {/* 1. استماع */}
              <button
                type="button"
                role="menuitem"
                onClick={() => handleListenAyah(selectedAyah)}
                className="flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-1.5 text-[11px] font-bold hover:bg-white/10 active:scale-95 transition"
              >
                {isPopoverAyahLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#E5C16A]" />
                ) : isPopoverAyahPlaying ? (
                  <Pause className="h-4 w-4 fill-current text-[#E5C16A]" />
                ) : (
                  <Play className="h-4 w-4 fill-current text-[#E5C16A]" />
                )}
                <span>{isPopoverAyahPlaying ? 'إيقاف' : 'استماع'}</span>
              </button>

              {/* 2. تفسير */}
              <button
                type="button"
                role="menuitem"
                onClick={() => void handleOpenInlineTafsir(activeSurah, selectedAyah)}
                className="flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-1.5 text-[11px] font-bold hover:bg-white/10 active:scale-95 transition"
              >
                <ScrollText className="h-4 w-4 text-[#E5C16A]" />
                <span>تفسير</span>
              </button>

              {/* 3. وضع علامة */}
              <button
                type="button"
                role="menuitem"
                onClick={() => handleToggleAyahBookmark(selectedAyah)}
                className="flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-1.5 text-[11px] font-bold hover:bg-white/10 active:scale-95 transition"
              >
                <Bookmark
                  className={`h-4 w-4 ${
                    isBookmarked(activeSurah.n, selectedAyah.i)
                      ? 'fill-current text-[#78C7A8]'
                      : 'text-[#E5C16A]'
                  }`}
                />
                <span>وضع علامة</span>
              </button>

              {/* 4. تسجيل الوقوف */}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  handleMarkStop(selectedAyah);
                  setPopoverCoords(null);
                }}
                className="flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-1.5 text-[11px] font-bold hover:bg-white/10 active:scale-95 transition"
              >
                <MapPin className="h-4 w-4 text-[#E5C16A]" />
                <span className="leading-tight text-center">تسجيل الوقوف</span>
              </button>
            </div>
          </div>
        )}

        {/* Inline Tafsir Modal */}
        {inlineTafsir && (
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/62 p-4 backdrop-blur-sm"
            onClick={() => setInlineTafsir(null)}
          >
            <div
              className={`w-full max-w-2xl rounded-3xl border p-6 sm:p-7 shadow-2xl space-y-5 ${
                mushafNightMode
                  ? 'border-[#C9A760]/42 bg-[#1A150F] text-[#F2E8D0]'
                  : 'border-[#9B7A3B]/55 bg-[#FCF6E6] text-[#1C150C]'
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                className={`flex items-center justify-between gap-3 border-b pb-3 ${
                  mushafNightMode ? 'border-[#C9A760]/22' : 'border-[#9B7A3B]/28'
                }`}
              >
                <div>
                  <div
                    className={`text-xs font-bold ${
                      mushafNightMode ? 'text-[#D8BC7A]' : 'text-[#876524]'
                    }`}
                  >
                    التفسير الميسر
                  </div>
                  <h3 className="text-base font-bold">
                    {activeSurah.name} · الآية {toArabicDigits(inlineTafsir.ayahNumber)}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setInlineTafsir(null)}
                  aria-label="إغلاق التفسير"
                  className={`flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border ${
                    mushafNightMode
                      ? 'border-[#C9A760]/30 text-[#D8BC7A]'
                      : 'border-[#9B7A3B]/38 text-[#6A4F1E]'
                  }`}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="font-quran text-xl leading-[2.2]">﴿{inlineTafsir.ayahText}﴾</p>

              <div
                className={`max-h-60 overflow-y-auto rounded-2xl border p-4 text-sm leading-relaxed ${
                  mushafNightMode
                    ? 'border-[#C9A760]/20 bg-[#120E0A] text-[#E6DAC0]'
                    : 'border-[#9B7A3B]/28 bg-[#F4E9CE] text-[#2A1F0F]'
                }`}
              >
                {inlineTafsir.loading ? (
                  <span className="inline-flex items-center gap-2 opacity-80">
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
                      const prev = activeSurah.ayahs.find(
                        (a) => a.i === inlineTafsir.ayahNumber - 1
                      );
                      if (prev) {
                        setSelectedAyah(prev);
                        void handleOpenInlineTafsir(activeSurah, prev);
                      }
                    }}
                    className={`inline-flex min-h-[40px] items-center gap-1 rounded-xl border px-3 text-xs font-semibold disabled:opacity-35 ${
                      mushafNightMode ? 'border-[#C9A760]/30' : 'border-[#9B7A3B]/38'
                    }`}
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                    <span>الآية السابقة</span>
                  </button>
                  <button
                    type="button"
                    disabled={inlineTafsir.ayahNumber >= activeSurah.ayahs.length}
                    onClick={() => {
                      const next = activeSurah.ayahs.find(
                        (a) => a.i === inlineTafsir.ayahNumber + 1
                      );
                      if (next) {
                        setSelectedAyah(next);
                        void handleOpenInlineTafsir(activeSurah, next);
                      }
                    }}
                    className={`inline-flex min-h-[40px] items-center gap-1 rounded-xl border px-3 text-xs font-semibold disabled:opacity-35 ${
                      mushafNightMode ? 'border-[#C9A760]/30' : 'border-[#9B7A3B]/38'
                    }`}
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
                    onClearTarget?.();
                    onOpenInTafsir(activeSurah.n, num);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#2E5E4B] px-4 text-xs font-bold text-white hover:bg-[#38705A]"
                >
                  <ScrollText className="h-3.5 w-3.5" />
                  <span>التفسير الكامل (ابن كثير والطبري)</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* FLOATING ORB MENU PANEL */}
        {orbOpen && (
          <div
            className="fixed inset-0 z-[58] bg-black/30 backdrop-blur-[1px]"
            onClick={() => setOrbOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="fixed bottom-22 left-4 right-4 sm:right-auto sm:left-6 sm:w-[390px] max-h-[80vh] overflow-y-auto rounded-3xl border border-[#C9A760]/45 bg-[#19140E]/96 p-5 text-[#F2E8D0] shadow-2xl backdrop-blur-md space-y-4"
            >
              <div className="flex items-center justify-between gap-2 border-b border-[#C9A760]/20 pb-3">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#E0BE71] truncate">{activeSurah.name}</div>
                  <div className="text-[11px] text-[#C8B998] tabular-nums">
                    الآية: {toArabicDigits(targetAyah.i)} من {toArabicDigits(activeSurah.ayahs.length)} · صفحة {toArabicDigits(targetAyah.p)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOrbOpen(false)}
                  aria-label="إغلاق القائمة"
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-[#C8B998] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Reciter & Surah Playback */}
              <div className="rounded-2xl border border-[#C9A760]/24 bg-[#110D09] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold text-[#E0BE71]">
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

                <ReciterPicker
                  variant="mushaf"
                  ariaLabel="اختيار القارئ"
                  value={isThisSurahTrack ? track.reciterId : readerReciterId}
                  onChange={handleReaderReciterChange}
                />

                {audioError && (
                  <div className="rounded-xl border border-red-400/30 bg-red-950/35 px-3 py-2 text-[11px] leading-relaxed text-red-200">
                    {audioError}
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleReaderAudioToggle}
                    className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#2E5E4B] px-3 text-xs font-bold text-white hover:bg-[#38705A]"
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
                    onClick={() => void handleShareAyah(activeSurah, targetAyah)}
                    aria-label="مشاركة الآية"
                    className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-[#C9A760]/30 px-3 text-xs font-semibold text-[#F2E8D0] hover:bg-white/10"
                  >
                    {copiedKey === `${activeSurah.n}:${targetAyah.i}` ? (
                      <Check className="h-3.5 w-3.5 text-[#78C7A8]" />
                    ) : (
                      <Share2 className="h-3.5 w-3.5 text-[#E0BE71]" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setRepeatMode(repeatMode === 'surah' ? 'none' : 'surah')}
                    aria-label="تكرار السورة"
                    className={`flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border ${
                      repeatMode === 'surah'
                        ? 'border-[#E0BE71] bg-[#C9A760]/20 text-[#FFF4D6]'
                        : 'border-[#C9A760]/24 text-[#C8B998]'
                    }`}
                  >
                    <Repeat className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Font Size, Paper Mode, View Mode */}
              <div className="space-y-2.5">
                <div className="grid grid-cols-3 gap-2">
                  <div className="flex h-10 items-center justify-between rounded-xl border border-[#C9A760]/24 bg-[#110D09] px-1">
                    <button
                      type="button"
                      aria-label="تصغير الخط"
                      onClick={() => onChangeFontSize(Math.max(20, quranFontSize - 2))}
                      className="flex h-9 w-8 items-center justify-center text-[#F2E8D0]"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="text-xs font-bold tabular-nums">{toArabicDigits(quranFontSize)}</span>
                    <button
                      type="button"
                      aria-label="تكبير الخط"
                      onClick={() => onChangeFontSize(Math.min(48, quranFontSize + 2))}
                      className="flex h-9 w-8 items-center justify-center text-[#F2E8D0]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={onToggleMushafMode}
                    className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#C9A760]/24 bg-[#110D09] text-xs font-semibold text-[#F2E8D0]"
                  >
                    {mushafNightMode ? (
                      <Sun className="h-3.5 w-3.5 text-[#E0BE71]" />
                    ) : (
                      <Moon className="h-3.5 w-3.5 text-[#E0BE71]" />
                    )}
                    <span>{mushafNightMode ? 'ورق' : 'ليلي'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setViewMode(viewMode === 'mushaf' ? 'list' : 'mushaf')}
                    className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#C9A760]/24 bg-[#110D09] text-xs font-semibold text-[#F2E8D0]"
                  >
                    {viewMode === 'mushaf' ? (
                      <LayoutList className="h-3.5 w-3.5 text-[#E0BE71]" />
                    ) : (
                      <BookOpen className="h-3.5 w-3.5 text-[#E0BE71]" />
                    )}
                    <span>{viewMode === 'mushaf' ? 'قائمة' : 'مصحف'}</span>
                  </button>
                </div>

                <form onSubmit={handleJumpAyah} className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Hash className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#E0BE71]" />
                    <input
                      type="number"
                      min={1}
                      max={activeSurah.ayahs.length}
                      value={jumpAyahInput}
                      onChange={(e) => setJumpAyahInput(e.target.value)}
                      placeholder={`انتقال لآية (١-${toArabicDigits(activeSurah.ayahs.length)})`}
                      className="h-10 w-full rounded-xl border border-[#C9A760]/24 bg-[#110D09] pr-8 pl-2.5 text-xs text-[#F2E8D0] placeholder:text-[#96886D] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="h-10 rounded-xl bg-[#2E5E4B] px-3.5 text-xs font-bold text-white"
                  >
                    انتقال
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onIncrementWirdPages(1);
                      showToast('تمت إضافة صفحة إلى وردك اليومي');
                    }}
                    className="h-10 rounded-xl border border-[#C9A760]/32 px-3 text-xs font-bold text-[#E0BE71]"
                  >
                    +١ ورد
                  </button>
                </form>

                {/* Surah Navigation */}
                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    disabled={activeSurah.n <= 1}
                    onClick={() => {
                      const prev = surahs.find((s) => s.n === activeSurah.n - 1);
                      if (prev) openSurah(prev, 1);
                    }}
                    className="inline-flex h-10 flex-1 items-center justify-center gap-1 rounded-xl border border-[#C9A760]/24 px-3 text-xs font-semibold text-[#EADBB7] disabled:opacity-35"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                    <span>السورة السابقة</span>
                  </button>

                  <button
                    type="button"
                    disabled={activeSurah.n >= 114}
                    onClick={() => {
                      const next = surahs.find((s) => s.n === activeSurah.n + 1);
                      if (next) openSurah(next, 1);
                    }}
                    className="inline-flex h-10 flex-1 items-center justify-center gap-1 rounded-xl border border-[#C9A760]/24 px-3 text-xs font-semibold text-[#EADBB7] disabled:opacity-35"
                  >
                    <span>السورة التالية</span>
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Clear Exit Buttons */}
                <div className="grid grid-cols-2 gap-2 border-t border-[#C9A760]/18 pt-3">
                  <button
                    type="button"
                    onClick={exitToSurahIndex}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#C9A760]/38 bg-[#241C13] px-3 text-xs font-bold text-[#F5E8CA] hover:bg-[#31261A]"
                  >
                    <ArrowRight className="h-3.5 w-3.5 text-[#E0BE71]" />
                    <span>فهرس السور</span>
                  </button>

                  {onExitToHome && (
                    <button
                      type="button"
                      onClick={exitToHome}
                      className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#C9A760]/28 bg-[#16231C] px-3 text-xs font-bold text-[#DCEBE4] hover:bg-[#1F3128]"
                    >
                      <Home className="h-3.5 w-3.5 text-[#78C7A8]" />
                      <span>الرئيسية</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SMALL FLOATING ORB (Gold & Emerald Mushaf Medallion) */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setPopoverCoords(null);
            setOrbOpen((prev) => !prev);
          }}
          aria-label="خيارات المصحف"
          title="خيارات المصحف"
          className={`fixed bottom-5 left-5 z-[60] flex h-13 w-13 items-center justify-center rounded-full border-2 shadow-2xl transition-transform active:scale-95 ${
            orbOpen
              ? 'border-[#E0BE71] bg-[#1B150E] text-[#F5E8CA] scale-105'
              : 'border-[#C9A760]/85 bg-[#233E32]/94 text-[#F8EBD0] hover:scale-105 backdrop-blur-md'
          }`}
        >
          {orbOpen ? (
            <X className="h-5 w-5" />
          ) : (
            <svg viewBox="0 0 32 32" className="h-6 w-6" aria-hidden="true">
              <path
                d="M21.2 21.8A8.6 8.6 0 0 1 11.4 7.4a9.6 9.6 0 1 0 12.6 12.1 8.4 8.4 0 0 1-2.8 2.3Z"
                fill="currentColor"
              />
              <path
                d="M22.2 8.2l.75 1.85 1.85.75-1.85.75-.75 1.85-.75-1.85-1.85-.75 1.85-.75.75-1.85Z"
                fill="currentColor"
              />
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
            <div className="text-xs font-semibold text-[#2F6F58] dark:text-[#78B89F]">
              آخر موضع قراءة
            </div>
            <div className="mt-1.5 text-base font-bold text-[#16231D] dark:text-[#EBF2EE]">
              {lastRead.surahName} · الآية {toArabicDigits(lastRead.ayahNumber)} · صفحة{' '}
              {toArabicDigits(lastRead.page)}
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
            <label
              htmlFor="juz-select"
              className="text-xs font-semibold text-[#526D61] dark:text-[#96ACA1]"
            >
              تصفية بالجزء:
            </label>
            <select
              id="juz-select"
              value={juzFilter}
              onChange={(e) =>
                setJuzFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
              }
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
                  {surah.type === 'Meccan' ? 'مكية' : 'مدنية'} · {toArabicDigits(surah.ayahs.length)}{' '}
                  آية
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
