import { VaccineChecklistEntry, VaccineChecklistMap } from '../types/baby';
import { pad2, toLocalDateKey } from '../utils/formatters';

export const DEFAULT_FALLBACK_BIRTH_DATE = '2026-11-24';

export interface WellBabyMilestoneDef {
  id: string;
  order: number;
  shortTitle: string; // e.g. '第 1 次健兒門診'
  ageLabel: string; // e.g. '滿 1 個月'
  subsidyWindow?: string; // e.g. '補助期程 0–2 個月'
  monthsOffset: number;
  category: 'checkup_and_vaccine' | 'vaccine_only' | 'checkup_only';
  primaryLabel: string; // '同步疫苗' | '項目'
  primaryItems: string;
  extraNote?: string;
}

export type ScheduleItemStatus = 'completed' | 'overdue' | 'due_soon' | 'upcoming';

export interface ComputedWellBabyItem extends WellBabyMilestoneDef {
  recommendedDate: string; // YYYY-MM-DD
  recommendedDateSlash: string; // YYYY/MM/DD
  diffDays: number; // recommended - today (positive = future, 0 = today, negative = past)
  status: ScheduleItemStatus;
  checkEntry?: VaccineChecklistEntry;
}

/**
 * Taiwan MOHW (國健署兒童預防保健 7 次健兒門診 + 疾管署公費常規疫苗接種) official schedule.
 */
export const TAIWAN_WELL_BABY_MILESTONES: WellBabyMilestoneDef[] = [
  {
    id: 'wb-chk-1',
    order: 1,
    shortTitle: '第 1 次健兒門診',
    ageLabel: '滿 1 個月',
    subsidyWindow: '補助期程 0–2 個月',
    monthsOffset: 1,
    category: 'checkup_and_vaccine',
    primaryLabel: '同步疫苗',
    primaryItems: 'B 型肝炎第 2 劑',
  },
  {
    id: 'wb-chk-2',
    order: 2,
    shortTitle: '第 2 次健兒門診',
    ageLabel: '滿 2 個月',
    subsidyWindow: '補助期程 2–4 個月',
    monthsOffset: 2,
    category: 'checkup_and_vaccine',
    primaryLabel: '同步疫苗',
    primaryItems: '五合一第 1 劑、13 價結合型肺炎鏈球菌第 1 劑',
    extraNote: '可評估自費輪狀病毒口服疫苗',
  },
  {
    id: 'wb-chk-3',
    order: 3,
    shortTitle: '第 3 次健兒門診',
    ageLabel: '滿 4 個月',
    subsidyWindow: '補助期程 4–10 個月',
    monthsOffset: 4,
    category: 'checkup_and_vaccine',
    primaryLabel: '同步疫苗',
    primaryItems: '五合一第 2 劑、13 價結合型肺炎鏈球菌第 2 劑',
  },
  {
    id: 'wb-vac-6m',
    order: 4,
    shortTitle: '滿 6 個月常規接種',
    ageLabel: '出生滿 6 個月',
    monthsOffset: 6,
    category: 'vaccine_only',
    primaryLabel: '同步疫苗',
    primaryItems: 'B 型肝炎第 3 劑、五合一第 3 劑',
    extraNote: '滿 6 個月起符合公費流感疫苗資格',
  },
  {
    id: 'wb-chk-4',
    order: 5,
    shortTitle: '第 4 次健兒門診',
    ageLabel: '滿 10 個月',
    subsidyWindow: '補助期程 10 個月–1.5 歲',
    monthsOffset: 10,
    category: 'checkup_only',
    primaryLabel: '項目',
    primaryItems: '發展評估、視力與塗氟口腔檢查',
  },
  {
    id: 'wb-vac-12m',
    order: 6,
    shortTitle: '滿 1 歲（12 個月）常規接種',
    ageLabel: '滿 12 個月',
    monthsOffset: 12,
    category: 'vaccine_only',
    primaryLabel: '同步疫苗',
    primaryItems: '水痘疫苗第 1 劑、麻疹腮腺炎德國麻疹（MMR）第 1 劑、13 價肺炎鏈球菌第 3 劑',
  },
  {
    id: 'wb-chk-5',
    order: 7,
    shortTitle: '第 5 次健兒門診',
    ageLabel: '滿 1 歲 6 個月',
    subsidyWindow: '補助期程 1.5–2 歲',
    monthsOffset: 18,
    category: 'checkup_and_vaccine',
    primaryLabel: '同步疫苗',
    primaryItems: '五合一第 4 劑、A 型肝炎第 1 劑、日本腦炎第 1 劑（滿 15 個月起可接種）',
  },
  {
    id: 'wb-chk-6',
    order: 8,
    shortTitle: '第 6 次健兒門診',
    ageLabel: '滿 2 歲',
    subsidyWindow: '補助期程 2–3 歲',
    monthsOffset: 24,
    category: 'checkup_only',
    primaryLabel: '項目',
    primaryItems: '兒童發展篩檢',
    extraNote: '滿 2 歲 3 個月接種 A 肝第 2 劑、滿 2 歲 6 個月接種日本腦炎第 2 劑',
  },
  {
    id: 'wb-chk-7',
    order: 9,
    shortTitle: '第 7 次健兒門診',
    ageLabel: '滿 3 歲前',
    subsidyWindow: '補助期程 3–7 歲前',
    monthsOffset: 36,
    category: 'checkup_only',
    primaryLabel: '項目',
    primaryItems: '學齡前發展與視力聽力篩檢',
    extraNote: '滿 5 歲至入小學前接種 MMR 第 2 劑、四合一、日本腦炎第 3 劑',
  },
];

/**
 * Adds exact calendar months to a YYYY-MM-DD date string, clamping day to the target month's last day.
 */
export function addMonthsToYmd(birthDateYmd: string, monthsOffset: number): string {
  const safeBase =
    /^\d{4}-\d{2}-\d{2}$/.test((birthDateYmd || '').trim())
      ? birthDateYmd.trim()
      : DEFAULT_FALLBACK_BIRTH_DATE;

  const [yStr, mStr, dStr] = safeBase.split('-');
  const y = Number(yStr);
  const m0 = Number(mStr) - 1;
  const d = Number(dStr);

  const totalMonths = y * 12 + m0 + monthsOffset;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth0 = totalMonths % 12;
  const lastDayOfTargetMonth = new Date(targetYear, targetMonth0 + 1, 0).getDate();
  const targetDay = Math.min(d, lastDayOfTargetMonth);

  return `${targetYear}-${pad2(targetMonth0 + 1)}-${pad2(targetDay)}`;
}

function diffCalendarDays(fromYmd: string, toYmd: string): number {
  const [fy, fm, fd] = fromYmd.split('-').map(Number);
  const [ty, tm, td] = toYmd.split('-').map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((toUtc - fromUtc) / 86_400_000);
}

export function computeWellBabySchedule(
  birthDateYmd: string,
  checklist: VaccineChecklistMap = {},
  today = new Date()
): {
  effectiveBirthDate: string;
  items: ComputedWellBabyItem[];
  nextUpcoming: ComputedWellBabyItem | null;
  completedCount: number;
} {
  const effectiveBirthDate = /^\d{4}-\d{2}-\d{2}$/.test((birthDateYmd || '').trim())
    ? birthDateYmd.trim()
    : DEFAULT_FALLBACK_BIRTH_DATE;
  const todayYmd = toLocalDateKey(today);

  const items: ComputedWellBabyItem[] = TAIWAN_WELL_BABY_MILESTONES.map((def) => {
    const recommendedDate = addMonthsToYmd(effectiveBirthDate, def.monthsOffset);
    const recommendedDateSlash = recommendedDate.replace(/-/g, '/');
    const diffDays = diffCalendarDays(todayYmd, recommendedDate);
    const checkEntry = checklist[def.id];

    let status: ScheduleItemStatus;
    if (checkEntry?.completed) {
      status = 'completed';
    } else if (diffDays < 0) {
      status = 'overdue';
    } else if (diffDays <= 14) {
      status = 'due_soon';
    } else {
      status = 'upcoming';
    }

    return {
      ...def,
      recommendedDate,
      recommendedDateSlash,
      diffDays,
      status,
      checkEntry,
    };
  });

  const completedCount = items.filter((item) => item.status === 'completed').length;
  const nextUpcoming = items.find((item) => item.status !== 'completed') || null;

  return {
    effectiveBirthDate,
    items,
    nextUpcoming,
    completedCount,
  };
}

function escapeIcsText(raw: string): string {
  return raw
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

/**
 * Generates and downloads a standard RFC 5545 .ics calendar file compatible with iPhone Calendar.
 * Defaults to 09:00–10:00 local time on the recommended date with an on-time 09:00 alarm.
 */
export function downloadWellBabyIcs(babyName: string, item: ComputedWellBabyItem): void {
  const ymdCompact = item.recommendedDate.replace(/-/g, '');
  const now = new Date();
  const dtStamp =
    `${now.getUTCFullYear()}${pad2(now.getUTCMonth() + 1)}${pad2(now.getUTCDate())}` +
    `T${pad2(now.getUTCHours())}${pad2(now.getUTCMinutes())}${pad2(now.getUTCSeconds())}Z`;

  const title = `寶寶健兒門診＆疫苗接種｜${babyName} ${item.shortTitle}（${item.ageLabel}）`;
  const descLines = [
    `寶寶：${babyName}`,
    `階段：${item.shortTitle}（${item.ageLabel}${item.subsidyWindow ? `，${item.subsidyWindow}` : ''}）`,
    `${item.primaryLabel}：${item.primaryItems}`,
    ...(item.extraNote ? [`提醒備註：${item.extraNote}`] : []),
    `請記得攜帶：兒童健康手冊（寶寶手冊）、健保卡。`,
  ];

  const icsLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//NordicBabyLog//WellBabySchedule//ZH-TW',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${item.id}-${ymdCompact}@nordic-baby-log`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${ymdCompact}T090000`,
    `DTEND:${ymdCompact}T100000`,
    `SUMMARY:${escapeIcsText(title)}`,
    `DESCRIPTION:${escapeIcsText(descLines.join('\n'))}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(`今天早上 09:00：${title}`)}`,
    'TRIGGER:-PT0M',
    'END:VALARM',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(`明天提醒：${title}（記得帶寶寶手冊與健保卡）`)}`,
    'TRIGGER:-P1D',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const blob = new Blob([icsLines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${babyName}_${item.shortTitle}_${item.recommendedDate}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
