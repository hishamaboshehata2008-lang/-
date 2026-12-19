import { useCallback, useEffect, useRef, useState } from 'react';
import { hasBackendApi, resolveApiUrl } from '@/src/services/apiBase';

async function pingBackend(timeoutMs = 4500): Promise<boolean> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return false;
  }
  // Inside a standalone Android APK without a configured Backend URL,
  // trust the device network status instead of failing on a missing `/api/health` route.
  if (!hasBackendApi()) {
    return true;
  }
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(resolveApiUrl('/api/health'), {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    const ct = res.headers.get('content-type') || '';
    // Static SPA fallback returns 200 text/html — don't mistake that for a healthy backend,
    // just trust navigator.onLine so APK builds still work Online with direct HTTPS sources.
    if (ct.includes('text/html')) {
      return typeof navigator !== 'undefined' ? navigator.onLine : true;
    }
    return res.ok;
  } catch {
    return false;
  } finally {
    window.clearTimeout(timer);
  }
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const wasOfflineRef = useRef(false);

  const checkConnection = useCallback(async () => {
    const reachable = await pingBackend();
    setIsOnline((prev) => {
      if (!prev && reachable) {
        wasOfflineRef.current = false;
        window.dispatchEvent(new CustomEvent('noor:reconnected'));
      } else if (prev && !reachable) {
        wasOfflineRef.current = true;
      }
      return reachable;
    });
    return reachable;
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      void checkConnection();
    };
    const handleOffline = () => {
      wasOfflineRef.current = true;
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const interval = window.setInterval(() => {
      if (wasOfflineRef.current || (typeof navigator !== 'undefined' && !navigator.onLine)) {
        void checkConnection();
      }
    }, 12000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.clearInterval(interval);
    };
  }, [checkConnection]);

  return isOnline;
}

export async function verifyOnlineConnectivity(): Promise<boolean> {
  return pingBackend(3500);
}
