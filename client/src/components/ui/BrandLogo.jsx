import React, { useId } from 'react';
import { useTheme } from '../../context/ThemeContext.jsx';

export function BrandLogo({
  size = 'md',
  showTagline = true,
  tagline = 'Curated Live Stages',
  inverted = false
}) {
  const uid = useId().replace(/:/g, '');
  const { isDark } = useTheme();
  const useLightText = inverted || isDark;

  const sizes = {
    sm: { box: 'w-8 h-8 rounded-[10px]', text: 'text-[17px]', sub: 'text-[9px]' },
    md: { box: 'w-10 h-10 rounded-xl', text: 'text-[20px]', sub: 'text-[10px]' },
    lg: { box: 'w-12 h-12 rounded-2xl', text: 'text-2xl', sub: 'text-[11px]' }
  };
  const cfg = sizes[size] || sizes.md;

  const bgId = `ev-bg-${uid}`;
  const haloId = `ev-halo-${uid}`;
  const goldId = `ev-gold-${uid}`;
  const rimId = `ev-rim-${uid}`;

  return (
    <div className="inline-flex items-center gap-3 select-none group">
      <div
        className={`${cfg.box} shrink-0 overflow-hidden shadow-sm ring-1 ring-[#065F46]/20 dark:ring-emerald-400/25 transition-transform duration-200 group-hover:scale-[1.03]`}
      >
        <svg viewBox="0 0 64 64" fill="none" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id={bgId} x1="6" y1="2" x2="58" y2="62" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#032D22" />
              <stop offset="52%" stopColor="#065F46" />
              <stop offset="100%" stopColor="#059669" />
            </linearGradient>
            <linearGradient id={rimId} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#A7F3D0" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#FBBF24" stopOpacity="0.25" />
            </linearGradient>
            <radialGradient id={haloId} cx="32" cy="29" r="22" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#065F46" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={goldId} x1="25" y1="20" x2="39" y2="38" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF3C7" />
              <stop offset="50%" stopColor="#FBBF24" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>
          </defs>

          <rect x="0" y="0" width="64" height="64" rx="16" fill={`url(#${bgId})`} />
          <rect x="1" y="1" width="62" height="62" rx="15" stroke={`url(#${rimId})`} strokeWidth="1.5" />
          <circle cx="32" cy="29" r="22" fill={`url(#${haloId})`} />

          {/* Proscenium Stage Canopy */}
          <path
            d="M15.5 24.5C21.5 16.8 42.5 16.8 48.5 24.5"
            stroke="#FFFFFF"
            strokeWidth="4.5"
            strokeLinecap="round"
          />

          {/* Radiant Stage Spotlight Star */}
          <path
            d="M32 21L34.45 26.55L40 29L34.45 31.45L32 37L29.55 31.45L24 29L29.55 26.55L32 21Z"
            fill={`url(#${goldId})`}
          />
          <circle cx="32" cy="29" r="1.4" fill="#FFFFFF" />

          {/* Amphitheater Tiered Seating Arcs */}
          <path
            d="M17.5 39.2C23.8 44.6 40.2 44.6 46.5 39.2"
            stroke="#FFFFFF"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <path
            d="M23.5 46.8C27.8 50.2 36.2 50.2 40.5 46.8"
            stroke="#A7F3D0"
            strokeWidth="3.6"
            strokeLinecap="round"
          />
        </svg>
      </div>

      <div className="leading-none">
        <div className="flex items-center gap-1.5">
          <span
            className={`font-display font-extrabold tracking-[-0.035em] ${cfg.text} ${
              useLightText ? 'text-[#F3F1EC]' : 'text-[#141413]'
            }`}
          >
            Eventra
          </span>
          <svg viewBox="0 0 12 12" className="w-2.5 h-2.5 shrink-0" aria-hidden="true">
            <path d="M6 0L7.5 4.5L12 6L7.5 7.5L6 12L4.5 7.5L0 6L4.5 4.5L6 0Z" fill="#D97706" />
          </svg>
        </div>
        {showTagline && (
          <span
            className={`hidden sm:block ${cfg.sub} uppercase tracking-[0.18em] font-semibold mt-1 ${
              useLightText ? 'text-[#A3A098]' : 'text-[#6B6B73]'
            }`}
          >
            {tagline}
          </span>
        )}
      </div>
    </div>
  );
}
