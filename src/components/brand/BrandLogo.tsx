import React from 'react';

interface LogoProps {
  className?: string;
  size?: number;
  hideText?: boolean;
  variant?: 'light' | 'dark';
}

// MarketBeacon Pro — Lighthouse Beacon (Navy #0A1628 + Gold #D4AF37)
// Matches ChatGPT generated sheet Image 1 — simplified for favicon legibility
const BrandLogo: React.FC<LogoProps> = ({
  className = "",
  size = 32,
  hideText = false,
  variant = 'dark'
}) => {
  const isDark = variant === 'dark';
  const navy = '#0A1628';
  const gold = '#D4AF37';

  return (
    <div className={`flex items-center space-x-3 ${className}`}>
      {/* Beacon Icon — Lighthouse + Candles + Beam */}
      <div
        className="relative flex items-center justify-center shrink-0 select-none"
        style={{ width: size, height: size }}
        aria-hidden
      >
        <svg
          viewBox="0 0 100 100"
          className="w-full h-full"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Outer circular arc — gap at top-right for beam */}
          <path
            d="M 18 58 A 38 38 0 1 1 82 18"
            stroke={isDark ? '#ffffff' : navy}
            strokeWidth="5"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M 84 28 A 38 38 0 0 1 86 52"
            stroke={isDark ? '#ffffff' : navy}
            strokeWidth="5"
            fill="none"
            strokeLinecap="round"
            opacity="0.95"
          />

          {/* Wave base */}
          <path
            d="M 12 84 C 22 76, 32 78, 42 84 C 52 90, 68 88, 88 74 C 78 82, 58 96, 38 90 C 22 86, 14 84, 12 84Z"
            fill={isDark ? '#ffffff' : navy}
          />
          <path
            d="M 18 88 C 28 82, 38 84, 48 88 C 58 92, 70 90, 82 82"
            stroke={isDark ? '#ffffff' : navy}
            strokeWidth="1.2"
            fill="none"
            opacity="0.35"
          />

          {/* Lighthouse tower */}
          <path
            d="M 38 78 L 40 34 L 60 34 L 62 78 Z"
            fill={isDark ? '#ffffff' : navy}
          />
          {/* Tower highlight (slight) */}
          <path
            d="M 48 34 L 52 34 L 51 78 L 47 78 Z"
            fill={isDark ? 'rgba(10,22,40,0.12)' : 'rgba(255,255,255,0.12)'}
          />
          {/* Lantern room */}
          <path d="M 42 34 L 38 26 L 62 26 L 58 34 Z" fill={isDark ? '#ffffff' : navy} />
          <path d="M 40 26 L 60 26 L 58 18 L 42 18 Z" fill={isDark ? '#ffffff' : navy} />
          {/* Roof */}
          <path d="M 36 18 L 50 6 L 64 18 Z" fill={isDark ? '#ffffff' : navy} />
          {/* Roof tip */}
          <circle cx={50} cy={7} r={1.8} fill={isDark ? '#ffffff' : navy} />
          {/* Light window */}
          <rect x={44} y={28} width={12} height={5} rx={1} fill={gold} opacity={0.95} />

          {/* Beacon beam — gold triangle */}
          <path d="M 58 27 L 92 12 L 92 42 Z" fill={gold} />

          {/* Candlesticks — simplified to 5 for legibility (matches refined spec) */}
          {/* Left group */}
          <g>
            <rect x={18} y={48} width={5} height={20} rx={0.8} fill={isDark ? '#ffffff' : navy} />
            <rect x={20} y={40} width={1.4} height={10} fill={isDark ? '#ffffff' : navy} />
            {/* Small gold wick tip */}
            <rect x={17.5} y={68} width={3} height={2.5} fill={gold} opacity={0} />
          </g>
          <g>
            <rect x={27} y={62} width={5} height={12} rx={0.8} fill={gold} />
            <rect x={29} y={54} width={1.4} height={10} fill={gold} />
          </g>
          {/* Center-right cluster */}
          <g>
            <rect x={66} y={50} width={5} height={18} rx={0.8} fill={gold} />
            <rect x={68} y={42} width={1.4} height={10} fill={gold} />
          </g>
          <g>
            <rect x={74} y={56} width={6} height={22} rx={0.8} fill={isDark ? '#ffffff' : navy} stroke={isDark ? navy : '#ffffff'} strokeWidth={isDark ? 0.6 : 0} />
            <rect x={76.7} y={48} width={1.4} height={10} fill={isDark ? '#ffffff' : navy} />
          </g>
          <g>
            <rect x={83.5} y={48} width={5} height={20} rx={0.8} fill={gold} />
            <rect x={85.5} y={40} width={1.4} height={10} fill={gold} />
          </g>
          {/* Tiny gold foot */}
          <path d="M 22 76 L 18 82 L 24 78 Z" fill={gold} />
        </svg>
      </div>

      {!hideText && (
        <div className="hidden sm:flex flex-col leading-none select-none -space-y-0.5">
          <div className="flex items-center gap-1 leading-none">
            <span className={`text-[17px] font-extrabold tracking-tight leading-none ${isDark ? 'text-white' : 'text-[#0A1628]'}`} style={{ fontFamily: 'Inter, Satoshi, Outfit, sans-serif' }}>
              Market<span style={{ color: gold }}>Beacon</span>
            </span>
            <span className="px-[6px] py-[3px] text-white text-[10px] font-black rounded-[6px] leading-none uppercase tracking-wider shadow-sm" style={{ background: isDark ? gold : navy, color: isDark ? navy : '#fff' }}>
              Pro
            </span>
          </div>
          <span className="text-[9.5px] tracking-[0.18em] font-medium leading-none mt-1" style={{ color: isDark ? '#E2E8F0' : '#64748b', fontFamily: 'Inter, Outfit, sans-serif' }}>
            Weekend ka system. Hafte bhar ka discipline.
          </span>
        </div>
      )}
    </div>
  );
};

export default BrandLogo;
