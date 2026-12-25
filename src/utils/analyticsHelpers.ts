import {
  DailyLogItem,
  DiaperLogItem,
  MilkLogItem,
  SleepLogItem,
  TemperatureLogItem,
} from '../types/baby';
import { formatDurationMinutes, formatTimeHM, pad2, toLocalDateKey } from './formatters';

export type RoutineFilterKey =
  | 'all'
  | 'milk'
  | 'sleep'
  | 'diaper'
  | 'solid'
  | 'bath'
  | 'health';

export interface MilkMealDetail {
  id: string;
  timeHM: string;
  timestamp: string;
  ml: number;
  label: string;
  caregiver: string;
  note?: string;
}

export interface TempReadingDetail {
  id: string;
  timeHM: string;
  temperatureC: number;
  siteLabel: string;
  caregiver: string;
  note?: string;
}

export interface RoutineTrackEvent {
  id: string;
  logId: string;
  category: Exclude<RoutineFilterKey, 'all'>;
  logType: DailyLogItem['type'];
  startMinute: number; // 0..1440
  endMinute: number; // for sleep intervals; equals startMinute for point events
  isInterval: boolean;
  isPoop?: boolean;
  isFever?: boolean;
  isMildFever?: boolean;
  timeLabel: string;
  title: string;
  detailLine: string;
  caregiver: string;
  note?: string;
}

export interface DayAnalyticsRow {
  dateKey: string;
  shortLabel: string; // e.g. 12/12
  weekdayLabel: string; // e.g. 週六
  headerLabel: string; // e.g. 12/12 (週六)
  // Milk per-meal stacked data
  meals: MilkMealDetail[];
  totalMilkMl: number;
  mealCount: number;
  // Dynamic meal0..mealN keys added on the chart row
  [mealKey: string]: unknown;
}

export interface DayTempRow {
  dateKey: string;
  shortLabel: string;
  headerLabel: string;
  maxTempC: number | null;
  readings: TempReadingDetail[];
}

export interface DayDiaperRow {
  dateKey: string;
  shortLabel: string;
  headerLabel: string;
  peeCount: number;
  poopCount: number;
  pieceCount: number;
}

export interface DayRoutineTrack {
  dateKey: string;
  headerLabel: string;
  milkCount: number;
  milkMl: number;
  sleepCount: number;
  sleepMinutes: number;
  diaperCount: number;
  poopCount: number;
  events: RoutineTrackEvent[];
}

export interface ComprehensiveAnalytics {
  dateKeys: string[];
  maxMealsPerDay: number;
  milkRows: DayAnalyticsRow[];
  avgMilkMlPerDay: number;
  avgMealsPerDay: number;
  tempRows: DayTempRow[];
  avgTempC: number | null;
  maxTempC: number | null;
  diaperRows: DayDiaperRow[];
  avgPeePerDay: number;
  avgPoopPerDay: number;
  avgPiecesPerDay: number;
  routineTracks: DayRoutineTrack[]; // newest first for easy scanning
}

const WEEKDAY_ZH = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];

const SITE_LABELS: Record<string, string> = {
  ear: '耳溫',
  forehead: '額溫',
  rectal: '肛溫',
  armpit: '腋溫',
};

const BATH_LABELS: Record<string, string> = {
  tub: '盆浴洗澡',
  sponge: '擦澡',
  hair: '洗頭',
};

const ALLERGY_LABELS: Record<string, string> = {
  none: '無過敏',
  mild_watch: '微紅疹觀察',
  allergic: '過敏反應',
};

export function enumerateDateKeys(startYmd: string, endYmd: string, maxDays = 60): string[] {
  const start = new Date(`${startYmd}T12:00:00`);
  const end = new Date(`${endYmd}T12:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return [toLocalDateKey(new Date())];
  }
  const from = start.getTime() <= end.getTime() ? start : end;
  const to = start.getTime() <= end.getTime() ? end : start;

  const keys: string[] = [];
  const cursor = new Date(from);
  while (cursor.getTime() <= to.getTime() && keys.length < maxDays) {
    keys.push(toLocalDateKey(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return keys;
}

function getMilkMlForStats(item: MilkLogItem): number {
  if (item.method === 'breast_direct') return 0;
  if (item.method === 'bottle_mixed') {
    return item.amountMl ?? (item.breastMilkMl || 0) + (item.formulaMl || 0);
  }
  if (item.method === 'mixed') {
    return (item.amountMl || 0) + (item.estimatedDirectMl || 0);
  }
  return item.amountMl || 0;
}

function describeMilkBrief(item: MilkLogItem): string {
  if (item.method === 'breast_direct') {
    const totalMins = (item.leftMinutes || 0) + (item.rightMinutes || 0);
    return `親餵 ${totalMins} 分鐘`;
  }
  if (item.method === 'bottle_mixed') {
    const bm = item.breastMilkMl || 0;
    const fm = item.formulaMl || 0;
    const total = item.amountMl ?? bm + fm;
    return `瓶餵混餵：母乳 ${bm}ml + 配方奶 ${fm}ml（共 ${total}ml）`;
  }
  if (item.method === 'mixed') {
    const totalMins = (item.leftMinutes || 0) + (item.rightMinutes || 0);
    const supp = item.supplementMethod === 'breast_bottle' ? '母乳' : '配方奶';
    return `混餵：親餵 ${totalMins} 分 + ${supp} ${item.amountMl || 0} ml`;
  }
  const kind = item.method === 'formula' ? '瓶餵配方奶' : '瓶餵母乳';
  return `${kind} ${item.amountMl || 0} ml`;
}

function minuteOfDay(d: Date): number {
  return d.getHours() * 60 + d.getMinutes();
}

export function buildComprehensiveAnalytics(
  logs: DailyLogItem[],
  startDateKey: string,
  endDateKey: string
): ComprehensiveAnalytics {
  const dateKeys = enumerateDateKeys(startDateKey, endDateKey, 60);
  const keySet = new Set(dateKeys);

  // Per-day buckets
  const milkByDay = new Map<string, MilkLogItem[]>();
  const tempByDay = new Map<string, TemperatureLogItem[]>();
  const diaperByDay = new Map<string, DiaperLogItem[]>();
  const eventsByDay = new Map<string, RoutineTrackEvent[]>();
  const sleepCountByDay = new Map<string, number>();
  const sleepMinsByDay = new Map<string, number>();

  dateKeys.forEach((k) => {
    milkByDay.set(k, []);
    tempByDay.set(k, []);
    diaperByDay.set(k, []);
    eventsByDay.set(k, []);
    sleepCountByDay.set(k, 0);
    sleepMinsByDay.set(k, 0);
  });

  // Populate buckets
  logs.forEach((item) => {
    const startDt = new Date(item.timestamp);
    const key = toLocalDateKey(startDt);

    // Handle sleep specially so overnight sleeps render across both start day and end day tracks
    if (item.type === 'sleep') {
      const sItem = item as SleepLogItem;
      const sStart = new Date(sItem.startTime || sItem.timestamp);
      const sEnd = new Date(sItem.endTime);
      if (Number.isNaN(sStart.getTime()) || Number.isNaN(sEnd.getTime())) return;
      const safeEnd =
        sEnd.getTime() > sStart.getTime()
          ? sEnd
          : new Date(sStart.getTime() + Math.max(1, sItem.durationMinutes || 15) * 60_000);

      let cursor = new Date(sStart);
      let safety = 0;
      while (cursor.getTime() < safeEnd.getTime() && safety < 4) {
        safety += 1;
        const dayKey = toLocalDateKey(cursor);
        const nextMidnight = new Date(cursor);
        nextMidnight.setHours(24, 0, 0, 0);
        const segEnd = safeEnd.getTime() < nextMidnight.getTime() ? safeEnd : nextMidnight;
        const startMin = minuteOfDay(cursor);
        const endMin =
          segEnd.getTime() === nextMidnight.getTime() ? 1440 : Math.max(startMin + 5, minuteOfDay(segEnd));
        const segDuration = Math.max(1, Math.round((segEnd.getTime() - cursor.getTime()) / 60_000));

        if (keySet.has(dayKey)) {
          sleepCountByDay.set(dayKey, (sleepCountByDay.get(dayKey) || 0) + 1);
          sleepMinsByDay.set(dayKey, (sleepMinsByDay.get(dayKey) || 0) + segDuration);
          eventsByDay.get(dayKey)!.push({
            id: `${sItem.id}-${dayKey}`,
            logId: sItem.id,
            category: 'sleep',
            logType: 'sleep',
            startMinute: startMin,
            endMinute: endMin,
            isInterval: true,
            timeLabel: `${formatTimeHM(sStart.toISOString())} – ${formatTimeHM(safeEnd.toISOString())}`,
            title: `睡眠 ${formatDurationMinutes(sItem.durationMinutes || segDuration)}`,
            detailLine:
              segDuration < (sItem.durationMinutes || segDuration)
                ? `跨日睡眠（當日佔 ${formatDurationMinutes(segDuration)}）`
                : `共睡 ${formatDurationMinutes(segDuration)}`,
            caregiver: sItem.caregiver,
            note: sItem.note,
          });
        }
        cursor = nextMidnight;
      }
      return;
    }

    if (!keySet.has(key)) return;
    const min = minuteOfDay(startDt);
    const timeHM = formatTimeHM(item.timestamp);

    if (item.type === 'milk') {
      milkByDay.get(key)!.push(item);
      const ml = getMilkMlForStats(item);
      eventsByDay.get(key)!.push({
        id: item.id,
        logId: item.id,
        category: 'milk',
        logType: 'milk',
        startMinute: min,
        endMinute: min,
        isInterval: false,
        timeLabel: timeHM,
        title: describeMilkBrief(item),
        detailLine: [
          ml > 0 ? `計入奶量 ${ml} ml` : '',
          item.nippleSize ? `奶嘴 ${item.nippleSize}` : '',
          item.brand || '',
        ]
          .filter(Boolean)
          .join(' · '),
        caregiver: item.caregiver,
        note: item.note,
      });
    } else if (item.type === 'diaper') {
      diaperByDay.get(key)!.push(item);
      const hasPoop = item.kind === 'poop' || item.kind === 'both';
      const title =
        item.kind === 'pee' ? '換尿布：噓噓' : item.kind === 'poop' ? '換尿布：便便' : '換尿布：噓噓＋便便';
      eventsByDay.get(key)!.push({
        id: item.id,
        logId: item.id,
        category: 'diaper',
        logType: 'diaper',
        startMinute: min,
        endMinute: min,
        isInterval: false,
        isPoop: hasPoop,
        timeLabel: timeHM,
        title,
        detailLine: hasPoop ? '含排便紀錄' : '小便正常',
        caregiver: item.caregiver,
        note: item.note,
      });
    } else if (item.type === 'temperature') {
      tempByDay.get(key)!.push(item);
      const site = SITE_LABELS[item.measureSite] || '耳溫';
      eventsByDay.get(key)!.push({
        id: item.id,
        logId: item.id,
        category: 'health',
        logType: 'temperature',
        startMinute: min,
        endMinute: min,
        isInterval: false,
        isFever: item.temperatureC >= 38.0,
        isMildFever: item.temperatureC >= 37.5 && item.temperatureC < 38.0,
        timeLabel: timeHM,
        title: `體溫 ${item.temperatureC.toFixed(1)}°C（${site}）`,
        detailLine:
          item.temperatureC >= 38.0
            ? '高於 38.0°C 發燒警戒線'
            : item.temperatureC >= 37.5
              ? '達 37.5°C 微燒提示線'
              : '體溫正常範圍',
        caregiver: item.caregiver,
        note: item.note,
      });
    } else if (item.type === 'medicine') {
      eventsByDay.get(key)!.push({
        id: item.id,
        logId: item.id,
        category: 'health',
        logType: 'medicine',
        startMinute: min,
        endMinute: min,
        isInterval: false,
        timeLabel: timeHM,
        title: `${item.medicineName}${item.dosage ? ` · ${item.dosage}` : ''}`,
        detailLine: item.isVitaminD3 ? '每日保健打卡' : '餵藥 / 保健紀錄',
        caregiver: item.caregiver,
        note: item.note,
      });
    } else if (item.type === 'symptom') {
      eventsByDay.get(key)!.push({
        id: item.id,
        logId: item.id,
        category: 'health',
        logType: 'symptom',
        startMinute: min,
        endMinute: min,
        isInterval: false,
        isFever: true,
        timeLabel: timeHM,
        title: `症狀：${(item.symptomTags || []).join('、') || '異常觀察'}`,
        detailLine: '健康觀察紀錄',
        caregiver: item.caregiver,
        note: item.note,
      });
    } else if (item.type === 'solid') {
      eventsByDay.get(key)!.push({
        id: item.id,
        logId: item.id,
        category: 'solid',
        logType: 'solid',
        startMinute: min,
        endMinute: min,
        isInterval: false,
        timeLabel: timeHM,
        title: `副食品：${item.foodName}${item.foodAmount ? ` ${item.foodAmount}` : ''}`,
        detailLine: ALLERGY_LABELS[item.allergyReaction] || '無過敏',
        caregiver: item.caregiver,
        note: item.note,
      });
    } else if (item.type === 'bath') {
      eventsByDay.get(key)!.push({
        id: item.id,
        logId: item.id,
        category: 'bath',
        logType: 'bath',
        startMinute: min,
        endMinute: min,
        isInterval: false,
        timeLabel: timeHM,
        title: `${BATH_LABELS[item.bathType] || '洗澡'}${item.waterTempC ? `（${item.waterTempC}°C）` : ''}`,
        detailLine: '清潔沐浴',
        caregiver: item.caregiver,
        note: item.note,
      });
    }
  });

  // 1. Build Milk per-meal stacked rows
  let maxMealsPerDay = 0;
  const rawMilkEntries = dateKeys.map((key) => {
    const d = new Date(`${key}T12:00:00`);
    const shortLabel = `${d.getMonth() + 1}/${d.getDate()}`;
    const weekdayLabel = WEEKDAY_ZH[d.getDay()];
    const headerLabel = `${shortLabel} (${weekdayLabel})`;

    const dayMilks = [...(milkByDay.get(key) || [])].sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );
    const meals: MilkMealDetail[] = dayMilks.map((m) => ({
      id: m.id,
      timeHM: formatTimeHM(m.timestamp),
      timestamp: m.timestamp,
      ml: getMilkMlForStats(m),
      label: describeMilkBrief(m),
      caregiver: m.caregiver,
      note: m.note,
    }));

    const mlMeals = meals.filter((m) => m.ml > 0);
    if (mlMeals.length > maxMealsPerDay) maxMealsPerDay = mlMeals.length;

    const totalMilkMl = meals.reduce((sum, m) => sum + m.ml, 0);
    return {
      dateKey: key,
      shortLabel,
      weekdayLabel,
      headerLabel,
      meals,
      mlMeals,
      totalMilkMl,
      mealCount: meals.length,
    };
  });

  const milkRows: DayAnalyticsRow[] = rawMilkEntries.map((entry) => {
    const row: DayAnalyticsRow = {
      dateKey: entry.dateKey,
      shortLabel: entry.shortLabel,
      weekdayLabel: entry.weekdayLabel,
      headerLabel: entry.headerLabel,
      meals: entry.meals,
      totalMilkMl: entry.totalMilkMl,
      mealCount: entry.mealCount,
      topAnchor: 0,
    };
    for (let i = 0; i < maxMealsPerDay; i++) {
      row[`meal${i}`] = entry.mlMeals[i] ? entry.mlMeals[i].ml : 0;
    }
    return row;
  });

  const milkActiveDays = milkRows.filter((r) => r.mealCount > 0).length;
  const milkDivisor = milkActiveDays > 0 ? milkActiveDays : Math.max(1, dateKeys.length);
  const sumMilkMl = milkRows.reduce((acc, r) => acc + r.totalMilkMl, 0);
  const sumMeals = milkRows.reduce((acc, r) => acc + r.mealCount, 0);
  const avgMilkMlPerDay = Math.round(sumMilkMl / milkDivisor);
  const avgMealsPerDay = Math.round((sumMeals / milkDivisor) * 10) / 10;

  // 2. Build Temperature trend rows
  const allTemps: number[] = [];
  const tempRows: DayTempRow[] = dateKeys.map((key) => {
    const d = new Date(`${key}T12:00:00`);
    const shortLabel = `${d.getMonth() + 1}/${d.getDate()}`;
    const headerLabel = `${shortLabel} (${WEEKDAY_ZH[d.getDay()]})`;
    const list = [...(tempByDay.get(key) || [])].sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );
    const readings: TempReadingDetail[] = list.map((t) => {
      allTemps.push(t.temperatureC);
      return {
        id: t.id,
        timeHM: formatTimeHM(t.timestamp),
        temperatureC: t.temperatureC,
        siteLabel: SITE_LABELS[t.measureSite] || '耳溫',
        caregiver: t.caregiver,
        note: t.note,
      };
    });
    const maxTempC =
      readings.length > 0 ? Math.max(...readings.map((r) => r.temperatureC)) : null;
    return {
      dateKey: key,
      shortLabel,
      headerLabel,
      maxTempC,
      readings,
    };
  });

  const avgTempC =
    allTemps.length > 0
      ? Math.round((allTemps.reduce((a, b) => a + b, 0) / allTemps.length) * 10) / 10
      : null;
  const maxTempC = allTemps.length > 0 ? Math.max(...allTemps) : null;

  // 3. Build Diaper pee/poop dual-line rows
  const diaperRows: DayDiaperRow[] = dateKeys.map((key) => {
    const d = new Date(`${key}T12:00:00`);
    const shortLabel = `${d.getMonth() + 1}/${d.getDate()}`;
    const headerLabel = `${shortLabel} (${WEEKDAY_ZH[d.getDay()]})`;
    const list = diaperByDay.get(key) || [];
    let peeCount = 0;
    let poopCount = 0;
    list.forEach((item) => {
      if (item.kind === 'pee' || item.kind === 'both') peeCount += 1;
      if (item.kind === 'poop' || item.kind === 'both') poopCount += 1;
    });
    return {
      dateKey: key,
      shortLabel,
      headerLabel,
      peeCount,
      poopCount,
      pieceCount: list.length,
    };
  });

  const diaperActiveDays = diaperRows.filter((r) => r.pieceCount > 0).length;
  const diaperDivisor = diaperActiveDays > 0 ? diaperActiveDays : Math.max(1, dateKeys.length);
  const avgPeePerDay =
    Math.round((diaperRows.reduce((s, r) => s + r.peeCount, 0) / diaperDivisor) * 10) / 10;
  const avgPoopPerDay =
    Math.round((diaperRows.reduce((s, r) => s + r.poopCount, 0) / diaperDivisor) * 10) / 10;
  const avgPiecesPerDay =
    Math.round((diaperRows.reduce((s, r) => s + r.pieceCount, 0) / diaperDivisor) * 10) / 10;

  // 4. Build 24h Routine Tracks (newest day first)
  const routineTracks: DayRoutineTrack[] = [...dateKeys].reverse().map((key) => {
    const d = new Date(`${key}T12:00:00`);
    const shortLabel = `${d.getMonth() + 1}/${d.getDate()}`;
    const headerLabel = `${shortLabel} (${WEEKDAY_ZH[d.getDay()]})`;
    const dayMilks = milkByDay.get(key) || [];
    const dayDiapers = diaperByDay.get(key) || [];
    const poopCount = dayDiapers.filter((x) => x.kind === 'poop' || x.kind === 'both').length;
    const events = [...(eventsByDay.get(key) || [])].sort(
      (a, b) => a.startMinute - b.startMinute
    );

    return {
      dateKey: key,
      headerLabel,
      milkCount: dayMilks.length,
      milkMl: dayMilks.reduce((acc, m) => acc + getMilkMlForStats(m), 0),
      sleepCount: sleepCountByDay.get(key) || 0,
      sleepMinutes: sleepMinsByDay.get(key) || 0,
      diaperCount: dayDiapers.length,
      poopCount,
      events,
    };
  });

  return {
    dateKeys,
    maxMealsPerDay,
    milkRows,
    avgMilkMlPerDay,
    avgMealsPerDay,
    tempRows,
    avgTempC,
    maxTempC,
    diaperRows,
    avgPeePerDay,
    avgPoopPerDay,
    avgPiecesPerDay,
    routineTracks,
  };
}

export function formatRangeDisplay(startKey: string, endKey: string): string {
  const fmt = (ymd: string) => {
    const [y, m, d] = ymd.split('-');
    return `${y}/${pad2(Number(m))}/${pad2(Number(d))}`;
  };
  return `${fmt(startKey)} – ${fmt(endKey)}`;
}
