import React from 'react';
import { HardDrive, Loader2, Pause, Play, Repeat, Repeat1, RotateCcw, RotateCw, X } from 'lucide-react';
import { useAudioPlayer } from '@/src/context/AudioContext';
import { getReciterById } from '@/src/data/reciters';
import { toArabicDigits } from '@/src/services/quranService';

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '00:00';
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

interface MiniAudioPlayerProps {
  onOpenAudio: () => void;
}

export const MiniAudioPlayer: React.FC<MiniAudioPlayerProps> = ({ onOpenAudio }) => {
  const {
    track,
    isPlaying,
    isLoading,
    error,
    currentTime,
    duration,
    repeatMode,
    setRepeatMode,
    togglePlayPause,
    seekBy,
    stopPlayback,
  } = useAudioPlayer();

  if (!track) return null;

  const reciter = getReciterById(track.reciterId);
  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const cycleRepeat = () => {
    if (repeatMode === 'none') setRepeatMode(track.ayahNumber ? 'ayah' : 'surah');
    else setRepeatMode('none');
  };

  return (
    <div className="relative border-t border-[#5E9E85]/20 bg-[#101614]/96 px-3 py-1 text-[#EBF2EE] backdrop-blur-md">
      {/* Ultra-thin flush top progress hairline */}
      <div className="absolute top-0 left-0 right-0 h-[2px] bg-[#1B2A23]">
        <div
          className="h-full bg-gradient-to-l from-[#78B89F] to-[#3B8067] transition-all duration-150"
          style={{ width: `${progress}%` }}
        />
      </div>

      {error && (
        <div className="mx-auto max-w-7xl px-1 pb-1 pt-0.5 text-[11px] text-red-300 truncate">
          {error}
        </div>
      )}

      <div className="mx-auto flex h-10 max-w-7xl items-center justify-between gap-2">
        <button
          type="button"
          onClick={onOpenAudio}
          className="flex min-w-0 flex-1 items-center gap-2 text-right"
        >
          <span className="truncate text-xs font-bold text-[#DCEBE4]">
            {track.surahName}
            {track.ayahNumber ? ` · آية ${toArabicDigits(track.ayahNumber)}` : ''}
          </span>
          <span className="hidden xs:inline text-[#78B89F]/50">·</span>
          <span className="hidden sm:inline truncate text-[11px] text-[#96ACA1]">
            {reciter.name}
          </span>
          {track.isOfflineBlob && (
            <span
              title="تعمل من الملف المحمّل دون إنترنت"
              className="hidden sm:inline-flex items-center text-[#78B89F] shrink-0"
            >
              <HardDrive className="h-3 w-3" />
            </span>
          )}
          <span className="text-[11px] text-[#78B89F] tabular-nums shrink-0">
            {formatClock(currentTime)}/{formatClock(duration)}
          </span>
        </button>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => seekBy(-10)}
            aria-label="تقديم ١٠ ثوانٍ"
            className="hidden sm:flex h-8 w-8 items-center justify-center rounded-lg text-[#96ACA1] hover:bg-[#5E9E85]/12 hover:text-[#DCEBE4]"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={togglePlayPause}
            aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#3B8067] text-white shadow-sm transition-transform active:scale-95 hover:bg-[#469176]"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : isPlaying ? (
              <Pause className="h-4 w-4" />
            ) : (
              <Play className="h-4 w-4 fill-current" />
            )}
          </button>

          <button
            type="button"
            onClick={() => seekBy(10)}
            aria-label="ترجيع ١٠ ثوانٍ"
            className="hidden sm:flex h-8 w-8 items-center justify-center rounded-lg text-[#96ACA1] hover:bg-[#5E9E85]/12 hover:text-[#DCEBE4]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={cycleRepeat}
            aria-label="تكرار"
            className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
              repeatMode !== 'none'
                ? 'bg-[#3B8067]/30 text-[#DCEBE4]'
                : 'text-[#96ACA1] hover:bg-[#5E9E85]/12'
            }`}
          >
            {repeatMode === 'ayah' ? <Repeat1 className="h-3.5 w-3.5" /> : <Repeat className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={stopPlayback}
            aria-label="إغلاق المشغل"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#96ACA1] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
