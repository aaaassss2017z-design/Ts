import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Power,
  RefreshCw,
  Wifi,
  X,
} from 'lucide-react';
import { DeepNetOptimizationReport, DeviceTelemetry } from '../types';
import {
  buildAndroidNetworkSettingsIntent,
  getPingQuality,
} from '../utils/networkEngine';

interface NetOptimizeModalProps {
  isOpen: boolean;
  telemetry: DeviceTelemetry;
  isOptimizing: boolean;
  optimizeStage: string;
  report: DeepNetOptimizationReport | null;
  isStabilizerOn: boolean;
  livePingMs: number | null;
  heartbeatCount: number;
  onRerunOptimize: () => void;
  onToggleStabilizer: () => void;
  onClose: () => void;
}

export const NetOptimizeModal: React.FC<NetOptimizeModalProps> = ({
  isOpen,
  telemetry,
  isOptimizing,
  optimizeStage,
  report,
  isStabilizerOn,
  livePingMs,
  heartbeatCount,
  onRerunOptimize,
  onToggleStabilizer,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCopyDns = async () => {
    if (!report?.fastestDns) return;
    try {
      await navigator.clipboard.writeText(report.fastestDns.provider.privateDnsHostname);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard denial
    }
  };

  const afterQuality = report ? getPingQuality(report.optimizedBurst.avgMs) : null;
  const fastestProviderId = report?.fastestDns?.provider.id || 'cloudflare';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="net-opt-title"
    >
      <div className="w-full sm:max-w-xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#131A26] border border-white/10 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
              <Wifi className="w-5 h-5" />
            </div>
            <div>
              <h2 id="net-opt-title" className="text-base font-bold text-white">
                محرّك تحسين الشبكة وتثبيت البنق
              </h2>
              <p className="text-xs text-slate-400">
                فحص متعدد الخوادم · تثبيت الاتصال النشط · إعداد DNS النظام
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
          {isOptimizing ? (
            <div className="rounded-2xl bg-[#0B0F17] border border-white/10 p-6 text-center space-y-4">
              <Loader2 className="w-9 h-9 text-emerald-400 animate-spin mx-auto" />
              <div className="space-y-1">
                <div className="text-sm font-bold text-white">جاري تنفيذ الفحص والتحسين الفعلي...</div>
                <div className="text-xs text-slate-400">{optimizeStage}</div>
              </div>
            </div>
          ) : (
            report && (
              <>
                {/* Active Keep-Alive Stabilizer Switch */}
                <div
                  className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isStabilizerOn
                      ? 'bg-emerald-500/10 border-emerald-500/30'
                      : 'bg-[#0B0F17] border-white/10'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {isStabilizerOn && (
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      )}
                      <span className="text-sm font-bold text-white">
                        {isStabilizerOn
                          ? 'مثبّت الاتصال النشط يعمل الآن'
                          : 'مثبّت الاتصال النشط متوقف'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-300">
                      {isStabilizerOn ? (
                        <>
                          يمنع خمول المودم والشاشة عبر نبضات مستمرة ({' '}
                          <span dir="ltr" className="font-mono-num text-emerald-300">
                            {livePingMs ?? report.optimizedBurst.avgMs} ms
                          </span>{' '}
                          · نبضة{' '}
                          <span dir="ltr" className="font-mono-num">
                            #{heartbeatCount}
                          </span>
                          )
                        </>
                      ) : (
                        'شغّله لتثبيت تدفق الاتصال ومنع انتقال الشبكة لوضع الخمول'
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onToggleStabilizer}
                    className={`min-h-[44px] px-4 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer transition ${
                      isStabilizerOn
                        ? 'bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 border border-rose-500/30'
                        : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                    }`}
                  >
                    <Power className="w-4 h-4" />
                    <span>{isStabilizerOn ? 'إيقاف المثبّت' : 'تفعيل المثبّت'}</span>
                  </button>
                </div>

                {/* Before / After + P95 KPI Grid */}
                <div className="rounded-2xl bg-[#0B0F17] border border-white/10 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-400">نتائج القياس (10 حزم تحقق)</span>
                    {afterQuality && (
                      <span className={`text-xs font-bold ${afterQuality.colorClass}`}>
                        {afterQuality.label}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                    <div className="rounded-xl bg-[#131A26] p-3">
                      <div className="text-[11px] text-slate-400">البنق الحالي</div>
                      <div dir="ltr" className="text-base font-bold font-mono-num text-emerald-400 mt-1">
                        {report.optimizedBurst.avgMs} ms
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#131A26] p-3">
                      <div className="text-[11px] text-slate-400">أعلى قفزة (P95)</div>
                      <div dir="ltr" className="text-base font-bold font-mono-num text-white mt-1">
                        {report.p95PingMs} ms
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#131A26] p-3">
                      <div className="text-[11px] text-slate-400">التذبذب (Jitter)</div>
                      <div dir="ltr" className="text-base font-bold font-mono-num text-white mt-1">
                        {report.optimizedBurst.jitterMs} ms
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#131A26] p-3">
                      <div className="text-[11px] text-slate-400">فقدان الحزم</div>
                      <div dir="ltr" className="text-base font-bold font-mono-num text-white mt-1">
                        {report.optimizedBurst.lossPercent}%
                      </div>
                    </div>
                  </div>
                </div>

                {/* Multi-Edge Latency Matrix */}
                <div className="rounded-2xl bg-[#0B0F17] border border-white/10 p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                    <Activity className="w-4 h-4 text-orange-400" />
                    <span>زمن الاستجابة إلى خوادم الألعاب الإقليمية</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {report.edgeNodes.map((node) => (
                      <div
                        key={node.id}
                        className="rounded-xl bg-[#131A26] px-3.5 py-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">
                            {node.label}
                          </div>
                          <div dir="ltr" className="text-[11px] font-mono-num text-slate-400 text-right">
                            {node.region}
                          </div>
                        </div>
                        <span
                          dir="ltr"
                          className={`text-sm font-bold font-mono-num shrink-0 ${
                            node.latencyMs === null
                              ? 'text-rose-400'
                              : node.latencyMs <= 60
                              ? 'text-emerald-400'
                              : node.latencyMs <= 120
                              ? 'text-amber-400'
                              : 'text-rose-400'
                          }`}
                        >
                          {node.latencyMs !== null ? `${node.latencyMs} ms` : 'تعذر'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Real Bottleneck Diagnosis */}
                <div className="rounded-xl bg-[#0B0F17] border border-white/10 p-4 space-y-1">
                  <div className="flex items-center gap-2 text-sm font-bold text-white">
                    <AlertTriangle className="w-4 h-4 text-orange-400 shrink-0" />
                    <span>{report.bottleneckTitle}</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {report.bottleneckAdvice}
                  </p>
                </div>

                {/* System-Level DNS Installer (iOS Profile Download OR Android Private DNS) */}
                {report.fastestDns && (
                  <div className="rounded-2xl bg-[#0B0F17] border border-orange-500/30 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-orange-400">
                          تطبيق التحسين على مستوى نظام الهاتف بالكامل (فري فاير وجميع الألعاب)
                        </div>
                        <div className="text-sm font-bold text-white mt-0.5">
                          {report.fastestDns.provider.arabicName} —{' '}
                          <span dir="ltr" className="font-mono-num text-emerald-400">
                            {report.fastestDns.latencyMs} ms
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleCopyDns}
                        className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                        <span dir="ltr" className="font-mono-num">
                          {copied ? 'تم النسخ!' : report.fastestDns.provider.privateDnsHostname}
                        </span>
                      </button>

                      {telemetry.osName === 'iOS' ? (
                        <a
                          href={`/api/dns-profile.mobileconfig?provider=${encodeURIComponent(
                            fastestProviderId
                          )}`}
                          download={`turboplay-${fastestProviderId}-dns.mobileconfig`}
                          className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-1.5"
                        >
                          <Download className="w-4 h-4" />
                          <span>تنزيل ملف DNS للآيفون</span>
                        </a>
                      ) : (
                        <a
                          href={buildAndroidNetworkSettingsIntent()}
                          className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-1.5"
                        >
                          <span>فتح إعدادات DNS في أندرويد</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </>
            )
          )}
        </div>

        <div className="p-4 border-t border-white/8 bg-[#0F1521] flex items-center gap-2.5">
          <button
            type="button"
            disabled={isOptimizing}
            onClick={onRerunOptimize}
            className="flex-1 min-h-[48px] rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isOptimizing ? 'animate-spin' : ''}`} />
            <span>إعادة فحص وتحسين الشبكة</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] px-5 rounded-xl bg-white/8 hover:bg-white/15 text-white text-sm font-medium transition cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
