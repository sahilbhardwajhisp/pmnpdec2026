/**
 * Vercel API function for the ODK Central proxy route (/proxy?path=...).
 *
 * Same behavior as proxy.js's /proxy route: forwards the request to
 * ODK Central with Basic auth. Credentials come from Vercel's environment
 * variables (ODK_USERNAME, ODK_PASSWORD; optionally VITE_API_BASE_URL to
 * point at a different target domain — the repo .env is not read here).
 */
import https from 'node:https';
import { Buffer } from 'node:buffer';

function targetDomain() {
  const apiUrl = process.env.VITE_API_BASE_URL;
  return apiUrl ? new URL(apiUrl).hostname : 'pmnplana-training.com';
}

export default function handler(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const targetPath = url.searchParams.get('path');
  if (!targetPath) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Missing path parameter' }));
    return;
  }

  const username = process.env.ODK_USERNAME || process.env.VITE_ODK_USERNAME || '';
  const password = process.env.ODK_PASSWORD || process.env.VITE_ODK_PASSWORD || '';

  if (!username || !password) {
    res.writeHead(503, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'ODK is not configured (set ODK_USERNAME / ODK_PASSWORD)' }));
    return;
  }

  const targetUrl = `https://${targetDomain()}/${targetPath}`;
  const auth = Buffer.from(`${username}:${password}`).toString('base64');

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
      });
      proxyRes.pipe(res);
    }
  );
  proxyReq.on('error', (err) => {
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'application/json' });
    }
    res.end(JSON.stringify({ error: err.message }));
  });
  proxyReq.end();
}
