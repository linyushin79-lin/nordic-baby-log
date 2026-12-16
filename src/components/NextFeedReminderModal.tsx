import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Check,
  CheckCircle2,
  Clock,
  Minus,
  Music2,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useSwipeToDismiss } from '../hooks/useSwipeToDismiss';
import {
  BabyProfile,
  FeedPrepReminderMinutes,
  SupplementReminderItem,
  TempReminderConfig,
  TempReminderMode,
} from '../types/baby';
import { calculateNextFeedForecast, formatTimeHM } from '../utils/formatters';

export type ReminderCenterTab = 'feed' | 'supplement' | 'temp';

export interface ReminderSettingsPatch {
  feedingIntervalHours: number;
  feedReminderEnabled: boolean;
  feedPrepReminderMinutes: FeedPrepReminderMinutes;
  supplementReminders: Record<string, SupplementReminderItem>;
  tempReminder: TempReminderConfig;
}

interface NextFeedReminderModalProps {
  open: boolean;
  initialTab?: ReminderCenterTab;
  profile: BabyProfile;
  lastMilkIso: string | null;
  lastTempIso?: string | null;
  todaySupplementStatus?: Array<{ name: string; done: boolean }>;
  onClose: () => void;
  onSave: (patch: ReminderSettingsPatch) => void;
  onTriggerTestBanner: (message: string) => void;
}

const INTERVAL_SELECT_VALUES: number[] = [
  2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8,
];

type ReminderTimingKey = 'off' | '0' | '10' | '15' | '20';

const TIMING_OPTIONS: Array<{
  key: ReminderTimingKey;
  label: string;
  desc: string;
}> = [
  { key: 'off', label: '關閉下一餐提醒通知', desc: '僅顯示倒數時間，不跳出通知與提醒條' },
  { key: '0', label: '準點提醒', desc: '到達預計下一餐時間時立即提醒' },
  {
    key: '10',
    label: '提前 10 分鐘提醒（準備泡奶）',
    desc: '預留 10 分鐘溫奶、煮水與泡奶時間（推薦）',
  },
  { key: '15', label: '提前 15 分鐘提醒', desc: '適合需要解凍母乳或提前準備的時段' },
  { key: '20', label: '提前 20 分鐘提醒', desc: '充裕緩衝，半夜起床不手忙腳亂' },
];

const SUPP_QUICK_TIMES = ['09:00', '10:00', '12:00', '19:00'];

export function playSoftFeedChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [587.33, 783.99, 880]; // D5 -> G5 -> A5 gentle lullaby chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t0 = ctx.currentTime + idx * 0.14;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.exponentialRampToValueAtTime(0.08, t0 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.38);
    });
  } catch {
    // ignore audio block
  }
}

function getNotificationPermissionState(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export const NextFeedReminderModal: React.FC<NextFeedReminderModalProps> = ({
  open,
  initialTab = 'feed',
  profile,
  lastMilkIso,
  lastTempIso = null,
  todaySupplementStatus = [],
  onClose,
  onSave,
  onTriggerTestBanner,
}) => {
  const [activeTab, setActiveTab] = useState<ReminderCenterTab>(initialTab);
  const [intervalHours, setIntervalHours] = useState<number>(3);
  const [timingKey, setTimingKey] = useState<ReminderTimingKey>('10');
  const [suppReminders, setSuppReminders] = useState<Record<string, SupplementReminderItem>>({});
  const [tempEnabled, setTempEnabled] = useState<boolean>(false);
  const [tempMode, setTempMode] = useState<TempReminderMode>('daily');
  const [tempTimes, setTempTimes] = useState<string[]>(['09:00', '19:00']);
  const [vaccineStartedAt, setVaccineStartedAt] = useState<string | undefined>(undefined);
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermissionState()
  );
  const [testFeedback, setTestFeedback] = useState<string | null>(null);

  const wasOpenRef = useRef(false);
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const configuredSupplements =
    profile.dailySupplements && profile.dailySupplements.length > 0
      ? profile.dailySupplements
      : ['寶乖亞 D3 益生菌'];

  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;
    const currentProfile = profileRef.current;
    setActiveTab(initialTab);
    const clamped = Math.min(
      8,
      Math.max(2, Math.round((currentProfile.feedingIntervalHours || 3) * 2) / 2)
    );
    setIntervalHours(clamped);
    if (currentProfile.feedReminderEnabled === false) {
      setTimingKey('off');
    } else {
      const mins =
        currentProfile.feedPrepReminderMinutes !== undefined
          ? currentProfile.feedPrepReminderMinutes
          : 10;
      setTimingKey(String(mins) as ReminderTimingKey);
    }

    const nextSupps: Record<string, SupplementReminderItem> = {};
    const list =
      currentProfile.dailySupplements && currentProfile.dailySupplements.length > 0
        ? currentProfile.dailySupplements
        : ['寶乖亞 D3 益生菌'];
    list.forEach((name) => {
      const existing = currentProfile.supplementReminders?.[name];
      nextSupps[name] = {
        enabled: Boolean(existing?.enabled),
        timeHHMM: existing?.timeHHMM || '10:00',
      };
    });
    setSuppReminders(nextSupps);

    const tr = currentProfile.tempReminder;
    setTempEnabled(Boolean(tr?.enabled));
    setTempMode(tr?.mode === 'vaccine_4h' ? 'vaccine_4h' : 'daily');
    setTempTimes(
      tr?.times && tr.times.length > 0 ? [...tr.times].slice(0, 2) : ['09:00', '19:00']
    );
    setVaccineStartedAt(tr?.vaccineStartedAt);
    setNotifPerm(getNotificationPermissionState());
    setTestFeedback(null);
  }, [open, initialTab]);

  const swipe = useSwipeToDismiss({ open, onClose });

  if (!open) return null;

  const isFeedEnabled = timingKey !== 'off';
  const leadMinutes: FeedPrepReminderMinutes =
    timingKey === '0' ? 0 : timingKey === '15' ? 15 : timingKey === '20' ? 20 : 10;

  const forecast = calculateNextFeedForecast(lastMilkIso, intervalHours, Date.now(), leadMinutes);

  const anySuppEnabled = configuredSupplements.some((name) => suppReminders[name]?.enabled);

  const stepInterval = (delta: number) => {
    setIntervalHours((curr) => {
      const next = Math.round((curr + delta) * 2) / 2;
      return Math.min(8, Math.max(2, next));
    });
  };

  const toggleSuppReminder = (name: string) => {
    setSuppReminders((prev) => {
      const curr = prev[name] || { enabled: false, timeHHMM: '10:00' };
      return {
        ...prev,
        [name]: { ...curr, enabled: !curr.enabled },
      };
    });
  };

  const updateSuppTime = (name: string, timeHHMM: string) => {
    if (!timeHHMM) return;
    setSuppReminders((prev) => {
      const curr = prev[name] || { enabled: true, timeHHMM: '10:00' };
      return {
        ...prev,
        [name]: { ...curr, timeHHMM },
      };
    });
  };

  const handleSelectTempMode = (mode: TempReminderMode) => {
    setTempMode(mode);
    if (mode === 'vaccine_4h' && !vaccineStartedAt) {
      setVaccineStartedAt(new Date().toISOString());
    }
  };

  const handleToggleTempEnabled = () => {
    setTempEnabled((prev) => {
      const next = !prev;
      if (next && tempMode === 'vaccine_4h' && !vaccineStartedAt) {
        setVaccineStartedAt(new Date().toISOString());
      }
      return next;
    });
  };

  const handleUpdateTempTime = (index: number, value: string) => {
    if (!value) return;
    setTempTimes((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  };

  const handleAddSecondTempSlot = () => {
    setTempTimes((prev) => {
      if (prev.length >= 2) return prev;
      const first = prev[0] || '09:00';
      return [first, first === '19:00' ? '09:00' : '19:00'];
    });
  };

  const handleRemoveSecondTempSlot = () => {
    setTempTimes((prev) => (prev.length > 1 ? [prev[0]] : prev));
  };

  const handleRequestPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const perm = await Notification.requestPermission();
      setNotifPerm(perm);
    } catch {
      setNotifPerm(getNotificationPermissionState());
    }
  };

  const getVaccineTrackingPreview = () => {
    const startMs = vaccineStartedAt ? new Date(vaccineStartedAt).getTime() : Date.now();
    const endMs = startMs + 48 * 3_600_000;
    const remainHours = Math.max(0, Math.ceil((endMs - Date.now()) / 3_600_000));
    const lastTempMs = lastTempIso ? new Date(lastTempIso).getTime() : 0;
    const anchorMs = Math.max(startMs, lastTempMs);
    const nextCheckIso = new Date(anchorMs + 4 * 3_600_000).toISOString();
    return {
      remainHours,
      expired: remainHours <= 0,
      nextTimeLabel: formatTimeHM(nextCheckIso),
      anchoredByTemp: lastTempMs > startMs,
    };
  };

  const vaccinePreview = getVaccineTrackingPreview();

  const handleTestEffect = async () => {
    playSoftFeedChime();

    let title = `🍼 ${profile.name} 下一餐喝奶提醒（測試）`;
    let previewMsg = '';

    if (activeTab === 'feed') {
      previewMsg =
        timingKey === 'off'
          ? `測試提醒：目前下一餐提醒為關閉狀態，若啟用將於 ${
              forecast ? forecast.nextTimeLabel : '下一餐前'
            } 提醒餵奶！`
          : leadMinutes > 0
            ? `測試提醒：再 ${leadMinutes} 分鐘就要幫「${profile.name}」餵奶囉，該準備溫奶／泡奶了！${
                forecast ? `（預計 ${forecast.nextTimeLabel}）` : ''
              }`
            : `測試提醒：「${profile.name}」的餵奶時間到囉！${
                forecast ? `（預計 ${forecast.nextTimeLabel}）` : ''
              }`;
    } else if (activeTab === 'supplement') {
      const firstSupp =
        configuredSupplements.find((name) => suppReminders[name]?.enabled) ||
        configuredSupplements[0] ||
        '寶乖亞 D3 益生菌';
      const suppTime = suppReminders[firstSupp]?.timeHHMM || '10:00';
      title = `💊 ${profile.name} 保健品打卡提醒（測試）`;
      previewMsg = `測試提醒：今日還沒幫「${profile.name}」打卡「${firstSupp}」喔！（設定時間 ${suppTime}，若已打卡將自動略過）`;
    } else {
      title = `🌡️ ${profile.name} 體溫測量提醒（測試）`;
      previewMsg =
        tempMode === 'vaccine_4h'
          ? `測試提醒：疫苗後 48 小時追蹤中，請幫「${profile.name}」量一次體溫確認是否有微燒！`
          : `測試提醒：該幫「${profile.name}」量體溫紀錄囉！（設定時段：${tempTimes.join('、')}）`;
    }

    onTriggerTestBanner(previewMsg);

    let notifStatus = '已播放輕柔提示音並於首頁頂部顯示醒目提醒條';
    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        let perm = Notification.permission;
        if (perm === 'default') {
          perm = await Notification.requestPermission();
        }
        setNotifPerm(perm);
        if (perm === 'granted') {
          new Notification(title, {
            body: previewMsg,
            icon: '/pwa-192x192.png',
          });
          notifStatus = '已送出系統橫幅通知、輕柔提示音與首頁頂部提醒條！';
        } else if (perm === 'denied') {
          notifStatus = '瀏覽器通知未授權，已改以輕柔提示音與首頁醒目提醒條預覽！';
        }
      } catch {
        // Fallback already triggered
      }
    }
    setTestFeedback(notifStatus);
  };

  const handleSave = async () => {
    const anyEnabled = isFeedEnabled || anySuppEnabled || tempEnabled;
    if (
      anyEnabled &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'default'
    ) {
      try {
        const perm = await Notification.requestPermission();
        setNotifPerm(perm);
      } catch {
        // ignore
      }
    }

    const cleanedTempTimes = tempTimes
      .filter((t) => /^\d{2}:\d{2}$/.test(t))
      .slice(0, 2);

    onSave({
      feedingIntervalHours: intervalHours,
      feedReminderEnabled: isFeedEnabled,
      feedPrepReminderMinutes: leadMinutes,
      supplementReminders: suppReminders,
      tempReminder: {
        enabled: tempEnabled,
        mode: tempMode,
        times: cleanedTempTimes.length > 0 ? cleanedTempTimes : ['09:00'],
        vaccineStartedAt:
          tempEnabled && tempMode === 'vaccine_4h'
            ? vaccineStartedAt || new Date().toISOString()
            : vaccineStartedAt,
      },
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs"
      style={swipe.backdropStyle}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${profile.name} 通知提醒中心`}
        className="w-full max-w-md max-h-[92vh] flex flex-col rounded-t-3xl bg-theme-bg dark:bg-theme-card border-t border-x border-theme-border shadow-2xl overflow-hidden"
        style={swipe.sheetStyle}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle */}
        <div
          {...swipe.headerTouchHandlers}
          className="pt-3 pb-1.5 flex justify-center shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
        >
          <div className="w-10 h-1.5 rounded-full bg-[#CBD5CE] dark:bg-[#49514C]" />
        </div>

        {/* Header */}
        <div
          {...swipe.headerTouchHandlers}
          className="px-5 py-2.5 flex items-center justify-between border-b border-theme-border shrink-0 touch-none select-none"
        >
          <div className="flex items-center gap-2 font-bold text-base text-theme-text truncate">
            <Bell className="w-4 h-4 text-[#E09F67] shrink-0" />
            <span className="truncate">{profile.name} 通知提醒中心</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉通知提醒中心"
            className="w-10 h-10 rounded-full flex items-center justify-center text-theme-muted shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3-Tab Unified Switcher */}
        <div className="px-5 pt-3 pb-1 shrink-0">
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-theme-soft border border-theme-border">
            {(
              [
                { key: 'feed', label: '🍼 下一餐喝奶', active: isFeedEnabled },
                { key: 'supplement', label: '💊 保健品打卡', active: anySuppEnabled },
                { key: 'temp', label: '🌡️ 體溫測量', active: tempEnabled },
              ] as const
            ).map((tab) => {
              const selected = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.key);
                    setTestFeedback(null);
                  }}
                  className={`relative min-h-[38px] px-2 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center justify-center gap-1 ${
                    selected
                      ? 'bg-theme-card text-theme-text shadow-xs border border-theme-border'
                      : 'text-theme-muted'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.active && (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-theme-accent shrink-0"
                      aria-label="已開啟提醒"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Body */}
        <div
          ref={swipe.scrollContainerRef}
          {...swipe.contentTouchHandlers}
          className="flex-1 overflow-y-auto px-5 py-3.5 space-y-4"
        >
          {/* TAB 1: NEXT FEED REMINDER */}
          {activeTab === 'feed' && (
            <>
              <div className="rounded-2xl bg-theme-card border border-theme-border p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-xs font-bold text-theme-text">
                    <Clock className="w-3.5 h-3.5 text-[#E09F67]" />
                    <span>設定該寶寶習慣喝奶間隔</span>
                  </label>
                  <span className="text-[11px] font-num text-theme-muted">
                    2h – 8h（每 0.5h）
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => stepInterval(-0.5)}
                    disabled={intervalHours <= 2}
                    aria-label="減少 0.5 小時"
                    className="w-11 h-11 rounded-xl bg-theme-bg border border-theme-border flex items-center justify-center text-theme-text active:scale-95 transition-transform disabled:opacity-40 shrink-0"
                  >
                    <Minus className="w-4 h-4" />
                  </button>

                  <select
                    value={intervalHours}
                    onChange={(e) => setIntervalHours(Number(e.target.value))}
                    aria-label="選擇習慣喝奶間隔"
                    className="flex-1 min-h-[44px] px-3 rounded-xl bg-theme-bg border border-theme-border text-sm font-bold font-num text-center text-[#C88449] dark:text-[#E3AF80]"
                  >
                    {INTERVAL_SELECT_VALUES.map((hrs) => (
                      <option key={hrs} value={hrs}>
                        每 {hrs} 小時一餐
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => stepInterval(0.5)}
                    disabled={intervalHours >= 8}
                    aria-label="增加 0.5 小時"
                    className="w-11 h-11 rounded-xl bg-theme-bg border border-theme-border flex items-center justify-center text-theme-text active:scale-95 transition-transform disabled:opacity-40 shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <div className="rounded-xl bg-theme-bg px-3 py-2.5 text-xs flex items-center justify-between gap-2">
                  {lastMilkIso && forecast ? (
                    <>
                      <span className="text-theme-muted">
                        依上一餐{' '}
                        <strong className="font-num text-theme-text">
                          {formatTimeHM(lastMilkIso)}
                        </strong>{' '}
                        推算
                      </span>
                      <span className="font-num font-bold text-theme-accent-strong whitespace-nowrap">
                        下一餐 {forecast.nextTimeLabel}
                        {isFeedEnabled && leadMinutes > 0
                          ? `（${forecast.prepTimeLabel} 提醒）`
                          : ''}
                      </span>
                    </>
                  ) : (
                    <span className="text-theme-muted">
                      新增一筆喝奶紀錄後，系統將自動依此間隔推算下一餐時間。
                    </span>
                  )}
                </div>
              </div>

              <div className="rounded-2xl bg-theme-card border border-theme-border p-4 space-y-2.5">
                <div className="text-xs font-bold text-theme-text">下一餐快到時的提醒時機</div>
                <div className="space-y-1.5">
                  {TIMING_OPTIONS.map((opt) => {
                    const selected = timingKey === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setTimingKey(opt.key)}
                        className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors ${
                          selected
                            ? opt.key === 'off'
                              ? 'bg-[#64746B]/12 border-[#64746B]/50 text-theme-text'
                              : 'bg-theme-accent/15 border-theme-accent text-theme-text'
                            : 'bg-theme-bg border-theme-border text-theme-text'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold">{opt.label}</div>
                          <div className="text-[11px] text-theme-muted mt-0.5">{opt.desc}</div>
                        </div>
                        <span
                          className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                            selected
                              ? opt.key === 'off'
                                ? 'bg-[#64746B] border-transparent text-white'
                                : 'bg-theme-accent border-transparent text-white'
                              : 'border-[#BFCBC4] dark:border-[#4B544F]'
                          }`}
                        >
                          {selected && <Check className="w-3 h-3" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* TAB 2: DAILY SUPPLEMENT SMART REMINDERS */}
          {activeTab === 'supplement' && (
            <>
              <div className="rounded-2xl bg-theme-accent/10 border border-theme-accent/30 p-3.5 flex items-start gap-2.5 text-xs text-theme-accent-strong leading-relaxed">
                <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-theme-accent" />
                <span>
                  <strong>智慧防打擾通知：</strong>
                  系統會在指定時間檢查今日打卡狀態，僅在今日「尚未勾選完成」時發送提醒；若您已提前完成打卡，將自動略過該次通知。
                </span>
              </div>

              <div className="space-y-3">
                {configuredSupplements.map((suppName) => {
                  const item = suppReminders[suppName] || { enabled: false, timeHHMM: '10:00' };
                  const statusObj = todaySupplementStatus.find((s) => s.name === suppName);
                  const doneToday = Boolean(statusObj?.done);

                  return (
                    <div
                      key={suppName}
                      className="rounded-2xl bg-theme-card border border-theme-border p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-theme-text truncate">
                            {suppName}
                          </div>
                          <div className="mt-1 flex items-center gap-1.5 text-[11px]">
                            {doneToday ? (
                              <span className="inline-flex items-center gap-1 text-theme-accent-strong font-medium">
                                <CheckCircle2 className="w-3.5 h-3.5 text-theme-accent" />
                                <span>今日已完成打卡・到點將自動略過</span>
                              </span>
                            ) : (
                              <span className="text-theme-muted">
                                今日尚未打卡{item.enabled ? `・預計 ${item.timeHHMM} 檢查提醒` : ''}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Toggle Switch */}
                        <button
                          type="button"
                          role="switch"
                          aria-checked={item.enabled}
                          aria-label={`切換 ${suppName} 提醒`}
                          onClick={() => toggleSuppReminder(suppName)}
                          className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                            item.enabled ? 'bg-theme-accent' : 'bg-[#CBD5CE] dark:bg-[#3F4B46]'
                          }`}
                        >
                          <span
                            className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                              item.enabled ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>

                      {item.enabled && (
                        <div className="pt-2.5 border-t border-theme-border space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-theme-muted">
                              每日提醒時間
                            </span>
                            <input
                              type="time"
                              value={item.timeHHMM}
                              onChange={(e) => updateSuppTime(suppName, e.target.value)}
                              aria-label={`${suppName} 每日提醒時間`}
                              className="min-h-[40px] px-3 rounded-xl bg-theme-bg border border-theme-border text-sm font-bold font-num text-theme-text"
                            />
                          </div>

                          <div className="grid grid-cols-4 gap-1.5">
                            {SUPP_QUICK_TIMES.map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => updateSuppTime(suppName, preset)}
                                className={`min-h-[34px] rounded-xl text-xs font-num font-semibold border transition-colors ${
                                  item.timeHHMM === preset
                                    ? 'bg-theme-accent text-white border-transparent'
                                    : 'bg-theme-bg border-theme-border text-theme-muted'
                                }`}
                              >
                                {preset}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="text-[11px] text-theme-muted px-1 leading-relaxed">
                想新增或修改每日保健品項目？可點上方寶寶姓名旁的編輯鈕，用逗號分隔新增（例如：寶乖亞 D3 益生菌, 藻油 DHA）。
              </div>
            </>
          )}

          {/* TAB 3: TEMPERATURE MEASUREMENT REMINDERS */}
          {activeTab === 'temp' && (
            <>
              <div className="rounded-2xl bg-theme-card border border-theme-border p-4 space-y-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-theme-text">體溫測量提醒</div>
                    <div className="text-[11px] text-theme-muted mt-0.5">
                      預設關閉；平時早晚紀錄或打完疫苗 48 小時可開啟追蹤
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={tempEnabled}
                    aria-label="開啟或關閉體溫測量提醒"
                    onClick={handleToggleTempEnabled}
                    className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                      tempEnabled ? 'bg-[#D68C7C]' : 'bg-[#CBD5CE] dark:bg-[#3F4B46]'
                    }`}
                  >
                    <span
                      className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                        tempEnabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {tempEnabled && (
                  <div className="pt-3 border-t border-theme-border space-y-3">
                    <div className="text-xs font-bold text-theme-text">選擇提醒模式</div>
                    <div className="grid grid-cols-1 gap-2">
                      <button
                        type="button"
                        onClick={() => handleSelectTempMode('daily')}
                        className={`w-full px-3.5 py-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors ${
                          tempMode === 'daily'
                            ? 'bg-[#D68C7C]/14 border-[#D68C7C] text-theme-text'
                            : 'bg-theme-bg border-theme-border text-theme-text'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold">每日固定時段（1–2 個時間）</div>
                          <div className="text-[11px] text-theme-muted mt-0.5">
                            例行早晚確認寶寶體溫，如 09:00 與 19:00
                          </div>
                        </div>
                        <span
                          className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                            tempMode === 'daily'
                              ? 'bg-[#D68C7C] border-transparent text-white'
                              : 'border-[#BFCBC4] dark:border-[#4B544F]'
                          }`}
                        >
                          {tempMode === 'daily' && <Check className="w-3 h-3" />}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSelectTempMode('vaccine_4h')}
                        className={`w-full px-3.5 py-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors ${
                          tempMode === 'vaccine_4h'
                            ? 'bg-[#D68C7C]/14 border-[#D68C7C] text-theme-text'
                            : 'bg-theme-bg border-theme-border text-theme-text'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold">
                            疫苗後加強追蹤（每 4 小時提醒一次）
                          </div>
                          <div className="text-[11px] text-theme-muted mt-0.5">
                            接種疫苗後 48 小時發燒觀察期專用，滿 48 小時自動結束
                          </div>
                        </div>
                        <span
                          className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                            tempMode === 'vaccine_4h'
                              ? 'bg-[#D68C7C] border-transparent text-white'
                              : 'border-[#BFCBC4] dark:border-[#4B544F]'
                          }`}
                        >
                          {tempMode === 'vaccine_4h' && <Check className="w-3 h-3" />}
                        </span>
                      </button>
                    </div>

                    {tempMode === 'daily' ? (
                      <div className="rounded-xl bg-theme-bg border border-theme-border p-3 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-theme-text">
                            每日量測提醒時間
                          </span>
                          {tempTimes.length < 2 && (
                            <button
                              type="button"
                              onClick={handleAddSecondTempSlot}
                              className="text-xs font-semibold text-theme-accent-strong flex items-center gap-1"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>新增第 2 時段</span>
                            </button>
                          )}
                        </div>

                        <div className="space-y-2">
                          {tempTimes.map((t, idx) => (
                            <div key={idx} className="flex items-center justify-between gap-2">
                              <span className="text-xs text-theme-muted">
                                第 {idx + 1} 次量測
                              </span>
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="time"
                                  value={t}
                                  onChange={(e) => handleUpdateTempTime(idx, e.target.value)}
                                  aria-label={`第 ${idx + 1} 次體溫提醒時間`}
                                  className="min-h-[40px] px-3 rounded-xl bg-theme-card border border-theme-border text-sm font-bold font-num text-theme-text"
                                />
                                {idx === 1 && (
                                  <button
                                    type="button"
                                    onClick={handleRemoveSecondTempSlot}
                                    aria-label="移除第 2 時段"
                                    className="w-9 h-9 rounded-xl bg-theme-card border border-theme-border flex items-center justify-center text-theme-muted"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-xl bg-[#D68C7C]/10 border border-[#D68C7C]/35 p-3.5 space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#9E4634] dark:text-[#F0B0A2]">
                            48 小時發燒加強觀察
                          </span>
                          <span className="font-num font-semibold text-[#9E4634] dark:text-[#F0B0A2]">
                            {vaccinePreview.expired
                              ? '已滿 48 小時'
                              : `剩餘約 ${vaccinePreview.remainHours} 小時`}
                          </span>
                        </div>
                        <p className="text-theme-muted leading-relaxed">
                          {vaccinePreview.anchoredByTemp && lastTempIso
                            ? `依最近一次體溫紀錄（${formatTimeHM(lastTempIso)}）推算，下次預計 ${vaccinePreview.nextTimeLabel} 提醒量測。`
                            : `下次預計約 ${vaccinePreview.nextTimeLabel} 提醒量測；每次記錄新體溫後會自動順延 4 小時。`}
                        </p>
                        <button
                          type="button"
                          onClick={() => setVaccineStartedAt(new Date().toISOString())}
                          className="text-[11px] font-semibold text-[#9E4634] dark:text-[#F0B0A2] underline underline-offset-2"
                        >
                          從現在重新起算 48 小時追蹤期
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}

          {/* SHARED: Browser Notification Permission Status Bar */}
          <div className="rounded-2xl bg-theme-card border border-theme-border p-3.5 flex items-center justify-between gap-2.5">
            <div className="flex items-start gap-2 min-w-0">
              {notifPerm === 'granted' ? (
                <ShieldCheck className="w-4 h-4 text-theme-accent shrink-0 mt-0.5" />
              ) : (
                <ShieldAlert className="w-4 h-4 text-[#C88449] dark:text-[#E3AF80] shrink-0 mt-0.5" />
              )}
              <div className="text-xs min-w-0">
                <div className="font-bold text-theme-text">
                  {notifPerm === 'granted'
                    ? '瀏覽器系統通知已授權'
                    : notifPerm === 'denied'
                      ? '瀏覽器通知目前已被封鎖'
                      : notifPerm === 'default'
                        ? '尚未開啟瀏覽器通知權限'
                        : '此瀏覽器改用 App 內提醒條'}
                </div>
                <div className="text-[11px] text-theme-muted mt-0.5 leading-snug">
                  {notifPerm === 'granted'
                    ? '到點將自動推播系統橫幅、輕柔提示音與首頁提醒條'
                    : notifPerm === 'denied'
                      ? '可至瀏覽器網址列鎖頭設定開啟，App 內仍會正常顯示醒目提醒條與提示音'
                      : notifPerm === 'default'
                        ? '點擊右側開啟權限，即可接收桌面與鎖定畫面通知'
                        : '打開網頁時仍會顯示首頁醒目提醒條與輕柔提示音'}
                </div>
              </div>
            </div>

            {notifPerm === 'default' && (
              <button
                type="button"
                onClick={() => void handleRequestPermission()}
                className="min-h-[34px] px-3 rounded-xl bg-theme-accent text-white text-xs font-bold whitespace-nowrap shrink-0 active:scale-95 transition-transform"
              >
                開啟權限
              </button>
            )}
          </div>

          {/* SHARED: iPhone PWA Tip Box */}
          <div className="rounded-2xl bg-[#E09F67]/12 dark:bg-[#C68652]/16 border border-[#E09F67]/35 p-3.5 flex items-start gap-2.5 text-xs text-[#7E4C20] dark:text-[#ECC49D] leading-relaxed">
            <Smartphone className="w-4 h-4 shrink-0 mt-0.5 text-[#C88449] dark:text-[#E3AF80]" />
            <span>
              iPhone 小提醒：將本網頁「加到主畫面」變成桌面 App（iOS 16.4+）即可接收系統橫幅通知；在一般瀏覽器內打開時也會顯示首頁醒目提醒條與輕柔提示音！
            </span>
          </div>

          {testFeedback && (
            <div className="rounded-xl bg-theme-accent/14 border border-theme-accent/35 px-3.5 py-2.5 text-xs font-medium text-theme-accent-strong">
              {testFeedback}
            </div>
          )}

          {/* Footer Actions: Test Effect + Save */}
          <div className="pt-1 pb-safe flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleTestEffect()}
              className="min-h-[50px] px-4 rounded-2xl bg-theme-card border border-theme-border text-theme-text text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition-transform"
            >
              <Music2 className="w-4 h-4 text-[#E09F67]" />
              <span>測試提醒效果</span>
            </button>

            <button
              type="button"
              onClick={() => void handleSave()}
              className="flex-1 min-h-[50px] px-4 rounded-2xl bg-theme-accent text-white text-sm font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
            >
              <Check className="w-4 h-4" />
              <span>儲存提醒設定</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
