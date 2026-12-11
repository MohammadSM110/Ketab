import React from 'react';

/**
 * EditorialBackground (BotanicalEditorialBackground)
 *
 * Implements the authoritative KetabGap editorial atmosphere matching WebLayout:
 * - Warm Bone paper canvas (#F2EEE5) with subtle Matte Gold (#C1A46B) top radiance.
 * - Deep Ink Canvas (#141B24) in dark mode with restrained warm gold glow.
 */
export const BotanicalEditorialBackground: React.FC = () => {
  return (
    <div
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Base Editorial Canvas */}
      <div className="absolute inset-0 bg-[#F2EEE5] dark:bg-[#141B24] transition-colors duration-500" />

      {/* Top Ambient Warm Gold Glow - Light Mode */}
      <div
        className="absolute inset-x-0 top-0 h-[440px] dark:hidden transition-opacity duration-500"
        style={{
          background:
            'radial-gradient(ellipse 85% 40% at 50% 0%, rgba(193,164,107,0.16) 0%, rgba(242,238,229,0.2) 55%, transparent 85%)',
        }}
      />

      {/* Top Ambient Warm Gold Glow - Dark Mode */}
      <div
        className="absolute inset-x-0 top-0 h-[440px] hidden dark:block transition-opacity duration-500"
        style={{
          background:
            'radial-gradient(ellipse 80% 40% at 50% 0%, rgba(193,164,107,0.08) 0%, transparent 75%)',
        }}
      />
    </div>
  );
};

