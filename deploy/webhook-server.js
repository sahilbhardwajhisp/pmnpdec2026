/**
 * GitHub Webhook Server for Auto-Deployment
 * 
 * This listens for GitHub webhook events and triggers deployment
 * when changes are pushed to the main branch.
 * 
 * Usage:
 *   pm2 start deploy/webhook-server.js --name webhook-deploy
 */

import http from 'http';
import crypto from 'crypto';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

// Configuration
const PORT = 9000;
const SECRET = process.env.WEBHOOK_SECRET || 'your-webhook-secret-here';
const APP_DIR = '/var/www/dashboard.pmnplana-training.com/lana-scripts';
const BRANCH = 'main';

// Verify GitHub signature
function verifySignature(payload, signature) {
    if (!signature) return false;
    const hmac = crypto.createHmac('sha256', SECRET);
    const digest = 'sha256=' + hmac.update(payload).digest('hex');
    return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(digest));
}

// Deploy function
async function deploy() {
    console.log(`[${new Date().toISOString()}] Starting deployment...`);
    const REACT_APP_DIR = `${APP_DIR}/DASHBOARD/pmnp-lana-react`;

    try {
        // Pull latest changes
        console.log('Pulling latest changes...');
        const pull = await execAsync(`cd ${APP_DIR} && git pull origin ${BRANCH}`);
        console.log(pull.stdout);
        if (pull.stderr) console.error(pull.stderr);

        // Install dependencies
        console.log('Installing dependencies in React App...');
        const install = await execAsync(`cd ${REACT_APP_DIR} && npm install`);
        console.log(install.stdout);
        if (install.stderr) console.error(install.stderr);

        // Build the app
        console.log('Building application...');
        const build = await execAsync(`cd ${REACT_APP_DIR} && npm run build`);
        console.log(build.stdout);
        if (build.stderr) console.error(build.stderr);

        // Restart PM2 process
        console.log('Restarting application...');
        await execAsync('pm2 restart dashboard-pmnp');

        console.log(`[${new Date().toISOString()}] Deployment successful!`);
        return { success: true, message: 'Deployment successful' };
    } catch (error) {
        console.error(`[${new Date().toISOString()}] Deployment failed:`, error.message);
        if (error.stdout) console.log('STDOUT:', error.stdout);
        if (error.stderr) console.error('STDERR:', error.stderr);
        return { success: false, message: error.message };
    }
}

// HTTP Server
const server = http.createServer(async (req, res) => {
    if (req.method === 'POST' && req.url === '/webhook') {
        let body = '';

        req.on('data', chunk => { body += chunk.toString(); });

        req.on('end', async () => {
            const signature = req.headers['x-hub-signature-256'];

            // Verify signature (skip in dev if needed)
            if (SECRET !== 'your-webhook-secret-here' && !verifySignature(body, signature)) {
                console.log('Invalid signature, ignoring request');
                res.writeHead(401);
                res.end('Invalid signature');
                return;
            }

            try {
                const payload = JSON.parse(body);

                // Check if this is a push to main branch
                if (payload.ref === `refs/heads/${BRANCH}`) {
                    console.log(`Push to ${BRANCH} detected by ${payload.pusher?.name || 'unknown'}`);

                    res.writeHead(200);
                    res.end('Deployment started');

                    // Deploy asynchronously
                    const result = await deploy();
                    console.log('Deploy result:', result);
                } else {
                    console.log(`Push to ${payload.ref}, ignoring (not ${BRANCH})`);
                    res.writeHead(200);
                    res.end('Ignored - not main branch');
                }
            } catch (error) {
                console.error('Error processing webhook:', error);
                res.writeHead(400);
                res.end('Invalid payload');
            }
        });
    } else if (req.method === 'GET' && req.url === '/health') {
        res.writeHead(200);
        res.end('Webhook server is running');
    } else {
        res.writeHead(404);
        res.end('Not found');
    }
});

server.listen(PORT, () => {
    console.log(`[${new Date().toISOString()}] Webhook server listening on port ${PORT}`);
    console.log(`Webhook URL: http://your-server-ip:${PORT}/webhook`);
});
