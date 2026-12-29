import http from 'http';
import https from 'https';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import httpProxy from 'http-proxy';
import cluster from 'node:cluster';
import os from 'node:os';
import zlib from 'node:zlib';
import { serveDemographicSocioEconomic } from './API/demographic-socio-economic.js';
import { serveNutritionStatus } from './API/nutrition-status.js';
import { serveHumanResourceWorkforce } from './API/human-resource-workforce.js';
import { serveFinancing } from './API/financing.js';
import { serveDataInformationSystem } from './API/data-information-system.js';
import { serveNutritionSensitive } from './API/nutrition-sensitive.js';
import { serveStakeholderPartnerships } from './API/stakeholder-partnership.js';
import { serveSocialBehaviorChange } from './API/social-behavior-change.js';
import { serveNutritionSpecific } from './API/nutrition-specific.js';
import { serveServiceDelivery } from './API/service-delivery.js';
import { serveEquipmentSupplies } from './API/equipment-supplies.js';
import { serveLeadershipGovernance } from './API/leadership-governance.js';
import { serveResultsFramework } from './API/results-framework.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// --- CONFIGURATION ---
const CACHE_TTL = 60 * 1000; // 1 minute cache for API responses
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute
const MAX_REQUESTS_PER_IP = 2000; // Increased limit for nationwide traffic
const IS_DEV = process.env.NODE_ENV === 'development' || process.argv.includes('--dev');

// --- ENV PARSER ---
function loadEnv() {
    const envPath = path.join(__dirname, '.env');
    const env = {};
    if (fs.existsSync(envPath)) {
        const content = fs.readFileSync(envPath, 'utf8');
        content.split('\n').forEach(line => {
            const [key, ...vals] = line.split('=');
            if (key && vals.length > 0) {
                env[key.trim()] = vals.join('=').trim();
            }
        });
    }
    return env;
}

// --- CLUSTERING LOGIC ---
// Only enable clustering in production to utilize all CPU cores
if (!IS_DEV && (cluster.isPrimary || cluster.isMaster)) {
    const numCPUs = os.cpus().length;
    console.log(`[Master] Server starting in PRODUCTION mode.`);
    console.log(`[Master] Master process ${process.pid} is running.`);
    console.log(`[Master] Forking ${numCPUs} workers to handle nationwide traffic...`);

    for (let i = 0; i < numCPUs; i++) {
        cluster.fork();
    }

    cluster.on('exit', (worker) => {
        console.log(`[Master] Worker ${worker.process.pid} died. Forking replacement...`);
        cluster.fork();
    });

} else {
    // --- WORKER / SERVER LOGIC ---
    startServer();
}

function startServer() {
    const env = loadEnv();
    const PORT = process.env.VITE_PROXY_PORT || env.VITE_PROXY_PORT || 3000;

    let config = {
        username: '',
        password: '',
        targetDomain: 'pmnplana-training.com'
    };

    function updateConfig() {
        if (IS_DEV) console.log('[System] Reloading configuration...');
        const env = loadEnv();
        config.dhis2 = { ...env, ...process.env };
        config.username = env.ODK_USERNAME || env.VITE_ODK_USERNAME || '';
        config.password = env.ODK_PASSWORD || env.VITE_ODK_PASSWORD || '';

        // Calculate target domain
        const apiUrl = env.VITE_API_BASE_URL;
        config.targetDomain = apiUrl ? new URL(apiUrl).hostname : 'pmnplana-training.com';

        if (IS_DEV) console.log(`[System] Config updated. Target: ${config.targetDomain}`);
    }

    // Initial load
    updateConfig();

    // Watch for changes in .env (Debounced)
    let fsWait = false;
    const envPath = path.join(__dirname, '.env');
    fs.watchFile(envPath, { interval: 2000 }, (curr, prev) => {
        if (curr.mtime !== prev.mtime) {
            if (fsWait) return;
            fsWait = setTimeout(() => { fsWait = false; }, 1000);
            updateConfig();
        }
    });

    const proxy = httpProxy.createProxyServer({});
    const rateLimit = new Map(); // Key: IP, Value: { count, resetTime }
    const apiCache = new Map();  // Key: URL, Value: { data, headers, expiry }

    // cleanup cache periodically
    setInterval(() => {
        const now = Date.now();
        for (const [key, val] of apiCache.entries()) {
            if (now > val.expiry) apiCache.delete(key);
        }
    }, 60000);

    const server = http.createServer((req, res) => {
        // --- 0. Optimized Rate Limiting ---
        const ip = req.socket.remoteAddress;
        const now = Date.now();

        let userLimit = rateLimit.get(ip);
        if (!userLimit || now > userLimit.resetTime) {
            userLimit = { count: 0, resetTime: now + RATE_LIMIT_WINDOW };
            rateLimit.set(ip, userLimit);
        }

        userLimit.count++;

        if (userLimit.count > MAX_REQUESTS_PER_IP) {
            res.writeHead(429, { 'Content-Type': 'text/plain' });
            res.end('Too Many Requests - Try again later');
            return;
        }

        // --- 1. Security Headers ---
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('X-Frame-Options', 'DENY');
        res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
        res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

        if (req.method === 'OPTIONS') {
            res.writeHead(204);
            res.end();
            return;
        }

        const url = new URL(req.url, `http://${req.headers.host}`);
        if (url.pathname === '/api/dhis2/demographic-socio-economic') {
            return serveDemographicSocioEconomic(req, res, config.dhis2);
        }

        if (url.pathname === '/api/dhis2/nutrition-status') {
            return serveNutritionStatus(req, res, config.dhis2);
        }

        if (url.pathname === '/api/dhis2/human-resource-workforce') {
            return serveHumanResourceWorkforce(req, res, config.dhis2);
        }

        if (url.pathname === '/api/dhis2/financing') {
            return serveFinancing(req, res, config.dhis2);
        }

        if (url.pathname === '/api/dhis2/data-information-system') {
            return serveDataInformationSystem(req, res, config.dhis2);
        }

        if (url.pathname === '/api/dhis2/nutrition-sensitive') {
            return serveNutritionSensitive(req, res, config.dhis2);
        }

        if (url.pathname === '/api/dhis2/stakeholder-partnerships') {
            return serveStakeholderPartnerships(req, res, config.dhis2);
        }

        if (url.pathname === '/api/dhis2/social-behavior-change') {
            return serveSocialBehaviorChange(req, res, config.dhis2);
        }

        if (url.pathname === '/api/dhis2/nutrition-specific') {
            return serveNutritionSpecific(req, res, config.dhis2);
        }

        if (url.pathname === '/api/dhis2/service-delivery') {
            return serveServiceDelivery(req, res, config.dhis2);
        }

        if (url.pathname === '/api/dhis2/equipment-supplies') {
            return serveEquipmentSupplies(req, res, config.dhis2);
        }

        if (url.pathname === '/api/dhis2/leadership-governance') {
            return serveLeadershipGovernance(req, res, config.dhis2);
        }

        if (url.pathname === '/api/dhis2/results-framework') {
            return serveResultsFramework(req, res, config.dhis2);
        }

        // --- 2. Proxy with Caching & Compression ---
        if (url.pathname === '/proxy') {
            const targetPath = url.searchParams.get('path');
            if (!targetPath) {
                res.writeHead(400);
                res.end('Missing path parameter');
                return;
            }

            const targetUrl = `https://${config.targetDomain}/${targetPath}`;

            // Check Cache (Only for GET)
            if (req.method === 'GET') {
                const cached = apiCache.get(targetUrl);
                if (cached && cached.expiry > Date.now()) {
                    // Serve from cache
                    const finalHeaders = { ...cached.headers, 'X-Proxy-Cache': 'HIT' };

                    if (req.headers['accept-encoding']?.includes('gzip')) {
                        zlib.gzip(cached.data, (err, buffer) => {
                            if (!err) {
                                finalHeaders['Content-Encoding'] = 'gzip';
                                delete finalHeaders['content-length'];
                                delete finalHeaders['Content-Length'];
                                res.writeHead(cached.statusCode, finalHeaders);
                                res.end(buffer);
                            } else {
                                // Fallback
                                res.writeHead(cached.statusCode, finalHeaders);
                                res.end(cached.data);
                            }
                        });
                    } else {
                        res.writeHead(cached.statusCode, finalHeaders);
                        res.end(cached.data);
                    }
                    return;
                }
            }

            if (IS_DEV) console.log(`[Proxy] ${req.method} ${targetUrl}`);

            const auth = Buffer.from(`${config.username}:${config.password}`).toString('base64');
            const options = {
                method: req.method,
                headers: {
                    'Authorization': `Basic ${auth}`,
                    'Accept': 'application/json',
                    'Accept-Encoding': 'gzip' // Ask upstream for gzip
                }
            };

            const proxyReq = https.request(targetUrl, options, (proxyRes) => {
                const chunks = [];
                const isJson = proxyRes.headers['content-type']?.includes('application/json');
                const shouldCache = req.method === 'GET' && proxyRes.statusCode === 200 && isJson;

                // Prepare base headers for our response
                const responseHeaders = { ...proxyRes.headers };
                if (shouldCache) responseHeaders['X-Proxy-Cache'] = 'MISS';

                if (shouldCache) {
                    let stream = proxyRes;
                    // If upstream sent gzip, unzip it for our cache
                    if (proxyRes.headers['content-encoding'] === 'gzip') {
                        const gunzip = zlib.createGunzip();
                        proxyRes.pipe(gunzip);
                        stream = gunzip;
                        delete responseHeaders['content-encoding'];
                        delete responseHeaders['content-length'];
                    }

                    stream.on('data', chunk => chunks.push(chunk));
                    stream.on('end', () => {
                        const body = Buffer.concat(chunks);
                        apiCache.set(targetUrl, {
                            data: body,
                            headers: responseHeaders,
                            statusCode: proxyRes.statusCode,
                            expiry: Date.now() + CACHE_TTL
                        });

                        // Send response to client with optional Gzip
                        const finalHeaders = { ...responseHeaders };

                        if (req.headers['accept-encoding']?.includes('gzip')) {
                            zlib.gzip(body, (err, buffer) => {
                                if (!err) {
                                    finalHeaders['Content-Encoding'] = 'gzip';
                                    delete finalHeaders['content-length'];
                                    delete finalHeaders['Content-Length'];
                                    res.writeHead(proxyRes.statusCode, finalHeaders);
                                    res.end(buffer);
                                } else {
                                    res.writeHead(proxyRes.statusCode, finalHeaders);
                                    res.end(body);
                                }
                            });
                        } else {
                            res.writeHead(proxyRes.statusCode, finalHeaders);
                            res.end(body);
                        }
                    });

                    stream.on('error', err => {
                        console.error('[Proxy Stream Error]', err);
                        res.end();
                    });

                } else {
                    // Stream directly (no caching)
                    res.writeHead(proxyRes.statusCode, responseHeaders);
                    proxyRes.pipe(res);
                }
            });

            proxyReq.on('error', (err) => {
                console.error('[Proxy Error]', err.message);
                if (!res.headersSent) {
                    res.writeHead(502);
                    res.end(`Proxy Error: ${err.message}`);
                }
            });

            req.pipe(proxyReq);
        }
        // --- 3. Static Files & Dev Forwarding ---
        else {
            if (IS_DEV) {
                proxy.web(req, res, { target: 'http://localhost:5173' }, () => {
                    if (!res.headersSent) {
                        res.writeHead(502);
                        res.end('Vite Dev Server starting...');
                    }
                });
            } else {
                // Production Static Serving
                const decodedPath = decodeURIComponent(url.pathname === '/' ? 'index.html' : url.pathname);
                let filePath = path.join(__dirname, 'dist', decodedPath);

                if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
                    filePath = path.join(__dirname, 'dist', 'index.html');
                }

                if (fs.existsSync(filePath)) {
                    const ext = path.extname(filePath).toLowerCase();
                    const mimeTypes = {
                        '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
                        '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpg',
                        '.gif': 'image/gif', '.svg': 'image/svg+xml'
                    };

                    const contentType = mimeTypes[ext] || 'application/octet-stream';
                    const headers = { 'Content-Type': contentType };

                    // Cache Control
                    if (ext === '.html') {
                        headers['Cache-Control'] = 'no-cache';
                    } else if (filePath.includes('assets')) {
                        headers['Cache-Control'] = 'public, max-age=31536000, immutable';
                    } else {
                        headers['Cache-Control'] = 'public, max-age=3600';
                    }

                    // Gzip Static Files
                    if (req.headers['accept-encoding']?.includes('gzip')) {
                        headers['Content-Encoding'] = 'gzip';
                        res.writeHead(200, headers);
                        fs.createReadStream(filePath).pipe(zlib.createGzip()).pipe(res);
                    } else {
                        res.writeHead(200, headers);
                        fs.createReadStream(filePath).pipe(res);
                    }
                } else {
                    res.writeHead(404);
                    res.end('Not Found');
                }
            }
        }
    });

    // Websockets (HMR for Dev)
    server.on('upgrade', (req, socket, head) => {
        if (IS_DEV) {
            proxy.ws(req, socket, head, { target: 'http://localhost:5173' });
        }
    });

    server.listen(PORT, () => {
        if (IS_DEV || (cluster.isPrimary || cluster.isMaster)) {
            // Quiet in workers
        }
        console.log(`[Worker ${process.pid}] Ready on port ${PORT}`);
    });
}
