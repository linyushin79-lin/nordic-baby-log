import React, { useEffect } from 'react';
import { Palette, X } from 'lucide-react';
import { useSwipeToDismiss } from '../hooks/useSwipeToDismiss';
import { DayThemeId, NightThemeId, ThemeMode } from '../types/baby';
import { ThemePaletteSelector } from './ThemePaletteSelector';

interface ThemePickerModalProps {
  open: boolean;
  themeMode: ThemeMode;
  isDark: boolean;
  dayThemeId: DayThemeId;
  nightThemeId: NightThemeId;
  onClose: () => void;
  onSetThemeMode: (mode: ThemeMode) => void;
  onSelectDayTheme: (id: DayThemeId) => void;
  onSelectNightTheme: (id: NightThemeId) => void;
}

export const ThemePickerModal: React.FC<ThemePickerModalProps> = ({
  open,
  themeMode,
  isDark,
  dayThemeId,
  nightThemeId,
  onClose,
  onSetThemeMode,
  onSelectDayTheme,
  onSelectNightTheme,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const swipe = useSwipeToDismiss({ open, onClose });

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px]"
      style={swipe.backdropStyle}
      role="dialog"
      aria-modal="true"
      aria-label="主題色票快速設定"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-md max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-theme-card border border-theme-border shadow-2xl overflow-hidden"
        style={swipe.sheetStyle}
      >
        {/* Grab handle on mobile */}
        <div
          {...swipe.headerTouchHandlers}
          className="sm:hidden flex justify-center pt-3 pb-1.5 touch-none select-none cursor-grab active:cursor-grabbing"
        >
          <div className="w-10 h-1.5 rounded-full bg-theme-border" />
        </div>

        {/* Header */}
        <div
          {...swipe.headerTouchHandlers}
          className="px-4 py-3 border-b border-theme-border flex items-center justify-between gap-2 touch-none select-none"
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-theme-accent/15 text-theme-accent-strong flex items-center justify-center shrink-0">
              <Palette className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-theme-text truncate">
                主題色票與護眼切換
              </h2>
              <p className="text-[11px] text-theme-muted truncate">
                點擊色票即時套用並自動記憶於本機
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="關閉主題設定"
            className="w-10 h-10 rounded-full flex items-center justify-center text-theme-muted hover:bg-theme-hover transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div
          ref={swipe.scrollContainerRef}
          {...swipe.contentTouchHandlers}
          className="flex-1 overflow-y-auto px-4 py-4"
        >
          <ThemePaletteSelector
            themeMode={themeMode}
            isDark={isDark}
            dayThemeId={dayThemeId}
            nightThemeId={nightThemeId}
            onSetThemeMode={onSetThemeMode}
            onSelectDayTheme={onSelectDayTheme}
            onSelectNightTheme={onSelectNightTheme}
          />
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-theme-border bg-theme-bg/60 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] rounded-xl bg-theme-accent text-white text-sm font-semibold active:scale-[0.98] transition-transform"
          >
            完成
          </button>
        </div>
      </div>
    </div>
  );
};
