import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '@/src/hooks/usePWAInstall';
import { useOnlineStatus } from '@/src/hooks/useOnlineStatus';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#2F6F58] dark:bg-[#3B8067] px-4 py-2 text-xs font-bold text-white shadow-sm transition-all active:scale-[0.98] hover:bg-[#398268] dark:hover:bg-[#469176] whitespace-nowrap shrink-0"
      >
        <Download className="h-4 w-4" />
        <span>{compact ? 'تثبيت' : 'تثبيت التطبيق'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#2F6F58]/30 dark:border-[#5E9E85]/30 bg-[#2F6F58]/10 dark:bg-[#3B8067]/15 px-3.5 py-2 text-xs font-semibold text-[#2F6F58] dark:text-[#78B89F] hover:bg-[#2F6F58]/18 dark:hover:bg-[#3B8067]/25 transition-colors whitespace-nowrap shrink-0"
        >
          <Smartphone className="h-4 w-4" />
          <span>{compact ? 'تثبيت' : 'إضافة للشاشة الرئيسية'}</span>
        </button>

        {showGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl border border-[#5E9E85]/25 bg-[#141D19] p-6 text-[#EBF2EE] shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#DCEBE4]">تثبيت تطبيق نور على iPhone / iPad</h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="إغلاق"
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#96ACA1] hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-sm leading-relaxed text-[#C9DAD2]">
                <li>١. اضغط على زر <strong>المشاركة (Share)</strong> في شريط متصفح Safari.</li>
                <li>٢. مرّر للأسفل واختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.</li>
                <li>٣. اضغط <strong>إضافة</strong> ليظهر تطبيق نور كأيقونة مستقلة.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-5 min-h-[44px] w-full rounded-xl bg-[#3B8067] py-2.5 text-sm font-bold text-white hover:bg-[#469176]"
              >
                حسنًا
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  const [showReconnected, setShowReconnected] = useState(false);

  React.useEffect(() => {
    let timerId: number | null = null;
    const onReconnected = () => {
      setShowReconnected(true);
      if (timerId !== null) window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        setShowReconnected(false);
        timerId = null;
      }, 3800);
    };
    window.addEventListener('noor:reconnected', onReconnected);
    return () => {
      window.removeEventListener('noor:reconnected', onReconnected);
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, []);

  if (isOnline && !showReconnected) return null;

  if (isOnline && showReconnected) {
    return (
      <div
        role="status"
        className="mb-5 flex items-center gap-2.5 rounded-xl border border-[#2F6F58]/28 dark:border-[#5E9E85]/32 bg-[#2F6F58]/10 dark:bg-[#17241E] px-4 py-3 text-xs font-semibold text-[#19382C] dark:text-[#DCEBE4]"
      >
        <span>عاد الاتصال بالإنترنت — تمت إعادة الاتصال ومزامنة الخدمات تلقائيًا.</span>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="mb-5 flex items-center gap-2.5 rounded-xl border border-[#2F6F58]/22 dark:border-[#5E9E85]/24 bg-[#EEF2EC] dark:bg-[#141D19] px-4 py-3 text-xs text-[#19382C] dark:text-[#DCEBE4]"
    >
      <WifiOff className="h-4 w-4 shrink-0 text-[#2F6F58] dark:text-[#78B89F]" />
      <span>أنت تعمل الآن دون اتصال بالإنترنت — المصحف والتفسير الميسر والأذكار والسبحة والسور المحمّلة متاحة بالكامل، وسيعاد الاتصال تلقائيًا عند عودة الشبكة.</span>
    </div>
  );
};
