import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, Loader2, ScanLine, Upload, Volume2 } from 'lucide-react';
import { IslamicArchCrest, IslamicCornerFiligree } from '@/src/components/IslamicOrnaments';
import { hasBackendApi, resolveApiUrl } from '@/src/services/apiBase';
import { isAdhanAudioPlaying, playSoftAdhanChime } from '@/src/services/notificationService';
import type { PrayerNameKey } from '@/src/types/noor';

export interface ActiveAdhanAlarm {
  prayerKey: PrayerNameKey;
  prayerLabel: string;
  cityName?: string | null;
}

interface AdhanAlarmOverlayProps {
  alarm: ActiveAdhanAlarm | null;
  onVerifiedStop: () => void;
  onSkipOnce?: () => void;
  onDisableAndStop?: () => void;
}

export const AdhanAlarmOverlay: React.FC<AdhanAlarmOverlayProps> = ({
  alarm,
  onVerifiedStop,
  onSkipOnce,
  onDisableAndStop,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const verifyingRef = useRef(false);

  const [scannerOpen, setScannerOpen] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanFeedback, setScanFeedback] = useState<string>(
    'وجّه الكاميرا نحو سجادة الصلاة ليتم المسح وإيقاف الأذان.'
  );
  const [verifiedSuccess, setVerifiedSuccess] = useState(false);
  const [audioMutedByBrowser, setAudioMutedByBrowser] = useState(false);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
  }, []);

  useEffect(() => {
    if (!alarm) {
      stopCameraStream();
      setScannerOpen(false);
      setVerifiedSuccess(false);
      setCameraError(null);
      return;
    }

    const checkPlayTimer = window.setTimeout(() => {
      if (!isAdhanAudioPlaying()) {
        setAudioMutedByBrowser(true);
      } else {
        setAudioMutedByBrowser(false);
      }
    }, 600);

    return () => {
      window.clearTimeout(checkPlayTimer);
    };
  }, [alarm, stopCameraStream]);

  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, [stopCameraStream]);

  const sendImageForVerification = useCallback(
    async (base64Data: string, mimeType = 'image/jpeg') => {
      if (verifyingRef.current || verifiedSuccess) return;
      verifyingRef.current = true;
      setScanning(true);

      if (!hasBackendApi()) {
        setScanFeedback(
          'فحص السجادة الذكي يتطلب ربط خادم التحقق. يمكنك إيقاف الأذان مباشرة من زر «مشغول حاليًا» بالأسفل.'
        );
        verifyingRef.current = false;
        setScanning(false);
        return;
      }

      try {
        const res = await fetch(resolveApiUrl('/api/prayer-mat/verify'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageBase64: base64Data, mimeType }),
        });

        const ct = res.headers.get('content-type') || '';
        if (!ct.includes('json')) {
          setScanFeedback(
            'خدمة فحص السجادة غير متصلة حاليًا. يمكنك إيقاف الأذان مباشرة من زر «مشغول حاليًا» بالأسفل.'
          );
          return;
        }

        const data = (await res.json()) as {
          isPrayerMat?: boolean;
          message?: string;
          error?: string;
        };

        if (!res.ok) {
          setScanFeedback(data.error || 'تعذر التحقق من الصورة، حاول مرة أخرى.');
          return;
        }

        if (data.isPrayerMat) {
          setVerifiedSuccess(true);
          setScanFeedback(data.message || 'تم رصد سجادة الصلاة بنجاح — تقبّل الله صلاتكم.');
          stopCameraStream();
          window.setTimeout(() => {
            onVerifiedStop();
          }, 1200);
        } else {
          setScanFeedback(
            data.message || 'لم تظهر سجادة صلاة واضحة بعد، قرّب الكاميرا من السجادة.'
          );
        }
      } catch {
        setScanFeedback('تعذر الاتصال بخدمة الفحص، تأكد من الاتصال وحاول مجددًا.');
      } finally {
        verifyingRef.current = false;
        setScanning(false);
      }
    },
    [onVerifiedStop, stopCameraStream, verifiedSuccess]
  );

  const captureAndVerifyFromCamera = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || verifyingRef.current || verifiedSuccess) return;

    const width = Math.min(720, video.videoWidth || 640);
    const height = Math.round((width / (video.videoWidth || 640)) * (video.videoHeight || 480));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(320, width);
    canvas.height = Math.max(240, height);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    void sendImageForVerification(dataUrl, 'image/jpeg');
  }, [sendImageForVerification, verifiedSuccess]);

  const handleOpenScanner = async () => {
    setScannerOpen(true);
    setCameraError(null);
    setScanFeedback('جاري تشغيل الكاميرا لمسح سجادة الصلاة...');

    if (!isAdhanAudioPlaying()) {
      void playSoftAdhanChime(true).then((ok) => {
        if (ok) setAudioMutedByBrowser(false);
      });
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('الكاميرا المباشرة غير مدعومة في هذا المتصفح، يمكنك التقاط صورة للسجادة أدناه.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraReady(true);
      setScanFeedback('وجّه الكاميرا نحو سجادة الصلاة ليتم المسح تلقائيًا...');
    } catch {
      setCameraError(
        'تعذر الوصول إلى الكاميرا مباشرة. اسمح بإذن الكاميرا أو التقط صورة لسجادة الصلاة.'
      );
    }
  };

  // Live automatic scanner loop while camera is ready
  useEffect(() => {
    if (!alarm || !scannerOpen || !cameraReady || verifiedSuccess) return;
    const initialScan = window.setTimeout(() => {
      captureAndVerifyFromCamera();
    }, 1500);
    const interval = window.setInterval(() => {
      captureAndVerifyFromCamera();
    }, 3200);

    return () => {
      window.clearTimeout(initialScan);
      window.clearInterval(interval);
    };
  }, [alarm, scannerOpen, cameraReady, verifiedSuccess, captureAndVerifyFromCamera]);

  const handleFileFallback = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void sendImageForVerification(reader.result, file.type || 'image/jpeg');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  if (!alarm) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`تنبيه صلاة ${alarm.prayerLabel}`}
      className="fixed inset-0 z-[75] flex items-center justify-center bg-[#090D0B]/92 p-4 sm:p-6 backdrop-blur-md"
    >
      <div className="relative w-full max-w-xl overflow-hidden rounded-3xl border border-[#5E9E85]/35 bg-gradient-to-b from-[#17241E] to-[#101614] p-6 sm:p-8 text-[#EBF2EE] shadow-2xl islamic-lattice">
        <IslamicCornerFiligree position="tr" className="text-[#78B89F]/30" />
        <IslamicCornerFiligree position="tl" className="text-[#78B89F]/30" />
        <IslamicArchCrest className="mb-3 text-[#78B89F]/40" />

        <div className="relative space-y-5 text-center">
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-[#78B89F]">
              {alarm.cityName ? `${alarm.cityName} · حيَّ على الصلاة` : 'حيَّ على الصلاة · تنبيه الأذان'}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#DCEBE4]">
              حان الآن موعد صلاة {alarm.prayerLabel}
            </h2>
            <p className="text-xs text-[#B7C9C0]">
              سيظل صوت الأذان يعمل حتى تقوم بتصوير سجادة الصلاة عبر الماسح الضوئي.
            </p>
          </div>

          {audioMutedByBrowser && !verifiedSuccess && (
            <button
              type="button"
              onClick={() =>
                void playSoftAdhanChime(true).then((ok) => {
                  if (ok) setAudioMutedByBrowser(false);
                })
              }
              className="mx-auto inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#5E9E85]/35 bg-[#3B8067]/25 px-4 py-2 text-xs font-bold text-[#DCEBE4]"
            >
              <Volume2 className="h-4 w-4 text-[#78B89F]" />
              <span>تشغيل صوت الأذان الآن</span>
            </button>
          )}

          {!scannerOpen ? (
            <div className="pt-2 space-y-4">
              <button
                type="button"
                onClick={() => void handleOpenScanner()}
                className="mx-auto flex min-h-[54px] w-full max-w-sm items-center justify-center gap-2.5 rounded-2xl bg-[#3B8067] px-6 py-3.5 text-sm font-bold text-white shadow-lg hover:bg-[#469176] active:scale-[0.98] transition"
              >
                <Camera className="h-5 w-5" />
                <span>تصوير سجادة الصلاة لإيقاف الأذان</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Scanner Viewfinder */}
              <div className="relative mx-auto aspect-[4/3] w-full overflow-hidden rounded-2xl border-2 border-[#5E9E85]/45 bg-[#080C0A]">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`h-full w-full object-cover ${cameraReady ? 'opacity-100' : 'opacity-20'}`}
                />

                {/* Scanner Frame Overlay */}
                <div className="pointer-events-none absolute inset-4 rounded-xl border border-[#78B89F]/55">
                  <div className="absolute right-0 top-0 h-5 w-5 border-r-2 border-t-2 border-[#78B89F]" />
                  <div className="absolute left-0 top-0 h-5 w-5 border-l-2 border-t-2 border-[#78B89F]" />
                  <div className="absolute right-0 bottom-0 h-5 w-5 border-r-2 border-b-2 border-[#78B89F]" />
                  <div className="absolute left-0 bottom-0 h-5 w-5 border-l-2 border-b-2 border-[#78B89F]" />
                  {!verifiedSuccess && cameraReady && (
                    <div className="absolute inset-x-2 top-1/2 h-0.5 -translate-y-1/2 bg-gradient-to-r from-transparent via-[#78B89F] to-transparent opacity-80 animate-pulse" />
                  )}
                </div>

                {verifiedSuccess && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#143024]/85 text-[#DCEBE4]">
                    <CheckCircle2 className="h-12 w-12 text-[#78B89F]" />
                    <span className="text-sm font-bold">تم رصد سجادة الصلاة بنجاح</span>
                  </div>
                )}

                {!cameraReady && !cameraError && (
                  <div className="absolute inset-0 flex items-center justify-center text-xs text-[#B7C9C0]">
                    <Loader2 className="ml-2 h-4 w-4 animate-spin text-[#78B89F]" />
                    <span>جاري فتح الكاميرا...</span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-center gap-2 text-xs font-semibold text-[#C5D8CE]">
                {scanning ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#78B89F]" />
                ) : verifiedSuccess ? (
                  <CheckCircle2 className="h-4 w-4 text-[#78B89F]" />
                ) : (
                  <ScanLine className="h-4 w-4 text-[#78B89F]" />
                )}
                <span>{scanFeedback}</span>
              </div>

              {cameraError && (
                <p className="text-xs text-amber-300">{cameraError}</p>
              )}

              {!verifiedSuccess && (
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {cameraReady && (
                    <button
                      type="button"
                      disabled={scanning}
                      onClick={captureAndVerifyFromCamera}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#3B8067] px-5 py-2 text-xs font-bold text-white hover:bg-[#469176] disabled:opacity-60"
                    >
                      <ScanLine className="h-4 w-4" />
                      <span>{scanning ? 'جاري الفحص...' : 'فحص السجادة الآن'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={scanning}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#5E9E85]/35 px-4 py-2 text-xs font-semibold text-[#DCEBE4] hover:bg-[#5E9E85]/14"
                  >
                    <Upload className="h-4 w-4 text-[#78B89F]" />
                    <span>التقاط أو رفع صورة السجادة</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleFileFallback}
                    className="hidden"
                  />
                </div>
              )}
            </div>
          )}

          {!verifiedSuccess && (onSkipOnce || onDisableAndStop) && (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 border-t border-[#5E9E85]/18 pt-4">
              {onSkipOnce && (
                <button
                  type="button"
                  onClick={() => {
                    stopCameraStream();
                    onSkipOnce();
                  }}
                  className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-[#5E9E85]/30 bg-white/5 px-4 py-2 text-xs font-semibold text-[#DCEBE4] hover:bg-white/10 transition"
                >
                  مشغول حاليًا — إيقاف الأذان هذه المرة
                </button>
              )}
              {onDisableAndStop && (
                <button
                  type="button"
                  onClick={() => {
                    stopCameraStream();
                    onDisableAndStop();
                  }}
                  className="inline-flex min-h-[40px] items-center justify-center rounded-xl px-3 py-2 text-xs font-semibold text-[#96ACA1] hover:text-[#DCEBE4] hover:bg-white/5 transition"
                >
                  تعطيل خيار مسح السجادة
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
