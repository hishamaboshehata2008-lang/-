import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Compass, Loader2, MapPin, Navigation } from 'lucide-react';
import {
  computeDistanceToKaabaKm,
  computeQiblaBearing,
  MAJOR_CITIES,
  requestDeviceGeolocation,
} from '@/src/services/prayerService';
import { toArabicDigits } from '@/src/services/quranService';
import type { PrayerSettings } from '@/src/types/noor';

interface QiblaViewProps {
  prayerSettings: PrayerSettings;
  onUpdatePrayerSettings: (next: PrayerSettings) => void;
}

function getArabicCardinalDirection(deg: number): string {
  const dirs = [
    'الشمال',
    'الشمال الشرقي',
    'الشرق',
    'الجنوب الشرقي',
    'الجنوب',
    'الجنوب الغربي',
    'الغرب',
    'الشمال الغربي',
  ];
  const idx = Math.round(((deg % 360) + 360) % 360 / 45) % 8;
  return dirs[idx];
}

export const QiblaView: React.FC<QiblaViewProps> = ({
  prayerSettings,
  onUpdatePrayerSettings,
}) => {
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);

  const [heading, setHeading] = useState<number | null>(null);
  const [smoothHeading, setSmoothHeading] = useState<number>(0);
  const prevSmoothRef = useRef<number>(0);
  const [sensorStatus, setSensorStatus] = useState<'checking' | 'active' | 'needs-permission' | 'unsupported'>('checking');

  const hasCoords = prayerSettings.latitude !== null && prayerSettings.longitude !== null;
  const qiblaAngle = hasCoords
    ? computeQiblaBearing(prayerSettings.latitude!, prayerSettings.longitude!)
    : null;
  const distanceKm = hasCoords
    ? computeDistanceToKaabaKm(prayerSettings.latitude!, prayerSettings.longitude!)
    : null;

  // Shortest-path angular smoothing to prevent 359° -> 0° spin glitch
  const updateHeadingSmooth = (nextDeg: number) => {
    const normalized = ((nextDeg % 360) + 360) % 360;
    setHeading(normalized);
    const current = prevSmoothRef.current;
    const currentMod = ((current % 360) + 360) % 360;
    let delta = normalized - currentMod;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    const nextSmooth = current + delta * 0.45;
    prevSmoothRef.current = nextSmooth;
    setSmoothHeading(nextSmooth);
  };

  useEffect(() => {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setSensorStatus('unsupported');
      return;
    }

    const DOE = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };

    if (typeof DOE.requestPermission === 'function') {
      setSensorStatus('needs-permission');
      return;
    }

    let receivedAbsolute = false;

    const handleAbsolute = (e: DeviceOrientationEvent) => {
      const webkitHeading = (e as unknown as { webkitCompassHeading?: number }).webkitCompassHeading;
      if (typeof webkitHeading === 'number' && !Number.isNaN(webkitHeading)) {
        receivedAbsolute = true;
        updateHeadingSmooth(webkitHeading);
        setSensorStatus('active');
      } else if (typeof e.alpha === 'number' && !Number.isNaN(e.alpha)) {
        receivedAbsolute = true;
        updateHeadingSmooth((360 - e.alpha) % 360);
        setSensorStatus('active');
      }
    };

    const handleFallback = (e: DeviceOrientationEvent) => {
      if (receivedAbsolute) return;
      const webkitHeading = (e as unknown as { webkitCompassHeading?: number }).webkitCompassHeading;
      if (typeof webkitHeading === 'number' && !Number.isNaN(webkitHeading)) {
        receivedAbsolute = true;
        updateHeadingSmooth(webkitHeading);
        setSensorStatus('active');
      } else if (e.absolute && typeof e.alpha === 'number' && !Number.isNaN(e.alpha)) {
        receivedAbsolute = true;
        updateHeadingSmooth((360 - e.alpha) % 360);
        setSensorStatus('active');
      }
    };

    window.addEventListener('deviceorientationabsolute', handleAbsolute as EventListener, true);
    window.addEventListener('deviceorientation', handleFallback, true);

    const fallbackTimer = window.setTimeout(() => {
      if (!receivedAbsolute) {
        setSensorStatus('unsupported');
      }
    }, 1500);

    return () => {
      window.clearTimeout(fallbackTimer);
      window.removeEventListener('deviceorientationabsolute', handleAbsolute as EventListener, true);
      window.removeEventListener('deviceorientation', handleFallback, true);
    };
  }, []);

  const iosOrientationHandlerRef = useRef<((e: DeviceOrientationEvent) => void) | null>(null);

  useEffect(() => {
    return () => {
      if (iosOrientationHandlerRef.current) {
        window.removeEventListener('deviceorientation', iosOrientationHandlerRef.current, true);
        iosOrientationHandlerRef.current = null;
      }
    };
  }, []);

  const handleRequestSensorPermission = async () => {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setSensorStatus('unsupported');
      return;
    }
    const DOE = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof DOE.requestPermission !== 'function') return;
    try {
      const res = await DOE.requestPermission();
      if (res === 'granted') {
        if (iosOrientationHandlerRef.current) {
          window.removeEventListener('deviceorientation', iosOrientationHandlerRef.current, true);
        }
        const handleOrientation = (e: DeviceOrientationEvent) => {
          const webkitHeading = (e as unknown as { webkitCompassHeading?: number }).webkitCompassHeading;
          if (typeof webkitHeading === 'number') {
            updateHeadingSmooth(webkitHeading);
            setSensorStatus('active');
          } else if (typeof e.alpha === 'number') {
            updateHeadingSmooth((360 - e.alpha) % 360);
            setSensorStatus('active');
          }
        };
        iosOrientationHandlerRef.current = handleOrientation;
        window.addEventListener('deviceorientation', handleOrientation, true);
        setSensorStatus('active');
      } else {
        setSensorStatus('unsupported');
      }
    } catch {
      setSensorStatus('unsupported');
    }
  };

  const handleLocate = async () => {
    setLocating(true);
    setLocError(null);
    try {
      const coords = await requestDeviceGeolocation();
      onUpdatePrayerSettings({
        ...prayerSettings,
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
    onUpdatePrayerSettings({
      ...prayerSettings,
      latitude: city.latitude,
      longitude: city.longitude,
      cityName: `${city.name}، ${city.country}`,
      locationSource: 'manual',
      method: city.recommendedMethod,
    });
  };

  const dialRotation = heading !== null ? -smoothHeading : 0;
  const qiblaRelativeAngle = qiblaAngle !== null ? (heading !== null ? qiblaAngle - smoothHeading : qiblaAngle) : 0;
  const angularDiff =
    heading !== null && qiblaAngle !== null
      ? Math.abs(((qiblaAngle - heading + 540) % 360) - 180)
      : null;
  const isAligned = angularDiff !== null && angularDiff <= 5;

  return (
    <div className="space-y-8 animate-noor-in">
      {/* Location Quick Controls */}
      <section className="rounded-3xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-white dark:bg-[#141D19] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={locating}
              onClick={() => void handleLocate()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#2F6F58] dark:bg-[#3B8067] px-5 py-2 text-xs font-bold text-white hover:bg-[#398268] dark:hover:bg-[#469176] disabled:opacity-60 transition"
            >
              {locating ? <Loader2 className="h-4 w-4 animate-spin" /> : <MapPin className="h-4 w-4" />}
              <span>تحديد موقعي الحالي (GPS)</span>
            </button>

            <select
              aria-label="اختيار مدينة لتحديد القبلة"
              value={MAJOR_CITIES.find((c) => prayerSettings.cityName?.startsWith(c.name))?.name || ''}
              onChange={(e) => handleSelectCity(e.target.value)}
              className="h-11 rounded-xl border border-[#2F6F58]/16 dark:border-[#5E9E85]/18 bg-[#F1F5F0] dark:bg-[#0F1613] px-3.5 text-xs font-semibold text-[#16231D] dark:text-[#EBF2EE] focus:border-[#2F6F58] dark:focus:border-[#5E9E85] focus:outline-none"
            >
              <option value="">-- أو اختر مدينة --</option>
              {MAJOR_CITIES.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name} ({c.country})
                </option>
              ))}
            </select>
          </div>

          {hasCoords && (
            <div className="text-xs font-semibold text-[#2F6F58] dark:text-[#78B89F]">
              {prayerSettings.cityName}
            </div>
          )}
        </div>
        {locError && <p className="mt-2.5 text-xs text-amber-400">{locError}</p>}
      </section>

      {!hasCoords ? (
        <section className="rounded-3xl border border-[#2F6F58]/16 dark:border-[#5E9E85]/18 bg-white dark:bg-[#141D19] p-10 text-center space-y-4">
          <Compass className="mx-auto h-12 w-12 text-[#2F6F58] dark:text-[#78B89F]" />
          <h1 className="text-lg font-bold text-[#19382C] dark:text-[#DCEBE4]">
            تحديد اتجاه القبلة بدقة
          </h1>
          <p className="mx-auto max-w-md text-xs leading-relaxed text-[#526D61] dark:text-[#96ACA1]">
            لحساب زاوية القبلة الحقيقية نحو الكعبة المشرفة، اضغط على «تحديد موقعي الحالي» أو اختر مدينتك من القائمة أعلاه. لا يعرض التطبيق اتجاهًا وهميًا دون إحداثيات.
          </p>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Precision Compass Dial Card */}
          <section className="lg:col-span-7 rounded-3xl border border-[#5E9E85]/22 bg-[#121916] p-7 sm:p-9 text-center text-[#EBF2EE] shadow-md">
            <div className="flex items-center justify-between text-xs text-[#96ACA1] mb-6">
              <span>الاتجاه: {getArabicCardinalDirection(qiblaAngle || 0)}</span>
              <span>المسافة للكعبة: {toArabicDigits(distanceKm || 0)} كم</span>
            </div>

            {/* Precision SVG Compass Rose + Rotating Qibla Pointer */}
            <div className="relative mx-auto flex h-72 w-72 sm:h-80 sm:w-80 items-center justify-center">
              {/* Background Astrolabe Art */}
              <img
                src="/src/assets/images/noor_emerald_kaaba_1797607090618.jpg"
                alt="زخرفة بوصلة القبلة"
                referrerPolicy="no-referrer"
                className="absolute inset-4 h-[calc(100%-2rem)] w-[calc(100%-2rem)] rounded-full object-cover opacity-20"
              />

              {/* Rotating Degree Ring (rotates with North) */}
              <svg
                viewBox="0 0 300 300"
                className="relative h-full w-full transition-transform duration-150 ease-out"
                style={{ transform: `rotate(${dialRotation}deg)` }}
              >
                <circle
                  cx="150"
                  cy="150"
                  r="142"
                  fill="none"
                  stroke={isAligned ? '#78B89F' : 'rgba(94, 158, 133, 0.35)'}
                  strokeWidth="2.5"
                />
                <circle
                  cx="150"
                  cy="150"
                  r="122"
                  fill="none"
                  stroke="rgba(94, 158, 133, 0.18)"
                  strokeWidth="1"
                />

                {/* 36 Degree Tick Marks */}
                {Array.from({ length: 36 }, (_, idx) => {
                  const angle = idx * 10;
                  const major = idx % 9 === 0;
                  return (
                    <line
                      key={angle}
                      x1="150"
                      y1={major ? '10' : '14'}
                      x2="150"
                      y2="22"
                      stroke={major ? '#9ECDBB' : 'rgba(94, 158, 133, 0.35)'}
                      strokeWidth={major ? '2.5' : '1'}
                      transform={`rotate(${angle} 150 150)`}
                    />
                  );
                })}

                {/* Cardinal Labels */}
                <text x="150" y="39" textAnchor="middle" fill="#9ECDBB" fontSize="14" fontWeight="bold">
                  الشمال N
                </text>
                <text x="262" y="154" textAnchor="middle" fill="#96ACA1" fontSize="12" fontWeight="bold">
                  شرق E
                </text>
                <text x="150" y="274" textAnchor="middle" fill="#96ACA1" fontSize="12" fontWeight="bold">
                  جنوب S
                </text>
                <text x="38" y="154" textAnchor="middle" fill="#96ACA1" fontSize="12" fontWeight="bold">
                  غرب W
                </text>
              </svg>

              {/* Qibla Direction Needle */}
              <div
                aria-label="مؤشر اتجاه القبلة"
                className="pointer-events-none absolute inset-0 flex items-center justify-center transition-transform duration-150 ease-out"
                style={{ transform: `rotate(${qiblaRelativeAngle}deg)` }}
              >
                <div className="relative h-full w-10 flex flex-col items-center justify-start pt-7">
                  <Navigation
                    className={`h-9 w-9 fill-current drop-shadow-[0_0_8px_rgba(94,158,133,0.45)] ${
                      isAligned ? 'text-[#A8D6C3]' : 'text-[#78B89F]'
                    }`}
                  />
                  <div
                    className={`mt-1 h-24 w-1 rounded-full ${
                      isAligned ? 'bg-[#A8D6C3]' : 'bg-[#5E9E85]'
                    }`}
                  />
                </div>
              </div>

              {/* Center Kaaba Anchor */}
              <div
                className={`absolute flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 bg-[#0C110F] shadow-lg transition-colors ${
                  isAligned ? 'border-[#9ECDBB]' : 'border-[#5E9E85]/60'
                }`}
              >
                <span className="text-xs font-bold text-[#DCEBE4]">الكعبة</span>
              </div>
            </div>

            <div className="mt-6 space-y-2">
              <div className="text-base font-bold text-[#DCEBE4] tabular-nums">
                زاوية القبلة: {toArabicDigits(Math.round(qiblaAngle || 0))}° ({getArabicCardinalDirection(qiblaAngle || 0)})
              </div>

              {isAligned && (
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#78B89F]">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>الجهاز متجه نحو القبلة المشرفة بدقة</span>
                </div>
              )}

              {sensorStatus === 'needs-permission' && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => void handleRequestSensorPermission()}
                    className="min-h-[44px] rounded-xl bg-[#3B8067] px-5 py-2 text-xs font-bold text-white"
                  >
                    تفعيل مستشعر البوصلة الحية
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Sensor Status & Calibration Instructions */}
          <section className="lg:col-span-5 space-y-5">
            <div className="rounded-3xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-white dark:bg-[#141D19] p-6 space-y-4">
              <h2 className="text-base font-bold text-[#19382C] dark:text-[#DCEBE4]">
                حالة المستشعر والمعايرة
              </h2>

              {sensorStatus === 'active' ? (
                <p className="text-xs leading-relaxed text-[#2F6F58] dark:text-[#78B89F]">
                  مستشعر الاتجاه يعمل الآن بشكل مباشر (اتجاه الهاتف: {toArabicDigits(Math.round(heading || 0))}°). أدر الهاتف حتى ينطبق المؤشر على أعلى الشاشة.
                </p>
              ) : (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/25 bg-amber-950/10 p-4 text-xs leading-relaxed text-[#526D61] dark:text-amber-200/90">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-[#2F6F58] dark:text-[#78B89F] mt-0.5" />
                  <span>
                    مستشعر البوصلة المغناطيسية غير متاح أو غير مفعّل على هذا الجهاز. تعرض البوصلة حاليًا الزاوية الحقيقية المحسوبة فلكيًا ({toArabicDigits(Math.round(qiblaAngle || 0))}° من الشمال الحقيقي باتجاه {getArabicCardinalDirection(qiblaAngle || 0)}).
                  </span>
                </div>
              )}

              <div className="border-t border-[#2F6F58]/12 dark:border-[#5E9E85]/12 pt-4 space-y-2 text-xs leading-relaxed text-[#526D61] dark:text-[#B7C9C0]">
                <div className="font-bold text-[#19382C] dark:text-[#DCEBE4]">تعليمات معايرة البوصلة:</div>
                <p>١. أبعد الهاتف عن القطع المعدنية والأغطية المغناطيسية.</p>
                <p>٢. حرّك الهاتف في الهواء على شكل رقم (8) ثلاث مرات لمعايرة المستشعر.</p>
                <p>٣. ضع الهاتف في وضع أفقي مستوٍ أثناء قراءة الاتجاه.</p>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
