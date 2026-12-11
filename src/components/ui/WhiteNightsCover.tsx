import React from 'react';

export const WhiteNightsCover: React.FC<{ className?: string }> = ({ className = '' }) => {
  return (
    <div
      className={`relative w-[96px] h-[134px] sm:w-[108px] sm:h-[152px] rounded-xl overflow-hidden shadow-md shrink-0 border border-[#C1A46B]/30 bg-[#141B24] select-none ${className}`}
    >
      {/* Night Sky & Canal Gradient */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#0a1128] via-[#101f42] to-[#1a2d5a]" />

      {/* City Bridge & Streetlights Glow */}
      <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 140" fill="none">
        {/* Distant Spire & St. Petersburg silhouettes */}
        <polygon points="50,25 52,48 48,48" fill="#1b2a47" />
        <rect x="25" y="45" width="50" height="20" fill="#0d1b33" opacity="0.8" />
        <path d="M0,65 Q50,55 100,65 L100,90 L0,90 Z" fill="#091426" />

        {/* Bridge arch */}
        <path d="M0,85 Q50,75 100,85 L100,140 L0,140 Z" fill="#050c17" />
        <path d="M10,88 Q50,80 90,88" stroke="#1e293b" strokeWidth="1.5" />

        {/* Street Lamps Glowing */}
        <circle cx="28" cy="72" r="8" fill="#fbbf24" opacity="0.35" filter="blur(2px)" />
        <circle cx="28" cy="72" r="2.5" fill="#fef3c7" />
        <line x1="28" y1="72" x2="28" y2="86" stroke="#475569" strokeWidth="1" />

        <circle cx="72" cy="74" r="8" fill="#fbbf24" opacity="0.3" filter="blur(2px)" />
        <circle cx="72" cy="74" r="2.2" fill="#fef3c7" />
        <line x1="72" y1="74" x2="72" y2="87" stroke="#475569" strokeWidth="1" />

        {/* Lone silhouette walking */}
        <ellipse cx="48" cy="83" rx="2" ry="2.2" fill="#020617" />
        <path d="M46,85 L50,85 L51,96 L45,96 Z" fill="#020617" />

        {/* Water reflection */}
        <ellipse cx="48" cy="115" rx="35" ry="12" fill="#38bdf8" opacity="0.12" filter="blur(4px)" />
      </svg>

      {/* Top Persian Title */}
      <div className="absolute top-2 inset-x-0 text-center px-1">
        <span className="text-[10px] sm:text-[11px] font-bold text-white drop-shadow-md tracking-tight block">
          شب‌های روشن
        </span>
        <span className="text-[6px] text-slate-300 block opacity-80">FYODOR DOSTOEVSKY</span>
      </div>

      {/* Bottom English / Author Label */}
      <div className="absolute bottom-1.5 inset-x-0 text-center px-1">
        <div className="text-[7px] text-amber-200/90 font-serif tracking-wider uppercase">
          White Nights
        </div>
        <div className="text-[5.5px] text-slate-400">فئودور داستایفسکی</div>
      </div>
    </div>
  );
};
