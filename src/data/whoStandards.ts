import { BabyGender } from '../types/baby';

export type GrowthMetricKey = 'weightKg' | 'heightCm' | 'headCm';
export type GrowthAgeStage = '0-12' | '12-24';

export interface PercentilePoint {
  month: number;
  p3: number;
  p15: number;
  p50: number;
  p85: number;
  p97: number;
}

// Taiwan MOHW (新版兒童生長曲線 / WHO Child Growth Standards) 0–24 months reference values
// 0–12m: monthly intervals; 12–24m: 12, 15, 18, 21, 24 months
export const WHO_GROWTH_DATA: Record<BabyGender, Record<GrowthMetricKey, PercentilePoint[]>> = {
  boy: {
    weightKg: [
      { month: 0, p3: 2.5, p15: 2.9, p50: 3.3, p85: 3.9, p97: 4.3 },
      { month: 1, p3: 3.4, p15: 3.9, p50: 4.5, p85: 5.1, p97: 5.7 },
      { month: 2, p3: 4.4, p15: 4.9, p50: 5.6, p85: 6.3, p97: 7.0 },
      { month: 3, p3: 5.1, p15: 5.7, p50: 6.4, p85: 7.2, p97: 7.9 },
      { month: 4, p3: 5.6, p15: 6.2, p50: 7.0, p85: 7.8, p97: 8.6 },
      { month: 5, p3: 6.1, p15: 6.7, p50: 7.5, p85: 8.4, p97: 9.2 },
      { month: 6, p3: 6.4, p15: 7.1, p50: 7.9, p85: 8.8, p97: 9.7 },
      { month: 7, p3: 6.7, p15: 7.4, p50: 8.3, p85: 9.2, p97: 10.2 },
      { month: 8, p3: 7.0, p15: 7.7, p50: 8.6, p85: 9.6, p97: 10.5 },
      { month: 9, p3: 7.2, p15: 8.0, p50: 8.9, p85: 9.9, p97: 10.9 },
      { month: 10, p3: 7.5, p15: 8.2, p50: 9.2, p85: 10.2, p97: 11.2 },
      { month: 11, p3: 7.7, p15: 8.4, p50: 9.4, p85: 10.5, p97: 11.5 },
      { month: 12, p3: 7.8, p15: 8.6, p50: 9.6, p85: 10.8, p97: 11.8 },
      { month: 15, p3: 8.4, p15: 9.2, p50: 10.3, p85: 11.5, p97: 12.7 },
      { month: 18, p3: 8.9, p15: 9.8, p50: 10.9, p85: 12.2, p97: 13.5 },
      { month: 21, p3: 9.4, p15: 10.3, p50: 11.5, p85: 12.9, p97: 14.3 },
      { month: 24, p3: 9.8, p15: 10.8, p50: 12.2, p85: 13.6, p97: 15.1 },
    ],
    heightCm: [
      { month: 0, p3: 46.3, p15: 47.9, p50: 49.9, p85: 51.8, p97: 53.4 },
      { month: 1, p3: 51.1, p15: 52.8, p50: 54.7, p85: 56.7, p97: 58.4 },
      { month: 2, p3: 54.7, p15: 56.4, p50: 58.4, p85: 60.4, p97: 62.2 },
      { month: 3, p3: 57.6, p15: 59.4, p50: 61.4, p85: 63.5, p97: 65.3 },
      { month: 4, p3: 60.0, p15: 61.8, p50: 63.9, p85: 66.0, p97: 67.8 },
      { month: 5, p3: 61.9, p15: 63.8, p50: 65.9, p85: 68.0, p97: 69.9 },
      { month: 6, p3: 63.6, p15: 65.5, p50: 67.6, p85: 69.8, p97: 71.6 },
      { month: 7, p3: 65.1, p15: 67.0, p50: 69.2, p85: 71.3, p97: 73.2 },
      { month: 8, p3: 66.5, p15: 68.4, p50: 70.6, p85: 72.8, p97: 74.7 },
      { month: 9, p3: 67.7, p15: 69.7, p50: 72.0, p85: 74.2, p97: 76.2 },
      { month: 10, p3: 69.0, p15: 71.0, p50: 73.3, p85: 75.6, p97: 77.6 },
      { month: 11, p3: 70.2, p15: 72.2, p50: 74.5, p85: 76.9, p97: 78.9 },
      { month: 12, p3: 71.3, p15: 73.4, p50: 75.7, p85: 78.1, p97: 80.2 },
      { month: 15, p3: 74.4, p15: 76.6, p50: 79.1, p85: 81.7, p97: 83.9 },
      { month: 18, p3: 77.2, p15: 79.6, p50: 82.3, p85: 85.0, p97: 87.3 },
      { month: 21, p3: 79.7, p15: 82.3, p50: 85.1, p85: 88.0, p97: 90.5 },
      { month: 24, p3: 82.1, p15: 84.8, p50: 87.8, p85: 90.9, p97: 93.6 },
    ],
    headCm: [
      { month: 0, p3: 32.1, p15: 33.1, p50: 34.5, p85: 35.8, p97: 36.9 },
      { month: 1, p3: 35.1, p15: 36.1, p50: 37.3, p85: 38.5, p97: 39.5 },
      { month: 2, p3: 37.0, p15: 38.0, p50: 39.1, p85: 40.3, p97: 41.3 },
      { month: 3, p3: 38.3, p15: 39.3, p50: 40.5, p85: 41.7, p97: 42.7 },
      { month: 4, p3: 39.4, p15: 40.4, p50: 41.6, p85: 42.8, p97: 43.9 },
      { month: 5, p3: 40.3, p15: 41.3, p50: 42.6, p85: 43.8, p97: 44.8 },
      { month: 6, p3: 41.0, p15: 42.1, p50: 43.3, p85: 44.6, p97: 45.6 },
      { month: 7, p3: 41.7, p15: 42.7, p50: 44.0, p85: 45.3, p97: 46.3 },
      { month: 8, p3: 42.2, p15: 43.2, p50: 44.5, p85: 45.8, p97: 46.9 },
      { month: 9, p3: 42.6, p15: 43.7, p50: 45.0, p85: 46.3, p97: 47.4 },
      { month: 10, p3: 43.0, p15: 44.1, p50: 45.4, p85: 46.7, p97: 47.8 },
      { month: 11, p3: 43.4, p15: 44.4, p50: 45.8, p85: 47.1, p97: 48.2 },
      { month: 12, p3: 43.6, p15: 44.7, p50: 46.1, p85: 47.4, p97: 48.5 },
      { month: 15, p3: 44.3, p15: 45.4, p50: 46.8, p85: 48.1, p97: 49.3 },
      { month: 18, p3: 44.9, p15: 46.0, p50: 47.4, p85: 48.7, p97: 49.9 },
      { month: 21, p3: 45.3, p15: 46.5, p50: 47.9, p85: 49.2, p97: 50.4 },
      { month: 24, p3: 45.7, p15: 46.9, p50: 48.3, p85: 49.6, p97: 50.8 },
    ],
  },
  girl: {
    weightKg: [
      { month: 0, p3: 2.4, p15: 2.8, p50: 3.2, p85: 3.7, p97: 4.2 },
      { month: 1, p3: 3.2, p15: 3.6, p50: 4.2, p85: 4.8, p97: 5.4 },
      { month: 2, p3: 4.0, p15: 4.5, p50: 5.1, p85: 5.8, p97: 6.5 },
      { month: 3, p3: 4.6, p15: 5.2, p50: 5.8, p85: 6.6, p97: 7.4 },
      { month: 4, p3: 5.1, p15: 5.7, p50: 6.4, p85: 7.3, p97: 8.1 },
      { month: 5, p3: 5.5, p15: 6.1, p50: 6.9, p85: 7.8, p97: 8.7 },
      { month: 6, p3: 5.8, p15: 6.5, p50: 7.3, p85: 8.2, p97: 9.2 },
      { month: 7, p3: 6.1, p15: 6.8, p50: 7.6, p85: 8.6, p97: 9.6 },
      { month: 8, p3: 6.3, p15: 7.0, p50: 7.9, p85: 9.0, p97: 10.0 },
      { month: 9, p3: 6.6, p15: 7.3, p50: 8.2, p85: 9.3, p97: 10.4 },
      { month: 10, p3: 6.8, p15: 7.5, p50: 8.5, p85: 9.6, p97: 10.7 },
      { month: 11, p3: 7.0, p15: 7.7, p50: 8.7, p85: 9.9, p97: 11.0 },
      { month: 12, p3: 7.1, p15: 7.9, p50: 8.9, p85: 10.1, p97: 11.3 },
      { month: 15, p3: 7.7, p15: 8.5, p50: 9.6, p85: 10.9, p97: 12.2 },
      { month: 18, p3: 8.2, p15: 9.1, p50: 10.2, p85: 11.6, p97: 13.0 },
      { month: 21, p3: 8.7, p15: 9.6, p50: 10.9, p85: 12.3, p97: 13.8 },
      { month: 24, p3: 9.2, p15: 10.2, p50: 11.5, p85: 13.0, p97: 14.6 },
    ],
    heightCm: [
      { month: 0, p3: 45.6, p15: 47.2, p50: 49.1, p85: 51.1, p97: 52.7 },
      { month: 1, p3: 50.0, p15: 51.7, p50: 53.7, p85: 55.6, p97: 57.4 },
      { month: 2, p3: 53.2, p15: 55.0, p50: 57.1, p85: 59.1, p97: 60.9 },
      { month: 3, p3: 55.8, p15: 57.7, p50: 59.8, p85: 61.9, p97: 63.8 },
      { month: 4, p3: 58.0, p15: 59.9, p50: 62.1, p85: 64.3, p97: 66.2 },
      { month: 5, p3: 59.9, p15: 61.8, p50: 64.0, p85: 66.2, p97: 68.2 },
      { month: 6, p3: 61.5, p15: 63.5, p50: 65.7, p85: 68.0, p97: 70.0 },
      { month: 7, p3: 62.9, p15: 65.0, p50: 67.3, p85: 69.6, p97: 71.6 },
      { month: 8, p3: 64.3, p15: 66.4, p50: 68.7, p85: 71.1, p97: 73.2 },
      { month: 9, p3: 65.6, p15: 67.7, p50: 70.1, p85: 72.6, p97: 74.7 },
      { month: 10, p3: 66.8, p15: 69.0, p50: 71.5, p85: 73.9, p97: 76.1 },
      { month: 11, p3: 68.0, p15: 70.3, p50: 72.8, p85: 75.3, p97: 77.5 },
      { month: 12, p3: 69.2, p15: 71.4, p50: 74.0, p85: 76.6, p97: 78.9 },
      { month: 15, p3: 72.3, p15: 74.7, p50: 77.5, p85: 80.2, p97: 82.7 },
      { month: 18, p3: 75.2, p15: 77.7, p50: 80.7, p85: 83.6, p97: 86.2 },
      { month: 21, p3: 77.9, p15: 80.6, p50: 83.7, p85: 86.7, p97: 89.4 },
      { month: 24, p3: 80.3, p15: 83.2, p50: 86.4, p85: 89.6, p97: 92.5 },
    ],
    headCm: [
      { month: 0, p3: 31.7, p15: 32.7, p50: 33.9, p85: 35.1, p97: 36.1 },
      { month: 1, p3: 34.3, p15: 35.3, p50: 36.5, p85: 37.8, p97: 38.8 },
      { month: 2, p3: 36.0, p15: 37.0, p50: 38.3, p85: 39.5, p97: 40.5 },
      { month: 3, p3: 37.2, p15: 38.3, p50: 39.5, p85: 40.8, p97: 41.9 },
      { month: 4, p3: 38.2, p15: 39.3, p50: 40.6, p85: 41.9, p97: 43.0 },
      { month: 5, p3: 39.0, p15: 40.1, p50: 41.5, p85: 42.8, p97: 43.9 },
      { month: 6, p3: 39.7, p15: 40.8, p50: 42.2, p85: 43.5, p97: 44.6 },
      { month: 7, p3: 40.4, p15: 41.5, p50: 42.8, p85: 44.2, p97: 45.3 },
      { month: 8, p3: 40.9, p15: 42.0, p50: 43.4, p85: 44.7, p97: 45.9 },
      { month: 9, p3: 41.3, p15: 42.4, p50: 43.8, p85: 45.2, p97: 46.3 },
      { month: 10, p3: 41.7, p15: 42.8, p50: 44.2, p85: 45.6, p97: 46.8 },
      { month: 11, p3: 42.0, p15: 43.2, p50: 44.6, p85: 46.0, p97: 47.1 },
      { month: 12, p3: 42.3, p15: 43.5, p50: 44.9, p85: 46.3, p97: 47.5 },
      { month: 15, p3: 43.0, p15: 44.2, p50: 45.6, p85: 47.0, p97: 48.2 },
      { month: 18, p3: 43.6, p15: 44.8, p50: 46.2, p85: 47.7, p97: 48.9 },
      { month: 21, p3: 44.2, p15: 45.4, p50: 46.8, p85: 48.2, p97: 49.4 },
      { month: 24, p3: 44.6, p15: 45.8, p50: 47.2, p85: 48.6, p97: 49.8 },
    ],
  },
};

export function getStageBounds(stage: GrowthAgeStage): {
  minMonth: number;
  maxMonth: number;
  ticks: number[];
  rangeLabel: string;
} {
  if (stage === '12-24') {
    return {
      minMonth: 12,
      maxMonth: 24,
      ticks: [12, 15, 18, 21, 24],
      rangeLabel: '12–24 個月',
    };
  }
  return {
    minMonth: 0,
    maxMonth: 12,
    ticks: [0, 2, 4, 6, 8, 10, 12],
    rangeLabel: '0–12 個月',
  };
}

/**
 * Linearly interpolates the 5 WHO/MOHW percentile values at any fractional age (0..24 months),
 * properly handling both 1-month steps (0..12) and 3-month steps (12, 15, 18, 21, 24).
 */
export function interpolateStandardPointAtMonth(
  gender: BabyGender,
  metric: GrowthMetricKey,
  ageMonths: number
): PercentilePoint {
  const series = WHO_GROWTH_DATA[gender][metric];
  const minM = series[0].month;
  const maxM = series[series.length - 1].month;
  const clamped = Math.max(minM, Math.min(maxM, ageMonths));

  let loPt = series[0];
  let hiPt = series[series.length - 1];
  for (let i = 0; i < series.length - 1; i++) {
    if (clamped >= series[i].month && clamped <= series[i + 1].month) {
      loPt = series[i];
      hiPt = series[i + 1];
      break;
    }
  }

  const span = hiPt.month - loPt.month;
  const t = span <= 0 ? 0 : (clamped - loPt.month) / span;
  const lerp = (a: number, b: number) => Math.round((a + (b - a) * t) * 100) / 100;

  return {
    month: clamped,
    p3: lerp(loPt.p3, hiPt.p3),
    p15: lerp(loPt.p15, hiPt.p15),
    p50: lerp(loPt.p50, hiPt.p50),
    p85: lerp(loPt.p85, hiPt.p85),
    p97: lerp(loPt.p97, hiPt.p97),
  };
}

export function interpolatePercentileAtMonth(
  gender: BabyGender,
  metric: GrowthMetricKey,
  ageMonths: number,
  value: number
): string {
  const pt = interpolateStandardPointAtMonth(gender, metric, ageMonths);
  if (value < pt.p3) return '小於 3%';
  if (value < pt.p15) return '3% – 15%';
  if (value < pt.p50) return '15% – 50%';
  if (value < pt.p85) return '50% – 85%';
  if (value <= pt.p97) return '85% – 97%';
  return '大於 97%';
}
