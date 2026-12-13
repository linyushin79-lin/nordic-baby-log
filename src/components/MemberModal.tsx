import React, { useEffect, useRef, useState } from 'react';
import { CalendarDays, KeyRound, Shield, ShieldCheck, Trash2, X } from 'lucide-react';
import { generateInviteToken } from '../hooks/useBabyStore';
import { FamilyMember, MemberRole, MemberStatus, ViewDaysLimit } from '../types/baby';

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
  const [role, setRole] = useState<MemberRole>('collaborator');
  const [status, setStatus] = useState<MemberStatus>('active');
  const [viewDaysLimit, setViewDaysLimit] = useState<ViewDaysLimit>(7);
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
      setViewDaysLimit(currentMember.role === 'admin' ? null : currentMember.viewDaysLimit);
      setAdminNote(currentMember.adminNote || '');
    } else {
      setName('');
      setRole('collaborator');
      setStatus('active');
      setViewDaysLimit(7);
      setAdminNote('');
    }
  }, [open]);

  if (!open) return null;

  const handleRoleChange = (nextRole: MemberRole) => {
    setRole(nextRole);
    if (nextRole === 'admin') {
      setViewDaysLimit(null);
    } else if (viewDaysLimit === null) {
      setViewDaysLimit(7);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;

    const member: FamilyMember = {
      id: editingMember?.id || `mem-${Date.now()}`,
      name: cleanName,
      role,
      status,
      viewDaysLimit: role === 'admin' ? null : viewDaysLimit,
      token: editingMember?.token || generateInviteToken(),
      adminNote: adminNote.trim() || undefined,
      createdAt: editingMember?.createdAt || new Date().toISOString(),
    };
    onSave(member);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={editingMember ? '編輯成員權限' : '新增成員與邀請權限'}
        className="w-full max-w-md max-h-[92vh] flex flex-col rounded-t-3xl bg-theme-bg dark:bg-theme-card border-t border-x border-theme-border shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pt-3 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-[#CBD5CE] dark:bg-[#49514C]" />
        </div>

        <div className="px-5 py-2.5 flex items-center justify-between border-b border-theme-border shrink-0">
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

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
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
              placeholder="例如：陳保母、阿嬤、外婆、爸爸"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-theme-card border border-theme-border text-sm font-medium text-theme-text"
            />
          </div>

          {/* Role Selector */}
          <div>
            <label className="block text-xs font-medium text-theme-muted mb-2">
              權限角色
            </label>
            <div className="grid grid-cols-2 gap-2">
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
                  <span>管理員</span>
                </div>
                <p className="text-[11px] text-theme-muted mt-1 leading-snug">
                  可看全部歷史、修改設定與停用成員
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
                  <span>協作者（保母/家人）</span>
                </div>
                <p className="text-[11px] text-theme-muted mt-1 leading-snug">
                  僅可新增與查看日誌，隱藏權限與雲端設定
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
                🟢 啟用中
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
                🔴 停用（連結將無法進入）
              </button>
            </div>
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
              <div className="space-y-1.5">
                {(
                  [
                    { val: 7 as ViewDaysLimit, label: '僅看最近 7 天（推薦日托保母）' },
                    { val: 30 as ViewDaysLimit, label: '僅看最近 30 天' },
                    { val: null as ViewDaysLimit, label: '不限天數（全部歷史紀錄）' },
                  ]
                ).map((opt) => (
                  <button
                    key={String(opt.val)}
                    type="button"
                    onClick={() => setViewDaysLimit(opt.val)}
                    className={`w-full min-h-[42px] px-3 rounded-xl text-xs font-medium text-left border transition-colors ${
                      viewDaysLimit === opt.val
                        ? 'bg-[#6D8EA0]/16 border-[#6D8EA0] text-theme-text font-semibold'
                        : 'bg-theme-bg border-theme-border text-theme-muted'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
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
