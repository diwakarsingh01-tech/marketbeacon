import React from 'react';

interface LogoProps {
  className?: string;
  size?: number;
  hideText?: boolean;
  variant?: 'light' | 'dark' | 'auto';
}

const BrandLogo: React.FC<LogoProps> = ({
  className = '',
  size = 32,
  hideText = false,
  variant = 'auto',
}) => {
  const forceOnDark = variant === 'dark';

  return (
    <div className={`flex items-center gap-3 ${className}`} aria-label="MarketBeacon Pro">
      <img
        src="/brand-mark.svg"
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        className="shrink-0 select-none"
        style={{ width: size, height: size }}
      />
      {!hideText && (
        <div className="hidden sm:flex flex-col leading-none select-none">
          <div className="flex items-center gap-1.5 leading-none">
            <span
              className={`text-[17px] font-extrabold leading-none tracking-tight ${
                forceOnDark ? 'text-white' : 'text-[var(--foreground)]'
              }`}
            >
              Market
              <span className={forceOnDark ? 'text-[#34d399]' : 'text-[var(--primary)]'}>
                Beacon
              </span>
            </span>
            <span
              className={`px-1.5 py-0.5 text-xs font-black rounded-md leading-none uppercase shadow-sm ${
                forceOnDark
                  ? 'bg-[#34d399] text-[#022c22]'
                  : 'bg-[var(--primary)] text-[var(--primary-foreground)]'
              }`}
            >
              Pro
            </span>
          </div>
          <span
            className={`text-xs font-medium leading-none mt-1 ${
              forceOnDark ? 'text-slate-300' : 'text-[var(--muted-foreground)]'
            }`}
          >
            Weekend ka system. Hafte bhar ka discipline.
          </span>
        </div>
      )}
    </div>
  );
};

export default BrandLogo;
