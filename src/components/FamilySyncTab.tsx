import React, { useEffect, useState } from 'react';
import {
  Baby,
  Bell,
  CalendarDays,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  Code2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Gift,
  KeyRound,
  Link2,
  LogOut,
  MessageCircle,
  Palette,
  Pencil,
  Pill,
  Plus,
  RefreshCw,
  RotateCcw,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlink,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { normalizeVersionTag } from '../data/appVersion';
import { GAS_BACKEND_CODE } from '../data/gasTemplate';
import { getDayThemeById, getNightThemeById } from '../data/themes';
import {
  generateMemberToken,
  getDefaultAllowedTabsForRole,
  isValidGasUrl,
  normalizeAllowedTabs,
  parseInviteLinkString,
  PRIMARY_ALLOWED_TABS,
} from '../hooks/useBabyStore';
import {
  AllowedTabCode,
  BabyProfile,
  CollabNotifySettings,
  DayThemeId,
  FamilyMember,
  InviteSession,
  MemberRole,
  NightThemeId,
  PrimaryAllowedTab,
  SavedWorkspace,
  SyncStatus,
  ThemeMode,
  ViewDaysLimit,
} from '../types/baby';
import { calculateBabyAge, formatTimeHM } from '../utils/formatters';
import { handleDriveImageError, resolveImageUrl } from '../utils/imageCompress';
import { ChristmasThemePreference } from '../hooks/useChristmasTheme';
import { ChristmasTreeIconSvg } from './ChristmasDecor';
import { PWAInstallButton } from './PWAInstallButton';
import { ThemePaletteSelector } from './ThemePaletteSelector';

interface FamilySyncTabProps {
  profile: BabyProfile;
  caregiver: string;
  customCaregivers: string[];
  members: FamilyMember[];
  currentRole: MemberRole;
  isInviteMode: boolean;
  viewDaysLimit: ViewDaysLimit;
  gasUrl: string;
  syncKey: string;
  geminiApiKey: string;
  isCloudMode: boolean;
  isOnline: boolean;
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  syncError: string | null;
  offlineQueueCount: number;
  themeMode: ThemeMode;
  isDark: boolean;
  dayThemeId: DayThemeId;
  nightThemeId: NightThemeId;
  collabNotifySettings: CollabNotifySettings;
  notifPermission: NotificationPermission | 'unsupported';
  onUpdateCollabNotifySettings: (patch: Partial<CollabNotifySettings>) => void;
  onRequestNotifPermission: () => Promise<NotificationPermission | 'unsupported'>;
  onOpenEditBaby: (baby: BabyProfile) => void;
  onOpenAddBaby: () => void;
  onOpenAddMember: () => void;
  onEditMember: (member: FamilyMember) => void;
  onUpsertMember: (member: FamilyMember, toastMsg?: string) => void;
  onToggleMemberStatus: (memberId: string) => void;
  onDeleteMember: (memberId: string) => void;
  onBuildInviteUrl: (member: FamilyMember) => string;
  onCopyInviteLink: (member: FamilyMember) => void;
  onCopyMemberToken: (member: FamilyMember) => void;
  onPreviewMember: (member: FamilyMember) => void;
  onApplyInviteSession: (session: InviteSession) => void;
  onExitInviteSession: () => void;
  onSelectCaregiver: (name: string) => void;
  onAddCustomCaregiver: (name: string) => void;
  onSetGasUrl: (url: string) => void;
  onSetSyncKey: (key: string) => void;
  onSetGeminiApiKey: (key: string) => void;
  onTestAndSync: (
    urlOverride?: string,
    keyOverride?: string
  ) => Promise<{ ok: boolean; message: string }>;
  onPushNow: () => Promise<boolean>;
  onSetThemeMode: (mode: ThemeMode) => void;
  onSelectDayTheme: (id: DayThemeId) => void;
  onSelectNightTheme: (id: NightThemeId) => void;
  isChristmasActive: boolean;
  isChristmasSeason: boolean;
  christmasPreference: ChristmasThemePreference;
  onToggleChristmas: () => void;
  onResetChristmasAuto: () => void;
  onResetDemo: () => void;
  onArchiveAndClearDemo: () => Promise<{ ok: boolean; message: string }>;
  workspaces: SavedWorkspace[];
  activeWorkspaceId: string;
  onOpenWorkspaceSwitcher: () => void;
  appVersion: string;
  remoteVersion: string | null;
  remoteTitle: string | null;
  currentReleaseHighlights?: string[];
  hasAppUpdate: boolean;
  isCheckingUpdate: boolean;
  isUpdatingApp: boolean;
  onCheckAppUpdate: () => Promise<void>;
  onApplyAppUpdate: () => void;
  onOpenWhatsNew: () => void;
  onClearCacheAndResync: () => Promise<{
    ok: boolean;
    message: string;
    shouldReload?: boolean;
  }>;
}

const DEFAULT_CAREGIVERS = ['媽媽', '爸爸', '保母', '家人'];

const ROLE_BADGE_META: Record<
  MemberRole,
  { label: string; badgeClass: string; desc: string }
> = {
  admin: {
    label: '管理員',
    badgeClass:
      'bg-[#C89D4A]/18 dark:bg-[#DFB664]/22 text-[#8C651C] dark:text-[#F2D28E] border-[#C89D4A]/35',
    desc: '可記錄＋管理成員',
  },
  collaborator: {
    label: '可記錄',
    badgeClass:
      'bg-[#E09F67]/18 dark:bg-[#D89D6A]/22 text-[#A25C22] dark:text-[#F2C397] border-[#E09F67]/35',
    desc: '協作者（可新增與編輯日誌）',
  },
  viewer: {
    label: '僅檢視',
    badgeClass:
      'bg-[#6D8EA0]/16 dark:bg-[#80A2B5]/22 text-[#45687A] dark:text-[#B4D1E2] border-[#6D8EA0]/35',
    desc: '僅可瀏覽動態與相簿',
  },
};

const ALLOWED_TAB_OPTIONS: Array<{ code: PrimaryAllowedTab; label: string }> = [
  { code: 'daily', label: '📋 當日日誌' },
  { code: 'album', label: '📸 寶寶相簿' },
  { code: 'analytics', label: '📊 作息分析' },
  { code: 'health', label: '🩺 成長醫療' },
];

interface AccordionMemberRowProps {
  member: FamilyMember;
  babyName: string;
  isExpanded: boolean;
  copiedLinkId: string | null;
  copiedTokenId: string | null;
  inviteUrl: string;
  onToggleExpand: () => void;
  onUpdateMember: (next: FamilyMember, toastMsg?: string) => void;
  onToggleStatus: (memberId: string) => void;
  onDelete: (memberId: string) => void;
  onCopyInviteLink: (member: FamilyMember) => void;
  onCopyToken: (member: FamilyMember) => void;
  onPreview: (member: FamilyMember) => void;
}

const AccordionMemberRow: React.FC<AccordionMemberRowProps> = ({
  member,
  babyName,
  isExpanded,
  copiedLinkId,
  copiedTokenId,
  inviteUrl,
  onToggleExpand,
  onUpdateMember,
  onToggleStatus,
  onDelete,
  onCopyInviteLink,
  onCopyToken,
  onPreview,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [customDaysDraft, setCustomDaysDraft] = useState<string>(() =>
    member.viewDaysLimit !== null && member.viewDaysLimit !== 7 && member.viewDaysLimit !== 30
      ? String(member.viewDaysLimit)
      : ''
  );

  useEffect(() => {
    setCustomDaysDraft(
      member.viewDaysLimit !== null && member.viewDaysLimit !== 7 && member.viewDaysLimit !== 30
        ? String(member.viewDaysLimit)
        : ''
    );
  }, [member.viewDaysLimit]);

  useEffect(() => {
    if (!isExpanded) setConfirmDelete(false);
  }, [isExpanded]);

  const isDisabled = member.status === 'disabled';
  const roleMeta = ROLE_BADGE_META[member.role] || ROLE_BADGE_META.viewer;
  const isLinkCopied = copiedLinkId === member.id;
  const isTokenCopied = copiedTokenId === member.id;

  const lineInviteText =
    member.role === 'viewer'
      ? `嗨${member.name}！點開這個專屬連結就能隨時看「${babyName}」的最新照片與成長動態（免註冊，打開就能看）👇\n${inviteUrl}`
      : `嗨${member.name}！這是「${babyName}」成長日誌的專屬協作邀請連結，點開免設定就能一起記錄與同步👇\n${inviteUrl}`;
  const lineInviteHref = `https://line.me/R/msg/text/?${encodeURIComponent(lineInviteText)}`;

  const memberAllowedTabs = normalizeAllowedTabs(member.allowedTabs, member.role);

  const handleRoleSwitch = (nextRole: MemberRole) => {
    if (nextRole === member.role) return;
    const nextLabel = ROLE_BADGE_META[nextRole].label;
    const nextAllowedTabs: AllowedTabCode[] =
      nextRole === 'admin'
        ? getDefaultAllowedTabsForRole('admin')
        : member.role === 'admin'
          ? getDefaultAllowedTabsForRole(nextRole)
          : normalizeAllowedTabs(member.allowedTabs, nextRole);
    onUpdateMember(
      {
        ...member,
        role: nextRole,
        viewDaysLimit: nextRole === 'admin' ? null : member.viewDaysLimit,
        allowedTabs: nextAllowedTabs,
      },
      `已將「${member.name}」權限改為「${nextLabel}」並同步`
    );
  };

  const handleToggleAllowedTab = (code: PrimaryAllowedTab) => {
    if (member.role === 'admin') return;
    const currentPrimary = PRIMARY_ALLOWED_TABS.filter((c) => memberAllowedTabs.includes(c));
    const isSelected = currentPrimary.includes(code);
    if (isSelected && currentPrimary.length <= 1) return;
    const nextPrimary = isSelected
      ? currentPrimary.filter((c) => c !== code)
      : PRIMARY_ALLOWED_TABS.filter((c) => c === code || currentPrimary.includes(c));
    onUpdateMember(
      {
        ...member,
        allowedTabs: nextPrimary,
      },
      `已更新「${member.name}」的允許查看分頁並同步`
    );
  };

  const handleSetDays = (days: ViewDaysLimit) => {
    if (member.role === 'admin') return;
    if (days === null || days === 7 || days === 30) {
      setCustomDaysDraft('');
    }
    onUpdateMember(
      { ...member, viewDaysLimit: days },
      days === null
        ? `已將「${member.name}」可看天數設為「不限」`
        : `已將「${member.name}」可看天數設為最近 ${days} 天`
    );
  };

  const handleApplyCustomDays = () => {
    const trimmed = customDaysDraft.trim();
    if (!trimmed) {
      handleSetDays(null);
      return;
    }
    const parsed = Math.round(Number(trimmed));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setCustomDaysDraft('');
      return;
    }
    const clamped = Math.min(3650, Math.max(1, parsed));
    setCustomDaysDraft(String(clamped));
    handleSetDays(clamped);
  };

  return (
    <div
      className={`rounded-2xl border transition-colors overflow-hidden ${
        isExpanded
          ? 'bg-theme-bg border-theme-accent/50 shadow-xs'
          : 'bg-theme-bg/70 border-theme-border'
      } ${isDisabled ? 'opacity-75' : ''}`}
    >
      {/* Collapsed Compact Single-Line Header */}
      <button
        type="button"
        aria-expanded={isExpanded}
        onClick={onToggleExpand}
        className="w-full min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left hover:bg-theme-hover/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-theme-accent"
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span className="text-sm font-bold text-theme-text truncate">
            {member.name}
          </span>
          {isDisabled && (
            <span className="px-1.5 py-0.5 rounded-md bg-[#D68C7C]/18 text-[#B85745] dark:text-[#F0A595] text-[10px] font-semibold shrink-0">
              已停用
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {member.role !== 'admin' && member.viewDaysLimit !== null && (
            <span className="text-[10.5px] font-num text-theme-muted hidden sm:inline">
              {member.viewDaysLimit}天
            </span>
          )}
          <span
            className={`px-2.5 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${roleMeta.badgeClass}`}
          >
            {roleMeta.label}
          </span>
          {isExpanded ? (
            <ChevronUp className="w-4 h-4 text-theme-muted" />
          ) : (
            <ChevronDown className="w-4 h-4 text-theme-muted" />
          )}
        </div>
      </button>

      {/* Expanded Inline Detail Panel */}
      {isExpanded && (
        <div className="px-3.5 pb-3.5 pt-2.5 border-t border-theme-border/80 space-y-3 bg-theme-card/60">
          {/* 1. Exclusive Token + Copy Key + LINE Invite */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-theme-muted">專屬連線金鑰</span>
              <button
                type="button"
                onClick={() => onCopyToken(member)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-theme-bg border border-theme-border text-[11px] font-semibold text-theme-text hover:bg-theme-hover active:scale-95 transition-transform"
              >
                {isTokenCopied ? (
                  <>
                    <Check className="w-3 h-3 text-theme-accent" />
                    <span className="text-theme-accent-strong">已複製金鑰</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3 text-theme-muted" />
                    <span>複製金鑰</span>
                  </>
                )}
              </button>
            </div>
            <div className="px-3 py-2 rounded-xl bg-theme-bg border border-theme-border font-mono text-xs text-theme-text select-all break-all">
              {member.token}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <a
                href={lineInviteHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[38px] px-2.5 rounded-xl bg-[#06C755] hover:bg-[#05B34C] text-white text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform whitespace-nowrap"
              >
                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                <span>傳 LINE 邀請給他</span>
              </a>

              <button
                type="button"
                onClick={() => onCopyInviteLink(member)}
                className="min-h-[38px] px-2.5 rounded-xl bg-theme-accent text-white text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform whitespace-nowrap"
              >
                {isLinkCopied ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>已複製連結</span>
                  </>
                ) : (
                  <>
                    <Link2 className="w-3.5 h-3.5" />
                    <span>複製邀請連結</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* 2. Role Switcher (viewer <-> collaborator, admin shown if admin) */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-theme-muted">權限角色切換</div>
            <div className={`grid gap-1.5 ${member.role === 'admin' ? 'grid-cols-3' : 'grid-cols-2'}`}>
              {(
                member.role === 'admin'
                  ? (['admin', 'collaborator', 'viewer'] as MemberRole[])
                  : (['viewer', 'collaborator'] as MemberRole[])
              ).map((r) => {
                const active = member.role === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => handleRoleSwitch(r)}
                    className={`min-h-[36px] px-2 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-theme-accent text-white border-transparent'
                        : 'bg-theme-bg border-theme-border text-theme-muted hover:text-theme-text'
                    }`}
                  >
                    {ROLE_BADGE_META[r].label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2.5. Allowed Tabs Visibility Chips */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-theme-muted">
              <span>👁️ 允許查看的分頁</span>
              <span className="text-[10.5px] font-normal">
                {member.role === 'admin' ? '管理員全部開放' : '至少保留 1 個分頁'}
              </span>
            </div>
            {member.role === 'admin' ? (
              <div className="flex flex-wrap gap-1.5">
                {ALLOWED_TAB_OPTIONS.map((opt) => (
                  <span
                    key={opt.code}
                    className="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-xl text-[11.5px] font-semibold bg-theme-accent/14 border border-theme-accent/40 text-theme-accent-strong"
                  >
                    <span>{opt.label}</span>
                  </span>
                ))}
                <span className="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-xl text-[11.5px] font-semibold bg-[#C89D4A]/14 border border-[#C89D4A]/35 text-[#8C651C] dark:text-[#F2D28E]">
                  <span>成員設定</span>
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-1.5">
                {ALLOWED_TAB_OPTIONS.map((opt) => {
                  const active = memberAllowedTabs.includes(opt.code);
                  const isLastRemaining =
                    active &&
                    PRIMARY_ALLOWED_TABS.filter((c) => memberAllowedTabs.includes(c)).length <= 1;
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      aria-pressed={active}
                      disabled={isLastRemaining}
                      title={isLastRemaining ? '至少需保留 1 個主要分頁' : undefined}
                      onClick={() => handleToggleAllowedTab(opt.code)}
                      className={`min-h-[36px] px-2.5 rounded-xl text-xs font-semibold border transition-colors flex items-center justify-between gap-1.5 ${
                        active
                          ? 'bg-theme-accent/16 border-theme-accent text-theme-text'
                          : 'bg-theme-bg border-theme-border text-theme-muted hover:text-theme-text'
                      } ${isLastRemaining ? 'cursor-not-allowed opacity-90' : 'active:scale-[0.98]'}`}
                    >
                      <span className="truncate">{opt.label}</span>
                      <span
                        className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                          active
                            ? 'bg-theme-accent border-theme-accent text-white'
                            : 'border-theme-border bg-theme-card'
                        }`}
                      >
                        {active && <Check className="w-3 h-3" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3. View Days Limit */}
          {member.role !== 'admin' && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-theme-muted">
                <span>可查看天數限制</span>
                <span className="font-num text-theme-text">
                  {member.viewDaysLimit === null ? '目前：不限' : `目前：最近 ${member.viewDaysLimit} 天`}
                </span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {(
                  [
                    { val: null as ViewDaysLimit, label: '不限' },
                    { val: 7 as ViewDaysLimit, label: '7 天' },
                    { val: 30 as ViewDaysLimit, label: '30 天' },
                  ]
                ).map((opt) => (
                  <button
                    key={String(opt.val)}
                    type="button"
                    onClick={() => handleSetDays(opt.val)}
                    className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold border transition-colors ${
                      member.viewDaysLimit === opt.val
                        ? 'bg-[#6D8EA0]/18 border-[#6D8EA0] text-theme-text'
                        : 'bg-theme-bg border-theme-border text-theme-muted'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}

                <div className="flex items-center gap-1 ml-auto">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={customDaysDraft}
                    onChange={(e) => setCustomDaysDraft(e.target.value.replace(/[^0-9]/g, ''))}
                    onBlur={handleApplyCustomDays}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleApplyCustomDays();
                      }
                    }}
                    placeholder="自訂天數"
                    aria-label={`${member.name} 自訂可看天數`}
                    className="w-20 min-h-[34px] px-2 rounded-lg bg-theme-bg border border-theme-border text-xs font-num text-theme-text text-center"
                  />
                  <span className="text-[11px] text-theme-muted">天</span>
                </div>
              </div>
            </div>
          )}

          {/* 4. Preview / Disable / Delete Actions */}
          <div className="pt-1 border-t border-theme-border/60 flex items-center justify-between gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => onPreview(member)}
              className="min-h-[34px] px-2.5 rounded-lg bg-theme-bg border border-theme-border text-xs font-medium text-theme-muted hover:text-theme-text inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>預覽視角</span>
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onToggleStatus(member.id)}
                className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                  isDisabled
                    ? 'bg-[#6B9080]/15 border-theme-accent/40 text-theme-accent-strong'
                    : 'bg-theme-bg border-theme-border text-[#B85745] dark:text-[#F0A595]'
                }`}
              >
                {isDisabled ? '重新啟用' : '停用'}
              </button>

              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="min-h-[34px] px-2.5 rounded-lg bg-theme-bg border border-[#D68C7C]/40 text-[#B85745] dark:text-[#F0A595] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>刪除</span>
                </button>
              ) : (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="min-h-[34px] px-2 rounded-lg bg-theme-bg border border-theme-border text-xs text-theme-muted"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(member.id)}
                    className="min-h-[34px] px-2.5 rounded-lg bg-[#D68C7C] text-white text-xs font-bold whitespace-nowrap"
                  >
                    確認刪除
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const FamilySyncTab: React.FC<FamilySyncTabProps> = ({
  profile,
  caregiver,
  customCaregivers,
  members,
  currentRole,
  isInviteMode,
  viewDaysLimit,
  gasUrl,
  syncKey,
  geminiApiKey,
  isCloudMode,
  isOnline,
  syncStatus,
  lastSyncedAt,
  syncError,
  offlineQueueCount,
  themeMode,
  isDark,
  dayThemeId,
  nightThemeId,
  collabNotifySettings,
  notifPermission,
  onUpdateCollabNotifySettings,
  onRequestNotifPermission,
  onOpenEditBaby,
  onOpenAddBaby,
  onUpsertMember,
  onToggleMemberStatus,
  onDeleteMember,
  onBuildInviteUrl,
  onCopyInviteLink,
  onCopyMemberToken,
  onPreviewMember,
  onApplyInviteSession,
  onExitInviteSession,
  onSelectCaregiver,
  onAddCustomCaregiver,
  onSetGasUrl,
  onSetSyncKey,
  onSetGeminiApiKey,
  onTestAndSync,
  onPushNow,
  onSetThemeMode,
  onSelectDayTheme,
  onSelectNightTheme,
  isChristmasActive,
  isChristmasSeason,
  christmasPreference,
  onToggleChristmas,
  onResetChristmasAuto,
  onResetDemo,
  onArchiveAndClearDemo,
  workspaces,
  activeWorkspaceId,
  onOpenWorkspaceSwitcher,
  appVersion,
  remoteVersion,
  remoteTitle,
  currentReleaseHighlights = [],
  hasAppUpdate,
  isCheckingUpdate,
  isUpdatingApp,
  onCheckAppUpdate,
  onApplyAppUpdate,
  onOpenWhatsNew,
  onClearCacheAndResync,
}) => {
  const [syncPanelTab, setSyncPanelTab] = useState<'setup' | 'connect'>(() =>
    isCloudMode ? 'connect' : 'setup'
  );
  const [inviteLinkDraft, setInviteLinkDraft] = useState('');
  const [urlDraft, setUrlDraft] = useState(gasUrl);
  const [syncKeyDraft, setSyncKeyDraft] = useState(syncKey);
  const [geminiKeyDraft, setGeminiKeyDraft] = useState(geminiApiKey);
  const [showSyncKey, setShowSyncKey] = useState(false);
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [customName, setCustomName] = useState('');
  const [testing, setTesting] = useState(false);
  const [testFeedback, setTestFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [copiedMemberId, setCopiedMemberId] = useState<string | null>(null);
  const [copiedTokenId, setCopiedTokenId] = useState<string | null>(null);
  const [memberAccordionOpen, setMemberAccordionOpen] = useState(false);
  const [expandedMemberId, setExpandedMemberId] = useState<string | null>(null);
  const [showAddCustomMember, setShowAddCustomMember] = useState(false);
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberRole, setNewMemberRole] = useState<'viewer' | 'collaborator'>('viewer');
  const [newMemberTabs, setNewMemberTabs] = useState<PrimaryAllowedTab[]>(['daily', 'album']);
  const [showCodePreview, setShowCodePreview] = useState(false);
  const [themePanelExpanded, setThemePanelExpanded] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmPurgeDemo, setConfirmPurgeDemo] = useState(false);
  const [purgingDemo, setPurgingDemo] = useState(false);
  const [showDisconnectConfirm, setShowDisconnectConfirm] = useState(false);
  const [isClearingCache, setIsClearingCache] = useState(false);
  const [showCacheClearOfflineConfirm, setShowCacheClearOfflineConfirm] = useState(false);
  const [isSyncingBeforeClear, setIsSyncingBeforeClear] = useState(false);

  const executeCacheClearAndResync = async () => {
    if (isClearingCache) return;
    setShowCacheClearOfflineConfirm(false);
    setIsClearingCache(true);
    try {
      await onClearCacheAndResync();
    } finally {
      setIsClearingCache(false);
    }
  };

  const handleClickClearCache = () => {
    if (isClearingCache) return;
    if (offlineQueueCount > 0) {
      setShowCacheClearOfflineConfirm(true);
      return;
    }
    void executeCacheClearAndResync();
  };

  const handleSyncBeforeClear = async () => {
    if (isSyncingBeforeClear) return;
    setIsSyncingBeforeClear(true);
    try {
      const ok = await onPushNow();
      if (ok) {
        setShowCacheClearOfflineConfirm(false);
      }
    } finally {
      setIsSyncingBeforeClear(false);
    }
  };

  useEffect(() => {
    setUrlDraft(gasUrl);
  }, [gasUrl]);

  useEffect(() => {
    setSyncKeyDraft(syncKey);
  }, [syncKey]);

  useEffect(() => {
    setGeminiKeyDraft(geminiApiKey);
  }, [geminiApiKey]);

  const isAdmin = currentRole === 'admin';
  const isViewer = currentRole === 'viewer';
  const age = calculateBabyAge(profile.birthDate);
  const allCaregivers = [...DEFAULT_CAREGIVERS, ...customCaregivers];
  const supplements = profile.dailySupplements || ['寶乖亞 D3 益生菌'];
  const activeDayTheme = getDayThemeById(dayThemeId);
  const activeNightTheme = getNightThemeById(nightThemeId);
  const themeModeLabel =
    themeMode === 'auto' ? '自動切換' : themeMode === 'light' ? '強制日間' : '強制深夜';

  const handleSaveAndSyncAll = async () => {
    const trimmedUrl = urlDraft.trim();
    const trimmedKey = syncKeyDraft.trim();
    const trimmedGemini = geminiKeyDraft.trim();

    onSetSyncKey(trimmedKey);
    onSetGeminiApiKey(trimmedGemini);

    if (!trimmedUrl) {
      onSetGasUrl('');
      setTestFeedback({
        ok: true,
        text: trimmedGemini
          ? '已儲存本機 Gemini API Key 設定！若要雲端同步，請再填入網頁應用程式網址。'
          : '已儲存設定！目前維持本機體驗模式。',
      });
      return;
    }

    if (!isValidGasUrl(trimmedUrl)) {
      setTestFeedback({
        ok: false,
        text: '請貼上以 https:// 開頭的 Google Apps Script 網頁應用程式網址',
      });
      return;
    }

    onSetGasUrl(trimmedUrl);
    setTesting(true);
    setTestFeedback(null);
    const res = await onTestAndSync(trimmedUrl, trimmedKey);
    setTesting(false);
    setTestFeedback({ ok: res.ok, text: res.message });
  };

  const handlePasteAndBindInvite = async () => {
    setTestFeedback(null);
    let rawText = inviteLinkDraft.trim();

    if (!rawText) {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.readText) {
        try {
          rawText = (await navigator.clipboard.readText()).trim();
          if (rawText) setInviteLinkDraft(rawText);
        } catch {
          setTestFeedback({
            ok: false,
            text: '瀏覽器限制自動讀取剪貼簿，請先長按上方輸入框「貼上」LINE 邀請連結，再點一次「一鍵貼上綁定」。',
          });
          return;
        }
      }
    }

    if (!rawText) {
      setTestFeedback({
        ok: false,
        text: '剪貼簿目前為空，請先複製家人傳來的 LINE 邀請連結再試一次。',
      });
      return;
    }

    const parsed = parseInviteLinkString(rawText);
    if (!parsed.apiUrl && !parsed.accessKey) {
      setTestFeedback({
        ok: false,
        text: '無法從這段內容解析出 api 網址或 key 金鑰，請確認貼上的是完整的家庭邀請連結。',
      });
      return;
    }

    const nextUrl = parsed.apiUrl || urlDraft.trim();
    const nextKey = parsed.accessKey || syncKeyDraft.trim();

    if (parsed.apiUrl) {
      setUrlDraft(parsed.apiUrl);
      onSetGasUrl(parsed.apiUrl);
    }
    if (parsed.accessKey) {
      setSyncKeyDraft(parsed.accessKey);
      onSetSyncKey(parsed.accessKey);
    }
    if (parsed.session) {
      onApplyInviteSession(parsed.session);
    }

    if (nextUrl && isValidGasUrl(nextUrl)) {
      setTesting(true);
      const res = await onTestAndSync(nextUrl, nextKey);
      setTesting(false);
      setTestFeedback({
        ok: res.ok,
        text: res.ok
          ? `已從邀請連結自動填入網址與金鑰！${res.message}`
          : `已自動填入邀請連結欄位，但連線測試未通過：${res.message}`,
      });
    } else {
      setTestFeedback({
        ok: true,
        text: '已解析並填入專屬連線金鑰，請確認下方「網頁應用程式網址」後點儲存同步。',
      });
    }
  };

  const handleDisconnect = () => {
    setUrlDraft('');
    setSyncKeyDraft('');
    onSetGasUrl('');
    onSetSyncKey('');
    setShowDisconnectConfirm(false);
    setTestFeedback({ ok: true, text: '已斷開雲端連線，切回本機離線／體驗模式（雲端試算表資料仍完整保留）。' });
  };

  const handleCopyGasCode = async () => {
    try {
      await navigator.clipboard.writeText(GAS_BACKEND_CODE);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = GAS_BACKEND_CODE;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 2500);
  };

  const FRIEND_SHARE_TEXT = [
    '分享一個我們現在每天都在用的免費「寶寶成長日誌」🍼',
    '不用註冊點開就能用，半夜單手就能記喝奶、尿布跟睡覺，還會自動算下一餐時間提醒泡奶。綁定自家 Google 試算表就能夫妻即時同步，資料存在自己雲端很安心，推薦給有需要的爸媽 👇',
    'https://baby.rafulab.com/',
  ].join('\n');

  const friendLineShareUrl = `https://line.me/R/msg/text/?${encodeURIComponent(FRIEND_SHARE_TEXT)}`;

  const handleCopyDemoShare = async () => {
    try {
      await navigator.clipboard.writeText(FRIEND_SHARE_TEXT);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = FRIEND_SHARE_TEXT;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedShare(true);
    window.setTimeout(() => setCopiedShare(false), 2600);
  };

  const handleCopyMemberLink = (member: FamilyMember) => {
    onCopyInviteLink(member);
    setCopiedMemberId(member.id);
    window.setTimeout(() => {
      setCopiedMemberId((curr) => (curr === member.id ? null : curr));
    }, 2200);
  };

  const handleCopyMemberKey = (member: FamilyMember) => {
    onCopyMemberToken(member);
    setCopiedTokenId(member.id);
    window.setTimeout(() => {
      setCopiedTokenId((curr) => (curr === member.id ? null : curr));
    }, 2200);
  };

  const handleSelectNewMemberRole = (nextRole: 'viewer' | 'collaborator') => {
    setNewMemberRole(nextRole);
    setNewMemberTabs(
      nextRole === 'collaborator' ? ['daily', 'album', 'analytics'] : ['daily', 'album']
    );
  };

  const handleToggleNewMemberTab = (code: PrimaryAllowedTab) => {
    setNewMemberTabs((prev) => {
      const exists = prev.includes(code);
      if (exists && prev.length <= 1) return prev;
      return exists
        ? prev.filter((c) => c !== code)
        : PRIMARY_ALLOWED_TABS.filter((c) => c === code || prev.includes(c));
    });
  };

  const handleCreateCustomMember = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newMemberName.trim();
    if (!cleanName) return;
    const resolvedTabs =
      newMemberTabs.length > 0
        ? newMemberTabs
        : (getDefaultAllowedTabsForRole(newMemberRole) as PrimaryAllowedTab[]);
    const created: FamilyMember = {
      id: `mem-${Date.now()}`,
      name: cleanName,
      role: newMemberRole,
      status: 'active',
      viewDaysLimit: null,
      allowedTabs: resolvedTabs,
      token: generateMemberToken(newMemberRole, cleanName),
      createdAt: new Date().toISOString(),
    };
    onUpsertMember(created, `已新增成員「${cleanName}」並產生專屬金鑰！`);
    setNewMemberName('');
    setNewMemberRole('viewer');
    setNewMemberTabs(['daily', 'album']);
    setShowAddCustomMember(false);
    setExpandedMemberId(created.id);
  };

  const handleAddCaregiver = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    onAddCustomCaregiver(customName.trim());
    setCustomName('');
  };

  const currentRoleLabel =
    currentRole === 'admin'
      ? '管理員'
      : currentRole === 'viewer'
        ? '僅檢視親友'
        : '協作者（可記錄）';

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0];

  return (
    <div className="px-4 py-4 space-y-5">
      {/* Section 0: Multi-Workspace Switcher Card (Available to All Roles) */}
      <section className="rounded-2xl bg-theme-card border border-theme-border p-3.5 flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-bold text-theme-text truncate">
              目前空間：{profile.name || activeWorkspace?.label || '我的寶寶空間'}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold whitespace-nowrap ${
                ROLE_BADGE_META[currentRole].badgeClass
              }`}
            >
              {ROLE_BADGE_META[currentRole].label}
            </span>
          </div>
          <p className="text-[11px] text-theme-muted leading-snug font-num">
            已儲存 {workspaces.length} 個寶寶空間 · 可隨時切換或加入其他家庭試算表
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenWorkspaceSwitcher}
          className="min-h-[38px] px-3 rounded-xl bg-theme-accent/14 hover:bg-theme-accent/22 border border-theme-accent/35 text-theme-accent-strong text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 active:scale-95 transition-transform"
        >
          <span>切換空間</span>
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
      </section>

      {/* Personal Connection & Identity Card for Non-Admin (Viewer / Collaborator) or Active Invite Session */}
      {(isInviteMode || !isAdmin) && (
        <section
          className={`rounded-2xl border p-4 space-y-2.5 ${
            isViewer
              ? 'bg-[#6D8EA0]/12 dark:bg-[#80A2B5]/16 border-[#6D8EA0]/40'
              : 'bg-[#E09F67]/12 dark:bg-[#C68652]/18 border-[#E09F67]/40'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`text-xs font-bold ${
                    isViewer
                      ? 'text-[#3F6376] dark:text-[#B4D1E2]'
                      : 'text-[#9A5D28] dark:text-[#F0C196]'
                  }`}
                >
                  {isViewer ? `目前身分：${caregiver}` : `目前登入身分：${caregiver}`}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full border text-[10.5px] font-semibold ${ROLE_BADGE_META[currentRole].badgeClass}`}
                >
                  {currentRoleLabel}
                </span>
              </div>
              <p className="text-xs text-[#64746B] dark:text-[#C5CECA] leading-relaxed">
                {isViewer
                  ? `可隨時瀏覽「${profile.name}」最新動態與相簿（唯讀保護中，不會誤改紀錄）。`
                  : `可一起記錄與更新「${profile.name}」的日常日誌。`}
                {viewDaysLimit !== null
                  ? ` 可查閱最近 ${viewDaysLimit} 天內的紀錄。`
                  : ' 可查閱完整歷史紀錄。'}
              </p>
              {isCloudMode && (
                <div className="text-[11px] text-theme-muted font-num pt-0.5">
                  連線狀態：{syncStatus === 'synced' ? '雲端已同步' : syncStatus === 'syncing' ? '同步中...' : '待同步'}
                  {lastSyncedAt ? ` · 最後更新 ${formatTimeHM(lastSyncedAt)}` : ''}
                  {isViewer ? ' · 前景每 3 分鐘自動刷新' : ' · 前景每 25 秒自動刷新'}
                </div>
              )}
            </div>
          </div>

          {isInviteMode && (
            <button
              type="button"
              onClick={onExitInviteSession}
              className="w-full min-h-[40px] rounded-xl bg-theme-card/90 border border-theme-border text-xs font-semibold text-theme-text flex items-center justify-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>離開邀請連結（切回管理員檢視）</span>
            </button>
          )}
        </section>
      )}

      {/* Section 1: Active Baby Profile Summary Card */}
      <section className="rounded-2xl bg-theme-card border border-theme-border p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-theme-text">
            <Baby className="w-4 h-4 text-[#6B9080]" />
            <span>目前寶寶檔案</span>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAddBaby}
              className="text-xs font-semibold text-theme-accent-strong flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>新增寶寶</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-3.5">
          {resolveImageUrl(profile.avatarDataUrl) ? (
            <img
              src={resolveImageUrl(profile.avatarDataUrl)}
              alt={profile.name}
              referrerPolicy="no-referrer"
              onError={handleDriveImageError}
              className="w-14 h-14 rounded-full object-cover border-2 border-[#6B9080] shrink-0"
            />
          ) : (
            <div
              className={`w-14 h-14 rounded-full flex items-center justify-center text-lg font-bold shrink-0 ${
                profile.gender === 'girl'
                  ? 'bg-[#D68C7C]/20 text-[#B45E4C] dark:text-[#EDB2A4]'
                  : 'bg-[#6B9080]/20 text-theme-accent-strong'
              }`}
            >
              {(profile.name || '寶').slice(0, 1)}
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-baseline gap-2">
              <span className="text-base font-bold text-theme-text truncate">
                {profile.name}
              </span>
              <span className="text-xs text-theme-muted">
                {profile.gender === 'girl' ? '女寶' : '男寶'}
              </span>
            </div>
            <div className="text-xs font-num text-theme-muted">
              {profile.birthDate} ·{' '}
              {age.ageLabel !== age.daysLabel
                ? `${age.ageLabel}（${age.daysLabel}）`
                : age.daysLabel}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-xl bg-theme-bg px-3 py-2">
            <div className="flex items-center gap-1 text-[11px] text-theme-muted">
              <Clock className="w-3 h-3 text-[#E09F67]" />
              <span>習慣喝奶間隔</span>
            </div>
            <div className="font-num font-bold text-theme-text mt-0.5">
              每 {profile.feedingIntervalHours || 3} 小時 · 目標 {profile.dailyMilkTargetMl}ml
            </div>
          </div>
          <div className="rounded-xl bg-theme-bg px-3 py-2">
            <div className="flex items-center gap-1 text-[11px] text-theme-muted">
              <Pill className="w-3 h-3 text-[#6B9080]" />
              <span>每日打卡保健品</span>
            </div>
            <div className="font-semibold text-theme-text mt-0.5 truncate">
              {supplements.join('、')}
            </div>
          </div>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => onOpenEditBaby(profile)}
            className="w-full min-h-[44px] rounded-xl bg-theme-bg border border-theme-border text-xs font-semibold text-theme-text flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
          >
            <Pencil className="w-3.5 h-3.5 text-[#6B9080]" />
            <span>編輯寶寶大頭貼、喝奶間隔與每日保健品</span>
          </button>
        )}
      </section>

      {/* Section 2 (Admin Only): Collapsible Accordion Collaborative Member Management + Inline Creator */}
      {isAdmin && (
        <section className="rounded-2xl bg-theme-card border border-theme-border overflow-hidden">
          <button
            type="button"
            aria-expanded={memberAccordionOpen}
            onClick={() => setMemberAccordionOpen((prev) => !prev)}
            className="w-full p-4 text-left hover:bg-theme-hover/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-theme-accent"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-theme-text min-w-0">
                <Users className="w-4 h-4 text-theme-accent shrink-0" />
                <span className="truncate">
                  協作成員管理（共 {members.length} 位）
                </span>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-theme-accent-strong whitespace-nowrap shrink-0">
                <span>{memberAccordionOpen ? '收合' : '展開管理'}</span>
                {memberAccordionOpen ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </span>
            </div>
            <p className="text-[11px] text-theme-muted mt-1.5 leading-relaxed">
              管理員 {members.filter((m) => m.role === 'admin').length} 位 ・ 可記錄{' '}
              {members.filter((m) => m.role === 'collaborator').length} 位 ・ 僅檢視{' '}
              {members.filter((m) => m.role === 'viewer').length} 位｜點擊展開設定權限與傳 LINE 邀請
            </p>
          </button>

          {memberAccordionOpen && (
            <div className="px-4 pb-4 pt-2 border-t border-theme-border space-y-2.5">
              <div className="space-y-2">
                {members.map((member) => (
                  <AccordionMemberRow
                    key={member.id}
                    member={member}
                    babyName={profile.name}
                    isExpanded={expandedMemberId === member.id}
                    copiedLinkId={copiedMemberId}
                    copiedTokenId={copiedTokenId}
                    inviteUrl={onBuildInviteUrl(member)}
                    onToggleExpand={() =>
                      setExpandedMemberId((curr) => (curr === member.id ? null : member.id))
                    }
                    onUpdateMember={onUpsertMember}
                    onToggleStatus={onToggleMemberStatus}
                    onDelete={onDeleteMember}
                    onCopyInviteLink={handleCopyMemberLink}
                    onCopyToken={handleCopyMemberKey}
                    onPreview={onPreviewMember}
                  />
                ))}
              </div>

              {/* Inline Custom Member Creator Card */}
              <div className="pt-1">
                {!showAddCustomMember ? (
                  <button
                    type="button"
                    onClick={() => setShowAddCustomMember(true)}
                    className="w-full min-h-[44px] px-4 rounded-2xl border border-dashed border-theme-accent/60 bg-theme-accent/[0.06] hover:bg-theme-accent/[0.11] text-theme-accent-strong text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.99] transition-all"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>新增自訂成員（保母、乾媽、親友等）</span>
                  </button>
                ) : (
                  <form
                    onSubmit={handleCreateCustomMember}
                    className="rounded-2xl bg-theme-bg border border-theme-accent/45 p-3.5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-theme-text">
                        <UserPlus className="w-4 h-4 text-theme-accent" />
                        <span>新增自訂成員</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setShowAddCustomMember(false);
                          setNewMemberName('');
                          setNewMemberRole('viewer');
                          setNewMemberTabs(['daily', 'album']);
                        }}
                        className="text-xs font-semibold text-theme-muted hover:text-theme-text px-2 py-1 rounded-lg"
                      >
                        取消
                      </button>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-theme-muted mb-1">
                        成員名稱
                      </label>
                      <input
                        type="text"
                        value={newMemberName}
                        onChange={(e) => setNewMemberName(e.target.value)}
                        required
                        placeholder="例如：陳保母、乾媽、大伯"
                        className="w-full min-h-[42px] px-3 rounded-xl bg-theme-card border border-theme-border text-sm text-theme-text placeholder:text-theme-muted"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-[11px] font-semibold text-theme-muted">
                        權限角色（預設僅檢視）
                      </div>
                      <div className="space-y-1.5">
                        <button
                          type="button"
                          onClick={() => handleSelectNewMemberRole('viewer')}
                          className={`w-full p-2.5 rounded-xl border text-left flex items-start gap-2.5 transition-colors ${
                            newMemberRole === 'viewer'
                              ? 'bg-[#6D8EA0]/14 border-[#6D8EA0] text-theme-text'
                              : 'bg-theme-card border-theme-border text-theme-muted'
                          }`}
                        >
                          <span
                            className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                              newMemberRole === 'viewer'
                                ? 'border-[#6D8EA0]'
                                : 'border-theme-border'
                            }`}
                          >
                            {newMemberRole === 'viewer' && (
                              <span className="w-2 h-2 rounded-full bg-[#6D8EA0]" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-theme-text">僅檢視</div>
                            <div className="text-[11px] text-theme-muted leading-snug">
                              只能看紀錄與照片，不能新增或刪除
                            </div>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleSelectNewMemberRole('collaborator')}
                          className={`w-full p-2.5 rounded-xl border text-left flex items-start gap-2.5 transition-colors ${
                            newMemberRole === 'collaborator'
                              ? 'bg-[#E09F67]/14 border-[#E09F67] text-theme-text'
                              : 'bg-theme-card border-theme-border text-theme-muted'
                          }`}
                        >
                          <span
                            className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                              newMemberRole === 'collaborator'
                                ? 'border-[#E09F67]'
                                : 'border-theme-border'
                            }`}
                          >
                            {newMemberRole === 'collaborator' && (
                              <span className="w-2 h-2 rounded-full bg-[#E09F67]" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-theme-text">可記錄</div>
                            <div className="text-[11px] text-theme-muted leading-snug">
                              可一起新增與編輯日誌
                            </div>
                          </div>
                        </button>
                      </div>
                    </div>

                    {/* Allowed Tabs Selector */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-theme-muted">
                        <span>👁️ 允許查看的分頁</span>
                        <span className="text-[10.5px] font-normal">至少勾選 1 項</span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {ALLOWED_TAB_OPTIONS.map((opt) => {
                          const active = newMemberTabs.includes(opt.code);
                          const isLastRemaining = active && newMemberTabs.length <= 1;
                          return (
                            <button
                              key={opt.code}
                              type="button"
                              aria-pressed={active}
                              disabled={isLastRemaining}
                              title={isLastRemaining ? '至少需保留 1 個主要分頁' : undefined}
                              onClick={() => handleToggleNewMemberTab(opt.code)}
                              className={`min-h-[36px] px-2.5 rounded-xl text-xs font-semibold border transition-colors flex items-center justify-between gap-1.5 ${
                                active
                                  ? 'bg-theme-accent/16 border-theme-accent text-theme-text'
                                  : 'bg-theme-card border-theme-border text-theme-muted hover:text-theme-text'
                              } ${isLastRemaining ? 'cursor-not-allowed opacity-90' : 'active:scale-[0.98]'}`}
                            >
                              <span className="truncate">{opt.label}</span>
                              <span
                                className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                                  active
                                    ? 'bg-theme-accent border-theme-accent text-white'
                                    : 'border-theme-border bg-theme-bg'
                                }`}
                              >
                                {active && <Check className="w-3 h-3" />}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full min-h-[42px] rounded-xl bg-theme-accent text-white text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
                    >
                      <Check className="w-4 h-4" />
                      <span>確認新增成員</span>
                    </button>
                  </form>
                )}
              </div>

              <p className="text-[11px] text-theme-muted leading-relaxed pt-0.5">
                💡 建議單一試算表成員控制在 15 位以內，以維持 Google 雲端免費同步最佳速度。
              </p>

              <p className="text-[11px] text-theme-muted leading-relaxed">
                所有成員變更皆會立即同步寫入雲端試算表 Members 分頁；停用或刪除成員時，<strong>過往記錄與照片皆 100% 保留</strong>。
              </p>
            </div>
          )}
        </section>
      )}

      {/* Section 3 (Admin Only): Local Caregiver Switcher */}
      {isAdmin && !isInviteMode && (
        <section className="rounded-2xl bg-theme-card border border-theme-border p-4 space-y-3.5">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-theme-text">
              <UserCheck className="w-4 h-4 text-[#E09F67]" />
              <span>本機快速切換操作人</span>
            </div>
            <p className="text-xs text-theme-muted mt-0.5">
              同支手機交接使用時可快速切換填寫者名稱，時間軸右側會自動標記。
            </p>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {allCaregivers.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => onSelectCaregiver(name)}
                className={`min-h-[44px] px-2 rounded-xl text-xs font-semibold border transition-colors truncate ${
                  caregiver === name
                    ? 'bg-theme-accent text-white border-transparent'
                    : 'bg-theme-bg text-theme-text border-theme-border'
                }`}
              >
                {name}
              </button>
            ))}
          </div>

          <form onSubmit={handleAddCaregiver} className="flex items-center gap-2">
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="自訂身分（例如：外婆、阿嬤、到宅保母）"
              className="flex-1 min-h-[44px] px-3 rounded-xl bg-theme-bg border border-theme-border text-xs text-theme-text"
            />
            <button
              type="submit"
              className="min-h-[44px] px-3.5 rounded-xl bg-theme-accent text-white text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>新增</span>
            </button>
          </form>
        </section>
      )}

      {/* Section 3.5: Per-Device Collaboration Notification Settings (Simplified Photo-Only for Viewer) */}
      <section className="rounded-2xl bg-theme-card border border-theme-border p-4 space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-sm font-bold text-theme-text">
              <Bell className="w-4 h-4 text-theme-accent shrink-0" />
              <span>{isViewer ? '新照片即時通知' : '協作通知設定'}</span>
            </div>
            <p className="text-[11px] text-theme-muted mt-1 leading-relaxed">
              {isViewer
                ? `僅檢視模式已自動靜音日常喝奶與換尿布等瑣碎通知，只在爸媽上傳「${profile.name}」的新照片時提醒您。`
                : `儲存於本機，各支手機可獨立設定；系統自動過濾，僅通知「非本機身分（${caregiver}）」的新增項目。`}
            </p>
          </div>
        </div>

        {/* Toggle 1: Enable Collab / Photo Notifications */}
        <div className="rounded-xl bg-theme-bg border border-theme-border p-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-bold text-theme-text">
              {isViewer ? '有新照片時頂部彈出通知' : '啟用協作即時通知'}
            </div>
            <div className="text-[11px] text-theme-muted mt-0.5 leading-snug">
              {isViewer
                ? `有人上傳${profile.name}的新照片時立即提醒，點擊橫幅直接看大圖`
                : '另一半或照顧者新增紀錄時，頂部彈出提醒橫幅'}
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={collabNotifySettings.enabled}
            onClick={() =>
              onUpdateCollabNotifySettings({ enabled: !collabNotifySettings.enabled })
            }
            className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
              collabNotifySettings.enabled
                ? 'bg-theme-accent'
                : 'bg-[#CBD5CE] dark:bg-[#424C46]'
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-6 h-6 rounded-full bg-white shadow-xs transition-transform ${
                collabNotifySettings.enabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Option 2: Trigger Condition (Admin / Collaborator only — viewer is locked to photo_only) */}
        {collabNotifySettings.enabled && (
          <div className="space-y-2">
            {!isViewer && (
              <>
                <div className="text-[11px] font-semibold text-theme-muted px-0.5">
                  通知觸發條件
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {(
                    [
                      {
                        key: 'all_logs',
                        title: '任何新紀錄都通知',
                        desc: '喝奶、換尿布、睡眠、照片等所有新增皆提醒',
                        icon: Bell,
                      },
                      {
                        key: 'photo_only',
                        title: '僅上傳照片時通知',
                        desc: '只在對方上傳隨手拍或附帶生活照時提醒，減少干擾',
                        icon: Camera,
                      },
                    ] as const
                  ).map((opt) => {
                    const selected = collabNotifySettings.trigger === opt.key;
                    const Icon = opt.icon;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => onUpdateCollabNotifySettings({ trigger: opt.key })}
                        className={`w-full text-left p-3 rounded-xl border transition-colors flex items-center gap-2.5 ${
                          selected
                            ? 'bg-theme-accent/10 border-theme-accent'
                            : 'bg-theme-bg border-theme-border'
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            selected
                              ? 'bg-theme-accent text-white'
                              : 'bg-theme-card text-theme-muted border border-theme-border'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-theme-text">{opt.title}</div>
                          <div className="text-[11px] text-theme-muted mt-0.5 leading-snug">
                            {opt.desc}
                          </div>
                        </div>
                        <div
                          className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            selected ? 'border-theme-accent' : 'border-theme-border'
                          }`}
                        >
                          {selected && <span className="w-2 h-2 rounded-full bg-theme-accent" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {/* Browser System Notification Permission Row */}
            <div className="rounded-xl bg-theme-bg/80 border border-theme-border px-3 py-2.5 flex items-center justify-between gap-2 text-[11px]">
              <span className="text-theme-muted">
                {notifPermission === 'granted'
                  ? '已授權瀏覽器系統推播，同步時將一併發送通知'
                  : notifPermission === 'denied'
                    ? '瀏覽器推播權限已封鎖，可至系統設定重新開啟'
                    : notifPermission === 'unsupported'
                      ? '此裝置瀏覽器不支援系統推播（仍支援 App 內頂部橫幅）'
                      : '授權系統推播後，背景切換回來也能收到通知'}
              </span>
              {notifPermission === 'default' && (
                <button
                  type="button"
                  onClick={() => void onRequestNotifPermission()}
                  className="shrink-0 px-2.5 py-1.5 rounded-lg bg-theme-accent text-white font-semibold whitespace-nowrap active:scale-95 transition-transform"
                >
                  開啟推播
                </button>
              )}
              {notifPermission === 'granted' && (
                <span className="shrink-0 inline-flex items-center gap-1 text-theme-accent-strong font-semibold whitespace-nowrap">
                  <Check className="w-3.5 h-3.5" />
                  <span>已授權</span>
                </span>
              )}
            </div>
          </div>
        )}

        {/* Toggle 3: LINE Quick-Share Button After Saving (hidden for viewer since viewer cannot create logs) */}
        {!isViewer && (
          <div className="rounded-xl bg-theme-bg border border-theme-border p-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-bold text-theme-text">
                <MessageCircle className="w-3.5 h-3.5 text-[#06C755] shrink-0" />
                <span>完成後顯示「一鍵傳 LINE 通知另一半」</span>
              </div>
              <div className="text-[11px] text-theme-muted mt-0.5 leading-snug">
                上傳照片或新增紀錄完成後，底部提示提供 LINE 快速傳訊鈕
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={collabNotifySettings.showLineShareAfterSave}
              onClick={() =>
                onUpdateCollabNotifySettings({
                  showLineShareAfterSave: !collabNotifySettings.showLineShareAfterSave,
                })
              }
              className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                collabNotifySettings.showLineShareAfterSave
                  ? 'bg-theme-accent'
                  : 'bg-[#CBD5CE] dark:bg-[#424C46]'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-6 h-6 rounded-full bg-white shadow-xs transition-transform ${
                  collabNotifySettings.showLineShareAfterSave ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        )}
      </section>

      {/* Section 4: Default-Collapsed Accordion for 5 Day + 5 Night Theme Palette & Eye-Care Auto Switch */}
      <section className="rounded-2xl bg-theme-card border border-theme-border overflow-hidden">
        <button
          type="button"
          aria-expanded={themePanelExpanded}
          onClick={() => setThemePanelExpanded((prev) => !prev)}
          className="w-full p-4 text-left hover:bg-theme-hover/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-theme-accent"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-theme-text min-w-0">
              <Palette className="w-4 h-4 text-theme-accent shrink-0" />
              <span className="truncate">主題色票與深夜護眼設定</span>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-theme-accent-strong whitespace-nowrap shrink-0">
              <span>{themePanelExpanded ? '收合' : '展開選擇'}</span>
              {themePanelExpanded ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </span>
          </div>

          <p className="text-[11px] text-theme-muted mt-1.5 leading-relaxed truncate">
            目前模式：{themeModeLabel} ｜ ☀️ {activeDayTheme.name} ・ 🌙 {activeNightTheme.name}
          </p>
        </button>

        <div
          className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
            themePanelExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
          }`}
        >
          <div className="overflow-hidden">
            <div className="px-4 pb-4 pt-1 border-t border-theme-border space-y-3.5">
              <p className="text-xs text-theme-muted pt-2 leading-relaxed">
                提供 5 款日間主題與 5 款夜間主題自由搭配；自動模式會於每日 22:00 – 06:59 自動切換至您指定的夜間護眼色票。
              </p>

              <ThemePaletteSelector
                themeMode={themeMode}
                isDark={isDark}
                dayThemeId={dayThemeId}
                nightThemeId={nightThemeId}
                onSetThemeMode={onSetThemeMode}
                onSelectDayTheme={onSelectDayTheme}
                onSelectNightTheme={onSelectNightTheme}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Section 4B: 2026 Christmas Limited Dynamic Theme Toggle (Auto 12/16 - 1/1) */}
      <section className="rounded-2xl bg-theme-card border border-theme-border p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-sm font-bold text-theme-text">
              <ChristmasTreeIconSvg className="w-4 h-4 shrink-0" />
              <span className="truncate">聖誕節限定裝飾（自動排程 12/16 - 1/1）</span>
            </div>
            <p className="text-[11.5px] text-theme-muted mt-1 leading-relaxed">
              {christmasPreference === 'auto'
                ? isChristmasSeason
                  ? '目前依節日排程自動啟用中，2027/01/02 起將自動恢復北歐簡約原樣。'
                  : '目前非聖誕期間（2026/12/16 – 2027/01/01 自動啟用），可隨時手動開啟預覽。'
                : christmasPreference === 'on'
                  ? '已手動開啟聖誕氛圍裝飾（含頭像聖誕帽、互動聖誕樹與輕量飄雪）。'
                  : '已手動關閉聖誕裝飾，目前維持北歐簡約風格。'}
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={isChristmasActive}
            aria-label="切換聖誕節限定裝飾"
            onClick={onToggleChristmas}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-theme-accent ${
              isChristmasActive
                ? 'bg-[#5A8A6F] dark:bg-[#6FA385]'
                : 'bg-theme-border dark:bg-[#3A4640]'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                isChristmasActive ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {christmasPreference !== 'auto' && (
          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-theme-border/60 text-[11px]">
            <span className="text-theme-muted">目前為手動覆蓋狀態</span>
            <button
              type="button"
              onClick={onResetChristmasAuto}
              className="px-2.5 py-1 rounded-lg bg-theme-bg border border-theme-border font-semibold text-theme-accent-strong hover:bg-theme-hover transition-colors"
            >
              恢復自動排程 (12/16 - 1/1)
            </button>
          </div>
        )}
      </section>

      {/* Section 5 (Admin Only): Dual-Tab Cloud Connection & Key Setup Panel */}
      {isAdmin && (
        <section className="rounded-2xl bg-theme-card border border-theme-border p-4 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-sm font-bold text-theme-text">
                <Link2 className="w-4 h-4 text-theme-accent" />
                <span>連線與金鑰設定</span>
              </div>
              <p className="text-xs text-theme-muted mt-1 leading-relaxed">
                綁定您專屬的 Google 試算表後端，即可跨手機即時同步日誌、成員權限與 Drive 照片備份。
              </p>
            </div>
          </div>

          {/* Sync Status Compact Strip */}
          <div className="rounded-xl bg-theme-bg px-3.5 py-2.5 text-xs space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-theme-muted">目前同步狀態</span>
              <span
                className={`font-semibold ${
                  !isCloudMode
                    ? 'text-theme-muted'
                    : syncStatus === 'synced'
                      ? 'text-[#4B7563] dark:text-[#8FB9A7]'
                      : syncStatus === 'error'
                        ? 'text-[#C26D5B] dark:text-[#E59384]'
                        : 'text-[#C27D42] dark:text-[#D89D6A]'
                }`}
              >
                {!isCloudMode
                  ? '本機體驗模式'
                  : syncStatus === 'synced'
                    ? '🟢 雲端試算表已連線'
                    : syncStatus === 'syncing'
                      ? '資料同步中...'
                      : syncStatus === 'offline_pending'
                        ? `離線暫存 (${offlineQueueCount} 筆待補傳)`
                        : '連線異常'}
              </span>
            </div>
            {lastSyncedAt && isCloudMode && (
              <div className="flex items-center justify-between text-[11px] text-theme-muted">
                <span>最後同步時間</span>
                <span className="font-num">{formatTimeHM(lastSyncedAt)}</span>
              </div>
            )}
            {!isOnline && (
              <div className="text-[11px] text-[#C27D42] dark:text-[#D89D6A]">
                目前裝置離線，新紀錄會暫存本機並於恢復連線後自動補傳。
              </div>
            )}
            {syncError && isCloudMode && (
              <div className="text-[11px] text-[#C26D5B] dark:text-[#D99586]">{syncError}</div>
            )}
          </div>

          {/* Dual-Tab Switcher: Tab A (3-Step Setup) / Tab B (Connection & Keys) */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-theme-soft">
            <button
              type="button"
              onClick={() => setSyncPanelTab('setup')}
              className={`min-h-[42px] px-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                syncPanelTab === 'setup'
                  ? 'bg-theme-card text-theme-text shadow-xs'
                  : 'text-theme-muted'
              }`}
            >
              ✨ 首次建立 (3 步完成)
            </button>
            <button
              type="button"
              onClick={() => setSyncPanelTab('connect')}
              className={`min-h-[42px] px-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                syncPanelTab === 'connect'
                  ? 'bg-theme-card text-theme-text shadow-xs'
                  : 'text-theme-muted'
              }`}
            >
              🔑 連線與金鑰設定
            </button>
          </div>

          {/* TAB A: ✨ 首次建立 (3 步完成) */}
          {syncPanelTab === 'setup' && (
            <div className="space-y-3.5">
              {/* Step 1 */}
              <div className="rounded-2xl bg-theme-bg border border-theme-border p-3.5 space-y-2.5">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-[#6B9080] text-white font-num text-xs font-bold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span className="text-xs font-bold text-theme-text">
                    步驟 1：開新表貼上公版程式
                  </span>
                </div>
                <p className="text-xs text-[#4C5C54] dark:text-[#C5CECA] leading-relaxed">
                  電腦點開{' '}
                  <a
                    href="https://sheets.new"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[#6B9080]/15 text-theme-accent-strong font-mono font-semibold underline decoration-[#6B9080]/60 underline-offset-2"
                  >
                    <span>sheets.new</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>{' '}
                  新建試算表 → 點上方「<strong>擴充功能 &gt; Apps Script</strong>」清空原本文字，貼上後端程式碼並按儲存。
                </p>

                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={handleCopyGasCode}
                    className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-theme-accent text-white text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="w-4 h-4 text-[#A5D6C0] dark:text-white" />
                        <span>已複製公版後端程式碼！</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>點此複製公版後端程式碼</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowCodePreview((p) => !p)}
                    className="min-h-[44px] px-2.5 rounded-xl bg-theme-card border border-theme-border text-xs font-medium text-theme-muted flex items-center gap-1 whitespace-nowrap"
                  >
                    <Code2 className="w-3.5 h-3.5" />
                    <span>{showCodePreview ? '收合' : '預覽'}</span>
                    {showCodePreview ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                {showCodePreview && (
                  <pre className="p-3 rounded-xl bg-[#141C1A] text-[#D8E2DC] text-[11px] font-mono overflow-x-auto max-h-56 leading-relaxed">
                    {GAS_BACKEND_CODE}
                  </pre>
                )}
              </div>

              {/* Step 2 */}
              <div className="rounded-2xl bg-theme-bg border border-theme-border p-3.5 space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-[#6B9080] text-white font-num text-xs font-bold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span className="text-xs font-bold text-theme-text">
                    步驟 2：一鍵建表與部署網址
                  </span>
                </div>
                <p className="text-xs text-[#4C5C54] dark:text-[#C5CECA] leading-relaxed">
                  上方選單改選{' '}
                  <code className="px-1.5 py-0.5 rounded-md bg-[#E09F67]/18 text-[#9A5D28] dark:text-[#F0C196] font-mono font-semibold">
                    setupAll
                  </code>{' '}
                  按「<strong>▶ 執行</strong>」（點進階允許授權）→ 右上角「<strong>部署 &gt; 新增部署作業</strong>」選網頁應用程式（身分選<strong>我</strong>、存取選<strong>所有人</strong>），複製產生的網址。
                </p>
              </div>

              {/* Step 3 */}
              <div className="rounded-2xl bg-theme-bg border border-theme-border p-3.5 space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-[#6B9080] text-white font-num text-xs font-bold flex items-center justify-center shrink-0">
                    3
                  </span>
                  <span className="text-xs font-bold text-theme-text">
                    步驟 3：填入網址與金鑰啟用
                  </span>
                </div>
                <p className="text-xs text-[#4C5C54] dark:text-[#C5CECA] leading-relaxed">
                  到試算表下方{' '}
                  <code className="px-1.5 py-0.5 rounded-md bg-[#6B9080]/15 text-theme-accent-strong font-mono font-semibold">
                    Members
                  </code>{' '}
                  分頁複製「<strong>爸爸</strong>」的金鑰，點下方按鈕貼上即完成！
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSyncPanelTab('connect')}
                className="w-full min-h-[48px] px-4 rounded-xl bg-theme-accent text-white text-sm font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
              >
                <span>下一步：前往設定連線金鑰 ›</span>
              </button>
            </div>
          )}

          {/* TAB B: 🔑 連線與金鑰設定 */}
          {syncPanelTab === 'connect' && (
            <div className="space-y-4">
              {/* Top Green Callout: LINE Invite Link Quick Binder */}
              <div className="rounded-2xl bg-theme-accent/14 border border-theme-accent/35 p-3.5 space-y-2.5">
                <div className="text-xs font-bold text-[#35594A] dark:text-[#A9D1BE] leading-snug">
                  📲 收到家人傳的 LINE 邀請連結嗎？（桌面 App 免手打字）
                </div>
                <p className="text-[11px] text-[#4C665B] dark:text-[#BFD1C7] leading-relaxed">
                  將整串邀請連結貼在下方或直接點按鈕讀取剪貼簿，自動解析網址與金鑰並立即測試連線。
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={inviteLinkDraft}
                    onChange={(e) => setInviteLinkDraft(e.target.value)}
                    placeholder="貼上家人傳來的完整邀請連結..."
                    className="flex-1 min-w-0 min-h-[42px] px-3 rounded-xl bg-theme-card dark:bg-theme-bg border border-theme-accent/35 text-xs text-theme-text placeholder:text-[#8CA096] focus:outline-none focus:ring-2 focus:ring-theme-accent"
                  />
                  <button
                    type="button"
                    disabled={testing}
                    onClick={() => void handlePasteAndBindInvite()}
                    className="min-h-[42px] px-3 rounded-xl bg-theme-accent text-white text-xs font-bold whitespace-nowrap shrink-0 active:scale-95 transition-transform disabled:opacity-60"
                  >
                    📋 一鍵貼上綁定
                  </button>
                </div>
              </div>

              {/* Field 1: Web App URL */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-theme-text">
                  1. 網頁應用程式網址
                </label>
                <input
                  type="url"
                  value={urlDraft}
                  onChange={(e) => setUrlDraft(e.target.value)}
                  placeholder="貼上 https://script.google.com/macros/s/..."
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-theme-bg border border-theme-border text-xs font-num text-theme-text placeholder:text-[#9AA7A0] focus:outline-none focus:ring-2 focus:ring-theme-accent"
                />
              </div>

              {/* Field 2: Exclusive Access Key */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-theme-text">
                  2. 專屬連線金鑰
                </label>
                <div className="relative flex items-center">
                  <input
                    type={showSyncKey ? 'text' : 'password'}
                    value={syncKeyDraft}
                    onChange={(e) => setSyncKeyDraft(e.target.value)}
                    placeholder="貼上試算表 Members 分頁內的金鑰"
                    autoComplete="off"
                    className="w-full min-h-[44px] pl-3.5 pr-11 rounded-xl bg-theme-bg border border-theme-border text-xs font-num text-theme-text placeholder:text-[#9AA7A0] focus:outline-none focus:ring-2 focus:ring-theme-accent"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSyncKey((s) => !s)}
                    aria-label={showSyncKey ? '隱藏金鑰' : '顯示金鑰'}
                    className="absolute right-1.5 w-9 h-9 rounded-lg flex items-center justify-center text-theme-muted"
                  >
                    {showSyncKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Field 3: Optional Local Gemini API Key */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-1 text-xs font-semibold text-theme-text">
                    <Sparkles className="w-3.5 h-3.5 text-[#E09F67]" />
                    <span>3. Gemini API Key（語音拆單）</span>
                  </label>
                  <span className="text-[11px] text-theme-muted">僅存本機裝置</span>
                </div>
                <div className="relative flex items-center">
                  <input
                    type={showGeminiKey ? 'text' : 'password'}
                    value={geminiKeyDraft}
                    onChange={(e) => setGeminiKeyDraft(e.target.value)}
                    placeholder="選填：貼上 AIza... 金鑰啟用語音 AI 拆單"
                    autoComplete="off"
                    className="w-full min-h-[44px] pl-3.5 pr-11 rounded-xl bg-theme-bg border border-theme-border text-xs font-num text-theme-text placeholder:text-[#9AA7A0] focus:outline-none focus:ring-2 focus:ring-[#E09F67]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowGeminiKey((s) => !s)}
                    aria-label={showGeminiKey ? '隱藏 Gemini 金鑰' : '顯示 Gemini 金鑰'}
                    className="absolute right-1.5 w-9 h-9 rounded-lg flex items-center justify-center text-theme-muted"
                  >
                    {showGeminiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[11px] text-theme-muted leading-relaxed">
                  此金鑰僅儲存在這台裝置的瀏覽器本機，不會同步或上傳至試算表。
                </p>
              </div>

              {/* Primary Save & Sync CTA */}
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={testing}
                  onClick={() => void handleSaveAndSyncAll()}
                  className="w-full min-h-[48px] px-4 rounded-xl bg-theme-accent text-white text-sm font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform disabled:opacity-60"
                >
                  {testing ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>正在儲存並測試連線...</span>
                    </>
                  ) : (
                    <span>🚀 儲存設定並同步</span>
                  )}
                </button>

                {(isCloudMode || offlineQueueCount > 0) && (
                  <div className="flex items-center gap-2">
                    {isCloudMode && offlineQueueCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void onPushNow()}
                        className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#E09F67] text-white text-xs font-semibold whitespace-nowrap"
                      >
                        立即補傳離線佇列 ({offlineQueueCount})
                      </button>
                    )}

                    {isCloudMode && (
                      <button
                        type="button"
                        onClick={() => setShowDisconnectConfirm(true)}
                        className="flex-1 min-h-[40px] px-3 rounded-xl bg-theme-bg border border-[#D68C7C]/50 text-[#B85745] dark:text-[#F0A595] hover:bg-[#D68C7C]/10 text-xs font-semibold flex items-center justify-center gap-1 whitespace-nowrap transition-colors"
                      >
                        <Unlink className="w-3.5 h-3.5 shrink-0" />
                        <span>斷開連線 / 清除本機綁定</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {testFeedback && (
                <div
                  className={`p-3 rounded-xl text-xs leading-relaxed ${
                    testFeedback.ok
                      ? 'bg-[#6B9080]/12 text-[#3F6353] dark:text-[#9AC2B0]'
                      : 'bg-[#D68C7C]/15 text-[#A94C3A] dark:text-[#F0ABA0]'
                  }`}
                >
                  {testFeedback.text}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Section 6: PWA Install Prompt */}
      <PWAInstallButton variant="card" />

      {/* Section 7: Share to Other New Parent Friends Card */}
      <section className="rounded-2xl bg-theme-card border border-theme-border p-4 space-y-3">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#E09F67]/15 dark:bg-[#D89D6A]/18 text-[#C88449] dark:text-[#E0A976] flex items-center justify-center shrink-0">
            <Gift className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-theme-text">
              分享給新手爸媽朋友
            </div>
            <p className="text-xs text-theme-muted mt-0.5 leading-relaxed">
              附帶乾淨公開網址（不含個人試算表與金鑰），朋友點開即可直接試用並建立自家日誌。
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void handleCopyDemoShare()}
            className="min-h-[46px] px-3 rounded-xl bg-[#E09F67] dark:bg-[#C68652] text-white text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform whitespace-nowrap"
          >
            {copiedShare ? (
              <>
                <Check className="w-4 h-4 shrink-0" />
                <span>已複製推薦文案！</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 shrink-0" />
                <span>複製推薦文案</span>
              </>
            )}
          </button>

          <a
            href={friendLineShareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[46px] px-3 rounded-xl bg-[#06C755] hover:bg-[#05B34C] text-white text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>直接傳 LINE 分享</span>
          </a>
        </div>
      </section>

      {/* Section 8: Manual Archive & Purge Local Demo Data Rescue Card */}
      {(isAdmin || isCloudMode) && (
        <section className="rounded-2xl bg-theme-card border border-theme-border p-4">
          {!confirmPurgeDemo ? (
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-theme-text">
                  封存並清空本機體驗資料
                </div>
                <p className="text-xs text-theme-muted mt-0.5 leading-relaxed">
                  {isCloudMode
                    ? '移除混入的體驗假資料與未同步暫存，並立即從 Google 試算表重新拉取乾淨的正式資料'
                    : '封存並清空目前的本機體驗範例資料，還原為空白紀錄狀態'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmPurgeDemo(true)}
                className="min-h-[40px] px-3 rounded-xl bg-[#D68C7C]/12 border border-[#D68C7C]/35 text-xs font-semibold text-[#B85745] dark:text-[#F0A595] flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-95 transition-transform"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>清空本機體驗資料</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[#B85745] dark:text-[#F0A595] leading-relaxed">
                {isCloudMode
                  ? '確定要封存並清空本機所有體驗假資料與待同步暫存，並立即從 Google 試算表重新拉取正式資料覆蓋畫面嗎？'
                  : '確定要封存並清空本機所有體驗假資料，還原為空白狀態嗎？'}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={purgingDemo}
                  onClick={() => setConfirmPurgeDemo(false)}
                  className="flex-1 min-h-[42px] rounded-xl bg-theme-bg border border-theme-border text-xs font-semibold text-theme-muted disabled:opacity-50"
                >
                  取消
                </button>
                <button
                  type="button"
                  disabled={purgingDemo}
                  onClick={async () => {
                    setPurgingDemo(true);
                    await onArchiveAndClearDemo();
                    setPurgingDemo(false);
                    setConfirmPurgeDemo(false);
                  }}
                  className="flex-1 min-h-[42px] rounded-xl bg-[#D68C7C] text-white text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform disabled:opacity-60"
                >
                  {purgingDemo && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>{purgingDemo ? '清理並拉取中...' : '確定清空並拉取'}</span>
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Section 9 (Demo Mode Admin Only): Reset Demo Data */}
      {isAdmin && !isCloudMode && (
        <section className="rounded-2xl bg-theme-card border border-theme-border p-4">
          {!confirmReset ? (
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-theme-text">
                  重設為預設體驗範例資料
                </div>
                <p className="text-xs text-theme-muted mt-0.5">
                  重新產生「小知知」預設示範數據以便重新體驗
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="min-h-[40px] px-3 rounded-xl bg-theme-bg border border-theme-border text-xs font-semibold text-theme-muted flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>重設</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <p className="text-xs font-medium text-[#B85745] dark:text-[#F0A595]">
                確定要覆蓋目前資料並重新載入範例紀錄嗎？
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="flex-1 min-h-[42px] rounded-xl bg-theme-bg text-xs font-semibold text-theme-muted"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetDemo();
                    setConfirmReset(false);
                  }}
                  className="flex-1 min-h-[42px] rounded-xl bg-[#D68C7C] text-white text-xs font-semibold"
                >
                  確認重設範例
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Section 9.5: Data & System Maintenance (One-Click Cache Repair & Resync) */}
      <section className="rounded-2xl bg-theme-card border border-theme-border px-4 py-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-bold text-theme-text">資料與系統維護</div>
          {offlineQueueCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-[#E09F67]/20 text-[#9E5B1E] dark:text-[#F3C698] text-[10px] font-bold font-num">
              {offlineQueueCount} 筆待同步
            </span>
          )}
        </div>

        <button
          type="button"
          disabled={isClearingCache}
          onClick={handleClickClearCache}
          className="w-full min-h-[42px] px-3.5 rounded-xl bg-theme-soft hover:bg-theme-hover border border-theme-border text-theme-text text-xs font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-all disabled:opacity-65"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 text-theme-accent shrink-0 ${
              isClearingCache ? 'animate-spin' : ''
            }`}
          />
          <span>
            {isClearingCache
              ? '正在清除快取並重新同步...'
              : '🧹 清除本機快取並重新同步'}
          </span>
        </button>

        <p className="text-[11px] text-theme-muted leading-relaxed">
          當畫面卡在舊版、同步異常或資料顯示不完整時使用。不會刪除 Google 試算表與雲端硬碟裡的任何資料，也不會登出你的連線金鑰。
        </p>
      </section>

      {/* Section 10: App Version, Release Notes Replay & Manual Update Check */}
      <section className="rounded-2xl bg-theme-card border border-theme-border px-4 py-3.5 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-theme-text">
                版本資訊與更新內容
              </span>
              <span className="px-2 py-0.5 rounded-full bg-theme-soft border border-theme-border text-[10px] font-bold text-theme-text font-num">
                {normalizeVersionTag(appVersion)}
              </span>
              {hasAppUpdate && (
                <span className="px-2 py-0.5 rounded-full bg-theme-accent/15 text-theme-accent-strong text-[10px] font-bold">
                  有新版本{remoteVersion ? ` (${normalizeVersionTag(remoteVersion)})` : ''}
                </span>
              )}
            </div>
            <p className="text-[11px] text-theme-muted mt-0.5 leading-relaxed">
              {hasAppUpdate && remoteTitle
                ? `${remoteTitle} · 更新後完整保留試算表與寶寶資料`
                : hasAppUpdate
                  ? '更新後不影響現有資料、試算表網址與金鑰設定'
                  : '自動偵測新版本 · 更新不會清除任何本機資料'}
            </p>
          </div>
        </div>

        {currentReleaseHighlights.length > 0 && (
          <div className="rounded-xl bg-theme-bg border border-theme-border/80 px-3 py-2.5 space-y-1.5">
            <div className="text-[11px] font-bold text-theme-accent-strong">
              本次 {normalizeVersionTag(appVersion)} 主要更新亮點
            </div>
            <ul className="space-y-1.5 text-[11px] text-theme-muted leading-relaxed">
              {currentReleaseHighlights.map((item, idx) => {
                const colonIdx = item.indexOf('：');
                return (
                  <li key={idx} className="leading-snug">
                    {colonIdx > 0 ? (
                      <>
                        <strong className="font-semibold text-theme-text">
                          {item.slice(0, colonIdx)}：
                        </strong>
                        {item.slice(colonIdx + 1)}
                      </>
                    ) : (
                      item
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenWhatsNew}
            className="flex-1 min-h-[38px] px-3 rounded-xl bg-theme-bg border border-theme-border text-theme-text hover:bg-theme-hover text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-95 transition-all"
          >
            <ClipboardList className="w-3.5 h-3.5 text-theme-accent shrink-0" />
            <span>查看本次更新內容</span>
          </button>

          {hasAppUpdate ? (
            <button
              type="button"
              disabled={isUpdatingApp}
              onClick={onApplyAppUpdate}
              className="min-h-[38px] px-3.5 rounded-xl bg-theme-accent text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 active:scale-95 transition-transform disabled:opacity-70"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isUpdatingApp ? 'animate-spin' : ''}`} />
              <span>{isUpdatingApp ? '更新中...' : '立即更新'}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isCheckingUpdate}
              onClick={() => void onCheckAppUpdate()}
              className="min-h-[38px] px-3.5 rounded-xl bg-theme-bg border border-theme-border text-theme-text hover:bg-theme-hover text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 active:scale-95 transition-all disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-theme-accent ${isCheckingUpdate ? 'animate-spin' : ''}`} />
              <span>{isCheckingUpdate ? '檢查中...' : '檢查更新'}</span>
            </button>
          )}
        </div>

        <p className="text-[10.5px] text-theme-muted leading-relaxed pt-1 border-t border-theme-border/60">
          本機快取自動保留各空間最新 200 筆以節省手機空間，完整歷史紀錄皆安全保存在各自的 Google 試算表中。
        </p>
      </section>

      {/* Centered Confirmation Popup for Disconnecting Cloud Sync */}
      {showDisconnectConfirm && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-5"
          onClick={() => setShowDisconnectConfirm(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="disconnect-cloud-title"
            className="w-full max-w-xs rounded-2xl bg-theme-card border border-theme-border p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-[#C45344] dark:text-[#F09A8E]">
                <div className="w-9 h-9 rounded-xl bg-[#D05A4B]/14 flex items-center justify-center shrink-0">
                  <Unlink className="w-4.5 h-4.5" />
                </div>
                <h3
                  id="disconnect-cloud-title"
                  className="text-base font-bold text-theme-text leading-snug"
                >
                  確定要斷開雲端同步連線嗎？
                </h3>
              </div>
              <p className="text-xs text-theme-muted leading-relaxed">
                確定要斷開雲端同步連線嗎？斷開後本機將切換回離線模式，若要重新同步需再次貼上 Apps Script 網址與專屬連線金鑰（試算表中的雲端資料不會被刪除）。
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowDisconnectConfirm(false)}
                className="flex-1 min-h-[44px] rounded-xl bg-theme-bg border border-theme-border text-xs font-semibold text-theme-text hover:bg-theme-hover active:scale-[0.98] transition-transform"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleDisconnect}
                className="flex-1 min-h-[44px] rounded-xl bg-[#D05A4B] hover:bg-[#BA4A3C] text-white text-xs font-semibold shadow-sm active:scale-[0.98] transition-transform"
              >
                確認斷開連線
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Centered Confirmation Popup for Cache Clear when Offline Pending Queue Exists */}
      {showCacheClearOfflineConfirm && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-5"
          onClick={() => setShowCacheClearOfflineConfirm(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cache-clear-offline-title"
            className="w-full max-w-xs rounded-2xl bg-theme-card border border-theme-border p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-2">
              <h3
                id="cache-clear-offline-title"
                className="text-base font-bold text-theme-text leading-snug"
              >
                ⚠️ 尚有離線待同步紀錄
              </h3>
              <p className="text-xs text-theme-muted leading-relaxed">
                ⚠️ 目前尚有 {offlineQueueCount} 筆離線待同步紀錄，建議先點『立即同步』。強制清除快取將會遺失這些未上傳的紀錄，確定要繼續嗎？
              </p>
            </div>

            <div className="space-y-2">
              {isCloudMode && isOnline && (
                <button
                  type="button"
                  disabled={isSyncingBeforeClear}
                  onClick={() => void handleSyncBeforeClear()}
                  className="w-full min-h-[42px] rounded-xl bg-theme-accent text-white text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform disabled:opacity-65"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${isSyncingBeforeClear ? 'animate-spin' : ''}`}
                  />
                  <span>{isSyncingBeforeClear ? '正在同步中...' : '立即同步'}</span>
                </button>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowCacheClearOfflineConfirm(false)}
                  className="flex-1 min-h-[42px] rounded-xl bg-theme-bg border border-theme-border text-xs font-semibold text-theme-text hover:bg-theme-hover active:scale-[0.98] transition-transform"
                >
                  取消
                </button>
                <button
                  type="button"
                  disabled={isClearingCache}
                  onClick={() => void executeCacheClearAndResync()}
                  className="flex-1 min-h-[42px] rounded-xl bg-[#D05A4B] text-white text-xs font-bold active:scale-[0.98] transition-transform disabled:opacity-65"
                >
                  仍要清除並重整
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
