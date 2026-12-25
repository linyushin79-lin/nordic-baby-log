import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlarmClock,
  Baby,
  Bath,
  Bell,
  BellOff,
  BellRing,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Copy,
  Droplets,
  Milk,
  Moon,
  PencilLine,
  Pill,
  Plus,
  Square,
  Thermometer,
  Trash2,
  Utensils,
  X,
  Zap,
} from 'lucide-react';
import {
  ActiveSleepSession,
  BabyProfile,
  DailyLogItem,
  DiaperLogItem,
  FeedPrepReminderMinutes,
  LogType,
  MilkLogItem,
  SleepLogItem,
  TemperatureLogItem,
  ViewDaysLimit,
} from '../types/baby';
import {
  calculateNextFeedForecast,
  formatDurationMinutes,
  formatElapsedSince,
  formatStopwatch,
  formatTimeHM,
  generateHandoverSummary,
  toLocalDateKey,
} from '../utils/formatters';
import { handleDriveImageError, resolveLogPhotoUrl } from '../utils/imageCompress';
import { extractPhotoEntries, PhotoEntry } from '../utils/photoEntries';
import {
  CandyCaneSvg,
  ChristmasStockingSvg,
  HollyBellSvg,
} from './ChristmasDecor';
import { DateNavigatorBar } from './DateNavigatorBar';
import { HandoverPinCard } from './HandoverPinCard';
import {
  NextFeedReminderModal,
  playSoftFeedChime,
  ReminderCenterTab,
  ReminderSettingsPatch,
} from './NextFeedReminderModal';
import { PhotoDeleteConfirmModal, PhotoEditModal } from './PhotoEditModal';
import { PhotoLightboxModal } from './PhotoLightboxModal';

interface DailyLogTabProps {
  profile: BabyProfile;
  handoverNote: string;
  handoverNoteUpdatedBy?: string;
  handoverNoteUpdatedAt?: string;
  logs: DailyLogItem[];
  caregiver: string;
  selectedDateKey: string;
  todayKey: string;
  minAllowedDateKey?: string | null;
  viewDaysLimit?: ViewDaysLimit;
  activeSleep: ActiveSleepSession | null;
  isChristmasActive?: boolean;
  isViewer?: boolean;
  onSelectDate: (dateKey: string) => void;
  onSaveHandoverNote: (nextNote: string) => void;
  onSaveFeedReminderSettings: (patch: ReminderSettingsPatch) => void;
  onOpenQuickAdd: (type: LogType) => void;
  onOpenAlbumTab: () => void;
  onEditItem: (item: DailyLogItem) => void;
  onDeleteItem: (id: string) => void;
  onSavePhotoNote?: (log: DailyLogItem, nextNote: string) => void;
  onUpdatePhoto?: (log: DailyLogItem, updates: { timestamp: string; caption: string }) => void;
  onPhotoEditingChange?: (isEditing: boolean) => void;
  onQuickRepeatMilk: (item: MilkLogItem) => void;
  onQuickCheckSupplement: (supplementName: string) => void;
  onUncheckSupplement: (supplementName: string, logIds: string[]) => void;
  onStopSleepTimer: () => void;
  onCancelSleepTimer: () => void;
}

const STOOL_COLOR_LABEL: Record<string, string> = {
  golden: '金黃',
  ochre: '土黃',
  dark_green: '墨綠',
  pale_warning: '偏白/灰白警訊',
};

const STOOL_CONS_LABEL: Record<string, string> = {
  pasty: '糊狀',
  watery: '水便',
  firm: '偏硬',
};

const SITE_LABEL: Record<string, string> = {
  ear: '耳溫',
  forehead: '額溫',
  rectal: '肛溫',
  armpit: '腋溫',
};

const BATH_LABEL: Record<string, string> = {
  tub: '盆浴洗澡',
  sponge: '溫水擦澡',
  hair: '洗頭清潔',
};

const ALLERGY_LABEL: Record<string, string> = {
  none: '無過敏',
  mild_watch: '微紅疹觀察',
  allergic: '過敏反應',
};

const QUICK_ORDER_STORAGE_KEY = 'nordic_baby_quick_order_v1';
const FIRED_REMINDERS_STORAGE_KEY = 'nordic_baby_fired_reminders_v1';

function hasFiredReminderKey(key: string): boolean {
  try {
    const raw = localStorage.getItem(FIRED_REMINDERS_STORAGE_KEY);
    if (!raw) return false;
    const arr = JSON.parse(raw) as unknown;
    return Array.isArray(arr) && arr.includes(key);
  } catch {
    return false;
  }
}

function markFiredReminderKey(key: string): void {
  try {
    const raw = localStorage.getItem(FIRED_REMINDERS_STORAGE_KEY);
    const prev = raw ? (JSON.parse(raw) as unknown) : [];
    const list = Array.isArray(prev) ? prev.filter((x): x is string => typeof x === 'string') : [];
    if (!list.includes(key)) {
      list.push(key);
      localStorage.setItem(FIRED_REMINDERS_STORAGE_KEY, JSON.stringify(list.slice(-60)));
    }
  } catch {
    // ignore storage errors
  }
}

function buildSupplementChecklist(
  configuredSupps: string[],
  dayLogs: DailyLogItem[]
): Array<{ name: string; done: boolean; matchedLogIds: string[] }> {
  const medItems = dayLogs.filter((item) => item.type === 'medicine');

  return configuredSupps.map((supp) => {
    const norm = supp.toLowerCase().replace(/\s+/g, '');
    const isD3Item = /d3|維生素d|維他命d|寶乖亞/.test(norm);
    const matchedLogIds = medItems
      .filter((item) => {
        if (item.type !== 'medicine') return false;
        const cleanMn = (item.medicineName || '').toLowerCase().replace(/\s+/g, '');
        if (isD3Item && item.isVitaminD3) return true;
        return cleanMn.length > 0 && (cleanMn.includes(norm) || norm.includes(cleanMn));
      })
      .map((item) => item.id);

    return { name: supp, done: matchedLogIds.length > 0, matchedLogIds };
  });
}

const DEFAULT_QUICK_ORDER: LogType[] = [
  'milk',
  'sleep',
  'diaper',
  'temperature',
  'medicine',
  'bath',
  'solid',
  'symptom',
  'photo',
  'pump',
];

function loadSavedQuickOrder(): LogType[] {
  try {
    const raw = localStorage.getItem(QUICK_ORDER_STORAGE_KEY);
    if (!raw) return DEFAULT_QUICK_ORDER;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_QUICK_ORDER;
    const valid = parsed.filter((t): t is LogType => DEFAULT_QUICK_ORDER.includes(t as LogType));
    const missing = DEFAULT_QUICK_ORDER.filter((t) => !valid.includes(t));
    return [...valid, ...missing];
  } catch {
    return DEFAULT_QUICK_ORDER;
  }
}

const CAREGIVER_CAPSULE_CLASS = (name: string): string => {
  if (name === '爸爸') {
    return 'bg-[#6D8EA0]/16 dark:bg-[#80A2B5]/22 text-[#45687A] dark:text-[#A9C7D8] border-[#6D8EA0]/30';
  }
  if (name === '媽媽') {
    return 'bg-[#E09F67]/16 dark:bg-[#D89D6A]/22 text-[#A6652E] dark:text-[#ECC097] border-[#E09F67]/30';
  }
  if (name === '保母') {
    return 'bg-[#D68C7C]/16 dark:bg-[#D99586]/22 text-[#A85A48] dark:text-[#ECB1A4] border-[#D68C7C]/30';
  }
  return 'bg-[#6B9080]/16 dark:bg-[#7FA393]/22 text-[#486B5C] dark:text-[#A1C6B5] border-theme-accent/30';
};

// Clean timeline row (click body to edit; click right trash button for confirm dialog; no red swipe box)
const TimelineRow: React.FC<{
  item: DailyLogItem;
  iconStyle: { bg: string; color: string; icon: React.ReactNode };
  title: string;
  subline: string;
  isWarning: boolean;
  readOnly?: boolean;
  onEdit: () => void;
  onRequestDelete: () => void;
  onPreviewPhoto: (src: string) => void;
}> = ({
  item,
  iconStyle,
  title,
  subline,
  isWarning,
  readOnly = false,
  onEdit,
  onRequestDelete,
  onPreviewPhoto,
}) => {
  return (
    <div
      onClick={readOnly ? undefined : onEdit}
      role={readOnly ? undefined : 'button'}
      tabIndex={readOnly ? undefined : 0}
      onKeyDown={
        readOnly
          ? undefined
          : (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onEdit();
              }
            }
      }
      className={`w-full min-h-[68px] px-3.5 py-3 bg-theme-card flex items-center gap-3 text-left ${
        readOnly
          ? ''
          : 'hover:bg-theme-hover transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-theme-accent'
      }`}
    >
      <div
        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconStyle.bg} ${iconStyle.color}`}
      >
        {iconStyle.icon}
      </div>

      <div className="min-w-0 flex-1">
        <div
          className={`text-sm font-semibold truncate ${
            isWarning
              ? 'text-[#B85745] dark:text-[#F0A595]'
              : 'text-theme-text'
          }`}
        >
          {title}
        </div>
        <div className="text-xs text-theme-muted truncate mt-0.5 font-num">
          {subline}
        </div>
      </div>

      {/* Right Side: Optional Photo Thumbnail + Caregiver Capsule Tag + Standalone Trash Icon */}
      <div className="flex items-center gap-2 shrink-0">
        {(() => {
          const displayPhotoSrc = resolveLogPhotoUrl(item);
          if (!displayPhotoSrc) return null;
          return (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPreviewPhoto(displayPhotoSrc);
              }}
              aria-label="檢視附加照片"
              className="w-10 h-10 rounded-xl overflow-hidden border border-theme-border shrink-0 active:scale-95 transition-transform"
            >
              <img
                src={displayPhotoSrc}
                alt="紀錄現場照片"
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={handleDriveImageError}
                className="w-full h-full object-cover"
              />
            </button>
          );
        })()}

        <span
          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border whitespace-nowrap ${CAREGIVER_CAPSULE_CLASS(
            item.caregiver
          )}`}
        >
          {item.caregiver}
        </span>

        {!readOnly && item.type === 'photo' && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
            }}
            aria-label="編輯照片日期與備註"
            title="編輯照片"
            className="w-8 h-8 rounded-xl flex items-center justify-center text-[#96A59C] dark:text-[#78857E] hover:text-theme-accent-strong hover:bg-theme-hover transition-colors shrink-0"
          >
            <PencilLine className="w-4 h-4" />
          </button>
        )}

        {!readOnly && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRequestDelete();
            }}
            aria-label="刪除此紀錄"
            title="刪除紀錄"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#96A59C] dark:text-[#78857E] hover:text-[#C86452] hover:bg-theme-hover transition-colors shrink-0"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};

export const DailyLogTab: React.FC<DailyLogTabProps> = ({
  profile,
  handoverNote,
  handoverNoteUpdatedBy,
  handoverNoteUpdatedAt,
  logs,
  caregiver,
  selectedDateKey,
  todayKey,
  minAllowedDateKey,
  viewDaysLimit,
  activeSleep,
  isChristmasActive = false,
  isViewer = false,
  onSelectDate,
  onSaveHandoverNote,
  onSaveFeedReminderSettings,
  onOpenQuickAdd,
  onOpenAlbumTab,
  onEditItem,
  onDeleteItem,
  onSavePhotoNote,
  onUpdatePhoto,
  onPhotoEditingChange,
  onQuickRepeatMilk,
  onQuickCheckSupplement,
  onUncheckSupplement,
  onStopSleepTimer,
  onCancelSleepTimer,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [justRepeated, setJustRepeated] = useState(false);
  const [reminderModalOpen, setReminderModalOpen] = useState(false);
  const [reminderModalTab, setReminderModalTab] = useState<ReminderCenterTab>('feed');
  const openReminderCenter = (tab: ReminderCenterTab) => {
    setReminderModalTab(tab);
    setReminderModalOpen(true);
  };
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [editingLightboxPhoto, setEditingLightboxPhoto] = useState<PhotoEntry | null>(null);
  const [deletingLightboxPhoto, setDeletingLightboxPhoto] = useState<PhotoEntry | null>(null);
  const allBabyPhotos = useMemo(() => extractPhotoEntries(logs), [logs]);
  const featuredPhotos = useMemo(() => allBabyPhotos.slice(0, 5), [allBabyPhotos]);
  const [pendingDeleteItem, setPendingDeleteItem] = useState<{
    id: string;
    title: string;
    subline: string;
  } | null>(null);
  const [pendingCancelSupp, setPendingCancelSupp] = useState<{
    name: string;
    matchedLogIds: string[];
  } | null>(null);
  const [inAppAlertBanner, setInAppAlertBanner] = useState<string | null>(null);
  const notifiedKeyRef = useRef<string | null>(null);

  // Quick-action customizable order + long-press drag state
  const [quickOrder, setQuickOrder] = useState<LogType[]>(() => loadSavedQuickOrder());
  const [isReordering, setIsReordering] = useState(false);
  const [draggingType, setDraggingType] = useState<LogType | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const justDraggedRef = useRef(false);

  const persistQuickOrder = (next: LogType[]) => {
    setQuickOrder(next);
    try {
      localStorage.setItem(QUICK_ORDER_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const moveQuickItemByStep = (type: LogType, delta: -1 | 1) => {
    setQuickOrder((prev) => {
      const idx = prev.indexOf(type);
      const targetIdx = idx + delta;
      if (idx < 0 || targetIdx < 0 || targetIdx >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      try {
        localStorage.setItem(QUICK_ORDER_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const moveQuickItemToTarget = (sourceType: LogType, targetType: LogType) => {
    if (sourceType === targetType) return;
    setQuickOrder((prev) => {
      const fromIdx = prev.indexOf(sourceType);
      const toIdx = prev.indexOf(targetType);
      if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      try {
        localStorage.setItem(QUICK_ORDER_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const clearLongPressTimer = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (!draggingType) return;
    const handlePointerMove = (e: PointerEvent) => {
      e.preventDefault();
      const els = document.elementsFromPoint(e.clientX, e.clientY);
      for (const el of els) {
        const targetEl = (el as HTMLElement).closest?.('[data-quick-type]') as HTMLElement | null;
        const targetType = targetEl?.dataset.quickType as LogType | undefined;
        if (targetType && targetType !== draggingType) {
          moveQuickItemToTarget(draggingType, targetType);
          break;
        }
      }
    };
    const handlePointerEnd = () => {
      setDraggingType(null);
      window.setTimeout(() => {
        justDraggedRef.current = false;
      }, 120);
    };
    window.addEventListener('pointermove', handlePointerMove, { passive: false });
    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
    };
  }, [draggingType]);

  useEffect(() => {
    return () => clearLongPressTimer();
  }, []);

  useEffect(() => {
    const interval = activeSleep ? 1000 : 15_000;
    const id = window.setInterval(() => setNowMs(Date.now()), interval);
    return () => window.clearInterval(id);
  }, [activeSleep]);

  const isViewingToday = selectedDateKey === todayKey;

  const loggedDateKeys = useMemo(() => {
    const set = new Set<string>();
    logs.forEach((l) => set.add(toLocalDateKey(new Date(l.timestamp))));
    return set;
  }, [logs]);

  const lastMilk = useMemo(() => {
    let latest: MilkLogItem | null = null;
    for (const l of logs) {
      if (l.type !== 'milk') continue;
      if (!latest || new Date(l.timestamp).getTime() > new Date(latest.timestamp).getTime()) {
        latest = l;
      }
    }
    return latest;
  }, [logs]);

  const lastTemp = useMemo(() => {
    let latest: TemperatureLogItem | null = null;
    for (const l of logs) {
      if (l.type !== 'temperature') continue;
      if (!latest || new Date(l.timestamp).getTime() > new Date(latest.timestamp).getTime()) {
        latest = l;
      }
    }
    return latest;
  }, [logs]);

  const configuredSupps = useMemo(
    () =>
      profile.dailySupplements && profile.dailySupplements.length > 0
        ? profile.dailySupplements
        : ['寶乖亞 D3 益生菌'],
    [profile.dailySupplements]
  );

  const selectedDayLogs = useMemo(
    () => logs.filter((l) => toLocalDateKey(new Date(l.timestamp)) === selectedDateKey),
    [logs, selectedDateKey]
  );

  const todayLogs = useMemo(
    () => logs.filter((l) => toLocalDateKey(new Date(l.timestamp)) === todayKey),
    [logs, todayKey]
  );

  const todaySupplementChecklist = useMemo(
    () => buildSupplementChecklist(configuredSupps, todayLogs),
    [configuredSupps, todayLogs]
  );

  const dayStats = useMemo(() => {
    let milkMl = 0;
    let milkCount = 0;
    let peeCount = 0;
    let poopCount = 0;
    let sleepMinutes = 0;
    let d3Count = 0;

    selectedDayLogs.forEach((item) => {
      if (item.type === 'milk') {
        milkCount += 1;
        if (item.method === 'bottle_mixed') {
          milkMl += item.amountMl ?? (item.breastMilkMl || 0) + (item.formulaMl || 0);
        } else if (item.method === 'mixed') {
          milkMl += (item.amountMl || 0) + (item.estimatedDirectMl || 0);
        } else if (item.method !== 'breast_direct') {
          milkMl += item.amountMl || 0;
        }
      } else if (item.type === 'diaper') {
        if (item.kind === 'pee' || item.kind === 'both') peeCount += 1;
        if (item.kind === 'poop' || item.kind === 'both') poopCount += 1;
      } else if (item.type === 'sleep') {
        sleepMinutes += item.durationMinutes || 0;
      } else if (item.type === 'medicine') {
        if (item.isVitaminD3) d3Count += 1;
      }
    });

    const supplementChecklist = buildSupplementChecklist(configuredSupps, selectedDayLogs);
    const suppDoneCount = supplementChecklist.filter((s) => s.done).length;

    return {
      milkMl,
      milkCount,
      peeCount,
      poopCount,
      sleepMinutes,
      d3Count,
      supplementChecklist,
      suppDoneCount,
      suppTotalCount: supplementChecklist.length,
    };
  }, [selectedDayLogs, configuredSupps]);

  const isReminderEnabled = profile.feedReminderEnabled !== false;
  const anySuppReminderEnabled = useMemo(
    () => configuredSupps.some((name) => Boolean(profile.supplementReminders?.[name]?.enabled)),
    [configuredSupps, profile.supplementReminders]
  );
  const isTempReminderEnabled = Boolean(profile.tempReminder?.enabled);
  const anyReminderEnabled = isReminderEnabled || anySuppReminderEnabled || isTempReminderEnabled;
  const prepLeadMinutes: FeedPrepReminderMinutes =
    profile.feedPrepReminderMinutes !== undefined ? profile.feedPrepReminderMinutes : 10;

  const nextFeedForecast = useMemo(
    () =>
      calculateNextFeedForecast(
        lastMilk?.timestamp || null,
        profile.feedingIntervalHours || 3,
        nowMs,
        prepLeadMinutes
      ),
    [lastMilk?.timestamp, profile.feedingIntervalHours, nowMs, prepLeadMinutes]
  );

  // Schedule automatic browser Notification + gentle chime at prep reminder time when enabled (disabled for viewer)
  useEffect(() => {
    if (isViewer || !isReminderEnabled || !lastMilk || !nextFeedForecast) return;
    const reminderKey = `${lastMilk.id}_${profile.feedingIntervalHours}_${prepLeadMinutes}`;
    const delayMs = nextFeedForecast.prepReminderMs - Date.now();

    if (delayMs <= 0 || delayMs > 12 * 3_600_000) return;

    const timerId = window.setTimeout(() => {
      if (notifiedKeyRef.current === reminderKey) return;
      notifiedKeyRef.current = reminderKey;

      const bodyText =
        prepLeadMinutes > 0
          ? `⏰ 再 ${prepLeadMinutes} 分鐘就要餵奶囉，該準備溫奶/泡奶了！（預計 ${nextFeedForecast.nextTimeLabel}）`
          : `⏰ 餵奶時間到囉！該幫 ${profile.name} 準備喝奶了（${nextFeedForecast.nextTimeLabel}）`;

      setInAppAlertBanner(bodyText);
      playSoftFeedChime();

      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(`🍼 ${profile.name} 下一餐喝奶提醒`, {
            body: bodyText,
            icon: '/pwa-192x192.png',
            tag: reminderKey,
          });
        } catch {
          // Fallback already shown via top in-app banner
        }
      }
    }, delayMs);

    return () => window.clearTimeout(timerId);
  }, [
    isViewer,
    isReminderEnabled,
    lastMilk,
    nextFeedForecast?.prepReminderMs,
    nextFeedForecast?.nextTimeLabel,
    profile.name,
    profile.feedingIntervalHours,
    prepLeadMinutes,
  ]);

  // Smart background scheduler for Daily Supplement check-in (anti-disturb: only if NOT done today) & Temperature reminders
  useEffect(() => {
    if (isViewer) return;
    const fireAlert = (dedupeKey: string, title: string, bodyText: string) => {
      markFiredReminderKey(dedupeKey);
      setInAppAlertBanner(bodyText);
      playSoftFeedChime();
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(title, {
            body: bodyText,
            icon: '/pwa-192x192.png',
            tag: dedupeKey,
          });
        } catch {
          // Fallback already shown via top in-app banner
        }
      }
    };

    const nowDate = new Date(nowMs);
    const y = nowDate.getFullYear();
    const m = nowDate.getMonth();
    const d = nowDate.getDate();

    // 1. Smart Daily Supplements Check (strictly checks today's completion; skips silently if done!)
    const suppConfigMap = profile.supplementReminders || {};
    for (const supp of todaySupplementChecklist) {
      const cfg = suppConfigMap[supp.name];
      if (!cfg?.enabled) continue;
      if (supp.done) continue; // Smart anti-disturb: already completed today -> silently skip!
      const [hh, mm] = (cfg.timeHHMM || '10:00').split(':').map(Number);
      if (Number.isNaN(hh) || Number.isNaN(mm)) continue;
      const targetMs = new Date(y, m, d, hh, mm, 0, 0).getTime();
      if (nowMs >= targetMs && nowMs <= targetMs + 15 * 60_000) {
        const key = `supp_${profile.id}_${todayKey}_${supp.name}_${cfg.timeHHMM}`;
        if (!hasFiredReminderKey(key)) {
          fireAlert(
            key,
            `💊 ${profile.name} 每日保健品打卡提醒`,
            `今日還沒幫「${profile.name}」打卡「${supp.name}」喔！記得補充後點一下首頁打卡。`
          );
        }
      }
    }

    // 2. Temperature Measurement Reminders (Daily fixed slots or 48h post-vaccine every 4h)
    const tr = profile.tempReminder;
    if (tr?.enabled) {
      const lastTempMs = lastTemp ? new Date(lastTemp.timestamp).getTime() : 0;

      if (tr.mode === 'daily') {
        for (const timeStr of tr.times || []) {
          const [hh, mm] = timeStr.split(':').map(Number);
          if (Number.isNaN(hh) || Number.isNaN(mm)) continue;
          const targetMs = new Date(y, m, d, hh, mm, 0, 0).getTime();
          if (nowMs >= targetMs && nowMs <= targetMs + 15 * 60_000) {
            // Skip if temperature was already recorded within the past 45 minutes
            if (lastTempMs > 0 && nowMs - lastTempMs < 45 * 60_000) continue;
            const key = `temp_daily_${profile.id}_${todayKey}_${timeStr}`;
            if (!hasFiredReminderKey(key)) {
              fireAlert(
                key,
                `🌡️ ${profile.name} 體溫測量提醒`,
                `到了每日定時量體溫時間（${timeStr}），幫「${profile.name}」確認一下體溫吧！`
              );
            }
          }
        }
      } else if (tr.mode === 'vaccine_4h' && tr.vaccineStartedAt) {
        const startMs = new Date(tr.vaccineStartedAt).getTime();
        if (!Number.isNaN(startMs) && nowMs <= startMs + 48 * 3_600_000) {
          const anchorMs = Math.max(startMs, lastTempMs);
          const dueMs = anchorMs + 4 * 3_600_000;
          if (nowMs >= dueMs && nowMs <= dueMs + 15 * 60_000) {
            const key = `temp_vac_${profile.id}_${anchorMs}`;
            if (!hasFiredReminderKey(key)) {
              fireAlert(
                key,
                `🌡️ ${profile.name} 疫苗後體溫追蹤提醒`,
                `距離上次量測已滿 4 小時，請幫「${profile.name}」量體溫確認疫苗後反應。`
              );
            }
          }
        }
      }
    }
  }, [
    isViewer,
    nowMs,
    todayKey,
    profile.id,
    profile.name,
    profile.supplementReminders,
    profile.tempReminder,
    todaySupplementChecklist,
    lastTemp,
  ]);

  const milkGoalPct = Math.min(
    100,
    Math.round((dayStats.milkMl / Math.max(1, profile.dailyMilkTargetMl)) * 100)
  );

  const handleCopySummary = async () => {
    const text = generateHandoverSummary(profile, logs);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedSummary(true);
    window.setTimeout(() => setCopiedSummary(false), 2400);
  };

  const handleRepeatMilk = () => {
    if (!lastMilk) {
      onOpenQuickAdd('milk');
      return;
    }
    const now = new Date();
    let tsIso = now.toISOString();
    if (!isViewingToday) {
      const [y, m, d] = selectedDateKey.split('-').map(Number);
      tsIso = new Date(y, (m || 1) - 1, d || 1, now.getHours(), now.getMinutes()).toISOString();
    }
    // Deep-clone all feeding detail fields (method, ml, nursing mins, nippleSize, custom/typed brand, note)
    const cloned = JSON.parse(JSON.stringify(lastMilk)) as MilkLogItem;
    const repeated: MilkLogItem = {
      ...cloned,
      id: `milk-${Date.now()}`,
      type: 'milk',
      babyId: profile.id,
      timestamp: tsIso,
      caregiver,
      method: cloned.method,
      amountMl: cloned.amountMl,
      breastMilkMl: cloned.breastMilkMl,
      formulaMl: cloned.formulaMl,
      supplementMethod: cloned.supplementMethod,
      estimatedDirectMl: cloned.estimatedDirectMl,
      leftMinutes: cloned.leftMinutes,
      rightMinutes: cloned.rightMinutes,
      nippleSize: cloned.nippleSize,
      brand: cloned.brand,
      note: cloned.note,
      photoDataUrl: undefined,
      photoDriveUrl: undefined,
    };
    onQuickRepeatMilk(repeated);
    setJustRepeated(true);
    window.setTimeout(() => setJustRepeated(false), 2000);
  };

  const describeLastMilk = (m: MilkLogItem) => {
    if (m.method === 'breast_direct') {
      const parts = [`親餵 左 ${m.leftMinutes || 0} 分 / 右 ${m.rightMinutes || 0} 分`];
      if (m.note) parts.push(m.note);
      return parts.join(' · ');
    }
    if (m.method === 'bottle_mixed') {
      const bm = m.breastMilkMl || 0;
      const fm = m.formulaMl || 0;
      const total = m.amountMl ?? bm + fm;
      const parts = [`瓶餵混餵：母乳 ${bm}ml + 配方奶 ${fm}ml（共 ${total}ml）`];
      if (m.brand) parts.push(m.brand);
      if (m.nippleSize) parts.push(`${m.nippleSize} 奶嘴`);
      if (m.note) parts.push(m.note);
      return parts.join(' · ');
    }
    if (m.method === 'mixed') {
      const totalMins = (m.leftMinutes || 0) + (m.rightMinutes || 0);
      const suppLabel = m.supplementMethod === 'breast_bottle' ? '母乳' : '配方奶';
      const parts = [`混餵：親餵 ${totalMins} 分 + ${suppLabel} ${m.amountMl || 0} ml`];
      if (m.brand) parts.push(m.brand);
      if (m.nippleSize) parts.push(`${m.nippleSize} 奶嘴`);
      if (m.note) parts.push(m.note);
      return parts.join(' · ');
    }
    const methodLabel = m.method === 'formula' ? '配方奶' : '瓶餵母乳';
    const parts = [`${m.amountMl || 0} ml ${methodLabel}`];
    if (m.brand) parts.push(m.brand);
    if (m.nippleSize) parts.push(`${m.nippleSize} 奶嘴`);
    if (m.note) parts.push(m.note);
    return parts.join(' · ');
  };

  // Ordered for 2-row horizontal flow so columns 1-2 put Milk, Diaper, Sleep, Temperature first
  const quickActionItems: Array<{
    type: LogType;
    label: string;
    badge?: string;
    icon: React.ComponentType<{ className?: string }>;
    accent: string;
    tint: string;
  }> = [
    {
      type: 'milk',
      label: '喝奶',
      icon: Milk,
      accent: 'text-[#C88449] dark:text-[#D89D6A]',
      tint: 'bg-[#E09F67]/15 dark:bg-[#D89D6A]/18',
    },
    {
      type: 'sleep',
      label: activeSleep ? '睡眠中' : '睡眠',
      icon: Moon,
      accent: 'text-[#537486] dark:text-[#80A2B5]',
      tint: 'bg-[#6D8EA0]/16 dark:bg-[#80A2B5]/18',
    },
    {
      type: 'diaper',
      label: '換尿布',
      icon: Baby,
      accent: 'text-[#55796A] dark:text-[#7FA393]',
      tint: 'bg-theme-accent/15',
    },
    {
      type: 'temperature',
      label: '體溫',
      icon: Thermometer,
      accent: 'text-[#BF7160] dark:text-[#D99586]',
      tint: 'bg-[#D68C7C]/15 dark:bg-[#D99586]/18',
    },
    {
      type: 'medicine',
      label: '餵藥/保健',
      badge: dayStats.d3Count > 0 ? `D3×${dayStats.d3Count}` : undefined,
      icon: Pill,
      accent: 'text-[#5B8064] dark:text-[#84AB8D]',
      tint: 'bg-[#7A9A7E]/16 dark:bg-[#84AB8D]/18',
    },
    {
      type: 'bath',
      label: '洗澡',
      icon: Bath,
      accent: 'text-[#4F7E91] dark:text-[#7FAEC2]',
      tint: 'bg-[#6A96A6]/16 dark:bg-[#7FAEC2]/18',
    },
    {
      type: 'solid',
      label: '副食品',
      icon: Utensils,
      accent: 'text-[#BD7D46] dark:text-[#DFAC7C]',
      tint: 'bg-[#D4955E]/16 dark:bg-[#DFAC7C]/18',
    },
    {
      type: 'symptom',
      label: '症狀/異常',
      icon: Activity,
      accent: 'text-[#B85C4B] dark:text-[#E59384]',
      tint: 'bg-[#C97363]/16 dark:bg-[#E59384]/18',
    },
    {
      type: 'photo',
      label: '隨手拍',
      icon: Camera,
      accent: 'text-[#8C705A] dark:text-[#C4A892]',
      tint: 'bg-[#A48872]/16 dark:bg-[#C4A892]/18',
    },
    {
      type: 'pump',
      label: '擠奶',
      icon: Droplets,
      accent: 'text-[#BF7160] dark:text-[#D99586]',
      tint: 'bg-[#D68C7C]/15 dark:bg-[#D99586]/18',
    },
  ];

  const renderLogTitle = (item: DailyLogItem) => {
    switch (item.type) {
      case 'milk': {
        if (item.method === 'breast_direct') {
          return `親餵（左 ${item.leftMinutes || 0} 分／右 ${item.rightMinutes || 0} 分）`;
        }
        if (item.method === 'bottle_mixed') {
          const bm = item.breastMilkMl || 0;
          const fm = item.formulaMl || 0;
          const total = item.amountMl ?? bm + fm;
          return `瓶餵混餵：母乳 ${bm}ml + 配方奶 ${fm}ml（共 ${total}ml）`;
        }
        if (item.method === 'mixed') {
          const totalMins = (item.leftMinutes || 0) + (item.rightMinutes || 0);
          const suppLabel = item.supplementMethod === 'breast_bottle' ? '母乳' : '配方奶';
          return `混餵：親餵 ${totalMins} 分 + ${suppLabel} ${item.amountMl || 0} ml`;
        }
        const label = item.method === 'formula' ? '瓶餵配方奶' : '瓶餵母乳';
        return `${label} ${item.amountMl || 0} ml`;
      }
      case 'diaper': {
        const d = item as DiaperLogItem;
        const base = d.kind === 'pee' ? '噓噓' : d.kind === 'poop' ? '便便' : '噓噓 ＋ 便便';
        if (d.kind === 'poop' || d.kind === 'both') {
          const extra = [
            d.stoolColor ? STOOL_COLOR_LABEL[d.stoolColor] : '',
            d.stoolConsistency ? STOOL_CONS_LABEL[d.stoolConsistency] : '',
          ]
            .filter(Boolean)
            .join('・');
          return extra ? `${base}（${extra}）` : base;
        }
        return base;
      }
      case 'sleep': {
        const s = item as SleepLogItem;
        return `睡眠 ${formatDurationMinutes(s.durationMinutes)}`;
      }
      case 'temperature':
        return `體溫 ${item.temperatureC.toFixed(1)}°C（${SITE_LABEL[item.measureSite] || '耳溫'}）`;
      case 'medicine':
        return `${item.medicineName}${item.dosage ? ` · ${item.dosage}` : ''}`;
      case 'bath':
        return `${BATH_LABEL[item.bathType] || '洗澡'}${item.waterTempC ? `（${item.waterTempC}°C）` : ''}`;
      case 'solid':
        return `副食品 ${item.foodName}${item.foodAmount ? ` ${item.foodAmount}` : ''}`;
      case 'symptom':
        return `症狀：${(item.symptomTags || []).join('、') || '異常觀察'}`;
      case 'photo':
        return item.caption || '成長隨手拍';
      case 'pump':
        return `擠奶 ${item.totalMl} ml（${item.storage === 'freezer' ? '冷凍' : '冷藏'}）`;
    }
  };

  const renderLogSubline = (item: DailyLogItem) => {
    const parts: string[] = [formatTimeHM(item.timestamp)];
    if (item.type === 'milk') {
      if (item.method === 'mixed') {
        parts.push(`左 ${item.leftMinutes || 0} / 右 ${item.rightMinutes || 0} 分`);
        if (item.estimatedDirectMl && item.estimatedDirectMl > 0) {
          parts.push(`預估親餵 ${item.estimatedDirectMl} ml`);
        }
      }
      if (item.nippleSize) parts.push(`奶嘴 ${item.nippleSize}`);
      if (item.brand) parts.push(item.brand);
    } else if (item.type === 'sleep') {
      parts[0] = `${formatTimeHM(item.startTime || item.timestamp)} – ${formatTimeHM(item.endTime)}`;
    } else if (item.type === 'solid') {
      parts.push(ALLERGY_LABEL[item.allergyReaction] || '無過敏');
    } else if (item.type === 'medicine' && item.isVitaminD3) {
      parts.push('維生素 D3 打卡');
    } else if (item.type === 'pump') {
      parts.push(`左 ${item.leftMl} / 右 ${item.rightMl} ml`);
    }
    if (item.note && (item.type !== 'photo' || item.note !== item.caption)) {
      parts.push(item.note);
    }
    return parts.join(' · ');
  };

  const getLogIconStyle = (type: LogType) => {
    switch (type) {
      case 'milk':
        return {
          bg: 'bg-[#E09F67]/15 dark:bg-[#D89D6A]/18',
          color: 'text-[#C88449] dark:text-[#D89D6A]',
          icon: <Milk className="w-[18px] h-[18px]" />,
        };
      case 'diaper':
        return {
          bg: 'bg-theme-accent/15',
          color: 'text-[#55796A] dark:text-[#7FA393]',
          icon: <Baby className="w-[18px] h-[18px]" />,
        };
      case 'sleep':
        return {
          bg: 'bg-[#6D8EA0]/16 dark:bg-[#80A2B5]/18',
          color: 'text-[#537486] dark:text-[#80A2B5]',
          icon: <Moon className="w-[18px] h-[18px]" />,
        };
      case 'temperature':
        return {
          bg: 'bg-[#D68C7C]/16 dark:bg-[#D99586]/18',
          color: 'text-[#BF7160] dark:text-[#D99586]',
          icon: <Thermometer className="w-[18px] h-[18px]" />,
        };
      case 'medicine':
        return {
          bg: 'bg-[#7A9A7E]/16 dark:bg-[#84AB8D]/18',
          color: 'text-[#5B8064] dark:text-[#84AB8D]',
          icon: <Pill className="w-[18px] h-[18px]" />,
        };
      case 'bath':
        return {
          bg: 'bg-[#6A96A6]/16 dark:bg-[#7FAEC2]/18',
          color: 'text-[#4F7E91] dark:text-[#7FAEC2]',
          icon: <Bath className="w-[18px] h-[18px]" />,
        };
      case 'solid':
        return {
          bg: 'bg-[#D4955E]/16 dark:bg-[#DFAC7C]/18',
          color: 'text-[#BD7D46] dark:text-[#DFAC7C]',
          icon: <Utensils className="w-[18px] h-[18px]" />,
        };
      case 'symptom':
        return {
          bg: 'bg-[#C97363]/16 dark:bg-[#E59384]/18',
          color: 'text-[#B85C4B] dark:text-[#E59384]',
          icon: <Activity className="w-[18px] h-[18px]" />,
        };
      case 'photo':
        return {
          bg: 'bg-[#A48872]/16 dark:bg-[#C4A892]/18',
          color: 'text-[#8C705A] dark:text-[#C4A892]',
          icon: <Camera className="w-[18px] h-[18px]" />,
        };
      case 'pump':
        return {
          bg: 'bg-[#D68C7C]/16 dark:bg-[#D99586]/18',
          color: 'text-[#BF7160] dark:text-[#D99586]',
          icon: <Droplets className="w-[18px] h-[18px]" />,
        };
    }
  };

  return (
    <div className="px-4 py-3.5 space-y-4">
      {/* Prominent Top Feed Reminder Alert Banner (when triggered or tested) */}
      {inAppAlertBanner && (
        <section
          role="alert"
          className="rounded-2xl bg-[#E09F67] dark:bg-[#C68652] text-white px-4 py-3 shadow-md flex items-start justify-between gap-2.5"
        >
          <div className="flex items-start gap-2 text-xs font-semibold leading-relaxed">
            <BellRing className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{inAppAlertBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setInAppAlertBanner(null)}
            aria-label="關閉提醒橫幅"
            className="w-7 h-7 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </section>
      )}

      {/* 1. Top Date Navigator Bar & Mini Calendar */}
      <DateNavigatorBar
        selectedDateKey={selectedDateKey}
        todayKey={todayKey}
        birthDate={profile.birthDate}
        loggedDateKeys={loggedDateKeys}
        minAllowedDateKey={minAllowedDateKey}
        viewDaysLimit={viewDaysLimit}
        onSelectDate={onSelectDate}
      />

      {/* 2. Pinned Editable Handover Note Card */}
      <HandoverPinCard
        note={handoverNote}
        updatedBy={handoverNoteUpdatedBy}
        updatedAt={handoverNoteUpdatedAt}
        isChristmasActive={isChristmasActive}
        readOnly={isViewer}
        onSave={onSaveHandoverNote}
      />

      {/* Live Active Sleep Stopwatch Banner */}
      {activeSleep && (
        <section
          aria-label="睡眠計時進行中"
          className="rounded-2xl bg-[#6D8EA0] dark:bg-[#496373] text-white p-4 shadow-sm flex items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-white/85">
              <Moon className="w-3.5 h-3.5" />
              <span>睡眠計時中 · 自 {formatTimeHM(activeSleep.startTime)} 起</span>
            </div>
            <div className="text-2xl font-bold font-num tracking-tight mt-0.5">
              {formatStopwatch(activeSleep.startTime, nowMs)}
            </div>
          </div>
          {!isViewer && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onCancelSleepTimer}
                className="min-h-[44px] px-3 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-medium transition-colors"
              >
                取消
              </button>
              <button
                type="button"
                onClick={onStopSleepTimer}
                className="min-h-[44px] px-3.5 rounded-xl bg-white text-[#3E5C6D] text-xs font-bold flex items-center gap-1.5 active:scale-95 transition-transform"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>醒來了</span>
              </button>
            </div>
          )}
        </section>
      )}

      {/* Primary Dashboard Card: Live Last-Feed Timer + Next Feed Forecast + Reminder Modal Trigger + KPIs */}
      <section className="rounded-2xl bg-theme-card border border-theme-border shadow-[0_2px_10px_rgba(47,62,54,0.04)] p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-medium text-theme-muted">
            距離上一餐已經過
          </div>

          {/* Dedicated Unified Reminder Center Trigger */}
          {!isViewer && (
            <button
              type="button"
              onClick={() => openReminderCenter('feed')}
              className={`min-h-[34px] px-3 rounded-xl text-xs font-semibold border flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition-all ${
                anyReminderEnabled
                  ? 'bg-theme-accent/15 border-theme-accent/40 text-theme-accent-strong'
                  : 'bg-theme-bg border-theme-border text-theme-muted'
              }`}
            >
              {anyReminderEnabled ? (
                <>
                  <Bell className="w-3.5 h-3.5 text-theme-accent" />
                  <span>已設提醒</span>
                </>
              ) : (
                <>
                  <BellOff className="w-3.5 h-3.5" />
                  <span>設提醒</span>
                </>
              )}
            </button>
          )}
        </div>

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[28px] leading-tight font-bold font-num tracking-tight text-theme-text">
              {formatElapsedSince(lastMilk?.timestamp || null, nowMs)}
            </div>
            <div className="text-xs text-theme-muted mt-1 truncate">
              {lastMilk
                ? `${formatTimeHM(lastMilk.timestamp)} · ${describeLastMilk(lastMilk)}`
                : isViewer
                  ? '尚無喝奶紀錄'
                  : '點下方按鈕開始第一筆紀錄'}
            </div>
          </div>

          {/* Next Meal Forecast Readout */}
          {nextFeedForecast && (
            <div
              onClick={isViewer ? undefined : () => openReminderCenter('feed')}
              role={isViewer ? undefined : 'button'}
              tabIndex={isViewer ? undefined : 0}
              onKeyDown={
                isViewer
                  ? undefined
                  : (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openReminderCenter('feed');
                      }
                    }
              }
              className={`rounded-xl px-2.5 py-2 text-right shrink-0 border transition-colors ${
                isViewer ? '' : 'cursor-pointer'
              } ${
                nextFeedForecast.isOverdue
                  ? 'bg-[#D68C7C]/14 dark:bg-[#D99586]/18 border-[#D68C7C]/40'
                  : nextFeedForecast.isDueSoon
                    ? 'bg-[#E09F67]/14 dark:bg-[#D89D6A]/18 border-[#E09F67]/40'
                    : 'bg-theme-bg border-theme-border'
              }`}
            >
              <div className="flex items-center justify-end gap-1 text-[10px] text-theme-muted">
                <Clock className="w-3 h-3" />
                <span>預計下一餐（每 {profile.feedingIntervalHours || 3}h）</span>
              </div>
              <div
                className={`text-base font-bold font-num mt-0.5 ${
                  nextFeedForecast.isOverdue
                    ? 'text-[#B85745] dark:text-[#F0A595]'
                    : nextFeedForecast.isDueSoon
                      ? 'text-[#C88449] dark:text-[#E3AF80]'
                      : 'text-theme-text'
                }`}
              >
                {nextFeedForecast.nextTimeLabel}
              </div>
              <div
                className={`text-[10px] font-medium font-num ${
                  nextFeedForecast.isOverdue
                    ? 'text-[#B85745] dark:text-[#F0A595]'
                    : nextFeedForecast.isDueSoon
                      ? 'text-[#C88449] dark:text-[#E3AF80]'
                      : 'text-theme-muted'
                }`}
              >
                {nextFeedForecast.statusText}
              </div>
              {!isViewer && isReminderEnabled && (
                <div className="text-[10px] font-num text-theme-accent-strong mt-0.5">
                  {prepLeadMinutes > 0
                    ? `${nextFeedForecast.prepTimeLabel} 提前 ${prepLeadMinutes} 分提醒`
                    : `${nextFeedForecast.nextTimeLabel} 準點提醒`}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Milk Goal Progress */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-theme-muted">
            <span>{isViewingToday ? '今日' : '當日'}目標奶量進度</span>
            <span className="font-num font-medium text-theme-text">
              {dayStats.milkMl} / {profile.dailyMilkTargetMl} ml ({milkGoalPct}%)
            </span>
          </div>
          <div className="h-2 rounded-full bg-theme-soft overflow-hidden">
            <div
              className="h-full rounded-full bg-[#E09F67] dark:bg-[#D89D6A] transition-all duration-300"
              style={{ width: `${milkGoalPct}%` }}
            />
          </div>
        </div>

        {/* 3 Compact KPI Readouts (Milk | Diaper & Supplement Check-in | Sleep) */}
        <div className="pt-3 border-t border-theme-border grid grid-cols-[1fr_1.3fr_1fr] divide-x divide-theme-border">
          <div className="pr-2">
            <div className="text-[11px] text-theme-muted">
              {isViewingToday ? '今日' : '當日'}總奶量
            </div>
            <div className="text-lg font-bold font-num text-[#E09F67] dark:text-[#D89D6A] mt-0.5">
              {dayStats.milkMl}
              <span className="text-xs font-medium ml-0.5">ml</span>
            </div>
            <div className="text-[11px] text-theme-muted font-num">
              共 {dayStats.milkCount} 餐
            </div>
          </div>

          <div className="px-2">
            <div className="text-[11px] text-theme-muted">尿布・打卡</div>
            <div className="mt-1 flex items-center gap-1 font-num whitespace-nowrap">
              <span className="inline-flex items-baseline gap-0.5 text-[#4E839B] dark:text-[#86BDD4]">
                <span className="text-xs leading-none" aria-hidden="true">💧</span>
                <span className="text-[15px] font-bold leading-none">{dayStats.peeCount}</span>
                <span className="text-[11px] font-medium leading-none">尿</span>
              </span>
              <span className="text-[11px] text-theme-muted/70" aria-hidden="true">・</span>
              <span className="inline-flex items-baseline gap-0.5 text-[#9B6638] dark:text-[#D8A16E]">
                <span className="text-xs leading-none" aria-hidden="true">💩</span>
                <span className="text-[15px] font-bold leading-none">{dayStats.poopCount}</span>
                <span className="text-[11px] font-medium leading-none">便</span>
              </span>
            </div>
            <div className="text-[11px] font-num font-medium text-theme-accent-strong mt-1">
              保健品 {dayStats.suppDoneCount}/{dayStats.suppTotalCount}
            </div>
          </div>

          <div className="pl-2.5">
            <div className="text-[11px] text-theme-muted">累計睡眠</div>
            <div className="text-lg font-bold font-num text-[#6D8EA0] dark:text-[#80A2B5] mt-0.5">
              {formatDurationMinutes(dayStats.sleepMinutes)}
            </div>
            <div className="text-[11px] text-theme-muted">
              {isViewingToday ? '今日' : '當日'}總時數
            </div>
          </div>
        </div>

        {/* One-Tap Daily Fixed Supplements Check-In Bar + Smart Supplement Reminder Trigger */}
        {dayStats.supplementChecklist.length > 0 && (
          <div className="pt-2.5 border-t border-theme-border flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 overflow-x-auto min-w-0 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <span className="text-[11px] font-medium text-theme-muted whitespace-nowrap shrink-0">
                每日打卡：
              </span>
              {dayStats.supplementChecklist.map((supp) =>
                isViewer ? (
                  <span
                    key={supp.name}
                    className={`min-h-[32px] px-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border whitespace-nowrap shrink-0 ${
                      supp.done
                        ? 'bg-theme-accent/15 border-theme-accent/35 text-theme-accent-strong'
                        : 'bg-theme-bg border-theme-border text-theme-muted'
                    }`}
                  >
                    {supp.done ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-theme-accent" />
                    ) : (
                      <Circle className="w-3.5 h-3.5 text-[#A5B4AC]" />
                    )}
                    <span>{supp.name}</span>
                  </span>
                ) : (
                  <button
                    key={supp.name}
                    type="button"
                    onClick={() => {
                      if (!supp.done) {
                        onQuickCheckSupplement(supp.name);
                      } else {
                        setPendingCancelSupp({
                          name: supp.name,
                          matchedLogIds: supp.matchedLogIds,
                        });
                      }
                    }}
                    aria-label={
                      supp.done
                        ? `已打卡「${supp.name}」，點擊可取消打卡`
                        : `打卡「${supp.name}」`
                    }
                    className={`min-h-[34px] px-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border whitespace-nowrap shrink-0 active:scale-95 transition-all ${
                      supp.done
                        ? 'bg-theme-accent/15 border-theme-accent/35 text-theme-accent-strong hover:border-[#D68C7C]/60'
                        : 'bg-theme-bg border-theme-border text-theme-text hover:border-[#6B9080]'
                    }`}
                  >
                    {supp.done ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-theme-accent" />
                    ) : (
                      <Circle className="w-3.5 h-3.5 text-[#A5B4AC]" />
                    )}
                    <span>{supp.name}</span>
                  </button>
                )
              )}
            </div>

            {!isViewer && (
              <button
                type="button"
                onClick={() => openReminderCenter('supplement')}
                aria-label="設定每日保健品打卡提醒"
                className={`min-h-[34px] px-2.5 rounded-xl text-[11px] font-semibold border flex items-center gap-1 whitespace-nowrap shrink-0 active:scale-95 transition-all ${
                  anySuppReminderEnabled
                    ? 'bg-theme-accent/15 border-theme-accent/40 text-theme-accent-strong'
                    : 'bg-theme-bg border-theme-border text-theme-muted'
                }`}
              >
                <AlarmClock className="w-3.5 h-3.5" />
                <span>{anySuppReminderEnabled ? '已設提醒' : '打卡提醒'}</span>
              </button>
            )}
          </div>
        )}
      </section>

      {/* 3. One-Tap Repeat Milk + Horizontal Scrollable 9-Item Quick Action Bar (Hidden for Viewer) */}
      {!isViewer && (
      <section aria-label="單手快捷紀錄" className="space-y-2.5">
        <button
          type="button"
          onClick={handleRepeatMilk}
          className="w-full min-h-[52px] px-4 py-2.5 rounded-2xl bg-[#E09F67] dark:bg-[#C68652] text-white shadow-[0_4px_14px_rgba(224,159,103,0.28)] dark:shadow-none flex items-center justify-between gap-3 active:scale-[0.98] transition-transform"
        >
          <div className="flex items-center gap-2.5 min-w-0 text-left">
            <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              {justRepeated ? <Check className="w-4 h-4" /> : <Zap className="w-4 h-4" />}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold leading-snug">
                {justRepeated ? '已秒速寫入相同規格！' : '+ 再記一餐相同規格'}
              </div>
              <div className="text-[11px] text-white/90 leading-snug line-clamp-2">
                {lastMilk ? describeLastMilk(lastMilk) : '點擊設定第一餐規格'}
              </div>
            </div>
          </div>
          <Plus className="w-5 h-5 shrink-0 opacity-90" />
        </button>

        {/* Horizontal 2-Row Scrollable Quick Action Rail (with Long-Press Drag & Reorder Mode) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 px-0.5 text-[11px] text-theme-muted">
            <span className="font-semibold">
              快捷紀錄（9 大項目）
              {draggingType && (
                <span className="ml-1.5 text-theme-accent-strong font-bold">
                  · 拖曳調整中
                </span>
              )}
            </span>

            <div className="flex items-center gap-1.5">
              {isReordering && (
                <button
                  type="button"
                  onClick={() => persistQuickOrder(DEFAULT_QUICK_ORDER)}
                  className="px-2 py-1 rounded-lg bg-theme-bg border border-theme-border text-[10px] font-semibold text-theme-muted"
                >
                  恢復預設
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setIsReordering((prev) => !prev);
                  setDraggingType(null);
                }}
                className={`px-2 py-1 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap ${
                  isReordering
                    ? 'bg-theme-accent text-white border-transparent'
                    : 'bg-theme-card border-theme-border text-theme-accent-strong'
                }`}
              >
                {isReordering ? '✓ 完成排序' : '⇄ 調整順序'}
              </button>
            </div>
          </div>

          {isReordering && (
            <div className="px-2.5 py-1.5 rounded-xl bg-[#6B9080]/10 dark:bg-[#7FA393]/14 text-[11px] text-[#456B5B] dark:text-[#A4CEBC] flex items-center justify-between gap-2">
              <span>點左右箭頭微調順序，或長按項目 0.4 秒直接拖曳</span>
            </div>
          )}

          <div
            className={`grid grid-rows-2 grid-flow-col auto-cols-[88px] gap-2 pb-1.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
              draggingType ? 'overflow-x-hidden touch-none' : 'overflow-x-auto snap-x snap-mandatory'
            }`}
          >
            {quickOrder
              .map((t) => quickActionItems.find((item) => item.type === t))
              .filter((item): item is (typeof quickActionItems)[number] => Boolean(item))
              .map(({ type, label, badge, icon: Icon, accent, tint }, idx, arr) => {
                const isDragging = draggingType === type;
                return (
                  <div
                    key={type}
                    data-quick-type={type}
                    onContextMenu={(e) => e.preventDefault()}
                    onPointerDown={(e) => {
                      if (e.button !== 0 && e.pointerType === 'mouse') return;
                      pointerStartRef.current = { x: e.clientX, y: e.clientY };
                      clearLongPressTimer();
                      longPressTimerRef.current = window.setTimeout(() => {
                        justDraggedRef.current = true;
                        setDraggingType(type);
                        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
                          try {
                            navigator.vibrate(18);
                          } catch {
                            // ignore
                          }
                        }
                      }, 400);
                    }}
                    onPointerMove={(e) => {
                      if (!draggingType && pointerStartRef.current) {
                        const dx = Math.abs(e.clientX - pointerStartRef.current.x);
                        const dy = Math.abs(e.clientY - pointerStartRef.current.y);
                        if (dx > 8 || dy > 8) {
                          clearLongPressTimer();
                          pointerStartRef.current = null;
                        }
                      }
                    }}
                    onPointerUp={() => {
                      clearLongPressTimer();
                      pointerStartRef.current = null;
                    }}
                    onPointerCancel={() => {
                      clearLongPressTimer();
                      pointerStartRef.current = null;
                    }}
                    className={`snap-start rounded-2xl bg-theme-card border flex flex-col items-center justify-center relative select-none transition-all duration-150 ${
                      isDragging
                        ? 'scale-105 shadow-xl ring-2 ring-[#6B9080] border-[#6B9080] z-30 -translate-y-1 opacity-95'
                        : isReordering
                          ? 'border-dashed border-[#6B9080]/55 dark:border-[#7FA393]/55 p-1.5 gap-1'
                          : 'border-theme-border'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (justDraggedRef.current || isReordering) return;
                        onOpenQuickAdd(type);
                      }}
                      className={`w-full flex flex-col items-center justify-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-theme-accent rounded-2xl ${
                        isReordering ? 'py-1 px-1' : 'min-h-[70px] px-1.5 py-2 active:scale-95 transition-transform'
                      }`}
                    >
                      {badge && !isReordering && (
                        <span className="absolute top-1 right-1.5 text-[9px] font-num font-bold text-theme-accent-strong">
                          {badge}
                        </span>
                      )}
                      <div className={`relative w-8 h-8 rounded-xl flex items-center justify-center ${tint} ${accent}`}>
                        <Icon className="w-[18px] h-[18px]" />
                        {isChristmasActive && !isReordering && type === 'milk' && (
                          <CandyCaneSvg className="w-[15px] h-[15px] absolute -top-1.5 -right-1.5 rotate-[10deg] drop-shadow-xs" />
                        )}
                        {isChristmasActive &&
                          !isReordering &&
                          (type === 'diaper' || type === 'bath') && (
                            <ChristmasStockingSvg className="w-[15px] h-[15px] absolute -top-1.5 -right-1.5 rotate-[8deg] drop-shadow-xs" />
                          )}
                      </div>
                      <span className="text-[11px] font-semibold text-theme-text whitespace-nowrap">
                        {label}
                      </span>
                    </button>

                    {isReordering && (
                      <div className="w-full flex items-center justify-between gap-1 pt-0.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={(e) => {
                            e.stopPropagation();
                            moveQuickItemByStep(type, -1);
                          }}
                          aria-label={`將 ${label} 往前移`}
                          className="flex-1 h-6 rounded-lg bg-theme-bg border border-theme-border flex items-center justify-center text-theme-accent-strong disabled:opacity-30 active:scale-90"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === arr.length - 1}
                          onClick={(e) => {
                            e.stopPropagation();
                            moveQuickItemByStep(type, 1);
                          }}
                          aria-label={`將 ${label} 往後移`}
                          className="flex-1 h-6 rounded-lg bg-theme-bg border border-theme-border flex items-center justify-center text-theme-accent-strong disabled:opacity-30 active:scale-90"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        </div>
      </section>
      )}

      {/* 4. Featured Baby Album Wall (replaces legacy AI card) */}
      <section
        aria-label="寶寶成長相簿精選牆"
        className="rounded-2xl bg-theme-card border border-theme-border p-3.5 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-theme-text min-w-0">
            <Camera className="w-4 h-4 text-[#8C705A] dark:text-[#C4A892] shrink-0" />
            <span className="truncate">寶寶成長相簿</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isViewer && (
              <button
                type="button"
                onClick={() => onOpenQuickAdd('photo')}
                className="min-h-[30px] px-2.5 rounded-lg bg-theme-accent text-white text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap active:scale-95 transition-transform"
              >
                <Plus className="w-3 h-3" />
                <span>隨手拍</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenAlbumTab}
              className="min-h-[30px] px-2 rounded-lg bg-theme-bg border border-theme-border text-[11px] font-semibold text-theme-accent-strong flex items-center gap-0.5 whitespace-nowrap active:scale-95 transition-transform"
            >
              <span>全部相簿 ({allBabyPhotos.length})</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {featuredPhotos.length === 0 ? (
          isViewer ? (
            <div className="w-full py-5 px-3 rounded-xl border border-dashed border-theme-border bg-theme-bg/70 text-center space-y-1">
              <div className="text-xs font-semibold text-theme-text">
                目前尚無 {profile.name} 的成長照片
              </div>
              <div className="text-[11px] text-theme-muted">
                爸媽上傳新照片後，這裡就會同步呈現最新成長瞬間
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onOpenQuickAdd('photo')}
              className="w-full py-5 px-3 rounded-xl border border-dashed border-theme-border bg-theme-bg/70 hover:bg-theme-hover text-center space-y-1 transition-colors"
            >
              <div className="text-xs font-semibold text-theme-text">
                還沒留下 {profile.name} 的成長照片
              </div>
              <div className="text-[11px] text-theme-muted">
                點擊立即拍下或挑選一張生活照，同步收錄進家庭相簿
              </div>
            </button>
          )
        ) : (
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {featuredPhotos.map((entry, idx) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => setLightboxIndex(idx)}
                aria-label={`檢視 ${entry.shortDate} ${entry.caregiver} 拍攝的照片`}
                className="relative w-[82px] h-[82px] shrink-0 rounded-xl overflow-hidden border border-theme-border bg-theme-bg active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-theme-accent"
              >
                <img
                  src={entry.src}
                  alt={entry.captionOrTitle}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={handleDriveImageError}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 h-9 bg-gradient-to-t from-black/70 via-black/25 to-transparent pointer-events-none" />
                <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded-md bg-black/50 backdrop-blur-[2px] text-[9px] font-semibold text-white max-w-[68px] truncate">
                  {entry.caregiver}
                </span>
                <span className="absolute bottom-1 left-1.5 text-[10px] font-num font-semibold text-white drop-shadow-xs">
                  {entry.shortDate}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* 5. Timeline & Copy 24h Handover Summary */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-theme-text">
            <span>{isViewingToday ? '今日時間軸' : `${selectedDateKey} 時間軸`}</span>
            {isChristmasActive && <HollyBellSvg className="w-5 h-4 -my-0.5" />}
            <span className="font-normal font-num text-theme-muted">
              {isViewer ? `(${selectedDayLogs.length} 筆)` : `(${selectedDayLogs.length} 筆 · 點擊編輯)`}
            </span>
          </div>

          <button
            type="button"
            onClick={handleCopySummary}
            className="min-h-[38px] px-3 rounded-xl bg-theme-card border border-theme-border text-xs font-semibold text-theme-text flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition-transform"
          >
            {copiedSummary ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#6B9080]" />
                <span className="text-theme-accent">已複製交班摘要</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-theme-muted" />
                <span>複製今日照顧摘要</span>
              </>
            )}
          </button>
        </div>

        <div className="rounded-2xl bg-theme-card border border-theme-border divide-y divide-theme-border overflow-hidden">
          {selectedDayLogs.length === 0 ? (
            <div className="py-10 px-4 text-center">
              <p className="text-sm font-medium text-theme-muted">
                {isViewer
                  ? isViewingToday
                    ? '今日尚無紀錄'
                    : `${selectedDateKey} 尚無紀錄`
                  : isViewingToday
                    ? '目前尚無紀錄，點擊新增第一筆吧！'
                    : `${selectedDateKey} 尚無紀錄，點擊新增第一筆吧！`}
              </p>
              {!isViewer && (
                <p className="text-xs text-[#8A9890] mt-1">
                  點擊上方快捷按鈕即可快速新增喝奶、尿布或隨手拍紀錄
                </p>
              )}
            </div>
          ) : (
            selectedDayLogs.map((item) => {
              const isWarning =
                (item.type === 'diaper' && item.stoolColor === 'pale_warning') ||
                (item.type === 'temperature' && item.temperatureC >= 38.0) ||
                item.type === 'symptom';
              const rowTitle = renderLogTitle(item);
              const rowSubline = renderLogSubline(item);
              return (
                <TimelineRow
                  key={item.id}
                  item={item}
                  iconStyle={getLogIconStyle(item.type)}
                  title={rowTitle}
                  subline={rowSubline}
                  isWarning={isWarning}
                  readOnly={isViewer}
                  onEdit={() => onEditItem(item)}
                  onRequestDelete={() =>
                    setPendingDeleteItem({
                      id: item.id,
                      title: rowTitle,
                      subline: rowSubline,
                    })
                  }
                  onPreviewPhoto={() => {
                    const foundIdx = allBabyPhotos.findIndex((p) => p.id === item.id);
                    if (foundIdx >= 0) {
                      setLightboxIndex(foundIdx);
                    }
                  }}
                />
              );
            })
          )}
        </div>
      </section>

      {/* Clean In-App Delete Confirmation Modal */}
      {pendingDeleteItem && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-5"
          onClick={() => setPendingDeleteItem(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="確認刪除紀錄"
            className="w-full max-w-xs rounded-2xl bg-theme-card border border-theme-border p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-theme-text">
                確定要刪除這筆紀錄嗎？
              </h3>
              <p className="text-xs text-theme-muted leading-relaxed">
                <span className="font-semibold text-theme-text">
                  {pendingDeleteItem.title}
                </span>
                <br />
                <span className="font-num">{pendingDeleteItem.subline}</span>
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setPendingDeleteItem(null)}
                className="flex-1 min-h-[44px] rounded-xl bg-theme-bg border border-theme-border text-xs font-semibold text-theme-muted"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteItem(pendingDeleteItem.id);
                  setPendingDeleteItem(null);
                }}
                className="flex-1 min-h-[44px] rounded-xl bg-[#D68C7C] text-white text-xs font-semibold active:scale-[0.98] transition-transform"
              >
                確認刪除
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Daily Supplement Check-In Confirmation Modal */}
      {pendingCancelSupp && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-5"
          onClick={() => setPendingCancelSupp(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="確認取消打卡"
            className="w-full max-w-xs rounded-2xl bg-theme-card border border-theme-border p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-theme-text">
                {isViewingToday
                  ? `是否真的要取消「${pendingCancelSupp.name}」的今日打卡紀錄？`
                  : `是否真的要取消「${pendingCancelSupp.name}」於 ${selectedDateKey} 的打卡紀錄？`}
              </h3>
              <p className="text-xs text-theme-muted leading-relaxed">
                取消後將恢復為未打卡狀態，並同步移除時間軸中對應的打卡紀錄。
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setPendingCancelSupp(null)}
                className="flex-1 min-h-[44px] rounded-xl bg-theme-bg border border-theme-border text-xs font-semibold text-theme-text active:scale-[0.98] transition-transform"
              >
                保留打卡
              </button>
              <button
                type="button"
                onClick={() => {
                  onUncheckSupplement(pendingCancelSupp.name, pendingCancelSupp.matchedLogIds);
                  setPendingCancelSupp(null);
                }}
                className="flex-1 min-h-[44px] rounded-xl bg-[#D68C7C] text-white text-xs font-semibold active:scale-[0.98] transition-transform"
              >
                確定取消
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unified 3-Tab Reminder Center Modal */}
      <NextFeedReminderModal
        open={reminderModalOpen}
        initialTab={reminderModalTab}
        profile={profile}
        lastMilkIso={lastMilk?.timestamp || null}
        lastTempIso={lastTemp?.timestamp || null}
        todaySupplementStatus={todaySupplementChecklist}
        onClose={() => setReminderModalOpen(false)}
        onSave={onSaveFeedReminderSettings}
        onTriggerTestBanner={(msg) => setInAppAlertBanner(msg)}
      />

      {/* Swipeable Photo Lightbox Modal */}
      <PhotoLightboxModal
        photos={allBabyPhotos}
        currentIndex={lightboxIndex}
        babyName={profile.name}
        babyBirthDate={profile.birthDate}
        onChangeIndex={setLightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onSaveNote={isViewer ? undefined : onSavePhotoNote}
        onEditPhoto={
          isViewer
            ? undefined
            : (entry) => {
                setEditingLightboxPhoto(entry);
                onPhotoEditingChange?.(true);
              }
        }
        onDeletePhoto={
          isViewer
            ? undefined
            : (entry) => {
                setDeletingLightboxPhoto(entry);
                onPhotoEditingChange?.(true);
              }
        }
        onEditingChange={onPhotoEditingChange}
      />

      {/* Photo Date/Time & Caption Editor opened from DailyLogTab Lightbox */}
      <PhotoEditModal
        entry={editingLightboxPhoto}
        onClose={() => {
          setEditingLightboxPhoto(null);
          onPhotoEditingChange?.(false);
        }}
        onSave={(entry, updates) => {
          onUpdatePhoto?.(entry.log, updates);
          setEditingLightboxPhoto(null);
          onPhotoEditingChange?.(false);
          if (updates.timestamp !== entry.timestamp) {
            setLightboxIndex(null);
          }
        }}
      />

      {/* Photo Delete Confirmation opened from DailyLogTab Lightbox */}
      <PhotoDeleteConfirmModal
        entry={deletingLightboxPhoto}
        onCancel={() => {
          setDeletingLightboxPhoto(null);
          onPhotoEditingChange?.(false);
        }}
        onConfirm={(entry) => {
          const wasLast = allBabyPhotos.length <= 1;
          onDeleteItem(entry.id);
          setDeletingLightboxPhoto(null);
          onPhotoEditingChange?.(false);
          if (wasLast) {
            setLightboxIndex(null);
          } else if (lightboxIndex !== null && lightboxIndex >= allBabyPhotos.length - 1) {
            setLightboxIndex(Math.max(0, allBabyPhotos.length - 2));
          }
        }}
      />
    </div>
  );
};
