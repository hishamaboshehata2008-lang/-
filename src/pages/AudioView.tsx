import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  HardDrive,
  Headphones,
  Loader2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  RotateCcw,
  RotateCw,
  Search,
  Trash2,
  Volume2,
  WifiOff,
  X,
} from 'lucide-react';
import { IslamicDivider, IslamicRosetteBadge } from '@/src/components/IslamicOrnaments';
import { useAudioPlayer } from '@/src/context/AudioContext';
import { getReciterById, RECITERS } from '@/src/data/reciters';
import { useOnlineStatus } from '@/src/hooks/useOnlineStatus';
import { loadQuranData, normalizeArabicForSearch, toArabicDigits } from '@/src/services/quranService';
import type { SurahItem } from '@/src/types/noor';

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '00:00';
  const total = Math.floor(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} ك.ب`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} م.ب`;
}

interface AudioViewProps {
  defaultReciterId: string;
  onChangeDefaultReciter: (reciterId: string) => void;
}

export const AudioView: React.FC<AudioViewProps> = ({
  defaultReciterId,
  onChangeDefaultReciter,
}) => {
  const {
    track,
    isPlaying,
    isLoading,
    error,
    currentTime,
    duration,
    volume,
    repeatMode,
    lastAudio,
    downloads,
    downloadStates,
    storageEstimate,
    playSurah,
    togglePlayPause,
    seekTo,
    seekBy,
    setVolume,
    setRepeatMode,
    downloadSurah,
    pauseDownload,
    cancelDownload,
    removeDownloadedSurah,
  } = useAudioPlayer();

  const isOnline = useOnlineStatus();
  const [surahs, setSurahs] = useState<SurahItem[]>([]);
  const [selectedReciterId, setSelectedReciterId] = useState(defaultReciterId);
  const [activeTab, setActiveTab] = useState<'surahs' | 'downloads'>('surahs');
  const [search, setSearch] = useState('');

  useEffect(() => {
    loadQuranData().then(setSurahs).catch(() => {});
  }, []);

  useEffect(() => {
    setSelectedReciterId(defaultReciterId);
  }, [defaultReciterId]);

  const selectedReciter = getReciterById(selectedReciterId);

  const filteredSurahs = useMemo(() => {
    const q = normalizeArabicForSearch(search);
    if (!q) return surahs;
    return surahs.filter(
      (s) => normalizeArabicForSearch(s.name).includes(q) || String(s.n) === search.trim()
    );
  }, [surahs, search]);

  const totalDownloadedBytes = useMemo(
    () => downloads.reduce((acc, d) => acc + d.sizeBytes, 0),
    [downloads]
  );

  const activeDownloadItems = useMemo(
    () =>
      Object.values(downloadStates).sort((a, b) => {
        const order = { downloading: 0, verifying: 1, paused: 2, error: 3 };
        return order[a.status] - order[b.status];
      }),
    [downloadStates]
  );

  const activeQueueCount = activeDownloadItems.length;

  const isDownloaded = (reciterId: string, surahNum: number) =>
    downloads.some((d) => d.key === `${reciterId}:${surahNum}`);

  const freeSpaceLabel = useMemo(() => {
    if (!storageEstimate || storageEstimate.quotaBytes <= 0) return null;
    const free = Math.max(0, storageEstimate.quotaBytes - storageEstimate.usageBytes);
    return formatBytes(free);
  }, [storageEstimate]);

  return (
    <div className="space-y-8 animate-noor-in">
      {/* Main Audio Player Deck */}
      <section className="rounded-3xl border border-[#5E9E85]/22 bg-gradient-to-b from-[#17241E] to-[#101614] p-7 sm:p-8 text-[#EBF2EE] shadow-md">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-xs font-semibold text-[#78B89F]">المشغّل الصوتي للقرآن الكريم</div>
            <h1 className="mt-1.5 font-display text-2xl font-bold text-[#DCEBE4]">
              {track ? track.surahName : 'اختر سورة للاستماع'}
            </h1>
            <p className="mt-1 text-xs text-[#96ACA1]">
              {track
                ? `${getReciterById(track.reciterId).name}${track.ayahNumber ? ` · آية ${toArabicDigits(track.ayahNumber)}` : ''}${track.isOfflineBlob ? ' · محمّلة · تعمل دون إنترنت' : ' · بث مباشر Online'}`
                : `القارئ المحدد: ${selectedReciter.name}${!isOnline ? ' · وضع عدم الاتصال' : ''}`}
            </p>
          </div>

          {!track && lastAudio && surahs.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const s = surahs.find((item) => item.n === lastAudio.surahNumber);
                if (s) {
                  void playSurah(s.n, s.name, lastAudio.reciterId, lastAudio.currentTime);
                }
              }}
              className="min-h-[44px] rounded-xl border border-[#5E9E85]/30 bg-[#3B8067]/20 px-4 py-2 text-xs font-bold text-[#DCEBE4] hover:bg-[#3B8067]/30"
            >
              متابعة آخر تلاوة ({surahs.find((s) => s.n === lastAudio.surahNumber)?.name || ''})
            </button>
          )}
        </div>

        {error && (
          <div className="mt-5 rounded-xl border border-red-400/25 bg-red-950/25 px-4 py-3 text-xs text-red-200">
            {error}
          </div>
        )}

        <div className="mt-7 space-y-2.5">
          <input
            type="range"
            min={0}
            max={duration || 100}
            value={Math.min(currentTime, duration || 100)}
            disabled={!track}
            onChange={(e) => seekTo(Number(e.target.value))}
            aria-label="شريط تقدم التلاوة"
            className="h-2 w-full cursor-pointer accent-[#4D9A7D]"
          />
          <div className="flex items-center justify-between text-xs text-[#96ACA1] tabular-nums">
            <span>{formatClock(currentTime)}</span>
            <span>{formatClock(duration)}</span>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={!track}
              onClick={() => seekBy(-10)}
              aria-label="تقديم ١٠ ثوانٍ"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#5E9E85]/20 text-[#C5D8CE] hover:bg-[#3B8067]/18 disabled:opacity-40"
            >
              <RotateCw className="h-4 w-4" />
            </button>

            <button
              type="button"
              disabled={!track}
              onClick={togglePlayPause}
              aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
              className="flex h-14 w-14 items-center justify-center rounded-full bg-[#3B8067] text-white shadow-md transition-transform active:scale-95 hover:bg-[#469176] disabled:opacity-40"
            >
              {isLoading ? (
                <Loader2 className="h-6 w-6 animate-spin" />
              ) : isPlaying ? (
                <Pause className="h-6 w-6" />
              ) : (
                <Play className="h-6 w-6 fill-current" />
              )}
            </button>

            <button
              type="button"
              disabled={!track}
              onClick={() => seekBy(10)}
              aria-label="ترجيع ١٠ ثوانٍ"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#5E9E85]/20 text-[#C5D8CE] hover:bg-[#3B8067]/18 disabled:opacity-40"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3.5">
            <div className="flex items-center gap-1 rounded-xl bg-[#0C110F]/55 p-1 border border-[#5E9E85]/16">
              <button
                type="button"
                onClick={() => setRepeatMode(repeatMode === 'surah' ? 'none' : 'surah')}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  repeatMode === 'surah'
                    ? 'bg-[#3B8067] text-white'
                    : 'text-[#B7C9C0] hover:text-white'
                }`}
              >
                <Repeat className="h-3.5 w-3.5" />
                <span>تكرار السورة</span>
              </button>
              <button
                type="button"
                onClick={() => setRepeatMode(repeatMode === 'ayah' ? 'none' : 'ayah')}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  repeatMode === 'ayah'
                    ? 'bg-[#3B8067] text-white'
                    : 'text-[#B7C9C0] hover:text-white'
                }`}
              >
                <Repeat1 className="h-3.5 w-3.5" />
                <span>تكرار الآية</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <Volume2 className="h-4 w-4 text-[#78B89F]" />
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                aria-label="مستوى الصوت"
                className="w-24 accent-[#4D9A7D]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Reciter Selector */}
      <section className="space-y-4">
        <IslamicDivider label="مكتبة القراء والمشايخ" className="text-[#9E7C3B]/45 dark:text-[#C9A760]/40" />
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-semibold text-[#526D61] dark:text-[#96ACA1]">اختر صوت الشيخ المفضل للتلاوة</span>
          <span className="text-xs font-semibold text-[#8A6B2F] dark:text-[#D4B46A]">{toArabicDigits(RECITERS.length)} قارئًا</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {RECITERS.map((r) => {
            const active = r.id === selectedReciterId;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setSelectedReciterId(r.id);
                  onChangeDefaultReciter(r.id);
                }}
                className={`flex min-h-[76px] items-center justify-between gap-3 rounded-2xl border p-4 text-right transition-all ${
                  active
                    ? 'border-[#B5904B] dark:border-[#C9A760]/70 bg-gradient-to-l from-[#FBF6E8] via-white to-white dark:from-[#211B12] dark:via-[#141D19] dark:to-[#141D19] text-[#19382C] dark:text-[#F2E8D0] shadow-sm'
                    : 'border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-white dark:bg-[#141D19] text-[#16231D] dark:text-[#EBF2EE] hover:border-[#B5904B]/45 dark:hover:border-[#C9A760]/40'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <IslamicRosetteBadge
                    sizeClass="h-10 w-10"
                    className={
                      active
                        ? 'text-[#A07C33] dark:text-[#DFBE73]'
                        : 'text-[#2F6F58] dark:text-[#78B89F]'
                    }
                  >
                    <Headphones className="h-3.5 w-3.5" />
                  </IslamicRosetteBadge>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold">{r.name}</div>
                    <div className="mt-0.5 truncate text-xs text-[#6A624E] dark:text-[#96ACA1]">
                      {r.style} · {r.country}
                    </div>
                  </div>
                </div>
                {active && (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#9B7A3B] dark:text-[#DFBE73]" />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 rounded-xl bg-[#EEF2EC] dark:bg-[#141D19] p-1 border border-[#2F6F58]/14 dark:border-[#5E9E85]/16">
          <button
            type="button"
            onClick={() => setActiveTab('surahs')}
            className={`min-h-[42px] rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
              activeTab === 'surahs'
                ? 'bg-[#2F6F58] dark:bg-[#3B8067] text-white'
                : 'text-[#526D61] dark:text-[#96ACA1]'
            }`}
          >
            السور ({toArabicDigits(114)})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('downloads')}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
              activeTab === 'downloads'
                ? 'bg-[#2F6F58] dark:bg-[#3B8067] text-white'
                : 'text-[#526D61] dark:text-[#96ACA1]'
            }`}
          >
            <HardDrive className="h-3.5 w-3.5" />
            <span>
              التنزيلات ({toArabicDigits(downloads.length)}
              {activeQueueCount > 0 ? ` + ${toArabicDigits(activeQueueCount)}` : ''})
            </span>
          </button>
        </div>

        {activeTab === 'surahs' && (
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#2F6F58] dark:text-[#78B89F]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث عن سورة..."
              className="h-11 w-full rounded-xl border border-[#2F6F58]/16 dark:border-[#5E9E85]/18 bg-white dark:bg-[#141D19] pr-10 pl-3.5 text-xs text-[#16231D] dark:text-[#EBF2EE] focus:border-[#2F6F58] dark:focus:border-[#5E9E85] focus:outline-none"
            />
          </div>
        )}
      </div>

      {activeTab === 'surahs' ? (
        <div className="space-y-2.5">
          {filteredSurahs.map((s) => {
            const key = `${selectedReciterId}:${s.n}`;
            const downloaded = isDownloaded(selectedReciterId, s.n);
            const dlState = downloadStates[key];
            const isDownloading = dlState?.status === 'downloading';
            const isVerifying = dlState?.status === 'verifying';
            const isPaused = dlState?.status === 'paused';
            const isDlError = dlState?.status === 'error';
            const isCurrent =
              track?.surahNumber === s.n &&
              track?.reciterId === selectedReciterId &&
              !track.ayahNumber;
            const offlineLocked = !isOnline && !downloaded;

            return (
              <div
                key={s.n}
                className={`rounded-2xl border p-4 transition-colors ${
                  isCurrent
                    ? 'border-[#2F6F58] dark:border-[#5E9E85] bg-[#2F6F58]/10 dark:bg-[#3B8067]/16'
                    : 'border-[#2F6F58]/12 dark:border-[#5E9E85]/14 bg-white dark:bg-[#141D19]'
                } ${offlineLocked ? 'opacity-70' : ''}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => void playSurah(s.n, s.name, selectedReciterId)}
                    className="flex min-w-0 flex-1 items-center gap-3.5 text-right"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2F6F58]/10 dark:bg-[#3B8067]/18 text-xs font-bold text-[#19382C] dark:text-[#DCEBE4] tabular-nums">
                      {toArabicDigits(s.n)}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate font-display text-base font-bold text-[#16231D] dark:text-[#EBF2EE]">
                        {s.name}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-1.5 text-xs text-[#526D61] dark:text-[#96ACA1]">
                        <span>{selectedReciter.name}</span>
                        <span>· {toArabicDigits(s.ayahs.length)} آية</span>
                        {downloaded && (
                          <span className="font-semibold text-[#2F6F58] dark:text-[#78B89F]">
                            · محمّلة (دون إنترنت)
                          </span>
                        )}
                        {!downloaded && offlineLocked && (
                          <span className="inline-flex items-center gap-1 text-[#8A6B2F] dark:text-[#D4B46A]">
                            · <WifiOff className="h-3 w-3" /> تتطلب اتصالًا
                          </span>
                        )}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={offlineLocked}
                      onClick={() =>
                        isCurrent ? togglePlayPause() : void playSurah(s.n, s.name, selectedReciterId)
                      }
                      aria-label={`تشغيل ${s.name}`}
                      className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#2F6F58]/12 dark:bg-[#3B8067]/20 text-[#19382C] dark:text-[#DCEBE4] hover:bg-[#2F6F58]/20 dark:hover:bg-[#3B8067]/30 disabled:opacity-40"
                    >
                      {isCurrent && isPlaying ? (
                        <Pause className="h-4 w-4" />
                      ) : (
                        <Play className="h-4 w-4 fill-current" />
                      )}
                    </button>

                    {downloaded ? (
                      <div className="flex items-center gap-1">
                        <span
                          title="تم التحقق — متاحة للاستماع دون إنترنت"
                          className="flex min-h-[44px] min-w-[40px] items-center justify-center rounded-xl text-[#2F6F58] dark:text-[#78B89F]"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                        </span>
                        <button
                          type="button"
                          onClick={() => void removeDownloadedSurah(key)}
                          title="حذف السورة المحمّلة لتوفير المساحة"
                          aria-label={`حذف تحميل ${s.name}`}
                          className="flex min-h-[44px] min-w-[40px] items-center justify-center rounded-xl text-red-400 hover:bg-red-500/10"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ) : isDownloading ? (
                      <button
                        type="button"
                        onClick={() => pauseDownload(key)}
                        title="إيقاف التحميل مؤقتًا"
                        aria-label={`إيقاف تحميل ${s.name} مؤقتًا`}
                        className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#B5904B]/40 dark:border-[#C9A760]/40 bg-[#B5904B]/10 dark:bg-[#C9A760]/12 text-[#8A6B2F] dark:text-[#DFBE73] hover:bg-[#B5904B]/20"
                      >
                        <Pause className="h-4 w-4" />
                      </button>
                    ) : isVerifying ? (
                      <span
                        title="جاري التحقق من سلامة الملف..."
                        className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#2F6F58] dark:text-[#78B89F]"
                      >
                        <Loader2 className="h-4 w-4 animate-spin" />
                      </span>
                    ) : isPaused ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={!isOnline}
                          onClick={() => void downloadSurah(s.n, s.name, selectedReciterId)}
                          title="استكمال التحميل"
                          aria-label={`استكمال تحميل ${s.name}`}
                          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#2F6F58]/30 dark:border-[#5E9E85]/35 bg-[#2F6F58]/10 dark:bg-[#3B8067]/18 text-[#19382C] dark:text-[#DCEBE4] hover:bg-[#2F6F58]/20 disabled:opacity-45"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void cancelDownload(key)}
                          title="إلغاء التحميل"
                          aria-label={`إلغاء تحميل ${s.name}`}
                          className="flex min-h-[44px] min-w-[40px] items-center justify-center rounded-xl text-red-400 hover:bg-red-500/10"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={!isOnline}
                        onClick={() => void downloadSurah(s.n, s.name, selectedReciterId)}
                        title={isDlError ? 'إعادة محاولة التحميل' : 'تحميل للاستماع دون إنترنت'}
                        aria-label={`تحميل ${s.name} للاستماع دون إنترنت`}
                        className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#2F6F58]/20 dark:border-[#5E9E85]/22 text-[#2F6F58] dark:text-[#78B89F] hover:bg-[#2F6F58]/10 disabled:opacity-40"
                      >
                        <Download className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Inline download progress & status bar */}
                {dlState && !downloaded && (
                  <div className="mt-3 pt-2.5 border-t border-[#2F6F58]/10 dark:border-[#5E9E85]/12 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-[#526D61] dark:text-[#96ACA1] tabular-nums">
                      <span>
                        {isDownloading && 'جاري التحميل...'}
                        {isVerifying && 'جاري التحقق من سلامة الملف الصوتي...'}
                        {isPaused && 'متوقف مؤقتًا — اضغط زر التحميل للاستكمال'}
                        {isDlError && (dlState.error || 'تعذر إكمال التحميل')}
                      </span>
                      {(isDownloading || isPaused || isVerifying) && (
                        <span className="font-bold text-[#19382C] dark:text-[#DFBE73]">
                          {dlState.totalBytes > 0
                            ? `${toArabicDigits(dlState.percent)}٪ · ${formatBytes(dlState.bytesReceived)} / ${formatBytes(dlState.totalBytes)}`
                            : formatBytes(dlState.bytesReceived)}
                        </span>
                      )}
                    </div>
                    {(isDownloading || isPaused || isVerifying) && (
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#2F6F58]/12 dark:bg-[#1B2A23]">
                        <div
                          className={`h-full rounded-full transition-all duration-150 ${
                            isPaused
                              ? 'bg-[#B5904B] dark:bg-[#C9A760]'
                              : 'bg-gradient-to-l from-[#78B89F] to-[#3B8067]'
                          }`}
                          style={{
                            width: `${dlState.totalBytes > 0 ? Math.max(4, dlState.percent) : isVerifying ? 100 : 35}%`,
                          }}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Active & Paused Downloads Queue */}
          {activeDownloadItems.length > 0 && (
            <div className="rounded-3xl border border-[#B5904B]/30 dark:border-[#C9A760]/25 bg-white dark:bg-[#141D19] p-6 space-y-4">
              <div className="border-b border-[#2F6F58]/12 dark:border-[#5E9E85]/12 pb-3">
                <h3 className="text-sm font-bold text-[#19382C] dark:text-[#F2E8D0]">
                  التنزيلات الجارية والمتوقفة مؤقتًا ({toArabicDigits(activeDownloadItems.length)})
                </h3>
              </div>

              <div className="space-y-3">
                {activeDownloadItems.map((item) => (
                  <div
                    key={item.key}
                    className="rounded-xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-[#F1F5F0] dark:bg-[#0F1613] p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate font-bold text-sm text-[#16231D] dark:text-[#EBF2EE]">
                          {item.surahName}
                        </div>
                        <div className="text-xs text-[#526D61] dark:text-[#96ACA1]">
                          {item.reciterName} ·{' '}
                          {item.status === 'downloading' && 'جاري التحميل'}
                          {item.status === 'verifying' && 'جاري التحقق من الملف'}
                          {item.status === 'paused' && 'متوقف مؤقتًا'}
                          {item.status === 'error' && (item.error || 'خطأ في التحميل')}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {item.status === 'downloading' && (
                          <button
                            type="button"
                            onClick={() => pauseDownload(item.key)}
                            aria-label={`إيقاف ${item.surahName} مؤقتًا`}
                            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[#B5904B]/40 text-[#8A6B2F] dark:text-[#DFBE73] hover:bg-[#B5904B]/10"
                          >
                            <Pause className="h-4 w-4" />
                          </button>
                        )}
                        {(item.status === 'paused' || item.status === 'error') && (
                          <button
                            type="button"
                            disabled={!isOnline}
                            onClick={() =>
                              void downloadSurah(item.surahNumber, item.surahName, item.reciterId)
                            }
                            aria-label={`استكمال تحميل ${item.surahName}`}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#2F6F58] dark:bg-[#3B8067] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-45"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>{item.status === 'error' ? 'إعادة' : 'استكمال'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void cancelDownload(item.key)}
                          aria-label={`إلغاء تحميل ${item.surahName}`}
                          className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-red-400 hover:bg-red-500/10"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-[#526D61] dark:text-[#96ACA1] tabular-nums">
                        <span>
                          {item.totalBytes > 0
                            ? `${formatBytes(item.bytesReceived)} / ${formatBytes(item.totalBytes)}`
                            : formatBytes(item.bytesReceived)}
                        </span>
                        <span className="font-bold text-[#19382C] dark:text-[#DFBE73]">
                          {item.totalBytes > 0 ? `${toArabicDigits(item.percent)}٪` : ''}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#2F6F58]/14 dark:bg-[#1B2A23]">
                        <div
                          className={`h-full rounded-full transition-all duration-150 ${
                            item.status === 'paused'
                              ? 'bg-[#B5904B] dark:bg-[#C9A760]'
                              : item.status === 'error'
                                ? 'bg-red-400'
                                : 'bg-gradient-to-l from-[#78B89F] to-[#3B8067]'
                          }`}
                          style={{
                            width: `${item.totalBytes > 0 ? Math.max(4, item.percent) : item.status === 'verifying' ? 100 : 30}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Completed & Verified Offline Downloads */}
          <div className="rounded-3xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-white dark:bg-[#141D19] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2F6F58]/12 dark:border-[#5E9E85]/12 pb-3.5">
              <div>
                <h3 className="text-sm font-bold text-[#19382C] dark:text-[#DCEBE4]">
                  السور المحمّلة والموثّقة للاستماع دون إنترنت
                </h3>
                <p className="text-xs text-[#526D61] dark:text-[#96ACA1]">
                  المساحة المستخدمة محليًا: {formatBytes(totalDownloadedBytes)}
                  {freeSpaceLabel ? ` · مساحة متاحة تقريبية: ${freeSpaceLabel}` : ''}
                </p>
              </div>
            </div>

            {downloads.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#526D61] dark:text-[#96ACA1]">
                لم تقم بتحميل أي سورة بعد. اختر القارئ ثم اضغط على أيقونة التحميل بجانب أي سورة لحفظها على جهازك.
              </p>
            ) : (
              <div className="space-y-2.5">
                {downloads.map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#2F6F58]/12 dark:border-[#5E9E85]/14 bg-[#F1F5F0] dark:bg-[#0F1613] p-3.5"
                  >
                    <button
                      type="button"
                      onClick={() => void playSurah(item.surahNumber, item.surahName, item.reciterId)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-right"
                    >
                      <Play className="h-4 w-4 shrink-0 text-[#2F6F58] dark:text-[#78B89F] fill-current" />
                      <div className="min-w-0">
                        <div className="truncate font-bold text-sm text-[#16231D] dark:text-[#EBF2EE]">
                          {item.surahName}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-1.5 text-xs text-[#526D61] dark:text-[#96ACA1]">
                          <span>{item.reciterName}</span>
                          <span>· {formatBytes(item.sizeBytes)}</span>
                          <span className="inline-flex items-center gap-0.5 text-[#2F6F58] dark:text-[#78B89F]">
                            · <CheckCircle2 className="h-3 w-3" /> تم التحقق
                          </span>
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeDownloadedSurah(item.key)}
                      aria-label={`حذف ${item.surahName} بصوت ${item.reciterName}`}
                      title="حذف لتوفير مساحة التخزين"
                      className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-red-400 hover:bg-red-500/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
