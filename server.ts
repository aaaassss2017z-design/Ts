import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Pre-allocate deterministic 1.5 MB payload buffer for real download/bufferbloat measurements
const SPEED_PAYLOAD_BYTES = 1536 * 1024;
const speedPayloadBuffer = Buffer.allocUnsafe(SPEED_PAYLOAD_BYTES);
for (let i = 0; i < SPEED_PAYLOAD_BYTES; i += 4) {
  speedPayloadBuffer.writeUInt32BE((i * 2654435761) >>> 0, i);
}

const VALID_PACKAGE_REGEX = /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_]+)+$/;

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

async function startServer() {
  const app = express();

  app.disable('x-powered-by');

  // Real zero-cache latency probe endpoint
  app.get('/api/ping', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.json({ ok: true, serverTime: Date.now() });
  });

  // Real 1.5 MB binary payload for download bandwidth & Bufferbloat loaded-latency probe
  app.get('/api/speed-payload', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Length', String(SPEED_PAYLOAD_BYTES));
    res.send(speedPayloadBuffer);
  });

  // Real upload speed & upload-induced latency probe
  app.post(
    '/api/upload-probe',
    express.raw({ type: '*/*', limit: '3mb' }),
    (req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      const bytesReceived = Buffer.isBuffer(req.body) ? req.body.length : 0;
      res.json({ ok: true, bytesReceived, receivedAt: Date.now() });
    }
  );

  // Real persistent Server-Sent Events keep-alive stream to prevent cellular/Wi-Fi sleep transitions
  app.get('/api/keepalive-stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendBeat = () => {
      res.write(`data: ${JSON.stringify({ t: Date.now() })}\n\n`);
    };

    sendBeat();
    const interval = setInterval(sendBeat, 2000);

    req.on('close', () => {
      clearInterval(interval);
    });
  });

  // Real Apple iOS/macOS Encrypted DNS (.mobileconfig) profile generator
  app.get('/api/dns-profile.mobileconfig', (req, res) => {
    const providerId = typeof req.query.provider === 'string' ? req.query.provider : 'cloudflare';
    const profiles: Record<
      string,
      { name: string; dohUrl: string; addresses: string[]; uuid: string }
    > = {
      cloudflare: {
        name: 'TurboPlay Cloudflare 1.1.1.1 Gaming DNS',
        dohUrl: 'https://cloudflare-dns.com/dns-query',
        addresses: ['1.1.1.1', '1.0.0.1'],
        uuid: 'A1B2C3D4-1111-4000-8000-000000000001',
      },
      google: {
        name: 'TurboPlay Google 8.8.8.8 Gaming DNS',
        dohUrl: 'https://dns.google/dns-query',
        addresses: ['8.8.8.8', '8.8.4.4'],
        uuid: 'A1B2C3D4-2222-4000-8000-000000000002',
      },
      adguard: {
        name: 'TurboPlay AdGuard Gaming DNS',
        dohUrl: 'https://dns.adguard-dns.com/dns-query',
        addresses: ['94.140.14.14', '94.140.15.15'],
        uuid: 'A1B2C3D4-3333-4000-8000-000000000003',
      },
      quad9: {
        name: 'TurboPlay Quad9 Gaming DNS',
        dohUrl: 'https://dns.quad9.net/dns-query',
        addresses: ['9.9.9.9', '149.112.112.112'],
        uuid: 'A1B2C3D4-4444-4000-8000-000000000004',
      },
    };

    const selected = profiles[providerId] || profiles.cloudflare;
    const addrXml = selected.addresses.map((ip) => `          <string>${ip}</string>`).join('\n');

    const mobileConfig = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>DNSSettings</key>
      <dict>
        <key>DNSProtocol</key>
        <string>HTTPS</string>
        <key>ServerAddresses</key>
        <array>
${addrXml}
        </array>
        <key>ServerURL</key>
        <string>${selected.dohUrl}</string>
      </dict>
      <key>PayloadDescription</key>
      <string>Encrypted DNS-over-HTTPS profile configured by TurboPlay for lower DNS lookup latency.</string>
      <key>PayloadDisplayName</key>
      <string>${selected.name}</string>
      <key>PayloadIdentifier</key>
      <string>com.turboplay.dns.${providerId}</string>
      <key>PayloadType</key>
      <string>com.apple.dnsSettings.managed</string>
      <key>PayloadUUID</key>
      <string>${selected.uuid}</string>
      <key>PayloadVersion</key>
      <integer>1</integer>
    </dict>
  </array>
  <key>PayloadDisplayName</key>
  <string>${selected.name}</string>
  <key>PayloadIdentifier</key>
  <string>com.turboplay.profile.${providerId}</string>
  <key>PayloadRemovalDisallowed</key>
  <false/>
  <key>PayloadType</key>
  <string>Configuration</string>
  <key>PayloadUUID</key>
  <string>F9E8D7C6-0000-4000-8000-${selected.uuid.slice(-12)}</string>
  <key>PayloadVersion</key>
  <integer>1</integer>
</dict>
</plist>`;

    res.setHeader('Content-Type', 'application/x-apple-aspen-config');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="turboplay-${providerId}-dns.mobileconfig"`
    );
    res.send(mobileConfig);
  });

  // Real Google Play Store app metadata lookup by package ID (strictly allowlisted host)
  app.get('/api/app-lookup', async (req, res) => {
    const rawPkg = typeof req.query.pkg === 'string' ? req.query.pkg.trim() : '';
    if (!VALID_PACKAGE_REGEX.test(rawPkg)) {
      res.status(400).json({ error: 'صيغة معرّف الحزمة غير صالحة (مثال: com.dts.freefireth)' });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);

    try {
      const playUrl = `https://play.google.com/store/apps/details?id=${encodeURIComponent(rawPkg)}&hl=ar&gl=EG`;
      const response = await fetch(playUrl, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
          Accept: 'text/html',
        },
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!response.ok) {
        res.status(404).json({ error: 'لم يتم العثور على التطبيق في متجر Google Play' });
        return;
      }

      const html = await response.text();
      const titleMatch =
        html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i) ||
        html.match(/<title>([^<]+)<\/title>/i);
      const imageMatch = html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i);

      const rawTitle = titleMatch ? decodeHtmlEntities(titleMatch[1]) : rawPkg;
      const cleanTitle = rawTitle
        .replace(/\s*[-–|]\s*(التطبيقات على Google Play|Apps on Google Play).*$/i, '')
        .trim();

      res.json({
        packageName: rawPkg,
        title: cleanTitle || rawPkg,
        iconUrl: imageMatch ? imageMatch[1] : null,
        playStoreUrl: `https://play.google.com/store/apps/details?id=${encodeURIComponent(rawPkg)}`,
      });
    } catch {
      clearTimeout(timer);
      res.status(502).json({ error: 'تعذر جلب بيانات التطبيق حالياً، يمكنك إضافته يدوياً' });
    }
  });

  // Serve downloadable ZIP archive of the complete Android Studio / GitHub Actions project
  app.get('/api/android-project.zip', (_req, res) => {
    const publicZip = path.resolve(__dirname, 'public', 'ts-net-android-project.zip');
    const distZip = path.resolve(__dirname, 'dist', 'ts-net-android-project.zip');
    const zipPath = fs.existsSync(publicZip) ? publicZip : distZip;

    if (!fs.existsSync(zipPath)) {
      res.status(404).json({ error: 'Android project archive not found.' });
      return;
    }

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="ts-net-android-project.zip"');
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(zipPath);
  });

  app.get('/api/android-files', (_req, res) => {
    const publicJson = path.resolve(__dirname, 'public', 'android-files.json');
    const distJson = path.resolve(__dirname, 'dist', 'android-files.json');
    const jsonPath = fs.existsSync(publicJson) ? publicJson : distJson;

    if (!fs.existsSync(jsonPath)) {
      res.status(404).json({ error: 'Android files manifest not found.' });
      return;
    }

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(jsonPath);
  });

  const httpServer = http.createServer(app);

  if (!isProduction) {
    process.env.DISABLE_HMR = 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });

    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) {
          next();
          return;
        }
        const patched = result.code
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket disabled */'
          )
          .replace(
            'else throw new SendBeforeConnectError("send was called before connect");',
            'else return;'
          )
          .replace(
            'else throw new SendBeforeConnectError("invoke was called before connect");',
            'else return;'
          );
        res.setHeader('Content-Type', 'application/javascript');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(patched);
      } catch {
        next();
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { maxAge: '1d' }));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`TurboPlay server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
