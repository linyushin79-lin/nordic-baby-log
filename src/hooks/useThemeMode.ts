import { useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_DAY_THEME_ID,
  DEFAULT_NIGHT_THEME_ID,
  getDayThemeById,
  getNightThemeById,
  ThemePalette,
} from '../data/themes';
import { DayThemeId, NightThemeId, ThemeMode } from '../types/baby';

const THEME_STORAGE_KEY = 'nordic_baby_theme_mode';
const DAY_THEME_STORAGE_KEY = 'nordic_baby_day_theme_id';
const NIGHT_THEME_STORAGE_KEY = 'nordic_baby_night_theme_id';

function isNightCareHours(date = new Date()): boolean {
  const hour = date.getHours();
  return hour >= 22 || hour < 7;
}

function applyThemeCssVariables(palette: ThemePalette) {
  const root = document.documentElement;
  root.style.setProperty('--theme-outer', palette.outer);
  root.style.setProperty('--theme-bg', palette.bg);
  root.style.setProperty('--theme-card', palette.card);
  root.style.setProperty('--theme-soft', palette.soft);
  root.style.setProperty('--theme-hover', palette.hover);
  root.style.setProperty('--theme-border', palette.border);
  root.style.setProperty('--theme-text', palette.text);
  root.style.setProperty('--theme-muted', palette.muted);
  root.style.setProperty('--theme-accent', palette.accent);
  root.style.setProperty('--theme-accent-strong', palette.accentStrong);
  root.style.setProperty('--nordic-bg', palette.bg);
  root.style.setProperty('--nordic-card', palette.card);
  root.style.setProperty('--nordic-border', palette.border);
  root.style.setProperty('--nordic-text', palette.text);
  root.style.setProperty('--nordic-muted', palette.muted);
}

export function useThemeMode() {
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'auto' || saved === 'light' || saved === 'dark') {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'auto';
  });

  const [dayThemeId, setDayThemeIdState] = useState<DayThemeId>(() => {
    try {
      const saved = localStorage.getItem(DAY_THEME_STORAGE_KEY);
      return getDayThemeById(saved).id as DayThemeId;
    } catch {
      return DEFAULT_DAY_THEME_ID;
    }
  });

  const [nightThemeId, setNightThemeIdState] = useState<NightThemeId>(() => {
    try {
      const saved = localStorage.getItem(NIGHT_THEME_STORAGE_KEY);
      return getNightThemeById(saved).id as NightThemeId;
    } catch {
      return DEFAULT_NIGHT_THEME_ID;
    }
  });

  const [autoDark, setAutoDark] = useState<boolean>(() => isNightCareHours());

  // Re-evaluate 22:00 - 06:59 auto night mode every 60 seconds
  useEffect(() => {
    const check = () => setAutoDark(isNightCareHours());
    check();
    const timer = window.setInterval(check, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const isDark = themeMode === 'dark' || (themeMode === 'auto' && autoDark);

  const activeDayTheme = useMemo(() => getDayThemeById(dayThemeId), [dayThemeId]);
  const activeNightTheme = useMemo(() => getNightThemeById(nightThemeId), [nightThemeId]);
  const activeTheme = isDark ? activeNightTheme : activeDayTheme;

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    applyThemeCssVariables(activeTheme);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', activeTheme.bg);
    }
  }, [isDark, activeTheme]);

  const setThemeMode = (mode: ThemeMode) => {
    setThemeModeState(mode);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // ignore
    }
  };

  const setDayThemeId = (id: DayThemeId, switchToPreview = false) => {
    setDayThemeIdState(id);
    try {
      localStorage.setItem(DAY_THEME_STORAGE_KEY, id);
    } catch {
      // ignore
    }
    if (switchToPreview && isDark) {
      setThemeMode('light');
    }
  };

  const setNightThemeId = (id: NightThemeId, switchToPreview = false) => {
    setNightThemeIdState(id);
    try {
      localStorage.setItem(NIGHT_THEME_STORAGE_KEY, id);
    } catch {
      // ignore
    }
    if (switchToPreview && !isDark) {
      setThemeMode('dark');
    }
  };

  const cycleThemeMode = () => {
    const order: ThemeMode[] = ['auto', 'light', 'dark'];
    const next = order[(order.indexOf(themeMode) + 1) % order.length];
    setThemeMode(next);
  };

  return {
    themeMode,
    isDark,
    dayThemeId,
    nightThemeId,
    activeDayTheme,
    activeNightTheme,
    activeTheme,
    setThemeMode,
    setDayThemeId,
    setNightThemeId,
    cycleThemeMode,
  };
}
