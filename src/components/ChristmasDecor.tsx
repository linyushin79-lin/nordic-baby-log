import React from 'react';

/**
 * Tilted Nordic Santa hat with fluffy white trim & pom-pom.
 * Used on baby avatar top-right corner and active BottomNav icon.
 */
export const SantaHatSvg: React.FC<{ className?: string }> = ({ className = 'w-6 h-5' }) => (
  <svg
    viewBox="0 0 36 30"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none ${className}`}
  >
    {/* Hat body */}
    <path
      d="M6 21C8.2 11.2 15.6 5.2 24.4 6.4C28.4 7 31.3 10.2 31.6 14.3C29.1 12.1 26.2 11.7 23.6 12.9C24.5 15.8 25.1 18.8 25.6 21.5L6 21Z"
      fill="#C9564B"
      className="dark:fill-[#D76B60]"
    />
    {/* Soft shading */}
    <path
      d="M15.5 7.4C19.6 6.8 23.8 8.3 26.4 11.5C24.2 11.1 21.9 11.6 20 13.1C18.5 11.4 17 9.3 15.5 7.4Z"
      fill="#B2443A"
      opacity="0.35"
    />
    {/* White fluffy brim */}
    <rect
      x="3.5"
      y="19.5"
      width="24"
      height="6"
      rx="3"
      fill="#FFFDF9"
      stroke="#E6DFD5"
      strokeWidth="1"
      className="dark:fill-[#F3EEE7] dark:stroke-[#B8B0A5]"
    />
    {/* Pom-pom */}
    <circle
      cx="31.3"
      cy="14.4"
      r="3.2"
      fill="#FFFDF9"
      stroke="#E6DFD5"
      strokeWidth="0.9"
      className="dark:fill-[#F3EEE7] dark:stroke-[#B8B0A5]"
    />
  </svg>
);

/**
 * Interactive Nordic mini Christmas diorama placed to the right of "+ 新增寶寶":
 * Twinkling pine tree + wrapped gifts + adorable mini reindeer & snowman.
 */
export const ChristmasMiniDioramaSvg: React.FC<{ className?: string }> = ({
  className = 'w-[96px] h-[44px]',
}) => (
  <svg
    viewBox="0 0 112 50"
    fill="none"
    aria-hidden="true"
    className={`select-none ${className}`}
  >
    {/* Soft snowy ground hill */}
    <path
      d="M4 46C22 39 46 38 66 41C84 43 98 40 108 45V49H4V46Z"
      fill="#EDF3EE"
      className="dark:fill-[#2B3732]"
    />

    {/* Left Gift Box (Cream + Berry Ribbon) */}
    <g transform="translate(8, 34)">
      <rect x="0" y="3" width="11" height="9" rx="1.8" fill="#F4E3CC" className="dark:fill-[#C9B396]" />
      <rect x="4.4" y="3" width="2.2" height="9" fill="#C9564B" className="dark:fill-[#D76B60]" />
      <rect x="0" y="6.4" width="11" height="2" fill="#C9564B" className="dark:fill-[#D76B60]" />
      <path d="M5.5 3C3.8 1 2.2 1.8 3.2 3M5.5 3C7.2 1 8.8 1.8 7.8 3" stroke="#C9564B" strokeWidth="1.2" strokeLinecap="round" />
    </g>

    {/* Center Mini Nordic Christmas Tree */}
    <g transform="translate(24, 3)">
      {/* Trunk */}
      <rect x="13" y="34" width="5" height="7" rx="1.2" fill="#8E6748" />
      {/* Tree tiers */}
      <path d="M15.5 18L3 36H28L15.5 18Z" fill="#4E7A61" className="dark:fill-[#5E9074]" />
      <path d="M15.5 11L5.5 27H25.5L15.5 11Z" fill="#5D8C71" className="dark:fill-[#6FA385]" />
      <path d="M15.5 5L8.2 18.5H22.8L15.5 5Z" fill="#6D9E82" className="dark:fill-[#7FB596]" />
      {/* Snow tips */}
      <path d="M13 10.5L15.5 6.2L18 10.5C16.8 11.2 14.2 11.2 13 10.5Z" fill="#FFFDF9" opacity="0.72" />
      {/* Top Warm Gold Star */}
      <path
        d="M15.5 0.6L16.7 3.1L19.4 3.5L17.4 5.4L17.9 8.1L15.5 6.8L13.1 8.1L13.6 5.4L11.6 3.5L14.3 3.1L15.5 0.6Z"
        fill="#E8B85C"
        className="xmas-twinkle dark:fill-[#F3CC7E]"
      />
      {/* Twinkling Lights (warm gold, berry red, soft mint) */}
      <circle
        cx="12.2"
        cy="15.5"
        r="1.7"
        fill="#F4C76B"
        className="xmas-twinkle"
        style={{ animationDelay: '0.1s' }}
      />
      <circle
        cx="19.2"
        cy="17.8"
        r="1.6"
        fill="#D66256"
        className="xmas-twinkle"
        style={{ animationDelay: '0.8s' }}
      />
      <circle
        cx="10.8"
        cy="24.5"
        r="1.7"
        fill="#D66256"
        className="xmas-twinkle"
        style={{ animationDelay: '1.3s' }}
      />
      <circle
        cx="16.4"
        cy="23.2"
        r="1.8"
        fill="#F6D17D"
        className="xmas-twinkle"
        style={{ animationDelay: '0.45s' }}
      />
      <circle
        cx="21.2"
        cy="31.2"
        r="1.7"
        fill="#F4C76B"
        className="xmas-twinkle"
        style={{ animationDelay: '1.65s' }}
      />
      <circle
        cx="12.5"
        cy="32"
        r="1.6"
        fill="#AEE0C5"
        className="xmas-twinkle"
        style={{ animationDelay: '1.05s' }}
      />
    </g>

    {/* Small Right Gift under tree (Sage + Gold) */}
    <g transform="translate(53, 36)">
      <rect x="0" y="2" width="9" height="8" rx="1.6" fill="#7FA393" className="dark:fill-[#688B7C]" />
      <rect x="3.6" y="2" width="1.8" height="8" fill="#E8B85C" />
      <rect x="0" y="5" width="9" height="1.8" fill="#E8B85C" />
    </g>

    {/* Cute Mini Reindeer */}
    <g transform="translate(65, 20)">
      {/* Antlers */}
      <path d="M8.5 5.5L6.5 1.5M7.5 3.5L5 3.2" stroke="#7E593F" strokeWidth="1.3" strokeLinecap="round" className="dark:stroke-[#B58C6F]" />
      <path d="M13.5 5.5L15.5 1.5M14.5 3.5L17 3.2" stroke="#7E593F" strokeWidth="1.3" strokeLinecap="round" className="dark:stroke-[#B58C6F]" />
      {/* Body & legs */}
      <ellipse cx="14.5" cy="18.5" rx="6.2" ry="4.4" fill="#B58460" className="dark:fill-[#C49470]" />
      <line x1="11.2" y1="21.5" x2="11.2" y2="26.2" stroke="#8C6042" strokeWidth="1.7" strokeLinecap="round" />
      <line x1="17.8" y1="21.5" x2="17.8" y2="26.2" stroke="#8C6042" strokeWidth="1.7" strokeLinecap="round" />
      {/* Scarf */}
      <path d="M8.5 14.8C10.5 16.2 13.8 16.2 15.2 14.8" stroke="#C9564B" strokeWidth="2.4" strokeLinecap="round" />
      {/* Head */}
      <circle cx="11" cy="10.2" r="5.2" fill="#C4936E" className="dark:fill-[#CFA07D]" />
      {/* Ears */}
      <ellipse cx="6.2" cy="8.5" rx="2" ry="1.2" transform="rotate(-24 6.2 8.5)" fill="#B58460" />
      <ellipse cx="15.8" cy="8.5" rx="2" ry="1.2" transform="rotate(24 15.8 8.5)" fill="#B58460" />
      {/* Eyes */}
      <circle cx="9.2" cy="9.6" r="0.85" fill="#2F3E36" />
      <circle cx="12.8" cy="9.6" r="0.85" fill="#2F3E36" />
      {/* Cute glowing red nose */}
      <circle cx="11" cy="11.8" r="1.45" fill="#D4574C" />
    </g>

    {/* Mini Smiling Snowman */}
    <g transform="translate(88, 22)">
      {/* Lower body */}
      <circle cx="9.5" cy="19.2" r="6" fill="#FFFDF9" stroke="#DCE3DE" strokeWidth="1" className="dark:fill-[#ECE8E1] dark:stroke-[#8E9B94]" />
      {/* Head */}
      <circle cx="9.5" cy="10.5" r="4.4" fill="#FFFDF9" stroke="#DCE3DE" strokeWidth="1" className="dark:fill-[#ECE8E1] dark:stroke-[#8E9B94]" />
      {/* Scarf */}
      <path d="M6 14.3H13" stroke="#C9564B" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M11.4 14.5L12.6 18.2" stroke="#C9564B" strokeWidth="1.8" strokeLinecap="round" />
      {/* Mini Pine Beanie */}
      <path d="M5.6 8.2C6.4 4.8 12.6 4.8 13.4 8.2H5.6Z" fill="#5D8C71" />
      <circle cx="9.5" cy="4.4" r="1.3" fill="#FFFDF9" />
      {/* Face */}
      <circle cx="8" cy="10.1" r="0.7" fill="#2F3E36" />
      <circle cx="11" cy="10.1" r="0.7" fill="#2F3E36" />
      <path d="M9.5 11L12.4 11.7L9.5 12.2Z" fill="#E08E4D" />
      {/* Buttons */}
      <circle cx="9.5" cy="18.2" r="0.75" fill="#5D8C71" />
      <circle cx="9.5" cy="20.8" r="0.75" fill="#5D8C71" />
    </g>
  </svg>
);

/**
 * Red-and-white striped mini candy cane (for the Milk quick-action icon).
 */
export const CandyCaneSvg: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={`pointer-events-none ${className}`}>
    <path
      d="M7.5 17.5V7.6C7.5 4.9 9.5 3 12 3C14.3 3 16 4.6 16 6.8"
      stroke="#FFFDF9"
      strokeWidth="3.6"
      strokeLinecap="round"
    />
    <path
      d="M7.5 17.5V7.6C7.5 4.9 9.5 3 12 3C14.3 3 16 4.6 16 6.8"
      stroke="#CF594E"
      strokeWidth="3"
      strokeLinecap="round"
      strokeDasharray="2.4 2.6"
    />
  </svg>
);

/**
 * Cute mini red-and-green Christmas stocking (for Diaper / Bath icons).
 */
export const ChristmasStockingSvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={`pointer-events-none ${className}`}>
    {/* Cuff */}
    <rect x="6.5" y="2.5" width="8.5" height="3.2" rx="1.4" fill="#FFFDF9" stroke="#DCE2DD" strokeWidth="0.7" />
    {/* Leg + Toe */}
    <path
      d="M7.5 5.7H14V11.8C14 14.7 11.8 17 8.8 17H6.2C4.5 17 3.3 15.8 3.3 14.2C3.3 12.7 4.4 11.6 6 11.5L7.5 11.4V5.7Z"
      fill="#C9564B"
      className="dark:fill-[#D76B60]"
    />
    {/* Pine green heel & toe trim */}
    <path d="M5.6 11.6C4.2 11.8 3.3 12.8 3.3 14.2C3.3 15.7 4.4 16.9 6 17V11.6H5.6Z" fill="#5B8A6F" />
    <rect x="7.5" y="7.5" width="6.5" height="1.6" fill="#5B8A6F" />
  </svg>
);

/**
 * Nordic holly leaves + berries + gently swaying warm gold bell
 * (for Handover Pin Card & Today's Timeline headers).
 */
export const HollyBellSvg: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 26 24" fill="none" aria-hidden="true" className={`pointer-events-none shrink-0 ${className}`}>
    {/* Left holly leaf */}
    <path
      d="M12.5 8.5C9.5 5.2 4.8 4.8 2 6.8C3.5 9.8 6.8 11.8 11.2 10.6L12.5 8.5Z"
      fill="#56856B"
      className="dark:fill-[#6FA385]"
    />
    {/* Right holly leaf */}
    <path
      d="M13.5 8.5C16.5 5.2 21.2 4.8 24 6.8C22.5 9.8 19.2 11.8 14.8 10.6L13.5 8.5Z"
      fill="#4A765D"
      className="dark:fill-[#5E9174]"
    />
    {/* Swaying golden bell */}
    <g className="xmas-bell-sway">
      <path
        d="M13 8.8C10.4 8.8 8.8 10.7 8.4 13.8L7.2 17.3H18.8L17.6 13.8C17.2 10.7 15.6 8.8 13 8.8Z"
        fill="#E5B454"
        className="dark:fill-[#F0C673]"
      />
      <circle cx="13" cy="18.4" r="1.6" fill="#C68E35" className="dark:fill-[#D9A74E]" />
    </g>
    {/* Twin berry accents */}
    <circle cx="11.6" cy="8.8" r="1.7" fill="#CC564B" />
    <circle cx="14.5" cy="8.8" r="1.7" fill="#D9665B" />
  </svg>
);

/**
 * Clean minimal Nordic Christmas tree icon (used in Settings & speech bubble).
 */
export const ChristmasTreeIconSvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
    <rect x="8.8" y="15.2" width="2.4" height="3.2" rx="0.8" fill="#8E6748" />
    <path d="M10 3.2L4.2 11.4H7.2L3.5 15.8H16.5L12.8 11.4H15.8L10 3.2Z" fill="#5A8A6F" className="dark:fill-[#73A88A]" />
    <circle cx="10" cy="2.4" r="1.4" fill="#E8B85C" />
    <circle cx="8.6" cy="10.4" r="0.95" fill="#D66256" />
    <circle cx="11.8" cy="13.2" r="0.95" fill="#F4C76B" />
  </svg>
);

/**
 * Delicate snowdrift crest wave + subtle warm shimmer dots along the top edge of BottomNav.
 */
export const NavSnowCrestSvg: React.FC = () => (
  <div
    aria-hidden="true"
    className="pointer-events-none absolute inset-x-0 -top-[9px] h-[11px] overflow-hidden"
  >
    <svg
      viewBox="0 0 400 14"
      preserveAspectRatio="none"
      className="w-full h-full block"
      fill="none"
    >
      {/* Gentle snowdrifts */}
      <path
        d="M0 14V7.5C28 2.2 58 2.5 88 7.2C118 11.8 152 3 190 6.5C228 10 264 2.4 304 6.8C342 10.8 372 3.2 400 7V14H0Z"
        fill="#FFFFFF"
        fillOpacity="0.88"
        className="dark:fill-[#2B3732] dark:fill-opacity-90"
      />
      {/* Delicate shimmer garland line */}
      <path
        d="M0 7.5C28 2.2 58 2.5 88 7.2C118 11.8 152 3 190 6.5C228 10 264 2.4 304 6.8C342 10.8 372 3.2 400 7"
        stroke="#D8E5DF"
        strokeWidth="1.1"
        className="dark:stroke-[#496157]"
      />
      {/* Subtle warm fairy-light dots */}
      <circle cx="48" cy="4.4" r="1.5" fill="#E8B85C" opacity="0.8" />
      <circle cx="136" cy="7.2" r="1.4" fill="#D66B60" opacity="0.65" />
      <circle cx="212" cy="6.8" r="1.5" fill="#E8B85C" opacity="0.8" />
      <circle cx="294" cy="5.6" r="1.4" fill="#6FA385" opacity="0.75" />
      <circle cx="362" cy="5.5" r="1.5" fill="#E8B85C" opacity="0.8" />
    </svg>
  </div>
);

/**
 * Tiny non-intrusive Christmas micro-charms for inactive BottomNav tabs.
 */
export const NavMiniCharmSvg: React.FC<{
  kind: 'snowflake' | 'star' | 'stocking' | 'holly';
  className?: string;
}> = ({ kind, className = 'w-2.5 h-2.5' }) => {
  if (kind === 'star') {
    return (
      <svg viewBox="0 0 12 12" fill="none" aria-hidden="true" className={`pointer-events-none ${className}`}>
        <path
          d="M6 1L7.3 4.3L10.8 4.6L8.1 6.9L8.9 10.3L6 8.5L3.1 10.3L3.9 6.9L1.2 4.6L4.7 4.3L6 1Z"
          fill="#E5B454"
          className="dark:fill-[#F0C673]"
        />
      </svg>
    );
  }
  if (kind === 'stocking') {
    return (
      <svg viewBox="0 0 12 12" fill="none" aria-hidden="true" className={`pointer-events-none ${className}`}>
        <rect x="4" y="1.2" width="5" height="2" rx="0.8" fill="#FFFDF9" stroke="#CBD5CE" strokeWidth="0.6" />
        <path d="M4.5 3.2H8.5V7.2C8.5 9 7.2 10.4 5.3 10.4H3.8C2.7 10.4 2 9.6 2 8.7C2 7.8 2.7 7.1 3.7 7.1H4.5V3.2Z" fill="#CF5C51" />
      </svg>
    );
  }
  if (kind === 'holly') {
    return (
      <svg viewBox="0 0 12 12" fill="none" aria-hidden="true" className={`pointer-events-none ${className}`}>
        <path d="M5.5 6.5C3.5 4.2 1.8 4.4 1 6C2.2 7.8 4 8.4 5.5 7.2Z" fill="#5D8C71" />
        <path d="M6.5 6.5C8.5 4.2 10.2 4.4 11 6C9.8 7.8 8 8.4 6.5 7.2Z" fill="#4E7A61" />
        <circle cx="6" cy="7.2" r="1.4" fill="#CF5C51" />
      </svg>
    );
  }
  // snowflake
  return (
    <svg viewBox="0 0 12 12" fill="none" aria-hidden="true" className={`pointer-events-none ${className}`}>
      <path
        d="M6 1.2V10.8M1.8 3.6L10.2 8.4M10.2 3.6L1.8 8.4"
        stroke="#8BB0C2"
        strokeWidth="1.2"
        strokeLinecap="round"
        className="dark:stroke-[#A8CEE0]"
      />
      <circle cx="6" cy="6" r="1.2" fill="#FFFFFF" className="dark:fill-[#D8EDF7]" />
    </svg>
  );
};

interface SnowFlakeSpec {
  leftPct: number;
  sizePx: number;
  durationSec: number;
  delaySec: number;
  driftPx: number;
  opacity: number;
  isStar: boolean;
}

// 15 calm, low-CPU translucent snowflakes & star sparkles
const AMBIENT_SNOWFLAKES: SnowFlakeSpec[] = [
  { leftPct: 5, sizePx: 10, durationSec: 13.5, delaySec: -2, driftPx: 14, opacity: 0.55, isStar: false },
  { leftPct: 12, sizePx: 8, durationSec: 16.5, delaySec: -8, driftPx: -12, opacity: 0.42, isStar: true },
  { leftPct: 19, sizePx: 11, durationSec: 12.8, delaySec: -4, driftPx: 16, opacity: 0.5, isStar: false },
  { leftPct: 26, sizePx: 7, durationSec: 18, delaySec: -11, driftPx: -10, opacity: 0.38, isStar: false },
  { leftPct: 33, sizePx: 9, durationSec: 14.5, delaySec: -1, driftPx: 12, opacity: 0.48, isStar: true },
  { leftPct: 41, sizePx: 12, durationSec: 15.8, delaySec: -6, driftPx: -15, opacity: 0.45, isStar: false },
  { leftPct: 48, sizePx: 8, durationSec: 13.2, delaySec: -9, driftPx: 10, opacity: 0.4, isStar: false },
  { leftPct: 55, sizePx: 10, durationSec: 17.2, delaySec: -3, driftPx: -14, opacity: 0.52, isStar: true },
  { leftPct: 62, sizePx: 9, durationSec: 14, delaySec: -12, driftPx: 15, opacity: 0.46, isStar: false },
  { leftPct: 69, sizePx: 11, durationSec: 16.2, delaySec: -5, driftPx: -11, opacity: 0.5, isStar: false },
  { leftPct: 76, sizePx: 7, durationSec: 13.8, delaySec: -7, driftPx: 13, opacity: 0.42, isStar: true },
  { leftPct: 82, sizePx: 10, durationSec: 15.4, delaySec: -10, driftPx: -16, opacity: 0.5, isStar: false },
  { leftPct: 88, sizePx: 8, durationSec: 12.6, delaySec: -2.5, driftPx: 11, opacity: 0.44, isStar: false },
  { leftPct: 93, sizePx: 9, durationSec: 17.5, delaySec: -6.5, driftPx: -12, opacity: 0.48, isStar: true },
  { leftPct: 52, sizePx: 7, durationSec: 19, delaySec: -14, driftPx: 14, opacity: 0.36, isStar: false },
];

const BURST_FLAKES: Array<{
  leftPct: number;
  sizePx: number;
  durationSec: number;
  delaySec: number;
  driftPx: number;
  isStar: boolean;
}> = [
  { leftPct: 14, sizePx: 11, durationSec: 3.6, delaySec: 0, driftPx: 18, isStar: false },
  { leftPct: 24, sizePx: 9, durationSec: 3.9, delaySec: 0.15, driftPx: -16, isStar: true },
  { leftPct: 35, sizePx: 12, durationSec: 3.4, delaySec: 0.08, driftPx: 14, isStar: false },
  { leftPct: 44, sizePx: 10, durationSec: 4.1, delaySec: 0.22, driftPx: -18, isStar: false },
  { leftPct: 54, sizePx: 11, durationSec: 3.5, delaySec: 0.05, driftPx: 16, isStar: true },
  { leftPct: 63, sizePx: 13, durationSec: 3.8, delaySec: 0.18, driftPx: -14, isStar: false },
  { leftPct: 72, sizePx: 9, durationSec: 3.3, delaySec: 0.12, driftPx: 20, isStar: true },
  { leftPct: 80, sizePx: 12, durationSec: 3.9, delaySec: 0.04, driftPx: -16, isStar: false },
  { leftPct: 87, sizePx: 10, durationSec: 3.6, delaySec: 0.25, driftPx: -22, isStar: false },
  { leftPct: 92, sizePx: 11, durationSec: 3.7, delaySec: 0.1, driftPx: -18, isStar: true },
  { leftPct: 68, sizePx: 8, durationSec: 4.2, delaySec: 0.3, driftPx: 12, isStar: false },
  { leftPct: 77, sizePx: 10, durationSec: 3.5, delaySec: 0.2, driftPx: -10, isStar: false },
];

const FlakeGraphic: React.FC<{ isStar: boolean; sizePx: number }> = ({ isStar, sizePx }) =>
  isStar ? (
    <svg width={sizePx} height={sizePx} viewBox="0 0 12 12" fill="none">
      <path
        d="M6 0.5L7.1 4.9L11.5 6L7.1 7.1L6 11.5L4.9 7.1L0.5 6L4.9 4.9L6 0.5Z"
        fill="#E9C26D"
        className="dark:fill-[#F3D28B]"
      />
    </svg>
  ) : (
    <svg width={sizePx} height={sizePx} viewBox="0 0 12 12" fill="none">
      <path
        d="M6 1V11M1.7 3.5L10.3 8.5M10.3 3.5L1.7 8.5"
        stroke="#B9D2DF"
        strokeWidth="1.25"
        strokeLinecap="round"
        className="dark:stroke-[#DCECF5]"
      />
      <circle cx="6" cy="6" r="1.35" fill="#FFFFFF" />
    </svg>
  );

/**
 * Pure-CSS pointer-events-none snowfall overlay (15 gentle ambient flakes + optional interactive burst).
 */
export const ChristmasSnowfallOverlay: React.FC<{ burstKey: number }> = ({ burstKey }) => {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-50 pointer-events-none overflow-hidden max-w-md mx-auto"
    >
      {AMBIENT_SNOWFLAKES.map((f, idx) => (
        <span
          key={`ambient-${idx}`}
          className="xmas-snowflake absolute top-0 block"
          style={
            {
              left: `${f.leftPct}%`,
              animationDuration: `${f.durationSec}s`,
              animationDelay: `${f.delaySec}s`,
              '--snow-drift': `${f.driftPx}px`,
              '--snow-opacity': f.opacity,
            } as React.CSSProperties
          }
        >
          <FlakeGraphic isStar={f.isStar} sizePx={f.sizePx} />
        </span>
      ))}

      {burstKey > 0 && (
        <div key={`burst-wave-${burstKey}`} className="contents">
          {BURST_FLAKES.map((f, idx) => (
            <span
              key={`burst-${burstKey}-${idx}`}
              className="xmas-snow-burst absolute top-0 block"
              style={
                {
                  left: `${f.leftPct}%`,
                  animationDuration: `${f.durationSec}s`,
                  animationDelay: `${f.delaySec}s`,
                  '--snow-drift': `${f.driftPx}px`,
                } as React.CSSProperties
              }
            >
              <FlakeGraphic isStar={f.isStar} sizePx={f.sizePx} />
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
