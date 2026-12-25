import React, { useEffect, useState } from 'react';
import { Check, Cloud, HardDrive, Sparkles, Trash2, X } from 'lucide-react';
import {
  getRoleDisplayLabel,
  isValidGasUrl,
  parseInviteLinkString,
} from '../hooks/useBabyStore';
import { useSwipeToDismiss } from '../hooks/useSwipeToDismiss';
import { MemberRole, SavedWorkspace } from '../types/baby';
import { formatTimeHM } from '../utils/formatters';

interface WorkspaceSwitcherModalProps {
  open: boolean;
  workspaces: SavedWorkspace[];
  activeWorkspaceId: string;
  activeBabyName: string;
  onClose: () => void;
  onSwitchWorkspace: (workspaceId: string) => void;
  onAddWorkspace: (input: {
    label: string;
    gasUrl: string;
    accessKey: string;
    role?: MemberRole;
  }) => Promise<{ ok: boolean; message: string }>;
  onRemoveWorkspace: (workspaceId: string) => void;
}

const ROLE_PILL_STYLE: Record<MemberRole, string> = {
  admin:
    'bg-[#C89D4A]/18 dark:bg-[#DFB664]/22 text-[#8C651C] dark:text-[#F2D28E] border-[#C89D4A]/35',
  collaborator:
    'bg-[#E09F67]/18 dark:bg-[#D89D6A]/22 text-[#A25C22] dark:text-[#F2C397] border-[#E09F67]/35',
  viewer:
    'bg-[#6D8EA0]/16 dark:bg-[#80A2B5]/22 text-[#45687A] dark:text-[#B4D1E2] border-[#6D8EA0]/35',
};

export const WorkspaceSwitcherModal: React.FC<WorkspaceSwitcherModalProps> = ({
  open,
  workspaces,
  activeWorkspaceId,
  activeBabyName,
  onClose,
  onSwitchWorkspace,
  onAddWorkspace,
  onRemoveWorkspace,
}) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [labelDraft, setLabelDraft] = useState('');
  const [urlDraft, setUrlDraft] = useState('');
  const [keyDraft, setKeyDraft] = useState('');
  const [inferredRole, setInferredRole] = useState<MemberRole>('viewer');
  const [formError, setFormError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  const swipe = useSwipeToDismiss({
    open,
    onClose,
  });

  useEffect(() => {
    if (!open) {
      setShowAddForm(false);
      setLabelDraft('');
      setUrlDraft('');
      setKeyDraft('');
      setInferredRole('viewer');
      setFormError(null);
      setConfirmRemoveId(null);
    }
  }, [open]);

  if (!open) return null;

  const handleUrlInputChange = (val: string) => {
    setFormError(null);
    // Convenience: if user pastes a full LINE invite link, auto-fill URL, key, and baby name
    if (val.includes('inviteUrl=') || val.includes('api=')) {
      const parsed = parseInviteLinkString(val);
      if (parsed.apiUrl) {
        setUrlDraft(parsed.apiUrl);
        if (parsed.accessKey) setKeyDraft(parsed.accessKey);
        if (parsed.inviteName && !labelDraft.trim()) setLabelDraft(parsed.inviteName);
        if (parsed.inviteRole) setInferredRole(parsed.inviteRole);
        return;
      }
    }
    setUrlDraft(val);
  };

  const handleSubmitAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = urlDraft.trim();
    const cleanKey = keyDraft.trim();
    const cleanLabel = labelDraft.trim() || '新寶寶空間';

    if (!isValidGasUrl(cleanUrl)) {
      setFormError('請貼上有效的 https:// Google Apps Script（/exec）網址或完整邀請連結');
      return;
    }

    setAdding(true);
    setFormError(null);
    const res = await onAddWorkspace({
      label: cleanLabel,
      gasUrl: cleanUrl,
      accessKey: cleanKey,
      role: inferredRole,
    });
    setAdding(false);
    if (res.ok) {
      onClose();
    } else {
      setFormError(res.message);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="切換寶寶空間"
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-end justify-center"
      style={swipe.backdropStyle}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[84vh] rounded-t-3xl bg-theme-card border-t border-theme-border shadow-2xl flex flex-col overflow-hidden"
        style={swipe.sheetStyle}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Drag Handle & Header */}
        <div
          className="px-4 pt-2.5 pb-3 border-b border-theme-border shrink-0 touch-none"
          {...swipe.headerTouchHandlers}
        >
          <div className="w-10 h-1.5 rounded-full bg-theme-border mx-auto mb-2.5" />
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-theme-text">多家庭／多寶寶空間切換</h2>
              <p className="text-[11px] text-theme-muted mt-0.5">
                阿公阿嬤、保母或二寶家庭可同時綁定多個獨立試算表，一鍵切換不互蓋
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="關閉空間切換器"
              className="w-9 h-9 rounded-full bg-theme-bg border border-theme-border text-theme-muted hover:text-theme-text flex items-center justify-center shrink-0 active:scale-95 transition-transform"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Workspace List + Add New Workspace Form */}
        <div
          ref={swipe.scrollContainerRef}
          {...swipe.contentTouchHandlers}
          className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3"
        >
          <div className="space-y-2">
            {workspaces.map((ws) => {
              const isActive = ws.id === activeWorkspaceId;
              const isCloud = isValidGasUrl(ws.gasUrl);
              const displayTitle = isActive ? activeBabyName || ws.label : ws.label;
              const roleLabel = getRoleDisplayLabel(ws.role || 'admin');
              const isConfirmingRemove = confirmRemoveId === ws.id;

              return (
                <div
                  key={ws.id}
                  className={`rounded-2xl border p-3 transition-colors ${
                    isActive
                      ? 'bg-theme-accent/10 border-theme-accent shadow-2xs'
                      : 'bg-theme-bg border-theme-border'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (!isActive) {
                          onSwitchWorkspace(ws.id);
                        }
                        onClose();
                      }}
                      className="flex items-center gap-3 flex-1 min-w-0 text-left focus-visible:outline-none"
                    >
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          isActive
                            ? 'bg-theme-accent text-white'
                            : 'bg-theme-card border border-theme-border text-theme-accent'
                        }`}
                      >
                        {isActive ? (
                          <Check className="w-5 h-5" />
                        ) : isCloud ? (
                          <Cloud className="w-4.5 h-4.5" />
                        ) : (
                          <Sparkles className="w-4.5 h-4.5" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-bold text-theme-text truncate">
                            {displayTitle}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold whitespace-nowrap ${
                              ROLE_PILL_STYLE[ws.role || 'admin']
                            }`}
                          >
                            {roleLabel}
                          </span>
                          {isActive && (
                            <span className="text-[10.5px] font-bold text-theme-accent-strong">
                              目前檢視中
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-theme-muted font-num truncate">
                          {isCloud
                            ? ws.lastSyncedAt
                              ? `雲端空間 · 上次同步 ${formatTimeHM(ws.lastSyncedAt)}`
                              : '已綁定 Google 試算表空間'
                            : '本機體驗模式（尚未綁定雲端試算表）'}
                        </div>
                      </div>
                    </button>

                    {workspaces.length > 1 && !isConfirmingRemove && (
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveId(ws.id)}
                        aria-label={`移除「${displayTitle}」空間`}
                        className="w-8 h-8 rounded-xl bg-theme-card border border-theme-border text-theme-muted hover:text-[#C45344] dark:hover:text-[#F09A8E] flex items-center justify-center shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {isConfirmingRemove && (
                    <div className="mt-2.5 pt-2.5 border-t border-theme-border flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[#B85745] dark:text-[#F0A595]">
                        僅從此手機移除捷徑（不會刪除試算表資料）
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveId(null)}
                          className="min-h-[32px] px-2.5 rounded-lg bg-theme-card border border-theme-border text-[11px] text-theme-muted"
                        >
                          取消
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onRemoveWorkspace(ws.id);
                            setConfirmRemoveId(null);
                          }}
                          className="min-h-[32px] px-2.5 rounded-lg bg-[#D68C7C] text-white text-[11px] font-bold"
                        >
                          確認移除
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Inline Add New Baby Workspace Section */}
          {!showAddForm ? (
            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className="w-full min-h-[46px] px-4 rounded-2xl border border-dashed border-theme-accent/60 bg-theme-accent/[0.06] hover:bg-theme-accent/[0.12] text-theme-accent-strong text-xs font-bold flex items-center justify-center active:scale-[0.99] transition-all"
            >
              ➕ 加入其他寶寶空間
            </button>
          ) : (
            <form
              onSubmit={handleSubmitAdd}
              className="rounded-2xl bg-theme-bg border border-theme-accent/45 p-3.5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-theme-text">➕ 加入其他寶寶空間</span>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddForm(false);
                    setFormError(null);
                  }}
                  className="text-xs text-theme-muted hover:text-theme-text px-2 py-0.5 rounded-lg"
                >
                  取消
                </button>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-theme-muted mb-1">
                  空間名稱（例如：小寶家、姊姊的小知知）
                </label>
                <input
                  type="text"
                  value={labelDraft}
                  onChange={(e) => setLabelDraft(e.target.value)}
                  placeholder="輸入空間名稱"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-theme-card border border-theme-border text-xs text-theme-text focus:outline-none focus:border-theme-accent"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-theme-muted mb-1">
                  Google Apps Script 網址（/exec）或直接貼上 LINE 邀請連結
                </label>
                <input
                  type="url"
                  value={urlDraft}
                  onChange={(e) => handleUrlInputChange(e.target.value)}
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-theme-card border border-theme-border text-xs font-mono text-theme-text focus:outline-none focus:border-theme-accent"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-theme-muted mb-1">
                  專屬連線金鑰
                </label>
                <input
                  type="text"
                  value={keyDraft}
                  onChange={(e) => setKeyDraft(e.target.value)}
                  placeholder="貼上家人提供的專屬金鑰（例如 view-ama-...）"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-theme-card border border-theme-border text-xs font-mono text-theme-text focus:outline-none focus:border-theme-accent"
                />
              </div>

              {formError && (
                <p className="text-[11px] text-[#B85745] dark:text-[#F0A595] leading-relaxed">
                  {formError}
                </p>
              )}

              <button
                type="submit"
                disabled={adding || !urlDraft.trim()}
                className="w-full min-h-[44px] rounded-xl bg-theme-accent text-white text-xs font-bold active:scale-[0.98] transition-transform disabled:opacity-50"
              >
                {adding ? '正在加入並切換...' : '加入並立即切換到此空間'}
              </button>
            </form>
          )}

          {/* Local Storage Slimming & Capacity Protection Helper Note */}
          <div className="rounded-xl bg-theme-bg border border-theme-border/80 px-3 py-2.5 flex items-start gap-2">
            <HardDrive className="w-3.5 h-3.5 text-theme-muted shrink-0 mt-0.5" />
            <p className="text-[11px] text-theme-muted leading-relaxed">
              本機快取自動保留各空間最新 200 筆以節省手機空間，完整歷史紀錄皆安全保存在各自的 Google 試算表中。
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
