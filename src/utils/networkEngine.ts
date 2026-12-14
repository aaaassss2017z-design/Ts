import { DNS_PROVIDERS } from '../data/gameCatalog';
import {
  BufferbloatResult,
  DnsBenchmarkResult,
  EdgeLatencyNode,
  GameProfile,
  PingBurstResult,
  PingSample,
} from '../types';

export function calculateP95(samples: PingSample[]): number {
  const valid = samples
    .filter((s) => s.ok)
    .map((s) => s.latencyMs)
    .sort((a, b) => a - b);
  if (valid.length === 0) return 0;
  const idx = Math.min(valid.length - 1, Math.floor(valid.length * 0.95));
  return valid[idx];
}

export async function measureMultiEdgeLatency(): Promise<EdgeLatencyNode[]> {
  const targets = [
    {
      id: 'direct',
      label: 'خادم التطبيق المباشر',
      region: 'Direct RTT',
      url: '/api/ping',
    },
    {
      id: 'cf-mena',
      label: 'شبكة Cloudflare الإقليمية',
      region: 'MENA / EU Edge',
      url: 'https://cloudflare-dns.com/dns-query?name=ff.garena.com&type=A',
    },
    {
      id: 'google-anycast',
      label: 'بوابة Google Anycast',
      region: 'Global Anycast',
      url: 'https://dns.google/resolve?name=ff.garena.com&type=A',
    },
    {
      id: 'garena-ff',
      label: 'خوادم خدمات Free Fire',
      region: 'Garena Edge',
      url: 'https://ff.garena.com/favicon.ico',
    },
  ];

  // Warm-up + measure concurrently for speed and accuracy
  const results = await Promise.all(
    targets.map(async (t) => {
      await timedFetch(t.url, 2200);
      const p1 = await timedFetch(t.url, 2800);
      const p2 = await timedFetch(t.url, 2800);
      const valid = [p1, p2].filter((x) => x.ok).map((x) => x.ms);
      return {
        id: t.id,
        label: t.label,
        region: t.region,
        latencyMs: valid.length > 0 ? Math.min(...valid) : null,
        ok: valid.length > 0,
      };
    })
  );

  return results;
}

async function timedFetch(url: string, timeoutMs = 3500): Promise<{ ms: number; ok: boolean }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  const isSameOrigin = url.startsWith('/');
  const separator = url.includes('?') ? '&' : '?';
  const cacheBustUrl = `${url}${separator}_t=${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const start = performance.now();
  try {
    const res = await fetch(cacheBustUrl, {
      method: 'GET',
      mode: isSameOrigin ? 'same-origin' : 'no-cors',
      cache: 'no-store',
      signal: controller.signal,
    });
    const elapsed = Math.round(performance.now() - start);
    window.clearTimeout(timer);
    if (isSameOrigin && !res.ok) {
      return { ms: Math.max(1, elapsed), ok: false };
    }
    return { ms: Math.max(1, elapsed), ok: true };
  } catch {
    window.clearTimeout(timer);
    const elapsed = Math.round(performance.now() - start);
    return { ms: elapsed, ok: false };
  }
}

export async function measureSinglePing(url: string): Promise<PingSample> {
  const res = await timedFetch(url, 3000);
  return {
    timestamp: Date.now(),
    latencyMs: res.ms,
    ok: res.ok,
  };
}

export async function measureRealPingBurst(
  url: string,
  sampleCount = 5
): Promise<PingBurstResult> {
  await timedFetch(url, 2500);

  const samples: PingSample[] = [];
  for (let i = 0; i < sampleCount; i++) {
    const sample = await measureSinglePing(url);
    samples.push(sample);
    if (i < sampleCount - 1) {
      await new Promise((r) => setTimeout(r, 110));
    }
  }

  const valid = samples.filter((s) => s.ok).map((s) => s.latencyMs);
  if (valid.length === 0) {
    return {
      minMs: 0,
      avgMs: 0,
      maxMs: 0,
      jitterMs: 0,
      lossPercent: 100,
      samples,
    };
  }

  const minMs = Math.min(...valid);
  const maxMs = Math.max(...valid);
  const avgMs = Math.round(valid.reduce((acc, v) => acc + v, 0) / valid.length);

  let jitterTotal = 0;
  for (let i = 1; i < valid.length; i++) {
    jitterTotal += Math.abs(valid[i] - valid[i - 1]);
  }
  const jitterMs = valid.length > 1 ? Math.round(jitterTotal / (valid.length - 1)) : 0;
  const lossPercent = Math.round(((sampleCount - valid.length) / sampleCount) * 100);

  return {
    minMs,
    avgMs,
    maxMs,
    jitterMs,
    lossPercent,
    samples,
  };
}

export async function runBufferbloatAndSpeedTest(
  onPhase?: (phase: string) => void
): Promise<BufferbloatResult> {
  onPhase?.('قياس البنق أثناء سكون الشبكة...');
  const idleBurst = await measureRealPingBurst('/api/ping', 5);
  const idlePingMs = idleBurst.avgMs || 1;
  const idleJitterMs = idleBurst.jitterMs;

  // Phase 2: Download 2x 1.5MB payloads while measuring loaded ping
  onPhase?.('قياس سرعة التحميل وتأثير الضغط على البنق...');
  const dlPings: number[] = [];
  let dlStop = false;
  const dlPingLoop = (async () => {
    while (!dlStop) {
      const p = await timedFetch('/api/ping', 3000);
      if (p.ok) dlPings.push(p.ms);
      await new Promise((r) => setTimeout(r, 120));
    }
  })();

  const dlStart = performance.now();
  let dlBytes = 0;
  try {
    for (let i = 0; i < 2; i++) {
      const res = await fetch(`/api/speed-payload?_t=${Date.now()}_${i}`, {
        cache: 'no-store',
      });
      const buf = await res.arrayBuffer();
      dlBytes += buf.byteLength;
    }
  } finally {
    dlStop = true;
    await dlPingLoop;
  }
  const dlSec = Math.max(0.05, (performance.now() - dlStart) / 1000);
  const downloadMbps = Number((((dlBytes * 8) / dlSec) / 1_000_000).toFixed(1));
  const downloadLoadedPingMs =
    dlPings.length > 0
      ? Math.round(dlPings.reduce((a, b) => a + b, 0) / dlPings.length)
      : idlePingMs;

  // Phase 3: Upload 512KB payload while measuring loaded ping
  onPhase?.('قياس سرعة الرفع وثبات البث أثناء اللعب...');
  const ulPings: number[] = [];
  let ulStop = false;
  const ulPingLoop = (async () => {
    while (!ulStop) {
      const p = await timedFetch('/api/ping', 3000);
      if (p.ok) ulPings.push(p.ms);
      await new Promise((r) => setTimeout(r, 120));
    }
  })();

  const uploadChunk = new Uint8Array(512 * 1024);
  for (let i = 0; i < uploadChunk.length; i += 64) {
    uploadChunk[i] = i & 255;
  }
  const ulStart = performance.now();
  let ulBytes = 0;
  try {
    for (let i = 0; i < 2; i++) {
      const res = await fetch(`/api/upload-probe?_t=${Date.now()}_${i}`, {
        method: 'POST',
        body: uploadChunk,
        headers: { 'Content-Type': 'application/octet-stream' },
      });
      if (res.ok) ulBytes += uploadChunk.byteLength;
    }
  } finally {
    ulStop = true;
    await ulPingLoop;
  }
  const ulSec = Math.max(0.05, (performance.now() - ulStart) / 1000);
  const uploadMbps = Number((((ulBytes * 8) / ulSec) / 1_000_000).toFixed(1));
  const uploadLoadedPingMs =
    ulPings.length > 0
      ? Math.round(ulPings.reduce((a, b) => a + b, 0) / ulPings.length)
      : idlePingMs;

  const maxLoaded = Math.max(downloadLoadedPingMs, uploadLoadedPingMs);
  const pingSpikeMs = Math.max(0, maxLoaded - idlePingMs);

  let grade: BufferbloatResult['grade'] = 'A+';
  let diagnosis = 'استقرار ممتاز — خط الإنترنت يحافظ على البنق حتى مع التحميل والرفع.';
  let recommendation =
    'شبكتك مثالية للمباريات التنافسية. استخدم Private DNS الأسرع فقط لتقليل تأخير بدء الاتصال.';

  if (pingSpikeMs > 120) {
    grade = 'D';
    diagnosis = `ارتفاع شديد في البنق تحت الضغط (+${pingSpikeMs} ms) — أي تحميل على نفس الشبكة يسبب لاج فوري.`;
    recommendation =
      'الحل الحقيقي: العب على بيانات الهاتف 4G/5G أو أغلق التحميلات من باقي الأجهزة أو فعّل QoS/SQM في الراوتر.';
  } else if (pingSpikeMs > 60) {
    grade = 'C';
    diagnosis = `تأثر ملحوظ في البنق أثناء الضغط (+${pingSpikeMs} ms) — قد يحدث تقطيع إذا شاركك أحد الواي فاي.`;
    recommendation =
      'يُنصح بالاقتراب من الراوتر على تردد 5GHz وإغلاق المزامنة التلقائية في الخلفية.';
  } else if (pingSpikeMs > 25) {
    grade = 'B';
    diagnosis = `ثبات جيد مع ارتفاع بسيط (+${pingSpikeMs} ms) أثناء ضغط الشبكة الكامل.`;
    recommendation =
      'مناسب جداً لفري فاير؛ تأكد فقط من إيقاف التحديثات التلقائية لمتجر بلاي أثناء اللعب.';
  } else if (pingSpikeMs > 8) {
    grade = 'A';
    diagnosis = `استقرار عالٍ جداً (+${pingSpikeMs} ms فقط تحت الضغط الكامل).`;
  }

  return {
    idlePingMs,
    idleJitterMs,
    downloadMbps,
    downloadLoadedPingMs,
    uploadMbps,
    uploadLoadedPingMs,
    pingSpikeMs,
    grade,
    diagnosis,
    recommendation,
  };
}

export async function benchmarkDnsServers(): Promise<DnsBenchmarkResult[]> {
  const results: DnsBenchmarkResult[] = [];

  for (const provider of DNS_PROVIDERS) {
    await timedFetch(provider.dohEndpoint, 2500);
    const probe1 = await timedFetch(provider.dohEndpoint, 2800);
    const probe2 = await timedFetch(provider.dohEndpoint, 2800);

    const validTimes = [probe1, probe2].filter((p) => p.ok).map((p) => p.ms);
    if (validTimes.length > 0) {
      const bestMs = Math.round(validTimes.reduce((a, b) => a + b, 0) / validTimes.length);
      results.push({
        provider,
        latencyMs: bestMs,
        status: 'ok',
      });
    } else {
      results.push({
        provider,
        latencyMs: null,
        status: 'timeout',
      });
    }
  }

  return results.sort((a, b) => {
    if (a.latencyMs === null && b.latencyMs === null) return 0;
    if (a.latencyMs === null) return 1;
    if (b.latencyMs === null) return -1;
    return a.latencyMs - b.latencyMs;
  });
}

export function extractPackageIdFromInput(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Check if Play Store URL
  const idParamMatch = trimmed.match(/[?&]id=([a-zA-Z][a-zA-Z0-9_]*(?:\.[a-zA-Z0-9_]+)+)/);
  if (idParamMatch) {
    return idParamMatch[1];
  }

  // Check if direct package ID
  if (/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_]+)+$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

export async function lookupPlayStoreApp(packageId: string): Promise<{
  packageName: string;
  title: string;
  iconUrl: string | null;
}> {
  const res = await fetch(`/api/app-lookup?pkg=${encodeURIComponent(packageId)}`);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'تعذر جلب بيانات التطبيق');
  }
  return data;
}

export async function clearAppRuntimeCaches(): Promise<number> {
  let clearedCount = 0;
  if ('caches' in window) {
    try {
      const keys = await caches.keys();
      for (const key of keys) {
        if (!key.includes('workbox-precache')) {
          await caches.delete(key);
          clearedCount += 1;
        }
      }
    } catch {
      // Ignore cache access errors
    }
  }
  return clearedCount;
}

export function injectNetworkPreconnect(urls: string[]): void {
  for (const url of urls) {
    try {
      const origin = new URL(url, window.location.origin).origin;
      if (!document.querySelector(`link[rel="preconnect"][href="${origin}"]`)) {
        const link = document.createElement('link');
        link.rel = 'preconnect';
        link.href = origin;
        link.crossOrigin = 'anonymous';
        document.head.appendChild(link);
      }
    } catch {
      // Ignore invalid URLs
    }
  }
}

export function buildAndroidLaunchUrl(game: GameProfile): string {
  if (game.packageName && game.packageName.trim().length > 0) {
    const pkg = game.packageName.trim();
    const fallback = encodeURIComponent(`https://play.google.com/store/apps/details?id=${pkg}`);
    return `intent://#Intent;package=${pkg};action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;S.browser_fallback_url=${fallback};end`;
  }
  if (game.deepLinkScheme) {
    return game.deepLinkScheme;
  }
  return '';
}

export function buildAndroidNetworkSettingsIntent(): string {
  return 'intent:#Intent;action=android.settings.WIRELESS_SETTINGS;end';
}

export function getPingQuality(ms: number): {
  label: string;
  colorClass: string;
  dotClass: string;
} {
  if (ms <= 0) {
    return {
      label: 'غير متاح',
      colorClass: 'text-slate-400',
      dotClass: 'bg-slate-500',
    };
  }
  if (ms <= 55) {
    return {
      label: 'ممتاز للعب',
      colorClass: 'text-emerald-400',
      dotClass: 'bg-emerald-400',
    };
  }
  if (ms <= 110) {
    return {
      label: 'جيد ومستقر',
      colorClass: 'text-amber-400',
      dotClass: 'bg-amber-400',
    };
  }
  return {
    label: 'بنق مرتفع',
    colorClass: 'text-rose-400',
    dotClass: 'bg-rose-400',
  };
}
