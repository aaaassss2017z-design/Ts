import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  Rocket,
  X,
} from 'lucide-react';
import { DNS_PROVIDERS } from '../data/gameCatalog';
import { BoostStep, DeviceTelemetry, GameProfile, PingBurstResult } from '../types';
import {
  buildAndroidLaunchUrl,
  clearAppRuntimeCaches,
  getPingQuality,
  injectNetworkPreconnect,
  measureRealPingBurst,
} from '../utils/networkEngine';
import { GameIcon } from './GameIcon';

interface BoostLaunchModalProps {
  game: GameProfile | null;
  telemetry: DeviceTelemetry;
  onClose: () => void;
  onBoostComplete: (gameId: string, measuredPingMs: number) => void;
}

export const BoostLaunchModal: React.FC<BoostLaunchModalProps> = ({
  game,
  telemetry,
  onClose,
  onBoostComplete,
}) => {
  const [steps, setSteps] = useState<BoostStep[]>([]);
  const [burstResult, setBurstResult] = useState<PingBurstResult | null>(null);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [finished, setFinished] = useState(false);
  const [copiedDns, setCopiedDns] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    if (!game) return;
    setImgFailed(false);

    let cancelled = false;
    let wakeLockSentinel: { release: () => Promise<void> } | null = null;

    const initialSteps: BoostStep[] = [
      {
        id: 'hardware',
        label: 'فحص جاهزية عتاد الهاتف والبطارية',
        detail: 'التحقق من تردد الشاشة والرام وحالة الطاقة الحالية',
        status: 'running',
      },
      {
        id: 'network',
        label: 'قياس البنق الفعلي وفقدان الحزم (5 حزم)',
        detail: 'اختبار حقيقي لزمن الاستجابة والتذبذب قبل دخول المباراة',
        status: 'pending',
      },
      {
        id: 'prep',
        label: 'تنظيف كاش التطبيق وتجهيز رابط الفتح المباشر',
        detail: 'تحضير الاتصال المسبق لـ DNS وتفعيل منع انطفاء الشاشة',
        status: 'pending',
      },
    ];

    setSteps(initialSteps);
    setBurstResult(null);
    setFinished(false);
    setWakeLockActive(false);

    const updateStep = (id: string, patch: Partial<BoostStep>) => {
      if (cancelled) return;
      setSteps((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
    };

    const runPipeline = async () => {
      // Step 1: Real device & battery check
      const batteryWarn =
        telemetry.batteryLevel !== null &&
        telemetry.batteryLevel <= 15 &&
        !telemetry.batteryCharging;
      const dataSaverWarn = telemetry.saveData;

      let hwDetail = `${telemetry.measuredHz ? `${telemetry.measuredHz} Hz` : 'شاشة قياسية'} · ${
        telemetry.ramGb ? `${telemetry.ramGb} GB RAM` : telemetry.gpuRenderer
      }`;
      if (batteryWarn) {
        hwDetail = `تحذير: البطارية ${telemetry.batteryLevel}% — وصّل الشاحن لمنع هبوط الفريمات`;
      } else if (dataSaverWarn) {
        hwDetail = 'تحذير: وضع توفير البيانات (Data Saver) مفعّل في الهاتف وقد يبطئ الشبكة';
      }

      updateStep('hardware', {
        status: batteryWarn || dataSaverWarn ? 'warning' : 'done',
        detail: hwDetail,
      });

      // Step 2: Real 5-packet Ping & Jitter probe against /api/ping
      updateStep('network', { status: 'running' });
      const burst = await measureRealPingBurst('/api/ping', 5);
      if (cancelled) return;
      setBurstResult(burst);

      if (burst.lossPercent === 100) {
        updateStep('network', {
          status: 'warning',
          detail: 'تعذر الوصول للخادم — تأكد من اتصال الواي فاي أو بيانات الهاتف',
        });
      } else {
        updateStep('network', {
          status: burst.avgMs > 110 || burst.lossPercent > 0 ? 'warning' : 'done',
          detail: `متوسط البنق ${burst.avgMs} ms · التذبذب ${burst.jitterMs} ms · الفقد ${burst.lossPercent}%`,
        });
      }

      // Step 3: Cache cleanup, preconnect & WakeLock
      updateStep('prep', { status: 'running' });
      let cleared = 0;
      if (game.config.clearCacheOnLaunch) {
        cleared = await clearAppRuntimeCaches();
      }
      const preferredDns =
        DNS_PROVIDERS.find((d) => d.id === game.config.preferredDnsId) || DNS_PROVIDERS[0];
      injectNetworkPreconnect([preferredDns.dohEndpoint, 'https://ff.garena.com']);

      if (game.config.keepScreenAwake && 'wakeLock' in navigator) {
        try {
          const wl = await (
            navigator as unknown as {
              wakeLock: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
            }
          ).wakeLock.request('screen');
          wakeLockSentinel = wl;
          if (!cancelled) setWakeLockActive(true);
        } catch {
          // WakeLock declined
        }
      }

      updateStep('prep', {
        status: 'done',
        detail: `تم تنظيف ${cleared} مخزن مؤقت للتطبيق وتجهيز ${preferredDns.name}`,
      });

      if (!cancelled) {
        setFinished(true);
        onBoostComplete(game.id, burst.avgMs);
      }
    };

    runPipeline();

    return () => {
      cancelled = true;
      wakeLockSentinel?.release().catch(() => {});
    };
  }, [game, telemetry.batteryCharging, telemetry.batteryLevel, telemetry.gpuRenderer, telemetry.measuredHz, telemetry.ramGb, telemetry.saveData, onBoostComplete]);

  if (!game) return null;

  const preferredDns =
    DNS_PROVIDERS.find((d) => d.id === game.config.preferredDnsId) || DNS_PROVIDERS[0];
  const launchUrl = buildAndroidLaunchUrl(game);
  const pingInfo = burstResult ? getPingQuality(burstResult.avgMs) : null;

  const handleCopyDns = async () => {
    try {
      await navigator.clipboard.writeText(preferredDns.privateDnsHostname);
      setCopiedDns(true);
      setTimeout(() => setCopiedDns(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="boost-modal-title"
    >
      <div className="w-full sm:max-w-lg max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#131A26] border border-white/10 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl overflow-hidden bg-[#0B0F17] border border-white/10 shrink-0 flex items-center justify-center">
              {game.artworkUrl && !imgFailed ? (
                <img
                  src={game.artworkUrl}
                  alt={game.arabicName}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <GameIcon iconKey={game.iconKey} className="w-6 h-6 text-orange-400" />
              )}
            </div>
            <div className="min-w-0">
              <h2 id="boost-modal-title" className="text-base font-bold text-white truncate">
                فحص الشبكة وتشغيل {game.arabicName}
              </h2>
              <p className="text-xs text-slate-400 truncate">
                {game.name} ·{' '}
                <span dir="ltr" className="font-mono-num">
                  {game.packageName || 'تطبيق مخصص'}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="space-y-3">
            {steps.map((step) => (
              <div
                key={step.id}
                className="flex items-start gap-3 rounded-xl bg-[#0B0F17]/80 border border-white/6 p-3.5"
              >
                <div className="mt-0.5 shrink-0">
                  {step.status === 'running' && (
                    <Loader2 className="w-5 h-5 text-orange-400 animate-spin" />
                  )}
                  {step.status === 'done' && (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  )}
                  {step.status === 'warning' && (
                    <AlertTriangle className="w-5 h-5 text-amber-400" />
                  )}
                  {step.status === 'pending' && (
                    <div className="w-5 h-5 rounded-full border-2 border-slate-700" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-white">{step.label}</div>
                  <div className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                    {step.detail}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {burstResult && finished && (
            <div className="rounded-2xl bg-[#0B0F17] border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">نتيجة قياس الشبكة الحقيقي</span>
                {pingInfo && (
                  <span className={`text-xs font-semibold ${pingInfo.colorClass}`}>
                    {pingInfo.label}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-xl bg-[#131A26] p-2.5">
                  <div className="text-[11px] text-slate-400">متوسط البنق</div>
                  <div dir="ltr" className="text-lg font-bold font-mono-num text-white mt-0.5">
                    {burstResult.avgMs > 0 ? `${burstResult.avgMs} ms` : '--'}
                  </div>
                </div>
                <div className="rounded-xl bg-[#131A26] p-2.5">
                  <div className="text-[11px] text-slate-400">التذبذب (Jitter)</div>
                  <div dir="ltr" className="text-lg font-bold font-mono-num text-white mt-0.5">
                    {burstResult.jitterMs} ms
                  </div>
                </div>
                <div className="rounded-xl bg-[#131A26] p-2.5">
                  <div className="text-[11px] text-slate-400">فقدان الحزم</div>
                  <div dir="ltr" className="text-lg font-bold font-mono-num text-white mt-0.5">
                    {burstResult.lossPercent}%
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-white/8 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs text-slate-300 font-medium">
                    Private DNS الموصى به في إعدادات أندرويد:
                  </div>
                  <div dir="ltr" className="text-xs font-mono-num text-orange-400 truncate mt-0.5">
                    {preferredDns.privateDnsHostname}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyDns}
                  className="min-h-[40px] px-3 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-medium text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedDns ? 'تم النسخ' : 'نسخ'}</span>
                </button>
              </div>
            </div>
          )}

          {wakeLockActive && (
            <p className="text-xs text-slate-400 text-center">
              ميزة منع انطفاء الشاشة مفعّلة.
            </p>
          )}
        </div>

        <div className="p-4 border-t border-white/8 bg-[#0F1521] flex flex-col sm:flex-row gap-2.5">
          {launchUrl ? (
            <a
              href={launchUrl}
              className="flex-1 min-h-[48px] rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-sm inline-flex items-center justify-center gap-2 transition"
            >
              <Rocket className="w-4 h-4" />
              <span>فتح {game.arabicName} الآن</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[48px] rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              اكتمل الفحص — العودة
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] px-5 rounded-xl bg-white/8 hover:bg-white/12 text-white text-sm font-medium transition cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
