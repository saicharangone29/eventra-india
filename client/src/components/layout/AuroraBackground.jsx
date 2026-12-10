import React from 'react';
import { useTheme } from '../../context/ThemeContext.jsx';

export function AuroraBackground() {
  const { isDark } = useTheme();

  return (
    <div
      className={`fixed inset-0 -z-10 overflow-hidden pointer-events-none transition-colors duration-300 ${
        isDark ? 'bg-[#0D0F0E]' : 'bg-[#FAF8F4]'
      }`}
    >
      {/* Soft Botanical Emerald & Warm Marigold Ambient Wash */}
      <div
        className={`absolute -top-36 -left-32 w-[520px] h-[520px] rounded-full blur-3xl ${
          isDark ? 'opacity-30' : 'opacity-45'
        }`}
        style={{
          background: isDark
            ? 'radial-gradient(circle, rgba(16,185,129,0.22) 0%, rgba(13,15,14,0) 70%)'
            : 'radial-gradient(circle, rgba(16,185,129,0.14) 0%, rgba(250,248,244,0) 70%)'
        }}
      />
      <div
        className={`absolute -top-24 -right-32 w-[480px] h-[480px] rounded-full blur-3xl ${
          isDark ? 'opacity-25' : 'opacity-50'
        }`}
        style={{
          background: isDark
            ? 'radial-gradient(circle, rgba(245,158,11,0.18) 0%, rgba(13,15,14,0) 72%)'
            : 'radial-gradient(circle, rgba(245,158,11,0.13) 0%, rgba(250,248,244,0) 72%)'
        }}
      />
      {/* Subtle Swiss Architectural Hairline Grid */}
      <div
        className="absolute inset-0 opacity-[0.4]"
        style={{
          backgroundImage: isDark
            ? 'linear-gradient(to right, rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.035) 1px, transparent 1px)'
            : 'linear-gradient(to right, rgba(214,209,198,0.48) 1px, transparent 1px), linear-gradient(to bottom, rgba(214,209,198,0.48) 1px, transparent 1px)',
          backgroundSize: '64px 64px'
        }}
      />
    </div>
  );
}
