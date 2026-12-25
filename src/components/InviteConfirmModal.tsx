import React from 'react';
import { PendingWorkspaceInvite } from '../types/baby';

interface InviteConfirmModalProps {
  invite: PendingWorkspaceInvite | null;
  isJoining?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const InviteConfirmModal: React.FC<InviteConfirmModalProps> = ({
  invite,
  isJoining = false,
  onCancel,
  onConfirm,
}) => {
  if (!invite) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="invite-confirm-title"
      className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-xs flex items-center justify-center p-5"
      onClick={() => {
        if (!isJoining) onCancel();
      }}
    >
      <div
        className="w-full max-w-xs rounded-3xl bg-theme-card border border-theme-border p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-2">
          <h2
            id="invite-confirm-title"
            className="text-base font-bold text-theme-text leading-snug"
          >
            💌 收到寶寶空間邀請
          </h2>
          <p className="text-sm font-medium text-theme-text leading-relaxed">
            是否要加入「{invite.inviteName}」的成長日誌空間？（身分：{invite.inviteRoleLabel}）
          </p>
          <p className="text-[11.5px] text-theme-muted leading-relaxed">
            確認後會自動新增到您的空間清單並立即切換，原有的其他寶寶空間設定與紀錄皆會完整保留。
          </p>
        </div>

        <div className="flex items-center gap-2.5 pt-1">
          <button
            type="button"
            disabled={isJoining}
            onClick={onCancel}
            className="flex-1 min-h-[44px] rounded-xl bg-theme-bg border border-theme-border text-xs font-semibold text-theme-text hover:bg-theme-hover active:scale-[0.98] transition-transform disabled:opacity-50"
          >
            取消
          </button>
          <button
            type="button"
            disabled={isJoining}
            onClick={onConfirm}
            className="flex-1 min-h-[44px] rounded-xl bg-theme-accent text-white text-xs font-bold shadow-sm active:scale-[0.98] transition-transform disabled:opacity-60"
          >
            {isJoining ? '加入中...' : '確認加入並切換'}
          </button>
        </div>
      </div>
    </div>
  );
};
