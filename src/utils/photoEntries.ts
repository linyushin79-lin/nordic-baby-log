import { DailyLogItem, LogType, PhotoComment } from '../types/baby';
import {
  formatDateShort,
  formatDurationMinutes,
  formatTimeHM,
  toLocalDateKey,
} from './formatters';
import { resolveLogPhotoUrl } from './imageCompress';

export type PhotoThemeKey =
  | 'photo'
  | 'milk'
  | 'bath'
  | 'sleep'
  | 'solid'
  | 'milestone'
  | 'diaper'
  | 'temperature'
  | 'medicine'
  | 'symptom'
  | 'pump';

export interface PhotoThemeBadge {
  key: PhotoThemeKey;
  label: string;
  badgeClass: string;
  nodeClass: string;
}

export interface PhotoEntry {
  id: string;
  log: DailyLogItem;
  src: string;
  timestamp: string;
  dateKey: string;
  yearMonth: string; // e.g. '2026-12'
  monthKey: string; // e.g. '2026年12月'
  shortDate: string; // e.g. '12/14'
  timeHM: string; // e.g. '14:25'
  caregiver: string;
  isQuickPhoto: boolean;
  categoryLabel: string;
  theme: PhotoThemeBadge;
  summary: string; // Human-readable structured record summary (e.g. '瓶餵母乳 120 ml')
  customNote: string; // User-written custom caption / memo (empty string if none)
  captionOrTitle: string;
  fullNote: string;
  comments: PhotoComment[];
}

const LOG_TYPE_LABEL: Record<LogType, string> = {
  milk: '喝奶紀錄',
  diaper: '換尿布',
  sleep: '睡眠紀錄',
  temperature: '體溫量測',
  medicine: '餵藥／保健',
  bath: '洗澡清潔',
  solid: '副食品',
  symptom: '症狀觀察',
  photo: '隨手拍',
  pump: '擠奶紀錄',
};

const PHOTO_THEME_META: Record<PhotoThemeKey, PhotoThemeBadge> = {
  photo: {
    key: 'photo',
    label: '隨手拍',
    badgeClass:
      'bg-[#F9EAE6] text-[#9A5240] border-[#F0D5CE] dark:bg-[#422E29] dark:text-[#F2C3B6] dark:border-[#5D4139]',
    nodeClass:
      'bg-[#F9EAE6] text-[#9A5240] border-[#E8C5BB] dark:bg-[#422E29] dark:text-[#F2C3B6] dark:border-[#6B4B42]',
  },
  milk: {
    key: 'milk',
    label: '乾杯時刻',
    badgeClass:
      'bg-[#FBEFE2] text-[#A26029] border-[#F2DABF] dark:bg-[#423222] dark:text-[#F3CAA0] dark:border-[#5E4731]',
    nodeClass:
      'bg-[#FBEFE2] text-[#A26029] border-[#EAC9A4] dark:bg-[#423222] dark:text-[#F3CAA0] dark:border-[#6B5036]',
  },
  bath: {
    key: 'bath',
    label: '香噴噴洗澡',
    badgeClass:
      'bg-[#E6F2F6] text-[#356D80] border-[#CBE4EC] dark:bg-[#233840] dark:text-[#A8D6E6] dark:border-[#34515C]',
    nodeClass:
      'bg-[#E6F2F6] text-[#356D80] border-[#B6DAE6] dark:bg-[#233840] dark:text-[#A8D6E6] dark:border-[#3D5F6C]',
  },
  sleep: {
    key: 'sleep',
    label: '睡成小天使',
    badgeClass:
      'bg-[#ECECF8] text-[#52558C] border-[#D9D9F0] dark:bg-[#2D2F47] dark:text-[#C5C7F0] dark:border-[#424568]',
    nodeClass:
      'bg-[#ECECF8] text-[#52558C] border-[#C9CAF0] dark:bg-[#2D2F47] dark:text-[#C5C7F0] dark:border-[#4D5078]',
  },
  solid: {
    key: 'solid',
    label: '吃貨日常',
    badgeClass:
      'bg-[#FBF3DE] text-[#966820] border-[#F0E0B8] dark:bg-[#40351E] dark:text-[#F2D599] dark:border-[#5C4C2C]',
    nodeClass:
      'bg-[#FBF3DE] text-[#966820] border-[#E8D29B] dark:bg-[#40351E] dark:text-[#F2D599] dark:border-[#6A5833]',
  },
  milestone: {
    key: 'milestone',
    label: '成長里程碑',
    badgeClass:
      'bg-[#FDF5DC] text-[#946414] border-[#F2DFAA] dark:bg-[#45381A] dark:text-[#F7DA8C] dark:border-[#635026]',
    nodeClass:
      'bg-[#FDF5DC] text-[#946414] border-[#EBD08A] dark:bg-[#45381A] dark:text-[#F7DA8C] dark:border-[#735D2C]',
  },
  diaper: {
    key: 'diaper',
    label: '清爽日常',
    badgeClass:
      'bg-[#E8F3EC] text-[#3F6E57] border-[#CDE4D5] dark:bg-[#23382E] dark:text-[#A6D6BD] dark:border-[#345344]',
    nodeClass:
      'bg-[#E8F3EC] text-[#3F6E57] border-[#B9DAC5] dark:bg-[#23382E] dark:text-[#A6D6BD] dark:border-[#3D6150]',
  },
  temperature: {
    key: 'temperature',
    label: '健康守護',
    badgeClass:
      'bg-[#FBEAE7] text-[#A44A3B] border-[#F1CFC9] dark:bg-[#452824] dark:text-[#F3B7AD] dark:border-[#613934]',
    nodeClass:
      'bg-[#FBEAE7] text-[#A44A3B] border-[#E9BEB6] dark:bg-[#452824] dark:text-[#F3B7AD] dark:border-[#6E413B]',
  },
  medicine: {
    key: 'medicine',
    label: '元氣補給',
    badgeClass:
      'bg-[#EBF4EC] text-[#456E4C] border-[#D1E5D4] dark:bg-[#253A29] dark:text-[#AED7B4] dark:border-[#37543C]',
    nodeClass:
      'bg-[#EBF4EC] text-[#456E4C] border-[#BDDBBF] dark:bg-[#253A29] dark:text-[#AED7B4] dark:border-[#406246]',
  },
  symptom: {
    key: 'symptom',
    label: '細心觀察',
    badgeClass:
      'bg-[#F9EAE8] text-[#9E4A3E] border-[#EED0CC] dark:bg-[#432926] dark:text-[#F0B6AE] dark:border-[#5F3B37]',
    nodeClass:
      'bg-[#F9EAE8] text-[#9E4A3E] border-[#E6BCB6] dark:bg-[#432926] dark:text-[#F0B6AE] dark:border-[#6C433E]',
  },
  pump: {
    key: 'pump',
    label: '母愛儲備',
    badgeClass:
      'bg-[#F9ECF0] text-[#954B63] border-[#EED3DC] dark:bg-[#402731] dark:text-[#F0BACB] dark:border-[#5C3947]',
    nodeClass:
      'bg-[#F9ECF0] text-[#954B63] border-[#E5BECB] dark:bg-[#402731] dark:text-[#F0BACB] dark:border-[#6A4252]',
  },
};

export const PHOTO_NOTE_QUICK_TAGS = [
  '#第一次',
  '#萌萌笑臉',
  '#吃飽睡好',
  '#滿月紀念',
] as const;

const GENERIC_PHOTO_CAPTIONS = new Set(['成長隨手拍', '隨手拍', '']);
const MILESTONE_REGEX =
  /#第一次|第一次|滿月|雙滿月|四個月|收涎|抓周|週歲|里程碑|翻身|抬頭|長牙|叫媽媽|叫爸爸|獨立坐|爬行|邁步|第一步/;

const BATH_LABEL: Record<string, string> = {
  tub: '盆浴洗澡',
  sponge: '溫水擦澡',
  hair: '洗頭清潔',
};

const SITE_LABEL: Record<string, string> = {
  ear: '耳溫',
  forehead: '額溫',
  rectal: '肛溫',
  armpit: '腋溫',
};

export function getLogTypeShortLabel(type: LogType): string {
  return LOG_TYPE_LABEL[type] || '日常紀錄';
}

export function buildLogSummary(log: DailyLogItem): string {
  switch (log.type) {
    case 'milk': {
      if (log.method === 'breast_direct') {
        const total = (log.leftMinutes || 0) + (log.rightMinutes || 0);
        return `親餵母乳 ${total} 分鐘`;
      }
      if (log.method === 'bottle_mixed') {
        const bm = log.breastMilkMl || 0;
        const fm = log.formulaMl || 0;
        const total = log.amountMl ?? bm + fm;
        return `瓶餵混餵：母乳 ${bm}ml + 配方奶 ${fm}ml（共 ${total}ml）`;
      }
      if (log.method === 'mixed') {
        const total = (log.leftMinutes || 0) + (log.rightMinutes || 0);
        const suppLabel = log.supplementMethod === 'breast_bottle' ? '母乳' : '配方奶';
        return `混餵（親餵 ${total} 分＋${suppLabel} ${log.amountMl || 0} ml）`;
      }
      const methodLabel = log.method === 'formula' ? '瓶餵配方奶' : '瓶餵母乳';
      return `${methodLabel} ${log.amountMl || 0} ml`;
    }
    case 'diaper': {
      return log.kind === 'pee'
        ? '換尿布・噓噓'
        : log.kind === 'poop'
          ? '換尿布・便便'
          : '換尿布・噓噓＋便便';
    }
    case 'sleep':
      return `甜美小睡 ${formatDurationMinutes(log.durationMinutes)}`;
    case 'temperature':
      return `體溫 ${log.temperatureC.toFixed(1)}°C（${SITE_LABEL[log.measureSite] || '耳溫'}）`;
    case 'medicine':
      return `${log.medicineName}${log.dosage ? `・${log.dosage}` : ''}`;
    case 'bath':
      return `${BATH_LABEL[log.bathType] || '洗澡清潔'}${log.waterTempC ? `（${log.waterTempC}°C）` : ''}`;
    case 'solid':
      return `副食品・${log.foodName}${log.foodAmount ? ` ${log.foodAmount}` : ''}`;
    case 'symptom':
      return `症狀觀察・${(log.symptomTags || []).join('、') || '日常觀察'}`;
    case 'pump':
      return `擠奶 ${log.totalMl} ml（${log.storage === 'freezer' ? '冷凍' : '冷藏'}）`;
    case 'photo':
      return '日常隨手拍紀念';
  }
}

export function extractCustomPhotoNote(log: DailyLogItem): string {
  if (log.type === 'photo') {
    const rawCaption = (log.caption || '').trim();
    const rawNote = (log.note || '').trim();
    const captionIsCustom = !GENERIC_PHOTO_CAPTIONS.has(rawCaption);
    const noteIsCustom = !GENERIC_PHOTO_CAPTIONS.has(rawNote);
    if (captionIsCustom && noteIsCustom && rawCaption !== rawNote) {
      return `${rawCaption}\n${rawNote}`;
    }
    if (captionIsCustom) return rawCaption;
    if (noteIsCustom) return rawNote;
    return '';
  }
  return (log.note || '').trim();
}

export function resolvePhotoTheme(log: DailyLogItem, customNote: string): PhotoThemeBadge {
  if ((log.type as string) === 'milestone') {
    return PHOTO_THEME_META.milestone;
  }
  if (log.type === 'photo' && MILESTONE_REGEX.test(customNote)) {
    return PHOTO_THEME_META.milestone;
  }
  return PHOTO_THEME_META[log.type] || PHOTO_THEME_META.photo;
}

/**
 * Generates a warm baby developmental stage subtitle for a month group header,
 * e.g. "新生兒萌芽期（出生第 1 個月）".
 */
export function getBabyStageSubtitleForDate(
  birthDateYmd: string,
  sampleDateKey: string
): string {
  const birth = new Date(`${birthDateYmd}T00:00:00`);
  const target = new Date(`${sampleDateKey}T00:00:00`);
  if (Number.isNaN(birth.getTime()) || Number.isNaN(target.getTime())) {
    return '溫馨成長時光';
  }
  const birthUtc = Date.UTC(birth.getFullYear(), birth.getMonth(), birth.getDate());
  const targetUtc = Date.UTC(target.getFullYear(), target.getMonth(), target.getDate());
  const diffDays = Math.floor((targetUtc - birthUtc) / 86_400_000);

  if (diffDays < 0) {
    return '期待見面倒數中（出生前）';
  }

  const monthOrdinal = Math.floor(diffDays / 30.4375) + 1;
  switch (monthOrdinal) {
    case 1:
      return '新生兒萌芽期（出生第 1 個月）';
    case 2:
      return '初露微笑探索期（出生第 2 個月）';
    case 3:
      return '抬頭看世界期（出生第 3 個月）';
    case 4:
      return '愛笑翻身預備期（出生第 4 個月）';
    case 5:
      return '雙手抓握好奇期（出生第 5 個月）';
    case 6:
      return '副食品初體驗期（出生第 6 個月）';
    case 7:
      return '穩坐互動玩樂期（出生第 7 個月）';
    case 8:
      return '爬行探索大冒險（出生第 8 個月）';
    case 9:
      return '咿呀學語模仿期（出生第 9 個月）';
    case 10:
      return '扶站邁步勇敢期（出生第 10 個月）';
    case 11:
      return '活力滿滿好奇期（出生第 11 個月）';
    case 12:
      return '週歲里程碑（滿 1 歲囉）';
    default: {
      if (monthOrdinal <= 18) {
        return `學步小探險家（出生第 ${monthOrdinal} 個月）`;
      }
      if (monthOrdinal <= 24) {
        return `童言童語萌娃期（出生第 ${monthOrdinal} 個月）`;
      }
      const years = Math.floor((monthOrdinal - 1) / 12);
      return `快樂小童成長期（${years} 歲階段）`;
    }
  }
}

/**
 * Creates a cloned log item with its caption & note fields synchronized
 * while preserving photoDriveUrl so GAS only updates text without re-uploading images.
 */
export function applyCaptionUpdateToLog(log: DailyLogItem, nextText: string): DailyLogItem {
  const cleaned = nextText.trim();
  if (log.type === 'photo') {
    return {
      ...log,
      caption: cleaned || undefined,
      note: cleaned || undefined,
    };
  }
  return {
    ...log,
    note: cleaned || undefined,
  };
}

/**
 * Updates both shooting timestamp and caption/note on a photo log item
 * while preserving photoDriveUrl, photoDataUrl, comments, and babyId.
 */
export function applyPhotoUpdateToLog(
  log: DailyLogItem,
  updates: { timestamp: string; caption: string }
): DailyLogItem {
  const cleaned = updates.caption.trim();
  const nextTimestamp = updates.timestamp || log.timestamp;
  if (log.type === 'photo') {
    return {
      ...log,
      timestamp: nextTimestamp,
      caption: cleaned || undefined,
      note: cleaned || undefined,
    };
  }
  return {
    ...log,
    timestamp: nextTimestamp,
    note: cleaned || undefined,
  };
}

export function describeLogForNotification(item: DailyLogItem): {
  isPhoto: boolean;
  actionText: string;
  detailText: string;
} {
  const hasPhoto = Boolean(resolveLogPhotoUrl(item));
  if (item.type === 'photo' || (hasPhoto && item.type !== 'milk' && item.type !== 'diaper')) {
    const caption = extractCustomPhotoNote(item);
    return {
      isPhoto: true,
      actionText: '上傳了新照片',
      detailText: caption ? `「${caption}」` : '點擊立即查看',
    };
  }
  if (hasPhoto) {
    return {
      isPhoto: true,
      actionText: `上傳了${LOG_TYPE_LABEL[item.type]}照片`,
      detailText: item.note ? `「${item.note}」` : '點擊立即查看',
    };
  }
  if (item.type === 'milk') {
    let detail = '';
    if (item.method === 'breast_direct') {
      detail = `親餵 ${(item.leftMinutes || 0) + (item.rightMinutes || 0)} 分鐘`;
    } else if (item.method === 'bottle_mixed') {
      const bm = item.breastMilkMl || 0;
      const fm = item.formulaMl || 0;
      const total = item.amountMl ?? bm + fm;
      detail = `瓶餵混餵：母乳 ${bm}ml + 配方奶 ${fm}ml（共 ${total}ml）`;
    } else if (item.method === 'mixed') {
      detail = `混餵 ${(item.leftMinutes || 0) + (item.rightMinutes || 0)} 分＋${item.amountMl || 0} ml`;
    } else {
      detail = `${item.method === 'formula' ? '配方奶' : '瓶餵母乳'} ${item.amountMl || 0} ml`;
    }
    return { isPhoto: false, actionText: '新增了喝奶紀錄', detailText: detail };
  }
  if (item.type === 'diaper') {
    const kindText = item.kind === 'pee' ? '噓噓' : item.kind === 'poop' ? '便便' : '噓噓＋便便';
    return { isPhoto: false, actionText: '新增了換尿布紀錄', detailText: kindText };
  }
  if (item.type === 'sleep') {
    return {
      isPhoto: false,
      actionText: '新增了睡眠紀錄',
      detailText: `${item.durationMinutes} 分鐘`,
    };
  }
  if (item.type === 'temperature') {
    return {
      isPhoto: false,
      actionText: '記錄了體溫',
      detailText: `${item.temperatureC.toFixed(1)}°C`,
    };
  }
  if (item.type === 'medicine') {
    return {
      isPhoto: false,
      actionText: '完成了保健／餵藥打卡',
      detailText: item.medicineName,
    };
  }
  if (item.type === 'bath') {
    return { isPhoto: false, actionText: '記錄了洗澡清潔', detailText: '' };
  }
  if (item.type === 'solid') {
    return {
      isPhoto: false,
      actionText: '新增了副食品紀錄',
      detailText: item.foodName,
    };
  }
  if (item.type === 'symptom') {
    return {
      isPhoto: false,
      actionText: '記錄了症狀觀察',
      detailText: item.symptomTags.join('、'),
    };
  }
  if (item.type === 'pump') {
    return {
      isPhoto: false,
      actionText: '新增了擠奶紀錄',
      detailText: `合計 ${item.totalMl} ml`,
    };
  }
  return { isPhoto: false, actionText: '新增了一筆紀錄', detailText: '' };
}

export function extractPhotoEntries(logs: DailyLogItem[]): PhotoEntry[] {
  const entries: PhotoEntry[] = [];
  for (const log of logs) {
    const src = resolveLogPhotoUrl(log);
    if (!src) continue;
    const d = new Date(log.timestamp);
    if (Number.isNaN(d.getTime())) continue;
    const dateKey = toLocalDateKey(d);
    const yearMonth = dateKey.slice(0, 7);
    const monthKey = `${d.getFullYear()}年${d.getMonth() + 1}月`;
    const isQuickPhoto = log.type === 'photo';
    const summary = buildLogSummary(log);
    const customNote = extractCustomPhotoNote(log);
    const theme = resolvePhotoTheme(log, customNote);

    const captionOrTitle = customNote || summary;
    const fullNote = customNote;

    entries.push({
      id: log.id,
      log,
      src,
      timestamp: log.timestamp,
      dateKey,
      yearMonth,
      monthKey,
      shortDate: formatDateShort(log.timestamp),
      timeHM: formatTimeHM(log.timestamp),
      caregiver: log.caregiver || '家人',
      isQuickPhoto,
      categoryLabel: LOG_TYPE_LABEL[log.type],
      theme,
      summary,
      customNote,
      captionOrTitle,
      fullNote,
      comments: Array.isArray(log.comments) ? log.comments : [],
    });
  }
  entries.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  return entries;
}

export function buildLineShareUrl(babyName: string, caregiver: string, item: DailyLogItem): string {
  const desc = describeLogForNotification(item);
  const appUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
  const detailPart = desc.detailText ? `（${desc.detailText}）` : '';
  const message = desc.isPhoto
    ? `${caregiver}剛上傳了「${babyName}」的新照片${detailPart}，快點開相簿看看！\n${appUrl}`
    : `${caregiver}剛幫「${babyName}」${desc.actionText}${detailPart}，點此同步查看最新日誌：\n${appUrl}`;
  return `https://line.me/R/msg/text/?${encodeURIComponent(message)}`;
}
