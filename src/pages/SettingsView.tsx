import React, { useRef, useState } from 'react';
import {
  Bell,
  Download,
  HardDrive,
  Info,
  Moon,
  ShieldCheck,
  Sun,
  Upload,
  Volume2,
} from 'lucide-react';
import { PWAInstallButton } from '@/src/components/PWAInstallButton';
import { useAudioPlayer } from '@/src/context/AudioContext';
import { RECITERS } from '@/src/data/reciters';
import { playWelcomeEffect, requestBrowserNotificationPermission } from '@/src/services/notificationService';
import { sendTestBackgroundAlert } from '@/src/services/pushService';
import { toArabicDigits } from '@/src/services/quranService';
import { exportNoorBackup, importNoorBackup, loadPrayerSettings } from '@/src/services/storage';
import type { AppSectionId, AppSettings } from '@/src/types/noor';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  onNavigate: (section: AppSectionId) => void;
  onAfterRestore: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  onNavigate,
  onAfterRestore,
}) => {
  const { downloads } = useAudioPlayer();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [notifMsg, setNotifMsg] = useState<string | null>(null);

  const handleExportBackup = () => {
    const payload = exportNoorBackup();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `noor-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMsg('تم تنزيل ملف النسخة الاحتياطية بنجاح.');
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const ok = importNoorBackup(parsed);
      if (ok) {
        onAfterRestore();
        setBackupMsg('تمت استعادة البيانات والنسخة الاحتياطية بنجاح.');
      } else {
        setBackupMsg('ملف النسخة الاحتياطية غير صالح.');
      }
    } catch {
      setBackupMsg('تعذر قراءة الملف المختار.');
    } finally {
      e.target.value = '';
    }
  };

  const handleReminderToggle = async (
    key: 'morningAdhkar' | 'eveningAdhkar' | 'dailyWird' | 'dailyVerse' | 'lockScreenVerseEnabled'
  ) => {
    const nextVal = !settings.reminders[key];
    if (nextVal) {
      const perm = await requestBrowserNotificationPermission();
      if (perm !== 'granted') {
        setNotifMsg('يرجى السماح بإذن الإشعارات في المتصفح لتفعيل التذكيرات حتى عند إغلاق التطبيق.');
      } else {
        setNotifMsg('تم تفعيل الإشعارات الفورية في الخلفية (Web Push) لتصلك حتى عند الخروج من التطبيق.');
      }
    }
    onUpdateSettings({
      ...settings,
      reminders: {
        ...settings.reminders,
        [key]: nextVal,
      },
    });
  };

  const handleTestBackgroundPush = async () => {
    const perm = await requestBrowserNotificationPermission();
    if (perm !== 'granted') {
      setNotifMsg('يرجى منح إذن الإشعارات أولًا لاختبار تنبيهات الخلفية.');
      return;
    }
    const ok = await sendTestBackgroundAlert(settings, loadPrayerSettings());
    setNotifMsg(
      ok
        ? 'تم إرسال إشعار تجريبي عبر خادم التنبيهات في الخلفية بنجاح.'
        : 'تم منح الإذن؛ تأكد من تثبيت التطبيق على الجهاز لاستقبال إشعارات الخلفية.'
    );
  };

  return (
    <div className="space-y-7 animate-noor-in">
      <section className="rounded-2xl border border-[#2F6F58]/16 dark:border-[#5E9E85]/18 bg-white dark:bg-[#141D19] p-6 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-bold text-[#19382C] dark:text-[#DCEBE4]">الإعدادات العامة</h1>
            <p className="mt-0.5 text-xs text-[#526D61] dark:text-[#96ACA1]">المظهر، الخط، الصوت الترحيبي، القارئ، والنسخ الاحتياطي</p>
          </div>
          <PWAInstallButton />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
          <div className="flex items-center justify-between rounded-xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-[#F1F5F0] dark:bg-[#0F1613] p-5">
            <div>
              <div className="text-sm font-bold text-[#16231D] dark:text-[#EBF2EE]">المظهر</div>
              <div className="mt-0.5 text-xs text-[#526D61] dark:text-[#96ACA1]">
                {settings.theme === 'dark' ? 'الوضع الليلي الهادئ' : 'الوضع النهاري'}
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  ...settings,
                  theme: settings.theme === 'dark' ? 'light' : 'dark',
                })
              }
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#2F6F58] dark:bg-[#3B8067] px-4 py-2 text-xs font-bold text-white hover:bg-[#398268] dark:hover:bg-[#469176] transition-colors"
            >
              {settings.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              <span>تبديل</span>
            </button>
          </div>

          <div className="rounded-xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-[#F1F5F0] dark:bg-[#0F1613] p-5 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold text-[#16231D] dark:text-[#EBF2EE]">
              <span>حجم خط المصحف</span>
              <span className="text-[#2F6F58] dark:text-[#78B89F] tabular-nums">
                {toArabicDigits(settings.quranFontSize)} px
              </span>
            </div>
            <input
              type="range"
              min={20}
              max={44}
              step={2}
              value={settings.quranFontSize}
              onChange={(e) =>
                onUpdateSettings({ ...settings, quranFontSize: Number(e.target.value) })
              }
              className="w-full accent-[#4D9A7D]"
            />
          </div>
        </div>

        {/* Welcome Sound Setting */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-[#F1F5F0] dark:bg-[#0F1613] p-5">
          <div>
            <div className="text-sm font-bold text-[#16231D] dark:text-[#EBF2EE]">الصوت الترحيبي عند فتح التطبيق</div>
            <div className="mt-0.5 text-xs text-[#526D61] dark:text-[#96ACA1]">
              صوت روائي عربي دافئ يرحب بك بعبارة «مرحبًا بك في تطبيقنا نور» عند تشغيل التطبيق.
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void playWelcomeEffect()}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#2F6F58]/24 dark:border-[#5E9E85]/26 px-3.5 py-2 text-xs font-semibold text-[#19382C] dark:text-[#DCEBE4] hover:bg-[#2F6F58]/10 dark:hover:bg-[#5E9E85]/12 transition-colors"
            >
              <Volume2 className="h-4 w-4 text-[#2F6F58] dark:text-[#78B89F]" />
              <span>تجربة الصوت</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  ...settings,
                  welcomeSoundEnabled: !settings.welcomeSoundEnabled,
                })
              }
              className={`min-h-[42px] rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                settings.welcomeSoundEnabled
                  ? 'bg-[#2F6F58] dark:bg-[#3B8067] text-white'
                  : 'border border-[#2F6F58]/22 dark:border-[#5E9E85]/24 text-[#526D61] dark:text-[#96ACA1]'
              }`}
            >
              {settings.welcomeSoundEnabled ? 'مفعّل' : 'متوقف'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label htmlFor="default-reciter" className="mb-2 block text-xs font-semibold text-[#526D61] dark:text-[#96ACA1]">
              القارئ الافتراضي للتلاوة
            </label>
            <select
              id="default-reciter"
              value={settings.defaultReciterId}
              onChange={(e) =>
                onUpdateSettings({ ...settings, defaultReciterId: e.target.value })
              }
              className="h-11 w-full rounded-xl border border-[#2F6F58]/22 dark:border-[#5E9E85]/24 bg-[#F1F5F0] dark:bg-[#0F1613] px-3.5 text-sm font-semibold text-[#16231D] dark:text-[#EBF2EE] focus:border-[#2F6F58] dark:focus:border-[#78B89F] focus:outline-none"
            >
              {RECITERS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end gap-3">
            <button
              type="button"
              onClick={() => onNavigate('prayer')}
              className="min-h-[44px] flex-1 rounded-xl border border-[#2F6F58]/24 dark:border-[#5E9E85]/26 px-4 py-2 text-xs font-bold text-[#19382C] dark:text-[#DCEBE4] hover:bg-[#2F6F58]/10 dark:hover:bg-[#5E9E85]/12 transition-colors"
            >
              إعدادات الموقع وحساب الصلاة
            </button>
            <button
              type="button"
              onClick={() => onNavigate('audio')}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#2F6F58]/24 dark:border-[#5E9E85]/26 px-4 py-2 text-xs font-bold text-[#19382C] dark:text-[#DCEBE4] hover:bg-[#2F6F58]/10 dark:hover:bg-[#5E9E85]/12 transition-colors"
            >
              <HardDrive className="h-4 w-4 text-[#2F6F58] dark:text-[#78B89F]" />
              <span>التنزيلات ({toArabicDigits(downloads.length)})</span>
            </button>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-[#2F6F58]/16 dark:border-[#5E9E85]/18 bg-white dark:bg-[#141D19] p-6 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Bell className="h-4 w-4 text-[#2F6F58] dark:text-[#78B89F]" />
            <h2 className="text-base font-bold text-[#19382C] dark:text-[#DCEBE4]">
              التذكيرات اليومية وإشعارات الخلفية
            </h2>
          </div>

          <button
            type="button"
            onClick={() => void handleTestBackgroundPush()}
            className="min-h-[40px] rounded-xl border border-[#2F6F58]/24 dark:border-[#5E9E85]/26 px-4 py-1.5 text-xs font-bold text-[#19382C] dark:text-[#DCEBE4] hover:bg-[#2F6F58]/10 dark:hover:bg-[#5E9E85]/12 transition-colors"
          >
            اختبار إشعار الخلفية
          </button>
        </div>

        <p className="text-xs leading-relaxed text-[#526D61] dark:text-[#96ACA1]">
          تصلك إشعارات مواقيت الصلاة والورد اليومي وآية شاشة القفل عبر خادم التنبيهات (Web Push) حتى عند إغلاق التطبيق بعد منح إذن الإشعارات وتثبيت التطبيق.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {(
            [
              { key: 'dailyWird', timeKey: 'wirdTime', label: 'تذكير الورد اليومي' },
              { key: 'lockScreenVerseEnabled', timeKey: 'lockScreenVerseTime', label: 'آية شاشة القفل المتجددة يوميًا' },
              { key: 'morningAdhkar', timeKey: 'morningTime', label: 'تذكير أذكار الصباح' },
              { key: 'eveningAdhkar', timeKey: 'eveningTime', label: 'تذكير أذكار المساء' },
              { key: 'dailyVerse', timeKey: 'verseTime', label: 'تذكير آية اليوم' },
            ] as const
          ).map((row) => (
            <div
              key={row.key}
              className="flex items-center justify-between gap-3 rounded-xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-[#F1F5F0] dark:bg-[#0F1613] p-4"
            >
              <div>
                <div className="text-xs font-bold text-[#16231D] dark:text-[#EBF2EE]">{row.label}</div>
                <input
                  type="time"
                  value={settings.reminders[row.timeKey] || '06:00'}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      reminders: { ...settings.reminders, [row.timeKey]: e.target.value },
                    })
                  }
                  className="mt-1.5 rounded-lg border border-[#2F6F58]/18 dark:border-[#5E9E85]/20 bg-white/70 dark:bg-[#141D19] px-2.5 py-1 text-xs tabular-nums text-[#16231D] dark:text-[#EBF2EE]"
                />
              </div>

              <button
                type="button"
                onClick={() => void handleReminderToggle(row.key)}
                className={`min-h-[40px] rounded-xl px-4 py-1.5 text-xs font-bold transition-colors ${
                  settings.reminders[row.key]
                    ? 'bg-[#2F6F58] dark:bg-[#3B8067] text-white'
                    : 'border border-[#2F6F58]/22 dark:border-[#5E9E85]/24 text-[#526D61] dark:text-[#96ACA1]'
                }`}
              >
                {settings.reminders[row.key] ? 'مفعّل' : 'متوقف'}
              </button>
            </div>
          ))}
        </div>

        {notifMsg && <p className="text-xs text-[#2F6F58] dark:text-[#78B89F]">{notifMsg}</p>}
      </section>

      <section className="rounded-2xl border border-[#2F6F58]/16 dark:border-[#5E9E85]/18 bg-white dark:bg-[#141D19] p-6 sm:p-7 space-y-4">
        <h2 className="text-base font-bold text-[#19382C] dark:text-[#DCEBE4]">
          النسخ الاحتياطي واستعادة البيانات
        </h2>
        <p className="text-xs leading-relaxed text-[#526D61] dark:text-[#96ACA1]">
          احفظ نسخة احتياطية من مفضلتك وآخر موضع قراءة وسجل التسبيح والورد اليومي والإعدادات بصيغة JSON.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExportBackup}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#2F6F58] dark:bg-[#3B8067] px-5 py-2 text-xs font-bold text-white hover:bg-[#398268] dark:hover:bg-[#469176] transition-colors"
          >
            <Download className="h-4 w-4" />
            <span>تصدير نسخة احتياطية</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#2F6F58]/24 dark:border-[#5E9E85]/26 px-5 py-2 text-xs font-bold text-[#19382C] dark:text-[#DCEBE4] hover:bg-[#2F6F58]/10 dark:hover:bg-[#5E9E85]/12 transition-colors"
          >
            <Upload className="h-4 w-4" />
            <span>استعادة من ملف</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={(e) => void handleImportBackup(e)}
            className="hidden"
          />
        </div>
        {backupMsg && <p className="text-xs font-semibold text-[#2F6F58] dark:text-[#78B89F]">{backupMsg}</p>}
      </section>

      <section className="rounded-2xl border border-[#2F6F58]/16 dark:border-[#5E9E85]/18 bg-white dark:bg-[#141D19] p-6 sm:p-7 space-y-5">
        <div className="flex items-start gap-3.5">
          <ShieldCheck className="h-5 w-5 shrink-0 text-[#2F6F58] dark:text-[#78B89F] mt-0.5" />
          <div className="space-y-1.5">
            <h2 className="text-sm font-bold text-[#19382C] dark:text-[#DCEBE4]">سياسة الخصوصية</h2>
            <p className="text-xs leading-relaxed text-[#526D61] dark:text-[#96ACA1]">
              تُحفظ جميع بياناتك محليًا على جهازك فقط دون إرسالها لأي خادم خارجي. يُستخدم إذن الموقع الجغرافي فقط لحساب مواقيت الصلاة واتجاه القبلة محليًا عبر مكتبة adhan الفلكية.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3.5 border-t border-[#2F6F58]/14 dark:border-[#5E9E85]/16 pt-5">
          <Info className="h-5 w-5 shrink-0 text-[#2F6F58] dark:text-[#78B89F] mt-0.5" />
          <div className="space-y-1.5">
            <h2 className="text-sm font-bold text-[#19382C] dark:text-[#DCEBE4]">معلومات التطبيق والمنصة</h2>
            <p className="text-xs leading-relaxed text-[#526D61] dark:text-[#96ACA1]">
              تطبيق <strong>نور | NOOR</strong> يعمل كتطبيق ويب متقدم قابل للتثبيت (PWA) على أندرويد وآيفون وسطح المكتب.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
