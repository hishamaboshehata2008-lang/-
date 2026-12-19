import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { getReciterById } from '@/src/data/reciters';
import { buildAudioCandidateUrls } from '@/src/services/apiBase';
import {
  deleteDownloadPart,
  deleteOfflineAudio,
  getDownloadPart,
  getOfflineAudioBlob,
  getStorageEstimate,
  listDownloadedAudio,
  listDownloadParts,
  loadLastAudio,
  requestPersistentStorage,
  saveDownloadPart,
  saveLastAudio,
  saveOfflineAudio,
  verifyAudioBlob,
} from '@/src/services/storage';
import type { DownloadedSurahRecord, LastAudioPosition } from '@/src/types/noor';

export type RepeatMode = 'none' | 'surah' | 'ayah';

export type DownloadStatus = 'downloading' | 'paused' | 'verifying' | 'error';

export interface DownloadProgressItem {
  key: string;
  reciterId: string;
  reciterName: string;
  surahNumber: number;
  surahName: string;
  status: DownloadStatus;
  bytesReceived: number;
  totalBytes: number; // 0 when server omits Content-Length
  percent: number; // 0..100
  error?: string;
}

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
  downloadStates: Record<string, DownloadProgressItem>;
  downloadingKeys: Record<string, boolean>;
  storageEstimate: { usageBytes: number; quotaBytes: number } | null;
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
  pauseDownload: (key: string) => void;
  cancelDownload: (key: string) => Promise<void>;
  removeDownloadedSurah: (key: string) => Promise<void>;
  refreshDownloads: () => Promise<void>;
}

const AudioPlayerContext = createContext<AudioContextValue | null>(null);

function parseTotalFromContentRange(contentRange: string | null): number {
  if (!contentRange) return 0;
  const match = /\/(\d+)$/.exec(contentRange.trim());
  return match ? Number(match[1]) : 0;
}

export const AudioProvider: React.FC<{ children: React.ReactNode; defaultReciterId: string }> = ({
  children,
  defaultReciterId,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const pendingStartListenerRef = useRef<(() => void) | null>(null);
  const fallbackUrlsRef = useRef<string[]>([]);
  const playRequestIdRef = useRef(0);
  const downloadedKeysRef = useRef<Set<string>>(new Set());
  const abortControllersRef = useRef<Record<string, AbortController>>({});
  const pausedKeysRef = useRef<Set<string>>(new Set());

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
  const [downloadStates, setDownloadStates] = useState<Record<string, DownloadProgressItem>>({});
  const [downloadingKeys, setDownloadingKeys] = useState<Record<string, boolean>>({});
  const [storageEstimate, setStorageEstimate] = useState<{
    usageBytes: number;
    quotaBytes: number;
  } | null>(null);

  const repeatModeRef = useRef<RepeatMode>('none');
  repeatModeRef.current = repeatMode;
  const trackRef = useRef<ActiveTrack | null>(null);
  trackRef.current = track;
  downloadedKeysRef.current = new Set(downloads.map((d) => d.key));

  const refreshDownloads = useCallback(async () => {
    const [rows, parts, estimate] = await Promise.all([
      listDownloadedAudio(),
      listDownloadParts(),
      getStorageEstimate(),
    ]);
    downloadedKeysRef.current = new Set(rows.map((r) => r.key));
    setDownloads(rows);
    setStorageEstimate(estimate);

    // Restore paused partial downloads saved on device (without overwriting active ones)
    if (parts.length > 0) {
      const downloadedKeySet = new Set(rows.map((r) => r.key));
      setDownloadStates((prev) => {
        const next = { ...prev };
        for (const p of parts) {
          if (downloadedKeySet.has(p.key)) {
            void deleteDownloadPart(p.key);
            continue;
          }
          if (next[p.key]?.status === 'downloading' || next[p.key]?.status === 'verifying') {
            continue;
          }
          const pct =
            p.totalBytes > 0 ? Math.min(99, Math.round((p.bytesReceived / p.totalBytes) * 100)) : 0;
          next[p.key] = {
            key: p.key,
            reciterId: p.reciterId,
            reciterName: p.reciterName,
            surahNumber: p.surahNumber,
            surahName: p.surahName,
            status: 'paused',
            bytesReceived: p.bytesReceived,
            totalBytes: p.totalBytes,
            percent: pct,
          };
        }
        return next;
      });
    }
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

  const applyPendingStart = useCallback((audio: HTMLAudioElement, startAt: number) => {
    if (pendingStartListenerRef.current) {
      audio.removeEventListener('loadedmetadata', pendingStartListenerRef.current);
      pendingStartListenerRef.current = null;
    }
    if (startAt <= 0) return;
    const applyStart = () => {
      try {
        audio.currentTime = startAt;
      } catch {
        // ignore seek before metadata ready
      }
      audio.removeEventListener('loadedmetadata', applyStart);
      if (pendingStartListenerRef.current === applyStart) {
        pendingStartListenerRef.current = null;
      }
    };
    pendingStartListenerRef.current = applyStart;
    audio.addEventListener('loadedmetadata', applyStart);
  }, []);

  const attemptPlayWithFallback = useCallback(
    async (
      audio: HTMLAudioElement,
      reqId: number,
      srcUrl: string,
      startAt: number,
      onStarted?: () => void
    ) => {
      if (playRequestIdRef.current !== reqId) return;
      let currentUrl = srcUrl;

      while (playRequestIdRef.current === reqId) {
        audio.src = currentUrl;
        applyPendingStart(audio, startAt);

        try {
          await audio.play();
          if (playRequestIdRef.current === reqId) {
            setError(null);
            onStarted?.();
          }
          return;
        } catch (err) {
          if (playRequestIdRef.current !== reqId) return;
          const errName = (err as { name?: string })?.name || '';

          if (errName === 'NotAllowedError') {
            setIsLoading(false);
            setIsPlaying(false);
            setError('اضغط على زر التشغيل مرة أخرى للسماح بتشغيل التلاوة الصوتية.');
            return;
          }

          if (errName === 'AbortError') {
            // Interrupted by a newer play() or element error event — don't overwrite active state
            return;
          }

          const nextFallback = fallbackUrlsRef.current.shift();
          if (nextFallback) {
            currentUrl = nextFallback;
            continue;
          }

          setIsLoading(false);
          setIsPlaying(false);
          if (typeof navigator !== 'undefined' && !navigator.onLine) {
            setError('انقطع الاتصال بالإنترنت. يمكنك تشغيل السور المحمّلة مسبقًا دون إنترنت.');
          } else {
            setError('تعذر تشغيل التلاوة الصوتية. تحقق من الاتصال أو جرّب قارئًا آخر.');
          }
          return;
        }
      }
    },
    [applyPendingStart]
  );

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
    audio.muted = false;
    audio.volume = volume;
    audio.setAttribute('playsinline', '');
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
      setError(null);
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
        void audio.play().catch(() => {
          setIsPlaying(false);
        });
      } else {
        setIsPlaying(false);
      }
    };

    const onError = () => {
      // Ignore spurious error events after stopPlayback() cleared src
      if (!audio.getAttribute('src')) return;

      // Automatically fall back to direct legal HTTPS CDN if Backend proxy is unavailable (e.g. standalone APK)
      const nextFallback = fallbackUrlsRef.current.shift();
      if (nextFallback) {
        const reqId = (playRequestIdRef.current += 1);
        void attemptPlayWithFallback(audio, reqId, nextFallback, 0);
        return;
      }
      setIsLoading(false);
      setIsPlaying(false);
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setError('انقطع الاتصال بالإنترنت. يمكنك تشغيل السور المحمّلة مسبقًا دون إنترنت.');
      } else {
        setError('تعذر تشغيل التلاوة الصوتية. تحقق من الاتصال أو جرّب قارئًا آخر.');
      }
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
      playRequestIdRef.current += 1;
      audio.pause();
      cleanupObjectUrl();
      Object.values(abortControllersRef.current).forEach((c) => c.abort());
      abortControllersRef.current = {};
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
    if (!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return;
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
      navigator.mediaSession.setActionHandler('play', () => void audioRef.current?.play().catch(() => {}));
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

      const reqId = (playRequestIdRef.current += 1);
      const rid = reciterId || defaultReciterId;
      const reciter = getReciterById(rid);
      const key = `${rid}:${surahNumber}`;
      const isKnownDownload = downloadedKeysRef.current.has(key);
      const saveProgress = () => {
        const saved: LastAudioPosition = {
          reciterId: rid,
          surahNumber,
          currentTime: startAt,
          updatedAt: Date.now(),
        };
        setLastAudio(saved);
        saveLastAudio(saved);
      };

      setError(null);
      setIsLoading(true);
      cleanupObjectUrl();

      // CRITICAL for Android WebView & mobile browsers:
      // For online streaming (not already downloaded locally), call audio.play() synchronously
      // inside the tap gesture handler WITHOUT awaiting IndexedDB first!
      if (!isKnownDownload) {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          setIsLoading(false);
          setError('أنت غير متصل بالإنترنت وهذه السورة غير محمّلة للاستماع دون إنترنت.');
          return;
        }
        const candidates = buildAudioCandidateUrls(reciter.getSurahUrl(surahNumber));
        fallbackUrlsRef.current = candidates.slice(1);
        const nextTrack: ActiveTrack = {
          reciterId: rid,
          surahNumber,
          surahName,
          isOfflineBlob: false,
        };
        setTrack(nextTrack);
        updateMediaSession(nextTrack);
        void attemptPlayWithFallback(audio, reqId, candidates[0], startAt, saveProgress);
        return;
      }

      const offlineBlob = await getOfflineAudioBlob(key);
      if (playRequestIdRef.current !== reqId) return;

      let srcUrl: string;
      let isOfflineBlob = false;

      if (offlineBlob && offlineBlob.size >= 8192) {
        srcUrl = URL.createObjectURL(offlineBlob);
        objectUrlRef.current = srcUrl;
        isOfflineBlob = true;
        fallbackUrlsRef.current =
          typeof navigator !== 'undefined' && navigator.onLine
            ? buildAudioCandidateUrls(reciter.getSurahUrl(surahNumber))
            : [];
      } else {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          setIsLoading(false);
          setError('أنت غير متصل بالإنترنت وهذه السورة غير محمّلة للاستماع دون إنترنت.');
          return;
        }
        const candidates = buildAudioCandidateUrls(reciter.getSurahUrl(surahNumber));
        srcUrl = candidates[0];
        fallbackUrlsRef.current = candidates.slice(1);
      }

      const nextTrack: ActiveTrack = {
        reciterId: rid,
        surahNumber,
        surahName,
        isOfflineBlob,
      };
      setTrack(nextTrack);
      updateMediaSession(nextTrack);

      await attemptPlayWithFallback(audio, reqId, srcUrl, startAt, saveProgress);
    },
    [attemptPlayWithFallback, defaultReciterId, updateMediaSession]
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

      const reqId = (playRequestIdRef.current += 1);
      const rid = reciterId || defaultReciterId;
      let reciter = getReciterById(rid);
      if (!reciter.getAyahUrl) {
        reciter = getReciterById('alafasy');
      }
      const ayahUrl = reciter.getAyahUrl!(surahNumber, ayahNumber, globalAyahNumber);

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setError('تشغيل الآية المنفردة يتطلب اتصالًا بالإنترنت (أو قم بتشغيل السورة إذا كانت محمّلة).');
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

      const ayahCandidates = buildAudioCandidateUrls(ayahUrl);
      fallbackUrlsRef.current = ayahCandidates.slice(1);
      void attemptPlayWithFallback(audio, reqId, ayahCandidates[0], 0);
    },
    [attemptPlayWithFallback, defaultReciterId, updateMediaSession]
  );

  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !track) return;
    if (audio.paused) {
      setError(null);
      // If the previous source errored out, restart cleanly through candidate URLs
      if (audio.error || !audio.getAttribute('src')) {
        if (track.ayahNumber && track.globalAyahNumber) {
          void playAyah(
            track.surahNumber,
            track.surahName,
            track.ayahNumber,
            track.globalAyahNumber,
            track.reciterId
          );
        } else {
          void playSurah(track.surahNumber, track.surahName, track.reciterId, currentTime);
        }
        return;
      }
      setIsLoading(true);
      void audio.play().catch((err) => {
        setIsLoading(false);
        const errName = (err as { name?: string })?.name || '';
        if (errName === 'NotAllowedError') {
          setError('اضغط على زر التشغيل مرة أخرى للسماح بتشغيل التلاوة الصوتية.');
        } else if (errName !== 'AbortError') {
          setError('تعذر تشغيل التلاوة الصوتية. تحقق من الاتصال أو جرّب قارئًا آخر.');
        }
      });
    } else {
      audio.pause();
    }
  }, [currentTime, playAyah, playSurah, track]);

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
    playRequestIdRef.current += 1;
    fallbackUrlsRef.current = [];
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
    }
    cleanupObjectUrl();
    setTrack(null);
    setIsPlaying(false);
    setIsLoading(false);
    setCurrentTime(0);
    setDuration(0);
    setError(null);
  }, []);

  const downloadSurah = useCallback(
    async (surahNumber: number, surahName: string, reciterId: string) => {
      const key = `${reciterId}:${surahNumber}`;
      if (abortControllersRef.current[key]) {
        return; // Already actively downloading
      }
      if (!navigator.onLine) {
        setError('لا يمكن تحميل السورة حاليًا بدون اتصال بالإنترنت.');
        return;
      }

      const reciter = getReciterById(reciterId);
      const remoteUrl = reciter.getSurahUrl(surahNumber);
      const candidateUrls = buildAudioCandidateUrls(remoteUrl);
      const controller = new AbortController();
      abortControllersRef.current[key] = controller;
      pausedKeysRef.current.delete(key);

      setError(null);
      setDownloadingKeys((prev) => ({ ...prev, [key]: true }));
      void requestPersistentStorage();

      let baseBlob = new Blob([], { type: 'audio/mpeg' });
      let existingBytes = 0;
      let totalBytes = 0;
      let etag: string | undefined;
      const chunks: Uint8Array[] = [];
      let bytesReceived = 0;

      try {
        const existingPart = await getDownloadPart(key);
        if (existingPart && existingPart.blob.size > 0) {
          baseBlob = existingPart.blob;
          existingBytes = existingPart.blob.size;
          totalBytes = existingPart.record.totalBytes || 0;
          etag = existingPart.record.etag;
          bytesReceived = existingBytes;
        }

        const initialPct =
          totalBytes > 0 ? Math.min(99, Math.round((bytesReceived / totalBytes) * 100)) : 0;
        setDownloadStates((prev) => ({
          ...prev,
          [key]: {
            key,
            reciterId,
            reciterName: reciter.name,
            surahNumber,
            surahName,
            status: 'downloading',
            bytesReceived,
            totalBytes,
            percent: initialPct,
          },
        }));

        const reqHeaders: Record<string, string> = {};
        if (existingBytes > 0) {
          reqHeaders.Range = `bytes=${existingBytes}-`;
        }

        // Try Backend proxy first when present, automatically falling back to direct CORS+Range HTTPS CDN on standalone APK
        let res: Response | null = null;
        for (const candidateUrl of candidateUrls) {
          try {
            const attempt = await fetch(candidateUrl, {
              headers: reqHeaders,
              signal: controller.signal,
            });
            const ct = attempt.headers.get('content-type') || '';
            if (
              (attempt.ok || attempt.status === 206) &&
              !(ct && /^(text\/|application\/json)/i.test(ct))
            ) {
              res = attempt;
              break;
            }
          } catch (attemptErr) {
            if ((attemptErr as { name?: string })?.name === 'AbortError') {
              throw attemptErr;
            }
          }
        }

        if (!res) {
          throw new Error('تعذر تحميل السورة من الخادم الصوتي.');
        }

        const contentType = res.headers.get('content-type') || '';
        if (contentType && /^(text\/|application\/json)/i.test(contentType)) {
          throw new Error('استجاب الخادم بملف غير صوتي.');
        }

        // If server ignored Range (200 instead of 206), restart cleanly from byte 0
        if (existingBytes > 0 && res.status === 200) {
          baseBlob = new Blob([], { type: 'audio/mpeg' });
          existingBytes = 0;
          bytesReceived = 0;
        }

        const headerEtag = res.headers.get('etag') || undefined;
        if (res.status === 206) {
          const rangeTotal = parseTotalFromContentRange(res.headers.get('content-range'));
          if (rangeTotal > 0) totalBytes = rangeTotal;
        } else {
          const cl = Number(res.headers.get('content-length') || '0');
          if (cl > 0) totalBytes = cl;
        }
        if (headerEtag) etag = headerEtag;

        if (!res.body) {
          // Fallback for environments without ReadableStream body
          const fallbackBlob = await res.blob();
          const merged =
            existingBytes > 0
              ? new Blob([baseBlob, fallbackBlob], { type: 'audio/mpeg' })
              : fallbackBlob;
          bytesReceived = merged.size;
          baseBlob = merged;
        } else {
          const reader = res.body.getReader();
          let lastUiUpdate = 0;
          let lastCheckpointBytes = bytesReceived;

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value && value.byteLength > 0) {
              chunks.push(value);
              bytesReceived += value.byteLength;

              const now = performance.now();
              if (now - lastUiUpdate > 120 || bytesReceived === totalBytes) {
                lastUiUpdate = now;
                const pct =
                  totalBytes > 0
                    ? Math.min(99, Math.round((bytesReceived / totalBytes) * 100))
                    : 0;
                setDownloadStates((prev) => ({
                  ...prev,
                  [key]: {
                    key,
                    reciterId,
                    reciterName: reciter.name,
                    surahNumber,
                    surahName,
                    status: 'downloading',
                    bytesReceived,
                    totalBytes,
                    percent: pct,
                  },
                }));
              }

              // Persist incremental checkpoint every ~512 KB for crash/disconnect safety
              if (bytesReceived - lastCheckpointBytes >= 512 * 1024) {
                lastCheckpointBytes = bytesReceived;
                const partialBlob = new Blob([baseBlob, ...(chunks as BlobPart[])], {
                  type: 'audio/mpeg',
                });
                void saveDownloadPart(
                  {
                    key,
                    reciterId,
                    reciterName: reciter.name,
                    surahNumber,
                    surahName,
                    bytesReceived,
                    totalBytes,
                    etag,
                    updatedAt: Date.now(),
                  },
                  partialBlob
                );
              }
            }
          }
        }

        // Verify downloaded file integrity before committing as available Offline
        setDownloadStates((prev) => ({
          ...prev,
          [key]: {
            key,
            reciterId,
            reciterName: reciter.name,
            surahNumber,
            surahName,
            status: 'verifying',
            bytesReceived,
            totalBytes: totalBytes || bytesReceived,
            percent: 100,
          },
        }));

        const finalBlob =
          chunks.length > 0
            ? new Blob([baseBlob, ...(chunks as BlobPart[])], { type: 'audio/mpeg' })
            : baseBlob;

        const verification = await verifyAudioBlob(finalBlob, totalBytes);
        if (!verification.valid) {
          await deleteDownloadPart(key);
          throw new Error(verification.reason || 'تعذر التحقق من سلامة الملف الصوتي.');
        }

        await saveOfflineAudio(
          {
            key,
            reciterId,
            reciterName: reciter.name,
            surahNumber,
            surahName,
            sizeBytes: finalBlob.size,
            downloadedAt: Date.now(),
            verified: true,
          },
          finalBlob
        );
        await deleteDownloadPart(key);

        setDownloadStates((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
        await refreshDownloads();
      } catch (err) {
        const isAbort = (err as { name?: string })?.name === 'AbortError';
        const isPaused = pausedKeysRef.current.has(key);

        if (isAbort && isPaused) {
          // User paused — save all received bytes so download resumes from exact byte offset!
          if (bytesReceived > 0) {
            const partialBlob =
              chunks.length > 0
                ? new Blob([baseBlob, ...(chunks as BlobPart[])], { type: 'audio/mpeg' })
                : baseBlob;
            await saveDownloadPart(
              {
                key,
                reciterId,
                reciterName: reciter.name,
                surahNumber,
                surahName,
                bytesReceived: partialBlob.size,
                totalBytes,
                etag,
                updatedAt: Date.now(),
              },
              partialBlob
            );
            const pct =
              totalBytes > 0
                ? Math.min(99, Math.round((partialBlob.size / totalBytes) * 100))
                : 0;
            setDownloadStates((prev) => ({
              ...prev,
              [key]: {
                key,
                reciterId,
                reciterName: reciter.name,
                surahNumber,
                surahName,
                status: 'paused',
                bytesReceived: partialBlob.size,
                totalBytes,
                percent: pct,
              },
            }));
          } else {
            setDownloadStates((prev) => {
              const next = { ...prev };
              delete next[key];
              return next;
            });
          }
          return;
        }

        if (isAbort) {
          // Cancelled by user
          return;
        }

        // Network dropped mid-download: keep partial bytes so user can Resume!
        if (bytesReceived > 0) {
          const partialBlob =
            chunks.length > 0
              ? new Blob([baseBlob, ...(chunks as BlobPart[])], { type: 'audio/mpeg' })
              : baseBlob;
          await saveDownloadPart(
            {
              key,
              reciterId,
              reciterName: reciter.name,
              surahNumber,
              surahName,
              bytesReceived: partialBlob.size,
              totalBytes,
              etag,
              updatedAt: Date.now(),
            },
            partialBlob
          );
          const pct =
            totalBytes > 0 ? Math.min(99, Math.round((partialBlob.size / totalBytes) * 100)) : 0;
          const msg =
            err instanceof Error
              ? err.message
              : 'انقطع الاتصال أثناء التحميل — يمكنك الاستكمال لاحقًا.';
          setDownloadStates((prev) => ({
            ...prev,
            [key]: {
              key,
              reciterId,
              reciterName: reciter.name,
              surahNumber,
              surahName,
              status: 'paused',
              bytesReceived: partialBlob.size,
              totalBytes,
              percent: pct,
              error: msg,
            },
          }));
          setError(msg);
        } else {
          const msg =
            err instanceof Error ? err.message : 'فشل تحميل السورة للاستماع دون إنترنت';
          setDownloadStates((prev) => ({
            ...prev,
            [key]: {
              key,
              reciterId,
              reciterName: reciter.name,
              surahNumber,
              surahName,
              status: 'error',
              bytesReceived: 0,
              totalBytes,
              percent: 0,
              error: msg,
            },
          }));
          setError(msg);
        }
      } finally {
        delete abortControllersRef.current[key];
        pausedKeysRef.current.delete(key);
        setDownloadingKeys((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
      }
    },
    [refreshDownloads]
  );

  const pauseDownload = useCallback((key: string) => {
    const controller = abortControllersRef.current[key];
    if (!controller) return;
    pausedKeysRef.current.add(key);
    controller.abort();
  }, []);

  const cancelDownload = useCallback(async (key: string) => {
    pausedKeysRef.current.delete(key);
    const controller = abortControllersRef.current[key];
    if (controller) {
      controller.abort();
      delete abortControllersRef.current[key];
    }
    await deleteDownloadPart(key);
    setDownloadStates((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setDownloadingKeys((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const removeDownloadedSurah = useCallback(
    async (key: string) => {
      await deleteOfflineAudio(key);
      await deleteDownloadPart(key);
      const t = trackRef.current;
      if (t && t.isOfflineBlob && `${t.reciterId}:${t.surahNumber}` === key && !navigator.onLine) {
        stopPlayback();
      }
      await refreshDownloads();
    },
    [refreshDownloads, stopPlayback]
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
        downloadStates,
        downloadingKeys,
        storageEstimate,
        playSurah,
        playAyah,
        togglePlayPause,
        seekTo,
        seekBy,
        setVolume,
        setRepeatMode,
        stopPlayback,
        downloadSurah,
        pauseDownload,
        cancelDownload,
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
