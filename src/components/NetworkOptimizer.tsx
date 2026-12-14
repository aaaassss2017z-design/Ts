import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Gauge,
  Loader2,
  Play,
  RefreshCw,
  Square,
  Zap,
} from 'lucide-react';
import { GAME_SERVER_TARGETS } from '../data/gameCatalog';
import {
  BufferbloatResult,
  DeviceTelemetry,
  DnsBenchmarkResult,
  PingBurstResult,
  PingSample,
} from '../types';
import {
  benchmarkDnsServers,
  buildAndroidNetworkSettingsIntent,
  getPingQuality,
  measureRealPingBurst,
  measureSinglePing,
  runBufferbloatAndSpeedTest,
} from '../utils/networkEngine';

interface NetworkOptimizerProps {
  telemetry: DeviceTelemetry;
  onOptimizeNet: () => void;
}

export const NetworkOptimizer: React.FC<NetworkOptimizerProps> = ({
  telemetry,
  onOptimizeNet,
}) => {
  const [selectedTargetId, setSelectedTargetId] = useState(GAME_SERVER_TARGETS[0].id);
  const [samples, setSamples] = useState<PingSample[]>([]);
  const [burst, setBurst] = useState<PingBurstResult | null>(null);
  const [isMonitoring, setIsMonitoring] = useState(false);
  const [isBursting, setIsBursting] = useState(false);

  const [bufferbloat, setBufferbloat] = useState<BufferbloatResult | null>(null);
  const [isTestingBloat, setIsTestingBloat] = useState(false);
  const [bloatPhase, setBloatPhase] = useState('');

  const [dnsResults, setDnsResults] = useState<DnsBenchmarkResult[]>([]);
  const [isBenchmarkingDns, setIsBenchmarkingDns] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const timerRef = useRef<number | null>(null);

  const activeTarget =
    GAME_SERVER_TARGETS.find((t) => t.id === selectedTargetId) || GAME_SERVER_TARGETS[0];

  useEffect(() => {
    if (!isMonitoring) {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    let active = true;
    const tick = async () => {
      const sample = await measureSinglePing(activeTarget.url);
      if (!active) return;
      setSamples((prev) => [...prev.slice(-23), sample]);
    };

    tick();
    timerRef.current = window.setInterval(tick, 1300);

    return () => {
      active = false;
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isMonitoring, activeTarget.url]);

  const handleRunBurst = async () => {
    setIsBursting(true);
    const res = await measureRealPingBurst(activeTarget.url, 6);
    setBurst(res);
    setSamples((prev) => [...prev, ...res.samples].slice(-24));
    setIsBursting(false);
  };

  const handleRunBufferbloat = async () => {
    setIsTestingBloat(true);
    setBufferbloat(null);
    try {
      const res = await runBufferbloatAndSpeedTest((phase) => setBloatPhase(phase));
      setBufferbloat(res);
    } finally {
      setIsTestingBloat(false);
      setBloatPhase('');
    }
  };

  const handleBenchmarkDns = async () => {
    setIsBenchmarkingDns(true);
    const res = await benchmarkDnsServers();
    setDnsResults(res);
    setIsBenchmarkingDns(false);
  };

  const handleCopyHostname = async (id: string, hostname: string) => {
    try {
      await navigator.clipboard.writeText(hostname);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Ignore clipboard permission failure
    }
  };

  const validSamples = samples.filter((s) => s.ok).map((s) => s.latencyMs);
  const latestPing = validSamples.length > 0 ? validSamples[validSamples.length - 1] : null;
  const liveAvg =
    validSamples.length > 0
      ? Math.round(validSamples.reduce((a, b) => a + b, 0) / validSamples.length)
      : null;
  const liveMax = validSamples.length > 0 ? Math.max(...validSamples) : 120;
  const chartMax = Math.max(100, liveMax + 20);
  const quality = latestPing ? getPingQuality(latestPing) : null;

  const fastestDns = dnsResults.find((r) => r.status === 'ok' && r.latencyMs !== null);

  return (
    <div className="space-y-6">
      {/* Live Ping & Jitter Analyzer */}
      <section className="rounded-2xl bg-[#111622] border border-white/8 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">
              قياس البنق المباشر واستقرار الشبكة
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              قياس فعلي لزمن الاستجابة والتذبذب من خط الإنترنت لديك
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOptimizeNet}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 px-4 py-2 text-sm font-bold text-slate-950 transition whitespace-nowrap cursor-pointer"
            >
              <Zap className="w-4 h-4 shrink-0" />
              <span>تحسين النت الآن</span>
            </button>

            <button
              type="button"
              onClick={handleRunBurst}
              disabled={isBursting}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 hover:bg-orange-400 disabled:opacity-60 px-4 py-2 text-sm font-bold text-slate-950 transition whitespace-nowrap cursor-pointer"
            >
              <Zap className="w-4 h-4 shrink-0" />
              <span>{isBursting ? 'جاري القياس...' : 'فحص 6 حزم'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsMonitoring((v) => !v)}
              className={`min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition whitespace-nowrap cursor-pointer ${
                isMonitoring
                  ? 'border-rose-500/40 bg-rose-500/15 text-rose-300 hover:bg-rose-500/20'
                  : 'border-white/10 bg-[#171E2E] text-white hover:bg-[#1E273B]'
              }`}
            >
              {isMonitoring ? (
                <>
                  <Square className="w-4 h-4 shrink-0" />
                  <span>إيقاف المراقبة</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 shrink-0" />
                  <span>مراقبة مستمرة</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Target Server Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {GAME_SERVER_TARGETS.map((target) => {
            const active = target.id === selectedTargetId;
            return (
              <button
                key={target.id}
                type="button"
                onClick={() => {
                  setSelectedTargetId(target.id);
                  setSamples([]);
                  setBurst(null);
                }}
                className={`min-h-[48px] rounded-xl border p-3 text-right transition cursor-pointer ${
                  active
                    ? 'bg-orange-500/12 border-orange-500 text-white'
                    : 'bg-[#0B0F17] border-white/8 text-slate-400 hover:text-white'
                }`}
              >
                <div className="text-xs font-semibold truncate">{target.label}</div>
                <div dir="ltr" className="text-[11px] font-mono-num text-slate-400 mt-0.5 text-right">
                  {target.region}
                </div>
              </button>
            );
          })}
        </div>

        {/* KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl bg-[#0B0F17] border border-white/6 p-4">
            <div className="text-xs text-slate-400">البنق الحالي</div>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <span dir="ltr" className="text-2xl font-bold font-mono-num text-white">
                {latestPing !== null ? `${latestPing} ms` : '--'}
              </span>
              {quality && (
                <span className={`text-xs font-semibold ${quality.colorClass}`}>
                  {quality.label}
                </span>
              )}
            </div>
          </div>

          <div className="rounded-xl bg-[#0B0F17] border border-white/6 p-4">
            <div className="text-xs text-slate-400">المتوسط / التذبذب</div>
            <div dir="ltr" className="mt-1 text-2xl font-bold font-mono-num text-white">
              {burst
                ? `${burst.avgMs} / ${burst.jitterMs} ms`
                : liveAvg !== null
                ? `${liveAvg} ms`
                : '--'}
            </div>
          </div>

          <div className="rounded-xl bg-[#0B0F17] border border-white/6 p-4">
            <div className="text-xs text-slate-400">السرعة المقدرة من الجهاز</div>
            <div dir="ltr" className="mt-1 text-2xl font-bold font-mono-num text-white">
              {telemetry.downlinkMbps !== null ? `${telemetry.downlinkMbps} Mbps` : '--'}
            </div>
          </div>

          <div className="rounded-xl bg-[#0B0F17] border border-white/6 p-4">
            <div className="text-xs text-slate-400">فقدان الحزم (Loss)</div>
            <div dir="ltr" className="mt-1 text-2xl font-bold font-mono-num text-white">
              {burst ? `${burst.lossPercent}%` : '0%'}
            </div>
          </div>
        </div>

        {/* Live Bar Chart of Actual Measured Samples */}
        <div className="rounded-xl bg-[#0B0F17] border border-white/6 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-3">
            <span className="flex items-center gap-2">
              {isMonitoring && (
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              )}
              <span>سجل القياسات الفعلية ({samples.length} عينة)</span>
            </span>
            <span dir="ltr" className="font-mono-num">
              0 — {chartMax} ms
            </span>
          </div>

          {samples.length === 0 ? (
            <div className="h-28 flex items-center justify-center text-xs text-slate-500">
              اضغط «فحص سريع» أو «مراقبة مستمرة» لقياس البنق الفعلي لشبكتك الآن.
            </div>
          ) : (
            <div className="h-28 flex items-end gap-1.5" dir="ltr">
              {samples.map((s, idx) => {
                const heightPct = s.ok
                  ? Math.max(10, Math.min(100, Math.round((s.latencyMs / chartMax) * 100)))
                  : 100;
                const barColor = !s.ok
                  ? 'bg-rose-500/80'
                  : s.latencyMs <= 55
                  ? 'bg-emerald-500'
                  : s.latencyMs <= 110
                  ? 'bg-amber-500'
                  : 'bg-rose-500';
                return (
                  <div
                    key={`${s.timestamp}-${idx}`}
                    title={s.ok ? `${s.latencyMs} ms` : 'انقطاع'}
                    className="flex-1 h-full flex flex-col justify-end items-center"
                  >
                    <div
                      className={`w-full max-w-[18px] rounded-t-md transition-all ${barColor}`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Real Bufferbloat & Download/Upload Stress Test */}
      <section className="rounded-2xl bg-[#111622] border border-white/8 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-white">
              فحص قفزات البنق تحت الضغط (Bufferbloat والسرعة الحقيقية)
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              يقيس سرعة التحميل والرفع الفعلية وهل يرتفع البنق فجأة إذا استخدم أحد غيرك الواي فاي أثناء اللعب
            </p>
          </div>

          <button
            type="button"
            onClick={handleRunBufferbloat}
            disabled={isTestingBloat}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 hover:bg-orange-400 disabled:opacity-60 px-4 py-2 text-sm font-bold text-slate-950 shrink-0 transition cursor-pointer"
          >
            {isTestingBloat ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جاري الاختبار...</span>
              </>
            ) : (
              <>
                <Gauge className="w-4 h-4" />
                <span>بدء اختبار الضغط الحقيقي</span>
              </>
            )}
          </button>
        </div>

        {isTestingBloat && bloatPhase && (
          <div className="rounded-xl bg-[#0B0F17] border border-white/8 p-4 text-xs sm:text-sm text-orange-300 flex items-center gap-3">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>{bloatPhase}</span>
          </div>
        )}

        {bufferbloat && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-[#0B0F17] border border-white/8 p-3.5">
                <div className="text-xs text-slate-400">بنق السكون / تحت الضغط</div>
                <div dir="ltr" className="text-lg font-bold font-mono-num text-white mt-1">
                  {bufferbloat.idlePingMs} &rarr;{' '}
                  {Math.max(bufferbloat.downloadLoadedPingMs, bufferbloat.uploadLoadedPingMs)} ms
                </div>
              </div>
              <div className="rounded-xl bg-[#0B0F17] border border-white/8 p-3.5">
                <div className="text-xs text-slate-400">سرعة التحميل الفعلية</div>
                <div dir="ltr" className="text-lg font-bold font-mono-num text-emerald-400 mt-1">
                  {bufferbloat.downloadMbps} Mbps
                </div>
              </div>
              <div className="rounded-xl bg-[#0B0F17] border border-white/8 p-3.5">
                <div className="text-xs text-slate-400">سرعة الرفع الفعلية</div>
                <div dir="ltr" className="text-lg font-bold font-mono-num text-white mt-1">
                  {bufferbloat.uploadMbps} Mbps
                </div>
              </div>
              <div className="rounded-xl bg-[#0B0F17] border border-white/8 p-3.5">
                <div className="text-xs text-slate-400">تقييم ثبات الراوتر</div>
                <div dir="ltr" className="text-lg font-bold font-mono-num text-orange-400 mt-1">
                  Grade {bufferbloat.grade} (+{bufferbloat.pingSpikeMs} ms)
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-[#0B0F17] border border-white/8 p-4 space-y-1.5 text-xs sm:text-sm">
              <div className="font-bold text-white">{bufferbloat.diagnosis}</div>
              <p className="text-slate-400 leading-relaxed">{bufferbloat.recommendation}</p>
            </div>
          </div>
        )}
      </section>

      {/* Real DNS Speed Benchmark & Private DNS Config */}
      <section className="rounded-2xl bg-[#111622] border border-white/8 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-white">
              مختبر أسرع DNS لشبكتك (لتقليل تأخير فري فاير)
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              يختبر سرعة استجابة خوادم الـ DNS العالمية مباشرة من هاتفك ثم يعطيك العنوان الأسرع لضبطه في إعدادات الهاتف.
            </p>
          </div>

          <button
            type="button"
            onClick={handleBenchmarkDns}
            disabled={isBenchmarkingDns}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-60 px-4 py-2 text-sm font-semibold text-white shrink-0 transition cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isBenchmarkingDns ? 'animate-spin' : ''}`} />
            <span>{isBenchmarkingDns ? 'جاري فحص الخوادم...' : 'اختبار أسرع DNS الآن'}</span>
          </button>
        </div>

        {fastestDns && (
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-emerald-400">
                أسرع خادم لشبكتك الحالية
              </div>
              <div className="text-sm font-bold text-white mt-0.5">
                {fastestDns.provider.arabicName} —{' '}
                <span dir="ltr" className="font-mono-num text-emerald-300">
                  {fastestDns.latencyMs} ms
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                handleCopyHostname(
                  fastestDns.provider.id,
                  fastestDns.provider.privateDnsHostname
                )
              }
              className="min-h-[44px] px-4 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            >
              {copiedId === fastestDns.provider.id ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>تم نسخ {fastestDns.provider.privateDnsHostname}</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>نسخ عنوان Private DNS</span>
                </>
              )}
            </button>
          </div>
        )}

        <div className="divide-y divide-white/8 rounded-xl border border-white/8 bg-[#0B0F17]/70">
          {(dnsResults.length > 0
            ? dnsResults
            : [
                {
                  provider: {
                    id: 'cloudflare',
                    name: 'Cloudflare 1.1.1.1',
                    arabicName: 'كلاود فلير للألعاب',
                    primaryIp: '1.1.1.1',
                    secondaryIp: '1.0.0.1',
                    privateDnsHostname: '1dot1dot1dot1.cloudflare-dns.com',
                    dohEndpoint: '',
                    description: 'الأسرع غالباً في توجيه خوادم الشرق الأوسط وأوروبا.',
                  },
                  latencyMs: null,
                  status: 'ok' as const,
                },
                {
                  provider: {
                    id: 'google',
                    name: 'Google Public DNS',
                    arabicName: 'جوجل DNS',
                    primaryIp: '8.8.8.8',
                    secondaryIp: '8.8.4.4',
                    privateDnsHostname: 'dns.google',
                    dohEndpoint: '',
                    description: 'استقرار عالٍ جداً مع شبكات الاتصالات والواي فاي.',
                  },
                  latencyMs: null,
                  status: 'ok' as const,
                },
                {
                  provider: {
                    id: 'adguard',
                    name: 'AdGuard DNS',
                    arabicName: 'أد جارد (حظر الإعلانات)',
                    primaryIp: '94.140.14.14',
                    secondaryIp: '94.140.15.15',
                    privateDnsHostname: 'dns.adguard-dns.com',
                    dohEndpoint: '',
                    description: 'يمنع اتصالات التتبع في الخلفية لتوفير الباندويث.',
                  },
                  latencyMs: null,
                  status: 'ok' as const,
                },
              ]
          ).map(({ provider, latencyMs, status }) => (
            <div
              key={provider.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-white">{provider.arabicName}</span>
                  <span className="text-xs text-slate-400">·</span>
                  <span dir="ltr" className="text-xs font-mono-num text-orange-400">
                    {provider.privateDnsHostname}
                  </span>
                </div>
                <p className="text-xs text-slate-400">{provider.description}</p>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                <div dir="ltr" className="text-sm font-bold font-mono-num text-white">
                  {status === 'timeout'
                    ? 'مهلة منتهية'
                    : latencyMs !== null
                    ? `${latencyMs} ms`
                    : `${provider.primaryIp}`}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleCopyHostname(provider.id, provider.privateDnsHostname)
                  }
                  className="min-h-[44px] px-3.5 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedId === provider.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>نُسخ</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>نسخ</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Step-by-step guide + Android Wireless Settings Intent */}
        <div className="rounded-xl bg-[#0B0F17] border border-white/8 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5 text-xs text-slate-300 leading-relaxed">
            <div className="font-bold text-white text-sm">
              تطبيق أسرع DNS على هاتفك فعلياً:
            </div>
            <p>
              <strong className="text-orange-400">أندرويد:</strong> الإعدادات &larr; الشبكة والإنترنت &larr; <strong className="text-white">نظام DNS الخاص (Private DNS)</strong> &larr; الصق العنوان مثل <span dir="ltr" className="font-mono-num text-white">1dot1dot1dot1.cloudflare-dns.com</span>.
            </p>
            <p>
              <strong className="text-orange-400">آيفون:</strong> Wi-Fi &larr; (i) &larr; تكوين DNS يدوي &larr; <span dir="ltr" className="font-mono-num text-white">1.1.1.1</span>.
            </p>
          </div>

          {telemetry.osName === 'Android' && (
            <a
              href={buildAndroidNetworkSettingsIntent()}
              className="min-h-[44px] px-4 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white inline-flex items-center justify-center gap-2 shrink-0 transition"
            >
              <span>فتح إعدادات الشبكة</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </section>
    </div>
  );
};
