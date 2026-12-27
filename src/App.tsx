import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, Camera, Eye, MessageCircle, WifiOff, X } from 'lucide-react';
import { AnalyticsTab } from './components/AnalyticsTab';
import { AlbumExternalJumpTarget, BabyAlbumTab } from './components/BabyAlbumTab';
import { BabyProfileModal } from './components/BabyProfileModal';
import { BabySwitcherBar } from './components/BabySwitcherBar';
import { BottomNav } from './components/BottomNav';
import { ChristmasSnowfallOverlay } from './components/ChristmasDecor';
import { DailyLogTab } from './components/DailyLogTab';
import { DisabledAccessScreen } from './components/DisabledAccessScreen';
import { FamilySyncTab } from './components/FamilySyncTab';
import { GrowthHealthTab } from './components/GrowthHealthTab';
import { InviteConfirmModal } from './components/InviteConfirmModal';
import { MemberModal } from './components/MemberModal';
import { PhotoCommentsSheet } from './components/PhotoCommentsSheet';
import { PhotoDeleteConfirmModal, PhotoEditModal } from './components/PhotoEditModal';
import { PhotoLightboxModal } from './components/PhotoLightboxModal';
import { QuickEntrySheet } from './components/QuickEntrySheet';
import { ThemePickerModal } from './components/ThemePickerModal';
import { TopBar } from './components/TopBar';
import { UpdatePromptBanner } from './components/UpdatePromptBanner';
import { WhatsNewModal } from './components/WhatsNewModal';
import { WorkspaceSwitcherModal } from './components/WorkspaceSwitcherModal';
import { normalizeVersionTag } from './data/appVersion';
import { getDayThemeById, getNightThemeById } from './data/themes';
import { useAppUpdate } from './hooks/useAppUpdate';
import { mapAllowedTabsToNavTabKeys, useBabyStore } from './hooks/useBabyStore';
import { useChristmasTheme } from './hooks/useChristmasTheme';
import { useCollabNotify } from './hooks/useCollabNotify';
import { useThemeMode } from './hooks/useThemeMode';
import {
  BabyProfile,
  DailyLogItem,
  DayThemeId,
  FamilyMember,
  LogType,
  MedicineLogItem,
  MemberRole,
  MilkLogItem,
  NightThemeId,
  TabKey,
} from './types/baby';
import { toLocalDateKey } from './utils/formatters';
import { handleDriveImageError } from './utils/imageCompress';
import {
  applyCaptionUpdateToLog,
  applyPhotoUpdateToLog,
  buildLineShareUrl,
  extractPhotoEntries,
  PhotoEntry,
} from './utils/photoEntries';

interface ToastState {
  id: number;
  msg: string;
  lineShareUrl?: string;
}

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

  const [babyModalOpen, setBabyModalOpen] = useState(false);
  const [editingBaby, setEditingBaby] = useState<BabyProfile | null>(null);

  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<FamilyMember | null>(null);
  const [themePickerOpen, setThemePickerOpen] = useState(false);
  const [workspaceSwitcherOpen, setWorkspaceSwitcherOpen] = useState(false);
  const [joiningInvite, setJoiningInvite] = useState(false);

  const [collabLightboxIndex, setCollabLightboxIndex] = useState<number | null>(null);
  const [collabCommentsPhotoId, setCollabCommentsPhotoId] = useState<string | null>(null);
  const [collabEditingPhoto, setCollabEditingPhoto] = useState<PhotoEntry | null>(null);
  const [collabDeletingPhoto, setCollabDeletingPhoto] = useState<PhotoEntry | null>(null);
  const [albumJumpTarget, setAlbumJumpTarget] = useState<AlbumExternalJumpTarget | null>(null);
  const [isPhotoCaptionEditing, setIsPhotoCaptionEditing] = useState(false);
  const [isWellBabyScheduleEditing, setIsWellBabyScheduleEditing] = useState(false);
  const [showUpdateOfflineGuard, setShowUpdateOfflineGuard] = useState(false);
  const [isSyncingBeforeUpdate, setIsSyncingBeforeUpdate] = useState(false);
  const [snowBurstKey, setSnowBurstKey] = useState(0);

  const christmas = useChristmasTheme();
  const collabNotify = useCollabNotify();
  const appUpdate = useAppUpdate();
  const caregiverRef = useRef('媽媽');
  const roleRef = useRef<MemberRole>('admin');
  const memberIdRef = useRef<string>('');
  const babyNameRef = useRef('寶寶');

  const { processPulledLogs, markLocalCommentSeen, activeBanner, dismissBanner } = collabNotify;

  const handleCloudPullData = useCallback(
    (pulledLogs: DailyLogItem[], info: { isReset: boolean; workspaceId: string }) => {
      processPulledLogs(pulledLogs, caregiverRef.current, {
        isReset: info.isReset,
        role: roleRef.current,
        babyName: babyNameRef.current,
        currentMemberId: memberIdRef.current,
        workspaceId: info.workspaceId,
      });
    },
    [processPulledLogs]
  );

  const handleLocalCommentsSaved = useCallback(
    (commentIds: string[], workspaceId: string) => {
      markLocalCommentSeen(commentIds, workspaceId);
    },
    [markLocalCommentSeen]
  );

  const isAnyEditModalOpen =
    sheetOpen ||
    babyModalOpen ||
    memberModalOpen ||
    isPhotoCaptionEditing ||
    isWellBabyScheduleEditing ||
    collabCommentsPhotoId !== null ||
    collabEditingPhoto !== null ||
    collabDeletingPhoto !== null;
  const store = useBabyStore({
    pauseBackgroundSync: isAnyEditModalOpen,
    onCloudPullData: handleCloudPullData,
    onLocalCommentsSaved: handleLocalCommentsSaved,
  });
  caregiverRef.current = store.caregiver;
  roleRef.current = store.currentRole;
  memberIdRef.current = store.currentMemberId;
  babyNameRef.current = store.activeBaby.name;
  const isViewer = store.currentRole === 'viewer';

  const todayKey = toLocalDateKey(new Date());
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const mainContentRef = useRef<HTMLElement | null>(null);

  const scrollPageToTop = useCallback(() => {
    try {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    } catch {
      window.scrollTo(0, 0);
    }
    if (document.documentElement) {
      document.documentElement.scrollTop = 0;
    }
    if (document.body) {
      document.body.scrollTop = 0;
    }
    if (mainContentRef.current) {
      mainContentRef.current.scrollTop = 0;
      const innerScrollables = mainContentRef.current.querySelectorAll<HTMLElement>(
        '[class*="overflow-y-auto"]'
      );
      innerScrollables.forEach((el) => {
        el.scrollTop = 0;
      });
    }
  }, []);

  // Reset scroll to top on every tab switch (including iPhone Safari & standalone PWA mode)
  useEffect(() => {
    scrollPageToTop();
    const rafId = window.requestAnimationFrame(() => {
      scrollPageToTop();
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [activeTab, scrollPageToTop]);

  // Auto-dismiss incoming collaboration banner after 10 seconds
  useEffect(() => {
    if (!activeBanner) return;
    const id = window.setTimeout(() => {
      dismissBanner();
    }, 10_000);
    return () => window.clearTimeout(id);
  }, [activeBanner, dismissBanner]);

  // Enforce collaborator date window if active member has viewDaysLimit
  useEffect(() => {
    if (store.minAllowedDateKey && selectedDateKey < store.minAllowedDateKey) {
      setSelectedDateKey(todayKey);
    }
  }, [store.minAllowedDateKey, selectedDateKey, todayKey]);

  // Enforce per-member allowedTabs route guard: redirect to first allowed tab if current tab is not permitted
  useEffect(() => {
    if (!store.allowedNavTabs.includes(activeTab)) {
      setActiveTab(store.allowedNavTabs[0] || 'family');
    }
  }, [activeTab, store.allowedNavTabs]);

  const showToast = useCallback((msg: string, lineShareUrl?: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    const id = Date.now();
    setToast({ id, msg, lineShareUrl });
    const durationMs = lineShareUrl ? 6500 : 2500;
    toastTimerRef.current = window.setTimeout(() => {
      setToast((curr) => (curr && curr.id === id ? null : curr));
      toastTimerRef.current = null;
    }, durationMs);
  }, []);

  const dismissToast = () => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  };

  const allActiveBabyPhotos = useMemo(
    () => extractPhotoEntries(store.activeBabyLogs),
    [store.activeBabyLogs]
  );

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
      breastMilkMl: latest.breastMilkMl,
      formulaMl: latest.formulaMl,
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

  const maybeLineShareUrl = (item: DailyLogItem): string | undefined => {
    if (!collabNotify.settings.showLineShareAfterSave) return undefined;
    return buildLineShareUrl(store.activeBaby.name, store.caregiver, item);
  };

  const handleOpenQuickAdd = (type: LogType) => {
    if (isViewer) return;
    setEditingItem(null);
    setSheetType(type);
    setSheetOpen(true);
  };

  const handleEditItem = (item: DailyLogItem) => {
    if (isViewer) return;
    setEditingItem(item);
    setSheetType(item.type);
    setSheetOpen(true);
  };

  const handleSaveLog = (item: DailyLogItem) => {
    if (isViewer) return;
    const isNew = !editingItem;
    store.upsertLog(item);
    collabNotify.markLocalSaveSeen(item.timestamp, store.activeWorkspaceId);
    showToast(
      isNew ? '已儲存新紀錄' : '已更新紀錄',
      isNew ? maybeLineShareUrl(item) : undefined
    );
  };

  const handleDeleteLog = (id: string) => {
    if (isViewer) return;
    store.deleteLog(id);
    showToast('已刪除紀錄');
  };

  const handleSavePhotoNote = (log: DailyLogItem, nextNote: string) => {
    if (isViewer) return;
    const updated = applyCaptionUpdateToLog(log, nextNote);
    store.upsertLog(updated);
    collabNotify.markLocalSaveSeen(updated.timestamp, store.activeWorkspaceId);
    showToast(store.isCloudMode ? '已儲存照片備註並同步至雲端' : '已儲存照片備註');
  };

  const handleUpdatePhoto = (
    log: DailyLogItem,
    updates: { timestamp: string; caption: string }
  ) => {
    if (isViewer) return;
    const updated = applyPhotoUpdateToLog(log, updates);
    store.upsertLog(updated);
    collabNotify.markLocalSaveSeen(updated.timestamp, store.activeWorkspaceId);
    showToast(
      store.isCloudMode
        ? '已更新照片日期與備註並同步至雲端'
        : '已更新照片日期與備註並重新排序'
    );
  };

  const handleQuickRepeatMilk = (item: MilkLogItem) => {
    if (isViewer) return;
    store.upsertLog(item);
    collabNotify.markLocalSaveSeen(item.timestamp, store.activeWorkspaceId);
    showToast('已快速寫入一餐相同規格', maybeLineShareUrl(item));
  };

  const handleQuickCheckSupplement = (supplementName: string) => {
    if (isViewer) return;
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
    collabNotify.markLocalSaveSeen(log.timestamp, store.activeWorkspaceId);
    showToast(`已完成「${supplementName}」打卡！`, maybeLineShareUrl(log));
  };

  const handleUncheckSupplement = (supplementName: string, logIds: string[]) => {
    if (isViewer) return;
    logIds.forEach((id) => store.deleteLog(id));
    showToast(`已取消「${supplementName}」的打卡紀錄`);
  };

  const handleStopSleepTimer = (note?: string) => {
    if (isViewer) return;
    const saved = store.stopSleepTimer(note);
    if (saved) {
      collabNotify.markLocalSaveSeen(saved.timestamp, store.activeWorkspaceId);
      showToast('已結束計時並儲存睡眠紀錄', maybeLineShareUrl(saved));
    }
  };

  const handleAddPhotoComment = async (logId: string, text: string) => {
    const res = await store.addPhotoComment(logId, text);
    if (!res.ok) {
      showToast(`⚠️ ${res.error || '留言送出失敗，請稍後再試'}`);
    }
    return res;
  };

  const handleEditPhotoComment = async (logId: string, commentId: string, text: string) => {
    const res = await store.editPhotoComment(logId, commentId, text);
    if (!res.ok) {
      showToast(`⚠️ ${res.error || '更新留言失敗，請稍後再試'}`);
    }
    return res;
  };

  const handleDeletePhotoComment = async (logId: string, commentId: string) => {
    const res = await store.deletePhotoComment(logId, commentId);
    if (!res.ok) {
      showToast(`⚠️ ${res.error || '刪除留言失敗，請稍後再試'}`);
    }
    return res;
  };

  const handleClickCollabBanner = () => {
    const alert = collabNotify.activeBanner;
    if (!alert) return;
    collabNotify.dismissBanner();

    // New comment toast -> switch to Baby Album, open photo Lightbox, and auto-expand comments drawer
    if (alert.isComment && alert.commentLogId) {
      if (store.allowedNavTabs.includes('album')) {
        setActiveTab('album');
        setAlbumJumpTarget({ logId: alert.commentLogId, openComments: true });
        return;
      }
      const idx = allActiveBabyPhotos.findIndex((p) => p.id === alert.commentLogId);
      if (idx >= 0) {
        setCollabLightboxIndex(idx);
        setCollabCommentsPhotoId(alert.commentLogId);
      }
      return;
    }

    if (alert.isPhoto) {
      const idx = allActiveBabyPhotos.findIndex((p) => p.id === alert.log.id);
      if (idx >= 0) {
        setCollabLightboxIndex(idx);
        return;
      }
      if (store.allowedNavTabs.includes('album')) {
        setActiveTab('album');
      }
      return;
    }

    const logDateKey = toLocalDateKey(new Date(alert.log.timestamp));
    if (!store.minAllowedDateKey || logDateKey >= store.minAllowedDateKey) {
      setSelectedDateKey(logDateKey);
    }
    if (store.allowedNavTabs.includes('daily')) {
      setActiveTab('daily');
    }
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

  const handleCopyMemberToken = async (member: FamilyMember) => {
    const token = member.token || '';
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = token;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    showToast(`已複製「${member.name}」的專屬金鑰！`);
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
        {/* Lightweight Pure-CSS Snowfall Overlay (pointer-events: none) */}
        {christmas.isChristmasActive && (
          <ChristmasSnowfallOverlay burstKey={snowBurstKey} />
        )}

        {/* Top Floating Incoming Collaboration Notification Banner */}
        {collabNotify.activeBanner && (
          <div
            role="status"
            aria-live="polite"
            className="fixed top-3 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-24px)] max-w-[424px] rounded-2xl bg-theme-card border-2 border-theme-accent shadow-[0_10px_30px_rgba(47,62,54,0.22)] p-3 flex items-center gap-3"
          >
            <button
              type="button"
              onClick={handleClickCollabBanner}
              className="flex items-center gap-3 flex-1 min-w-0 text-left focus-visible:outline-none"
            >
              {collabNotify.activeBanner.photoSrc ? (
                <div className="w-11 h-11 rounded-xl overflow-hidden border border-theme-border shrink-0 bg-theme-bg">
                  <img
                    src={collabNotify.activeBanner.photoSrc}
                    alt="協作新照片預覽"
                    referrerPolicy="no-referrer"
                    onError={handleDriveImageError}
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="w-10 h-10 rounded-xl bg-theme-accent/15 text-theme-accent flex items-center justify-center shrink-0">
                  {collabNotify.activeBanner.isPhoto ? (
                    <Camera className="w-5 h-5" />
                  ) : (
                    <Bell className="w-5 h-5" />
                  )}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-theme-text truncate">
                  {collabNotify.activeBanner.title}
                </div>
                <div className="text-[11px] text-theme-accent-strong font-medium truncate mt-0.5">
                  {collabNotify.activeBanner.subtitle}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={collabNotify.dismissBanner}
              aria-label="關閉協作通知"
              className="w-8 h-8 rounded-full flex items-center justify-center text-theme-muted hover:bg-theme-hover shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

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
          workspaceCount={store.savedWorkspaces.length}
          onOpenWorkspaceSwitcher={() => setWorkspaceSwitcherOpen(true)}
          onCycleTheme={cycleThemeMode}
          onOpenThemePicker={() => setThemePickerOpen(true)}
          onSyncBadgeClick={() => setActiveTab('family')}
          onManualRefresh={async () => {
            const res = await store.pullFromCloud();
            showToast(res.ok ? '已強制拉取最新雲端資料' : res.message);
          }}
        />

        {/* Top Multi-Baby Capsule Switcher (visible across all 5 tabs including Album) */}
        <BabySwitcherBar
          babies={store.babies}
          activeBabyId={store.activeBaby.id}
          canManageBabies={store.currentRole === 'admin'}
          isChristmasActive={christmas.isChristmasActive}
          onTriggerSnowBurst={() => setSnowBurstKey((k) => k + 1)}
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

        {/* Warm Read-Only Status Banner for Viewer Role */}
        {isViewer && (
          <div
            role="status"
            className="px-4 py-2 bg-[#6D8EA0]/12 dark:bg-[#80A2B5]/16 border-b border-[#6D8EA0]/25 flex items-center gap-2 text-xs font-medium text-[#3C6073] dark:text-[#B4D3E3]"
          >
            <Eye className="w-3.5 h-3.5 shrink-0" />
            <span className="leading-snug">
              目前為「{store.caregiver}（僅檢視模式）」・可隨時瀏覽{store.activeBaby.name}最新動態與相簿
            </span>
          </div>
        )}

        {/* Non-intrusive offline connectivity bar */}
        {!store.isOnline && (
          <div className="px-4 py-2 bg-[#E09F67]/18 dark:bg-[#D89D6A]/20 border-b border-[#E09F67]/30 flex items-center gap-2 text-xs font-medium text-[#9A5D28] dark:text-[#F0C196]">
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>目前處於離線狀態，紀錄將暫存本機並於恢復連線後自動同步。</span>
          </div>
        )}

        {/* Main Scrollable Content Area */}
        <main ref={mainContentRef} className="flex-1 pb-24">
          {activeTab === 'daily' && store.allowedNavTabs.includes('daily') && (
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
              isChristmasActive={christmas.isChristmasActive}
              isViewer={isViewer}
              onSelectDate={setSelectedDateKey}
              onSaveHandoverNote={(next) => {
                if (isViewer) return;
                store.updateHandoverNote(next);
                showToast('已更新交接叮嚀');
              }}
              onSaveFeedReminderSettings={(patch) => {
                if (isViewer) return;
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
              onOpenAlbumTab={() => {
                if (store.allowedNavTabs.includes('album')) {
                  setActiveTab('album');
                }
              }}
              onEditItem={handleEditItem}
              onDeleteItem={handleDeleteLog}
              onSavePhotoNote={handleSavePhotoNote}
              onUpdatePhoto={handleUpdatePhoto}
              onPhotoEditingChange={setIsPhotoCaptionEditing}
              onQuickRepeatMilk={handleQuickRepeatMilk}
              onQuickCheckSupplement={handleQuickCheckSupplement}
              onUncheckSupplement={handleUncheckSupplement}
              onStopSleepTimer={() => handleStopSleepTimer()}
              onCancelSleepTimer={() => {
                if (isViewer) return;
                store.cancelSleepTimer();
                showToast('已取消本次睡眠計時');
              }}
            />
          )}

          {activeTab === 'album' && store.allowedNavTabs.includes('album') && (
            <BabyAlbumTab
              workspaceId={store.activeWorkspaceId}
              profile={store.activeBaby}
              logs={store.activeBabyLogs}
              isViewer={isViewer}
              currentRole={store.currentRole}
              currentMemberId={store.currentMemberId}
              currentCaregiver={store.caregiver}
              externalJumpTarget={albumJumpTarget}
              onConsumedExternalJump={() => setAlbumJumpTarget(null)}
              onOpenQuickPhoto={() => handleOpenQuickAdd('photo')}
              onSavePhotoNote={handleSavePhotoNote}
              onUpdatePhoto={handleUpdatePhoto}
              onDeletePhoto={handleDeleteLog}
              onAddComment={handleAddPhotoComment}
              onEditComment={handleEditPhotoComment}
              onDeleteComment={handleDeletePhotoComment}
              onEditingChange={setIsPhotoCaptionEditing}
            />
          )}

          {activeTab === 'analytics' && store.allowedNavTabs.includes('analytics') && (
            <AnalyticsTab
              profile={store.activeBaby}
              logs={store.activeBabyLogs}
              isDark={isDark}
              activeTheme={activeTheme}
              isViewer={isViewer}
              onUpdateTargetMilk={(targetMl) => {
                if (isViewer) return;
                store.updateProfile({ dailyMilkTargetMl: targetMl });
                showToast(`已更新每日目標奶量為 ${targetMl} ml`);
              }}
              onNavigateToDate={(dateKey) => {
                if (store.allowedNavTabs.includes('daily')) {
                  setSelectedDateKey(dateKey);
                  setActiveTab('daily');
                }
              }}
            />
          )}

          {activeTab === 'growth' && store.allowedNavTabs.includes('growth') && (
            <GrowthHealthTab
              profile={store.activeBaby}
              caregiver={store.caregiver}
              growth={store.activeBabyGrowth}
              vaccines={store.activeBabyVaccines}
              vaccineChecklist={store.activeBabyVaccineChecklist}
              customSchedules={store.activeBabyCustomSchedules}
              medical={store.activeBabyMedical}
              isDark={isDark}
              activeTheme={activeTheme}
              isViewer={isViewer}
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
              onUpdateVaccineChecklist={(milestoneId, entry) => {
                const prevEntry = store.activeBabyVaccineChecklist[milestoneId];
                store.updateVaccineChecklist(milestoneId, entry);
                if (entry.completed) {
                  showToast(
                    store.isCloudMode
                      ? '已完成健兒門診／疫苗打卡並同步雲端'
                      : '已完成健兒門診／疫苗打卡'
                  );
                } else if (prevEntry?.completed) {
                  showToast('已取消該項打卡紀錄');
                } else if (entry.scheduledDate || entry.scheduledNote) {
                  showToast(
                    store.isCloudMode
                      ? '已更新預約日期與備註並同步雲端'
                      : '已更新預約日期與備註'
                  );
                } else {
                  showToast('已回復系統建議日期');
                }
              }}
              onUpsertCustomSchedule={(item) => {
                const exists = store.activeBabyCustomSchedules.some((c) => c.id === item.id);
                store.upsertCustomWellBabyItem(item);
                if (item.completed) {
                  showToast(
                    store.isCloudMode
                      ? '已完成自訂排程打卡並同步雲端'
                      : '已完成自訂排程打卡'
                  );
                } else {
                  showToast(
                    exists
                      ? store.isCloudMode
                        ? '已更新門診／疫苗排程並同步雲端'
                        : '已更新門診／疫苗排程'
                      : store.isCloudMode
                        ? '已新增門診／疫苗排程並同步雲端'
                        : '已新增門診／疫苗排程'
                  );
                }
              }}
              onDeleteCustomSchedule={(id) => {
                store.deleteCustomWellBabyItem(id);
                showToast(
                  store.isCloudMode
                    ? '已刪除自訂門診／疫苗並同步雲端'
                    : '已刪除自訂門診／疫苗'
                );
              }}
              onCalendarDownloaded={(title) => {
                showToast(`已下載「${title}」行事曆（.ics），點擊可加入行事曆`);
              }}
              onScheduleEditingChange={setIsWellBabyScheduleEditing}
              onUpsertMedical={(rec, syncedGrowth) => {
                store.upsertMedical(rec, syncedGrowth);
                showToast(
                  syncedGrowth
                    ? '已儲存就醫紀錄並同步更新生長曲線'
                    : '已儲存就醫與用藥紀錄'
                );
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
              collabNotifySettings={collabNotify.settings}
              notifPermission={collabNotify.notifPermission}
              onUpdateCollabNotifySettings={collabNotify.updateSettings}
              onRequestNotifPermission={collabNotify.requestNotificationPermission}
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
              onUpsertMember={(member, toastMsg) => {
                store.upsertMember(member);
                showToast(toastMsg || `已更新「${member.name}」的權限設定並同步`);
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
              onBuildInviteUrl={store.buildInviteUrl}
              onCopyInviteLink={(member) => void handleCopyInviteLink(member)}
              onCopyMemberToken={(member) => void handleCopyMemberToken(member)}
              onPreviewMember={(member) => {
                store.enterMemberPreview(member);
                const previewNavTabs = mapAllowedTabsToNavTabKeys(member.allowedTabs, member.role);
                setActiveTab(previewNavTabs[0] || 'family');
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
              isChristmasActive={christmas.isChristmasActive}
              isChristmasSeason={christmas.isChristmasSeason}
              christmasPreference={christmas.preference}
              onToggleChristmas={() => {
                const nextOn = !christmas.isChristmasActive;
                christmas.toggleChristmas();
                showToast(nextOn ? '已開啟聖誕節限定裝飾' : '已關閉聖誕裝飾，恢復北歐原樣');
              }}
              onResetChristmasAuto={() => {
                christmas.resetToAutoSchedule();
                showToast('已恢復聖誕裝飾自動日期排程（12/16 – 1/1）');
              }}
              onResetDemo={() => {
                store.resetToDemoData();
                collabNotify.resetWatermark([], store.activeWorkspaceId);
                setSelectedDateKey(todayKey);
                showToast('已重設為體驗範例資料');
              }}
              onArchiveAndClearDemo={async () => {
                const res = await store.archiveAndClearDemoData();
                collabNotify.resetWatermark(store.activeBabyLogs, store.activeWorkspaceId);
                setSelectedDateKey(todayKey);
                showToast(res.message);
                return res;
              }}
              workspaces={store.savedWorkspaces}
              activeWorkspaceId={store.activeWorkspaceId}
              onOpenWorkspaceSwitcher={() => setWorkspaceSwitcherOpen(true)}
              appVersion={appUpdate.appVersion}
              remoteVersion={appUpdate.remoteVersion}
              remoteTitle={appUpdate.remoteTitle}
              currentReleaseHighlights={appUpdate.currentRelease.highlights}
              hasAppUpdate={appUpdate.hasUpdate}
              isCheckingUpdate={appUpdate.isChecking}
              isUpdatingApp={appUpdate.isUpdating}
              onCheckAppUpdate={async () => {
                const res = await appUpdate.checkForUpdate({ manual: true });
                if (res.status === 'update-available') {
                  const nextVer = res.remoteRelease?.version
                    ? normalizeVersionTag(res.remoteRelease.version)
                    : null;
                  const nextTitle = res.remoteRelease?.title;
                  showToast(
                    nextTitle
                      ? `發現新版本${nextVer ? ` (${nextVer})` : ''}：${nextTitle}`
                      : `偵測到新版本${nextVer ? ` (${nextVer})` : ''}，點選「立即更新」即可無痛升級`
                  );
                } else if (res.status === 'up-to-date') {
                  showToast(`目前已是最新版本（${normalizeVersionTag(appUpdate.appVersion)}）`);
                } else if (res.status === 'offline') {
                  showToast('目前處於離線狀態，無法檢查新版本');
                } else {
                  showToast('暫時無法檢查更新，請稍後再試');
                }
              }}
              onApplyAppUpdate={() => {
                if (store.offlineQueueCount > 0) {
                  setShowUpdateOfflineGuard(true);
                } else {
                  void appUpdate.applyUpdate();
                }
              }}
              onOpenWhatsNew={appUpdate.openWhatsNew}
              onClearCacheAndResync={async () => {
                const res = await store.clearLocalCacheAndResync();
                showToast(res.message);
                if (res.ok && res.shouldReload) {
                  window.setTimeout(() => {
                    try {
                      const url = new URL(window.location.href);
                      url.searchParams.set('_updated', String(Date.now()));
                      window.location.replace(url.toString());
                    } catch {
                      window.location.reload();
                    }
                  }, 900);
                }
                return res;
              }}
            />
          )}

          {/* Subtle Creator Footer */}
          <footer className="px-4 pt-3 pb-4 text-center text-[11px] tracking-wide text-[#8A9890] dark:text-[#6D7872]">
            Ricky Lin 知知的爸爸製作
          </footer>
        </main>

        {/* Warm Floating PWA Update Prompt Banner (previews remote title before reload) */}
        <UpdatePromptBanner
          visible={appUpdate.showUpdateBanner}
          remoteVersion={appUpdate.remoteVersion}
          remoteTitle={appUpdate.remoteTitle}
          isUpdating={appUpdate.isUpdating}
          offlineQueueCount={store.offlineQueueCount}
          onUpdateNow={() => {
            if (store.offlineQueueCount > 0) {
              setShowUpdateOfflineGuard(true);
            } else {
              void appUpdate.applyUpdate();
            }
          }}
          onDismiss={appUpdate.dismissBanner}
        />

        {/* Offline Pending Queue Guard Modal Before PWA Update */}
        {showUpdateOfflineGuard && (
          <div
            className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-xs flex items-center justify-center p-5"
            onClick={() => setShowUpdateOfflineGuard(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="update-offline-guard-title"
              className="w-full max-w-xs rounded-2xl bg-theme-card border border-theme-border p-5 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="space-y-2">
                <h3
                  id="update-offline-guard-title"
                  className="text-base font-bold text-theme-text leading-snug"
                >
                  ⚠️ 更新前偵測到離線待同步紀錄
                </h3>
                <p className="text-xs text-theme-muted leading-relaxed">
                  目前尚有 {store.offlineQueueCount} 筆離線待同步紀錄尚未上傳至雲端。建議先點「立即同步」再進行版本更新，避免重新整理時遺失未上傳的資料。
                </p>
              </div>

              <div className="space-y-2">
                {store.isCloudMode && store.isOnline && (
                  <button
                    type="button"
                    disabled={isSyncingBeforeUpdate}
                    onClick={async () => {
                      setIsSyncingBeforeUpdate(true);
                      try {
                        const ok = await store.pushNow();
                        if (ok) {
                          setShowUpdateOfflineGuard(false);
                          showToast('✅ 離線紀錄已同步完成，現在可以安心更新！');
                        } else {
                          showToast('同步尚未完成，請確認網路狀態後再試');
                        }
                      } finally {
                        setIsSyncingBeforeUpdate(false);
                      }
                    }}
                    className="w-full min-h-[42px] rounded-xl bg-theme-accent text-white text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform disabled:opacity-65"
                  >
                    <span>{isSyncingBeforeUpdate ? '正在同步中...' : '先立即同步'}</span>
                  </button>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowUpdateOfflineGuard(false)}
                    className="flex-1 min-h-[42px] rounded-xl bg-theme-bg border border-theme-border text-xs font-semibold text-theme-text hover:bg-theme-hover active:scale-[0.98] transition-transform"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowUpdateOfflineGuard(false);
                      void appUpdate.applyUpdate();
                    }}
                    className="flex-1 min-h-[42px] rounded-xl bg-[#D05A4B] text-white text-xs font-bold active:scale-[0.98] transition-transform"
                  >
                    仍要立即更新
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Post-Update What's New Modal (auto-opens once per new version + replayable in Settings) */}
        <WhatsNewModal
          open={appUpdate.showWhatsNew}
          release={appUpdate.currentRelease}
          onClose={appUpdate.closeWhatsNew}
        />

        <BottomNav
          activeTab={activeTab}
          allowedTabs={store.allowedNavTabs}
          isChristmasActive={christmas.isChristmasActive}
          onChange={(nextTab) => {
            if (!store.allowedNavTabs.includes(nextTab)) return;
            if (nextTab === activeTab) {
              scrollPageToTop();
            } else {
              setActiveTab(nextTab);
            }
          }}
        />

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

        {/* Lightbox triggered directly from Incoming Collab Photo Notification */}
        <PhotoLightboxModal
          photos={allActiveBabyPhotos}
          currentIndex={collabLightboxIndex}
          babyName={store.activeBaby.name}
          babyBirthDate={store.activeBaby.birthDate}
          onChangeIndex={setCollabLightboxIndex}
          onClose={() => setCollabLightboxIndex(null)}
          onSaveNote={isViewer ? undefined : handleSavePhotoNote}
          onEditPhoto={isViewer ? undefined : (entry) => setCollabEditingPhoto(entry)}
          onDeletePhoto={isViewer ? undefined : (entry) => setCollabDeletingPhoto(entry)}
          onOpenComments={(entry) => setCollabCommentsPhotoId(entry.id)}
          onEditingChange={setIsPhotoCaptionEditing}
        />

        <PhotoEditModal
          entry={collabEditingPhoto}
          onClose={() => setCollabEditingPhoto(null)}
          onSave={(entry, updates) => {
            handleUpdatePhoto(entry.log, updates);
            setCollabEditingPhoto(null);
            if (updates.timestamp !== entry.timestamp) {
              setCollabLightboxIndex(null);
            }
          }}
        />

        <PhotoDeleteConfirmModal
          entry={collabDeletingPhoto}
          onCancel={() => setCollabDeletingPhoto(null)}
          onConfirm={(entry) => {
            handleDeleteLog(entry.id);
            setCollabDeletingPhoto(null);
            if (collabCommentsPhotoId === entry.id) {
              setCollabCommentsPhotoId(null);
            }
            if (allActiveBabyPhotos.length <= 1) {
              setCollabLightboxIndex(null);
            } else if (
              collabLightboxIndex !== null &&
              collabLightboxIndex >= allActiveBabyPhotos.length - 1
            ) {
              setCollabLightboxIndex(Math.max(0, allActiveBabyPhotos.length - 2));
            }
          }}
        />

        {/* Photo Comments Sheet for Incoming Collab Lightbox */}
        <PhotoCommentsSheet
          open={Boolean(
            collabCommentsPhotoId &&
              allActiveBabyPhotos.some((p) => p.id === collabCommentsPhotoId)
          )}
          entry={
            collabCommentsPhotoId
              ? allActiveBabyPhotos.find((p) => p.id === collabCommentsPhotoId) || null
              : null
          }
          babyName={store.activeBaby.name}
          currentRole={store.currentRole}
          currentMemberId={store.currentMemberId}
          currentCaregiver={store.caregiver}
          onClose={() => setCollabCommentsPhotoId(null)}
          onAddComment={handleAddPhotoComment}
          onEditComment={handleEditPhotoComment}
          onDeleteComment={handleDeletePhotoComment}
        />

        {/* Multi-Workspace Switcher Bottom Sheet */}
        <WorkspaceSwitcherModal
          open={workspaceSwitcherOpen}
          workspaces={store.savedWorkspaces}
          activeWorkspaceId={store.activeWorkspaceId}
          activeBabyName={store.activeBaby.name}
          onClose={() => setWorkspaceSwitcherOpen(false)}
          onSwitchWorkspace={(wsId) => {
            const target = store.savedWorkspaces.find((w) => w.id === wsId);
            store.switchWorkspace(wsId);
            setSelectedDateKey(todayKey);
            if (target) showToast(`已切換至「${target.label}」空間`);
          }}
          onAddWorkspace={async (input) => {
            const res = await store.addAndSwitchWorkspace(input);
            if (res.ok) {
              setSelectedDateKey(todayKey);
              showToast(res.message);
            }
            return res;
          }}
          onRemoveWorkspace={(wsId) => {
            const target = store.savedWorkspaces.find((w) => w.id === wsId);
            store.removeWorkspace(wsId);
            showToast(target ? `已移除「${target.label}」空間捷徑` : '已移除空間捷徑');
          }}
        />

        {/* LINE Invite Link Confirmation Modal (?inviteUrl=...&inviteKey=...) */}
        <InviteConfirmModal
          invite={store.pendingWorkspaceInvite}
          isJoining={joiningInvite}
          onCancel={() => {
            store.dismissPendingWorkspaceInvite();
          }}
          onConfirm={async () => {
            setJoiningInvite(true);
            const res = await store.acceptPendingWorkspaceInvite();
            setJoiningInvite(false);
            setSelectedDateKey(todayKey);
            showToast(res.message);
          }}
        />

        {/* Bottom Floating Toast (with optional 1-tap LINE Share Button after saving) */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100%-24px)] sm:max-w-[420px] px-3.5 py-2.5 rounded-2xl bg-theme-text text-theme-bg text-xs font-semibold shadow-xl flex items-center gap-2.5"
          >
            <span className="truncate">{toast.msg}</span>
            {toast.lineShareUrl && (
              <>
                <a
                  href={toast.lineShareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={dismissToast}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#06C755] hover:bg-[#05B34C] text-white text-[11px] font-bold whitespace-nowrap active:scale-95 transition-transform"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>傳 LINE 通知對方</span>
                </a>
                <button
                  type="button"
                  onClick={dismissToast}
                  aria-label="關閉提示"
                  className="shrink-0 w-6 h-6 rounded-full flex items-center justify-center opacity-75 hover:opacity-100"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
