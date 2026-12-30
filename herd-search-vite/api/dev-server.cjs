const http = require('http');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

function loadEnv() {
    const envFiles = ['../.env', '../.env.local', '../../.env', '../../.env.local'];
    envFiles.forEach((file) => {
        const envPath = path.resolve(__dirname, file);
        if (fs.existsSync(envPath)) {
            const content = fs.readFileSync(envPath, 'utf8');
            content.split('\n').forEach((line) => {
                const match = line.match(/^([^#=]+)=(.*)$/);
                if (match) {
                    const key = match[1].trim();
                    const value = match[2].trim().replace(/^["']|["']$/g, '');
                    if (!process.env[key]) {
                        process.env[key] = value;
                    }
                }
            });
            console.log(`Loaded environment variables from ${envPath}`);
        }
    });
}

loadEnv();

const ROOT_API_DIR = path.resolve(__dirname, '../../api');

const ROUTES = {
    '/api/create-checkout-session': 'create-checkout-session.js',
    '/api/verify-checkout-session': 'verify-checkout-session.js',
    '/api/verify-play-purchase': 'verify-play-purchase.js',
    '/api/verify-apple-purchase': 'verify-apple-purchase.js',
    '/api/restore-purchases': 'restore-purchases.js',
    '/api/clear-pending-payment': 'clear-pending-payment.js',
    '/api/send-notification': 'send-notification.js',
    '/api/squad-actions': 'squad-actions.js',
    '/api/cron/schedule-reminders': 'cron/schedule-reminders.js',
    '/api/webhooks/stripe': 'webhooks/stripe.js',
};

function enhanceRes(res) {
    res.status = function (code) {
        res.statusCode = code;
        return res;
    };
    res.json = function (data) {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(data));
        return res;
    };
    res.send = function (data) {
        res.end(data);
        return res;
    };
}

const server = http.createServer(async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, stripe-signature, Authorization');

    if (req.method === 'OPTIONS') {
        res.writeHead(200);
        res.end();
        return;
    }

    const url = new URL(req.url, `http://${req.headers.host}`);
    const pathname = url.pathname;
    const handlerRelPath = ROUTES[pathname];

    console.log(`${req.method} ${pathname}`);

    if (!handlerRelPath) {
        res.statusCode = 404;
        res.end('Not Found');
        return;
    }

    try {
        enhanceRes(res);
        const moduleUrl = pathToFileURL(path.join(ROOT_API_DIR, handlerRelPath)).href;
        const handler = (await import(moduleUrl)).default;

        if (pathname === '/api/webhooks/stripe' || req.method === 'GET') {
            await handler(req, res);
            return;
        }

        let body = '';
        req.on('data', (chunk) => {
            body += chunk.toString();
        });
        req.on('end', async () => {
            try {
                req.body = body ? JSON.parse(body) : {};
                await handler(req, res);
            } catch (e) {
                console.error(e);
                res.statusCode = 400;
                res.end('Invalid JSON');
            }
        });
    } catch (err) {
        console.error('Dev API handler error:', err);
        res.statusCode = 500;
        res.end('Internal Server Error');
    }
});

const PORT = 3001;
server.listen(PORT, () => {
    console.log(`API Dev Server running on http://localhost:${PORT} (serving root /api)`);
});
