import React, { useEffect, useRef, useState } from 'react';
import { CalendarDays, Check, Eye, KeyRound, Shield, ShieldCheck, Trash2, X } from 'lucide-react';
import {
  generateMemberToken,
  getDefaultAllowedTabsForRole,
  normalizeAllowedTabs,
  PRIMARY_ALLOWED_TABS,
} from '../hooks/useBabyStore';
import { useSwipeToDismiss } from '../hooks/useSwipeToDismiss';
import {
  AllowedTabCode,
  FamilyMember,
  MemberRole,
  MemberStatus,
  PrimaryAllowedTab,
  ViewDaysLimit,
} from '../types/baby';

const ALLOWED_TAB_OPTIONS: Array<{ code: PrimaryAllowedTab; label: string }> = [
  { code: 'daily', label: '📋 當日日誌' },
  { code: 'album', label: '📸 寶寶相簿' },
  { code: 'analytics', label: '📊 作息分析' },
  { code: 'health', label: '🩺 成長醫療' },
];

interface MemberModalProps {
  open: boolean;
  editingMember: FamilyMember | null;
  onClose: () => void;
  onSave: (member: FamilyMember) => void;
  onDelete: (memberId: string) => void;
}

export const MemberModal: React.FC<MemberModalProps> = ({
  open,
  editingMember,
  onClose,
  onSave,
  onDelete,
}) => {
  const [name, setName] = useState('');
  const [role, setRole] = useState<MemberRole>('viewer');
  const [status, setStatus] = useState<MemberStatus>('active');
  const [viewDaysLimit, setViewDaysLimit] = useState<ViewDaysLimit>(null);
  const [customDaysInput, setCustomDaysInput] = useState('');
  const [allowedTabs, setAllowedTabs] = useState<AllowedTabCode[]>(['daily', 'album']);
  const [adminNote, setAdminNote] = useState('');

  const wasOpenRef = useRef(false);
  const editingMemberRef = useRef(editingMember);
  editingMemberRef.current = editingMember;

  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;
    const currentMember = editingMemberRef.current;
    if (currentMember) {
      setName(currentMember.name);
      setRole(currentMember.role);
      setStatus(currentMember.status);
      const limit = currentMember.role === 'admin' ? null : currentMember.viewDaysLimit;
      setViewDaysLimit(limit);
      setCustomDaysInput(limit !== null && limit !== 7 && limit !== 30 ? String(limit) : '');
      setAllowedTabs(normalizeAllowedTabs(currentMember.allowedTabs, currentMember.role));
      setAdminNote(currentMember.adminNote || '');
    } else {
      setName('');
      setRole('viewer');
      setStatus('active');
      setViewDaysLimit(null);
      setCustomDaysInput('');
      setAllowedTabs(getDefaultAllowedTabsForRole('viewer'));
      setAdminNote('');
    }
  }, [open]);

  const swipe = useSwipeToDismiss({ open, onClose });

  if (!open) return null;

  const handleRoleChange = (nextRole: MemberRole) => {
    setRole(nextRole);
    if (nextRole === 'admin') {
      setViewDaysLimit(null);
      setCustomDaysInput('');
      setAllowedTabs(getDefaultAllowedTabsForRole('admin'));
    } else if (role === 'admin') {
      setAllowedTabs(getDefaultAllowedTabsForRole(nextRole));
    } else if (!editingMember) {
      setAllowedTabs(getDefaultAllowedTabsForRole(nextRole));
    } else {
      setAllowedTabs((prev) => normalizeAllowedTabs(prev, nextRole));
    }
  };

  const handleToggleAllowedTab = (code: PrimaryAllowedTab) => {
    if (role === 'admin') return;
    setAllowedTabs((prev) => {
      const currentPrimary = PRIMARY_ALLOWED_TABS.filter((c) => prev.includes(c));
      const exists = currentPrimary.includes(code);
      if (exists && currentPrimary.length <= 1) return currentPrimary;
      return exists
        ? currentPrimary.filter((c) => c !== code)
        : PRIMARY_ALLOWED_TABS.filter((c) => c === code || currentPrimary.includes(c));
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;

    const parsedCustom = customDaysInput.trim() ? Math.round(Number(customDaysInput.trim())) : NaN;
    const resolvedDays: ViewDaysLimit =
      role === 'admin'
        ? null
        : Number.isFinite(parsedCustom) && parsedCustom > 0
          ? parsedCustom
          : viewDaysLimit;

    const member: FamilyMember = {
      id: editingMember?.id || `mem-${Date.now()}`,
      name: cleanName,
      role,
      status,
      viewDaysLimit: resolvedDays,
      allowedTabs: normalizeAllowedTabs(allowedTabs, role),
      token: editingMember?.token || generateMemberToken(role, cleanName),
      adminNote: adminNote.trim() || undefined,
      createdAt: editingMember?.createdAt || new Date().toISOString(),
    };
    onSave(member);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs"
      style={swipe.backdropStyle}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={editingMember ? '編輯成員權限' : '新增成員與邀請權限'}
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
          <div className="flex items-center gap-2 font-bold text-base text-theme-text">
            <KeyRound className="w-4 h-4 text-[#6B9080]" />
            <span>{editingMember ? '編輯成員權限' : '新增成員與邀請連結'}</span>
          </div>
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
          {/* Display Name */}
          <div>
            <label className="block text-xs font-medium text-theme-muted mb-1.5">
              顯示稱呼（時間軸右側操作人標籤）
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="例如：陳保母、乾媽、大伯、阿嬤"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-theme-card border border-theme-border text-sm font-medium text-theme-text"
            />
          </div>

          {/* Role Selector (3 roles) */}
          <div>
            <label className="block text-xs font-medium text-theme-muted mb-2">
              權限角色
            </label>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => handleRoleChange('viewer')}
                className={`p-3 rounded-2xl border text-left transition-colors ${
                  role === 'viewer'
                    ? 'bg-[#6D8EA0]/16 border-[#6D8EA0] text-theme-text'
                    : 'bg-theme-card border-theme-border'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <Eye className="w-4 h-4 text-[#6D8EA0]" />
                  <span>僅檢視（親友看寶寶）</span>
                </div>
                <p className="text-[11px] text-theme-muted mt-1 leading-snug">
                  只能看紀錄與照片，不能新增、編輯或刪除；僅在有新照片時通知
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleRoleChange('collaborator')}
                className={`p-3 rounded-2xl border text-left transition-colors ${
                  role === 'collaborator'
                    ? 'bg-[#E09F67]/14 border-[#E09F67] text-theme-text'
                    : 'bg-theme-card border-theme-border'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <Shield className="w-4 h-4 text-[#E09F67]" />
                  <span>可記錄（協作者／保母）</span>
                </div>
                <p className="text-[11px] text-theme-muted mt-1 leading-snug">
                  可一起新增與編輯日誌，隱藏成員管理與雲端金鑰設定
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleRoleChange('admin')}
                className={`p-3 rounded-2xl border text-left transition-colors ${
                  role === 'admin'
                    ? 'bg-[#6B9080]/14 border-[#6B9080] text-theme-text'
                    : 'bg-theme-card border-theme-border'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <ShieldCheck className="w-4 h-4 text-[#6B9080]" />
                  <span>管理員（爸爸／媽媽）</span>
                </div>
                <p className="text-[11px] text-theme-muted mt-1 leading-snug">
                  可記錄、管理所有成員金鑰、修改寶寶設定與雲端綁定
                </p>
              </button>
            </div>
          </div>

          {/* Status Toggle */}
          <div>
            <label className="block text-xs font-medium text-theme-muted mb-2">
              存取狀態
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setStatus('active')}
                className={`min-h-[44px] rounded-xl text-xs font-semibold border transition-colors ${
                  status === 'active'
                    ? 'bg-[#6B9080] text-white border-transparent'
                    : 'bg-theme-card border-theme-border'
                }`}
              >
                啟用中
              </button>
              <button
                type="button"
                onClick={() => setStatus('disabled')}
                className={`min-h-[44px] rounded-xl text-xs font-semibold border transition-colors ${
                  status === 'disabled'
                    ? 'bg-[#D68C7C] text-white border-transparent'
                    : 'bg-theme-card border-theme-border'
                }`}
              >
                已停用（連結無法進入）
              </button>
            </div>
          </div>

          {/* Allowed Tabs Visibility */}
          <div className="rounded-2xl bg-theme-card border border-theme-border p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-theme-text">
              <span>👁️ 允許查看的分頁</span>
              <span className="text-[11px] font-normal text-theme-muted">
                {role === 'admin' ? '管理員全部開放' : '至少保留 1 個分頁'}
              </span>
            </div>

            {role === 'admin' ? (
              <div className="text-xs text-theme-muted bg-theme-bg rounded-xl px-3 py-2.5">
                管理員固定擁有全部 4 個主要分頁與成員設定，不可取消勾選。
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-1.5">
                {ALLOWED_TAB_OPTIONS.map((opt) => {
                  const active = allowedTabs.includes(opt.code);
                  const isLastRemaining =
                    active &&
                    PRIMARY_ALLOWED_TABS.filter((c) => allowedTabs.includes(c)).length <= 1;
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      aria-pressed={active}
                      disabled={isLastRemaining}
                      title={isLastRemaining ? '至少需保留 1 個主要分頁' : undefined}
                      onClick={() => handleToggleAllowedTab(opt.code)}
                      className={`min-h-[38px] px-2.5 rounded-xl text-xs font-semibold border transition-colors flex items-center justify-between gap-1.5 ${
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

          {/* View Days Limit */}
          <div className="rounded-2xl bg-theme-card border border-theme-border p-3.5 space-y-2.5">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-theme-text">
              <CalendarDays className="w-3.5 h-3.5 text-[#6D8EA0]" />
              <span>可查看幾天內的紀錄？</span>
            </label>

            {role === 'admin' ? (
              <div className="text-xs text-theme-muted bg-theme-bg rounded-xl px-3 py-2.5">
                管理員固定為「<strong>不限天數</strong>」，可查閱完整歷史紀錄。
              </div>
            ) : (
              <div className="space-y-2">
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { val: null as ViewDaysLimit, label: '不限天數' },
                      { val: 7 as ViewDaysLimit, label: '最近 7 天' },
                      { val: 30 as ViewDaysLimit, label: '最近 30 天' },
                    ]
                  ).map((opt) => (
                    <button
                      key={String(opt.val)}
                      type="button"
                      onClick={() => {
                        setViewDaysLimit(opt.val);
                        setCustomDaysInput('');
                      }}
                      className={`min-h-[38px] px-2 rounded-xl text-xs font-semibold border transition-colors ${
                        viewDaysLimit === opt.val && !customDaysInput
                          ? 'bg-[#6D8EA0]/16 border-[#6D8EA0] text-theme-text'
                          : 'bg-theme-bg border-theme-border text-theme-muted'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-theme-muted whitespace-nowrap">自訂天數：</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={customDaysInput}
                    onChange={(e) => {
                      const clean = e.target.value.replace(/[^0-9]/g, '');
                      setCustomDaysInput(clean);
                      const n = Number(clean);
                      if (clean && Number.isFinite(n) && n > 0) {
                        setViewDaysLimit(n);
                      }
                    }}
                    placeholder="輸入數字，如 14"
                    className="flex-1 min-h-[36px] px-2.5 rounded-xl bg-theme-bg border border-theme-border text-xs font-num text-theme-text"
                  />
                  <span className="text-[11px] text-theme-muted">天</span>
                </div>
              </div>
            )}
          </div>

          {/* Admin-only note */}
          <div>
            <label className="block text-xs font-medium text-theme-muted mb-1.5">
              備註說明（選填，僅管理員可見）
            </label>
            <input
              type="text"
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              placeholder="例如：週一至週五日托照顧"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-theme-card border border-theme-border text-sm"
            />
          </div>

          <p className="text-[11px] text-theme-muted leading-relaxed">
            💡 停用或刪除成員只會停止其存取權限，該成員過去寫入的所有照顧紀錄與照片皆會 100% 保留。
          </p>

          <div className="pt-1 pb-safe flex items-center gap-2.5">
            {editingMember && (
              <button
                type="button"
                onClick={() => {
                  onDelete(editingMember.id);
                  onClose();
                }}
                className="min-h-[50px] px-4 rounded-2xl bg-[#D68C7C]/15 text-[#B85745] dark:text-[#F0A595] text-sm font-semibold flex items-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                <span>刪除成員</span>
              </button>
            )}
            <button
              type="submit"
              className="flex-1 min-h-[50px] rounded-2xl bg-theme-accent text-white text-base font-semibold active:scale-[0.98] transition-transform"
            >
              {editingMember ? '儲存權限設定' : '建立成員並產生邀請連結'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
