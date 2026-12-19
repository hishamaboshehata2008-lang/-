/**
 * Resolves Backend API paths cleanly across BOTH Web/PWA and standalone Capacitor/Android APK builds.
 *
 * - On Web/PWA (or when `VITE_API_BASE_URL` is configured), requests use the Backend `/api/*` routes first.
 * - On a standalone Android APK (`https://localhost`, `capacitor://`, `file://`, etc.) with no
 *   `VITE_API_BASE_URL`, `hasBackendApi()` returns `false` so audio, Quran streaming, downloads,
 *   and Tafsir automatically use bundled local audio files + official direct HTTPS sources
 *   with zero 404 failures and zero secret API keys embedded in the app.
 */

interface CapacitorLike {
  isNativePlatform?: () => boolean;
}

export function getApiBaseUrl(): string {
  return (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
}

export function isStandaloneNativeBuild(): boolean {
  if (typeof window === 'undefined') return false;
  const proto = window.location.protocol;
  if (proto === 'capacitor:' || proto === 'ionic:' || proto === 'file:') {
    return true;
  }
  const cap = (window as unknown as { Capacitor?: CapacitorLike }).Capacitor;
  if (cap?.isNativePlatform?.()) {
    return true;
  }
  // Capacitor Android defaults to `https://localhost` (without a custom port)
  if (
    window.location.hostname === 'localhost' &&
    window.location.protocol === 'https:' &&
    !window.location.port
  ) {
    return true;
  }
  return false;
}

export function hasBackendApi(): boolean {
  if (getApiBaseUrl()) return true;
  return !isStandaloneNativeBuild();
}

export function resolveApiUrl(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const base = getApiBaseUrl();
  return base ? `${base}${cleanPath}` : cleanPath;
}

export function buildAudioProxyUrl(remoteUrl: string): string {
  return resolveApiUrl(`/api/audio-proxy?url=${encodeURIComponent(remoteUrl)}`);
}

/**
 * Returns ordered candidate URLs for streaming or downloading a legal Quran audio MP3:
 * 1. Backend proxy first (when a Backend API is configured/present)
 * 2. Direct official HTTPS CDN URL (CORS + Range 206 enabled) for standalone Android APKs or fallback
 */
export function buildAudioCandidateUrls(remoteUrl: string): string[] {
  if (hasBackendApi()) {
    return [buildAudioProxyUrl(remoteUrl), remoteUrl];
  }
  return [remoteUrl];
}
