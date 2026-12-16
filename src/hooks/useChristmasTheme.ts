import { useCallback, useEffect, useState } from 'react';
import { toLocalDateKey } from '../utils/formatters';

export type ChristmasThemePreference = 'auto' | 'on' | 'off';

const STORAGE_KEY = 'nordic_baby_christmas_pref_v1';
export const CHRISTMAS_START_DATE = '2026-12-16';
export const CHRISTMAS_END_DATE = '2027-01-01';

/**
 * Automatically active from 2026-12-16 through 2027-01-01 (inclusive).
 * Automatically turns off starting 2027-01-02 to restore the original Nordic theme.
 */
export function checkIsChristmasSeason(now = new Date()): boolean {
  const ymd = toLocalDateKey(now);
  return ymd >= CHRISTMAS_START_DATE && ymd <= CHRISTMAS_END_DATE;
}

function loadPreference(): ChristmasThemePreference {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === 'auto' || raw === 'on' || raw === 'off') return raw;
  } catch {
    // ignore storage errors
  }
  return 'auto';
}

export function useChristmasTheme() {
  const [preference, setPreferenceState] = useState<ChristmasThemePreference>(loadPreference);
  const [isChristmasSeason, setIsChristmasSeason] = useState<boolean>(() =>
    checkIsChristmasSeason()
  );

  // Re-check date when returning to foreground or across midnight
  useEffect(() => {
    const refresh = () => {
      setIsChristmasSeason(checkIsChristmasSeason());
    };
    const intervalId = window.setInterval(refresh, 60_000 * 15);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  const setPreference = useCallback((next: ChristmasThemePreference) => {
    setPreferenceState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }, []);

  const isChristmasActive =
    preference === 'auto' ? isChristmasSeason : preference === 'on';

  const toggleChristmas = useCallback(() => {
    setPreference(isChristmasActive ? 'off' : 'on');
  }, [isChristmasActive, setPreference]);

  const resetToAutoSchedule = useCallback(() => {
    setPreference('auto');
  }, [setPreference]);

  return {
    isChristmasSeason,
    isChristmasActive,
    preference,
    setPreference,
    toggleChristmas,
    resetToAutoSchedule,
  };
}
