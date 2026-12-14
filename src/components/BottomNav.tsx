import React from 'react';
import { Activity, Cpu, Gamepad2, Wifi } from 'lucide-react';
import { TabKey } from '../types';

interface BottomNavProps {
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
}

const MOBILE_TABS: Array<{ key: TabKey; label: string; Icon: React.FC<{ className?: string }> }> = [
  { key: 'games', label: 'الألعاب', Icon: Gamepad2 },
  { key: 'network', label: 'الشبكة', Icon: Wifi },
  { key: 'device', label: 'الجهاز', Icon: Cpu },
  { key: 'lab', label: 'الأداء', Icon: Activity },
];

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onSelectTab }) => {
  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0D121C]/95 backdrop-blur-md border-t border-white/10 pb-safe"
      aria-label="التنقل السفلي"
    >
      <div className="grid grid-cols-4 h-16 items-center">
        {MOBILE_TABS.map(({ key, label, Icon }) => {
          const isActive = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelectTab(key)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                isActive ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] font-medium tracking-tight whitespace-nowrap">
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
