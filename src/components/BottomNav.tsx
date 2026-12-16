import React from 'react';
import { BarChart3, ClipboardList, HeartPulse, Images, Users } from 'lucide-react';
import { TabKey } from '../types/baby';
import { NavMiniCharmSvg, NavSnowCrestSvg, SantaHatSvg } from './ChristmasDecor';

interface BottomNavProps {
  activeTab: TabKey;
  allowedTabs?: TabKey[];
  isChristmasActive?: boolean;
  onChange: (tab: TabKey) => void;
}

const TABS: {
  key: TabKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  charm: 'snowflake' | 'star' | 'stocking' | 'holly';
}[] = [
  { key: 'daily', label: '當日日誌', icon: ClipboardList, charm: 'snowflake' },
  { key: 'album', label: '寶寶相簿', icon: Images, charm: 'star' },
  { key: 'analytics', label: '作息分析', icon: BarChart3, charm: 'stocking' },
  { key: 'growth', label: '成長醫療', icon: HeartPulse, charm: 'holly' },
  { key: 'family', label: '成員設定', icon: Users, charm: 'snowflake' },
];

const GRID_COLS_BY_COUNT: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
};

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  allowedTabs,
  isChristmasActive = false,
  onChange,
}) => {
  const visibleTabs = allowedTabs
    ? TABS.filter((tab) => tab.key === 'family' || allowedTabs.includes(tab.key))
    : TABS;
  const gridColsClass = GRID_COLS_BY_COUNT[visibleTabs.length] || 'grid-cols-5';

  return (
    <nav
      aria-label="主要導覽"
      className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-40 bg-theme-card/95 backdrop-blur-md border-t border-theme-border pb-safe"
    >
      {isChristmasActive && <NavSnowCrestSvg />}

      <div className={`grid ${gridColsClass} h-16 px-0.5`}>
        {visibleTabs.map(({ key, label, icon: Icon, charm }) => {
          const isActive = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onChange(key)}
              aria-current={isActive ? 'page' : undefined}
              className={`min-h-[48px] px-0.5 flex flex-col items-center justify-center gap-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-theme-accent ${
                isActive
                  ? 'text-theme-accent font-semibold'
                  : 'text-theme-muted font-medium hover:text-[#2F3E36] dark:hover:text-[#E8ECE9]'
              }`}
            >
              <div
                className={`relative w-9 h-7 rounded-xl flex items-center justify-center transition-all ${
                  isActive
                    ? isChristmasActive
                      ? 'bg-[#E8B85C]/22 dark:bg-[#F2C978]/18 shadow-[0_0_12px_rgba(232,184,92,0.42)] dark:shadow-[0_0_14px_rgba(242,201,120,0.34)]'
                      : 'bg-theme-accent/15'
                    : ''
                }`}
              >
                <Icon className="w-[19px] h-[19px]" />

                {isChristmasActive &&
                  (isActive ? (
                    <SantaHatSvg className="w-[18px] h-[15px] absolute -top-2 -right-1.5 rotate-[16deg] drop-shadow-[0_1px_1.5px_rgba(47,62,54,0.25)]" />
                  ) : (
                    <NavMiniCharmSvg
                      kind={charm}
                      className="w-2.5 h-2.5 absolute -top-0.5 right-0 opacity-85"
                    />
                  ))}
              </div>
              <span className="text-[10.5px] leading-none tracking-tight whitespace-nowrap">
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
