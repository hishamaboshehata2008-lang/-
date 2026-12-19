import { hasBackendApi, resolveApiUrl } from '@/src/services/apiBase';

let sharedAudioCtx: AudioContext | null = null;
let cachedWelcomeUrl: string | null = null;
let preloadPromise: Promise<string | null> | null = null;
let activeWelcomeAudio: HTMLAudioElement | null = null;

let cachedAdhanUrl: string | null = null;
let adhanPreloadPromise: Promise<string | null> | null = null;
let activeAdhanAudio: HTMLAudioElement | null = null;
const adhanListeners = new Set<(playing: boolean) => void>();

let cachedDhikrCompleteUrl: string | null = null;
let dhikrCompletePreloadPromise: Promise<string | null> | null = null;
let activeDhikrAudio: HTMLAudioElement | null = null;

let activeSpokenDhikrAudio: HTMLAudioElement | null = null;
let activeSpokenDhikrUrl: string | null = null;
let dhikrVoiceState: { id: string | null; status: 'idle' | 'loading' | 'playing' } = {
  id: null,
  status: 'idle',
};
let dhikrPlaySeq = 0;
const dhikrVoiceListeners = new Set<
  (state: { id: string | null; status: 'idle' | 'loading' | 'playing' }) => void
>();

const AUDIO_CACHE_NAME = 'noor-islamic-audio-v1';
const DHIKR_VOICE_CACHE_NAME = 'noor-adhkar-voice-v1';
let adhanFallbackInterval: number | null = null;
let dhikrStudioCooldownUntil = 0;

function notifyAdhanListeners(playing: boolean) {
  adhanListeners.forEach((cb) => {
    try {
      cb(playing);
    } catch {
      // ignore listener errors
    }
  });
}

export function isAdhanAudioPlaying(): boolean {
  return Boolean(activeAdhanAudio && !activeAdhanAudio.paused && !activeAdhanAudio.ended);
}

export function subscribeAdhanPlaying(cb: (playing: boolean) => void): () => void {
  adhanListeners.add(cb);
  cb(isAdhanAudioPlaying());
  return () => {
    adhanListeners.delete(cb);
  };
}

export function stopAdhanAudio(): void {
  if (adhanFallbackInterval !== null) {
    window.clearInterval(adhanFallbackInterval);
    adhanFallbackInterval = null;
  }
  if (activeAdhanAudio) {
    activeAdhanAudio.onended = null;
    activeAdhanAudio.onpause = null;
    activeAdhanAudio.pause();
    activeAdhanAudio.currentTime = 0;
  }
  notifyAdhanListeners(false);
}

function getAudioContext(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

async function fetchAndCacheAudioBlobUrl(candidates: string[]): Promise<string | null> {
  for (const endpoint of candidates) {
    try {
      let blob: Blob | null = null;
      if ('caches' in window) {
        const cache = await caches.open(AUDIO_CACHE_NAME);
        const cached = await cache.match(endpoint);
        if (cached && cached.ok) {
          const ct = cached.headers.get('content-type') || '';
          if (!ct.includes('text/html')) {
            blob = await cached.blob();
          }
        }
        if (!blob) {
          const res = await fetch(endpoint);
          const ct = res.headers.get('content-type') || '';
          if (res.ok && !ct.includes('text/html')) {
            await cache.put(endpoint, res.clone());
            blob = await res.blob();
          }
        }
      } else {
        const res = await fetch(endpoint);
        const ct = res.headers.get('content-type') || '';
        if (res.ok && !ct.includes('text/html')) {
          blob = await res.blob();
        }
      }
      if (blob && blob.size > 1024) {
        return URL.createObjectURL(blob);
      }
    } catch {
      // Try next fallback candidate
    }
  }
  return null;
}

export async function preloadAdhanAudio(): Promise<string | null> {
  if (cachedAdhanUrl) return cachedAdhanUrl;
  cachedAdhanUrl = '/audio/adhan-makkah.mp3';
  return cachedAdhanUrl;
}

export async function preloadDhikrCompleteAudio(): Promise<string | null> {
  if (cachedDhikrCompleteUrl) return cachedDhikrCompleteUrl;
  cachedDhikrCompleteUrl = '/audio/dhikr-complete.wav';
  return cachedDhikrCompleteUrl;
}

export function preloadAllIslamicAudio(): void {
  void preloadWelcomeNarratorAudio();
  void preloadAdhanAudio();
  void preloadDhikrCompleteAudio();
}

/**
 * Gentle Hijaz maqam acoustic cadence used only as fallback when network/cache is unavailable.
 */
function playHijazResonanceFallback(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  // Hijaz tetra-chord notes (D4 - Eb4 - F#4 - G4 - A4) with soft plucked filter
  const notes = [293.66, 311.13, 369.99, 392.0, 440.0];
  notes.forEach((freq, idx) => {
    try {
      const start = ctx.currentTime + idx * 0.14;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1100, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.09, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.72);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.75);
    } catch {
      // ignore
    }
  });
}

/**
 * Plays authentic Islamic completion voice/chime when finishing an Adhkar target,
 * Tasbeeh milestone (33/99/1000), Wird goal, or reminder alert.
 */
export async function playIslamicReminderEndSound(): Promise<void> {
  try {
    const audioUrl = await preloadDhikrCompleteAudio();
    if (audioUrl) {
      if (activeDhikrAudio) {
        activeDhikrAudio.pause();
        activeDhikrAudio.currentTime = 0;
      }
      const audio = new Audio(audioUrl);
      audio.volume = 0.88;
      activeDhikrAudio = audio;
      await audio.play();
      return;
    }
  } catch {
    // fallback below
  }
  playHijazResonanceFallback();
}

export function playTasbeehClickSound(isMilestone = false): void {
  if (isMilestone) {
    void playIslamicReminderEndSound();
    return;
  }
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(310, ctx.currentTime + 0.04);

    gain.gain.setValueAtTime(0.055, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.048);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.05);
  } catch {
    // Ignore audio context restriction errors
  }
}

/**
 * Plays real recorded Makkah Adhan MP3 (bundled locally in `/audio/adhan-makkah.mp3`
 * so it works 100% offline & inside Android APKs with zero backend dependency),
 * with automatic fallback to backend/CDN and a gentle Hijaz resonance chime.
 * When loop=true, the Adhan repeats continuously until stopAdhanAudio() is called.
 */
export async function playSoftAdhanChime(loop = false): Promise<boolean> {
  const candidates = [
    '/audio/adhan-makkah.mp3',
    ...(hasBackendApi() ? [resolveApiUrl('/api/islamic-sound/adhan')] : []),
    'https://cdn.aladhan.com/audio/adhans/a1.mp3',
  ];

  for (const src of candidates) {
    try {
      if (activeAdhanAudio) {
        activeAdhanAudio.onended = null;
        activeAdhanAudio.onpause = null;
        activeAdhanAudio.pause();
        activeAdhanAudio.currentTime = 0;
      }
      const audio = new Audio(src);
      audio.preload = 'auto';
      audio.volume = 0.96;
      audio.loop = loop;
      audio.setAttribute('playsinline', 'true');
      activeAdhanAudio = audio;
      audio.onended = () => {
        if (!audio.loop && activeAdhanAudio === audio) {
          notifyAdhanListeners(false);
        }
      };
      audio.onpause = () => {
        if (activeAdhanAudio === audio) notifyAdhanListeners(false);
      };
      notifyAdhanListeners(true);
      await audio.play();
      return true;
    } catch (err) {
      const name = (err as { name?: string })?.name;
      // If autoplay was blocked by OS/WebView before user gesture, don't keep retrying CDNs
      if (name === 'NotAllowedError') {
        notifyAdhanListeners(false);
        return false;
      }
      // Otherwise try next audio source candidate
    }
  }

  if (adhanFallbackInterval !== null) {
    window.clearInterval(adhanFallbackInterval);
    adhanFallbackInterval = null;
  }
  playHijazResonanceFallback();
  notifyAdhanListeners(true);
  if (loop) {
    adhanFallbackInterval = window.setInterval(() => {
      playHijazResonanceFallback();
    }, 2800);
  }
  return true;
}

function notifyDhikrVoiceListeners() {
  const snapshot = { ...dhikrVoiceState };
  dhikrVoiceListeners.forEach((cb) => {
    try {
      cb(snapshot);
    } catch {
      // ignore
    }
  });
}

export function subscribeDhikrVoice(
  cb: (state: { id: string | null; status: 'idle' | 'loading' | 'playing' }) => void
): () => void {
  dhikrVoiceListeners.add(cb);
  cb({ ...dhikrVoiceState });
  return () => {
    dhikrVoiceListeners.delete(cb);
  };
}

export function stopDhikrVoice(): void {
  dhikrPlaySeq += 1;
  if (activeSpokenDhikrAudio) {
    activeSpokenDhikrAudio.onended = null;
    activeSpokenDhikrAudio.onpause = null;
    activeSpokenDhikrAudio.onerror = null;
    activeSpokenDhikrAudio.pause();
    activeSpokenDhikrAudio.currentTime = 0;
    activeSpokenDhikrAudio = null;
  }
  if (activeSpokenDhikrUrl) {
    URL.revokeObjectURL(activeSpokenDhikrUrl);
    activeSpokenDhikrUrl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  dhikrVoiceState = { id: null, status: 'idle' };
  notifyDhikrVoiceListeners();
}

function cleanDhikrForFallbackSpeech(rawText: string): string {
  return rawText
    .replace(/[﴿﴾[\]]/g, ' ')
    .replace(/\s*\*\s*/g, '، ')
    .replace(/\s*·\s*/g, '، ')
    .replace(/\.\.\./g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function speakDhikrViaBrowserFallback(id: string, rawText: string, seq: number): boolean {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
    const synth = window.speechSynthesis;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(cleanDhikrForFallbackSpeech(rawText));
    utterance.lang = 'ar-SA';
    utterance.rate = 0.85;
    utterance.pitch = 0.82;
    const voice = pickDeepMaleArabicVoice(synth.getVoices());
    if (voice) utterance.voice = voice;

    utterance.onstart = () => {
      if (dhikrPlaySeq !== seq) return;
      dhikrVoiceState = { id, status: 'playing' };
      notifyDhikrVoiceListeners();
    };
    utterance.onend = () => {
      if (dhikrPlaySeq !== seq) return;
      dhikrVoiceState = { id: null, status: 'idle' };
      notifyDhikrVoiceListeners();
    };
    utterance.onerror = () => {
      if (dhikrPlaySeq !== seq) return;
      dhikrVoiceState = { id: null, status: 'idle' };
      notifyDhikrVoiceListeners();
    };

    dhikrVoiceState = { id, status: 'playing' };
    notifyDhikrVoiceListeners();
    synth.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

/**
 * Speaks the exact written Dhikr text using cached Gemini TTS (/api/adhkar/speak)
 * with instant CacheStorage replay and browser SpeechSynthesis offline fallback.
 * Clicking again on the active Dhikr stops playback.
 */
export async function toggleSpeakDhikr(id: string, text: string): Promise<void> {
  if (dhikrVoiceState.id === id && dhikrVoiceState.status !== 'idle') {
    stopDhikrVoice();
    return;
  }

  stopDhikrVoice();
  const seq = dhikrPlaySeq;
  dhikrVoiceState = { id, status: 'loading' };
  notifyDhikrVoiceListeners();

  try {
    const cacheKeyUrl = `/api/adhkar/speak-cache/${encodeURIComponent(id)}`;
    let blob: Blob | null = null;

    if ('caches' in window) {
      const cache = await caches.open(DHIKR_VOICE_CACHE_NAME);
      const cached = await cache.match(cacheKeyUrl);
      if (cached && cached.ok) {
        blob = await cached.blob();
      } else if (hasBackendApi() && Date.now() >= dhikrStudioCooldownUntil) {
        const res = await fetch(resolveApiUrl('/api/adhkar/speak'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, text }),
        });
        if (res.status === 429) {
          const retryHeader = Number(res.headers.get('Retry-After') || 0);
          dhikrStudioCooldownUntil =
            Date.now() + (retryHeader > 0 ? Math.min(retryHeader * 1000, 30 * 60 * 1000) : 10 * 60 * 1000);
        } else if (res.ok) {
          const ct = res.headers.get('content-type') || '';
          if (!ct.includes('text/html')) {
            const clone = res.clone();
            await cache.put(cacheKeyUrl, clone);
            blob = await res.blob();
          }
        }
      }
    } else if (hasBackendApi() && Date.now() >= dhikrStudioCooldownUntil) {
      const res = await fetch(resolveApiUrl('/api/adhkar/speak'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, text }),
      });
      if (res.status === 429) {
        const retryHeader = Number(res.headers.get('Retry-After') || 0);
        dhikrStudioCooldownUntil =
          Date.now() + (retryHeader > 0 ? Math.min(retryHeader * 1000, 30 * 60 * 1000) : 10 * 60 * 1000);
      } else if (res.ok) {
        blob = await res.blob();
      }
    }

    if (dhikrPlaySeq !== seq) return;

    if (blob && blob.size > 0) {
      const objectUrl = URL.createObjectURL(blob);
      activeSpokenDhikrUrl = objectUrl;
      const audio = new Audio(objectUrl);
      audio.volume = 0.96;
      activeSpokenDhikrAudio = audio;

      audio.onended = () => {
        if (dhikrPlaySeq === seq) stopDhikrVoice();
      };
      audio.onerror = () => {
        if (dhikrPlaySeq === seq) stopDhikrVoice();
      };

      dhikrVoiceState = { id, status: 'playing' };
      notifyDhikrVoiceListeners();
      await audio.play();
      return;
    }
  } catch {
    // fallback below
  }

  if (dhikrPlaySeq !== seq) return;
  const ok = speakDhikrViaBrowserFallback(id, text, seq);
  if (!ok && dhikrPlaySeq === seq) {
    dhikrVoiceState = { id: null, status: 'idle' };
    notifyDhikrVoiceListeners();
  }
}

const MALE_VOICE_HINTS = [
  'maged',
  'tarik',
  'naayf',
  'hamed',
  'bassel',
  'fahad',
  'omar',
  'khaled',
  'adam',
  'youssef',
  'salim',
  'shakir',
  'hassan',
  'ali',
  'male',
];

const FEMALE_VOICE_HINTS = [
  'laila',
  'mariam',
  'salma',
  'zaynab',
  'amina',
  'fatima',
  'hala',
  'rana',
  'heba',
  'sara',
  'female',
  'woman',
  'zira',
  'samantha',
];

function pickDeepMaleArabicVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const arabicVoices = voices.filter(
    (v) => v.lang.toLowerCase().startsWith('ar') || v.name.toLowerCase().includes('arabic')
  );
  if (arabicVoices.length === 0) return undefined;

  let bestVoice = arabicVoices[0];
  let bestScore = -999;

  for (const voice of arabicVoices) {
    const label = `${voice.name} ${voice.voiceURI}`.toLowerCase();
    let score = 0;
    if (MALE_VOICE_HINTS.some((hint) => label.includes(hint))) score += 20;
    if (FEMALE_VOICE_HINTS.some((hint) => label.includes(hint))) score -= 25;
    if (voice.lang.toLowerCase().startsWith('ar-sa')) score += 3;
    if (voice.lang.toLowerCase().startsWith('ar-eg')) score += 2;
    if (score > bestScore) {
      bestScore = score;
      bestVoice = voice;
    }
  }
  return bestVoice;
}

function playWarmBaritonePad() {
  const ctx = getAudioContext();
  if (!ctx || ctx.state !== 'running') return;
  const freqs = [130.81, 196.0, 246.94];
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(620, ctx.currentTime);
  filter.connect(ctx.destination);

  freqs.forEach((freq, idx) => {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + idx * 0.12;
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(idx === 0 ? 0.045 : 0.025, start + 0.4);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 3.1);

      osc.connect(gain);
      gain.connect(filter);
      osc.start(start);
      osc.stop(start + 3.2);
    } catch {
      // ignore
    }
  });
}

function speakFallbackMaleGreeting() {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    let spoken = false;

    const speakNow = () => {
      if (spoken) return;
      spoken = true;
      synth.cancel();

      const utterance = new SpeechSynthesisUtterance('مرحبًا بك في تطبيقنا نور');
      utterance.lang = 'ar-SA';
      utterance.rate = 0.76;
      utterance.pitch = 0.52;
      utterance.volume = 1.0;

      const chosenVoice = pickDeepMaleArabicVoice(synth.getVoices());
      if (chosenVoice) {
        utterance.voice = chosenVoice;
      }
      synth.speak(utterance);
    };

    const initialVoices = synth.getVoices();
    if (initialVoices.length > 0) {
      speakNow();
    } else {
      const handleVoicesChanged = () => {
        synth.removeEventListener('voiceschanged', handleVoicesChanged);
        speakNow();
      };
      synth.addEventListener('voiceschanged', handleVoicesChanged);
      window.setTimeout(() => {
        synth.removeEventListener('voiceschanged', handleVoicesChanged);
        speakNow();
      }, 280);
    }
  } catch {
    // ignore
  }
}

export async function preloadWelcomeNarratorAudio(): Promise<string | null> {
  if (cachedWelcomeUrl) return cachedWelcomeUrl;
  cachedWelcomeUrl = '/audio/welcome.wav';
  return cachedWelcomeUrl;
}

/**
 * Plays the Arabic storyteller narrator welcome voice ("مرحبًا بك في تطبيقنا نور")
 * directly from bundled `/audio/welcome.wav` (100% offline & Android APK ready),
 * with backend and Arabic browser voice fallbacks.
 * Returns true if playback started without autoplay blocking.
 */
export async function playWelcomeEffect(): Promise<boolean> {
  playWarmBaritonePad();

  const candidates = [
    '/audio/welcome.wav',
    ...(hasBackendApi() ? [resolveApiUrl('/api/welcome-voice')] : []),
  ];

  for (const src of candidates) {
    try {
      if (activeWelcomeAudio) {
        activeWelcomeAudio.pause();
        activeWelcomeAudio.currentTime = 0;
      }
      const audio = new Audio(src);
      audio.preload = 'auto';
      audio.volume = 0.96;
      audio.setAttribute('playsinline', 'true');
      activeWelcomeAudio = audio;
      await audio.play();
      return true;
    } catch (err) {
      const name = (err as { name?: string })?.name;
      // If browser/WebView autoplay rejected audio.play(), caller will trigger again on first gesture
      if (name === 'NotAllowedError') {
        return false;
      }
    }
  }

  speakFallbackMaleGreeting();
  return true;
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof Notification === 'undefined') return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function showAppNotification(title: string, body: string, tag?: string): void {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.ready
      .then((reg) =>
        reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag,
          dir: 'rtl',
          lang: 'ar',
        })
      )
      .catch(() => {
        try {
          new Notification(title, {
            body,
            icon: '/pwa-192x192.png',
            tag,
            dir: 'rtl',
            lang: 'ar',
          });
        } catch {
          // ignore
        }
      });
    return;
  }

  try {
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      tag,
      dir: 'rtl',
      lang: 'ar',
    });
  } catch {
    // ignore
  }
}

export async function showLockScreenVerseNotification(
  surahName: string,
  ayahNumber: number,
  ayahText: string,
  silent = true
): Promise<boolean> {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
  const title = `آية اليوم · ${surahName} (${ayahNumber})`;
  const body = `﴿${ayahText}﴾`;

  if ('serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification(title, {
        body,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag: 'noor-daily-lockscreen-ayah',
        dir: 'rtl',
        lang: 'ar',
        requireInteraction: true,
        silent,
        data: { section: 'daily-verse' },
      });
      return true;
    } catch {
      // fallback below
    }
  }

  try {
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      tag: 'noor-daily-lockscreen-ayah',
      dir: 'rtl',
      lang: 'ar',
      silent,
    });
    return true;
  } catch {
    return false;
  }
}
