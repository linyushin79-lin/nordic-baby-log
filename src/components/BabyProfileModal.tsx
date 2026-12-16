import React, { useEffect, useRef, useState } from 'react';
import { Bell, Camera, Clock, Minus, Pill, Plus, Trash2, X } from 'lucide-react';
import { useSwipeToDismiss } from '../hooks/useSwipeToDismiss';
import {
  BabyGender,
  BabyProfile,
  FeedingIntervalHours,
  FeedPrepReminderMinutes,
} from '../types/baby';
import {
  calculateBabyAge,
  parseSupplementsInput,
  toLocalDateKey,
} from '../utils/formatters';
import {
  compressAvatarToSquareBase64,
  handleDriveImageError,
  resolveImageUrl,
} from '../utils/imageCompress';

interface BabyProfileModalProps {
  open: boolean;
  editingBaby: BabyProfile | null; // null = creating a new baby
  canDelete: boolean;
  onClose: () => void;
  onSave: (baby: BabyProfile) => void;
  onDelete: (babyId: string) => void;
}

const INTERVAL_PRESETS: FeedingIntervalHours[] = [2.5, 3, 3.5, 4];
const PREP_REMINDER_OPTIONS: Array<{ mins: FeedPrepReminderMinutes; label: string }> = [
  { mins: 0, label: '準點提醒' },
  { mins: 10, label: '提前 10 分鐘' },
  { mins: 15, label: '提前 15 分鐘' },
  { mins: 20, label: '提前 20 分鐘' },
];

export const BabyProfileModal: React.FC<BabyProfileModalProps> = ({
  open,
  editingBaby,
  canDelete,
  onClose,
  onSave,
  onDelete,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const wasOpenRef = useRef(false);
  const editingBabyRef = useRef(editingBaby);
  editingBabyRef.current = editingBaby;

  const [name, setName] = useState('');
  const [gender, setGender] = useState<BabyGender>('boy');
  const [birthDate, setBirthDate] = useState(() => toLocalDateKey(new Date()));
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | undefined>(undefined);
  const [feedingIntervalStr, setFeedingIntervalStr] = useState<string>('3');
  const [feedPrepReminderMinutes, setFeedPrepReminderMinutes] =
    useState<FeedPrepReminderMinutes>(10);
  const [supplementsRaw, setSupplementsRaw] = useState('寶乖亞 D3 益生菌');
  const [dailyMilkTargetStr, setDailyMilkTargetStr] = useState<string>('780');
  const [compressing, setCompressing] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const sanitizeDecimalInput = (raw: string): string => {
    const cleaned = raw.replace(/[^0-9.]/g, '');
    const parts = cleaned.split('.');
    return parts.length <= 2 ? cleaned : `${parts[0]}.${parts.slice(1).join('')}`;
  };

  const resolveFeedingInterval = (rawStr: string, fallback = 3): FeedingIntervalHours => {
    const parsed = Number(rawStr);
    if (!rawStr.trim() || Number.isNaN(parsed)) return fallback;
    const rounded = Math.round(parsed * 2) / 2;
    return Math.min(8, Math.max(1.5, rounded));
  };

  const resolveDailyMilkTarget = (rawStr: string, fallback = 750): number => {
    const parsed = Number(rawStr);
    if (!rawStr.trim() || Number.isNaN(parsed)) return fallback;
    return Math.max(100, Math.min(2000, Math.round(parsed)));
  };

  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;

    const currentBaby = editingBabyRef.current;
    setConfirmDelete(false);
    setAvatarError(null);
    if (currentBaby) {
      setName(currentBaby.name);
      setGender(currentBaby.gender);
      setBirthDate(currentBaby.birthDate);
      setAvatarDataUrl(currentBaby.avatarDataUrl);
      setFeedingIntervalStr(String(currentBaby.feedingIntervalHours || 3));
      setFeedPrepReminderMinutes(
        currentBaby.feedPrepReminderMinutes !== undefined
          ? currentBaby.feedPrepReminderMinutes
          : 10
      );
      setSupplementsRaw((currentBaby.dailySupplements || ['寶乖亞 D3 益生菌']).join(', '));
      setDailyMilkTargetStr(String(currentBaby.dailyMilkTargetMl || 780));
    } else {
      setName('');
      setGender('girl');
      setBirthDate(toLocalDateKey(new Date()));
      setAvatarDataUrl(undefined);
      setFeedingIntervalStr('3');
      setFeedPrepReminderMinutes(10);
      setSupplementsRaw('寶乖亞 D3 益生菌');
      setDailyMilkTargetStr('720');
    }
  }, [open]);

  const swipe = useSwipeToDismiss({ open, onClose });

  if (!open) return null;

  const currentFeedingInterval = resolveFeedingInterval(
    feedingIntervalStr,
    editingBaby?.feedingIntervalHours || 3
  );
  const agePreview = calculateBabyAge(birthDate);
  const parsedSupplements = parseSupplementsInput(supplementsRaw);

  const handleAvatarSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressing(true);
    setAvatarError(null);
    try {
      const squareBase64 = await compressAvatarToSquareBase64(file, 160, 0.75);
      setAvatarDataUrl(squareBase64);
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : '大頭照壓縮失敗，請重試');
    } finally {
      setCompressing(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim() || '小寶貝';
    const validatedInterval = resolveFeedingInterval(
      feedingIntervalStr,
      editingBaby?.feedingIntervalHours || 3
    );
    const validatedMilkTarget = resolveDailyMilkTarget(
      dailyMilkTargetStr,
      editingBaby?.dailyMilkTargetMl || 750
    );
    const baby: BabyProfile = {
      id: editingBaby?.id || `baby-${Date.now()}`,
      name: cleanName,
      gender,
      birthDate,
      avatarDataUrl,
      feedingIntervalHours: validatedInterval,
      feedReminderEnabled: editingBaby?.feedReminderEnabled,
      feedPrepReminderMinutes,
      dailySupplements: parsedSupplements.length > 0 ? parsedSupplements : ['寶乖亞 D3 益生菌'],
      supplementReminders: editingBaby?.supplementReminders,
      tempReminder: editingBaby?.tempReminder,
      dailyMilkTargetMl: validatedMilkTarget,
    };
    onSave(baby);
    onClose();
  };

  const adjustInterval = (delta: number) => {
    const base = resolveFeedingInterval(feedingIntervalStr, 3);
    const next = Math.min(8, Math.max(1.5, Math.round((base + delta) * 2) / 2));
    setFeedingIntervalStr(String(next));
  };

  const initial = (name || '寶').trim().slice(0, 1);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs"
      style={swipe.backdropStyle}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={editingBaby ? '編輯寶寶資料' : '新增寶寶檔案'}
        className="w-full max-w-md max-h-[92vh] flex flex-col rounded-t-3xl bg-theme-bg dark:bg-theme-card border-t border-x border-theme-border shadow-2xl overflow-hidden"
        style={swipe.sheetStyle}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          {...swipe.headerTouchHandlers}
          className="pt-3 pb-1.5 flex justify-center shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
        >
          <div className="w-10 h-1.5 rounded-full bg-[#CBD5CE] dark:bg-[#49514C]" />
        </div>

        <div
          {...swipe.headerTouchHandlers}
          className="px-5 py-2.5 flex items-center justify-between border-b border-theme-border shrink-0 touch-none select-none"
        >
          <h2 className="text-base font-bold text-theme-text">
            {editingBaby ? '編輯寶寶資料' : '新增寶寶檔案'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉"
            className="w-10 h-10 rounded-full flex items-center justify-center text-theme-muted"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          ref={swipe.scrollContainerRef}
          {...swipe.contentTouchHandlers}
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-5 py-4 space-y-4"
        >
          {/* Avatar Upload & Auto Center-Crop */}
          <div className="flex flex-col items-center gap-2.5 py-1">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarSelected}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="relative group focus-visible:outline-none"
            >
              {resolveImageUrl(avatarDataUrl) ? (
                <img
                  src={resolveImageUrl(avatarDataUrl)}
                  alt="寶寶大頭貼"
                  referrerPolicy="no-referrer"
                  onError={handleDriveImageError}
                  className="w-22 h-22 rounded-full object-cover border-2 border-[#6B9080] shadow-sm"
                />
              ) : (
                <div
                  className={`w-22 h-22 rounded-full flex items-center justify-center text-2xl font-bold border-2 border-dashed border-theme-border ${
                    gender === 'girl'
                      ? 'bg-[#D68C7C]/16 text-[#B45E4C] dark:text-[#EDB2A4]'
                      : 'bg-[#6B9080]/16 text-theme-accent-strong'
                  }`}
                >
                  {initial}
                </div>
              )}
              <span className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-[#6B9080] text-white flex items-center justify-center shadow-md border-2 border-theme-bg dark:border-theme-card">
                <Camera className="w-4 h-4" />
              </span>
            </button>

            <div className="flex items-center gap-3 text-xs">
              <button
                type="button"
                disabled={compressing}
                onClick={() => fileRef.current?.click()}
                className="font-semibold text-theme-accent-strong hover:underline"
              >
                {compressing ? '裁切壓縮中...' : '上傳寶寶專屬大頭貼'}
              </button>
              {avatarDataUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setAvatarDataUrl(undefined);
                    setAvatarError(null);
                  }}
                  className="text-[#9BA7A0] hover:text-[#D68C7C]"
                >
                  移除頭像
                </button>
              )}
            </div>
            {avatarError && (
              <p className="text-[11px] text-[#B85745] dark:text-[#F0A595] font-medium">
                {avatarError}
              </p>
            )}
          </div>

          {/* Name & Gender */}
          <div className="rounded-2xl bg-theme-card border border-theme-border p-4 space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-theme-muted mb-1.5">
                寶寶小名
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="例如：小栗子、二寶小核桃"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-theme-bg border border-theme-border text-sm font-medium text-theme-text"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-theme-muted mb-1.5">
                  寶寶性別（連動 WHO）
                </label>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-theme-soft">
                  {(
                    [
                      { key: 'boy', label: '男寶' },
                      { key: 'girl', label: '女寶' },
                    ] as const
                  ).map((g) => (
                    <button
                      key={g.key}
                      type="button"
                      onClick={() => setGender(g.key)}
                      className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
                        gender === g.key
                          ? 'bg-theme-card text-theme-text shadow-xs'
                          : 'text-theme-muted'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-theme-muted mb-1.5">
                  出生日期
                </label>
                <input
                  type="date"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  required
                  className="w-full min-h-[46px] px-3 rounded-xl bg-theme-bg border border-theme-border text-sm font-num"
                />
              </div>
            </div>

            <div className="text-xs font-num text-theme-accent flex items-center justify-between pt-0.5">
              <span>自動換算月齡與天數</span>
              <span className="font-semibold">
                {agePreview.ageLabel !== agePreview.daysLabel
                  ? `${agePreview.ageLabel} · ${agePreview.daysLabel}`
                  : agePreview.daysLabel}
              </span>
            </div>
          </div>

          {/* Feeding Interval (Presets + Custom Stepper) & Prep Reminder & Daily Milk Target */}
          <div className="rounded-2xl bg-theme-card border border-theme-border p-4 space-y-4">
            <div className="space-y-2.5">
              <label className="flex items-center gap-1.5 text-xs font-medium text-theme-muted">
                <Clock className="w-3.5 h-3.5 text-[#E09F67]" />
                <span>習慣喝奶間隔（預估下一餐時間）</span>
              </label>

              {/* Quick Preset Buttons */}
              <div className="grid grid-cols-4 gap-1.5">
                {INTERVAL_PRESETS.map((hrs) => (
                  <button
                    key={hrs}
                    type="button"
                    onClick={() => setFeedingIntervalStr(String(hrs))}
                    className={`min-h-[42px] rounded-xl text-xs font-num font-semibold border transition-colors ${
                      feedingIntervalStr.trim() !== '' && currentFeedingInterval === hrs
                        ? 'bg-[#E09F67] dark:bg-[#C68652] text-white border-transparent'
                        : 'bg-theme-bg border-theme-border'
                    }`}
                  >
                    {hrs}h
                  </button>
                ))}
              </div>

              {/* Custom Interval Fine-Tuning Control (+/- 0.5h or direct input, 1.5h - 8h) */}
              <div className="rounded-xl bg-theme-bg border border-theme-border px-3 py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-theme-text">
                    自訂間隔
                  </div>
                  <div className="text-[10px] text-theme-muted">
                    可微調或直接輸入（1.5h – 8h）
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => adjustInterval(-0.5)}
                    disabled={currentFeedingInterval <= 1.5}
                    aria-label="減少 0.5 小時"
                    className="w-9 h-9 rounded-xl bg-theme-card border border-theme-border flex items-center justify-center text-theme-text active:scale-95 transition-transform disabled:opacity-40"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <div className="flex items-center gap-1 px-2 py-1 rounded-xl bg-theme-card border border-theme-border focus-within:ring-2 focus-within:ring-[#E09F67]">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={feedingIntervalStr}
                      onChange={(e) => setFeedingIntervalStr(sanitizeDecimalInput(e.target.value))}
                      onBlur={() =>
                        setFeedingIntervalStr(
                          String(
                            resolveFeedingInterval(
                              feedingIntervalStr,
                              editingBaby?.feedingIntervalHours || 3
                            )
                          )
                        )
                      }
                      aria-label="自訂喝奶間隔小時"
                      placeholder="3"
                      className="w-9 text-center font-num text-sm font-bold text-[#C88449] dark:text-[#E3AF80] bg-transparent focus:outline-none"
                    />
                    <span className="text-xs font-semibold text-theme-muted">小時</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => adjustInterval(0.5)}
                    disabled={currentFeedingInterval >= 8}
                    aria-label="增加 0.5 小時"
                    className="w-9 h-9 rounded-xl bg-theme-card border border-theme-border flex items-center justify-center text-theme-text active:scale-95 transition-transform disabled:opacity-40"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Prep Milk Reminder Lead Time */}
            <div className="space-y-2 pt-2 border-t border-theme-border">
              <label className="flex items-center gap-1.5 text-xs font-medium text-theme-muted">
                <Bell className="w-3.5 h-3.5 text-[#6B9080]" />
                <span>提前泡奶提醒（預留溫奶／泡奶時間）</span>
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {PREP_REMINDER_OPTIONS.map((opt) => (
                  <button
                    key={opt.mins}
                    type="button"
                    onClick={() => setFeedPrepReminderMinutes(opt.mins)}
                    className={`min-h-[40px] px-2.5 rounded-xl text-xs font-semibold border transition-colors ${
                      feedPrepReminderMinutes === opt.mins
                        ? 'bg-theme-accent text-white border-transparent'
                        : 'bg-theme-bg border-theme-border text-theme-text'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-theme-border">
              <label className="block text-xs font-medium text-theme-muted mb-1.5">
                每日目標奶量 (ml)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={dailyMilkTargetStr}
                onChange={(e) => setDailyMilkTargetStr(e.target.value.replace(/\D/g, ''))}
                onBlur={() =>
                  setDailyMilkTargetStr(
                    String(
                      resolveDailyMilkTarget(
                        dailyMilkTargetStr,
                        editingBaby?.dailyMilkTargetMl || 750
                      )
                    )
                  )
                }
                placeholder="例如 750"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-theme-bg border border-theme-border text-sm font-num"
              />
            </div>
          </div>

          {/* Daily Fixed Supplements (comma separated) */}
          <div className="rounded-2xl bg-theme-card border border-theme-border p-4 space-y-2.5">
            <label className="flex items-center gap-1.5 text-xs font-medium text-theme-muted">
              <Pill className="w-3.5 h-3.5 text-[#6B9080]" />
              <span>每日固定打卡保健品（用逗號分隔）</span>
            </label>
            <input
              type="text"
              value={supplementsRaw}
              onChange={(e) => setSupplementsRaw(e.target.value)}
              placeholder="例如：寶乖亞 D3 益生菌, 藻油 DHA"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-theme-bg border border-theme-border text-sm"
            />
            {parsedSupplements.length > 0 && (
              <div className="text-[11px] text-theme-muted">
                首頁每日打卡清單（共 {parsedSupplements.length} 項）：
                <span className="text-theme-accent-strong font-medium ml-1">
                  {parsedSupplements.join(' · ')}
                </span>
              </div>
            )}
          </div>

          {/* Footer Save & Optional Delete */}
          <div className="pt-1 pb-safe space-y-2.5">
            <div className="flex items-center gap-2.5">
              {editingBaby && canDelete && !confirmDelete && (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="min-h-[50px] px-4 rounded-2xl bg-[#D68C7C]/15 text-[#B85745] dark:text-[#F0A595] text-sm font-semibold flex items-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>刪除</span>
                </button>
              )}
              <button
                type="submit"
                className="flex-1 min-h-[50px] rounded-2xl bg-theme-accent text-white text-base font-semibold active:scale-[0.98] transition-transform"
              >
                {editingBaby ? '儲存寶寶資料' : '建立寶寶檔案'}
              </button>
            </div>

            {editingBaby && canDelete && confirmDelete && (
              <div className="p-3 rounded-xl bg-[#D68C7C]/15 border border-[#D68C7C]/40 flex items-center justify-between gap-2 text-xs">
                <span className="text-[#9E4634] dark:text-[#F0B0A2] font-medium">
                  確定移除「{editingBaby.name}」檔案？
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2.5 py-1.5 rounded-lg bg-theme-card/90 font-semibold"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(editingBaby.id);
                      onClose();
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-[#D68C7C] text-white font-semibold"
                  >
                    確認移除
                  </button>
                </div>
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
