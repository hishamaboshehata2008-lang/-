import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { ExpirationPlugin } from 'workbox-expiration';
import { cleanupOutdatedCaches, precacheAndRoute, type PrecacheEntry } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { CacheFirst, NetworkOnly } from 'workbox-strategies';

interface SWWindowClient {
  url: string;
  focused?: boolean;
  focus?: () => Promise<SWWindowClient>;
  navigate?: (url: string) => Promise<SWWindowClient | null>;
}

interface SWPushEvent extends Event {
  data?: {
    json: () => unknown;
    text: () => string;
  };
  waitUntil: (promise: Promise<unknown>) => void;
}

interface SWNotificationEvent extends Event {
  notification: Notification & { data?: { section?: string } };
  waitUntil: (promise: Promise<unknown>) => void;
}

interface SWPeriodicSyncEvent extends Event {
  tag: string;
  waitUntil: (promise: Promise<unknown>) => void;
}

interface SWExtendableMessageEvent extends Event {
  data: unknown;
}

interface SWGlobal {
  __WB_MANIFEST: Array<PrecacheEntry | string>;
  location: Location;
  registration: ServiceWorkerRegistration;
  clients: {
    matchAll: (opts: { type: string; includeUncontrolled?: boolean }) => Promise<SWWindowClient[]>;
    openWindow: (url: string) => Promise<SWWindowClient | null>;
    claim: () => Promise<void>;
  };
  skipWaiting: () => Promise<void>;
  addEventListener: (type: string, listener: (event: never) => void) => void;
}

declare const self: SWGlobal;
const sw = self;

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

// Always route Backend API requests straight to the network (never serve stale API responses)
registerRoute(
  ({ url }) => url.pathname.startsWith('/api/'),
  new NetworkOnly()
);

registerRoute(
  ({ url }) => /\/data\/.*\.json$/i.test(url.pathname),
  new CacheFirst({
    cacheName: 'noor-quran-data-v1',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 }),
    ],
  })
);

registerRoute(
  ({ url }) =>
    url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com',
  new CacheFirst({
    cacheName: 'noor-fonts-cache-v1',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 }),
    ],
  })
);

const DAILY_REFS: Array<{ surah: number; ayah: number }> = [
  { surah: 2, ayah: 186 },
  { surah: 2, ayah: 286 },
  { surah: 3, ayah: 139 },
  { surah: 13, ayah: 28 },
  { surah: 14, ayah: 7 },
  { surah: 16, ayah: 97 },
  { surah: 24, ayah: 35 },
  { surah: 29, ayah: 69 },
  { surah: 39, ayah: 53 },
  { surah: 40, ayah: 60 },
  { surah: 55, ayah: 60 },
  { surah: 65, ayah: 3 },
  { surah: 94, ayah: 5 },
  { surah: 93, ayah: 5 },
  { surah: 2, ayah: 152 },
  { surah: 3, ayah: 159 },
  { surah: 8, ayah: 46 },
  { surah: 17, ayah: 80 },
  { surah: 25, ayah: 74 },
  { surah: 42, ayah: 36 },
  { surah: 49, ayah: 13 },
  { surah: 57, ayah: 4 },
  { surah: 64, ayah: 11 },
  { surah: 73, ayah: 8 },
  { surah: 103, ayah: 2 },
  { surah: 3, ayah: 173 },
  { surah: 11, ayah: 88 },
  { surah: 20, ayah: 114 },
  { surah: 33, ayah: 56 },
  { surah: 41, ayah: 34 },
];

async function showDailyLockScreenVerseFromCache() {
  try {
    const res = await fetch('/data/quran-uthmani.json');
    if (!res.ok) return;
    const surahs = (await res.json()) as Array<{
      n: number;
      name: string;
      ayahs: Array<{ i: number; t: string }>;
    }>;
    const now = new Date();
    const startOfYear = new Date(now.getFullYear(), 0, 0);
    const dayOfYear = Math.floor((now.getTime() - startOfYear.getTime()) / (1000 * 60 * 60 * 24));
    const ref = DAILY_REFS[dayOfYear % DAILY_REFS.length];
    const surah = surahs.find((s) => s.n === ref.surah) || surahs[0];
    const ayah = surah.ayahs.find((a) => a.i === ref.ayah) || surah.ayahs[0];
    const cleanText = ayah.t.replace(/^\uFEFF/, '');

    await sw.registration.showNotification(`آية اليوم · ${surah.name} (${ayah.i})`, {
      body: `﴿${cleanText}﴾`,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag: 'noor-daily-lockscreen-ayah',
      dir: 'rtl',
      lang: 'ar',
      requireInteraction: true,
      silent: true,
      data: { section: 'daily-verse' },
    });
  } catch {
    // Offline fallback failed gracefully
  }
}

sw.addEventListener('install', () => {
  void sw.skipWaiting();
});

sw.addEventListener('activate', (event: SWPeriodicSyncEvent) => {
  event.waitUntil(sw.clients.claim());
});

sw.addEventListener('push', (event: SWPushEvent) => {
  let payload: {
    title?: string;
    body?: string;
    tag?: string;
    section?: string;
    silent?: boolean;
    requireInteraction?: boolean;
    renotify?: boolean;
  } = {};

  try {
    if (event.data) {
      payload = event.data.json() as typeof payload;
    }
  } catch {
    payload = { title: 'نور | NOOR', body: event.data?.text() || '' };
  }

  const title = payload.title || 'نور | NOOR';
  const tag = payload.tag || 'noor-alert';
  const options: NotificationOptions & { renotify?: boolean } = {
    body: payload.body || '',
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag,
    dir: 'rtl',
    lang: 'ar',
    silent: payload.silent ?? false,
    requireInteraction: payload.requireInteraction ?? false,
    renotify: payload.renotify ?? tag !== 'noor-daily-lockscreen-ayah',
    data: { section: payload.section || 'home' },
  };

  event.waitUntil(sw.registration.showNotification(title, options));
});

sw.addEventListener('notificationclick', (event: SWNotificationEvent) => {
  event.notification.close();
  const targetSection = event.notification.data?.section || 'home';
  const targetUrl = targetSection === 'home' ? '/' : `/?section=${encodeURIComponent(targetSection)}`;

  event.waitUntil(
    sw.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (clientList) => {
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && client.focus) {
          if (client.navigate) {
            try {
              await client.navigate(targetUrl);
            } catch {
              // ignore navigate restriction
            }
          }
          return client.focus();
        }
      }
      return sw.clients.openWindow(targetUrl);
    })
  );
});

sw.addEventListener('periodicsync', (event: SWPeriodicSyncEvent) => {
  if (event.tag === 'noor-daily-lockscreen-verse') {
    event.waitUntil(showDailyLockScreenVerseFromCache());
  }
});

sw.addEventListener('message', (event: SWExtendableMessageEvent) => {
  const msg = event.data as { type?: string } | null;
  if (!msg) return;
  if (msg.type === 'SKIP_WAITING') {
    void sw.skipWaiting();
  } else if (msg.type === 'SHOW_LOCKSCREEN_AYAH') {
    void showDailyLockScreenVerseFromCache();
  }
});
