import React, { useEffect, useState } from 'react';
import { Volume2 } from 'lucide-react';

interface SplashScreenProps {
  welcomeSoundEnabled: boolean;
  onTriggerWelcomeSound: () => void;
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  welcomeSoundEnabled,
  onTriggerWelcomeSound,
  onComplete,
}) => {
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => setFadingOut(true), 1650);
    const doneTimer = window.setTimeout(() => onComplete(), 2050);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onComplete]);

  const handleEnter = () => {
    if (welcomeSoundEnabled) {
      onTriggerWelcomeSound();
    }
    onComplete();
  };

  return (
    <div
      dir="rtl"
      onClick={handleEnter}
      role="presentation"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#0C110F] text-[#EBF2EE] transition-opacity duration-400 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Radial Sage Ambient Illumination */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-[440px] w-[440px] rounded-full bg-[radial-gradient(circle,rgba(94,158,133,0.18)_0%,rgba(94,158,133,0.05)_48%,transparent_72%)] animate-noor-glow"
      />

      {/* Subtle Islamic Geometric SVG Ring */}
      <div className="relative flex flex-col items-center animate-noor-in">
        <div className="relative flex h-44 w-44 items-center justify-center">
          <svg
            aria-hidden="true"
            viewBox="0 0 200 200"
            className="absolute inset-0 h-full w-full text-[#78B89F]/40"
          >
            <rect
              x="28"
              y="28"
              width="144"
              height="144"
              rx="10"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
            />
            <rect
              x="28"
              y="28"
              width="144"
              height="144"
              rx="10"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              transform="rotate(45 100 100)"
            />
            <circle cx="100" cy="100" r="88" fill="none" stroke="currentColor" strokeWidth="0.6" strokeDasharray="3 5" />
          </svg>

          <div className="relative h-28 w-28 overflow-hidden rounded-full border border-[#78B89F]/45 bg-[#101614] shadow-[0_0_45px_rgba(94,158,133,0.2)]">
            <img
              src="/src/assets/images/noor_quran_emblem_1797607559887.jpg"
              alt="شعار نور"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
        </div>

        <h1 className="mt-6 font-display text-4xl font-bold tracking-wide text-[#DCEBE4]">
          نُور <span className="mx-1.5 text-[#78B89F]/55 font-light">|</span> NOOR
        </h1>
        <p className="mt-2 text-sm text-[#96ACA1]">
          القرآن الكريم · التلاوات · التفسير · المواقيت · الأذكار
        </p>
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleEnter();
        }}
        className="mt-10 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#5E9E85]/30 bg-[#3B8067]/15 px-5 py-2 text-xs font-semibold text-[#DCEBE4] hover:bg-[#3B8067]/28 transition-colors"
      >
        <Volume2 className="h-4 w-4 text-[#78B89F]" />
        <span>دخول مع الترحيب الصوتي</span>
      </button>
    </div>
  );
};
