import { useCallback, useEffect, useRef, useState } from 'react';
import { DNS_PROVIDERS } from '../data/gameCatalog';
import { DeepNetOptimizationReport, DeviceTelemetry } from '../types';
import {
  benchmarkDnsServers,
  calculateP95,
  clearAppRuntimeCaches,
  injectNetworkPreconnect,
  measureMultiEdgeLatency,
  measureRealPingBurst,
  measureSinglePing,
} from '../utils/networkEngine';

export function useActiveNetStabilizer(telemetry: DeviceTelemetry) {
  const [isStabilizerOn, setIsStabilizerOn] = useState(false);
  const [livePingMs, setLivePingMs] = useState<number | null>(null);
  const [heartbeatCount, setHeartbeatCount] = useState(0);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [optimizeStage, setOptimizeStage] = useState('');
  const [lastReport, setLastReport] = useState<DeepNetOptimizationReport | null>(null);

  const eventSourceRef = useRef<EventSource | null>(null);
  const pingIntervalRef = useRef<number | null>(null);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

  const stopStabilizer = useCallback(() => {
    setIsStabilizerOn(false);
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    if (pingIntervalRef.current) {
      window.clearInterval(pingIntervalRef.current);
      pingIntervalRef.current = null;
    }
    wakeLockRef.current?.release().catch(() => {});
    wakeLockRef.current = null;
  }, []);

  const startStabilizer = useCallback(async () => {
    stopStabilizer();
    setIsStabilizerOn(true);
    setHeartbeatCount(0);

    // 1. Open real persistent SSE keep-alive stream to prevent cellular/Wi-Fi sleep transitions
    try {
      const es = new EventSource('/api/keepalive-stream');
      es.onmessage = () => {
        setHeartbeatCount((c) => c + 1);
      };
      es.onerror = () => {
        // Browser automatically retries SSE connections
      };
      eventSourceRef.current = es;
    } catch {
      // EventSource unsupported fallback
    }

    // 2. Request Screen WakeLock if available
    if ('wakeLock' in navigator) {
      try {
        const wl = await (
          navigator as unknown as {
            wakeLock: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
          }
        ).wakeLock.request('screen');
        wakeLockRef.current = wl;
      } catch {
        // Ignore WakeLock policy refusal
      }
    }

    // 3. Measure live RTT periodically while stabilizer is active
    const tick = async () => {
      const sample = await measureSinglePing('/api/ping');
      if (sample.ok) {
        setLivePingMs(sample.latencyMs);
      }
    };
    tick();
    pingIntervalRef.current = window.setInterval(tick, 2000);
  }, [stopStabilizer]);

  const runDeepOptimization = useCallback(async (): Promise<DeepNetOptimizationReport> => {
    setIsOptimizing(true);
    try {
      setOptimizeStage('1/4 — قياس خط الأساس للبنق وتذبذب الإشارة...');
      const baselineBurst = await measureRealPingBurst('/api/ping', 6);

      setOptimizeStage('2/4 — تصفية الكاش وتنشيط المسارات المسبقة للخوادم...');
      const clearedCaches = await clearAppRuntimeCaches();
      injectNetworkPreconnect([
        ...DNS_PROVIDERS.map((d) => d.dohEndpoint),
        'https://ff.garena.com',
        'https://cloudflare-dns.com',
        'https://dns.google',
      ]);

      // Start persistent keep-alive stabilizer automatically
      await startStabilizer();

      setOptimizeStage('3/4 — فحص أسرع خادم DNS وخوادم الألعاب الإقليمية...');
      const [edgeNodes, dnsResults] = await Promise.all([
        measureMultiEdgeLatency(),
        benchmarkDnsServers(),
      ]);

      const fastestDns =
        dnsResults.find((d) => d.status === 'ok' && d.latencyMs !== null) || null;

      setOptimizeStage('4/4 — التحقق السريع بـ 10 حزم متتالية (P95 & Packet Loss)...');
      const optimizedBurst = await measureRealPingBurst('/api/ping', 10);
      const p95PingMs = calculateP95(optimizedBurst.samples);

      const improvementMs = Math.max(
        0,
        baselineBurst.avgMs - optimizedBurst.avgMs
      );

      // Diagnose real bottleneck
      let bottleneckTitle = 'الشبكة مستقرة ومهيأة للعب التنافسي';
      let bottleneckAdvice = fastestDns
        ? `أسرع DNS لشبكتك هو ${fastestDns.provider.arabicName} (${fastestDns.latencyMs} ms). ثبّته في إعدادات النظام للحصول على أسرع توجيه داخل فري فاير.`
        : 'تم تفعيل تثبيت الاتصال النشط لتقليل خمول الشبكة.';

      if (optimizedBurst.lossPercent > 0) {
        bottleneckTitle = `تحذير: فقدان حزم بنسبة ${optimizedBurst.lossPercent}%`;
        bottleneckAdvice =
          'فقدان الحزم يسبب تجمّد اللاعبين وظهور علامة 999+. اقترب من راوتر 5GHz أو حوّل مؤقتاً إلى بيانات الهاتف 4G.';
      } else if (telemetry.saveData) {
        bottleneckTitle = 'تنبيه: وضع توفير البيانات (Data Saver) مفعّل';
        bottleneckAdvice =
          'هاتفك يقيد تدفق البيانات في الخلفية ويؤخر الحزم. أوقف «توفير البيانات» من إعدادات الشبكة قبل فتح اللعبة.';
      } else if (optimizedBurst.jitterMs > 25 || p95PingMs - optimizedBurst.avgMs > 40) {
        bottleneckTitle = `تذبذب مرتفع في الإشارة (Jitter ${optimizedBurst.jitterMs} ms · P95 ${p95PingMs} ms)`;
        bottleneckAdvice =
          'الخط يعاني من قفزات بنق غير مستقرة (غالباً بسبب أجهزة أخرى تحمل على نفس الواي فاي أو ضعف إشارة 2.4GHz).';
      } else if (fastestDns && fastestDns.latencyMs && fastestDns.latencyMs > 85) {
        bottleneckTitle = 'استجابة DNS من مزود الخدمة بطيئة نسبياً';
        bottleneckAdvice = `استبدل DNS الراوتر/الهاتف التلقائي بعنوان ${fastestDns.provider.privateDnsHostname} لتقليل تأخير بدء الاتصال.`;
      }

      const report: DeepNetOptimizationReport = {
        baselineBurst,
        optimizedBurst,
        p95PingMs,
        edgeNodes,
        dnsResults,
        fastestDns,
        clearedCaches,
        stabilizerActive: true,
        bottleneckTitle,
        bottleneckAdvice,
        improvementMs,
      };

      setLastReport(report);
      if (optimizedBurst.avgMs > 0) {
        setLivePingMs(optimizedBurst.avgMs);
      }
      return report;
    } finally {
      setIsOptimizing(false);
      setOptimizeStage('');
    }
  }, [startStabilizer, telemetry.saveData]);

  useEffect(() => {
    return () => {
      stopStabilizer();
    };
  }, [stopStabilizer]);

  return {
    isStabilizerOn,
    livePingMs,
    heartbeatCount,
    isOptimizing,
    optimizeStage,
    lastReport,
    startStabilizer,
    stopStabilizer,
    runDeepOptimization,
  };
}
