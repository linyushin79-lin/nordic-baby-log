import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarCheck,
  CalendarDays,
  CalendarPlus,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  HeartPulse,
  Pencil,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Syringe,
  Trash2,
  X,
} from 'lucide-react';
import {
  ComputedCustomWellBabyItem,
  ComputedPublicWellBabyItem,
  ComputedWellBabyItem,
  CUSTOM_WELL_BABY_CATEGORIES,
  computeWellBabySchedule,
  downloadWellBabyIcs,
} from '../data/wellBabySchedule';
import { useSwipeToDismiss } from '../hooks/useSwipeToDismiss';
import {
  BabyProfile,
  CustomWellBabyCategory,
  CustomWellBabyItem,
  VaccineChecklistEntry,
  VaccineChecklistMap,
} from '../types/baby';
import { toLocalDateKey } from '../utils/formatters';

interface WellBabyScheduleCardProps {
  profile: BabyProfile;
  caregiver: string;
  checklist: VaccineChecklistMap;
  customSchedules: CustomWellBabyItem[];
  isViewer?: boolean;
  onSaveCheckIn: (milestoneId: string, entry: VaccineChecklistEntry) => void;
  onUpsertCustomSchedule: (item: CustomWellBabyItem) => void;
  onDeleteCustomSchedule: (id: string) => void;
  onCalendarDownloaded?: (itemTitle: string) => void;
  onEditingChange?: (isEditing: boolean) => void;
}

function getCategoryStyle(category: CustomWellBabyCategory): {
  badgeClass: string;
  icon: React.ReactNode;
} {
  if (category === 'self_paid_vaccine') {
    return {
      badgeClass:
        'bg-[#D68C7C]/15 text-[#B05744] dark:bg-[#D99586]/20 dark:text-[#F3B3A5] border-[#D68C7C]/35',
      icon: <Syringe className="w-3 h-3 shrink-0" />,
    };
  }
  if (category === 'clinic_followup') {
    return {
      badgeClass:
        'bg-theme-accent/15 text-theme-accent-strong border-theme-accent/35',
      icon: <Stethoscope className="w-3 h-3 shrink-0" />,
    };
  }
  return {
    badgeClass:
      'bg-[#D4A359]/16 text-[#94641E] dark:bg-[#D8AD6B]/20 dark:text-[#F1CE94] border-[#D4A359]/35',
    icon: <ClipboardCheck className="w-3 h-3 shrink-0" />,
  };
}

function formatCountdownSentence(item: ComputedWellBabyItem): {
  headline: string;
  subline: string;
  tone: 'overdue' | 'due_soon' | 'upcoming';
} {
  const dateKindLabel = item.hasCustomScheduledDate ? '預約日期' : '建議日期';
  const subline = item.isCustom
    ? `${item.categoryLabel}${item.note ? ` · ${item.note}` : ''}`
    : `${item.primaryLabel}：${item.primaryItems}${
        item.scheduledNote ? `（${item.scheduledNote}）` : ''
      }`;

  if (item.diffDays < 0) {
    const overdueDays = Math.abs(item.diffDays);
    return {
      headline: `${item.shortTitle}（${item.effectiveDateSlash}）已過${dateKindLabel} ${overdueDays} 天`,
      subline,
      tone: 'overdue',
    };
  }
  if (item.diffDays === 0) {
    return {
      headline: `今天就是 ${item.shortTitle}（${item.effectiveDateSlash}）${dateKindLabel}！`,
      subline,
      tone: 'due_soon',
    };
  }
  if (item.diffDays <= 14) {
    return {
      headline: `距離 ${item.shortTitle}（${item.effectiveDateSlash}）還有 ${item.diffDays} 天`,
      subline,
      tone: 'due_soon',
    };
  }
  return {
    headline: `距離 ${item.shortTitle}（${item.effectiveDateSlash}）還有 ${item.diffDays} 天`,
    subline,
    tone: 'upcoming',
  };
}

export const WellBabyScheduleCard: React.FC<WellBabyScheduleCardProps> = ({
  profile,
  caregiver,
  checklist,
  customSchedules,
  isViewer = false,
  onSaveCheckIn,
  onUpsertCustomSchedule,
  onDeleteCustomSchedule,
  onCalendarDownloaded,
  onEditingChange,
}) => {
  const schedule = useMemo(
    () => computeWellBabySchedule(profile.birthDate, checklist, customSchedules),
    [profile.birthDate, checklist, customSchedules]
  );

  // 1. Check-in modal state (works for both public milestones and custom schedules)
  const [checkInItem, setCheckInItem] = useState<ComputedWellBabyItem | null>(null);
  const [checkInDate, setCheckInDate] = useState<string>(() => toLocalDateKey(new Date()));
  const [checkInNote, setCheckInNote] = useState<string>('');

  // 2. Public milestone appointment date/note editor sheet
  const [apptItem, setApptItem] = useState<ComputedPublicWellBabyItem | null>(null);
  const [apptDate, setApptDate] = useState<string>('');
  const [apptNote, setApptNote] = useState<string>('');

  // 3. Add / Edit custom clinic or self-paid vaccine sheet
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [editingCustom, setEditingCustom] = useState<ComputedCustomWellBabyItem | null>(null);
  const [customCategory, setCustomCategory] =
    useState<CustomWellBabyCategory>('self_paid_vaccine');
  const [customTitle, setCustomTitle] = useState('');
  const [customDate, setCustomDate] = useState(() => toLocalDateKey(new Date()));
  const [customNote, setCustomNote] = useState('');

  // 4. Delete confirmation modal for custom schedules
  const [deleteTarget, setDeleteTarget] = useState<ComputedCustomWellBabyItem | null>(null);

  const isAnyModalOpen =
    checkInItem !== null ||
    apptItem !== null ||
    customModalOpen ||
    deleteTarget !== null;

  useEffect(() => {
    onEditingChange?.(isAnyModalOpen);
  }, [isAnyModalOpen, onEditingChange]);

  useEffect(() => {
    if (!isAnyModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (deleteTarget) {
        setDeleteTarget(null);
      } else if (checkInItem) {
        setCheckInItem(null);
      } else if (apptItem) {
        setApptItem(null);
      } else if (customModalOpen) {
        setCustomModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAnyModalOpen, deleteTarget, checkInItem, apptItem, customModalOpen]);

  const apptSwipe = useSwipeToDismiss({
    open: apptItem !== null,
    onClose: () => setApptItem(null),
  });

  const customSwipe = useSwipeToDismiss({
    open: customModalOpen,
    onClose: () => setCustomModalOpen(false),
  });

  // --- Handlers: Check-In ---
  const openCheckInModal = (item: ComputedWellBabyItem) => {
    if (isViewer) return;
    setCheckInItem(item);
    if (item.isCustom) {
      setCheckInDate(item.completedDate || item.scheduledDate || toLocalDateKey(new Date()));
      setCheckInNote(item.completedNote ?? item.note ?? '');
    } else {
      setCheckInDate(
        item.checkEntry?.completedDate || item.scheduledDate || toLocalDateKey(new Date())
      );
      setCheckInNote(item.checkEntry?.note ?? item.scheduledNote ?? '');
    }
  };

  const handleConfirmCheckIn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkInItem) return;
    const doneDate = checkInDate || toLocalDateKey(new Date());
    const trimmedNote = checkInNote.trim() || undefined;

    if (checkInItem.isCustom) {
      onUpsertCustomSchedule({
        ...checkInItem.customItem,
        completed: true,
        completedDate: doneDate,
        completedNote: trimmedNote,
        updatedBy: caregiver,
        updatedAt: new Date().toISOString(),
      });
    } else {
      onSaveCheckIn(checkInItem.id, {
        ...checkInItem.checkEntry,
        completed: true,
        completedDate: doneDate,
        scheduledDate: checkInItem.scheduledDate,
        scheduledNote: checkInItem.scheduledNote,
        note: trimmedNote,
        updatedBy: caregiver,
        updatedAt: new Date().toISOString(),
      });
    }
    setCheckInItem(null);
  };

  const handleUncheck = () => {
    if (!checkInItem) return;
    if (checkInItem.isCustom) {
      onUpsertCustomSchedule({
        ...checkInItem.customItem,
        completed: false,
        completedDate: undefined,
        completedNote: undefined,
        updatedBy: caregiver,
        updatedAt: new Date().toISOString(),
      });
    } else {
      onSaveCheckIn(checkInItem.id, {
        ...checkInItem.checkEntry,
        completed: false,
        completedDate: undefined,
        note: undefined,
        scheduledDate: checkInItem.scheduledDate,
        scheduledNote: checkInItem.scheduledNote,
        updatedBy: caregiver,
        updatedAt: new Date().toISOString(),
      });
    }
    setCheckInItem(null);
  };

  // --- Handlers: Public Appointment Override ---
  const openAppointmentModal = (item: ComputedPublicWellBabyItem) => {
    if (isViewer) return;
    setApptItem(item);
    setApptDate(item.scheduledDate || item.recommendedDate);
    setApptNote(item.scheduledNote || '');
  };

  const handleSaveAppointment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!apptItem) return;
    const cleanedDate = apptDate.trim() || undefined;
    const cleanedNote = apptNote.trim() || undefined;
    onSaveCheckIn(apptItem.id, {
      ...apptItem.checkEntry,
      completed: Boolean(apptItem.checkEntry?.completed),
      scheduledDate: cleanedDate,
      scheduledNote: cleanedNote,
      updatedBy: caregiver,
      updatedAt: new Date().toISOString(),
    });
    setApptItem(null);
  };

  const handleResetAppointmentToRecommended = () => {
    if (!apptItem) return;
    onSaveCheckIn(apptItem.id, {
      ...apptItem.checkEntry,
      completed: Boolean(apptItem.checkEntry?.completed),
      scheduledDate: undefined,
      scheduledNote: undefined,
      updatedBy: caregiver,
      updatedAt: new Date().toISOString(),
    });
    setApptItem(null);
  };

  // --- Handlers: Add / Edit Custom Schedule ---
  const openCreateCustomModal = () => {
    if (isViewer) return;
    setEditingCustom(null);
    setCustomCategory('self_paid_vaccine');
    setCustomTitle('');
    setCustomDate(toLocalDateKey(new Date()));
    setCustomNote('');
    setCustomModalOpen(true);
  };

  const openEditCustomModal = (item: ComputedCustomWellBabyItem) => {
    if (isViewer) return;
    setEditingCustom(item);
    setCustomCategory(item.customCategory);
    setCustomTitle(item.shortTitle);
    setCustomDate(item.scheduledDate);
    setCustomNote(item.note || '');
    setCustomModalOpen(true);
  };

  const handleSaveCustomSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    const titleTrimmed = customTitle.trim();
    if (!titleTrimmed || !customDate) return;

    const nowIso = new Date().toISOString();
    const payload: CustomWellBabyItem = editingCustom
      ? {
          ...editingCustom.customItem,
          category: customCategory,
          title: titleTrimmed,
          scheduledDate: customDate,
          note: customNote.trim() || undefined,
          updatedBy: caregiver,
          updatedAt: nowIso,
        }
      : {
          id: `wb-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          category: customCategory,
          title: titleTrimmed,
          scheduledDate: customDate,
          note: customNote.trim() || undefined,
          completed: false,
          createdBy: caregiver,
          createdAt: nowIso,
          updatedBy: caregiver,
          updatedAt: nowIso,
        };

    onUpsertCustomSchedule(payload);
    setCustomModalOpen(false);
  };

  const handleConfirmDeleteCustom = () => {
    if (!deleteTarget) return;
    onDeleteCustomSchedule(deleteTarget.id);
    setDeleteTarget(null);
  };

  const handleDownloadIcs = (item: ComputedWellBabyItem) => {
    downloadWellBabyIcs(profile.name, item);
    onCalendarDownloaded?.(item.shortTitle);
  };

  const progressPct =
    schedule.items.length > 0
      ? Math.round((schedule.completedCount / schedule.items.length) * 100)
      : 0;
  const nextBanner = schedule.nextUpcoming
    ? formatCountdownSentence(schedule.nextUpcoming)
    : null;
  const activeCategoryMeta =
    CUSTOM_WELL_BABY_CATEGORIES.find((c) => c.id === customCategory) ||
    CUSTOM_WELL_BABY_CATEGORIES[0];

  return (
    <>
      <section className="rounded-2xl bg-theme-card border border-theme-border p-4 space-y-3.5">
        {/* Card Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-sm font-bold text-theme-text">
              <ShieldCheck className="w-4 h-4 text-theme-accent shrink-0" />
              <span className="leading-snug">
                衛福部 7 次健兒門診＆疫苗排程
              </span>
            </div>
            <div className="text-xs text-theme-muted mt-1 font-num leading-relaxed">
              依 {profile.name} 生日（{schedule.effectiveBirthDate.replace(/-/g, '/')}）自動換算公費時程，可自訂預約日與自費門診
            </div>
          </div>

          <div className="shrink-0 text-right">
            <div className="text-xs font-num font-bold text-theme-accent-strong">
              {schedule.completedCount}/{schedule.items.length}
            </div>
            <div className="text-[10px] text-theme-muted">已完成</div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="h-1.5 w-full rounded-full bg-theme-soft overflow-hidden">
          <div
            className="h-full rounded-full bg-theme-accent transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Prominent Next-Stop Countdown Banner */}
        {nextBanner && schedule.nextUpcoming ? (
          <div
            className={`rounded-2xl p-3.5 border space-y-2.5 ${
              nextBanner.tone === 'overdue'
                ? 'bg-[#D68C7C]/12 dark:bg-[#D99586]/15 border-[#D68C7C]/40'
                : nextBanner.tone === 'due_soon'
                ? 'bg-[#E09F67]/14 dark:bg-[#D89D6A]/18 border-[#E09F67]/45'
                : 'bg-theme-soft border-theme-border'
            }`}
          >
            <div className="flex items-start gap-2.5">
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                  nextBanner.tone === 'overdue'
                    ? 'bg-[#D68C7C]/20 text-[#B85A47] dark:text-[#F0AFA0]'
                    : nextBanner.tone === 'due_soon'
                    ? 'bg-[#E09F67]/25 text-[#A85F1E] dark:text-[#F2C18D]'
                    : 'bg-theme-accent/18 text-theme-accent-strong'
                }`}
              >
                {nextBanner.tone === 'overdue' ? (
                  <AlertCircle className="w-4 h-4" />
                ) : (
                  <Clock className="w-4 h-4" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11px] font-semibold tracking-wide text-theme-muted">
                    下一站提醒
                  </span>
                  {schedule.nextUpcoming.hasCustomScheduledDate && (
                    <span className="px-1.5 py-0.5 rounded-full bg-theme-accent/15 text-theme-accent-strong text-[10px] font-bold">
                      已設預約日
                    </span>
                  )}
                </div>
                <div className="text-[13px] font-bold text-theme-text leading-snug mt-0.5 font-num">
                  {nextBanner.headline}
                </div>
                <div className="text-xs text-theme-muted leading-relaxed mt-1">
                  {nextBanner.subline}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-0.5">
              {!isViewer && (
                <button
                  type="button"
                  onClick={() => openCheckInModal(schedule.nextUpcoming!)}
                  className="flex-1 min-h-[38px] px-3 rounded-xl bg-theme-accent text-white text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>前往打卡</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => handleDownloadIcs(schedule.nextUpcoming!)}
                className={`${
                  isViewer ? 'w-full' : ''
                } min-h-[38px] px-3 rounded-xl bg-theme-card border border-theme-border text-theme-text text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform whitespace-nowrap`}
              >
                <CalendarPlus className="w-3.5 h-3.5 text-theme-accent" />
                <span>加入行事曆</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl p-3.5 border border-theme-accent/35 bg-theme-accent/10 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-theme-accent/20 text-theme-accent-strong flex items-center justify-center shrink-0">
              <HeartPulse className="w-4 h-4" />
            </div>
            <div className="text-xs font-semibold text-theme-text leading-relaxed">
              太棒了！{profile.name} 已完成目前全部 {schedule.items.length} 項健兒門診與疫苗排程。
            </div>
          </div>
        )}

        {/* Schedule List Toolbar: Count + Add Custom Clinic / Self-Paid Vaccine CTA */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="text-xs font-semibold text-theme-muted">
            完整排程清單
            {schedule.customCount > 0 && (
              <span className="ml-1.5 text-[11px] font-num text-theme-accent-strong">
                （含 {schedule.customCount} 筆自訂）
              </span>
            )}
          </div>

          {!isViewer && (
            <button
              type="button"
              onClick={openCreateCustomModal}
              className="min-h-[36px] px-3 rounded-xl bg-theme-accent/12 hover:bg-theme-accent/20 border border-theme-accent/35 text-theme-accent-strong text-xs font-bold flex items-center gap-1.5 active:scale-95 transition-all whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>新增門診 / 疫苗</span>
            </button>
          )}
        </div>

        {/* Unified Chronologically-Sorted Schedule List (Public + Custom) */}
        <div className="divide-y divide-theme-border -mx-4 border-t border-theme-border">
          {schedule.items.map((item) => {
            const isCompleted = item.status === 'completed';
            const dateWord = item.hasCustomScheduledDate ? '預約日期' : '建議日期';

            const badgeConfig =
              item.status === 'completed'
                ? {
                    label: '已完成',
                    className:
                      'bg-[#6D8B74]/15 text-[#496A52] dark:bg-[#82A48A]/20 dark:text-[#AED0B6] border-[#6D8B74]/30',
                    icon: <CheckCircle2 className="w-3 h-3" />,
                  }
                : item.status === 'due_soon'
                ? {
                    label:
                      item.diffDays === 0
                        ? '即將到期（就是今天）'
                        : `即將到期（還有 ${item.diffDays} 天）`,
                    className:
                      'bg-[#E09F67]/18 text-[#9E5B1E] dark:bg-[#D89D6A]/22 dark:text-[#F4C89A] border-[#E09F67]/40',
                    icon: <Clock className="w-3 h-3" />,
                  }
                : item.status === 'overdue'
                ? {
                    label: `已過${dateWord}未打卡（+${Math.abs(item.diffDays)} 天）`,
                    className:
                      'bg-[#D68C7C]/16 text-[#B35442] dark:bg-[#D99586]/22 dark:text-[#F3B3A5] border-[#D68C7C]/40',
                    icon: <AlertCircle className="w-3 h-3" />,
                  }
                : {
                    label: '未來排程',
                    className: 'bg-theme-soft text-theme-muted border-theme-border',
                    icon: <CalendarDays className="w-3 h-3" />,
                  };

            if (item.isCustom) {
              const catStyle = getCategoryStyle(item.customCategory);
              return (
                <div
                  key={item.id}
                  className={`px-4 py-3.5 space-y-2 transition-colors ${
                    isCompleted ? 'bg-theme-bg/45' : 'bg-theme-soft/20'
                  }`}
                >
                  {/* Row 1: Custom Icon + Title + Category & Status Badges */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[11px] font-bold shrink-0 ${
                            isCompleted
                              ? 'bg-theme-accent text-white'
                              : 'bg-theme-accent/15 text-theme-accent-strong border border-theme-accent/30'
                          }`}
                        >
                          {isCompleted ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <Sparkles className="w-3 h-3" />
                          )}
                        </span>
                        <span
                          className={`text-[13px] font-bold leading-snug ${
                            isCompleted
                              ? 'text-theme-muted line-through'
                              : 'text-theme-text'
                          }`}
                        >
                          {item.shortTitle}
                        </span>
                      </div>

                      <div className="mt-1.5 flex items-center gap-1.5 flex-wrap text-[11px]">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-semibold ${catStyle.badgeClass}`}
                        >
                          {catStyle.icon}
                          <span>{item.categoryLabel}</span>
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-semibold ${badgeConfig.className}`}
                        >
                          {badgeConfig.icon}
                          <span>{badgeConfig.label}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Row 2: Scheduled Date + Notes + Completion Info */}
                  <div className="pl-6.5 space-y-1.5 text-xs">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-theme-accent/12 border border-theme-accent/30 text-theme-accent-strong font-num">
                      <CalendarCheck className="w-3.5 h-3.5 shrink-0" />
                      <span className="font-semibold">
                        預約日期：{item.scheduledDateSlash}
                      </span>
                    </div>

                    {item.note && (
                      <div className="text-xs text-theme-text leading-relaxed">
                        <span className="font-semibold text-theme-muted">備註：</span>
                        <span>{item.note}</span>
                      </div>
                    )}

                    {isCompleted && (
                      <div className="mt-1.5 rounded-xl bg-theme-soft/80 border border-theme-border px-2.5 py-2 space-y-0.5">
                        <div className="text-[11px] font-semibold text-theme-accent-strong font-num">
                          實際完成日期：
                          {(item.completedDate || '').replace(/-/g, '/') || '已記錄'}
                          {item.customItem.updatedBy
                            ? ` · ${item.customItem.updatedBy}打卡`
                            : ''}
                        </div>
                        {item.completedNote && (
                          <div className="text-xs text-theme-text leading-relaxed">
                            打卡備註：{item.completedNote}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Row 3: Action Buttons */}
                  {(!isCompleted || !isViewer) && (
                    <div className="pl-6.5 pt-1 flex items-center justify-end gap-1.5 flex-wrap">
                      {!isViewer && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditCustomModal(item)}
                            className="min-h-[34px] px-2.5 rounded-xl bg-theme-bg border border-theme-border text-theme-muted hover:text-theme-text text-xs font-semibold flex items-center gap-1 active:scale-95 transition-all whitespace-nowrap"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>編輯</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            aria-label={`刪除 ${item.shortTitle}`}
                            className="min-h-[34px] px-2.5 rounded-xl bg-theme-bg border border-[#D68C7C]/40 text-[#B35442] dark:text-[#F3B3A5] hover:bg-[#D68C7C]/10 text-xs font-semibold flex items-center gap-1 active:scale-95 transition-all whitespace-nowrap"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>刪除</span>
                          </button>
                        </>
                      )}

                      {!isCompleted ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDownloadIcs(item)}
                            aria-label={`將 ${item.shortTitle} 加入行事曆`}
                            className="min-h-[34px] px-2.5 rounded-xl bg-theme-bg border border-theme-border text-theme-text text-xs font-semibold flex items-center gap-1.5 hover:bg-theme-hover active:scale-95 transition-all whitespace-nowrap"
                          >
                            <CalendarPlus className="w-3.5 h-3.5 text-theme-accent" />
                            <span>加入行事曆</span>
                          </button>

                          {!isViewer && (
                            <button
                              type="button"
                              onClick={() => openCheckInModal(item)}
                              className="min-h-[34px] px-3 rounded-xl bg-theme-accent text-white text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition-transform whitespace-nowrap"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>打卡完成</span>
                            </button>
                          )}
                        </>
                      ) : (
                        !isViewer && (
                          <button
                            type="button"
                            onClick={() => openCheckInModal(item)}
                            className="min-h-[34px] px-2.5 rounded-xl bg-theme-bg border border-theme-border text-theme-muted hover:text-theme-text text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition-all whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-theme-accent" />
                            <span>編輯打卡</span>
                          </button>
                        )
                      )}
                    </div>
                  )}
                </div>
              );
            }

            // Public MOHW Well-Baby Milestone Card
            return (
              <div
                key={item.id}
                className={`px-4 py-3.5 space-y-2 transition-colors ${
                  isCompleted ? 'bg-theme-bg/45' : ''
                }`}
              >
                {/* Row 1: Order + Title + Status Badge */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[11px] font-num font-bold shrink-0 ${
                          isCompleted
                            ? 'bg-theme-accent text-white'
                            : 'bg-theme-soft text-theme-muted border border-theme-border'
                        }`}
                      >
                        {isCompleted ? <Check className="w-3 h-3" /> : item.order}
                      </span>
                      <span
                        className={`text-[13px] font-bold leading-snug ${
                          isCompleted
                            ? 'text-theme-muted line-through'
                            : 'text-theme-text'
                        }`}
                      >
                        {item.shortTitle}
                      </span>
                      <span className="text-[11px] font-medium text-theme-muted">
                        （{item.ageLabel}）
                      </span>
                    </div>

                    <div className="mt-1 flex items-center gap-1.5 flex-wrap text-[11px]">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-semibold ${badgeConfig.className}`}
                      >
                        {badgeConfig.icon}
                        <span>{badgeConfig.label}</span>
                      </span>
                      {item.subsidyWindow && (
                        <span className="text-theme-muted">{item.subsidyWindow}</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Row 2: Scheduled Date (prominent when set) + Recommended Date + Items */}
                <div className="pl-6.5 space-y-1.5 text-xs">
                  {item.scheduledDateSlash && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-theme-accent/12 border border-theme-accent/30 text-theme-accent-strong font-num">
                      <CalendarCheck className="w-3.5 h-3.5 shrink-0" />
                      <span className="font-bold">
                        預約日期：{item.scheduledDateSlash}
                      </span>
                    </div>
                  )}

                  <div
                    className={`flex items-center gap-1.5 font-num ${
                      item.scheduledDateSlash
                        ? 'text-[11px] text-theme-muted'
                        : 'text-theme-text'
                    }`}
                  >
                    <CalendarDays className="w-3.5 h-3.5 text-theme-muted shrink-0" />
                    <span className="text-theme-muted">建議日期：</span>
                    <span className={item.scheduledDateSlash ? 'font-medium' : 'font-semibold'}>
                      {item.recommendedDateSlash}
                    </span>
                  </div>

                  {!isCompleted && item.scheduledNote && (
                    <div className="rounded-xl bg-theme-soft/75 border border-theme-border/80 px-2.5 py-1.5 text-[11px] text-theme-text leading-relaxed">
                      <span className="font-semibold text-theme-accent-strong">
                        看診備註：
                      </span>
                      <span>{item.scheduledNote}</span>
                    </div>
                  )}

                  <div className="flex items-start gap-1.5 text-theme-text leading-relaxed">
                    {item.category === 'checkup_only' ? (
                      <Stethoscope className="w-3.5 h-3.5 text-theme-accent shrink-0 mt-0.5" />
                    ) : (
                      <Syringe className="w-3.5 h-3.5 text-[#D68C7C] dark:text-[#D99586] shrink-0 mt-0.5" />
                    )}
                    <div>
                      <span className="font-semibold text-theme-muted">
                        {item.primaryLabel}：
                      </span>
                      <span>{item.primaryItems}</span>
                    </div>
                  </div>

                  {item.extraNote && (
                    <div className="text-[11px] text-theme-muted leading-relaxed">
                      備註：{item.extraNote}
                    </div>
                  )}

                  {/* Actual Completed Details */}
                  {isCompleted && item.checkEntry && (
                    <div className="mt-1.5 rounded-xl bg-theme-soft/80 border border-theme-border px-2.5 py-2 space-y-0.5">
                      <div className="text-[11px] font-semibold text-theme-accent-strong font-num">
                        實際完成日期：
                        {(item.checkEntry.completedDate || '').replace(/-/g, '/') || '已記錄'}
                        {item.checkEntry.updatedBy
                          ? ` · ${item.checkEntry.updatedBy}打卡`
                          : ''}
                      </div>
                      {item.checkEntry.note && (
                        <div className="text-xs text-theme-text leading-relaxed">
                          備註：{item.checkEntry.note}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Row 3: Action Buttons (Set Appointment Date + Calendar + Check-In / Edit) */}
                {(!isCompleted || !isViewer) && (
                  <div className="pl-6.5 pt-1 flex items-center justify-end gap-1.5 flex-wrap">
                    {!isCompleted ? (
                      <>
                        {!isViewer && (
                          <button
                            type="button"
                            onClick={() => openAppointmentModal(item)}
                            className="min-h-[36px] px-2.5 rounded-xl bg-theme-soft/80 hover:bg-theme-hover border border-theme-border text-theme-text text-xs font-semibold flex items-center gap-1 active:scale-95 transition-all whitespace-nowrap"
                          >
                            <CalendarDays className="w-3.5 h-3.5 text-theme-accent" />
                            <span>
                              {item.scheduledDate ? '編輯預約' : '設定預約日'}
                            </span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleDownloadIcs(item)}
                          aria-label={`將 ${item.shortTitle} 加入行事曆`}
                          className="min-h-[36px] px-2.5 rounded-xl bg-theme-bg border border-theme-border text-theme-text text-xs font-semibold flex items-center gap-1.5 hover:bg-theme-hover active:scale-95 transition-all whitespace-nowrap"
                        >
                          <CalendarPlus className="w-3.5 h-3.5 text-theme-accent" />
                          <span>加入行事曆</span>
                        </button>

                        {!isViewer && (
                          <button
                            type="button"
                            onClick={() => openCheckInModal(item)}
                            className="min-h-[36px] px-3 rounded-xl bg-theme-accent text-white text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition-transform whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>打卡完成</span>
                          </button>
                        )}
                      </>
                    ) : (
                      !isViewer && (
                        <button
                          type="button"
                          onClick={() => openCheckInModal(item)}
                          className="min-h-[34px] px-2.5 rounded-xl bg-theme-bg border border-theme-border text-theme-muted hover:text-theme-text text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition-all whitespace-nowrap"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>編輯打卡／備註</span>
                        </button>
                      )
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Modal 1: Public Milestone Appointment Date & Note Bottom Sheet */}
      {apptItem && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px]"
          style={apptSwipe.backdropStyle}
          onClick={() => setApptItem(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="well-baby-appt-title"
            className="w-full max-w-md max-h-[88vh] flex flex-col rounded-t-3xl bg-theme-card border-t border-x border-theme-border shadow-2xl overflow-hidden"
            style={apptSwipe.sheetStyle}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drag Handle */}
            <div
              {...apptSwipe.headerTouchHandlers}
              className="pt-3 pb-1.5 flex justify-center shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
            >
              <div className="w-10 h-1.5 rounded-full bg-[#CBD5CE] dark:bg-[#49514C]" />
            </div>

            {/* Header */}
            <div
              {...apptSwipe.headerTouchHandlers}
              className="px-5 py-2.5 flex items-start justify-between gap-2 border-b border-theme-border shrink-0 touch-none select-none"
            >
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-theme-accent-strong font-num">
                  {apptItem.ageLabel} · 系統建議 {apptItem.recommendedDateSlash}
                </div>
                <h3
                  id="well-baby-appt-title"
                  className="text-base font-bold text-theme-text mt-0.5 leading-snug"
                >
                  設定 {apptItem.shortTitle} 預約日
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setApptItem(null)}
                aria-label="關閉預約設定視窗"
                className="w-9 h-9 rounded-full flex items-center justify-center text-theme-muted hover:bg-theme-hover shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <form
              ref={apptSwipe.scrollContainerRef}
              {...apptSwipe.contentTouchHandlers}
              onSubmit={handleSaveAppointment}
              className="flex-1 overflow-y-auto px-5 py-4 space-y-4"
            >
              <div className="rounded-xl bg-theme-soft/75 border border-theme-border px-3 py-2.5 text-xs text-theme-muted leading-relaxed">
                <div className="font-semibold text-theme-text mb-0.5">
                  {apptItem.primaryLabel}：{apptItem.primaryItems}
                </div>
                <div>
                  設定實際預約日後，卡片與「加入行事曆」都會優先採用您的預約日期，同時保留原本建議日期方便參考。
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="text-xs font-semibold text-theme-text">
                    實際預約日期
                  </label>
                  <button
                    type="button"
                    onClick={() => setApptDate(apptItem.recommendedDate)}
                    className="text-[11px] font-semibold text-theme-accent-strong hover:underline font-num"
                  >
                    套用建議日 ({apptItem.recommendedDateSlash})
                  </button>
                </div>
                <input
                  type="date"
                  value={apptDate}
                  onChange={(e) => setApptDate(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3 rounded-xl bg-theme-bg border border-theme-border text-sm font-num text-theme-text"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-theme-text mb-1.5">
                  看診備註（選填：醫院、診間、醫師等）
                </label>
                <textarea
                  rows={3}
                  value={apptNote}
                  onChange={(e) => setApptNote(e.target.value)}
                  placeholder="例如：台大兒醫小兒科 12 診、陳醫師、上午 10:30 報到，記得帶寶寶手冊與健保卡"
                  className="w-full px-3 py-2.5 rounded-xl bg-theme-bg border border-theme-border text-xs leading-relaxed text-theme-text resize-none"
                />
              </div>

              <div className="flex items-center gap-2 pt-1 pb-2">
                {apptItem.scheduledDate && (
                  <button
                    type="button"
                    onClick={handleResetAppointmentToRecommended}
                    className="min-h-[44px] px-3 rounded-xl bg-theme-bg border border-[#D68C7C]/50 text-[#B35442] dark:text-[#F3B3A5] text-xs font-semibold flex items-center justify-center gap-1 active:scale-95 transition-transform whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>改回建議日</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setApptItem(null)}
                  className="flex-1 min-h-[44px] rounded-xl bg-theme-soft border border-theme-border text-theme-text text-xs font-semibold active:scale-95 transition-transform"
                >
                  取消
                </button>

                <button
                  type="submit"
                  className="flex-1 min-h-[44px] rounded-xl bg-theme-accent text-white text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>儲存預約日</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Add / Edit Custom Clinic or Self-Paid Vaccine Bottom Sheet */}
      {customModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px]"
          style={customSwipe.backdropStyle}
          onClick={() => setCustomModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="custom-well-baby-title"
            className="w-full max-w-md max-h-[90vh] flex flex-col rounded-t-3xl bg-theme-card border-t border-x border-theme-border shadow-2xl overflow-hidden"
            style={customSwipe.sheetStyle}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drag Handle */}
            <div
              {...customSwipe.headerTouchHandlers}
              className="pt-3 pb-1.5 flex justify-center shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
            >
              <div className="w-10 h-1.5 rounded-full bg-[#CBD5CE] dark:bg-[#49514C]" />
            </div>

            {/* Header */}
            <div
              {...customSwipe.headerTouchHandlers}
              className="px-5 py-2.5 flex items-center justify-between gap-2 border-b border-theme-border shrink-0 touch-none select-none"
            >
              <div className="flex items-center gap-2 min-w-0">
                <CalendarPlus className="w-4.5 h-4.5 text-theme-accent shrink-0" />
                <h3
                  id="custom-well-baby-title"
                  className="text-base font-bold text-theme-text truncate"
                >
                  {editingCustom ? '編輯自訂門診／疫苗' : '新增門診 / 自費疫苗'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCustomModalOpen(false)}
                aria-label="關閉新增視窗"
                className="w-9 h-9 rounded-full flex items-center justify-center text-theme-muted hover:bg-theme-hover shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <form
              ref={customSwipe.scrollContainerRef}
              {...customSwipe.contentTouchHandlers}
              onSubmit={handleSaveCustomSchedule}
              className="flex-1 overflow-y-auto px-5 py-4 space-y-4"
            >
              {/* Category Capsules */}
              <div>
                <label className="block text-xs font-semibold text-theme-text mb-2">
                  類別標籤
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {CUSTOM_WELL_BABY_CATEGORIES.map((cat) => {
                    const selected = customCategory === cat.id;
                    const catStyle = getCategoryStyle(cat.id);
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCustomCategory(cat.id)}
                        className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
                          selected
                            ? 'bg-theme-accent text-white border-theme-accent shadow-xs'
                            : 'bg-theme-bg border-theme-border text-theme-text hover:bg-theme-hover'
                        }`}
                      >
                        <span className={selected ? 'text-white' : ''}>{catStyle.icon}</span>
                        <span>{cat.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Title + Quick Examples */}
              <div>
                <label className="block text-xs font-semibold text-theme-text mb-1.5">
                  門診／疫苗標題
                </label>
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="例如：輪狀病毒口服疫苗、新生兒黃疸追蹤"
                  required
                  className="w-full min-h-[44px] px-3 rounded-xl bg-theme-bg border border-theme-border text-sm text-theme-text"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {activeCategoryMeta.quickExamples.map((example) => (
                    <button
                      key={example}
                      type="button"
                      onClick={() => setCustomTitle(example)}
                      className="px-2.5 py-1 rounded-full bg-theme-soft border border-theme-border text-[11px] font-medium text-theme-muted hover:text-theme-text hover:border-theme-accent/40 active:scale-95 transition-all"
                    >
                      + {example}
                    </button>
                  ))}
                </div>
              </div>

              {/* Scheduled Date */}
              <div>
                <label className="block text-xs font-semibold text-theme-text mb-1.5">
                  預約日期
                </label>
                <input
                  type="date"
                  value={customDate}
                  onChange={(e) => setCustomDate(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3 rounded-xl bg-theme-bg border border-theme-border text-sm font-num text-theme-text"
                />
              </div>

              {/* Note */}
              <div>
                <label className="block text-xs font-semibold text-theme-text mb-1.5">
                  備註（選填：醫院、費用、醫師交代事項等）
                </label>
                <textarea
                  rows={3}
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  placeholder="例如：馬偕小兒科、自費兩劑型 $2,800、接種前後半小時先不餵奶"
                  className="w-full px-3 py-2.5 rounded-xl bg-theme-bg border border-theme-border text-xs leading-relaxed text-theme-text resize-none"
                />
              </div>

              <div className="flex items-center gap-2 pt-1 pb-2">
                <button
                  type="button"
                  onClick={() => setCustomModalOpen(false)}
                  className="flex-1 min-h-[44px] rounded-xl bg-theme-soft border border-theme-border text-theme-text text-xs font-semibold active:scale-95 transition-transform"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] rounded-xl bg-theme-accent text-white text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{editingCustom ? '儲存變更並同步' : '新增並同步'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 3: Centered Check-In & Notes Modal (Supports Both Public & Custom Items) */}
      {checkInItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="well-baby-checkin-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
          onClick={() => setCheckInItem(null)}
        >
          <div
            className="w-full max-w-[380px] rounded-2xl bg-theme-card border border-theme-border shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-theme-accent-strong font-num">
                  {checkInItem.isCustom
                    ? `${checkInItem.categoryLabel} · 預約 ${checkInItem.scheduledDateSlash}`
                    : `${checkInItem.ageLabel} · ${
                        checkInItem.scheduledDateSlash
                          ? `預約 ${checkInItem.scheduledDateSlash}`
                          : `建議 ${checkInItem.recommendedDateSlash}`
                      }`}
                </div>
                <h3
                  id="well-baby-checkin-title"
                  className="text-base font-bold text-theme-text mt-0.5 leading-snug"
                >
                  {checkInItem.shortTitle} 打卡紀錄
                </h3>
                <p className="text-xs text-theme-muted mt-1 leading-relaxed">
                  {checkInItem.isCustom
                    ? checkInItem.note || '記錄實際看診／接種日期與備註'
                    : `${checkInItem.primaryLabel}：${checkInItem.primaryItems}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckInItem(null)}
                aria-label="關閉視窗"
                className="w-8 h-8 rounded-full flex items-center justify-center text-theme-muted hover:bg-theme-hover shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmCheckIn} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-theme-text mb-1.5">
                  實際完成／接種日期
                </label>
                <input
                  type="date"
                  value={checkInDate}
                  onChange={(e) => setCheckInDate(e.target.value)}
                  required
                  className="w-full min-h-[42px] px-3 rounded-xl bg-theme-bg border border-theme-border text-sm font-num text-theme-text"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-theme-text mb-1.5">
                  接種與門診備註（選填）
                </label>
                <textarea
                  rows={3}
                  value={checkInNote}
                  onChange={(e) => setCheckInNote(e.target.value)}
                  placeholder="例如：打左大腿、台大小兒科、當晚體溫 37.2°C 無發燒反應，或醫師交代注意事項"
                  className="w-full px-3 py-2.5 rounded-xl bg-theme-bg border border-theme-border text-xs leading-relaxed text-theme-text resize-none"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                {checkInItem.status === 'completed' && (
                  <button
                    type="button"
                    onClick={handleUncheck}
                    className="min-h-[42px] px-3 rounded-xl bg-theme-bg border border-[#D68C7C]/50 text-[#B35442] dark:text-[#F3B3A5] text-xs font-semibold flex items-center justify-center gap-1 active:scale-95 transition-transform whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>取消打卡</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setCheckInItem(null)}
                  className="flex-1 min-h-[42px] rounded-xl bg-theme-soft border border-theme-border text-theme-text text-xs font-semibold active:scale-95 transition-transform"
                >
                  取消
                </button>

                <button
                  type="submit"
                  className="flex-1 min-h-[42px] rounded-xl bg-theme-accent text-white text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>儲存並同步</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 4: 2-Step Delete Confirmation for Custom Schedule */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-custom-schedule-title"
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px]"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-[350px] rounded-2xl bg-theme-card border border-theme-border shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B35442] dark:text-[#F3B3A5]">
                <Trash2 className="w-4 h-4" />
                <span>確認刪除自訂排程</span>
              </div>
              <h3
                id="delete-custom-schedule-title"
                className="text-base font-bold text-theme-text leading-snug"
              >
                要刪除「{deleteTarget.shortTitle}」嗎？
              </h3>
              <p className="text-xs text-theme-muted leading-relaxed font-num">
                {deleteTarget.categoryLabel} · 預約日期 {deleteTarget.scheduledDateSlash}
                {deleteTarget.note ? `（${deleteTarget.note}）` : ''}
                。刪除後將同步從雲端試算表移除，無法復原。
              </p>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="flex-1 min-h-[42px] rounded-xl bg-theme-soft border border-theme-border text-theme-text text-xs font-semibold active:scale-95 transition-transform"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteCustom}
                className="flex-1 min-h-[42px] rounded-xl bg-[#D68C7C] text-white text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>確認刪除</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
