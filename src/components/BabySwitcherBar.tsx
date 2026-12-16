import React, { useEffect, useRef, useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { BabyProfile } from '../types/baby';
import { calculateBabyAge } from '../utils/formatters';
import { handleDriveImageError, resolveImageUrl } from '../utils/imageCompress';
import {
  ChristmasMiniDioramaSvg,
  ChristmasTreeIconSvg,
  SantaHatSvg,
} from './ChristmasDecor';

interface BabySwitcherBarProps {
  babies: BabyProfile[];
  activeBabyId: string;
  canManageBabies: boolean;
  isChristmasActive?: boolean;
  onTriggerSnowBurst?: () => void;
  onSelectBaby: (babyId: string) => void;
  onEditBaby: (baby: BabyProfile) => void;
  onAddBaby: () => void;
}

export const BabySwitcherBar: React.FC<BabySwitcherBarProps> = ({
  babies,
  activeBabyId,
  canManageBabies,
  isChristmasActive = false,
  onTriggerSnowBurst,
  onSelectBaby,
  onEditBaby,
  onAddBaby,
}) => {
  const [showGreetingBubble, setShowGreetingBubble] = useState(false);
  const bubbleTimerRef = useRef<number | null>(null);

  const activeBaby = babies.find((b) => b.id === activeBabyId) || babies[0];

  useEffect(() => {
    if (!isChristmasActive) {
      setShowGreetingBubble(false);
    }
    return () => {
      if (bubbleTimerRef.current !== null) {
        window.clearTimeout(bubbleTimerRef.current);
      }
    };
  }, [isChristmasActive]);

  const handleTapDiorama = () => {
    if (bubbleTimerRef.current !== null) {
      window.clearTimeout(bubbleTimerRef.current);
    }
    setShowGreetingBubble(true);
    onTriggerSnowBurst?.();
    bubbleTimerRef.current = window.setTimeout(() => {
      setShowGreetingBubble(false);
      bubbleTimerRef.current = null;
    }, 4200);
  };

  return (
    <div className={`relative px-4 ${isChristmasActive ? 'pt-3.5' : 'pt-2.5'} pb-1 bg-theme-bg`}>
      {/* Floating Christmas Greeting Bubble (placed outside scroll row so never clipped) */}
      {isChristmasActive && showGreetingBubble && (
        <div
          role="status"
          aria-live="polite"
          onClick={() => setShowGreetingBubble(false)}
          className="xmas-bubble-pop absolute right-4 -top-2 z-40 px-3 py-1.5 rounded-2xl rounded-br-sm bg-[#FFFDF9] dark:bg-[#24302B] border border-[#E5C69A] dark:border-[#627B6E] shadow-[0_6px_18px_rgba(47,62,54,0.18)] flex items-center gap-1.5 text-[11.5px] font-bold text-[#9A473D] dark:text-[#F4D092] cursor-pointer"
        >
          <ChristmasTreeIconSvg className="w-3.5 h-3.5" />
          <span className="whitespace-nowrap">
            {activeBaby?.name || '小寶貝'}的第一個聖誕快樂！
          </span>
        </div>
      )}

      <div className="flex items-center gap-2 overflow-x-auto pt-1 pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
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
                <div className="relative shrink-0">
                  {resolveImageUrl(baby.avatarDataUrl) ? (
                    <img
                      src={resolveImageUrl(baby.avatarDataUrl)}
                      alt={baby.name}
                      referrerPolicy="no-referrer"
                      onError={handleDriveImageError}
                      className="w-8 h-8 rounded-full object-cover border border-theme-border block"
                    />
                  ) : (
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                        baby.gender === 'girl'
                          ? 'bg-[#D68C7C]/20 text-[#B45E4C] dark:text-[#EDB2A4]'
                          : 'bg-[#6B9080]/20 text-theme-accent-strong'
                      }`}
                    >
                      {initial}
                    </div>
                  )}

                  {isChristmasActive && (
                    <SantaHatSvg className="w-[22px] h-[18px] absolute -top-2.5 -right-1.5 rotate-[14deg] drop-shadow-[0_1px_1.5px_rgba(47,62,54,0.22)]" />
                  )}
                </div>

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

        {/* Nordic Christmas Animated Mini Diorama in the blank space to the right of "+ 新增寶寶" */}
        {isChristmasActive && (
          <button
            type="button"
            onClick={handleTapDiorama}
            title="點擊看聖誕祝福與飄雪特效"
            aria-label="點擊聖誕小樹與馴鹿插畫，顯示聖誕祝福並觸發飄雪"
            className="ml-auto shrink-0 min-h-[44px] px-1 rounded-xl flex items-end justify-end hover:opacity-95 active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-theme-accent"
          >
            <ChristmasMiniDioramaSvg className="w-[96px] h-[44px]" />
          </button>
        )}
      </div>
    </div>
  );
};
