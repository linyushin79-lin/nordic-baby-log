import {
  BabyProfile,
  DailyLogItem,
  DiaperLogItem,
  MilkLogItem,
  SleepLogItem,
} from '../types/baby';

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatTimeHM(iso: string): string {
  const d = new Date(iso);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function formatDateShort(isoOrYmd: string): string {
  const d = isoOrYmd.length === 10 ? new Date(`${isoOrYmd}T00:00:00`) : new Date(isoOrYmd);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export function toLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function toDateTimeLocalValue(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

const WEEKDAY_ZH = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];

export function formatRocDateWithWeekday(dateKey: string): string {
  const d = new Date(`${dateKey}T12:00:00`);
  if (Number.isNaN(d.getTime())) return dateKey;
  const rocYear = d.getFullYear() - 1911;
  const m = pad2(d.getMonth() + 1);
  const day = pad2(d.getDate());
  const wd = WEEKDAY_ZH[d.getDay()];
  return `${rocYear}/${m}/${day} (${wd})`;
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const d = new Date(`${dateKey}T12:00:00`);
  d.setDate(d.getDate() + deltaDays);
  return toLocalDateKey(d);
}

export function calculateDaysOldAtDate(birthDateYmd: string, targetDateKey: string): string {
  const birth = new Date(`${birthDateYmd}T00:00:00`);
  const target = new Date(`${targetDateKey}T00:00:00`);
  if (Number.isNaN(birth.getTime()) || Number.isNaN(target.getTime())) return '出生第 1 天';
  const birthUtc = Date.UTC(birth.getFullYear(), birth.getMonth(), birth.getDate());
  const targetUtc = Date.UTC(target.getFullYear(), target.getMonth(), target.getDate());
  const diffDays = Math.floor((targetUtc - birthUtc) / 86_400_000);
  if (diffDays < 0) return `預產倒數 ${Math.abs(diffDays)} 天`;
  return `出生第 ${diffDays + 1} 天`;
}

export function calculateBabyAge(birthDateYmd: string, now = new Date()): {
  daysOld: number;
  monthsFloat: number;
  ageLabel: string;
  daysLabel: string;
} {
  const birth = new Date(`${birthDateYmd}T00:00:00`);
  if (Number.isNaN(birth.getTime())) {
    return { daysOld: 1, monthsFloat: 0, ageLabel: '出生第 1 天', daysLabel: '出生第 1 天' };
  }
  const birthUtc = Date.UTC(birth.getFullYear(), birth.getMonth(), birth.getDate());
  const nowUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const calendarDiffDays = Math.max(0, Math.floor((nowUtc - birthUtc) / 86_400_000));
  const daysOld = calendarDiffDays + 1;
  const monthsFloat = Math.max(0, calendarDiffDays / 30.4375);

  let months =
    (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
  let remDays = now.getDate() - birth.getDate();
  if (remDays < 0) {
    months -= 1;
    const prevMonthLastDay = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
    remDays += prevMonthLastDay;
  }
  if (months < 0) {
    months = 0;
    remDays = 0;
  }

  const daysLabel = `出生第 ${daysOld} 天`;
  let ageLabel = '';
  if (months >= 12) {
    const yrs = Math.floor(months / 12);
    const remM = months % 12;
    ageLabel = remM > 0 ? `${yrs} 歲 ${remM} 個月` : `${yrs} 歲`;
  } else if (months > 0) {
    ageLabel = remDays > 0 ? `${months} 個月 ${remDays} 天` : `滿 ${months} 個月`;
  } else {
    ageLabel = daysLabel;
  }

  return {
    daysOld,
    monthsFloat,
    ageLabel,
    daysLabel,
  };
}

export function calculateAgeMonthsAtDate(birthDateYmd: string, targetDateYmd: string): number {
  const b = new Date(`${birthDateYmd}T00:00:00`);
  const t = new Date(`${targetDateYmd}T00:00:00`);
  const diffDays = (t.getTime() - b.getTime()) / 86_400_000;
  return Math.max(0, Math.round((diffDays / 30.4375) * 10) / 10);
}

export function formatElapsedSince(iso: string | null, nowMs: number): string {
  if (!iso) return '尚無紀錄';
  const diffMs = Math.max(0, nowMs - new Date(iso).getTime());
  const totalMins = Math.floor(diffMs / 60_000);
  if (totalMins < 1) return '剛剛';
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hours === 0) return `${mins} 分鐘`;
  if (mins === 0) return `${hours} 小時`;
  return `${hours} 小時 ${mins} 分`;
}

export function calculateNextFeedForecast(
  lastFeedIso: string | null,
  intervalHours: number,
  nowMs: number,
  prepLeadMinutes = 10
): {
  nextTimeLabel: string;
  nextFeedMs: number;
  prepTimeLabel: string;
  prepReminderMs: number;
  prepLeadMinutes: number;
  remainMins: number;
  statusText: string;
  isPrepWindow: boolean;
  isDueSoon: boolean;
  isOverdue: boolean;
} | null {
  if (!lastFeedIso) return null;
  const lastMs = new Date(lastFeedIso).getTime();
  if (Number.isNaN(lastMs)) return null;
  const nextFeedMs = lastMs + intervalHours * 3_600_000;
  const nextDate = new Date(nextFeedMs);
  const nextTimeLabel = `${pad2(nextDate.getHours())}:${pad2(nextDate.getMinutes())}`;

  const safeLead = [0, 10, 15, 20].includes(prepLeadMinutes) ? prepLeadMinutes : 10;
  const prepReminderMs = nextFeedMs - safeLead * 60_000;
  const prepDate = new Date(prepReminderMs);
  const prepTimeLabel = `${pad2(prepDate.getHours())}:${pad2(prepDate.getMinutes())}`;

  const remainMins = Math.round((nextFeedMs - nowMs) / 60_000);
  const isPrepWindow = safeLead > 0 && remainMins > 0 && remainMins <= safeLead;

  if (remainMins <= 0) {
    const overdueMins = Math.abs(remainMins);
    const h = Math.floor(overdueMins / 60);
    const m = overdueMins % 60;
    const overStr = h > 0 ? `${h} 小時 ${m} 分` : `${m} 分鐘`;
    return {
      nextTimeLabel,
      nextFeedMs,
      prepTimeLabel,
      prepReminderMs,
      prepLeadMinutes: safeLead,
      remainMins,
      statusText: overdueMins < 5 ? '已到喝奶時間' : `已超過 ${overStr}`,
      isPrepWindow: false,
      isDueSoon: true,
      isOverdue: true,
    };
  }

  const h = Math.floor(remainMins / 60);
  const m = remainMins % 60;
  const leftStr = h > 0 ? (m > 0 ? `${h} 小時 ${m} 分` : `${h} 小時`) : `${m} 分鐘`;
  return {
    nextTimeLabel,
    nextFeedMs,
    prepTimeLabel,
    prepReminderMs,
    prepLeadMinutes: safeLead,
    remainMins,
    statusText: isPrepWindow
      ? `再 ${leftStr}（該準備泡奶囉）`
      : remainMins <= 25
        ? `再 ${leftStr}（即將喝奶）`
        : `還有 ${leftStr}`,
    isPrepWindow,
    isDueSoon: remainMins <= Math.max(25, safeLead),
    isOverdue: false,
  };
}

export function parseSupplementsInput(raw: string): string[] {
  return raw
    .split(/[,，、\n]/)
    .map((s) => s.trim())
    .filter((s, idx, arr) => s.length > 0 && arr.indexOf(s) === idx);
}

export function formatDurationMinutes(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem} 分`;
  if (rem === 0) return `${h} 小時`;
  return `${h}h ${rem}m`;
}

export function formatStopwatch(startIso: string, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(startIso).getTime()) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  return `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
}

// Split a sleep duration into daytime (07:00-21:59) and nighttime (22:00-06:59) minutes
export function splitSleepDayNightMinutes(startIso: string, endIso: string): {
  dayMinutes: number;
  nightMinutes: number;
} {
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();
  if (end <= start) return { dayMinutes: 0, nightMinutes: 0 };

  let dayMinutes = 0;
  let nightMinutes = 0;
  // Step in 5-minute increments for fast, accurate day/night allocation
  const stepMs = 5 * 60_000;
  for (let t = start; t < end; t += stepMs) {
    const chunkMins = Math.min(stepMs, end - t) / 60_000;
    const hr = new Date(t).getHours();
    if (hr >= 22 || hr < 7) {
      nightMinutes += chunkMins;
    } else {
      dayMinutes += chunkMins;
    }
  }
  return {
    dayMinutes: Math.round(dayMinutes),
    nightMinutes: Math.round(nightMinutes),
  };
}

export interface DailyChartPoint {
  dateKey: string;
  label: string;
  breastMl: number;
  formulaMl: number;
  totalMilkMl: number;
  daySleepHours: number;
  nightSleepHours: number;
  totalSleepHours: number;
  diaperCount: number;
}

export function buildAnalyticsSeries(logs: DailyLogItem[], days: 7 | 14): {
  series: DailyChartPoint[];
  avgFeedIntervalHours: number | null;
  avgDiapersPerDay: number;
  avgMilkMlPerDay: number;
  avgSleepHoursPerDay: number;
  nightSleepRatioPct: number;
} {
  const now = new Date();
  const map = new Map<
    string,
    {
      label: string;
      breastMl: number;
      formulaMl: number;
      daySleepMin: number;
      nightSleepMin: number;
      diaperCount: number;
    }
  >();

  const keys: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const key = toLocalDateKey(d);
    keys.push(key);
    map.set(key, {
      label: `${d.getMonth() + 1}/${d.getDate()}`,
      breastMl: 0,
      formulaMl: 0,
      daySleepMin: 0,
      nightSleepMin: 0,
      diaperCount: 0,
    });
  }

  const cutoffMs = now.getTime() - days * 86_400_000;
  const recentMilkTimestamps: number[] = [];

  logs.forEach((item) => {
    const t = new Date(item.timestamp);
    const key = toLocalDateKey(t);
    const bucket = map.get(key);

    if (item.type === 'milk' && t.getTime() >= cutoffMs) {
      recentMilkTimestamps.push(t.getTime());
    }

    if (!bucket) return;

    if (item.type === 'milk') {
      if (item.method === 'formula') {
        bucket.formulaMl += item.amountMl || 0;
      } else if (item.method === 'breast_bottle') {
        bucket.breastMl += item.amountMl || 0;
      } else if (item.method === 'bottle_mixed') {
        const bm = item.breastMilkMl || 0;
        const fm = item.formulaMl || 0;
        if (bm > 0 || fm > 0) {
          bucket.breastMl += bm;
          bucket.formulaMl += fm;
        } else {
          bucket.formulaMl += item.amountMl || 0;
        }
      } else if (item.method === 'mixed') {
        if (item.supplementMethod === 'breast_bottle') {
          bucket.breastMl += item.amountMl || 0;
        } else {
          bucket.formulaMl += item.amountMl || 0;
        }
        if (item.estimatedDirectMl && item.estimatedDirectMl > 0) {
          bucket.breastMl += item.estimatedDirectMl;
        }
      } else if (item.method === 'breast_direct') {
        // Estimate ~4.5 ml per minute of active direct nursing for chart trend continuity only if no ml set
        const mins = (item.leftMinutes || 0) + (item.rightMinutes || 0);
        bucket.breastMl += Math.round(mins * 4.5);
      }
    } else if (item.type === 'sleep') {
      const { dayMinutes, nightMinutes } = splitSleepDayNightMinutes(
        item.startTime || item.timestamp,
        item.endTime
      );
      bucket.daySleepMin += dayMinutes;
      bucket.nightSleepMin += nightMinutes;
    } else if (item.type === 'diaper') {
      bucket.diaperCount += 1;
    }
  });

  const series: DailyChartPoint[] = keys.map((key) => {
    const b = map.get(key)!;
    const dayH = Math.round((b.daySleepMin / 60) * 10) / 10;
    const nightH = Math.round((b.nightSleepMin / 60) * 10) / 10;
    return {
      dateKey: key,
      label: b.label,
      breastMl: b.breastMl,
      formulaMl: b.formulaMl,
      totalMilkMl: b.breastMl + b.formulaMl,
      daySleepHours: dayH,
      nightSleepHours: nightH,
      totalSleepHours: Math.round((dayH + nightH) * 10) / 10,
      diaperCount: b.diaperCount,
    };
  });

  // Compute average feeding interval from sorted milk timestamps (ignore gaps > 12h)
  recentMilkTimestamps.sort((a, b) => a - b);
  let intervalSum = 0;
  let intervalCount = 0;
  for (let i = 1; i < recentMilkTimestamps.length; i++) {
    const diffH = (recentMilkTimestamps[i] - recentMilkTimestamps[i - 1]) / 3_600_000;
    if (diffH >= 0.5 && diffH <= 12) {
      intervalSum += diffH;
      intervalCount += 1;
    }
  }
  const avgFeedIntervalHours =
    intervalCount > 0 ? Math.round((intervalSum / intervalCount) * 10) / 10 : null;

  const totalDiapers = series.reduce((acc, s) => acc + s.diaperCount, 0);
  const totalMilk = series.reduce((acc, s) => acc + s.totalMilkMl, 0);
  const totalDaySleep = series.reduce((acc, s) => acc + s.daySleepHours, 0);
  const totalNightSleep = series.reduce((acc, s) => acc + s.nightSleepHours, 0);
  const totalSleep = totalDaySleep + totalNightSleep;

  return {
    series,
    avgFeedIntervalHours,
    avgDiapersPerDay: Math.round((totalDiapers / days) * 10) / 10,
    avgMilkMlPerDay: Math.round(totalMilk / days),
    avgSleepHoursPerDay: Math.round((totalSleep / days) * 10) / 10,
    nightSleepRatioPct: totalSleep > 0 ? Math.round((totalNightSleep / totalSleep) * 100) : 0,
  };
}

export function generateHandoverSummary(profile: BabyProfile, logs: DailyLogItem[]): string {
  const now = new Date();
  const cutoff = now.getTime() - 24 * 3_600_000;
  const recent = logs.filter((l) => new Date(l.timestamp).getTime() >= cutoff);

  const milks = recent.filter((l): l is MilkLogItem => l.type === 'milk');
  const diapers = recent.filter((l): l is DiaperLogItem => l.type === 'diaper');
  const sleeps = recent.filter((l): l is SleepLogItem => l.type === 'sleep');

  let formulaMl = 0;
  let breastBottleMl = 0;
  let directCount = 0;
  milks.forEach((m) => {
    if (m.method === 'formula') {
      formulaMl += m.amountMl || 0;
    } else if (m.method === 'breast_bottle') {
      breastBottleMl += m.amountMl || 0;
    } else if (m.method === 'bottle_mixed') {
      const bm = m.breastMilkMl || 0;
      const fm = m.formulaMl || 0;
      if (bm > 0 || fm > 0) {
        breastBottleMl += bm;
        formulaMl += fm;
      } else {
        formulaMl += m.amountMl || 0;
      }
    } else if (m.method === 'mixed') {
      directCount += 1;
      if (m.supplementMethod === 'breast_bottle') {
        breastBottleMl += m.amountMl || 0;
      } else {
        formulaMl += m.amountMl || 0;
      }
      if (m.estimatedDirectMl && m.estimatedDirectMl > 0) {
        breastBottleMl += m.estimatedDirectMl;
      }
    } else {
      directCount += 1;
    }
  });
  const totalMl = formulaMl + breastBottleMl;

  let peeCount = 0;
  let poopCount = 0;
  const stoolNotes: string[] = [];
  diapers.forEach((d) => {
    if (d.kind === 'pee' || d.kind === 'both') peeCount += 1;
    if (d.kind === 'poop' || d.kind === 'both') {
      poopCount += 1;
      const colorMap: Record<string, string> = {
        golden: '金黃',
        ochre: '土黃',
        dark_green: '墨綠',
        pale_warning: '偏白/灰白（請留意就醫）',
      };
      const consMap: Record<string, string> = {
        pasty: '糊狀',
        watery: '水便',
        firm: '偏硬',
      };
      const desc = [
        d.stoolColor ? colorMap[d.stoolColor] : '',
        d.stoolConsistency ? consMap[d.stoolConsistency] : '',
      ]
        .filter(Boolean)
        .join('');
      if (desc) stoolNotes.push(`${formatTimeHM(d.timestamp)} ${desc}`);
    }
  });

  const totalSleepMin = sleeps.reduce((acc, s) => acc + (s.durationMinutes || 0), 0);
  const age = calculateBabyAge(profile.birthDate, now);
  const lastMilk = milks[0];

  const ageSummaryText =
    age.ageLabel !== age.daysLabel ? `${age.ageLabel}・${age.daysLabel}` : age.daysLabel;
  const lines = [
    `【${profile.name} 過去 24 小時照顧交班摘要】`,
    `日期時間：${now.getMonth() + 1}/${now.getDate()} ${pad2(now.getHours())}:${pad2(now.getMinutes())}（${ageSummaryText}）`,
    `────────────────`,
    `喝奶總計：${totalMl} ml（共 ${milks.length} 餐${directCount > 0 ? `，含親餵 ${directCount} 次` : ''}）`,
    `  ・母乳瓶餵 ${breastBottleMl} ml ／ 配方奶 ${formulaMl} ml`,
    lastMilk
      ? `  ・上一餐時間：${formatTimeHM(lastMilk.timestamp)}（${
          lastMilk.method === 'breast_direct'
            ? `親餵 ${(lastMilk.leftMinutes || 0) + (lastMilk.rightMinutes || 0)} 分鐘`
            : lastMilk.method === 'bottle_mixed'
              ? `瓶餵混餵：母乳 ${lastMilk.breastMilkMl || 0}ml + 配方奶 ${lastMilk.formulaMl || 0}ml（共 ${
                  lastMilk.amountMl ?? (lastMilk.breastMilkMl || 0) + (lastMilk.formulaMl || 0)
                }ml）`
              : lastMilk.method === 'mixed'
                ? `混餵：親餵 ${(lastMilk.leftMinutes || 0) + (lastMilk.rightMinutes || 0)} 分 + ${
                    lastMilk.supplementMethod === 'breast_bottle' ? '母乳' : '配方奶'
                  } ${lastMilk.amountMl || 0} ml`
                : `${lastMilk.amountMl || 0} ml`
        }）`
      : `  ・上一餐時間：尚無紀錄`,
    `尿布次數：小便 ${peeCount} 次 ／ 大便 ${poopCount} 次`,
    ...(stoolNotes.length > 0 ? [`  ・便便觀察：${stoolNotes.join('、')}`] : []),
    `累計睡眠：${formatDurationMinutes(totalSleepMin)}（共 ${sleeps.length} 段）`,
  ];

  const notes = recent
    .filter((l) => l.note && l.note.trim())
    .slice(0, 5)
    .map((l) => `  ・${formatTimeHM(l.timestamp)} [${l.caregiver}] ${l.note}`);

  if (notes.length > 0) {
    lines.push(`近期備註：`, ...notes);
  }

  return lines.join('\n');
}
