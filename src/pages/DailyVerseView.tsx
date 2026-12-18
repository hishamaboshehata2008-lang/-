import React, { useEffect, useState } from 'react';
import {
  BellRing,
  Bookmark,
  BookOpen,
  Download,
  Image as ImageIcon,
  ScrollText,
  Smartphone,
} from 'lucide-react';
import {
  IslamicArchCrest,
  IslamicCornerFiligree,
  IslamicDivider,
} from '@/src/components/IslamicOrnaments';
import {
  requestBrowserNotificationPermission,
  showLockScreenVerseNotification,
} from '@/src/services/notificationService';
import { sendTestLockScreenVersePush, syncPushPreferences } from '@/src/services/pushService';
import { getDailyVerseForDate, toArabicDigits, type DailyVerseData } from '@/src/services/quranService';
import type { AppSettings, BookmarkItem, PrayerSettings } from '@/src/types/noor';

interface DailyVerseViewProps {
  bookmarks: BookmarkItem[];
  appSettings: AppSettings;
  prayerSettings: PrayerSettings;
  onUpdateAppSettings: (next: AppSettings) => void;
  onToggleBookmark: (item: BookmarkItem) => void;
  onOpenInQuran: (surahNumber: number, ayahNumber: number) => void;
  onOpenInTafsir: (surahNumber: number, ayahNumber: number) => void;
}

export const DailyVerseView: React.FC<DailyVerseViewProps> = ({
  bookmarks,
  appSettings,
  prayerSettings,
  onUpdateAppSettings,
  onToggleBookmark,
  onOpenInQuran,
  onOpenInTafsir,
}) => {
  const [verse, setVerse] = useState<DailyVerseData | null>(null);
  const [renderingImg, setRenderingImg] = useState(false);
  const [lockMsg, setLockMsg] = useState<string | null>(null);

  useEffect(() => {
    getDailyVerseForDate(new Date()).then(setVerse).catch(() => {});
  }, []);

  const isSaved = verse ? bookmarks.some((b) => b.id === `${verse.surahNumber}:${verse.ayahNumber}`) : false;

  const handleToggleLockScreenVerse = async () => {
    const nextEnabled = !appSettings.reminders.lockScreenVerseEnabled;
    if (nextEnabled) {
      const perm = await requestBrowserNotificationPermission();
      if (perm !== 'granted') {
        setLockMsg('يرجى السماح بإذن الإشعارات أولًا لعرض الآية اليومية على شاشة القفل.');
        return;
      }
      const nextSettings: AppSettings = {
        ...appSettings,
        reminders: { ...appSettings.reminders, lockScreenVerseEnabled: true },
      };
      onUpdateAppSettings(nextSettings);
      await syncPushPreferences(nextSettings, prayerSettings);
      if (verse) {
        await showLockScreenVerseNotification(verse.surahName, verse.ayahNumber, verse.ayahText, false);
      }
      setLockMsg('تم تفعيل آية شاشة القفل المتجددة يوميًا بنجاح.');
    } else {
      const nextSettings: AppSettings = {
        ...appSettings,
        reminders: { ...appSettings.reminders, lockScreenVerseEnabled: false },
      };
      onUpdateAppSettings(nextSettings);
      await syncPushPreferences(nextSettings, prayerSettings);
      setLockMsg('تم إيقاف تحديث آية شاشة القفل التلقائي.');
    }
  };

  const handleSendLockScreenNow = async () => {
    if (!verse) return;
    const perm = await requestBrowserNotificationPermission();
    if (perm !== 'granted') {
      setLockMsg('يرجى منح إذن الإشعارات في المتصفح لعرض الآية على شاشة القفل.');
      return;
    }
    const pushSent = await sendTestLockScreenVersePush(appSettings, prayerSettings);
    if (!pushSent) {
      await showLockScreenVerseNotification(verse.surahName, verse.ayahNumber, verse.ayahText, false);
    }
    setLockMsg('تم إرسال آية اليوم إلى شاشة القفل ومركز الإشعارات.');
  };

  const handleExportVerseImage = async (mode: 'square' | 'lockscreen') => {
    if (!verse) return;
    setRenderingImg(true);
    try {
      const isLock = mode === 'lockscreen';
      const width = 1080;
      const height = isLock ? 1920 : 1080;

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const grad = ctx.createRadialGradient(
        width / 2,
        isLock ? height * 0.48 : 420,
        90,
        width / 2,
        height / 2,
        isLock ? 1100 : 760
      );
      grad.addColorStop(0, '#16241D');
      grad.addColorStop(1, '#0C110F');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Calm Botanical Sage Frame
      ctx.strokeStyle = '#5E9E85';
      ctx.lineWidth = 4;
      ctx.strokeRect(48, 48, width - 96, height - 96);
      ctx.strokeStyle = 'rgba(94,158,133,0.35)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(66, 66, width - 132, height - 132);

      ctx.fillStyle = '#78B89F';
      ctx.font = 'bold 30px Cairo, sans-serif';
      ctx.textAlign = 'center';
      ctx.direction = 'rtl';
      ctx.fillText('آية اليوم · نُور | NOOR', width / 2, isLock ? 460 : 145);

      ctx.fillStyle = '#F4FBF7';
      ctx.font = `${isLock ? 54 : 50}px Amiri Quran, Amiri, serif`;
      const fullText = `﴿${verse.ayahText}﴾`;
      const words = fullText.split(' ');
      const lines: string[] = [];
      let currentLine = '';
      for (const word of words) {
        const testLine = currentLine ? `${currentLine} ${word}` : word;
        if (ctx.measureText(testLine).width > 840 && currentLine) {
          lines.push(currentLine);
          currentLine = word;
        } else {
          currentLine = testLine;
        }
      }
      if (currentLine) lines.push(currentLine);

      const lineHeight = isLock ? 96 : 88;
      const centerAnchor = isLock ? height * 0.56 : 500;
      const startY = centerAnchor - ((lines.length - 1) * lineHeight) / 2;
      lines.forEach((line, idx) => {
        ctx.fillText(line, width / 2, startY + idx * lineHeight);
      });

      ctx.fillStyle = '#DCEBE4';
      ctx.font = 'bold 32px Amiri, serif';
      ctx.fillText(
        `${verse.surahName} · الآية ${toArabicDigits(verse.ayahNumber)}`,
        width / 2,
        isLock ? height - 180 : 925
      );

      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) return;

      const filename = isLock
        ? `noor-lockscreen-${verse.surahNumber}-${verse.ayahNumber}.png`
        : `noor-ayah-${verse.surahNumber}-${verse.ayahNumber}.png`;

      const file = new File([blob], filename, { type: 'image/png' });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: 'آية اليوم من تطبيق نور',
        });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = file.name;
        a.click();
        URL.revokeObjectURL(url);
      }
    } finally {
      setRenderingImg(false);
    }
  };

  if (!verse) {
    return (
      <div className="rounded-3xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-white dark:bg-[#141D19] p-10 text-center text-sm text-[#96ACA1]">
        جاري تحميل آية اليوم...
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-noor-in">
      <section className="relative overflow-hidden rounded-3xl border border-[#5E9E85]/22 bg-gradient-to-b from-[#17241E] to-[#101614] p-7 sm:p-11 text-center text-[#EBF2EE] shadow-md islamic-lattice">
        <IslamicCornerFiligree position="tr" className="text-[#78B89F]/28" />
        <IslamicCornerFiligree position="tl" className="text-[#78B89F]/28" />
        <IslamicCornerFiligree position="br" className="text-[#78B89F]/24" />
        <IslamicCornerFiligree position="bl" className="text-[#78B89F]/24" />

        <IslamicArchCrest className="mb-3 text-[#78B89F]/40" />
        <div className="relative text-xs font-bold text-[#78B89F]">
          آية اليوم · {verse.surahName} · الآية {toArabicDigits(verse.ayahNumber)}
        </div>

        <p className="relative mx-auto mt-6 max-w-3xl font-quran text-2xl sm:text-4xl leading-[2.45] text-[#F0F6F2]">
          ﴿{verse.ayahText}﴾
        </p>

        <IslamicDivider className="mx-auto mt-7 max-w-md text-[#78B89F]/35" />

        <div className="relative mx-auto mt-6 max-w-2xl rounded-2xl border border-[#5E9E85]/18 bg-[#0C110F]/55 p-6 text-right">
          <div className="mb-2 text-xs font-bold text-[#78B89F]">التفسير الميسر</div>
          <p className="text-sm leading-relaxed text-[#C5D8CE]">{verse.tafsirText}</p>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            disabled={renderingImg}
            onClick={() => void handleExportVerseImage('square')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#3B8067] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#469176] transition"
          >
            {renderingImg ? <Download className="h-4 w-4 animate-bounce" /> : <ImageIcon className="h-4 w-4" />}
            <span>مشاركة الآية كصورة</span>
          </button>

          <button
            type="button"
            disabled={renderingImg}
            onClick={() => void handleExportVerseImage('lockscreen')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#5E9E85]/30 bg-[#3B8067]/16 px-4 py-2.5 text-xs font-bold text-[#DCEBE4] hover:bg-[#3B8067]/26"
          >
            <Smartphone className="h-4 w-4 text-[#78B89F]" />
            <span>حفظ كخلفية شاشة القفل (9:16)</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onToggleBookmark({
                id: `${verse.surahNumber}:${verse.ayahNumber}`,
                surahNumber: verse.surahNumber,
                ayahNumber: verse.ayahNumber,
                surahName: verse.surahName,
                text: verse.ayahText,
                createdAt: Date.now(),
              })
            }
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition-colors ${
              isSaved
                ? 'border-[#5E9E85] bg-[#3B8067]/24 text-[#DCEBE4]'
                : 'border-[#5E9E85]/22 text-[#C5D8CE] hover:bg-[#3B8067]/14'
            }`}
          >
            <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
            <span>{isSaved ? 'محفوظة في المفضلة' : 'حفظ في المفضلة'}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenInQuran(verse.surahNumber, verse.ayahNumber)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#5E9E85]/22 px-4 py-2.5 text-xs font-bold text-[#C5D8CE] hover:bg-[#3B8067]/14"
          >
            <BookOpen className="h-4 w-4 text-[#78B89F]" />
            <span>في المصحف</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenInTafsir(verse.surahNumber, verse.ayahNumber)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#5E9E85]/22 px-4 py-2.5 text-xs font-bold text-[#C5D8CE] hover:bg-[#3B8067]/14"
          >
            <ScrollText className="h-4 w-4 text-[#78B89F]" />
            <span>التفسير المطوّل</span>
          </button>
        </div>
      </section>

      {/* Daily Lock Screen Verse Automation Card */}
      <section className="rounded-3xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-white dark:bg-[#141D19] p-6 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[#19382C] dark:text-[#DCEBE4]">
              آية شاشة القفل المتجددة يوميًا
            </h2>
            <p className="mt-1 text-xs text-[#526D61] dark:text-[#96ACA1]">
              عرض آية اليوم تلقائيًا على شاشة القفل عبر إشعارات النظام (PWA) مع استبدالها كل يوم بآية جديدة حتى عند إغلاق التطبيق.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void handleToggleLockScreenVerse()}
            className={`min-h-[44px] rounded-xl px-5 py-2 text-xs font-bold transition-colors ${
              appSettings.reminders.lockScreenVerseEnabled
                ? 'bg-[#2F6F58] dark:bg-[#3B8067] text-white'
                : 'border border-[#2F6F58]/22 dark:border-[#5E9E85]/22 text-[#19382C] dark:text-[#DCEBE4] hover:bg-[#2F6F58]/8'
            }`}
          >
            {appSettings.reminders.lockScreenVerseEnabled ? 'مفعّلة يوميًا' : 'تفعيل على شاشة القفل'}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#2F6F58]/12 dark:border-[#5E9E85]/14 bg-[#F1F5F0] dark:bg-[#0F1613] p-4">
          <div className="flex items-center gap-2.5">
            <label htmlFor="lockscreen-verse-time" className="text-xs font-semibold text-[#526D61] dark:text-[#96ACA1]">
              موعد التحديث اليومي:
            </label>
            <input
              id="lockscreen-verse-time"
              type="time"
              value={appSettings.reminders.lockScreenVerseTime || '06:00'}
              onChange={(e) =>
                onUpdateAppSettings({
                  ...appSettings,
                  reminders: {
                    ...appSettings.reminders,
                    lockScreenVerseTime: e.target.value,
                  },
                })
              }
              className="rounded-lg border border-[#2F6F58]/20 dark:border-[#5E9E85]/20 bg-transparent px-2.5 py-1 text-xs tabular-nums"
            />
          </div>

          <button
            type="button"
            onClick={() => void handleSendLockScreenNow()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#2F6F58]/22 dark:border-[#5E9E85]/24 px-4 py-1.5 text-xs font-bold text-[#19382C] dark:text-[#DCEBE4] hover:bg-[#2F6F58]/10"
          >
            <BellRing className="h-4 w-4 text-[#2F6F58] dark:text-[#78B89F]" />
            <span>إرسال آية اليوم لشاشة القفل الآن</span>
          </button>
        </div>

        {lockMsg && <p className="text-xs font-semibold text-[#2F6F58] dark:text-[#78B89F]">{lockMsg}</p>}
      </section>
    </div>
  );
};
