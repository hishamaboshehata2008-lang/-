import React, { useEffect, useState } from 'react';
import { Bell, BellOff, Camera, Compass, Loader2, MapPin, Square, Volume2 } from 'lucide-react';
import { IslamicArchCrest, IslamicCornerFiligree } from '@/src/components/IslamicOrnaments';
import {
  playSoftAdhanChime,
  requestBrowserNotificationPermission,
  stopAdhanAudio,
  subscribeAdhanPlaying,
} from '@/src/services/notificationService';
import {
  CALCULATION_METHODS,
  computePrayerTimes,
  formatCountdown,
  formatGregorianDate,
  formatHijriDate,
  formatPrayerClock,
  MAJOR_CITIES,
  PRAYER_LABELS,
  requestDeviceGeolocation,
} from '@/src/services/prayerService';
import type { AsrMadhabId, CalculationMethodId, PrayerNameKey, PrayerSettings } from '@/src/types/noor';

interface PrayerViewProps {
  settings: PrayerSettings;
  onUpdateSettings: (next: PrayerSettings) => void;
  onOpenQibla: () => void;
  onTriggerTestAlarm: (prayerKey: PrayerNameKey, prayerLabel: string) => void;
}

export const PrayerView: React.FC<PrayerViewProps> = ({
  settings,
  onUpdateSettings,
  onOpenQibla,
  onTriggerTestAlarm,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const [notifStatus, setNotifStatus] = useState<string | null>(null);
  const [adhanPlaying, setAdhanPlaying] = useState(false);

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000);
    const unsubAdhan = subscribeAdhanPlaying(setAdhanPlaying);
    return () => {
      window.clearInterval(t);
      unsubAdhan();
    };
  }, []);

  const computed = computePrayerTimes(settings, now);
  const prayerKeys: PrayerNameKey[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];

  const handleLocateGPS = async () => {
    setLocating(true);
    setLocError(null);
    try {
      const coords = await requestDeviceGeolocation();
      onUpdateSettings({
        ...settings,
        latitude: coords.latitude,
        longitude: coords.longitude,
        cityName: `موقعك (${coords.latitude.toFixed(2)}°, ${coords.longitude.toFixed(2)}°)`,
        locationSource: 'gps',
      });
    } catch (err) {
      setLocError(err instanceof Error ? err.message : 'تعذر تحديد الموقع');
    } finally {
      setLocating(false);
    }
  };

  const handleSelectCity = (cityName: string) => {
    const city = MAJOR_CITIES.find((c) => c.name === cityName);
    if (!city) return;
    setLocError(null);
    onUpdateSettings({
      ...settings,
      latitude: city.latitude,
      longitude: city.longitude,
      cityName: `${city.name}، ${city.country}`,
      locationSource: 'manual',
      method: city.recommendedMethod,
    });
  };

  const handleToggleNotifications = async () => {
    if (!settings.notificationsEnabled) {
      const perm = await requestBrowserNotificationPermission();
      if (perm === 'granted') {
        setNotifStatus('تم تفعيل تنبيهات مواقيت الصلاة في الخلفية حتى عند الخروج من التطبيق.');
        onUpdateSettings({ ...settings, notificationsEnabled: true });
      } else if (perm === 'unsupported') {
        setNotifStatus('هذا المتصفح لا يدعم إشعارات النظام.');
      } else {
        setNotifStatus('لم يتم منح إذن الإشعارات من المتصفح.');
      }
    } else {
      onUpdateSettings({ ...settings, notificationsEnabled: false });
      setNotifStatus(null);
    }
  };

  return (
    <div className="space-y-8 animate-noor-in">
      <section className="rounded-3xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-white dark:bg-[#141D19] p-6 sm:p-7 space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-lg font-bold text-[#19382C] dark:text-[#DCEBE4]">
              مواقيت الصلاة الدقيقة
            </h1>
            <p className="mt-1 text-xs text-[#526D61] dark:text-[#96ACA1]">
              {formatHijriDate(now)} · {formatGregorianDate(now)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={locating}
              onClick={() => void handleLocateGPS()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#2F6F58] dark:bg-[#3B8067] px-5 py-2 text-xs font-bold text-white hover:bg-[#398268] dark:hover:bg-[#469176] disabled:opacity-60 transition"
            >
              {locating ? <Loader2 className="h-4 w-4 animate-spin" /> : <MapPin className="h-4 w-4" />}
              <span>تحديد موقعي الجغرافي (GPS)</span>
            </button>

            <button
              type="button"
              onClick={onOpenQibla}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#2F6F58]/22 dark:border-[#5E9E85]/22 px-5 py-2 text-xs font-bold text-[#19382C] dark:text-[#DCEBE4] hover:bg-[#2F6F58]/8 dark:hover:bg-[#1B2621]"
            >
              <Compass className="h-4 w-4 text-[#2F6F58] dark:text-[#78B89F]" />
              <span>بوصلة القبلة</span>
            </button>
          </div>
        </div>

        {locError && (
          <div className="rounded-xl border border-amber-500/25 bg-amber-950/15 px-4 py-3 text-xs text-amber-200">
            {locError}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
          <div>
            <label htmlFor="prayer-city" className="mb-1.5 block text-xs font-semibold text-[#526D61] dark:text-[#96ACA1]">
              أو اختر المدينة يدويًا
            </label>
            <select
              id="prayer-city"
              value={MAJOR_CITIES.find((c) => settings.cityName?.startsWith(c.name))?.name || ''}
              onChange={(e) => handleSelectCity(e.target.value)}
              className="h-11 w-full rounded-xl border border-[#2F6F58]/16 dark:border-[#5E9E85]/18 bg-[#F1F5F0] dark:bg-[#0F1613] px-3.5 text-xs font-semibold text-[#16231D] dark:text-[#EBF2EE] focus:border-[#2F6F58] dark:focus:border-[#5E9E85] focus:outline-none"
            >
              <option value="">-- اختر مدينة --</option>
              {MAJOR_CITIES.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name} ({c.country})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="prayer-method" className="mb-1.5 block text-xs font-semibold text-[#526D61] dark:text-[#96ACA1]">
              طريقة الحساب
            </label>
            <select
              id="prayer-method"
              value={settings.method}
              onChange={(e) =>
                onUpdateSettings({ ...settings, method: e.target.value as CalculationMethodId })
              }
              className="h-11 w-full rounded-xl border border-[#2F6F58]/16 dark:border-[#5E9E85]/18 bg-[#F1F5F0] dark:bg-[#0F1613] px-3.5 text-xs font-semibold text-[#16231D] dark:text-[#EBF2EE] focus:border-[#2F6F58] dark:focus:border-[#5E9E85] focus:outline-none"
            >
              {CALCULATION_METHODS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="prayer-madhab" className="mb-1.5 block text-xs font-semibold text-[#526D61] dark:text-[#96ACA1]">
              مذهب صلاة العصر
            </label>
            <select
              id="prayer-madhab"
              value={settings.madhab}
              onChange={(e) =>
                onUpdateSettings({ ...settings, madhab: e.target.value as AsrMadhabId })
              }
              className="h-11 w-full rounded-xl border border-[#2F6F58]/16 dark:border-[#5E9E85]/18 bg-[#F1F5F0] dark:bg-[#0F1613] px-3.5 text-xs font-semibold text-[#16231D] dark:text-[#EBF2EE] focus:border-[#2F6F58] dark:focus:border-[#5E9E85] focus:outline-none"
            >
              <option value="Shafi">الجمهور (الشافعي والمالكي والحنبلي)</option>
              <option value="Hanafi">المذهب الحنفي</option>
            </select>
          </div>
        </div>
      </section>

      {!computed ? (
        <div className="rounded-3xl border border-[#2F6F58]/16 dark:border-[#5E9E85]/18 bg-white dark:bg-[#141D19] p-10 text-center space-y-3">
          <MapPin className="mx-auto h-10 w-10 text-[#2F6F58] dark:text-[#78B89F]" />
          <h2 className="text-base font-bold text-[#19382C] dark:text-[#DCEBE4]">
            لم يتم تحديد الموقع الجغرافي بعد
          </h2>
          <p className="mx-auto max-w-md text-xs leading-relaxed text-[#526D61] dark:text-[#96ACA1]">
            حرصًا على الدقة، لا يعرض تطبيق نور مواقيت افتراضية. اضغط على «تحديد موقعي الجغرافي» أعلاه أو اختر مدينتك من القائمة لحساب مواقيت الصلاة الحقيقية.
          </p>
        </div>
      ) : (
        <>
          <section className="relative overflow-hidden rounded-3xl border border-[#5E9E85]/22 bg-gradient-to-l from-[#17241E] to-[#101614] p-7 sm:p-8 text-[#EBF2EE] shadow-md islamic-lattice">
            <IslamicCornerFiligree position="tr" className="text-[#78B89F]/28" />
            <IslamicCornerFiligree position="tl" className="text-[#78B89F]/28" />
            <IslamicArchCrest className="mb-3 text-[#78B89F]/35" />
            <div className="relative flex flex-wrap items-center justify-between gap-6">
              <div>
                <div className="text-xs text-[#78B89F]">{settings.cityName}</div>
                <div className="mt-1.5 font-display text-3xl font-bold text-[#DCEBE4]">
                  الصلاة القادمة: {PRAYER_LABELS[computed.nextPrayer]}
                </div>
                <div className="mt-1.5 text-sm text-[#B7C9C0] tabular-nums">
                  موعد الأذان: {formatPrayerClock(computed.nextPrayerTime)}
                </div>
              </div>

              <div className="rounded-2xl border border-[#5E9E85]/22 bg-[#0C110F]/65 px-7 py-5 text-center">
                <div className="text-xs text-[#96ACA1]">الوقت المتبقي</div>
                <div dir="ltr" className="mt-1.5 font-mono text-2xl font-bold text-[#78B89F] tabular-nums">
                  {formatCountdown(computed.nextPrayerTime, now)}
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-white dark:bg-[#141D19] divide-y divide-[#2F6F58]/10 dark:divide-[#5E9E85]/12 overflow-hidden">
            {prayerKeys.map((key) => {
              const isNext = computed.nextPrayer === key;
              const alertOn = settings.perPrayerAlerts[key];

              return (
                <div
                  key={key}
                  className={`flex items-center justify-between gap-4 px-6 py-4.5 ${
                    isNext ? 'bg-[#2F6F58]/8 dark:bg-[#3B8067]/14' : ''
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-base font-bold text-[#16231D] dark:text-[#EBF2EE]">
                      {PRAYER_LABELS[key]}
                    </span>
                    {isNext && (
                      <span className="text-xs font-bold text-[#2F6F58] dark:text-[#78B89F]">
                        · القادمة
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-4">
                    <span className="text-base font-bold text-[#19382C] dark:text-[#DCEBE4] tabular-nums">
                      {formatPrayerClock(computed.times[key])}
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          ...settings,
                          perPrayerAlerts: {
                            ...settings.perPrayerAlerts,
                            [key]: !alertOn,
                          },
                        })
                      }
                      aria-label={`تنبيه صلاة ${PRAYER_LABELS[key]}`}
                      className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border transition-colors ${
                        alertOn
                          ? 'border-[#2F6F58]/30 dark:border-[#5E9E85]/35 bg-[#2F6F58]/10 dark:bg-[#3B8067]/18 text-[#2F6F58] dark:text-[#78B89F]'
                          : 'border-transparent text-[#6A8377] hover:bg-black/5 dark:hover:bg-white/5'
                      }`}
                    >
                      {alertOn ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              );
            })}
          </section>

          <section className="rounded-3xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-white dark:bg-[#141D19] p-6 sm:p-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-[#16231D] dark:text-[#EBF2EE]">
                  التنبيهات وصوت الأذان الحقيقي
                </h3>
                <p className="mt-1 text-xs text-[#526D61] dark:text-[#96ACA1]">
                  تنبيهات مواقيت الصلاة تصلك حتى عند الخروج من التطبيق، مع إمكانية تشغيل صوت الأذان المسجل.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleToggleNotifications()}
                  className={`min-h-[44px] rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                    settings.notificationsEnabled
                      ? 'bg-[#2F6F58] dark:bg-[#3B8067] text-white'
                      : 'border border-[#2F6F58]/24 dark:border-[#5E9E85]/24 text-[#19382C] dark:text-[#DCEBE4]'
                  }`}
                >
                  {settings.notificationsEnabled ? 'التنبيهات مفعّلة' : 'تفعيل تنبيهات الصلاة'}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      ...settings,
                      adhanAudioEnabled: !settings.adhanAudioEnabled,
                    })
                  }
                  className={`min-h-[44px] rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                    settings.adhanAudioEnabled
                      ? 'bg-[#2F6F58]/12 dark:bg-[#3B8067]/22 border border-[#2F6F58]/35 dark:border-[#5E9E85]/40 text-[#19382C] dark:text-[#DCEBE4]'
                      : 'border border-[#2F6F58]/22 dark:border-[#5E9E85]/22 text-[#526D61] dark:text-[#96ACA1]'
                  }`}
                >
                  {settings.adhanAudioEnabled ? 'صوت الأذان مفعّل' : 'تفعيل صوت الأذان'}
                </button>

                <button
                  type="button"
                  onClick={() => (adhanPlaying ? stopAdhanAudio() : void playSoftAdhanChime(false))}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#2F6F58]/22 dark:border-[#5E9E85]/25 px-4 py-2 text-xs font-semibold text-[#2F6F58] dark:text-[#78B89F] hover:bg-[#2F6F58]/10 dark:hover:bg-[#3B8067]/18"
                >
                  {adhanPlaying ? <Square className="h-3.5 w-3.5 fill-current" /> : <Volume2 className="h-4 w-4" />}
                  <span>{adhanPlaying ? 'إيقاف الأذان' : 'سماع صوت الأذان'}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onTriggerTestAlarm(
                      computed.nextPrayer,
                      PRAYER_LABELS[computed.nextPrayer]
                    )
                  }
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#2F6F58]/24 dark:border-[#5E9E85]/28 bg-[#2F6F58]/8 dark:bg-[#3B8067]/16 px-4 py-2 text-xs font-bold text-[#19382C] dark:text-[#DCEBE4] hover:bg-[#2F6F58]/14 transition"
                >
                  <Camera className="h-4 w-4 text-[#2F6F58] dark:text-[#78B89F]" />
                  <span>تجربة ماسح السجادة</span>
                </button>
              </div>
            </div>

            {/* Prayer-Mat Scan Option Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#2F6F58]/16 dark:border-[#5E9E85]/18 bg-[#F4F7F2] dark:bg-[#0F1613] p-4 sm:p-5">
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2F6F58]/12 dark:bg-[#3B8067]/22 text-[#2F6F58] dark:text-[#78B89F]">
                  <Camera className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#19382C] dark:text-[#DCEBE4]">
                    مسح سجادة الصلاة لإيقاف الأذان
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#526D61] dark:text-[#96ACA1]">
                    {settings.prayerMatScanEnabled !== false
                      ? 'مفعّل: يظل الأذان يعمل وقت الصلاة حتى تصوّر سجادة الصلاة (مع زر إيقاف فوري إذا كنت مشغولًا).'
                      : 'مغلق حاليًا: يصلك تنبيه الأذان العادي فقط دون فتح ماسح الكاميرا.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={settings.prayerMatScanEnabled !== false}
                aria-label="تفعيل أو تعطيل مسح سجادة الصلاة عند الأذان"
                onClick={() =>
                  onUpdateSettings({
                    ...settings,
                    prayerMatScanEnabled: settings.prayerMatScanEnabled === false,
                  })
                }
                className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full border transition-colors ${
                  settings.prayerMatScanEnabled !== false
                    ? 'border-[#2F6F58] bg-[#2F6F58] dark:border-[#5E9E85] dark:bg-[#3B8067]'
                    : 'border-[#2F6F58]/25 bg-[#DCE3DA] dark:border-[#5E9E85]/25 dark:bg-[#1B2420]'
                }`}
              >
                <span
                  className={`inline-block h-6 w-6 rounded-full bg-white shadow transition-transform ${
                    settings.prayerMatScanEnabled !== false
                      ? '-translate-x-1'
                      : '-translate-x-7'
                  }`}
                />
              </button>
            </div>

            {notifStatus && (
              <p className="text-xs text-[#2F6F58] dark:text-[#78B89F]">{notifStatus}</p>
            )}
          </section>
        </>
      )}
    </div>
  );
};
