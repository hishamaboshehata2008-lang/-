import React from 'react';

type CornerPos = 'tr' | 'tl' | 'br' | 'bl';

/**
 * Delicate Islamic arabesque corner filigree with 8-pointed star accent.
 * Designed in muted sage/gold-inspired linework to frame cards gently without clutter.
 */
export const IslamicCornerFiligree: React.FC<{
  position: CornerPos;
  className?: string;
}> = ({ position, className = 'text-[#2F6F58]/22 dark:text-[#78B89F]/22' }) => {
  const posClasses: Record<CornerPos, string> = {
    tr: 'top-2.5 right-2.5',
    tl: 'top-2.5 left-2.5',
    br: 'bottom-2.5 right-2.5',
    bl: 'bottom-2.5 left-2.5',
  };

  const transforms: Record<CornerPos, string> = {
    tr: 'scale(1, 1)',
    tl: 'scale(-1, 1)',
    br: 'scale(1, -1)',
    bl: 'scale(-1, -1)',
  };

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 48 48"
      style={{ transform: transforms[position] }}
      className={`pointer-events-none absolute ${posClasses[position]} h-8 w-8 sm:h-10 sm:w-10 ${className}`}
    >
      {/* Outer pointed Islamic corner arch */}
      <path
        d="M44,3 L16,3 C8.8,3 3,8.8 3,16 L3,44"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      {/* Inner delicate arabesque curve */}
      <path
        d="M36,7.5 L17,7.5 C11.8,7.5 7.5,11.8 7.5,17 L7.5,36"
        fill="none"
        stroke="currentColor"
        strokeWidth="0.8"
        opacity="0.7"
      />
      {/* Corner foliate swirl */}
      <path
        d="M19,12 C15,12 12,15 12,19 C15.5,19 19,15.5 19,12 Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="0.9"
        opacity="0.85"
      />
      <circle cx="10.5" cy="10.5" r="1.6" fill="currentColor" opacity="0.75" />
    </svg>
  );
};

/**
 * Centered 8-point Rub el Hizb Islamic geometric divider with twin tapered hairlines.
 */
export const IslamicDivider: React.FC<{
  className?: string;
  label?: string;
}> = ({ className = 'text-[#2F6F58]/35 dark:text-[#78B89F]/35', label }) => {
  return (
    <div aria-hidden={!label} className={`flex items-center justify-center gap-3 ${className}`}>
      <span className="h-px flex-1 bg-gradient-to-l from-current to-transparent opacity-60" />
      <div className="flex items-center gap-2 shrink-0">
        <svg viewBox="0 0 32 32" className="h-5 w-5 shrink-0">
          <rect
            x="8"
            y="8"
            width="16"
            height="16"
            rx="1.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.25"
          />
          <rect
            x="8"
            y="8"
            width="16"
            height="16"
            rx="1.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.25"
            transform="rotate(45 16 16)"
          />
          <circle cx="16" cy="16" r="2.2" fill="currentColor" opacity="0.85" />
        </svg>
        {label && (
          <span className="text-xs font-bold tracking-wide text-[#19382C] dark:text-[#DCEBE4]">
            {label}
          </span>
        )}
        {label && (
          <svg viewBox="0 0 32 32" className="h-5 w-5 shrink-0">
            <rect
              x="8"
              y="8"
              width="16"
              height="16"
              rx="1.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.25"
            />
            <rect
              x="8"
              y="8"
              width="16"
              height="16"
              rx="1.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.25"
              transform="rotate(45 16 16)"
            />
            <circle cx="16" cy="16" r="2.2" fill="currentColor" opacity="0.85" />
          </svg>
        )}
      </div>
      <span className="h-px flex-1 bg-gradient-to-r from-current to-transparent opacity-60" />
    </div>
  );
};

/**
 * 8-pointed Islamic geometric rosette (Rub el Hizb) badge for numbering or emblems.
 */
export const IslamicRosetteBadge: React.FC<{
  children: React.ReactNode;
  className?: string;
  sizeClass?: string;
}> = ({
  children,
  className = 'text-[#2F6F58] dark:text-[#78B89F]',
  sizeClass = 'h-10 w-10',
}) => {
  return (
    <div className={`relative inline-flex shrink-0 items-center justify-center ${sizeClass} ${className}`}>
      <svg
        aria-hidden="true"
        viewBox="0 0 40 40"
        className="absolute inset-0 h-full w-full"
      >
        <rect
          x="8.5"
          y="8.5"
          width="23"
          height="23"
          rx="2.5"
          fill="currentColor"
          fillOpacity="0.08"
          stroke="currentColor"
          strokeOpacity="0.4"
          strokeWidth="1.2"
        />
        <rect
          x="8.5"
          y="8.5"
          width="23"
          height="23"
          rx="2.5"
          fill="currentColor"
          fillOpacity="0.08"
          stroke="currentColor"
          strokeOpacity="0.4"
          strokeWidth="1.2"
          transform="rotate(45 20 20)"
        />
      </svg>
      <span className="relative z-10 text-xs font-bold tabular-nums">{children}</span>
    </div>
  );
};

/**
 * Subtle pointed Moorish/Islamic arch frieze for top of hero cards and section headers.
 */
export const IslamicArchCrest: React.FC<{
  className?: string;
}> = ({ className = 'text-[#2F6F58]/30 dark:text-[#78B89F]/30' }) => {
  return (
    <div aria-hidden="true" className={`flex items-center justify-center ${className}`}>
      <svg viewBox="0 0 220 24" className="h-5 w-44 sm:w-56">
        <path
          d="M4,18 L76,18 C90,18 98,10 110,3 C122,10 130,18 144,18 L216,18"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d="M28,21 L82,21 C94,21 102,15 110,9 C118,15 126,21 138,21 L192,21"
          fill="none"
          stroke="currentColor"
          strokeWidth="0.75"
          opacity="0.65"
        />
        <polygon
          points="110,11 113.5,14.5 110,18 106.5,14.5"
          fill="currentColor"
          opacity="0.85"
        />
      </svg>
    </div>
  );
};
