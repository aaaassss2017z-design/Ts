import { useCallback, useEffect, useState } from 'react';
import { DeviceTelemetry } from '../types';

interface NetworkInformationLike extends EventTarget {
  type?: string;
  effectiveType?: string;
  downlink?: number;
  rtt?: number;
  saveData?: boolean;
}

interface BatteryManagerLike extends EventTarget {
  level: number;
  charging: boolean;
}

interface NavigatorExtended extends Navigator {
  deviceMemory?: number;
  connection?: NetworkInformationLike;
  mozConnection?: NetworkInformationLike;
  webkitConnection?: NetworkInformationLike;
  getBattery?: () => Promise<BatteryManagerLike>;
  userAgentData?: {
    platform?: string;
    brands?: Array<{ brand: string; version: string }>;
    getHighEntropyValues?: (hints: string[]) => Promise<{
      model?: string;
      platform?: string;
      platformVersion?: string;
    }>;
  };
}

function parseUserAgentBasic(ua: string): {
  osName: DeviceTelemetry['osName'];
  osVersion: string;
  deviceModel: string;
  browserName: string;
} {
  let osName: DeviceTelemetry['osName'] = 'غير معروف';
  let osVersion = '';
  let deviceModel = 'جهاز غير محدد';
  let browserName = 'متصفح الويب';

  if (/android/i.test(ua)) {
    osName = 'Android';
    const verMatch = ua.match(/Android\s+([0-9.]+)/i);
    osVersion = verMatch ? verMatch[1] : '';
    const modelMatch = ua.match(/Android[^;]*;\s*([^)]+?)\s*(?:Build\/|\))/i);
    if (modelMatch && modelMatch[1] && !/wv|linux|u;|mobile/i.test(modelMatch[1].trim())) {
      deviceModel = modelMatch[1].trim();
    } else {
      deviceModel = 'هاتف أندرويد';
    }
  } else if (/iphone|ipad|ipod/i.test(ua)) {
    osName = 'iOS';
    const verMatch = ua.match(/OS\s+([0-9_]+)/i);
    osVersion = verMatch ? verMatch[1].replace(/_/g, '.') : '';
    deviceModel = /ipad/i.test(ua) ? 'iPad' : 'iPhone';
  } else if (/windows/i.test(ua)) {
    osName = 'Windows';
    deviceModel = 'جهاز كمبيوتر (Windows)';
  } else if (/mac os x|macintosh/i.test(ua)) {
    osName = 'macOS';
    deviceModel = 'Mac';
  } else if (/linux/i.test(ua)) {
    osName = 'Linux';
    deviceModel = 'جهاز Linux';
  }

  if (/edg/i.test(ua)) browserName = 'Microsoft Edge';
  else if (/opr|opera/i.test(ua)) browserName = 'Opera';
  else if (/samsungbrowser/i.test(ua)) browserName = 'Samsung Internet';
  else if (/chrome|crios/i.test(ua)) browserName = 'Google Chrome';
  else if (/firefox|fxios/i.test(ua)) browserName = 'Firefox';
  else if (/safari/i.test(ua)) browserName = 'Safari';

  return { osName, osVersion, deviceModel, browserName };
}

function detectWebGLRenderer(): string {
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl') ||
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);
    if (!gl) return 'غير متاح';
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (debugInfo) {
      const renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
      if (typeof renderer === 'string' && renderer.length > 0) {
        return renderer.replace(/ANGLE \((.+)\)/, '$1').trim();
      }
    }
    const fallback = gl.getParameter(gl.RENDERER);
    return typeof fallback === 'string' ? fallback : 'معالج رسوميات قياسي';
  } catch {
    return 'غير متاح';
  }
}

export function measureRefreshRate(): Promise<number> {
  return new Promise((resolve) => {
    let frames = 0;
    let startTime = 0;
    const step = (ts: number) => {
      if (startTime === 0) {
        startTime = ts;
      } else {
        frames += 1;
      }
      const elapsed = ts - startTime;
      if (elapsed >= 650) {
        const rawHz = (frames / elapsed) * 1000;
        const standardRates = [60, 90, 120, 144, 165, 240];
        const closest = standardRates.reduce((prev, curr) =>
          Math.abs(curr - rawHz) < Math.abs(prev - rawHz) ? curr : prev
        );
        resolve(Math.abs(closest - rawHz) <= 6 ? closest : Math.round(rawHz));
        return;
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

export function useDeviceTelemetry() {
  const [telemetry, setTelemetry] = useState<DeviceTelemetry>(() => {
    const nav = navigator as NavigatorExtended;
    const basic = parseUserAgentBasic(navigator.userAgent);
    const conn = nav.connection || nav.mozConnection || nav.webkitConnection;
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;

    return {
      platform: navigator.platform || basic.osName,
      osName: basic.osName,
      osVersion: basic.osVersion,
      deviceModel: basic.deviceModel,
      browserName: basic.browserName,
      cpuCores: typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : null,
      ramGb: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null,
      gpuRenderer: detectWebGLRenderer(),
      screenWidth: window.screen.width,
      screenHeight: window.screen.height,
      pixelRatio: window.devicePixelRatio || 1,
      measuredHz: null,
      batteryLevel: null,
      batteryCharging: null,
      storageUsedMb: null,
      storageQuotaMb: null,
      connectionType: conn?.type || 'غير محدد',
      effectiveType: conn?.effectiveType || 'غير معروف',
      downlinkMbps: typeof conn?.downlink === 'number' ? conn.downlink : null,
      estimatedRttMs: typeof conn?.rtt === 'number' ? conn.rtt : null,
      saveData: Boolean(conn?.saveData),
      wakeLockSupported: 'wakeLock' in navigator,
      isStandalone,
    };
  });

  const refreshDiagnostics = useCallback(async () => {
    const nav = navigator as NavigatorExtended;
    const conn = nav.connection || nav.mozConnection || nav.webkitConnection;

    const updates: Partial<DeviceTelemetry> = {
      connectionType: conn?.type || 'غير محدد',
      effectiveType: conn?.effectiveType || 'غير معروف',
      downlinkMbps: typeof conn?.downlink === 'number' ? conn.downlink : null,
      estimatedRttMs: typeof conn?.rtt === 'number' ? conn.rtt : null,
      saveData: Boolean(conn?.saveData),
    };

    if (nav.userAgentData?.getHighEntropyValues) {
      try {
        const high = await nav.userAgentData.getHighEntropyValues(['model', 'platformVersion']);
        if (high.model && high.model.trim().length > 0) {
          updates.deviceModel = high.model.trim();
        }
        if (high.platformVersion && high.platformVersion.trim().length > 0) {
          updates.osVersion = high.platformVersion.split('.')[0];
        }
      } catch {
        // Ignore browser refusal
      }
    }

    if (nav.getBattery) {
      try {
        const battery = await nav.getBattery();
        updates.batteryLevel = Math.round(battery.level * 100);
        updates.batteryCharging = battery.charging;
      } catch {
        // Battery API unavailable
      }
    }

    if (navigator.storage?.estimate) {
      try {
        const est = await navigator.storage.estimate();
        if (typeof est.usage === 'number' && typeof est.quota === 'number') {
          updates.storageUsedMb = Math.round(est.usage / (1024 * 1024));
          updates.storageQuotaMb = Math.round(est.quota / (1024 * 1024));
        }
      } catch {
        // Storage estimate unavailable
      }
    }

    try {
      const hz = await measureRefreshRate();
      updates.measuredHz = hz;
    } catch {
      // Ignore RAF failure
    }

    setTelemetry((prev) => ({ ...prev, ...updates }));
  }, []);

  useEffect(() => {
    refreshDiagnostics();

    const nav = navigator as NavigatorExtended;
    const conn = nav.connection || nav.mozConnection || nav.webkitConnection;
    const onConnChange = () => {
      setTelemetry((prev) => ({
        ...prev,
        connectionType: conn?.type || 'غير محدد',
        effectiveType: conn?.effectiveType || 'غير معروف',
        downlinkMbps: typeof conn?.downlink === 'number' ? conn.downlink : null,
        estimatedRttMs: typeof conn?.rtt === 'number' ? conn.rtt : null,
        saveData: Boolean(conn?.saveData),
      }));
    };

    conn?.addEventListener?.('change', onConnChange);
    return () => {
      conn?.removeEventListener?.('change', onConnChange);
    };
  }, [refreshDiagnostics]);

  return { telemetry, refreshDiagnostics };
}
