import React from 'react';

interface LogoProps {
  className?: string;
  size?: number;
  hideText?: boolean;
  variant?: 'light' | 'dark';
}

const BrandLogo: React.FC<LogoProps> = ({ className = '', size = 32, hideText = false, variant = 'dark' }) => {
  const onDarkBackground = variant === 'dark';
  const navy = '#0A1628';
  const gold = '#DDB52F';
  return <div className={`flex items-center gap-3 ${className}`} aria-label="MarketBeacon Pro">
    <img src="/brand-mark.svg" alt="" aria-hidden="true" width={size} height={size} className="shrink-0 select-none" style={{ width: size, height: size }}/>
    {!hideText && <div className="hidden sm:flex flex-col leading-none select-none">
      <div className="flex items-center gap-1 leading-none">
        <span className={`text-[17px] font-extrabold leading-none ${onDarkBackground ? 'text-white' : 'text-[#0A1628]'}`} style={{ fontFamily: 'Inter, Satoshi, Outfit, sans-serif', letterSpacing: 0 }}>
          Market<span style={{ color: gold }}>Beacon</span>
        </span>
        <span className="px-[6px] py-[3px] text-[10px] font-black rounded-[6px] leading-none uppercase shadow-sm" style={{ background: onDarkBackground ? gold : navy, color: onDarkBackground ? navy : '#fff', letterSpacing: 0 }}>
          Pro
        </span>
      </div>
      <span className="text-[9.5px] font-medium leading-none mt-1" style={{ color: onDarkBackground ? '#E2E8F0' : '#64748b', fontFamily: 'Inter, Outfit, sans-serif', letterSpacing: 0 }}>
        Weekend ka system. Hafte bhar ka discipline.
      </span>
    </div>}
  </div>;
};

export default BrandLogo;
