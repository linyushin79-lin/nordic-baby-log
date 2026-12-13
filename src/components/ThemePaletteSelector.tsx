import React from 'react';
import { Check, Moon, Sun, SunMoon } from 'lucide-react';
import { DAY_THEMES, NIGHT_THEMES, ThemePalette } from '../data/themes';
import { DayThemeId, NightThemeId, ThemeMode } from '../types/baby';

interface ThemePaletteSelectorProps {
  themeMode: ThemeMode;
  isDark: boolean;
  dayThemeId: DayThemeId;
  nightThemeId: NightThemeId;
  onSetThemeMode: (mode: ThemeMode) => void;
  onSelectDayTheme: (id: DayThemeId) => void;
  onSelectNightTheme: (id: NightThemeId) => void;
}

const SwatchButton: React.FC<{
  palette: ThemePalette;
  selected: boolean;
  isCurrentlyDisplayed: boolean;
  onClick: () => void;
}> = ({ palette, selected, isCurrentlyDisplayed, onClick }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`w-full min-h-[48px] px-3 py-2.5 rounded-xl border text-left flex items-center gap-3 transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-theme-accent ${
        selected
          ? 'bg-theme-accent/12 border-theme-accent shadow-[0_1px_6px_rgba(0,0,0,0.05)]'
          : 'bg-theme-bg border-theme-border hover:bg-theme-hover'
      }`}
    >
      {/* Dual-Color Preview Circle (Background + Accent) */}
      <span
        aria-hidden="true"
        className="w-7 h-7 rounded-full shrink-0 relative flex items-center justify-center shadow-xs"
        style={{
          background: `linear-gradient(135deg, ${palette.bg} 50%, ${palette.accent} 50%)`,
          border: `1.5px solid ${selected ? palette.accent : palette.border}`,
        }}
      >
        {selected && (
          <span
            className="w-3.5 h-3.5 rounded-full flex items-center justify-center shadow-xs"
            style={{ backgroundColor: palette.accent }}
          >
            <Check className="w-2.5 h-2.5 text-white" strokeWidth={3} />
          </span>
        )}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-semibold text-theme-text truncate">
            {palette.name}
          </span>
          {palette.isDefault && (
            <span className="text-[10px] text-theme-muted whitespace-nowrap shrink-0">
              預設
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-theme-muted font-num">
          <span
            className="w-2 h-2 rounded-full inline-block border border-black/10 dark:border-white/15"
            style={{ backgroundColor: palette.bg }}
          />
          <span
            className="w-2 h-2 rounded-full inline-block border border-black/10 dark:border-white/15"
            style={{ backgroundColor: palette.card }}
          />
          <span
            className="w-2 h-2 rounded-full inline-block border border-black/10 dark:border-white/15"
            style={{ backgroundColor: palette.accent }}
          />
          {selected && (
            <span className="ml-auto font-sans font-medium text-theme-accent-strong whitespace-nowrap">
              {isCurrentlyDisplayed ? '使用中' : '已指定'}
            </span>
          )}
        </div>
      </div>
    </button>
  );
};

export const ThemePaletteSelector: React.FC<ThemePaletteSelectorProps> = ({
  themeMode,
  isDark,
  dayThemeId,
  nightThemeId,
  onSetThemeMode,
  onSelectDayTheme,
  onSelectNightTheme,
}) => {
  return (
    <div className="space-y-4">
      {/* 3-way Mode Switcher */}
      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-theme-soft">
        {(
          [
            { key: 'auto', label: '自動切換', icon: SunMoon },
            { key: 'light', label: '強制日間', icon: Sun },
            { key: 'dark', label: '強制深夜', icon: Moon },
          ] as const
        ).map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => onSetThemeMode(key)}
            className={`min-h-[42px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              themeMode === key
                ? 'bg-theme-card text-theme-text shadow-xs'
                : 'text-theme-muted hover:text-theme-text'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Day Themes (5) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold text-theme-text">
            <Sun className="w-3.5 h-3.5 text-[#D89D6A]" />
            <span>日間主題（5 款）</span>
          </div>
          <span className="text-[11px] text-theme-muted">07:00 – 21:59 自動套用</span>
        </div>
        <div className="grid grid-cols-1 gap-2">
          {DAY_THEMES.map((palette) => (
            <SwatchButton
              key={palette.id}
              palette={palette}
              selected={dayThemeId === palette.id}
              isCurrentlyDisplayed={!isDark && dayThemeId === palette.id}
              onClick={() => onSelectDayTheme(palette.id as DayThemeId)}
            />
          ))}
        </div>
      </div>

      {/* Night Themes (5) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold text-theme-text">
            <Moon className="w-3.5 h-3.5 text-[#6D8EA0]" />
            <span>夜間主題（5 款）</span>
          </div>
          <span className="text-[11px] text-theme-muted">22:00 – 06:59 自動套用</span>
        </div>
        <div className="grid grid-cols-1 gap-2">
          {NIGHT_THEMES.map((palette) => (
            <SwatchButton
              key={palette.id}
              palette={palette}
              selected={nightThemeId === palette.id}
              isCurrentlyDisplayed={isDark && nightThemeId === palette.id}
              onClick={() => onSelectNightTheme(palette.id as NightThemeId)}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
