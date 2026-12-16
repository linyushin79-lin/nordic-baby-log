import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  HeartPulse,
  Pencil,
  RotateCcw,
  ShieldCheck,
  Stethoscope,
  Syringe,
  X,
} from 'lucide-react';
import {
  ComputedWellBabyItem,
  computeWellBabySchedule,
  downloadWellBabyIcs,
} from '../data/wellBabySchedule';
import { BabyProfile, VaccineChecklistEntry, VaccineChecklistMap } from '../types/baby';
import { toLocalDateKey } from '../utils/formatters';

interface WellBabyScheduleCardProps {
  profile: BabyProfile;
  caregiver: string;
  checklist: VaccineChecklistMap;
  isViewer?: boolean;
  onSaveCheckIn: (milestoneId: string, entry: VaccineChecklistEntry) => void;
  onCalendarDownloaded?: (itemTitle: string) => void;
  onEditingChange?: (isEditing: boolean) => void;
}

function formatCountdownSentence(item: ComputedWellBabyItem): {
  headline: string;
  subline: string;
  tone: 'overdue' | 'due_soon' | 'upcoming';
} {
  if (item.diffDays < 0) {
    const overdueDays = Math.abs(item.diffDays);
    return {
      headline: `${item.shortTitle}（${item.recommendedDateSlash}）已過建議日期 ${overdueDays} 天`,
      subline: `${item.primaryLabel}：${item.primaryItems}`,
      tone: 'overdue',
    };
  }
  if (item.diffDays === 0) {
    return {
      headline: `今天就是 ${item.shortTitle}（${item.recommendedDateSlash}）建議日期！`,
      subline: `${item.primaryLabel}：${item.primaryItems}`,
      tone: 'due_soon',
    };
  }
  if (item.diffDays <= 14) {
    return {
      headline: `距離 ${item.shortTitle}（${item.recommendedDateSlash}）還有 ${item.diffDays} 天`,
      subline: `${item.primaryLabel}：${item.primaryItems}`,
      tone: 'due_soon',
    };
  }
  return {
    headline: `距離 ${item.shortTitle}（${item.recommendedDateSlash}）還有 ${item.diffDays} 天`,
    subline: `${item.primaryLabel}：${item.primaryItems}`,
    tone: 'upcoming',
  };
}

export const WellBabyScheduleCard: React.FC<WellBabyScheduleCardProps> = ({
  profile,
  caregiver,
  checklist,
  isViewer = false,
  onSaveCheckIn,
  onCalendarDownloaded,
  onEditingChange,
}) => {
  const schedule = useMemo(
    () => computeWellBabySchedule(profile.birthDate, checklist),
    [profile.birthDate, checklist]
  );

  // Check-in modal state (local draft isolated from 20s background cloud sync)
  const [activeItem, setActiveItem] = useState<ComputedWellBabyItem | null>(null);
  const [draftDate, setDraftDate] = useState<string>(() => toLocalDateKey(new Date()));
  const [draftNote, setDraftNote] = useState<string>('');

  useEffect(() => {
    onEditingChange?.(activeItem !== null);
  }, [activeItem, onEditingChange]);

  useEffect(() => {
    if (!activeItem) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveItem(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeItem]);

  const openCheckInModal = (item: ComputedWellBabyItem) => {
    if (isViewer) return;
    setActiveItem(item);
    setDraftDate(item.checkEntry?.completedDate || toLocalDateKey(new Date()));
    setDraftNote(item.checkEntry?.note || '');
  };

  const closeCheckInModal = () => {
    setActiveItem(null);
  };

  const handleConfirmCheckIn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeItem) return;
    onSaveCheckIn(activeItem.id, {
      completed: true,
      completedDate: draftDate || toLocalDateKey(new Date()),
      note: draftNote.trim() || undefined,
      updatedBy: caregiver,
      updatedAt: new Date().toISOString(),
    });
    setActiveItem(null);
  };

  const handleUncheck = () => {
    if (!activeItem) return;
    onSaveCheckIn(activeItem.id, {
      completed: false,
      completedDate: undefined,
      note: undefined,
      updatedBy: caregiver,
      updatedAt: new Date().toISOString(),
    });
    setActiveItem(null);
  };

  const handleDownloadIcs = (item: ComputedWellBabyItem) => {
    downloadWellBabyIcs(profile.name, item);
    onCalendarDownloaded?.(item.shortTitle);
  };

  const progressPct = Math.round((schedule.completedCount / schedule.items.length) * 100);
  const nextBanner = schedule.nextUpcoming
    ? formatCountdownSentence(schedule.nextUpcoming)
    : null;

  return (
    <>
      <section className="rounded-2xl bg-theme-card border border-theme-border p-4 space-y-3.5">
        {/* Card Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-sm font-bold text-theme-text">
              <ShieldCheck className="w-4 h-4 text-theme-accent shrink-0" />
              <span className="leading-snug">
                衛福部 7 次健兒門診＆公費疫苗自動排程
              </span>
            </div>
            <div className="text-xs text-theme-muted mt-1 font-num">
              依 {profile.name} 生日（{schedule.effectiveBirthDate.replace(/-/g, '/')}）自動換算台灣兒童健康手冊時程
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
                <div className="text-[11px] font-semibold tracking-wide text-theme-muted">
                  下一站提醒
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
              太棒了！{profile.name} 已完成全部 9 項台灣兒童健康手冊健兒門診與公費疫苗排程。
            </div>
          </div>
        )}

        {/* Full 9-Milestone Schedule List */}
        <div className="divide-y divide-theme-border -mx-4 border-t border-theme-border">
          {schedule.items.map((item) => {
            const isCompleted = item.status === 'completed';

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
                    label: `已過建議日期未打卡（+${Math.abs(item.diffDays)} 天）`,
                    className:
                      'bg-[#D68C7C]/16 text-[#B35442] dark:bg-[#D99586]/22 dark:text-[#F3B3A5] border-[#D68C7C]/40',
                    icon: <AlertCircle className="w-3 h-3" />,
                  }
                : {
                    label: '未來排程',
                    className:
                      'bg-theme-soft text-theme-muted border-theme-border',
                    icon: <CalendarDays className="w-3 h-3" />,
                  };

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
                          isCompleted ? 'text-theme-muted line-through' : 'text-theme-text'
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

                {/* Row 2: Recommended Date + Vaccines / Checkup Items */}
                <div className="pl-6.5 space-y-1 text-xs">
                  <div className="flex items-center gap-1.5 text-theme-text font-num">
                    <CalendarDays className="w-3.5 h-3.5 text-theme-muted shrink-0" />
                    <span className="text-theme-muted">建議日期：</span>
                    <span className="font-semibold">{item.recommendedDateSlash}</span>
                  </div>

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
                        {item.checkEntry.updatedBy ? ` · ${item.checkEntry.updatedBy}打卡` : ''}
                      </div>
                      {item.checkEntry.note && (
                        <div className="text-xs text-theme-text leading-relaxed">
                          備註：{item.checkEntry.note}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Row 3: Action Buttons (Calendar + Check-In / Edit) */}
                {(!isCompleted || !isViewer) && (
                  <div className="pl-6.5 pt-1 flex items-center justify-end gap-2">
                    {!isCompleted ? (
                      <>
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

      {/* Centered Check-In & Notes Modal */}
      {activeItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="well-baby-checkin-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
          onClick={closeCheckInModal}
        >
          <div
            className="w-full max-w-[380px] rounded-2xl bg-theme-card border border-theme-border shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-theme-accent-strong">
                  {activeItem.ageLabel} · 建議 {activeItem.recommendedDateSlash}
                </div>
                <h3
                  id="well-baby-checkin-title"
                  className="text-base font-bold text-theme-text mt-0.5 leading-snug"
                >
                  {activeItem.shortTitle} 打卡紀錄
                </h3>
                <p className="text-xs text-theme-muted mt-1 leading-relaxed">
                  {activeItem.primaryLabel}：{activeItem.primaryItems}
                </p>
              </div>
              <button
                type="button"
                onClick={closeCheckInModal}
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
                  value={draftDate}
                  onChange={(e) => setDraftDate(e.target.value)}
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
                  value={draftNote}
                  onChange={(e) => setDraftNote(e.target.value)}
                  placeholder="例如：打左大腿、台大小兒科、當晚體溫 37.2°C 無發燒反應，或加打自費輪狀病毒口服疫苗"
                  className="w-full px-3 py-2.5 rounded-xl bg-theme-bg border border-theme-border text-xs leading-relaxed text-theme-text resize-none"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                {activeItem.status === 'completed' && (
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
                  onClick={closeCheckInModal}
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
    </>
  );
};
