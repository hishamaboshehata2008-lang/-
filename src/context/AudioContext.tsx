import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { getReciterById } from '@/src/data/reciters';
import {
  deleteOfflineAudio,
  getOfflineAudioBlob,
  listDownloadedAudio,
  loadLastAudio,
  saveLastAudio,
  saveOfflineAudio,
} from '@/src/services/storage';
import type { DownloadedSurahRecord, LastAudioPosition } from '@/src/types/noor';

export type RepeatMode = 'none' | 'surah' | 'ayah';

interface ActiveTrack {
  reciterId: string;
  surahNumber: number;
  surahName: string;
  ayahNumber?: number;
  globalAyahNumber?: number;
  isOfflineBlob: boolean;
}

interface AudioContextValue {
  track: ActiveTrack | null;
  isPlaying: boolean;
  isLoading: boolean;
  error: string | null;
  currentTime: number;
  duration: number;
  volume: number;
  repeatMode: RepeatMode;
  lastAudio: LastAudioPosition | null;
  downloads: DownloadedSurahRecord[];
  downloadingKeys: Record<string, boolean>;
  playSurah: (surahNumber: number, surahName: string, reciterId?: string, startAt?: number) => Promise<void>;
  playAyah: (
    surahNumber: number,
    surahName: string,
    ayahNumber: number,
    globalAyahNumber: number,
    reciterId?: string
  ) => Promise<void>;
  togglePlayPause: () => void;
  seekTo: (seconds: number) => void;
  seekBy: (deltaSeconds: number) => void;
  setVolume: (v: number) => void;
  setRepeatMode: (mode: RepeatMode) => void;
  stopPlayback: () => void;
  downloadSurah: (surahNumber: number, surahName: string, reciterId: string) => Promise<void>;
  removeDownloadedSurah: (key: string) => Promise<void>;
  refreshDownloads: () => Promise<void>;
}

const AudioPlayerContext = createContext<AudioContextValue | null>(null);

export const AudioProvider: React.FC<{ children: React.ReactNode; defaultReciterId: string }> = ({
  children,
  defaultReciterId,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const pendingStartListenerRef = useRef<(() => void) | null>(null);

  const [track, setTrack] = useState<ActiveTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.9);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('none');
  const [lastAudio, setLastAudio] = useState<LastAudioPosition | null>(() => loadLastAudio());
  const [downloads, setDownloads] = useState<DownloadedSurahRecord[]>([]);
  const [downloadingKeys, setDownloadingKeys] = useState<Record<string, boolean>>({});

  const repeatModeRef = useRef<RepeatMode>('none');
  repeatModeRef.current = repeatMode;
  const trackRef = useRef<ActiveTrack | null>(null);
  trackRef.current = track;

  const refreshDownloads = useCallback(async () => {
    const rows = await listDownloadedAudio();
    setDownloads(rows);
  }, []);

  useEffect(() => {
    void refreshDownloads();
  }, [refreshDownloads]);

  const cleanupObjectUrl = () => {
    if (pendingStartListenerRef.current && audioRef.current) {
      audioRef.current.removeEventListener('loadedmetadata', pendingStartListenerRef.current);
      pendingStartListenerRef.current = null;
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  };

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.volume = volume;
    audioRef.current = audio;

    const onTimeUpdate = () => {
      setCurrentTime(audio.currentTime || 0);
      const t = trackRef.current;
      if (t && !t.ayahNumber && Math.floor(audio.currentTime) % 4 === 0) {
        const saved: LastAudioPosition = {
          reciterId: t.reciterId,
          surahNumber: t.surahNumber,
          currentTime: audio.currentTime,
          updatedAt: Date.now(),
        };
        setLastAudio(saved);
        saveLastAudio(saved);
      }
    };

    const onLoadedMetadata = () => {
      setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
      setIsLoading(false);
    };

    const onPlay = () => {
      setIsPlaying(true);
      setIsLoading(false);
    };

    const onPause = () => {
      setIsPlaying(false);
    };

    const onWaiting = () => {
      setIsLoading(true);
    };

    const onCanPlay = () => {
      setIsLoading(false);
    };

    const onEnded = () => {
      const mode = repeatModeRef.current;
      const t = trackRef.current;
      if ((mode === 'surah' && t && !t.ayahNumber) || (mode === 'ayah' && t?.ayahNumber)) {
        audio.currentTime = 0;
        void audio.play();
      } else {
        setIsPlaying(false);
      }
    };

    const onError = () => {
      setIsLoading(false);
      setIsPlaying(false);
      setError('تعذر تشغيل التلاوة الصوتية. تحقق من الاتصال أو جرّب قارئًا آخر.');
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('canplay', onCanPlay);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    return () => {
      audio.pause();
      cleanupObjectUrl();
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('canplay', onCanPlay);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateMediaSession = useCallback((nextTrack: ActiveTrack) => {
    if (!('mediaSession' in navigator)) return;
    const reciter = getReciterById(nextTrack.reciterId);
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: nextTrack.ayahNumber
          ? `${nextTrack.surahName} - آية ${nextTrack.ayahNumber}`
          : nextTrack.surahName,
        artist: reciter.name,
        album: 'نور | NOOR — القرآن الكريم',
        artwork: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
        ],
      });
      navigator.mediaSession.setActionHandler('play', () => void audioRef.current?.play());
      navigator.mediaSession.setActionHandler('pause', () => audioRef.current?.pause());
      navigator.mediaSession.setActionHandler('seekbackward', () => {
        if (audioRef.current) audioRef.current.currentTime = Math.max(0, audioRef.current.currentTime - 10);
      });
      navigator.mediaSession.setActionHandler('seekforward', () => {
        if (audioRef.current) audioRef.current.currentTime += 10;
      });
    } catch {
      // MediaSession optional
    }
  }, []);

  const playSurah = useCallback(
    async (surahNumber: number, surahName: string, reciterId?: string, startAt = 0) => {
      const audio = audioRef.current;
      if (!audio) return;

      const rid = reciterId || defaultReciterId;
      const reciter = getReciterById(rid);
      const key = `${rid}:${surahNumber}`;

      setError(null);
      setIsLoading(true);
      cleanupObjectUrl();

      const offlineBlob = await getOfflineAudioBlob(key);
      let srcUrl: string;
      let isOfflineBlob = false;

      if (offlineBlob) {
        srcUrl = URL.createObjectURL(offlineBlob);
        objectUrlRef.current = srcUrl;
        isOfflineBlob = true;
      } else {
        if (!navigator.onLine) {
          setIsLoading(false);
          setError('أنت غير متصل بالإنترنت وهذه السورة غير محمّلة للاستماع دون إنترنت.');
          return;
        }
        srcUrl = reciter.getSurahUrl(surahNumber);
      }

      const nextTrack: ActiveTrack = {
        reciterId: rid,
        surahNumber,
        surahName,
        isOfflineBlob,
      };
      setTrack(nextTrack);
      updateMediaSession(nextTrack);

      audio.src = srcUrl;
      audio.load();
      if (startAt > 0) {
        const applyStart = () => {
          audio.currentTime = startAt;
          audio.removeEventListener('loadedmetadata', applyStart);
          if (pendingStartListenerRef.current === applyStart) {
            pendingStartListenerRef.current = null;
          }
        };
        pendingStartListenerRef.current = applyStart;
        audio.addEventListener('loadedmetadata', applyStart);
      }

      try {
        await audio.play();
        const saved: LastAudioPosition = {
          reciterId: rid,
          surahNumber,
          currentTime: startAt,
          updatedAt: Date.now(),
        };
        setLastAudio(saved);
        saveLastAudio(saved);
      } catch {
        setIsLoading(false);
      }
    },
    [defaultReciterId, updateMediaSession]
  );

  const playAyah = useCallback(
    async (
      surahNumber: number,
      surahName: string,
      ayahNumber: number,
      globalAyahNumber: number,
      reciterId?: string
    ) => {
      const audio = audioRef.current;
      if (!audio) return;
      const rid = reciterId || defaultReciterId;
      let reciter = getReciterById(rid);
      if (!reciter.getAyahUrl) {
        reciter = getReciterById('alafasy');
      }
      const ayahUrl = reciter.getAyahUrl!(surahNumber, ayahNumber, globalAyahNumber);

      if (!navigator.onLine) {
        setError('تشغيل الآية المنفردة يتطلب اتصالًا بالإنترنت (أو قم بتحميل السورة كاملة).');
        return;
      }

      setError(null);
      setIsLoading(true);
      cleanupObjectUrl();

      const nextTrack: ActiveTrack = {
        reciterId: reciter.id,
        surahNumber,
        surahName,
        ayahNumber,
        globalAyahNumber,
        isOfflineBlob: false,
      };
      setTrack(nextTrack);
      updateMediaSession(nextTrack);

      audio.src = ayahUrl;
      audio.load();
      try {
        await audio.play();
      } catch {
        setIsLoading(false);
      }
    },
    [defaultReciterId, updateMediaSession]
  );

  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !track) return;
    if (audio.paused) {
      void audio.play();
    } else {
      audio.pause();
    }
  }, [track]);

  const seekTo = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = Math.max(0, Math.min(seconds, audio.duration || seconds));
  }, []);

  const seekBy = useCallback((deltaSeconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = Math.max(0, Math.min(audio.currentTime + deltaSeconds, audio.duration || 0));
  }, []);

  const setVolume = useCallback((v: number) => {
    const clamped = Math.max(0, Math.min(1, v));
    setVolumeState(clamped);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
    }
  }, []);

  const stopPlayback = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
    }
    cleanupObjectUrl();
    setTrack(null);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setError(null);
  }, []);

  const downloadSurah = useCallback(
    async (surahNumber: number, surahName: string, reciterId: string) => {
      const key = `${reciterId}:${surahNumber}`;
      setDownloadingKeys((prev) => ({ ...prev, [key]: true }));
      setError(null);
      try {
        const reciter = getReciterById(reciterId);
        const remoteUrl = reciter.getSurahUrl(surahNumber);
        const res = await fetch(`/api/audio-proxy?url=${encodeURIComponent(remoteUrl)}`);
        if (!res.ok) {
          throw new Error('تعذر تحميل السورة من الخادم الصوتي.');
        }
        const blob = await res.blob();
        await saveOfflineAudio(
          {
            key,
            reciterId,
            reciterName: reciter.name,
            surahNumber,
            surahName,
            sizeBytes: blob.size,
            downloadedAt: Date.now(),
          },
          blob
        );
        await refreshDownloads();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'فشل تحميل السورة للاستماع دون إنترنت');
      } finally {
        setDownloadingKeys((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
      }
    },
    [refreshDownloads]
  );

  const removeDownloadedSurah = useCallback(
    async (key: string) => {
      await deleteOfflineAudio(key);
      await refreshDownloads();
    },
    [refreshDownloads]
  );

  return (
    <AudioPlayerContext.Provider
      value={{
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
        downloadingKeys,
        playSurah,
        playAyah,
        togglePlayPause,
        seekTo,
        seekBy,
        setVolume,
        setRepeatMode,
        stopPlayback,
        downloadSurah,
        removeDownloadedSurah,
        refreshDownloads,
      }}
    >
      {children}
    </AudioPlayerContext.Provider>
  );
};

export function useAudioPlayer() {
  const ctx = useContext(AudioPlayerContext);
  if (!ctx) {
    throw new Error('useAudioPlayer must be used within AudioProvider');
  }
  return ctx;
}
