import React, { useState } from 'react';
import { Check, Link2, Loader2, Plus, Search, Smartphone, X } from 'lucide-react';
import { GAME_CATALOG } from '../data/gameCatalog';
import { CatalogGameTemplate } from '../types';
import { extractPackageIdFromInput, lookupPlayStoreApp } from '../utils/networkEngine';
import { GameIcon } from './GameIcon';

interface AddGameModalProps {
  isOpen: boolean;
  existingGameIds: string[];
  existingPackages: string[];
  onClose: () => void;
  onAddCatalogGame: (template: CatalogGameTemplate) => void;
  onAddCustomGame: (data: {
    name: string;
    category: string;
    packageName: string;
    deepLinkScheme: string;
    artworkUrl?: string;
  }) => void;
}

export const AddGameModal: React.FC<AddGameModalProps> = ({
  isOpen,
  existingGameIds,
  existingPackages,
  onClose,
  onAddCatalogGame,
  onAddCustomGame,
}) => {
  const [mode, setMode] = useState<'catalog' | 'playstore' | 'custom'>('catalog');
  const [query, setQuery] = useState('');

  // Play Store lookup state
  const [playInput, setPlayInput] = useState('');
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [foundApp, setFoundApp] = useState<{
    packageName: string;
    title: string;
    iconUrl: string | null;
  } | null>(null);

  // Manual custom state
  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] = useState('أكشن / تنافسي');
  const [customPackage, setCustomPackage] = useState('');
  const [customScheme, setCustomScheme] = useState('');

  if (!isOpen) return null;

  const filteredCatalog = GAME_CATALOG.filter((g) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      g.name.toLowerCase().includes(q) ||
      g.arabicName.includes(q) ||
      g.packageName.toLowerCase().includes(q)
    );
  });

  const handlePlayLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    setFoundApp(null);

    const pkg = extractPackageIdFromInput(playInput);
    if (!pkg) {
      setLookupError(
        'الصق رابط اللعبة من Google Play أو معرّف الحزمة الصحيح مثل com.dts.freefireth'
      );
      return;
    }

    setIsLookingUp(true);
    try {
      const result = await lookupPlayStoreApp(pkg);
      setFoundApp(result);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'تعذر جلب بيانات التطبيق');
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleConfirmFoundApp = () => {
    if (!foundApp) return;
    onAddCustomGame({
      name: foundApp.title,
      category: 'تطبيق من جهازك',
      packageName: foundApp.packageName,
      deepLinkScheme: '',
      artworkUrl: foundApp.iconUrl || undefined,
    });
    setPlayInput('');
    setFoundApp(null);
    onClose();
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    onAddCustomGame({
      name: customName.trim(),
      category: customCategory.trim() || 'تطبيق مخصص',
      packageName: customPackage.trim(),
      deepLinkScheme: customScheme.trim(),
    });
    setCustomName('');
    setCustomPackage('');
    setCustomScheme('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-game-title"
    >
      <div className="w-full sm:max-w-xl max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#131A26] border border-white/10 shadow-2xl overflow-hidden">
        <div className="px-5 pt-4 pb-3 border-b border-white/8 shrink-0">
          <div className="w-10 h-1.5 bg-slate-700 rounded-full mx-auto mb-3 sm:hidden" />
          <div className="flex items-center justify-between gap-4">
            <h2 id="add-game-title" className="text-lg font-bold text-white">
              إضافة لعبة أو تطبيق حقيقي من جهازك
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

          <div className="mt-3 grid grid-cols-3 gap-1 p-1 bg-[#0B0F17] rounded-xl">
            <button
              type="button"
              onClick={() => setMode('catalog')}
              className={`min-h-[40px] px-2 rounded-lg text-xs sm:text-sm font-medium transition cursor-pointer whitespace-nowrap ${
                mode === 'catalog'
                  ? 'bg-orange-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              الألعاب الجاهزة
            </button>
            <button
              type="button"
              onClick={() => setMode('playstore')}
              className={`min-h-[40px] px-2 rounded-lg text-xs sm:text-sm font-medium transition cursor-pointer whitespace-nowrap ${
                mode === 'playstore'
                  ? 'bg-orange-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              استيراد من Play Store
            </button>
            <button
              type="button"
              onClick={() => setMode('custom')}
              className={`min-h-[40px] px-2 rounded-lg text-xs sm:text-sm font-medium transition cursor-pointer whitespace-nowrap ${
                mode === 'custom'
                  ? 'bg-orange-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              إدخال يدوي
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {mode === 'catalog' && (
            <div className="space-y-4">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="ابحث باسم اللعبة مثل Free Fire أو PUBG..."
                  className="w-full min-h-[44px] rounded-xl bg-[#0B0F17] border border-white/10 pr-10 pl-4 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500"
                />
              </div>

              <div className="divide-y divide-white/8 rounded-2xl border border-white/8 bg-[#0B0F17]/60">
                {filteredCatalog.map((item) => {
                  const alreadyAdded =
                    existingGameIds.includes(item.id) ||
                    existingPackages.includes(item.packageName);
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 p-3.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#131A26] border border-white/10 shrink-0 relative flex items-center justify-center">
                          <img
                            src={item.artworkUrl}
                            alt={item.arabicName}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-white truncate">
                            {item.arabicName} ({item.name})
                          </div>
                          <div className="text-xs text-slate-400 truncate">
                            {item.category} ·{' '}
                            <span dir="ltr" className="font-mono-num">
                              {item.packageName}
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={alreadyAdded}
                        onClick={() => onAddCatalogGame(item)}
                        className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition cursor-pointer ${
                          alreadyAdded
                            ? 'bg-emerald-500/10 text-emerald-400 cursor-default'
                            : 'bg-white/10 text-white hover:bg-orange-500 hover:text-slate-950'
                        }`}
                      >
                        {alreadyAdded ? (
                          <>
                            <Check className="w-4 h-4" />
                            <span>مضافة</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-4 h-4" />
                            <span>إضافة</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
                {filteredCatalog.length === 0 && (
                  <div className="p-6 text-center text-sm text-slate-400">
                    لا توجد نتائج في القائمة. استخدم تبويب «استيراد من Play Store» لإضافة أي تطبيق على جهازك.
                  </div>
                )}
              </div>
            </div>
          )}

          {mode === 'playstore' && (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#0B0F17] border border-white/8 p-4 space-y-2 text-xs text-slate-300 leading-relaxed">
                <div className="flex items-center gap-2 font-bold text-white text-sm">
                  <Smartphone className="w-4 h-4 text-orange-400" />
                  <span>إضافة أي تطبيق مثبت على هاتفك عبر Google Play</span>
                </div>
                <p className="text-slate-400">
                  لأن متصفحات الموبايل تمنع أي موقع من قراءة قائمة تطبيقاتك تلقائياً: افتح <strong className="text-white">متجر Play</strong> على هاتفك &larr; افتح أي لعبة أو تطبيق مثبّت عندك &larr; اضغط <strong className="text-white">مشاركة &larr; نسخ الرابط</strong> والصقه هنا، وسيجلب التطبيق اسمه وأيقونته ويربطه بالتشغيل المباشر فوراً.
                </p>
              </div>

              <form onSubmit={handlePlayLookup} className="space-y-3">
                <div className="relative">
                  <Link2 className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    dir="ltr"
                    value={playInput}
                    onChange={(e) => setPlayInput(e.target.value)}
                    placeholder="https://play.google.com/store/apps/details?id=com.dts.freefireth"
                    className="w-full min-h-[46px] rounded-xl bg-[#0B0F17] border border-white/10 pr-10 pl-4 text-xs sm:text-sm font-mono-num text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isLookingUp}
                  className="w-full min-h-[46px] rounded-xl bg-orange-500 hover:bg-orange-400 disabled:opacity-60 text-slate-950 font-bold text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  {isLookingUp ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>جاري جلب بيانات التطبيق الحقيقية...</span>
                    </>
                  ) : (
                    <span>جلب بيانات التطبيق من المتجر</span>
                  )}
                </button>
              </form>

              {lookupError && (
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/25 p-3.5 text-xs text-rose-300">
                  {lookupError}
                </div>
              )}

              {foundApp && (
                <div className="rounded-2xl bg-[#0B0F17] border border-emerald-500/30 p-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#131A26] border border-white/10 shrink-0 flex items-center justify-center">
                      {foundApp.iconUrl ? (
                        <img
                          src={foundApp.iconUrl}
                          alt={foundApp.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <GameIcon iconKey="gamepad" className="w-6 h-6 text-orange-400" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">
                        {foundApp.title}
                      </div>
                      <div dir="ltr" className="text-xs font-mono-num text-slate-400 truncate">
                        {foundApp.packageName}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleConfirmFoundApp}
                    className="min-h-[44px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold shrink-0 cursor-pointer"
                  >
                    إضافة للقائمة
                  </button>
                </div>
              )}
            </div>
          )}

          {mode === 'custom' && (
            <form onSubmit={handleCustomSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  اسم اللعبة أو التطبيق *
                </label>
                <input
                  type="text"
                  required
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="مثال: Free Fire أو Minecraft أو Discord"
                  className="w-full min-h-[44px] rounded-xl bg-[#0B0F17] border border-white/10 px-4 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  التصنيف
                </label>
                <input
                  type="text"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="مثال: باتل رويال، تصويب، محادثة صوتية"
                  className="w-full min-h-[44px] rounded-xl bg-[#0B0F17] border border-white/10 px-4 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  معرّف حزمة أندرويد (Package ID — لفتحه مباشرة من التطبيق)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={customPackage}
                  onChange={(e) => setCustomPackage(e.target.value)}
                  placeholder="com.dts.freefireth"
                  className="w-full min-h-[44px] rounded-xl bg-[#0B0F17] border border-white/10 px-4 text-sm font-mono-num text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  رابط الفتح السريع (URL Scheme — اختياري)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={customScheme}
                  onChange={(e) => setCustomScheme(e.target.value)}
                  placeholder="freefireth://"
                  className="w-full min-h-[44px] rounded-xl bg-[#0B0F17] border border-white/10 px-4 text-sm font-mono-num text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-sm transition cursor-pointer"
              >
                حفظ وإضافة لقائمة الفحص والتسريع
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
