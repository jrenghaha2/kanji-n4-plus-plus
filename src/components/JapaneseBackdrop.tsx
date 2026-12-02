import type { CSSProperties } from 'react';
import sakuraDayBg from '../assets/images/japanese_sakura_day_1796212619002.jpg';
import yozakuraNightBg from '../assets/images/japanese_yozakura_night_1796212619412.jpg';

interface JapaneseBackdropProps {
  isDark: boolean;
}

interface PetalSpec {
  left: string;
  size: number;
  duration: string;
  delay: string;
  driftX: string;
  rotate: string;
  opacityLight: number;
  opacityDark: number;
}

const SAKURA_PETALS: readonly PetalSpec[] = [
  { left: '8%', size: 14, duration: '19s', delay: '-2s', driftX: '-90px', rotate: '240deg', opacityLight: 0.45, opacityDark: 0.34 },
  { left: '19%', size: 11, duration: '24s', delay: '-9s', driftX: '-130px', rotate: '310deg', opacityLight: 0.38, opacityDark: 0.28 },
  { left: '31%', size: 15, duration: '21s', delay: '-15s', driftX: '-110px', rotate: '260deg', opacityLight: 0.42, opacityDark: 0.32 },
  { left: '46%', size: 10, duration: '27s', delay: '-5s', driftX: '-80px', rotate: '210deg', opacityLight: 0.32, opacityDark: 0.24 },
  { left: '62%', size: 13, duration: '22s', delay: '-12s', driftX: '-150px', rotate: '320deg', opacityLight: 0.4, opacityDark: 0.3 },
  { left: '74%', size: 16, duration: '18s', delay: '-1s', driftX: '-160px', rotate: '290deg', opacityLight: 0.48, opacityDark: 0.36 },
  { left: '84%', size: 12, duration: '25s', delay: '-17s', driftX: '-120px', rotate: '250deg', opacityLight: 0.44, opacityDark: 0.34 },
  { left: '93%', size: 15, duration: '20s', delay: '-7s', driftX: '-170px', rotate: '340deg', opacityLight: 0.5, opacityDark: 0.38 },
  { left: '97%', size: 11, duration: '23s', delay: '-13s', driftX: '-140px', rotate: '275deg', opacityLight: 0.42, opacityDark: 0.32 },
  { left: '14%', size: 12, duration: '26s', delay: '-19s', driftX: '-100px', rotate: '230deg', opacityLight: 0.36, opacityDark: 0.26 },
];

export function JapaneseBackdrop({ isDark }: JapaneseBackdropProps) {
  return (
    <div
      id="japaneseBackdrop"
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden bg-gradient-to-b from-[#fbf7f2] via-[#fdf9f6] to-[#f4eef4] dark:from-[#070b17] dark:via-[#0b1224] dark:to-[#10182d] transition-colors duration-500"
    >
      {/* Bespoke Japanese Nihonga Sakura (Day) & Yozakura (Night) Scenery */}
      <img
        src={sakuraDayBg}
        alt=""
        referrerPolicy="no-referrer"
        decoding="async"
        className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-700 ${
          isDark ? 'opacity-0' : 'opacity-90'
        }`}
      />
      <img
        src={yozakuraNightBg}
        alt=""
        referrerPolicy="no-referrer"
        decoding="async"
        className={`absolute inset-0 w-full h-full object-cover object-center scale-[1.09] transition-opacity duration-700 ${
          isDark ? 'opacity-88' : 'opacity-0'
        }`}
      />

      {/* Traditional Japanese Seigaiha (青海波) subtle geometric texture */}
      <svg
        className="absolute inset-0 w-full h-full opacity-[0.04] dark:opacity-[0.055] text-rose-900 dark:text-indigo-200"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id="seigaiha-pattern"
            width="64"
            height="32"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M0 32a32 32 0 0 1 64 0M8 32a24 24 0 0 1 48 0M16 32a16 16 0 0 1 32 0M24 32a8 8 0 0 1 16 0M-32 16a32 32 0 0 1 64 0M-24 16a24 24 0 0 1 48 0M-16 16a16 16 0 0 1 32 0M-8 16a8 8 0 0 1 16 0M32 16a32 32 0 0 1 64 0M40 16a24 24 0 0 1 48 0M48 16a16 16 0 0 1 32 0M56 16a8 8 0 0 1 16 0"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#seigaiha-pattern)" />
      </svg>

      {/* Soft measured center scrim so foreground cards & text stay effortlessly legible */}
      <div
        className="absolute inset-0 bg-gradient-to-b from-white/20 via-white/35 to-white/25 dark:from-slate-950/30 dark:via-slate-950/42 dark:to-slate-950/35"
      />

      {/* Gentle drifting translucent sakura petals (桜吹雪) */}
      <div className="absolute inset-0 overflow-hidden">
        {SAKURA_PETALS.map((petal, idx) => {
          const style = {
            left: petal.left,
            top: '-24px',
            width: `${petal.size}px`,
            height: `${petal.size}px`,
            animationDuration: petal.duration,
            animationDelay: petal.delay,
            '--petal-drift-x': petal.driftX,
            '--petal-rotate': petal.rotate,
            '--petal-opacity': String(isDark ? petal.opacityDark : petal.opacityLight),
          } as CSSProperties;

          return (
            <svg
              key={idx}
              viewBox="0 0 24 24"
              style={style}
              className="sakura-petal absolute text-rose-300 dark:text-pink-200"
            >
              <path
                d="M12 2C9.2 5.4 5.5 9.2 5.5 14.2c0 3.7 2.8 6.8 6.5 7.6 3.7-.8 6.5-3.9 6.5-7.6C18.5 9.2 14.8 5.4 12 2zm0 4.2c-.6 1.2-1.1 2.5-1.1 3.7 0 .6.5 1.1 1.1 1.1s1.1-.5 1.1-1.1c0-1.2-.5-2.5-1.1-3.7z"
                fill="currentColor"
              />
            </svg>
          );
        })}
      </div>
    </div>
  );
}
