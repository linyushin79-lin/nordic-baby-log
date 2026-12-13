import { useEffect, useMemo, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { AiSmartLogModal } from './components/AiSmartLogModal';
import { AnalyticsTab } from './components/AnalyticsTab';
import { BabyProfileModal } from './components/BabyProfileModal';
import { BabySwitcherBar } from './components/BabySwitcherBar';
import { BottomNav } from './components/BottomNav';
import { DailyLogTab } from './components/DailyLogTab';
import { DisabledAccessScreen } from './components/DisabledAccessScreen';
import { FamilySyncTab } from './components/FamilySyncTab';
import { GrowthHealthTab } from './components/GrowthHealthTab';
import { MemberModal } from './components/MemberModal';
import { QuickEntrySheet } from './components/QuickEntrySheet';
import { ThemePickerModal } from './components/ThemePickerModal';
import { TopBar } from './components/TopBar';
import { getDayThemeById, getNightThemeById } from './data/themes';
import { useBabyStore } from './hooks/useBabyStore';
import { useThemeMode } from './hooks/useThemeMode';
import {
  BabyProfile,
  DailyLogItem,
  DayThemeId,
  FamilyMember,
  LogType,
  MedicineLogItem,
  MilkLogItem,
  NightThemeId,
  TabKey,
} from './types/baby';
import { toLocalDateKey } from './utils/formatters';

export default function App() {
  const {
    themeMode,
    isDark,
    dayThemeId,
    nightThemeId,
    activeTheme,
    setThemeMode,
    setDayThemeId,
    setNightThemeId,
    cycleThemeMode,
  } = useThemeMode();
  const [activeTab, setActiveTab] = useState<TabKey>('daily');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetType, setSheetType] = useState<LogType>('milk');
  const [editingItem, setEditingItem] = useState<DailyLogItem | null>(null);

  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiModalMode, setAiModalMode] = useState<'voice' | 'text'>('text');

  const [babyModalOpen, setBabyModalOpen] = useState(false);
  const [editingBaby, setEditingBaby] = useState<BabyProfile | null>(null);

  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<FamilyMember | null>(null);
  const [themePickerOpen, setThemePickerOpen] = useState(false);

  const isAnyEditModalOpen = sheetOpen || babyModalOpen || memberModalOpen;
  const store = useBabyStore({ pauseBackgroundSync: isAnyEditModalOpen });

  const todayKey = toLocalDateKey(new Date());
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);

  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Enforce collaborator date window if active member has viewDaysLimit
  useEffect(() => {
    if (store.minAllowedDateKey && selectedDateKey < store.minAllowedDateKey) {
      setSelectedDateKey(todayKey);
    }
  }, [store.minAllowedDateKey, selectedDateKey, todayKey]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 2400);
  };

  const lastMilkDefaults = useMemo(() => {
    let latest: MilkLogItem | null = null;
    for (const l of store.activeBabyLogs) {
      if (l.type !== 'milk') continue;
      if (!latest || new Date(l.timestamp).getTime() > new Date(latest.timestamp).getTime()) {
        latest = l;
      }
    }
    if (!latest) return undefined;
    return {
      method: latest.method,
      amountMl: latest.amountMl,
      supplementMethod: latest.supplementMethod,
      estimatedDirectMl: latest.estimatedDirectMl,
      leftMinutes: latest.leftMinutes,
      rightMinutes: latest.rightMinutes,
      nippleSize: latest.nippleSize,
      brand: latest.brand,
      note: latest.note,
    };
  }, [store.activeBabyLogs]);

  const dayVitaminD3Count = useMemo(() => {
    return store.activeBabyLogs.filter(
      (l) =>
        l.type === 'medicine' &&
        l.isVitaminD3 &&
        toLocalDateKey(new Date(l.timestamp)) === selectedDateKey
    ).length;
  }, [store.activeBabyLogs, selectedDateKey]);

  // If opened with a disabled or revoked invite link, block access immediately
  if (store.isInviteDisabled) {
    return (
      <DisabledAccessScreen
        memberName={store.invitedMember?.name || store.caregiver}
        onExitToLocal={store.exitInviteSession}
      />
    );
  }

  const handleOpenQuickAdd = (type: LogType) => {
    setEditingItem(null);
    setSheetType(type);
    setSheetOpen(true);
  };

  const handleEditItem = (item: DailyLogItem) => {
    setEditingItem(item);
    setSheetType(item.type);
    setSheetOpen(true);
  };

  const handleSaveLog = (item: DailyLogItem) => {
    store.upsertLog(item);
    showToast(editingItem ? '已更新紀錄' : '已儲存新紀錄');
  };

  const handleDeleteLog = (id: string) => {
    store.deleteLog(id);
    showToast('已刪除紀錄');
  };

  const handleQuickRepeatMilk = (item: MilkLogItem) => {
    store.upsertLog(item);
    showToast('已快速寫入一餐相同規格');
  };

  const handleQuickCheckSupplement = (supplementName: string) => {
    const now = new Date();
    const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const timestamp =
      selectedDateKey === todayKey
        ? now.toISOString()
        : new Date(`${selectedDateKey}T${hm}:00`).toISOString();
    const isD3 = /d3|維生素\s*d|維他命\s*d|寶乖亞/i.test(supplementName);
    const isBioGaia = /寶乖亞/i.test(supplementName);
    const log: MedicineLogItem = {
      id: `med-${Date.now()}`,
      babyId: store.activeBaby.id,
      type: 'medicine',
      timestamp,
      caregiver: store.caregiver,
      medicineName: supplementName,
      isVitaminD3: isD3,
      dosage: isBioGaia ? '5 滴 (含 D3 400 IU)' : isD3 ? '1 滴 (400 IU)' : '每日 1 次',
    };
    store.upsertLog(log);
    showToast(`已完成「${supplementName}」打卡！`);
  };

  const handleUncheckSupplement = (supplementName: string, logIds: string[]) => {
    logIds.forEach((id) => store.deleteLog(id));
    showToast(`已取消「${supplementName}」的打卡紀錄`);
  };

  const handleStopSleepTimer = (note?: string) => {
    const saved = store.stopSleepTimer(note);
    if (saved) {
      showToast('已結束計時並儲存睡眠紀錄');
    }
  };

  const handleOpenAiModal = (mode: 'voice' | 'text') => {
    setAiModalMode(mode);
    setAiModalOpen(true);
  };

  const handleCopyInviteLink = async (member: FamilyMember) => {
    const url = store.buildInviteUrl(member);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    showToast(`已複製「${member.name}」的專屬邀請連結！`);
  };

  const handleSelectDayTheme = (id: DayThemeId) => {
    const theme = getDayThemeById(id);
    const switchedPreview = isDark;
    setDayThemeId(id, true);
    showToast(
      switchedPreview
        ? `已套用日間主題「${theme.name}」（切至日間預覽）`
        : `已套用日間主題「${theme.name}」`
    );
  };

  const handleSelectNightTheme = (id: NightThemeId) => {
    const theme = getNightThemeById(id);
    const switchedPreview = !isDark;
    setNightThemeId(id, true);
    showToast(
      switchedPreview
        ? `已套用夜間主題「${theme.name}」（切至深夜預覽）`
        : `已套用夜間主題「${theme.name}」`
    );
  };

  return (
    <div className="min-h-screen bg-theme-outer transition-colors duration-200">
      {/* Mobile-first centered app frame (max-w-md on desktop) */}
      <div className="max-w-md mx-auto min-h-screen bg-theme-bg text-theme-text sm:border-x sm:border-theme-border sm:shadow-[0_0_40px_rgba(47,62,54,0.08)] flex flex-col relative">
        <TopBar
          profile={store.activeBaby}
          caregiver={store.caregiver}
          isInviteMode={store.isInviteMode}
          currentRole={store.currentRole}
          isCloudMode={store.isCloudMode}
          syncStatus={store.syncStatus}
          offlineQueueCount={store.offlineQueueCount}
          themeMode={themeMode}
          isDark={isDark}
          activeTheme={activeTheme}
          onCycleTheme={cycleThemeMode}
          onOpenThemePicker={() => setThemePickerOpen(true)}
          onSyncBadgeClick={() => setActiveTab('family')}
          onManualRefresh={async () => {
            const res = await store.pullFromCloud();
            showToast(res.ok ? '已強制拉取最新雲端資料' : res.message);
          }}
        />

        {/* Top Multi-Baby Capsule Switcher */}
        <BabySwitcherBar
          babies={store.babies}
          activeBabyId={store.activeBaby.id}
          canManageBabies={store.currentRole === 'admin'}
          onSelectBaby={(id) => {
            store.setActiveBabyId(id);
            const target = store.babies.find((b) => b.id === id);
            if (target) showToast(`已切換至「${target.name}」`);
          }}
          onEditBaby={(baby) => {
            setEditingBaby(baby);
            setBabyModalOpen(true);
          }}
          onAddBaby={() => {
            setEditingBaby(null);
            setBabyModalOpen(true);
          }}
        />

        {/* Non-intrusive offline connectivity bar */}
        {!store.isOnline && (
          <div className="px-4 py-2 bg-[#E09F67]/18 dark:bg-[#D89D6A]/20 border-b border-[#E09F67]/30 flex items-center gap-2 text-xs font-medium text-[#9A5D28] dark:text-[#F0C196]">
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>目前處於離線狀態，紀錄將暫存本機並於恢復連線後自動同步。</span>
          </div>
        )}

        {/* Main Scrollable Content Area */}
        <main className="flex-1 pb-24">
          {activeTab === 'daily' && (
            <DailyLogTab
              profile={store.activeBaby}
              handoverNote={store.activeHandover.note}
              handoverNoteUpdatedBy={store.activeHandover.updatedBy}
              handoverNoteUpdatedAt={store.activeHandover.updatedAt}
              logs={store.activeBabyLogs}
              caregiver={store.caregiver}
              selectedDateKey={selectedDateKey}
              todayKey={todayKey}
              minAllowedDateKey={store.minAllowedDateKey}
              viewDaysLimit={store.viewDaysLimit}
              activeSleep={store.activeSleep}
              onSelectDate={setSelectedDateKey}
              onSaveHandoverNote={(next) => {
                store.updateHandoverNote(next);
                showToast('已更新交接叮嚀');
              }}
              onSaveFeedReminderSettings={(patch) => {
                store.updateProfile(patch);
                const enabledCount = [
                  patch.feedReminderEnabled ? '喝奶' : null,
                  patch.supplementReminders &&
                  Object.values(patch.supplementReminders).some((r) => r.enabled)
                    ? '保健品打卡'
                    : null,
                  patch.tempReminder?.enabled ? '體溫測量' : null,
                ].filter(Boolean);
                showToast(
                  enabledCount.length > 0
                    ? `已儲存通知設定（已啟用：${enabledCount.join('、')}）`
                    : '已儲存通知設定（目前皆為關閉）'
                );
              }}
              onOpenQuickAdd={handleOpenQuickAdd}
              onOpenAiModal={handleOpenAiModal}
              onEditItem={handleEditItem}
              onDeleteItem={handleDeleteLog}
              onQuickRepeatMilk={handleQuickRepeatMilk}
              onQuickCheckSupplement={handleQuickCheckSupplement}
              onUncheckSupplement={handleUncheckSupplement}
              onStopSleepTimer={() => handleStopSleepTimer()}
              onCancelSleepTimer={() => {
                store.cancelSleepTimer();
                showToast('已取消本次睡眠計時');
              }}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsTab
              profile={store.activeBaby}
              logs={store.activeBabyLogs}
              isDark={isDark}
              activeTheme={activeTheme}
              onUpdateTargetMilk={(targetMl) => {
                store.updateProfile({ dailyMilkTargetMl: targetMl });
                showToast(`已更新每日目標奶量為 ${targetMl} ml`);
              }}
              onNavigateToDate={(dateKey) => {
                setSelectedDateKey(dateKey);
                setActiveTab('daily');
              }}
            />
          )}

          {activeTab === 'growth' && (
            <GrowthHealthTab
              profile={store.activeBaby}
              caregiver={store.caregiver}
              growth={store.activeBabyGrowth}
              vaccines={store.activeBabyVaccines}
              medical={store.activeBabyMedical}
              isDark={isDark}
              activeTheme={activeTheme}
              onUpsertGrowth={(rec) => {
                store.upsertGrowth(rec);
                showToast('已儲存生長量測紀錄');
              }}
              onDeleteGrowth={(id) => {
                store.deleteGrowth(id);
                showToast('已刪除生長量測');
              }}
              onUpdateVaccine={(vac) => {
                store.updateVaccine(vac);
              }}
              onUpsertMedical={(rec) => {
                store.upsertMedical(rec);
                showToast('已儲存就醫與用藥紀錄');
              }}
              onDeleteMedical={(id) => {
                store.deleteMedical(id);
                showToast('已刪除醫療紀錄');
              }}
            />
          )}

          {activeTab === 'family' && (
            <FamilySyncTab
              profile={store.activeBaby}
              caregiver={store.caregiver}
              customCaregivers={store.customCaregivers}
              members={store.members}
              currentRole={store.currentRole}
              isInviteMode={store.isInviteMode}
              viewDaysLimit={store.viewDaysLimit}
              gasUrl={store.gasUrl}
              syncKey={store.syncKey}
              geminiApiKey={store.geminiApiKey}
              isCloudMode={store.isCloudMode}
              isOnline={store.isOnline}
              syncStatus={store.syncStatus}
              lastSyncedAt={store.lastSyncedAt}
              syncError={store.syncError}
              offlineQueueCount={store.offlineQueueCount}
              themeMode={themeMode}
              isDark={isDark}
              dayThemeId={dayThemeId}
              nightThemeId={nightThemeId}
              onOpenEditBaby={(baby) => {
                setEditingBaby(baby);
                setBabyModalOpen(true);
              }}
              onOpenAddBaby={() => {
                setEditingBaby(null);
                setBabyModalOpen(true);
              }}
              onOpenAddMember={() => {
                setEditingMember(null);
                setMemberModalOpen(true);
              }}
              onEditMember={(member) => {
                setEditingMember(member);
                setMemberModalOpen(true);
              }}
              onToggleMemberStatus={(id) => {
                const target = store.members.find((m) => m.id === id);
                store.toggleMemberStatus(id);
                if (target) {
                  showToast(
                    target.status === 'active'
                      ? `已停用「${target.name}」的連結（過往紀錄 100% 保留）`
                      : `已重新啟用「${target.name}」的連結`
                  );
                }
              }}
              onDeleteMember={(id) => {
                const target = store.members.find((m) => m.id === id);
                store.deleteMember(id);
                showToast(
                  target
                    ? `已刪除「${target.name}」（過往紀錄與照片皆 100% 保留）`
                    : '已刪除成員（過往紀錄與照片皆 100% 保留）'
                );
              }}
              onCopyInviteLink={(member) => void handleCopyInviteLink(member)}
              onPreviewMember={(member) => {
                store.enterMemberPreview(member);
                setActiveTab('daily');
                showToast(`已切換為「${member.name}」視角預覽`);
              }}
              onApplyInviteSession={(session) => {
                store.applyInviteSession(session);
                showToast('已套用專屬邀請連結權限');
              }}
              onExitInviteSession={() => {
                store.exitInviteSession();
                showToast('已離開邀請連結，切回管理員檢視');
              }}
              onSelectCaregiver={(name) => {
                store.setCaregiver(name);
                showToast(`已切換操作者為「${name}」`);
              }}
              onAddCustomCaregiver={(name) => {
                store.addCustomCaregiver(name);
                showToast(`已新增並切換為「${name}」`);
              }}
              onSetGasUrl={store.setGasUrl}
              onSetSyncKey={store.setSyncKey}
              onSetGeminiApiKey={store.setGeminiApiKey}
              onTestAndSync={store.pullFromCloud}
              onPushNow={store.pushNow}
              onSetThemeMode={setThemeMode}
              onSelectDayTheme={handleSelectDayTheme}
              onSelectNightTheme={handleSelectNightTheme}
              onResetDemo={() => {
                store.resetToDemoData();
                setSelectedDateKey(todayKey);
                showToast('已重設為體驗範例資料');
              }}
              onArchiveAndClearDemo={async () => {
                const res = await store.archiveAndClearDemoData();
                setSelectedDateKey(todayKey);
                showToast(res.message);
                return res;
              }}
            />
          )}

          {/* Subtle Creator Footer */}
          <footer className="px-4 pt-3 pb-4 text-center text-[11px] tracking-wide text-[#8A9890] dark:text-[#6D7872]">
            Ricky Lin 知知的爸爸製作
          </footer>
        </main>

        <BottomNav activeTab={activeTab} onChange={setActiveTab} />

        {/* Quick Entry / Edit Bottom Sheet */}
        <QuickEntrySheet
          open={sheetOpen}
          entryType={sheetType}
          editingItem={editingItem}
          selectedDateKey={selectedDateKey}
          todayKey={todayKey}
          caregiver={store.caregiver}
          isCloudMode={store.isCloudMode}
          dayVitaminD3Count={dayVitaminD3Count}
          activeSleep={store.activeSleep}
          quickTags={store.quickTags}
          lastMilkDefaults={lastMilkDefaults}
          tempReminder={store.activeBaby.tempReminder}
          onSaveTempReminder={(cfg) => {
            store.updateProfile({ tempReminder: cfg });
            if (!cfg.enabled) {
              showToast('已關閉體溫測量提醒');
            } else if (cfg.mode === 'vaccine_4h') {
              showToast('已開啟疫苗後每 4 小時體溫追蹤（持續 48 小時）');
            } else {
              showToast(`已開啟每日體溫提醒（${cfg.times.join('、')}）`);
            }
          }}
          onClose={() => {
            setSheetOpen(false);
            setEditingItem(null);
          }}
          onSave={handleSaveLog}
          onDelete={handleDeleteLog}
          onStartSleepTimer={() => {
            store.startSleepTimer();
            showToast('開始睡眠計時');
          }}
          onStopSleepTimer={handleStopSleepTimer}
          onUpdateQuickTags={(cat, tags) => {
            store.updateQuickTags(cat, tags);
          }}
          onResetQuickTagsCategory={(cat) => {
            store.resetQuickTagsCategory(cat);
            showToast('已恢復此類別預設快捷選項');
          }}
        />

        {/* AI Smart Voice / Text Multi-Log Splitter Modal */}
        <AiSmartLogModal
          open={aiModalOpen}
          initialMode={aiModalMode}
          selectedDateKey={selectedDateKey}
          todayKey={todayKey}
          caregiver={store.caregiver}
          geminiApiKey={store.geminiApiKey}
          onClose={() => setAiModalOpen(false)}
          onConfirmLogs={(items) => {
            store.addMultipleLogs(items);
            showToast(`AI 已成功寫入 ${items.length} 筆紀錄`);
          }}
        />

        {/* Add / Edit Baby Profile Modal */}
        <BabyProfileModal
          open={babyModalOpen}
          editingBaby={editingBaby}
          canDelete={store.babies.length > 1}
          onClose={() => {
            setBabyModalOpen(false);
            setEditingBaby(null);
          }}
          onSave={(baby) => {
            store.upsertBaby(baby);
            showToast(editingBaby ? `已更新「${baby.name}」檔案` : `已新增寶寶「${baby.name}」`);
          }}
          onDelete={(babyId) => {
            store.deleteBaby(babyId);
            showToast('已移除寶寶檔案');
          }}
        />

        {/* Add / Edit Member Permissions Modal */}
        <MemberModal
          open={memberModalOpen}
          editingMember={editingMember}
          onClose={() => {
            setMemberModalOpen(false);
            setEditingMember(null);
          }}
          onSave={(member) => {
            store.upsertMember(member);
            showToast(
              editingMember
                ? `已更新「${member.name}」的權限設定`
                : `已建立「${member.name}」並產生專屬邀請連結`
            );
          }}
          onDelete={(memberId) => {
            store.deleteMember(memberId);
            showToast('已刪除成員（過往紀錄與照片皆 100% 保留）');
          }}
        />

        {/* Quick 10-Theme Palette Picker Modal */}
        <ThemePickerModal
          open={themePickerOpen}
          themeMode={themeMode}
          isDark={isDark}
          dayThemeId={dayThemeId}
          nightThemeId={nightThemeId}
          onClose={() => setThemePickerOpen(false)}
          onSetThemeMode={setThemeMode}
          onSelectDayTheme={handleSelectDayTheme}
          onSelectNightTheme={handleSelectNightTheme}
        />

        {/* Subtle Floating Toast */}
        {toastMsg && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-theme-text text-theme-bg text-xs font-semibold shadow-lg whitespace-nowrap"
          >
            {toastMsg}
          </div>
        )}
      </div>
    </div>
  );
}
