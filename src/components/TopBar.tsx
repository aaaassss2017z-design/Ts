import React from 'react';
import { Plus } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { TabKey } from '../types';
import { PWAInstallButton } from './PWAControls';

interface TopBarProps {
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
  onOpenAddGame: () => void;
}

const NAV_ITEMS: Array<{ key: TabKey; label: string }> = [
  { key: 'games', label: 'الرئيسية' },
  { key: 'network', label: 'تحسين الشبكة' },
  { key: 'device', label: 'فحص الجهاز' },
  { key: 'lab', label: 'مختبر الأداء' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  onOpenAddGame,
}) => {
  const { isInstalled } = usePWAInstall();

  return (
    <header className="sticky top-0 z-30 h-14 bg-[#090C12]/90 backdrop-blur-md border-b border-white/8">
      <div className="max-w-6xl mx-auto h-full px-4 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => onSelectTab('games')}
          className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="w-8 h-8 rounded-lg bg-[#111622] border border-emerald-500/35 flex items-center justify-center font-mono-num text-xs font-extrabold text-white tracking-tighter">
            TS
          </span>
          <span className="font-display text-base sm:text-lg font-extrabold text-white">
            TS لتحسين النت
          </span>
        </button>

        <nav className="hidden md:flex items-center gap-6" aria-label="التنقل الرئيسي">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onSelectTab(item.key)}
                className={`min-h-[44px] px-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer ${
                  isActive
                    ? 'text-emerald-400 border-emerald-500'
                    : 'text-slate-400 border-transparent hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          {isInstalled ? (
            <button
              type="button"
              onClick={onOpenAddGame}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-orange-500 hover:bg-orange-400 px-4 py-2 text-sm font-bold text-slate-950 transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة لعبة</span>
            </button>
          ) : (
            <PWAInstallButton />
          )}
        </div>
      </div>
    </header>
  );
};
