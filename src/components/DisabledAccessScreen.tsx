import React from 'react';
import { Lock, RotateCcw, ShieldOff } from 'lucide-react';

interface DisabledAccessScreenProps {
  memberName?: string;
  onExitToLocal: () => void;
}

export const DisabledAccessScreen: React.FC<DisabledAccessScreenProps> = ({
  memberName,
  onExitToLocal,
}) => {
  return (
    <div className="min-h-screen bg-theme-outer flex items-center justify-center p-5">
      <div className="w-full max-w-sm rounded-3xl bg-theme-card border border-theme-border p-6 text-center shadow-lg space-y-4">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-[#D68C7C]/16 dark:bg-[#D99586]/20 text-[#C26D5B] dark:text-[#EDABA0] flex items-center justify-center">
          <ShieldOff className="w-7 h-7" />
        </div>

        <div className="space-y-1.5">
          <h1 className="text-lg font-bold text-theme-text">
            此邀請連結已停用
          </h1>
          <p className="text-xs text-theme-muted leading-relaxed">
            {memberName ? `「${memberName}」的協作存取權限` : '您的專屬邀請連結'}
            已由家庭管理員設為停用狀態，目前無法檢視或新增寶寶日誌。
          </p>
        </div>

        <div className="rounded-2xl bg-theme-bg border border-theme-border p-3.5 text-left flex items-start gap-2.5 text-xs text-theme-muted">
          <Lock className="w-4 h-4 text-[#6B9080] shrink-0 mt-0.5" />
          <span>
            請放心，過去曾紀錄的喝奶、尿布與照片皆已 100% 完整保留於家庭檔案中。若需重新開啟權限，請聯繫寶寶父母協助啟用。
          </span>
        </div>

        <button
          type="button"
          onClick={onExitToLocal}
          className="w-full min-h-[46px] rounded-2xl bg-theme-accent text-white text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>離開此邀請連結（返回管理員 / 體驗模式）</span>
        </button>
      </div>
    </div>
  );
};
