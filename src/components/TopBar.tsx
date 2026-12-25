import React from 'react';
import {
  ChevronDown,
  Cloud,
  CloudOff,
  Moon,
  RefreshCw,
  Sparkles,
  Sun,
  SunMoon,
} from 'lucide-react';
import { ThemePalette } from '../data/themes';
import { BabyProfile, MemberRole, SyncStatus, ThemeMode } from '../types/baby';
import { calculateBabyAge } from '../utils/formatters';

interface TopBarProps {
  profile: BabyProfile;
  caregiver: string;
  isInviteMode: boolean;
  currentRole: MemberRole;
  isCloudMode: boolean;
  syncStatus: SyncStatus;
  offlineQueueCount: number;
  themeMode: ThemeMode;
  isDark: boolean;
  activeTheme: ThemePalette;
  workspaceCount?: number;
  onOpenWorkspaceSwitcher?: () => void;
  onCycleTheme: () => void;
  onOpenThemePicker: () => void;
  onSyncBadgeClick: () => void;
  onManualRefresh: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  profile,
  caregiver,
  isInviteMode,
  currentRole,
  isCloudMode,
  syncStatus,
  offlineQueueCount,
  themeMode,
  isDark,
  activeTheme,
  workspaceCount = 1,
  onOpenWorkspaceSwitcher,
  onCycleTheme,
  onOpenThemePicker,
  onSyncBadgeClick,
  onManualRefresh,
}) => {
  const age = calculateBabyAge(profile.birthDate);

  const syncMeta = (() => {
    switch (syncStatus) {
      case 'synced':
        return {
          label: '雲端已同步',
          icon: <Cloud className="w-3.5 h-3.5 text-theme-accent" />,
          textClass: 'text-theme-accent-strong',
        };
      case 'syncing':
        return {
          label: '同步中',
          icon: <RefreshCw className="w-3.5 h-3.5 text-[#6D8EA0] animate-spin" />,
          textClass: 'text-[#6D8EA0] dark:text-[#80A2B5]',
        };
      case 'offline_pending':
        return {
          label: offlineQueueCount > 0 ? `離線待同步 (${offlineQueueCount})` : '離線待同步',
          icon: <CloudOff className="w-3.5 h-3.5 text-[#E09F67]" />,
          textClass: 'text-[#C27D42] dark:text-[#D89D6A]',
        };
      case 'error':
        return {
          label: '同步異常',
          icon: <CloudOff className="w-3.5 h-3.5 text-[#D68C7C]" />,
          textClass: 'text-[#C26D5B] dark:text-[#D99586]',
        };
      default:
        return {
          label: '體驗模式',
          icon: <Sparkles className="w-3.5 h-3.5 text-theme-muted" />,
          textClass: 'text-theme-muted',
        };
    }
  })();

  const themeMeta = (() => {
    if (themeMode === 'auto') {
      return {
        label: isDark ? '自動・夜' : '自動・日',
        icon: <SunMoon className="w-4 h-4" />,
        title: '目前為自動護眼切換（22:00–06:59 深夜模式），點擊切換模式',
      };
    }
    if (themeMode === 'light') {
      return {
        label: '日間',
        icon: <Sun className="w-4 h-4" />,
        title: '強制日間模式，點擊切換為深夜模式',
      };
    }
    return {
      label: '深夜',
      icon: <Moon className="w-4 h-4" />,
      title: '強制深夜護眼模式，點擊恢復自動切換',
    };
  })();

  return (
    <header className="sticky top-0 z-30 h-14 px-4 flex items-center justify-between gap-2 bg-theme-bg/94 backdrop-blur-md border-b border-theme-border">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 min-w-0">
          {onOpenWorkspaceSwitcher ? (
            <button
              type="button"
              onClick={onOpenWorkspaceSwitcher}
              aria-label={`切換寶寶空間（目前：${profile.name}，共 ${workspaceCount} 個空間）`}
              title="切換或加入其他寶寶空間"
              className="inline-flex items-center gap-1 px-2 py-0.5 -ml-2 rounded-xl hover:bg-theme-hover active:scale-95 transition-all min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-theme-accent"
            >
              <h1 className="text-base font-bold tracking-tight text-theme-text truncate">
                {profile.name}
              </h1>
              <ChevronDown className="w-3.5 h-3.5 text-theme-muted shrink-0" />
              {workspaceCount > 1 && (
                <span className="px-1.5 py-0.2 rounded-full bg-theme-accent/15 text-theme-accent-strong text-[10px] font-num font-bold shrink-0">
                  {workspaceCount}
                </span>
              )}
            </button>
          ) : (
            <h1 className="text-base font-bold tracking-tight text-theme-text truncate">
              {profile.name}
            </h1>
          )}
          <span className="text-xs text-theme-muted font-num whitespace-nowrap shrink-0">
            {age.daysLabel}
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-theme-muted leading-tight mt-0.5 truncate">
          <span
            className={`font-semibold whitespace-nowrap ${
              currentRole === 'viewer'
                ? 'text-[#4E7286] dark:text-[#9EC1D4]'
                : isInviteMode
                  ? 'text-[#C88449] dark:text-[#E0A976]'
                  : 'text-theme-text'
            }`}
          >
            {currentRole === 'viewer' ? `檢視者：${caregiver}` : `記錄人：${caregiver}`}
          </span>
          <span aria-hidden="true">·</span>
          {currentRole === 'admin' ? (
            <button
              type="button"
              onClick={onSyncBadgeClick}
              className={`inline-flex items-center gap-1 font-medium whitespace-nowrap hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-theme-accent rounded ${syncMeta.textClass}`}
            >
              {syncMeta.icon}
              <span>{syncMeta.label}</span>
            </button>
          ) : (
            <span className={`inline-flex items-center gap-1 font-medium whitespace-nowrap ${syncMeta.textClass}`}>
              {syncMeta.icon}
              <span>{syncMeta.label}</span>
            </span>
          )}
          {isCloudMode && (
            <button
              type="button"
              onClick={onManualRefresh}
              disabled={syncStatus === 'syncing'}
              title="立即重新整理最新雲端資料"
              aria-label="立即重新整理最新雲端資料"
              className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-theme-card border border-theme-border text-theme-accent-strong hover:bg-theme-hover active:scale-90 transition-all disabled:opacity-50 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-theme-accent"
            >
              <RefreshCw
                className={`w-3 h-3 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
              />
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onOpenThemePicker}
          title={`切換主題色票（目前：${activeTheme.name}）`}
          aria-label={`切換主題色票，目前為${activeTheme.name}`}
          className="min-w-[40px] min-h-[40px] px-2 rounded-xl bg-theme-card border border-theme-border flex items-center justify-center active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-theme-accent"
        >
          <span
            aria-hidden="true"
            className="w-5 h-5 rounded-full block shadow-xs"
            style={{
              background: `linear-gradient(135deg, ${activeTheme.bg} 50%, ${activeTheme.accent} 50%)`,
              border: `1.5px solid ${activeTheme.accent}`,
            }}
          />
        </button>

        <button
          type="button"
          onClick={onCycleTheme}
          title={themeMeta.title}
          aria-label={themeMeta.title}
          className="min-h-[40px] px-2.5 rounded-xl bg-theme-card border border-theme-border text-theme-text flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-theme-accent"
        >
          {themeMeta.icon}
          <span>{themeMeta.label}</span>
        </button>
      </div>
    </header>
  );
};
