import React from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';

import { normalizeVersionTag } from '../data/appVersion';

interface UpdatePromptBannerProps {
  visible: boolean;
  remoteVersion: string | null;
  remoteTitle: string | null;
  isUpdating: boolean;
  offlineQueueCount?: number;
  onUpdateNow: () => void;
  onDismiss: () => void;
}

export const UpdatePromptBanner: React.FC<UpdatePromptBannerProps> = ({
  visible,
  remoteVersion,
  remoteTitle,
  isUpdating,
  offlineQueueCount = 0,
  onUpdateNow,
  onDismiss,
}) => {
  if (!visible) return null;

  const versionTag = remoteVersion ? `（${normalizeVersionTag(remoteVersion)}）` : '';
  const headline = remoteTitle
    ? `發現新版本${versionTag}：${remoteTitle}`
    : `發現新版本${versionTag}上線囉！`;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[78px] left-1/2 -translate-x-1/2 z-50 w-[calc(100%-24px)] max-w-[424px] rounded-2xl bg-theme-card border-2 border-theme-accent shadow-[0_12px_32px_rgba(47,62,54,0.24)] p-3.5 space-y-2.5"
    >
      <div className="flex items-start gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-theme-accent/15 text-theme-accent-strong flex items-center justify-center shrink-0 mt-0.5">
          <Sparkles className="w-4.5 h-4.5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-bold text-theme-text leading-snug break-words">
            {headline}
          </div>
          <p className="text-[11px] text-theme-muted leading-relaxed mt-0.5">
            {offlineQueueCount > 0
              ? `⚠️ 目前有 ${offlineQueueCount} 筆離線待同步紀錄，更新前會先提醒確認`
              : '更新後完整保留現有試算表與寶寶資料'}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          disabled={isUpdating}
          onClick={onDismiss}
          className="min-h-[38px] px-3.5 rounded-xl bg-theme-soft border border-theme-border text-xs font-semibold text-theme-muted hover:text-theme-text active:scale-95 transition-all disabled:opacity-50"
        >
          稍後
        </button>
        <button
          type="button"
          disabled={isUpdating}
          onClick={onUpdateNow}
          className="min-h-[38px] px-4 rounded-xl bg-theme-accent text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs active:scale-95 transition-transform disabled:opacity-70"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isUpdating ? 'animate-spin' : ''}`} />
          <span>{isUpdating ? '正在更新...' : '立即更新'}</span>
        </button>
      </div>
    </div>
  );
};
