import React from 'react';

interface LogoProps {
  className?: string;
  compact?: boolean;
}

export const RecyrcleLogo: React.FC<LogoProps> = ({ className = '', compact = false }) => {
  return (
    <div className={`inline-flex items-center gap-4 select-none ${className}`}>
      <svg
        viewBox="0 0 64 64"
        className={compact ? 'w-9 h-9 shrink-0' : 'w-14 h-14 shrink-0'}
        aria-hidden="true"
      >
        <rect
          x="4"
          y="4"
          width="56"
          height="56"
          fill="none"
          stroke="rgba(230,225,214,0.28)"
          strokeWidth="1.2"
        />
        {/* Impossible Penrose-inspired staircase steps */}
        <path
          d="M14 46 H26 V38 H34 V30 H42 V22 H50"
          fill="none"
          stroke="#e6e1d6"
          strokeWidth="2.2"
          strokeLinecap="square"
        />
        <path
          d="M14 26 L28 14 L50 38"
          fill="none"
          stroke="#8c1d1d"
          strokeWidth="1.8"
          strokeLinecap="square"
        />
        {/* Luminous doorway slit */}
        <rect x="27" y="16" width="5" height="10" fill="#f5b963" opacity="0.85" />
      </svg>
      <div className="flex flex-col">
        <span
          className={`font-display tracking-[0.22em] text-[#e6e1d6] leading-none ${
            compact ? 'text-xl' : 'text-4xl md:text-5xl'
          }`}
        >
          RECYRCLE
        </span>
        {!compact && (
          <span className="mt-2 text-xs md:text-sm tracking-[0.18em] text-[#9aa09b] uppercase">
            Nothing is where it belongs
          </span>
        )}
      </div>
    </div>
  );
};
