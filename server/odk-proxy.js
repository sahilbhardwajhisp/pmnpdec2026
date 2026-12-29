import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');

// Dev-server stand-in for proxy.js's `/proxy` ODK route. When the app is run
// with `npm run dev` it is served by Vite on :5173 and fetches ODK data from
// the SAME origin (CONFIG.PROXY_SERVER is empty), so Vite must answer
// `GET /proxy?path=...` itself. Without this, Vite resolves `/proxy` to the
// repo-root `proxy.js` source file and hands it back as a JS module, which the
// client then chokes on with `res.json()` ("import htt... is not valid JSON").
// This handler does exactly what proxy.js does: forward to ODK Central with
// Basic auth. Config (creds, target domain) is read from the repo .env so the
// two servers stay in lockstep.

function loadEnv() {
  const envPath = path.join(ROOT, '.env');
  const env = {};
  if (fs.existsSync(envPath)) {
    fs.readFileSync(envPath, 'utf8')
      .split('\n')
      .forEach((line) => {
        const [key, ...vals] = line.split('=');
        if (key && vals.length > 0) env[key.trim()] = vals.join('=').trim();
      });
  }
  return env;
}

function targetDomain(env) {
  const apiUrl = env.VITE_API_BASE_URL || process.env.VITE_API_BASE_URL;
  return apiUrl ? new URL(apiUrl).hostname : 'pmnplana-training.com';
}

export function serveOdkProxy(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const targetPath = url.searchParams.get('path');
  if (!targetPath) {
    res.writeHead(400);
    res.end('Missing path parameter');
    return;
  }

  const env = { ...loadEnv(), ...process.env };
  const username = env.ODK_USERNAME || env.VITE_ODK_USERNAME || '';
  const password = env.ODK_PASSWORD || env.VITE_ODK_PASSWORD || '';
  const targetUrl = `https://${targetDomain(env)}/${targetPath}`;
  const auth = Buffer.from(`${username}:${password}`).toString('base64');

  console.log(`[dev /proxy] ${req.method} ${targetUrl}`);

  const proxyReq = https.request(
    targetUrl,
    {
      method: req.method,
      headers: {
        Authorization: `Basic ${auth}`,
        Accept: 'application/json',
      },
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode || 502, {
        'Content-Type': proxyRes.headers['content-type'] || 'application/json',
        'X-Proxy-Server': 'vite-dev',
      });
      proxyRes.pipe(res);
    }
  );
  proxyReq.on('error', (err) => {
    console.error('[dev /proxy error]', err.message);
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'application/json' });
    }
    res.end(JSON.stringify({ error: err.message }));
  });
  proxyReq.end();
}
