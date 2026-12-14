import React, { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { DNS_PROVIDERS } from '../data/gameCatalog';
import { GameOptimizationConfig, GameProfile, GraphicsMode } from '../types';

interface GameSettingsModalProps {
  game: GameProfile | null;
  onClose: () => void;
  onSave: (gameId: string, config: GameOptimizationConfig, packageName: string) => void;
  onDelete: (gameId: string) => void;
}

const FPS_OPTIONS: Array<{ value: GraphicsMode; label: string; hint: string }> = [
  { value: 'smooth_60', label: '60 FPS', hint: 'توفير البطارية ومنع السخونة' },
  { value: 'balanced_90', label: '90 FPS', hint: 'توازن ممتاز لألعاب الباتل رويال' },
  { value: 'ultra_120', label: '120 FPS', hint: 'أقصى سلاسة للشاشات السريعة' },
];

export const GameSettingsModal: React.FC<GameSettingsModalProps> = ({
  game,
  onClose,
  onSave,
  onDelete,
}) => {
  const [config, setConfig] = useState<GameOptimizationConfig>(
    game?.config || {
      targetFps: 'balanced_90',
      prioritizeNetwork: true,
      clearCacheOnLaunch: true,
      keepScreenAwake: true,
      preferredDnsId: 'cloudflare',
    }
  );
  const [packageName, setPackageName] = useState(game?.packageName || '');

  if (!game) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(game.id, config, packageName.trim());
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-settings-title"
    >
      <div className="w-full sm:max-w-lg max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#131A26] border border-white/10 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between">
          <h2 id="game-settings-title" className="text-base font-bold text-white">
            إعدادات تسريع {game.arabicName}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-5">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-2">
              معدل الإطارات المستهدف داخل اللعبة
            </label>
            <div className="grid grid-cols-3 gap-2">
              {FPS_OPTIONS.map((opt) => {
                const selected = config.targetFps === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setConfig((prev) => ({ ...prev, targetFps: opt.value }))}
                    className={`min-h-[52px] rounded-xl border p-2.5 text-center transition cursor-pointer ${
                      selected
                        ? 'bg-orange-500/15 border-orange-500 text-orange-400'
                        : 'bg-[#0B0F17] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div dir="ltr" className="text-sm font-bold font-mono-num">
                      {opt.label}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                      {opt.hint}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-2">
              خادم الـ DNS المفضل لهذه اللعبة
            </label>
            <select
              value={config.preferredDnsId}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, preferredDnsId: e.target.value }))
              }
              className="w-full min-h-[44px] rounded-xl bg-[#0B0F17] border border-white/10 px-3.5 text-sm text-white focus:outline-none focus:border-orange-500"
            >
              {DNS_PROVIDERS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.arabicName} ({d.primaryIp})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2.5">
            <label className="flex items-center justify-between gap-3 rounded-xl bg-[#0B0F17] border border-white/8 p-3.5 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-white">أولوية فحص الشبكة قبل الفتح</div>
                <div className="text-xs text-slate-400">تهيئة الاتصال المسبق وقياس 5 حزم بنق</div>
              </div>
              <input
                type="checkbox"
                checked={config.prioritizeNetwork}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, prioritizeNetwork: e.target.checked }))
                }
                className="w-5 h-5 accent-orange-500 rounded"
              />
            </label>

            <label className="flex items-center justify-between gap-3 rounded-xl bg-[#0B0F17] border border-white/8 p-3.5 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-white">تنظيف التخزين المؤقت عند التحسين</div>
                <div className="text-xs text-slate-400">تفريغ الكاش المتراكم قبل تشغيل اللعبة</div>
              </div>
              <input
                type="checkbox"
                checked={config.clearCacheOnLaunch}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, clearCacheOnLaunch: e.target.checked }))
                }
                className="w-5 h-5 accent-orange-500 rounded"
              />
            </label>

            <label className="flex items-center justify-between gap-3 rounded-xl bg-[#0B0F17] border border-white/8 p-3.5 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-white">منع انطفاء الشاشة (WakeLock)</div>
                <div className="text-xs text-slate-400">إبقاء الشاشة مضيئة أثناء شاشات المراقبة</div>
              </div>
              <input
                type="checkbox"
                checked={config.keepScreenAwake}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, keepScreenAwake: e.target.checked }))
                }
                className="w-5 h-5 accent-orange-500 rounded"
              />
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              معرّف الحزمة على أندرويد (Package Name)
            </label>
            <input
              type="text"
              dir="ltr"
              value={packageName}
              onChange={(e) => setPackageName(e.target.value)}
              placeholder="com.dts.freefireth"
              className="w-full min-h-[44px] rounded-xl bg-[#0B0F17] border border-white/10 px-3.5 text-sm font-mono-num text-white focus:outline-none focus:border-orange-500"
            />
          </div>

          <div className="pt-2 flex items-center gap-3">
            <button
              type="submit"
              className="flex-1 min-h-[48px] rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-sm transition cursor-pointer"
            >
              حفظ الإعدادات
            </button>
            <button
              type="button"
              onClick={() => {
                onDelete(game.id);
                onClose();
              }}
              aria-label="حذف اللعبة"
              className="min-h-[48px] min-w-[48px] px-4 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 flex items-center justify-center transition cursor-pointer"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
