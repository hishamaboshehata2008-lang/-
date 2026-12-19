import { resolveApiUrl } from '@/src/services/apiBase';
import type { AppSettings, PrayerSettings } from '@/src/types/noor';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export async function getOrCreatePushSubscription(): Promise<PushSubscription | null> {
  if (!isWebPushSupported()) return null;
  if (Notification.permission !== 'granted') return null;

  try {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const keyRes = await fetch(resolveApiUrl('/api/push/vapid-public-key'));
      if (!keyRes.ok) return null;
      const { publicKey } = (await keyRes.json()) as { publicKey?: string };
      if (!publicKey) return null;

      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
    }
    return sub;
  } catch {
    return null;
  }
}

export async function syncPushPreferences(
  appSettings: AppSettings,
  prayerSettings: PrayerSettings
): Promise<boolean> {
  if (!isWebPushSupported() || Notification.permission !== 'granted') return false;

  try {
    const reg = await navigator.serviceWorker.ready;
    // Register Periodic Background Sync where supported (Android Chrome PWA)
    const periodicReg = reg as ServiceWorkerRegistration & {
      periodicSync?: { register: (tag: string, options?: { minInterval: number }) => Promise<void> };
    };
    if (periodicReg.periodicSync && appSettings.reminders.lockScreenVerseEnabled) {
      try {
        await periodicReg.periodicSync.register('noor-daily-lockscreen-verse', {
          minInterval: 12 * 60 * 60 * 1000,
        });
      } catch {
        // Periodic sync requires installed PWA & permission
      }
    }

    const sub = await getOrCreatePushSubscription();
    if (!sub) return false;

    const res = await fetch(resolveApiUrl('/api/push/subscribe'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscription: sub.toJSON(),
        timezoneOffsetMinutes: new Date().getTimezoneOffset(),
        prayerSettings: {
          latitude: prayerSettings.latitude,
          longitude: prayerSettings.longitude,
          cityName: prayerSettings.cityName,
          method: prayerSettings.method,
          madhab: prayerSettings.madhab,
          notificationsEnabled: prayerSettings.notificationsEnabled,
          perPrayerAlerts: prayerSettings.perPrayerAlerts,
        },
        reminders: appSettings.reminders,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function sendTestLockScreenVersePush(
  appSettings: AppSettings,
  prayerSettings: PrayerSettings
): Promise<boolean> {
  const synced = await syncPushPreferences(appSettings, prayerSettings);
  if (!synced) return false;
  const sub = await getOrCreatePushSubscription();
  if (!sub) return false;

  const res = await fetch(resolveApiUrl('/api/push/test-lockscreen-verse'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ endpoint: sub.endpoint }),
  });
  return res.ok;
}

export async function sendTestBackgroundAlert(
  appSettings: AppSettings,
  prayerSettings: PrayerSettings
): Promise<boolean> {
  const synced = await syncPushPreferences(appSettings, prayerSettings);
  if (!synced) return false;
  const sub = await getOrCreatePushSubscription();
  if (!sub) return false;

  const res = await fetch(resolveApiUrl('/api/push/test-alert'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ endpoint: sub.endpoint }),
  });
  return res.ok;
}
