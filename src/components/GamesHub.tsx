import React, { useState } from 'react';
import {
  FolderArchive,
  Gauge,
  Plus,
  Power,
  Rocket,
  SlidersHorizontal,
  Wifi,
} from 'lucide-react';
import { HERO_BANNER_IMAGE } from '../data/gameCatalog';
import { DeviceTelemetry, GameProfile } from '../types';
import { getPingQuality } from '../utils/networkEngine';
import { GameIcon } from './GameIcon';

interface GamesHubProps {
  games: GameProfile[];
  telemetry: DeviceTelemetry;
  isStabilizerOn: boolean;
  livePingMs: number | null;
  heartbeatCount: number;
  onBoostGame: (game: GameProfile) => void;
  onEditGame: (game: GameProfile) => void;
  onOpenAddGame: () => void;
  onOptimizeNet: () => void;
  onToggleStabilizer: () => void;
  onGoToNetwork: () => void;
  onOpenAndroidExport: () => void;
}

function getFpsLabel(mode: GameProfile['config']['targetFps']): string {
  if (mode === 'ultra_120') return '120 FPS';
  if (mode === 'balanced_90') return '90 FPS';
  return '60 FPS';
}

const GameArtworkCard: React.FC<{ game: GameProfile }> = ({ game }) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (!game.artworkUrl || imgFailed) {
    return (
      <div
        className="w-14 h-14 rounded-xl flex items-center justify-center shrink-0 border border-white/10"
        style={{ backgroundColor: `${game.accentColor}1A`, color: game.accentColor }}
      >
        <GameIcon iconKey={game.iconKey} className="w-7 h-7" />
      </div>
    );
  }

  return (
    <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0 border border-white/10 bg-[#090C12]">
      <img
        src={game.artworkUrl}
        alt={game.arabicName}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
};

export const GamesHub: React.FC<GamesHubProps> = ({
  games,
  telemetry,
  isStabilizerOn,
  livePingMs,
  heartbeatCount,
  onBoostGame,
  onEditGame,
  onOpenAddGame,
  onOptimizeNet,
  onToggleStabilizer,
  onGoToNetwork,
  onOpenAndroidExport,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const pingMeta = livePingMs ? getPingQuality(livePingMs) : null;

  return (
    <div className="space-y-8">
      {/* Structured 2-Column Command Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Main Network & Action Card */}
        <div className="lg:col-span-8 rounded-2xl bg-[#111622] border border-white/8 p-5 sm:p-7 flex flex-col justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-5">
            <div className="space-y-2 max-w-xl">
              <div className="text-xs font-semibold text-emerald-400">
                TS لتحسين النت والألعاب
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white leading-tight [text-wrap:balance]">
                اضبط شبكتك وافتح ألعابك بأقل تأخير ممكن
              </h1>
              <p className="text-sm text-slate-300 leading-relaxed">
                فحص فوري للبنق والتذبذب واختيار أسرع خادم DNS لشبكتك على الهاتف قبل بدء اللعب.
              </p>
            </div>

            {/* Clean Live Ping Ring */}
            <div className="shrink-0 flex sm:flex-col items-center gap-3 sm:gap-1.5 rounded-2xl bg-[#090C12] border border-white/8 px-5 py-3.5 sm:min-w-[132px]">
              <div className="text-[11px] text-slate-400">البنق المباشر</div>
              <div
                dir="ltr"
                className={`text-2xl sm:text-3xl font-extrabold font-mono-num ${
                  pingMeta ? pingMeta.colorClass : 'text-white'
                }`}
              >
                {livePingMs !== null ? `${livePingMs}` : '--'}
                <span className="text-xs font-medium text-slate-400 ms-1">ms</span>
              </div>
              <div className="text-[11px] font-medium text-slate-300">
                {isStabilizerOn
                  ? `مثبّت نشط · #${heartbeatCount}`
                  : pingMeta
                  ? pingMeta.label
                  : 'جاهز للفحص'}
              </div>
            </div>
          </div>

          {/* Uniform Ordered Button Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-white/6">
            <button
              type="button"
              onClick={onOptimizeNet}
              className="min-h-[48px] rounded-xl bg-emerald-500 hover:bg-emerald-400 px-4 py-2.5 text-sm font-bold text-slate-950 inline-flex items-center justify-center gap-2 active:scale-[0.98] transition whitespace-nowrap cursor-pointer"
            >
              <Wifi className="w-4 h-4 shrink-0" />
              <span>{isStabilizerOn ? 'تقرير الشبكة الحي' : 'تحسين النت الآن'}</span>
            </button>

            <button
              type="button"
              onClick={onGoToNetwork}
              className="min-h-[48px] rounded-xl bg-[#171E2E] hover:bg-[#1E273B] border border-white/10 px-4 py-2.5 text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition whitespace-nowrap cursor-pointer"
            >
              <Gauge className="w-4 h-4 text-orange-400 shrink-0" />
              <span>اختبار الضغط والـ DNS</span>
            </button>

            {isStabilizerOn ? (
              <button
                type="button"
                onClick={onToggleStabilizer}
                className="min-h-[48px] rounded-xl bg-rose-500/12 hover:bg-rose-500/20 border border-rose-500/30 px-4 py-2.5 text-sm font-semibold text-rose-300 inline-flex items-center justify-center gap-2 transition whitespace-nowrap cursor-pointer"
              >
                <Power className="w-4 h-4 shrink-0" />
                <span>إيقاف المثبّت</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAddGame}
                className="min-h-[48px] rounded-xl bg-orange-500 hover:bg-orange-400 px-4 py-2.5 text-sm font-bold text-slate-950 inline-flex items-center justify-center gap-2 active:scale-[0.98] transition whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>إضافة لعبة</span>
              </button>
            )}
          </div>
        </div>

        {/* Visual Device & Artwork Panel */}
        <div className="lg:col-span-4 relative overflow-hidden rounded-2xl bg-[#111622] border border-white/8 flex flex-col justify-end min-h-[210px]">
          {!heroImgFailed && (
            <img
              src={HERO_BANNER_IMAGE}
              alt="TS لتحسين النت"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover opacity-50"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#090C12] via-[#090C12]/70 to-transparent" />

          <div className="relative z-10 p-5 space-y-2.5">
            <div className="text-xs font-semibold text-slate-300">حالة الجهاز والشبكة</div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl bg-[#090C12]/80 border border-white/8 px-3 py-2">
                <div className="text-slate-400 text-[11px]">الجهاز</div>
                <div className="text-white font-semibold truncate mt-0.5">
                  {telemetry.deviceModel}
                </div>
              </div>
              <div className="rounded-xl bg-[#090C12]/80 border border-white/8 px-3 py-2">
                <div className="text-slate-400 text-[11px]">الشاشة</div>
                <div dir="ltr" className="text-white font-bold font-mono-num mt-0.5 text-right">
                  {telemetry.measuredHz ? `${telemetry.measuredHz} Hz` : '--'}
                </div>
              </div>
              <div className="rounded-xl bg-[#090C12]/80 border border-white/8 px-3 py-2">
                <div className="text-slate-400 text-[11px]">الذاكرة / الأنوية</div>
                <div dir="ltr" className="text-white font-bold font-mono-num mt-0.5 text-right">
                  {telemetry.ramGb ? `${telemetry.ramGb} GB` : `${telemetry.cpuCores || '--'} Cores`}
                </div>
              </div>
              <div className="rounded-xl bg-[#090C12]/80 border border-white/8 px-3 py-2">
                <div className="text-slate-400 text-[11px]">الاتصال</div>
                <div dir="ltr" className="text-emerald-400 font-bold font-mono-num mt-0.5 text-right">
                  {telemetry.effectiveType.toUpperCase()}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Ordered Games Library Section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-white">مكتبة الألعاب</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              فحص البنق الفعلي وتجهيز الاتصال قبل فتح اللعبة على هاتفك
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenAddGame}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-[#171E2E] hover:bg-[#1E273B] border border-white/10 px-4 py-2 text-xs sm:text-sm font-semibold text-white shrink-0 transition cursor-pointer"
          >
            <Plus className="w-4 h-4 text-orange-400" />
            <span>إضافة لعبة</span>
          </button>
        </div>

        {games.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-[#111622] p-8 text-center space-y-3">
            <p className="text-sm text-slate-300">
              القائمة فارغة حالياً. أضف فري فاير أو استورد أي لعبة من Google Play للبدء.
            </p>
            <button
              type="button"
              onClick={onOpenAddGame}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-2 text-sm font-bold text-slate-950 hover:bg-orange-400 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة لعبة الآن</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {games.map((game) => {
              const lastPingMeta =
                typeof game.lastPingMs === 'number' && game.lastPingMs > 0
                  ? getPingQuality(game.lastPingMs)
                  : null;

              return (
                <article
                  key={game.id}
                  className="rounded-2xl bg-[#111622] border border-white/8 p-5 flex flex-col justify-between gap-4 hover:border-white/15 transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <GameArtworkCard game={game} />
                    <div className="min-w-0 flex-1">
                      <h3 className="text-base font-bold text-white truncate">
                        {game.arabicName}
                      </h3>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400 mt-0.5">
                        <span>{game.category}</span>
                        <span aria-hidden="true">·</span>
                        <span dir="ltr" className="font-mono-num">
                          {getFpsLabel(game.config.targetFps)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs text-slate-400 border-t border-white/6 pt-3">
                    <span dir="ltr" className="font-mono-num truncate">
                      {game.packageName || 'تطبيق مخصص'}
                    </span>
                    {lastPingMeta && game.lastPingMs ? (
                      <span className={`font-mono-num shrink-0 font-semibold ${lastPingMeta.colorClass}`}>
                        <span dir="ltr">{game.lastPingMs} ms</span>
                      </span>
                    ) : (
                      <span className="text-slate-500 shrink-0">جاهز</span>
                    )}
                  </div>

                  {/* Clean Uniform Action Row */}
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onBoostGame(game)}
                      className="flex-1 min-h-[46px] rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-sm inline-flex items-center justify-center gap-2 active:scale-[0.98] transition cursor-pointer"
                    >
                      <Rocket className="w-4 h-4 shrink-0" />
                      <span>فحص وتشغيل</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onEditGame(game)}
                      aria-label={`إعدادات ${game.arabicName}`}
                      className="min-h-[46px] min-w-[46px] flex items-center justify-center rounded-xl bg-[#171E2E] hover:bg-[#1E273B] border border-white/8 text-slate-300 hover:text-white transition shrink-0 cursor-pointer"
                    >
                      <SlidersHorizontal className="w-4 h-4" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="rounded-2xl bg-[#111622] border border-white/8 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="text-sm font-bold text-white">
            ملفات مشروع الأندرويد لبناء APK على GitHub
          </div>
          <div className="text-xs text-slate-400">
            حمّل ملف ZIP الكامل أو انسخ أكواد المشروع ملفاً بملف مباشرة من هنا.
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenAndroidExport}
          className="min-h-[44px] shrink-0 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 px-4 py-2 text-xs sm:text-sm font-bold text-emerald-300 inline-flex items-center justify-center gap-2 transition cursor-pointer"
        >
          <FolderArchive className="w-4 h-4 shrink-0" />
          <span>تحميل ZIP أو نسخ الأكواد</span>
        </button>
      </section>
    </div>
  );
};
