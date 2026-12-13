import React from 'react';
import { Pencil, Plus } from 'lucide-react';
import { BabyProfile } from '../types/baby';
import { calculateBabyAge } from '../utils/formatters';
import { handleDriveImageError, resolveImageUrl } from '../utils/imageCompress';

interface BabySwitcherBarProps {
  babies: BabyProfile[];
  activeBabyId: string;
  canManageBabies: boolean;
  onSelectBaby: (babyId: string) => void;
  onEditBaby: (baby: BabyProfile) => void;
  onAddBaby: () => void;
}

export const BabySwitcherBar: React.FC<BabySwitcherBarProps> = ({
  babies,
  activeBabyId,
  canManageBabies,
  onSelectBaby,
  onEditBaby,
  onAddBaby,
}) => {
  return (
    <div className="px-4 pt-2.5 pb-1 bg-theme-bg">
      <div className="flex items-center gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {babies.map((baby) => {
          const isActive = baby.id === activeBabyId;
          const age = calculateBabyAge(baby.birthDate);
          const initial = (baby.name || '寶').trim().slice(0, 1);

          return (
            <div
              key={baby.id}
              className={`shrink-0 rounded-full pl-1.5 pr-3 py-1 flex items-center gap-2 border transition-all ${
                isActive
                  ? 'bg-theme-card border-theme-accent shadow-[0_2px_8px_rgba(107,144,128,0.16)]'
                  : 'bg-theme-card/65 dark:bg-theme-soft border-theme-border opacity-85 hover:opacity-100'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  if (isActive && canManageBabies) {
                    onEditBaby(baby);
                  } else {
                    onSelectBaby(baby.id);
                  }
                }}
                className="flex items-center gap-2 text-left min-h-[36px] focus-visible:outline-none"
                title={isActive && canManageBabies ? '點擊編輯寶寶檔案' : `切換至 ${baby.name}`}
              >
                {resolveImageUrl(baby.avatarDataUrl) ? (
                  <img
                    src={resolveImageUrl(baby.avatarDataUrl)}
                    alt={baby.name}
                    referrerPolicy="no-referrer"
                    onError={handleDriveImageError}
                    className="w-8 h-8 rounded-full object-cover border border-theme-border shrink-0"
                  />
                ) : (
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                      baby.gender === 'girl'
                        ? 'bg-[#D68C7C]/20 text-[#B45E4C] dark:text-[#EDB2A4]'
                        : 'bg-[#6B9080]/20 text-theme-accent-strong'
                    }`}
                  >
                    {initial}
                  </div>
                )}

                <div className="leading-tight">
                  <div className="text-xs font-bold text-theme-text whitespace-nowrap">
                    {baby.name}
                  </div>
                  <div className="text-[10px] font-num text-theme-muted whitespace-nowrap">
                    {age.daysLabel}
                  </div>
                </div>
              </button>

              {isActive && canManageBabies && (
                <button
                  type="button"
                  onClick={() => onEditBaby(baby)}
                  aria-label={`編輯 ${baby.name} 資料`}
                  className="w-6 h-6 rounded-full bg-theme-bg text-theme-muted hover:text-[#6B9080] flex items-center justify-center shrink-0"
                >
                  <Pencil className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}

        {canManageBabies && (
          <button
            type="button"
            onClick={onAddBaby}
            className="shrink-0 min-h-[44px] px-3.5 rounded-full border border-dashed border-theme-border bg-transparent hover:bg-theme-card/80 text-xs font-semibold text-theme-accent-strong flex items-center gap-1 whitespace-nowrap active:scale-95 transition-transform"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>新增寶寶</span>
          </button>
        )}
      </div>
    </div>
  );
};
