import React from 'react';
import { BarChart3, ClipboardList, HeartPulse, Images, Users } from 'lucide-react';
import { TabKey } from '../types/baby';

interface BottomNavProps {
  activeTab: TabKey;
  onChange: (tab: TabKey) => void;
}

const TABS: { key: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'daily', label: '當日日誌', icon: ClipboardList },
  { key: 'album', label: '寶寶相簿', icon: Images },
  { key: 'analytics', label: '作息分析', icon: BarChart3 },
  { key: 'growth', label: '成長醫療', icon: HeartPulse },
  { key: 'family', label: '成員設定', icon: Users },
];

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onChange }) => {
  return (
    <nav
      aria-label="主要導覽"
      className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-40 bg-theme-card/95 backdrop-blur-md border-t border-theme-border pb-safe"
    >
      <div className="grid grid-cols-5 h-16 px-0.5">
        {TABS.map(({ key, label, icon: Icon }) => {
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
                className={`w-9 h-7 rounded-xl flex items-center justify-center transition-colors ${
                  isActive ? 'bg-theme-accent/15' : ''
                }`}
              >
                <Icon className="w-[19px] h-[19px]" />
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
