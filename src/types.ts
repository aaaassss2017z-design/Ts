export type TabKey = 'games' | 'network' | 'device' | 'lab';

export type GraphicsMode = 'smooth_60' | 'balanced_90' | 'ultra_120';

export interface GameOptimizationConfig {
  targetFps: GraphicsMode;
  prioritizeNetwork: boolean;
  clearCacheOnLaunch: boolean;
  keepScreenAwake: boolean;
  preferredDnsId: string;
}

export interface GameProfile {
  id: string;
  name: string;
  arabicName: string;
  category: string;
  packageName: string;
  deepLinkScheme?: string;
  accentColor: string;
  iconKey: string;
  artworkUrl?: string;
  isCustom?: boolean;
  addedAt: number;
  lastBoostedAt?: number;
  lastPingMs?: number;
  config: GameOptimizationConfig;
}

export interface CatalogGameTemplate {
  id: string;
  name: string;
  arabicName: string;
  category: string;
  packageName: string;
  deepLinkScheme?: string;
  accentColor: string;
  iconKey: string;
  artworkUrl: string;
  recommendedFps: GraphicsMode;
  notes: string;
}

export interface DeviceTelemetry {
  platform: string;
  osName: 'Android' | 'iOS' | 'Windows' | 'macOS' | 'Linux' | 'غير معروف';
  osVersion: string;
  deviceModel: string;
  browserName: string;
  cpuCores: number | null;
  ramGb: number | null;
  gpuRenderer: string;
  screenWidth: number;
  screenHeight: number;
  pixelRatio: number;
  measuredHz: number | null;
  batteryLevel: number | null;
  batteryCharging: boolean | null;
  storageUsedMb: number | null;
  storageQuotaMb: number | null;
  connectionType: string;
  effectiveType: string;
  downlinkMbps: number | null;
  estimatedRttMs: number | null;
  saveData: boolean;
  wakeLockSupported: boolean;
  isStandalone: boolean;
}

export interface PingSample {
  timestamp: number;
  latencyMs: number;
  ok: boolean;
}

export interface PingBurstResult {
  minMs: number;
  avgMs: number;
  maxMs: number;
  jitterMs: number;
  lossPercent: number;
  samples: PingSample[];
}

export interface BufferbloatResult {
  idlePingMs: number;
  idleJitterMs: number;
  downloadMbps: number;
  downloadLoadedPingMs: number;
  uploadMbps: number;
  uploadLoadedPingMs: number;
  pingSpikeMs: number;
  grade: 'A+' | 'A' | 'B' | 'C' | 'D';
  diagnosis: string;
  recommendation: string;
}

export interface DnsProvider {
  id: string;
  name: string;
  arabicName: string;
  primaryIp: string;
  secondaryIp: string;
  privateDnsHostname: string;
  dohEndpoint: string;
  description: string;
}

export interface DnsBenchmarkResult {
  provider: DnsProvider;
  latencyMs: number | null;
  status: 'ok' | 'timeout' | 'error';
}

export interface BoostStep {
  id: string;
  label: string;
  detail: string;
  status: 'pending' | 'running' | 'done' | 'warning';
}

export interface EdgeLatencyNode {
  id: string;
  label: string;
  region: string;
  latencyMs: number | null;
  ok: boolean;
}

export interface DeepNetOptimizationReport {
  baselineBurst: PingBurstResult;
  optimizedBurst: PingBurstResult;
  p95PingMs: number;
  edgeNodes: EdgeLatencyNode[];
  dnsResults: DnsBenchmarkResult[];
  fastestDns: DnsBenchmarkResult | null;
  clearedCaches: number;
  stabilizerActive: boolean;
  bottleneckTitle: string;
  bottleneckAdvice: string;
  improvementMs: number;
}
