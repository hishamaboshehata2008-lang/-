import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdhanAlarmOverlay, type ActiveAdhanAlarm } from '@/src/components/AdhanAlarmOverlay';
import { AppShell } from '@/src/components/AppShell';
import {
  GOOGLE_PROMPT_DISMISSED_KEY,
  GoogleSignInPromptModal,
} from '@/src/components/GoogleSignInPromptModal';
import { SplashScreen } from '@/src/components/SplashScreen';
import { AudioProvider } from '@/src/context/AudioContext';
import { useAuth } from '@/src/context/AuthContext';
import { AccountView } from '@/src/pages/AccountView';
import { AdhkarView } from '@/src/pages/AdhkarView';
import { AudioView } from '@/src/pages/AudioView';
import { DailyVerseView } from '@/src/pages/DailyVerseView';
import { FavoritesView } from '@/src/pages/FavoritesView';
import { HomeView } from '@/src/pages/HomeView';
import { KhatmahView } from '@/src/pages/KhatmahView';
import { PrayerView } from '@/src/pages/PrayerView';
import { QiblaView } from '@/src/pages/QiblaView';
import { QuranView } from '@/src/pages/QuranView';
import { SettingsView } from '@/src/pages/SettingsView';
import { TasbeehView } from '@/src/pages/TasbeehView';
import { TafsirView } from '@/src/pages/TafsirView';
import { WirdView } from '@/src/pages/WirdView';
import {
  addCloudBookmark,
  loadCloudBookmarks,
  loadCloudPreferences,
  removeCloudBookmark,
  saveCloudPreferences,
  upsertUserProfile,
} from '@/src/services/cloudSync';
import {
  playIslamicReminderEndSound,
  playSoftAdhanChime,
  playWelcomeEffect,
  preloadAllIslamicAudio,
  showAppNotification,
  showLockScreenVerseNotification,
  stopAdhanAudio,
} from '@/src/services/notificationService';
import { syncPushPreferences } from '@/src/services/pushService';
import { getDailyVerseForDate } from '@/src/services/quranService';
import { computePrayerTimes, formatHijriDate, PRAYER_LABELS } from '@/src/services/prayerService';
import {
  getTodayDateKey,
  loadAdhkarProgress,
  loadAppSettings,
  loadBookmarks,
  loadKhatmahState,
  loadLastAudio,
  loadLastRead,
  loadPrayerSettings,
  loadTasbeehState,
  loadWirdState,
  saveAdhkarProgress,
  saveAppSettings,
  saveBookmarks,
  saveKhatmahState,
  saveLastRead,
  savePrayerSettings,
  saveTasbeehState,
  saveWirdState,
  type AdhkarDailyProgress,
} from '@/src/services/storage';
import type {
  AppSectionId,
  AppSettings,
  BookmarkItem,
  KhatmahState,
  LastReadPosition,
  PrayerNameKey,
  PrayerSettings,
  TasbeehState,
  WirdState,
}
  from '@/src/types/noor';
  
 import { App as CapacitorApp } from '@capacitor/app';
import { StatusBar } from '@capacitor/status-bar'; 
  

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [activeSection, setActiveSection] = useState<AppSectionId>(() => {
    try {
      const param = new URLSearchParams(window.location.search).get('section') as AppSectionId | null;
      const valid: AppSectionId[] = [
        'home',
        'quran',
        'audio',
        'tafsir',
        'prayer',
        'qibla',
        'adhkar',
        'tasbeeh',
        'wird',
        'khatmah',
        'daily-verse',
        'favorites',
        'account',
        'settings',
      ];
      return param && valid.includes(param) ? param : 'home';
    } catch {
      return 'home';
    }
  });

  const [appSettings, setAppSettings] = useState<AppSettings>(() => loadAppSettings());
  const [prayerSettings, setPrayerSettings] = useState<PrayerSettings>(() => loadPrayerSettings());
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(() => loadBookmarks());
  const [lastRead, setLastRead] = useState<LastReadPosition | null>(() => loadLastRead());
  const [tasbeehState, setTasbeehState] = useState<TasbeehState>(() => loadTasbeehState());
  const [wirdState, setWirdState] = useState<WirdState>(() => loadWirdState());
  const [khatmahState, setKhatmahState] = useState<KhatmahState>(() => loadKhatmahState());
  const [adhkarProgress, setAdhkarProgress] = useState<AdhkarDailyProgress>(() =>
    loadAdhkarProgress()
  );

  const [quranTarget, setQuranTarget] = useState<{ surah: number; ayah: number } | null>(null);
  const [tafsirTarget, setTafsirTarget] = useState<{ surah: number; ayah: number }>({
    surah: 1,
    ayah: 1,
  });
  const [activeAdhanAlarm, setActiveAdhanAlarm] = useState<ActiveAdhanAlarm | null>(null);
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [lastSyncMessage, setLastSyncMessage] = useState<string | null>(null);

  const [googlePromptDismissed, setGooglePromptDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(GOOGLE_PROMPT_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [exitToastVisible, setExitToastVisible] = useState(false);

  const handleDismissGooglePrompt = useCallback(() => {
    setGooglePromptDismissed(true);
    try {
      localStorage.setItem(GOOGLE_PROMPT_DISMISSED_KEY, '1');
    } catch {
      // ignore storage errors
    }
  }, []);

  const { user, authReady } = useAuth();
  const firedAlertsRef = useRef<Set<string>>(new Set());
  const welcomePlayedRef = useRef(false);
  const syncedUidRef = useRef<string | null>(null);
  const initialPullDoneRef = useRef(false);
  const syncTimerRef = useRef<number | null>(null);
  const sectionHistoryRef = useRef<AppSectionId[]>([]);
  const activeSectionRef = useRef<AppSectionId>(activeSection);
  activeSectionRef.current = activeSection;
  const lastBackPressRef = useRef<number>(0);
  const exitToastTimerRef = useRef<number | null>(null);
  const stateRef = useRef({
    appSettings,
    bookmarks,
    lastRead,
    wirdState,
    tasbeehState,
    khatmahState,
  });
  stateRef.current = {
    appSettings,
    bookmarks,
    lastRead,
    wirdState,
    tasbeehState,
    khatmahState,
  };

  const triggerWelcomeOnce = useCallback(() => {
    if (welcomePlayedRef.current || !appSettings.welcomeSoundEnabled) return;
    welcomePlayedRef.current = true;
    void playWelcomeEffect().then((started) => {
      if (!started) {
        welcomePlayedRef.current = false;
      }
    });
  }, [appSettings.welcomeSoundEnabled]);

    useEffect(() => {
    void StatusBar.hide();

    const backListener = CapacitorApp.addListener('backButton', () => {
      if (activeSection !== 'home') {
        setActiveSection('home');
      } else {
        // Stay in the app instead of exiting.
      }
    });

    return () => {
      void backListener.then(listener => listener.remove());
    };
  }, [activeSection]);
  
  // Preload narrator, Adhan, and dhikr completion audio immediately & play welcome
  useEffect(() => {
    preloadAllIslamicAudio();
    if (!appSettings.welcomeSoundEnabled) return;

    const initialTimer = window.setTimeout(() => {
      if (!welcomePlayedRef.current) {
        void playWelcomeEffect().then((started) => {
          if (started) {
            welcomePlayedRef.current = true;
          }
        });
      }
    }, 350);

    const handleFirstGesture = () => {
      if (!welcomePlayedRef.current) {
        welcomePlayedRef.current = true;
        void playWelcomeEffect();
      }
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };

    window.addEventListener('pointerdown', handleFirstGesture, { once: true });
    window.addEventListener('keydown', handleFirstGesture, { once: true });

    return () => {
      window.clearTimeout(initialTimer);
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, [appSettings.welcomeSoundEnabled]);

  // Keep Web Push subscription synced with user's prayer & reminder schedule for closed-app alerts
  useEffect(() => {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      void syncPushPreferences(appSettings, prayerSettings);

      if (appSettings.reminders.lockScreenVerseEnabled) {
        const todayKey = getTodayDateKey();
        const lastUpdatedDate = localStorage.getItem('noor_last_lockscreen_verse_date');
        if (lastUpdatedDate !== todayKey) {
          getDailyVerseForDate(new Date())
            .then((v) =>
              showLockScreenVerseNotification(v.surahName, v.ayahNumber, v.ayahText, true)
            )
            .then((ok) => {
              if (ok) localStorage.setItem('noor_last_lockscreen_verse_date', todayKey);
            })
            .catch(() => {});
        }
      }
    }
  }, [appSettings, prayerSettings]);

  useEffect(() => {
    const root = document.documentElement;
    if (appSettings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [appSettings.theme]);

  useEffect(() => {
    const checkAlerts = () => {
      const now = new Date();
      const dateKey = getTodayDateKey();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

      if (prayerSettings.notificationsEnabled) {
        const computed = computePrayerTimes(prayerSettings, now);
        if (computed) {
          const keys: PrayerNameKey[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
          for (const key of keys) {
            if (!prayerSettings.perPrayerAlerts[key]) continue;
            const pTime = computed.times[key];
            const diffMin = Math.abs(now.getTime() - pTime.getTime()) / 60000;
            const alertId = `prayer:${dateKey}:${key}`;
            if (diffMin < 1 && !firedAlertsRef.current.has(alertId)) {
              firedAlertsRef.current.add(alertId);
              showAppNotification(`حان موعد صلاة ${PRAYER_LABELS[key]}`, prayerSettings.cityName || '');
              if (prayerSettings.prayerMatScanEnabled !== false) {
                setActiveAdhanAlarm({
                  prayerKey: key,
                  prayerLabel: PRAYER_LABELS[key],
                  cityName: prayerSettings.cityName,
                });
                void playSoftAdhanChime(true);
              } else if (prayerSettings.adhanAudioEnabled) {
                void playSoftAdhanChime(false);
              }
            }
          }
        }
      }

      const r = appSettings.reminders;
      const reminderChecks: Array<{ enabled: boolean; time: string; id: string; title: string; body: string }> = [
        { enabled: r.morningAdhkar, time: r.morningTime, id: 'morning', title: 'أذكار الصباح', body: 'حافظ على أذكار الصباح في تطبيق نور.' },
        { enabled: r.eveningAdhkar, time: r.eveningTime, id: 'evening', title: 'أذكار المساء', body: 'وقت أذكار المساء في تطبيق نور.' },
        { enabled: r.dailyWird, time: r.wirdTime, id: 'wird', title: 'الورد اليومي', body: 'لا تنسَ وردك اليومي من القرآن الكريم.' },
        { enabled: r.dailyVerse, time: r.verseTime, id: 'verse', title: 'آية اليوم', body: 'تأمل آية اليوم وتفسيرها في تطبيق نور.' },
      ];

      for (const item of reminderChecks) {
        const alertId = `rem:${dateKey}:${item.id}`;
        if (item.enabled && item.time === hhmm && !firedAlertsRef.current.has(alertId)) {
          firedAlertsRef.current.add(alertId);
          showAppNotification(item.title, item.body);
          void playIslamicReminderEndSound();
        }
      }
    };

    const timer = window.setInterval(checkAlerts, 20000);
    return () => window.clearInterval(timer);
  }, [prayerSettings, appSettings.reminders]);

  const runCloudSync = useCallback(async (targetUser: NonNullable<typeof user>) => {
    if (!targetUser.emailVerified) return;
    setSyncingCloud(true);
    try {
      await upsertUserProfile(targetUser);

      const [cloudPrefs, cloudBookmarks] = await Promise.all([
        loadCloudPreferences(targetUser),
        loadCloudBookmarks(targetUser),
      ]);

      const cur = stateRef.current;
      let mergedSettings = cur.appSettings;
      let mergedLastRead = cur.lastRead;
      let mergedDailyGoal = cur.wirdState.dailyPageGoal;
      let mergedTasbeehTotal = cur.tasbeehState.totalAllTime;
      let mergedKhatmahCompleted = cur.khatmahState.completedCount;

      if (cloudPrefs) {
        if (cloudPrefs.settingsPatch && Object.keys(cloudPrefs.settingsPatch).length > 0) {
          mergedSettings = { ...cur.appSettings, ...cloudPrefs.settingsPatch };
          setAppSettings(mergedSettings);
          saveAppSettings(mergedSettings);
        }
        if (!cur.lastRead && cloudPrefs.lastRead) {
          mergedLastRead = cloudPrefs.lastRead;
          setLastRead(mergedLastRead);
          saveLastRead(mergedLastRead);
        }
        if (typeof cloudPrefs.dailyPageGoal === 'number' && cloudPrefs.dailyPageGoal > 0) {
          mergedDailyGoal = cloudPrefs.dailyPageGoal;
          const nextWird = { ...cur.wirdState, dailyPageGoal: mergedDailyGoal };
          setWirdState(nextWird);
          saveWirdState(nextWird);
        }
        if (
          typeof cloudPrefs.tasbeehTotal === 'number' &&
          cloudPrefs.tasbeehTotal > cur.tasbeehState.totalAllTime
        ) {
          mergedTasbeehTotal = cloudPrefs.tasbeehTotal;
          const nextTasbeeh = { ...cur.tasbeehState, totalAllTime: mergedTasbeehTotal };
          setTasbeehState(nextTasbeeh);
          saveTasbeehState(nextTasbeeh);
        }
        if (
          typeof cloudPrefs.khatmahCompletedCount === 'number' &&
          cloudPrefs.khatmahCompletedCount > cur.khatmahState.completedCount
        ) {
          mergedKhatmahCompleted = cloudPrefs.khatmahCompletedCount;
          const nextKhatmah = {
            ...cur.khatmahState,
            completedCount: mergedKhatmahCompleted,
          };
          setKhatmahState(nextKhatmah);
          saveKhatmahState(nextKhatmah);
        }
      }

      // Merge bookmarks (union by id)
      const byId = new Map<string, BookmarkItem>();
      cloudBookmarks.forEach((b) => byId.set(b.id, b));
      cur.bookmarks.forEach((b) => {
        if (!byId.has(b.id)) byId.set(b.id, b);
      });
      const mergedBookmarks = Array.from(byId.values()).sort((a, b) => b.createdAt - a.createdAt);
      setBookmarks(mergedBookmarks);
      saveBookmarks(mergedBookmarks);

      // Push any local-only bookmarks up to Firestore
      const cloudIds = new Set(cloudBookmarks.map((b) => b.id));
      const localOnly = cur.bookmarks.filter((b) => !cloudIds.has(b.id)).slice(0, 20);
      for (const item of localOnly) {
        await addCloudBookmark(targetUser, item);
      }

      await saveCloudPreferences(targetUser, {
        theme: mergedSettings.theme,
        quranFontSize: mergedSettings.quranFontSize,
        mushafNightMode: mergedSettings.mushafNightMode,
        defaultReciterId: mergedSettings.defaultReciterId,
        dailyPageGoal: mergedDailyGoal,
        lastSurahNumber: mergedLastRead?.surahNumber,
        lastAyahNumber: mergedLastRead?.ayahNumber,
        lastSurahName: mergedLastRead?.surahName,
        lastPage: mergedLastRead?.page,
        tasbeehTotal: mergedTasbeehTotal,
        khatmahCompletedCount: mergedKhatmahCompleted,
      });

      const nowStr = new Date().toLocaleTimeString('ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
      });
      setLastSyncMessage(`تمت المزامنة بنجاح الساعة ${nowStr}`);
    } catch (err) {
      console.error('Cloud sync failed:', err);
      setLastSyncMessage('تعذرت المزامنة حاليًا، تم حفظ بياناتك محليًا.');
    } finally {
      setSyncingCloud(false);
    }
  }, []);

  // One-time initial pull/merge per signed-in user
  useEffect(() => {
    if (!user || !user.emailVerified) {
      syncedUidRef.current = null;
      initialPullDoneRef.current = false;
      setLastSyncMessage(null);
      return;
    }
    if (syncedUidRef.current === user.uid) return;
    syncedUidRef.current = user.uid;
    initialPullDoneRef.current = false;
    void runCloudSync(user).finally(() => {
      initialPullDoneRef.current = true;
    });
  }, [user, runCloudSync]);

  // Debounced cloud preferences push when key fields change (only after initial pull)
  useEffect(() => {
    if (!user || !user.emailVerified || !initialPullDoneRef.current) return;
    if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(() => {
      void saveCloudPreferences(user, {
        theme: appSettings.theme,
        quranFontSize: appSettings.quranFontSize,
        mushafNightMode: appSettings.mushafNightMode,
        defaultReciterId: appSettings.defaultReciterId,
        dailyPageGoal: wirdState.dailyPageGoal,
        lastSurahNumber: lastRead?.surahNumber,
        lastAyahNumber: lastRead?.ayahNumber,
        lastSurahName: lastRead?.surahName,
        lastPage: lastRead?.page,
        tasbeehTotal: tasbeehState.totalAllTime,
        khatmahCompletedCount: khatmahState.completedCount,
      }).catch(() => {});
    }, 1500);
    return () => {
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    };
  }, [
    user,
    appSettings.theme,
    appSettings.quranFontSize,
    appSettings.mushafNightMode,
    appSettings.defaultReciterId,
    wirdState.dailyPageGoal,
    lastRead?.surahNumber,
    lastRead?.ayahNumber,
    lastRead?.surahName,
    lastRead?.page,
    tasbeehState.totalAllTime,
    khatmahState.completedCount,
  ]);

  const handleManualSync = useCallback(async () => {
    if (!user) return;
    await runCloudSync(user);
  }, [user, runCloudSync]);

  // Automatically reconnect & refresh online services (cloud sync + push prefs) when connectivity returns
  useEffect(() => {
    const onReconnected = () => {
      if (user?.emailVerified) {
        void runCloudSync(user);
      }
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        void syncPushPreferences(stateRef.current.appSettings, prayerSettings);
      }
    };
    window.addEventListener('noor:reconnected', onReconnected);
    return () => window.removeEventListener('noor:reconnected', onReconnected);
  }, [user, runCloudSync, prayerSettings]);

  const updateAppSettings = (next: AppSettings) => {
    setAppSettings(next);
    saveAppSettings(next);
  };

  const updatePrayerSettings = (next: PrayerSettings) => {
    setPrayerSettings(next);
    savePrayerSettings(next);
  };

  const handleSaveLastRead = (pos: LastReadPosition) => {
    setLastRead(pos);
    saveLastRead(pos);
  };

  const handleToggleBookmark = (item: BookmarkItem) => {
    const exists = bookmarks.some((b) => b.id === item.id);
    const next = exists ? bookmarks.filter((b) => b.id !== item.id) : [item, ...bookmarks];
    setBookmarks(next);
    saveBookmarks(next);
    if (user?.emailVerified) {
      const op = exists ? removeCloudBookmark(user, item.id) : addCloudBookmark(user, item);
      void op.catch(() => {});
    }
  };

  const handleUpdateTasbeeh = (next: TasbeehState) => {
    setTasbeehState(next);
    saveTasbeehState(next);
  };

  const handleUpdateWird = (next: WirdState) => {
    setWirdState(next);
    saveWirdState(next);
  };

  const handleUpdateKhatmah = (next: KhatmahState) => {
    setKhatmahState(next);
    saveKhatmahState(next);
  };

  const handleIncrementWirdPages = (delta: number) => {
    const nextPages = Math.max(0, wirdState.today.pagesRead + delta);
    const crossedGoal =
      delta > 0 && wirdState.today.pagesRead < wirdState.dailyPageGoal && nextPages >= wirdState.dailyPageGoal;
    if (crossedGoal) {
      void playIslamicReminderEndSound();
    }
    handleUpdateWird({
      ...wirdState,
      today: {
        ...wirdState.today,
        pagesRead: nextPages,
      },
    });
  };

  const handleRecordWirdTasbeeh = (delta: number) => {
    handleUpdateWird({
      ...wirdState,
      today: {
        ...wirdState.today,
        tasbeehCount: wirdState.today.tasbeehCount + delta,
      },
    });
  };

  const handleIncrementDhikr = (categoryId: string, itemId: string, targetCount: number) => {
    const todayKey = getTodayDateKey();
    const baseCounts = adhkarProgress.date === todayKey ? adhkarProgress.counts : {};
    const prevVal = baseCounts[itemId] || 0;
    if (prevVal >= targetCount) return;

    const nextCounts = { ...baseCounts, [itemId]: prevVal + 1 };
    const nextProgress = { date: todayKey, counts: nextCounts };
    setAdhkarProgress(nextProgress);
    saveAdhkarProgress(nextProgress);

    handleUpdateWird({
      ...wirdState,
      today: {
        ...wirdState.today,
        tasbeehCount: wirdState.today.tasbeehCount + 1,
        adhkarMorningDone:
          categoryId === 'morning' ? true : wirdState.today.adhkarMorningDone,
        adhkarEveningDone:
          categoryId === 'evening' ? true : wirdState.today.adhkarEveningDone,
      },
    });
  };

  const handleResetAdhkarCategory = (categoryId: string) => {
    const todayKey = getTodayDateKey();
    const prefixMap: Record<string, string> = {
      morning: 'm-',
      evening: 'e-',
      sleep: 's-',
      wakeup: 'w-',
      'after-prayer': 'p-',
      mosque: 'mq-',
      food: 'f-',
      travel: 'tr-',
      istighfar: 'is-',
      salawat: 'sl-',
      duas: 'du-',
    };
    const prefix = prefixMap[categoryId];
    if (!prefix) return;
    const nextCounts = { ...adhkarProgress.counts };
    Object.keys(nextCounts).forEach((k) => {
      if (k.startsWith(prefix)) delete nextCounts[k];
    });
    const nextProgress = { date: todayKey, counts: nextCounts };
    setAdhkarProgress(nextProgress);
    saveAdhkarProgress(nextProgress);
  };

  const handleArchiveAndResetWirdToday = () => {
    const todayKey = getTodayDateKey();
    const archived = [wirdState.today, ...wirdState.history].slice(0, 90);
    handleUpdateWird({
      ...wirdState,
      today: {
        date: todayKey,
        pagesRead: 0,
        pageGoal: wirdState.dailyPageGoal,
        adhkarMorningDone: false,
        adhkarEveningDone: false,
        tasbeehCount: 0,
      },
      history: archived,
    });
  };

  const handleAfterRestore = () => {
    setAppSettings(loadAppSettings());
    setPrayerSettings(loadPrayerSettings());
    setBookmarks(loadBookmarks());
    setLastRead(loadLastRead());
    setTasbeehState(loadTasbeehState());
    setWirdState(loadWirdState());
    setKhatmahState(loadKhatmahState());
    setAdhkarProgress(loadAdhkarProgress());
  };

  const dailyCompletionPct = useMemo(() => {
    const pagesRatio = Math.min(1, wirdState.today.pagesRead / Math.max(1, wirdState.dailyPageGoal));
    const morningScore = wirdState.today.adhkarMorningDone ? 1 : 0;
    const eveningScore = wirdState.today.adhkarEveningDone ? 1 : 0;
    const tasbeehScore = Math.min(1, wirdState.today.tasbeehCount / 33);
    const total = pagesRatio * 0.4 + morningScore * 0.2 + eveningScore * 0.2 + tasbeehScore * 0.2;
    return Math.round(total * 100);
  }, [wirdState]);

  const showExitToast = useCallback(() => {
    setExitToastVisible(true);
    if (exitToastTimerRef.current !== null) {
      window.clearTimeout(exitToastTimerRef.current);
    }
    exitToastTimerRef.current = window.setTimeout(() => {
      setExitToastVisible(false);
      exitToastTimerRef.current = null;
    }, 2100);
  }, []);

  const navigateToSection = useCallback((sec: AppSectionId, replace = false) => {
    const prev = activeSectionRef.current;
    if (sec === prev) return;
    if (sec === 'home') {
      sectionHistoryRef.current = [];
    } else if (!replace) {
      sectionHistoryRef.current = [...sectionHistoryRef.current.slice(-20), prev];
    }
    setActiveSection(sec);
    try {
      const nextUrl = sec === 'home' ? '/' : `/?section=${encodeURIComponent(sec)}`;
      if (replace) {
        window.history.replaceState({ noorSection: sec }, '', nextUrl);
      } else {
        window.history.pushState({ noorSection: sec }, '', nextUrl);
      }
    } catch {
      // ignore history errors inside restricted WebViews
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Android Hardware / Gesture Back Button + Browser Popstate + Capacitor Native App Plugin
  useEffect(() => {
    const handleBackAction = (fromPopstate: boolean) => {
      // 1. Let open modals/drawers (sections sheet, Google sign-in modal, etc.) close first
      const backEvent = new CustomEvent('noor:android-back', { cancelable: true });
      window.dispatchEvent(backEvent);
      if (backEvent.defaultPrevented) {
        if (fromPopstate) {
          const cur = activeSectionRef.current;
          const url = cur === 'home' ? '/' : `/?section=${encodeURIComponent(cur)}`;
          try {
            window.history.pushState({ noorSection: cur }, '', url);
          } catch {
            // ignore
          }
        }
        return;
      }

      // 2. Navigate back to previous section (or Home) instead of closing the app
      const cur = activeSectionRef.current;
      if (cur !== 'home') {
        const stack = sectionHistoryRef.current;
        const target = stack.length > 0 ? stack.pop()! : 'home';
        sectionHistoryRef.current = stack;
        setActiveSection(target);
        if (!fromPopstate) {
          const url = target === 'home' ? '/' : `/?section=${encodeURIComponent(target)}`;
          try {
            window.history.replaceState({ noorSection: target }, '', url);
          } catch {
            // ignore
          }
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      // 3. On Home screen: require double Back press within 2.2s to exit
      const now = Date.now();
      if (now - lastBackPressRef.current < 2200) {
        const capApp = (
          window as unknown as {
            Capacitor?: { Plugins?: { App?: { exitApp?: () => void } } };
          }
        ).Capacitor?.Plugins?.App;
        if (capApp?.exitApp) {
          capApp.exitApp();
        }
        return;
      }

      lastBackPressRef.current = now;
      showExitToast();
      try {
        window.history.pushState({ noorGuard: true, noorSection: 'home' }, '', '/');
      } catch {
        // ignore
      }
    };

    try {
      const initial = activeSectionRef.current;
      const initUrl = initial === 'home' ? '/' : `/?section=${encodeURIComponent(initial)}`;
      window.history.replaceState({ noorRoot: true, noorSection: initial }, '', initUrl);
      if (initial === 'home') {
        window.history.pushState({ noorGuard: true, noorSection: 'home' }, '', '/');
      }
    } catch {
      // ignore
    }

    const onPopState = () => {
      handleBackAction(true);
    };
    window.addEventListener('popstate', onPopState);

    // Optional native Capacitor @capacitor/app hardware backButton listener
    let removeCapListener: (() => void) | null = null;
    const capApp = (
      window as unknown as {
        Capacitor?: {
          Plugins?: {
            App?: {
              addListener?: (
                event: 'backButton',
                cb: () => void
              ) => Promise<{ remove: () => Promise<void> }>;
            };
          };
        };
      }
    ).Capacitor?.Plugins?.App;

    if (capApp?.addListener) {
      void capApp
        .addListener('backButton', () => {
          handleBackAction(false);
        })
        .then((handle) => {
          removeCapListener = () => {
            void handle.remove();
          };
        })
        .catch(() => {});
    }

    return () => {
      window.removeEventListener('popstate', onPopState);
      if (removeCapListener) removeCapListener();
      if (exitToastTimerRef.current !== null) {
        window.clearTimeout(exitToastTimerRef.current);
      }
    };
  }, [showExitToast]);

  const openInQuran = (surahNumber: number, ayahNumber: number) => {
    setQuranTarget({ surah: surahNumber, ayah: ayahNumber });
    navigateToSection('quran');
  };

  const openInTafsir = (surahNumber: number, ayahNumber: number) => {
    setTafsirTarget({ surah: surahNumber, ayah: ayahNumber });
    navigateToSection('tafsir');
  };

  const hijriDate = useMemo(() => formatHijriDate(new Date()), []);
  const lastAudio = useMemo(() => loadLastAudio(), []);

  return (
    <AudioProvider defaultReciterId={appSettings.defaultReciterId}>
      {showSplash && (
        <SplashScreen
          welcomeSoundEnabled={appSettings.welcomeSoundEnabled}
          onTriggerWelcomeSound={triggerWelcomeOnce}
          onComplete={() => setShowSplash(false)}
        />
      )}

      <AppShell
        activeSection={activeSection}
        onSelectSection={(sec) => navigateToSection(sec)}
        theme={appSettings.theme}
        onToggleTheme={() =>
          updateAppSettings({
            ...appSettings,
            theme: appSettings.theme === 'dark' ? 'light' : 'dark',
          })
        }
        hijriDate={hijriDate}
      >
        {activeSection === 'home' && (
          <HomeView
            onNavigate={(sec) => navigateToSection(sec)}
            onResumeQuran={openInQuran}
            prayerSettings={prayerSettings}
            lastRead={lastRead}
            lastAudio={lastAudio}
            wirdState={wirdState}
            khatmahState={khatmahState}
            dailyCompletionPct={dailyCompletionPct}
          />
        )}

        {activeSection === 'quran' && (
          <QuranView
            initialSurah={quranTarget?.surah}
            initialAyah={quranTarget?.ayah}
            lastRead={lastRead}
            bookmarks={bookmarks}
            quranFontSize={appSettings.quranFontSize}
            mushafNightMode={appSettings.mushafNightMode}
            onChangeFontSize={(size) =>
              updateAppSettings({ ...appSettings, quranFontSize: size })
            }
            onToggleMushafMode={() =>
              updateAppSettings({
                ...appSettings,
                mushafNightMode: !appSettings.mushafNightMode,
              })
            }
            onSaveLastRead={handleSaveLastRead}
            onToggleBookmark={handleToggleBookmark}
            onOpenInTafsir={openInTafsir}
            onIncrementWirdPages={handleIncrementWirdPages}
            defaultReciterId={appSettings.defaultReciterId}
            onClearTarget={() => setQuranTarget(null)}
            onExitToHome={() => {
              setQuranTarget(null);
              navigateToSection('home');
            }}
          />
        )}

        {activeSection === 'audio' && (
          <AudioView
            defaultReciterId={appSettings.defaultReciterId}
            onChangeDefaultReciter={(id) =>
              updateAppSettings({ ...appSettings, defaultReciterId: id })
            }
          />
        )}

        {activeSection === 'tafsir' && (
          <TafsirView
            initialSurah={tafsirTarget.surah}
            initialAyah={tafsirTarget.ayah}
            onOpenInQuran={openInQuran}
          />
        )}

        {activeSection === 'prayer' && (
          <PrayerView
            settings={prayerSettings}
            onUpdateSettings={updatePrayerSettings}
            onOpenQibla={() => navigateToSection('qibla')}
            onTriggerTestAlarm={(prayerKey, prayerLabel) => {
              setActiveAdhanAlarm({
                prayerKey,
                prayerLabel,
                cityName: prayerSettings.cityName,
              });
              void playSoftAdhanChime(true);
            }}
          />
        )}

        {activeSection === 'qibla' && (
          <QiblaView
            prayerSettings={prayerSettings}
            onUpdatePrayerSettings={updatePrayerSettings}
          />
        )}

        {activeSection === 'adhkar' && (
          <AdhkarView
            counts={adhkarProgress.counts}
            onIncrementDhikr={handleIncrementDhikr}
            onResetCategory={handleResetAdhkarCategory}
          />
        )}

        {activeSection === 'tasbeeh' && (
          <TasbeehView
            state={tasbeehState}
            onUpdateState={handleUpdateTasbeeh}
            onRecordWirdTasbeeh={handleRecordWirdTasbeeh}
          />
        )}

        {activeSection === 'wird' && (
          <WirdView
            state={wirdState}
            completionPct={dailyCompletionPct}
            onUpdateState={handleUpdateWird}
            onArchiveAndResetToday={handleArchiveAndResetWirdToday}
          />
        )}

        {activeSection === 'khatmah' && (
          <KhatmahView
            state={khatmahState}
            lastRead={lastRead}
            onUpdateState={handleUpdateKhatmah}
            onAddWirdPages={(pages) => handleIncrementWirdPages(pages)}
            onOpenInQuran={openInQuran}
          />
        )}

        {activeSection === 'daily-verse' && (
          <DailyVerseView
            bookmarks={bookmarks}
            appSettings={appSettings}
            prayerSettings={prayerSettings}
            onUpdateAppSettings={updateAppSettings}
            onToggleBookmark={handleToggleBookmark}
            onOpenInQuran={openInQuran}
            onOpenInTafsir={openInTafsir}
          />
        )}

        {activeSection === 'favorites' && (
          <FavoritesView
            bookmarks={bookmarks}
            onRemoveBookmark={(id) => {
              const next = bookmarks.filter((b) => b.id !== id);
              setBookmarks(next);
              saveBookmarks(next);
              if (user?.emailVerified) {
                void removeCloudBookmark(user, id).catch(() => {});
              }
            }}
            onOpenInQuran={openInQuran}
            onOpenInTafsir={openInTafsir}
          />
        )}

        {activeSection === 'account' && (
          <AccountView
            bookmarksCount={bookmarks.length}
            lastReadLabel={
              lastRead ? `${lastRead.surahName} — آية ${lastRead.ayahNumber}` : null
            }
            khatmahCompletedCount={khatmahState.completedCount}
            syncing={syncingCloud}
            lastSyncMessage={lastSyncMessage}
            onSyncNow={handleManualSync}
          />
        )}

        {activeSection === 'settings' && (
          <SettingsView
            settings={appSettings}
            onUpdateSettings={updateAppSettings}
            onNavigate={(sec) => navigateToSection(sec)}
            onAfterRestore={handleAfterRestore}
          />
        )}
      </AppShell>

      <AdhanAlarmOverlay
        alarm={activeAdhanAlarm}
        onVerifiedStop={() => {
          stopAdhanAudio();
          setActiveAdhanAlarm(null);
        }}
        onSkipOnce={() => {
          stopAdhanAudio();
          setActiveAdhanAlarm(null);
        }}
        onDisableAndStop={() => {
          stopAdhanAudio();
          setActiveAdhanAlarm(null);
          updatePrayerSettings({
            ...prayerSettings,
            prayerMatScanEnabled: false,
          });
        }}
      />

      <GoogleSignInPromptModal
        open={!showSplash && authReady && !user && !googlePromptDismissed}
        onDismiss={handleDismissGooglePrompt}
      />

      {exitToastVisible && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-8 left-1/2 -translate-x-1/2 z-[95] rounded-xl border border-[#C9A760]/35 bg-[#101614]/95 px-5 py-2.5 text-xs font-bold text-[#F2E8D0] shadow-xl backdrop-blur-md whitespace-nowrap"
        >
          اضغط رجوع مرة أخرى للخروج من التطبيق
        </div>
      )}
    </AudioProvider>
  );
}
