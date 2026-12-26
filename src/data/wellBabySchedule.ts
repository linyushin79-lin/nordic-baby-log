import {
  CustomWellBabyCategory,
  CustomWellBabyItem,
  VaccineChecklistEntry,
  VaccineChecklistMap,
} from '../types/baby';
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

export const CUSTOM_WELL_BABY_CATEGORIES: Array<{
  id: CustomWellBabyCategory;
  label: string;
  quickExamples: string[];
}> = [
  {
    id: 'self_paid_vaccine',
    label: '自費疫苗',
    quickExamples: [
      '輪狀病毒口服疫苗',
      '腸病毒 71 型疫苗',
      'B 型腦膜炎雙球菌疫苗',
      '呼吸道融合病毒單株抗體',
    ],
  },
  {
    id: 'clinic_followup',
    label: '門診/追蹤',
    quickExamples: [
      '新生兒黃疸追蹤',
      '小兒科回診',
      '兒童牙科塗氟',
      '滿月體重追蹤',
    ],
  },
  {
    id: 'other_checkup',
    label: '其他檢查',
    quickExamples: [
      '新生兒自費超音波',
      '聽力／視力複檢',
      '髖關節篩檢',
      '兒童發展評估',
    ],
  },
];

export function getCustomCategoryLabel(category: CustomWellBabyCategory): string {
  return (
    CUSTOM_WELL_BABY_CATEGORIES.find((c) => c.id === category)?.label || '其他檢查'
  );
}

export type ScheduleItemStatus = 'completed' | 'overdue' | 'due_soon' | 'upcoming';

export interface ComputedPublicWellBabyItem extends WellBabyMilestoneDef {
  isCustom: false;
  recommendedDate: string; // YYYY-MM-DD
  recommendedDateSlash: string; // YYYY/MM/DD
  scheduledDate?: string; // YYYY-MM-DD (manual appointment date)
  scheduledDateSlash?: string; // YYYY/MM/DD
  scheduledNote?: string;
  effectiveDate: string; // scheduledDate || recommendedDate
  effectiveDateSlash: string; // YYYY/MM/DD
  hasCustomScheduledDate: boolean;
  diffDays: number; // effectiveDate - today (positive = future, 0 = today, negative = past)
  status: ScheduleItemStatus;
  checkEntry?: VaccineChecklistEntry;
}

export interface ComputedCustomWellBabyItem {
  isCustom: true;
  id: string;
  shortTitle: string;
  customCategory: CustomWellBabyCategory;
  categoryLabel: string;
  scheduledDate: string; // YYYY-MM-DD
  scheduledDateSlash: string; // YYYY/MM/DD
  effectiveDate: string; // YYYY-MM-DD
  effectiveDateSlash: string; // YYYY/MM/DD
  hasCustomScheduledDate: true;
  note?: string;
  completedDate?: string;
  completedNote?: string;
  diffDays: number;
  status: ScheduleItemStatus;
  customItem: CustomWellBabyItem;
}

export type ComputedWellBabyItem =
  | ComputedPublicWellBabyItem
  | ComputedCustomWellBabyItem;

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

function isValidYmd(raw?: string): raw is string {
  return typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim());
}

/**
 * Adds exact calendar months to a YYYY-MM-DD date string, clamping day to the target month's last day.
 */
export function addMonthsToYmd(birthDateYmd: string, monthsOffset: number): string {
  const safeBase = isValidYmd(birthDateYmd)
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

function resolveStatus(completed: boolean, diffDays: number): ScheduleItemStatus {
  if (completed) return 'completed';
  if (diffDays < 0) return 'overdue';
  if (diffDays <= 14) return 'due_soon';
  return 'upcoming';
}

export function computeWellBabySchedule(
  birthDateYmd: string,
  checklist: VaccineChecklistMap = {},
  customItems: CustomWellBabyItem[] = [],
  today = new Date()
): {
  effectiveBirthDate: string;
  items: ComputedWellBabyItem[];
  nextUpcoming: ComputedWellBabyItem | null;
  completedCount: number;
  customCount: number;
} {
  const effectiveBirthDate = isValidYmd(birthDateYmd)
    ? birthDateYmd.trim()
    : DEFAULT_FALLBACK_BIRTH_DATE;
  const todayYmd = toLocalDateKey(today);

  const publicItems: ComputedPublicWellBabyItem[] = TAIWAN_WELL_BABY_MILESTONES.map((def) => {
    const recommendedDate = addMonthsToYmd(effectiveBirthDate, def.monthsOffset);
    const recommendedDateSlash = recommendedDate.replace(/-/g, '/');
    const checkEntry = checklist[def.id];
    const scheduledDate = isValidYmd(checkEntry?.scheduledDate)
      ? checkEntry!.scheduledDate!.trim()
      : undefined;
    const scheduledDateSlash = scheduledDate ? scheduledDate.replace(/-/g, '/') : undefined;
    const effectiveDate = scheduledDate || recommendedDate;
    const effectiveDateSlash = effectiveDate.replace(/-/g, '/');
    const diffDays = diffCalendarDays(todayYmd, effectiveDate);
    const status = resolveStatus(Boolean(checkEntry?.completed), diffDays);

    return {
      ...def,
      isCustom: false,
      recommendedDate,
      recommendedDateSlash,
      scheduledDate,
      scheduledDateSlash,
      scheduledNote: checkEntry?.scheduledNote?.trim() || undefined,
      effectiveDate,
      effectiveDateSlash,
      hasCustomScheduledDate: Boolean(scheduledDate),
      diffDays,
      status,
      checkEntry,
    };
  });

  const computedCustomItems: ComputedCustomWellBabyItem[] = (customItems || [])
    .filter((c) => Boolean(c && c.id && c.title))
    .map((customItem) => {
      const safeDate = isValidYmd(customItem.scheduledDate)
        ? customItem.scheduledDate.trim()
        : todayYmd;
      const safeDateSlash = safeDate.replace(/-/g, '/');
      const diffDays = diffCalendarDays(todayYmd, safeDate);
      const status = resolveStatus(Boolean(customItem.completed), diffDays);
      return {
        isCustom: true,
        id: customItem.id,
        shortTitle: customItem.title.trim(),
        customCategory: customItem.category || 'clinic_followup',
        categoryLabel: getCustomCategoryLabel(customItem.category || 'clinic_followup'),
        scheduledDate: safeDate,
        scheduledDateSlash: safeDateSlash,
        effectiveDate: safeDate,
        effectiveDateSlash: safeDateSlash,
        hasCustomScheduledDate: true,
        note: customItem.note?.trim() || undefined,
        completedDate: customItem.completedDate,
        completedNote: customItem.completedNote?.trim() || undefined,
        diffDays,
        status,
        customItem,
      };
    });

  // Unified chronological sort across both public milestones and custom schedules
  const items: ComputedWellBabyItem[] = [...publicItems, ...computedCustomItems].sort((a, b) => {
    const dateDiff = a.effectiveDate.localeCompare(b.effectiveDate);
    if (dateDiff !== 0) return dateDiff;
    if (!a.isCustom && !b.isCustom) return a.order - b.order;
    if (a.isCustom && b.isCustom) {
      return (a.customItem.createdAt || '').localeCompare(b.customItem.createdAt || '');
    }
    return a.isCustom ? 1 : -1;
  });

  const completedCount = items.filter((item) => item.status === 'completed').length;
  const nextUpcoming = items.find((item) => item.status !== 'completed') || null;

  return {
    effectiveBirthDate,
    items,
    nextUpcoming,
    completedCount,
    customCount: computedCustomItems.length,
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
 * Prioritizes manual `scheduledDate` when present; otherwise uses system `recommendedDate`.
 * Defaults to 09:00–10:00 local time with on-time 09:00 and 1-day-prior alarms.
 */
export function downloadWellBabyIcs(babyName: string, item: ComputedWellBabyItem): void {
  const targetDate = item.scheduledDate || item.effectiveDate;
  const ymdCompact = targetDate.replace(/-/g, '');
  const now = new Date();
  const dtStamp =
    `${now.getUTCFullYear()}${pad2(now.getUTCMonth() + 1)}${pad2(now.getUTCDate())}` +
    `T${pad2(now.getUTCHours())}${pad2(now.getUTCMinutes())}${pad2(now.getUTCSeconds())}Z`;

  let title: string;
  let descLines: string[];

  if (item.isCustom) {
    title = `寶寶${item.categoryLabel}｜${babyName} ${item.shortTitle}`;
    descLines = [
      `寶寶：${babyName}`,
      `類別：${item.categoryLabel}`,
      `項目：${item.shortTitle}`,
      `預約日期：${item.scheduledDateSlash}`,
      ...(item.note ? [`備註：${item.note}`] : []),
      `請記得攜帶：兒童健康手冊（寶寶手冊）、健保卡。`,
    ];
  } else {
    title = `寶寶健兒門診＆疫苗接種｜${babyName} ${item.shortTitle}（${item.ageLabel}）`;
    descLines = [
      `寶寶：${babyName}`,
      `階段：${item.shortTitle}（${item.ageLabel}${item.subsidyWindow ? `，${item.subsidyWindow}` : ''}）`,
      ...(item.scheduledDateSlash
        ? [`實際預約日期：${item.scheduledDateSlash}（系統建議：${item.recommendedDateSlash}）`]
        : [`建議日期：${item.recommendedDateSlash}`]),
      `${item.primaryLabel}：${item.primaryItems}`,
      ...(item.scheduledNote ? [`看診備註：${item.scheduledNote}`] : []),
      ...(item.extraNote ? [`提醒備註：${item.extraNote}`] : []),
      `請記得攜帶：兒童健康手冊（寶寶手冊）、健保卡。`,
    ];
  }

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
  link.download = `${babyName}_${item.shortTitle}_${targetDate}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
