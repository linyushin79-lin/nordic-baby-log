import React, { useEffect, useRef, useState } from 'react';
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
} from 'lucide-react';
import { GAS_BACKEND_CODE } from '../data/gasTemplate';
import { getDayThemeById, getNightThemeById } from '../data/themes';
import { isValidGasUrl, parseInviteLinkString } from '../hooks/useBabyStore';
import {
  BabyProfile,
  CollabNotifySettings,
  DayThemeId,
  FamilyMember,
  InviteSession,
  MemberRole,
  NightThemeId,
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
  onToggleMemberStatus: (memberId: string) => void;
  onDeleteMember: (memberId: string) => void;
  onCopyInviteLink: (member: FamilyMember) => void;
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
  appVersion: string;
  remoteVersion: string | null;
  remoteTitle: string | null;
  hasAppUpdate: boolean;
  isCheckingUpdate: boolean;
  isUpdatingApp: boolean;
  onCheckAppUpdate: () => Promise<void>;
  onApplyAppUpdate: () => void;
  onOpenWhatsNew: () => void;
}

const DEFAULT_CAREGIVERS = ['媽媽', '爸爸', '保母', '家人'];

interface SwipeableMemberCardProps {
  member: FamilyMember;
  copiedId: string | null;
  onCopyInviteLink: (member: FamilyMember) => void;
  onToggleStatus: (memberId: string) => void;
  onEdit: (member: FamilyMember) => void;
  onDelete: (memberId: string) => void;
  onPreview: (member: FamilyMember) => void;
}

const SwipeableMemberCard: React.FC<SwipeableMemberCardProps> = ({
  member,
  copiedId,
  onCopyInviteLink,
  onToggleStatus,
  onEdit,
  onDelete,
  onPreview,
}) => {
  const [offsetX, setOffsetX] = useState(0);
  const startXRef = useRef<number | null>(null);
  const isDisabled = member.status === 'disabled';
  const isCopied = copiedId === member.id;

  const daysLabel =
    member.role === 'admin' || member.viewDaysLimit === null
      ? '不限天數'
      : `僅看最近 ${member.viewDaysLimit} 天`;

  const handleTouchStart = (e: React.TouchEvent) => {
    startXRef.current = e.touches[0].clientX;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (startXRef.current === null) return;
    const dx = e.touches[0].clientX - startXRef.current;
    if (dx < 0) {
      setOffsetX(Math.max(-88, dx));
    } else if (offsetX < 0) {
      setOffsetX(Math.min(0, offsetX + dx));
    }
  };

  const handleTouchEnd = () => {
    startXRef.current = null;
    setOffsetX((curr) => (curr < -42 ? -80 : 0));
  };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-theme-border bg-[#D68C7C]">
      {/* Revealed swipe-left delete action */}
      <button
        type="button"
        onClick={() => onDelete(member.id)}
        aria-label={`刪除成員 ${member.name}`}
        className="absolute inset-y-0 right-0 w-20 bg-[#C96B59] text-white flex flex-col items-center justify-center gap-1 text-[11px] font-semibold"
      >
        <Trash2 className="w-4 h-4" />
        <span>刪除成員</span>
      </button>

      {/* Foreground card */}
      <div
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={{ transform: `translateX(${offsetX}px)` }}
        className={`relative p-3.5 bg-theme-bg transition-transform duration-150 space-y-2.5 ${
          isDisabled ? 'opacity-75' : ''
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-bold text-theme-text">
                {member.name}
              </span>
              <span
                className={`text-[11px] font-semibold inline-flex items-center gap-1 ${
                  member.role === 'admin'
                    ? 'text-theme-accent-strong'
                    : 'text-[#C27D42] dark:text-[#E0A976]'
                }`}
              >
                {member.role === 'admin' ? (
                  <ShieldCheck className="w-3.5 h-3.5" />
                ) : (
                  <Shield className="w-3.5 h-3.5" />
                )}
                <span>{member.role === 'admin' ? '管理員' : '協作者'}</span>
              </span>
              <span className="text-[11px] font-semibold">
                {isDisabled ? '🔴 停用' : '🟢 啟用中'}
              </span>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-theme-muted mt-1 flex-wrap">
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="w-3 h-3 text-[#6D8EA0]" />
                <span>{daysLabel}</span>
              </span>
              {member.adminNote && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{member.adminNote}</span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onEdit(member)}
            aria-label={`編輯 ${member.name}`}
            className="w-9 h-9 rounded-xl bg-theme-card border border-theme-border text-theme-muted flex items-center justify-center shrink-0"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Action row */}
        <div className="flex items-center gap-1.5 pt-0.5">
          <button
            type="button"
            onClick={() => onCopyInviteLink(member)}
            className="flex-1 min-h-[38px] px-2.5 rounded-xl bg-theme-accent text-white text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform whitespace-nowrap"
          >
            {isCopied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#A5D6C0]" />
                <span>已複製連結</span>
              </>
            ) : (
              <span>📲 複製邀請連結</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onToggleStatus(member.id)}
            className={`min-h-[38px] px-2.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap ${
              isDisabled
                ? 'bg-[#6B9080]/15 border-theme-accent/40 text-theme-accent-strong'
                : 'bg-theme-card border-theme-border text-[#B85745] dark:text-[#F0A595]'
            }`}
          >
            {isDisabled ? '啟用' : '停用'}
          </button>

          <button
            type="button"
            onClick={() => onPreview(member)}
            title={`模擬以「${member.name}」的邀請連結開啟畫面`}
            className="min-h-[38px] px-2.5 rounded-xl bg-theme-card border border-theme-border text-theme-muted text-xs font-medium flex items-center gap-1 whitespace-nowrap"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>預覽</span>
          </button>
        </div>
      </div>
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
  onOpenAddMember,
  onEditMember,
  onToggleMemberStatus,
  onDeleteMember,
  onCopyInviteLink,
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
  appVersion,
  remoteVersion,
  remoteTitle,
  hasAppUpdate,
  isCheckingUpdate,
  isUpdatingApp,
  onCheckAppUpdate,
  onApplyAppUpdate,
  onOpenWhatsNew,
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
  const [showCodePreview, setShowCodePreview] = useState(false);
  const [themePanelExpanded, setThemePanelExpanded] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmPurgeDemo, setConfirmPurgeDemo] = useState(false);
  const [purgingDemo, setPurgingDemo] = useState(false);
  const [showDisconnectConfirm, setShowDisconnectConfirm] = useState(false);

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

  const handleCopyDemoShare = async () => {
    const cleanUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : '';
    const shareText = [
      '🍼 推薦一個超好用的免費「寶寶成長日誌（Nordic Baby Log）」給各位新手爸媽！',
      '✨ 免註冊點開即可直接體驗：',
      '・單手秒記喝奶（含混餵）、尿布、睡眠、體溫與每日保健品打卡',
      '・自動預估下一餐時間＆提前泡奶提醒、深夜護眼模式',
      '・內建 WHO 女寶/男寶生長曲線、24 小時作息分析與 AI 語音拆單',
      '・支援各自綁定自家 Google 試算表，夫妻與保母即時同步！',
      '',
      `👉 立即體驗：${cleanUrl}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(shareText);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = shareText;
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

  const handleAddCaregiver = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    onAddCustomCaregiver(customName.trim());
    setCustomName('');
  };

  return (
    <div className="px-4 py-4 space-y-5">
      {/* Invite Session Identity Banner (when logged in via invite link or preview) */}
      {isInviteMode && (
        <section className="rounded-2xl bg-[#E09F67]/12 dark:bg-[#C68652]/18 border border-[#E09F67]/40 p-4 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-[#9A5D28] dark:text-[#F0C196]">
                專屬邀請連結登入中 · 記錄人：{caregiver}
              </div>
              <p className="text-xs text-[#64746B] dark:text-[#C5CECA] mt-1 leading-relaxed">
                目前角色為「<strong>{isAdmin ? '管理員' : '協作者（保母/家人）'}</strong>」，
                {viewDaysLimit !== null
                  ? `可檢視最近 ${viewDaysLimit} 天內的寶寶日誌與統計。`
                  : '可查閱所有歷史紀錄。'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onExitInviteSession}
            className="w-full min-h-[40px] rounded-xl bg-theme-card/90 border border-[#E09F67]/40 text-xs font-semibold text-[#9A5D28] dark:text-[#F0C196] flex items-center justify-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>離開邀請連結（切回管理員檢視）</span>
          </button>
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

      {/* Section 2 (Admin Only): Nanny & Family Permissions Management */}
      {isAdmin && (
        <section className="rounded-2xl bg-theme-card border border-theme-border p-4 space-y-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-sm font-bold text-theme-text">
                <KeyRound className="w-4 h-4 text-theme-accent" />
                <span>保母與家人權限管理</span>
              </div>
              <p className="text-xs text-theme-muted mt-1 leading-relaxed">
                為保母或長輩建立專屬邀請連結，點開免設定即可自動代入身分並限制可查閱天數。
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenAddMember}
              className="min-h-[38px] px-3 rounded-xl bg-theme-accent text-white text-xs font-semibold flex items-center gap-1 shrink-0 whitespace-nowrap active:scale-95 transition-transform"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>新增成員</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {members.map((member) => (
              <SwipeableMemberCard
                key={member.id}
                member={member}
                copiedId={copiedMemberId}
                onCopyInviteLink={handleCopyMemberLink}
                onToggleStatus={onToggleMemberStatus}
                onEdit={onEditMember}
                onDelete={onDeleteMember}
                onPreview={onPreviewMember}
              />
            ))}
          </div>

          <p className="text-[11px] text-theme-muted leading-relaxed pt-0.5">
            向左滑動成員卡片或點擊編輯即可刪除；停用或刪除成員後，<strong>過往記錄與照片皆 100% 保留</strong>。
          </p>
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

      {/* Section 3.5: Per-Device Collaboration Notification Settings */}
      <section className="rounded-2xl bg-theme-card border border-theme-border p-4 space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-sm font-bold text-theme-text">
              <Bell className="w-4 h-4 text-theme-accent shrink-0" />
              <span>協作通知設定</span>
            </div>
            <p className="text-[11px] text-theme-muted mt-1 leading-relaxed">
              儲存於本機，各支手機可獨立設定；系統自動過濾，僅通知「非本機身分（{caregiver}）」的新增項目。
            </p>
          </div>
        </div>

        {/* Toggle 1: Enable Collab Notifications */}
        <div className="rounded-xl bg-theme-bg border border-theme-border p-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-bold text-theme-text">啟用協作即時通知</div>
            <div className="text-[11px] text-theme-muted mt-0.5 leading-snug">
              另一半或照顧者新增紀錄時，頂部彈出提醒橫幅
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

        {/* Option 2: Trigger Condition (when enabled) */}
        {collabNotifySettings.enabled && (
          <div className="space-y-2">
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

        {/* Toggle 3: LINE Quick-Share Button After Saving */}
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

      {/* Section 7: Share Demo Mode Card (Clean URL without personal api/key params) */}
      <section className="rounded-2xl bg-theme-card border border-theme-border p-4 space-y-3">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#E09F67]/15 dark:bg-[#D89D6A]/18 text-[#C88449] dark:text-[#E0A976] flex items-center justify-center shrink-0">
            <Gift className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-theme-text">
              分享給其他新手爸媽朋友
            </div>
            <p className="text-xs text-theme-muted mt-0.5 leading-relaxed">
              自動產生不含個人試算表網址與金鑰的乾淨體驗連結，朋友點開即可直接試用並各自建立自家日誌。
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleCopyDemoShare()}
          className="w-full min-h-[46px] px-4 rounded-xl bg-[#E09F67] dark:bg-[#C68652] text-white text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
        >
          {copiedShare ? (
            <>
              <Check className="w-4 h-4" />
              <span>已複製體驗版分享文案與乾淨網址！</span>
            </>
          ) : (
            <>
              <Copy className="w-4 h-4" />
              <span>複製體驗版分享文案與網址</span>
            </>
          )}
        </button>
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

      {/* Section 10: App Version, Release Notes Replay & Manual Update Check */}
      <section className="rounded-2xl bg-theme-card border border-theme-border px-4 py-3.5 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-theme-text font-num">
                版本：v{appVersion}
              </span>
              {hasAppUpdate && (
                <span className="px-2 py-0.5 rounded-full bg-theme-accent/15 text-theme-accent-strong text-[10px] font-bold">
                  有新版本{remoteVersion ? ` (v${remoteVersion})` : ''}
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
    </div>
  );
};
