#!/usr/bin/env node
// Задание 5: полноценный HTTP-сервер на чистом модуле http:
// middleware, статика, кэширование, HTTPS, стриминг, метрики и логирование.

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const { GROUP, GROUP_HEADER, timestamp, sendHtml, sendJson, readBody, parseBody } = require('./utils');

const HTTP_PORT = Number(process.env.PORT) || 3000;
const HTTPS_PORT = Number(process.env.HTTPS_PORT) || 3443;
const PUBLIC_DIR = path.join(__dirname, 'public');
const CERT_DIR = path.join(__dirname, 'certs');
const TMP_DIR = path.join(__dirname, 'tmp');
const STREAM_FILE = path.join(TMP_DIR, 'big-file.bin');
const LOG_FILE = path.join(__dirname, 'access.log');
const CACHE_TTL = 60 * 1000;

const metrics = { total: 0, byMethod: {}, byStatus: {}, startedAt: Date.now() };
const cache = new Map();
const middlewares = [];

function use(middleware) {
    middlewares.push(middleware);
}

function handleError(err, req, res) {
    console.error(`[ERROR] ${req.method} ${req.url}: ${err.message}`);
    if (!res.headersSent) {
        sendJson(res, err.status || 500, { error: err.message || 'Internal Server Error' });
    } else if (!res.writableEnded) {
        res.end();
    }
}

// Запуск цепочки middleware.
function run(req, res) {
    let index = 0;
    const next = (err) => {
        if (err) return handleError(err, req, res);
        const middleware = middlewares[index];
        index += 1;
        if (!middleware) return;
        try {
            const result = middleware(req, res, next);
            if (result && typeof result.catch === 'function') {
                result.catch((error) => handleError(error, req, res));
            }
        } catch (error) {
            handleError(error, req, res);
        }
    };
    next();
}

// ---------- Middleware ----------

// 1. Общий заголовок группы.
use((req, res, next) => {
    res.setHeader('X-Group', GROUP_HEADER);
    next();
});

// 2. Логирование и метрики.
use((req, res, next) => {
    res.on('finish', () => {
        metrics.total += 1;
        metrics.byMethod[req.method] = (metrics.byMethod[req.method] || 0) + 1;
        metrics.byStatus[res.statusCode] = (metrics.byStatus[res.statusCode] || 0) + 1;

        const line = `[${timestamp()}] [${GROUP}] ${req.method} ${req.url} ${res.statusCode}`;
        console.log(line);
        fs.appendFile(LOG_FILE, line + '\n', () => {});
    });
    next();
});

// 3. In-memory кэш GET-ответов /api/* на 60 секунд.
use((req, res, next) => {
    if (req.method !== 'GET' || !req.url.startsWith('/api/')) return next();

    const key = req.url;
    const cached = cache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
        res.setHeader('X-Cache', 'HIT');
        res.writeHead(cached.status, cached.headers);
        res.end(cached.body);
        return;
    }

    res.setHeader('X-Cache', 'MISS');
    res.setHeader('Cache-Control', 'max-age=60');

    const originalEnd = res.end.bind(res);
    res.end = (body, ...rest) => {
        if (res.statusCode === 200 && typeof body === 'string') {
            const headers = { ...res.getHeaders() };
            delete headers['x-cache'];
            cache.set(key, {
                status: res.statusCode,
                headers,
                body,
                expiresAt: Date.now() + CACHE_TTL
            });
        }
        return originalEnd(body, ...rest);
    };
    next();
});

// 4. Статические файлы из public/.
const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.txt': 'text/plain; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.zip': 'application/zip'
};

use((req, res, next) => {
    const rawPath = req.url.split('?')[0];
    if (!rawPath.startsWith('/static/')) return next();

    let decoded;
    try {
        decoded = decodeURIComponent(rawPath);
    } catch (err) {
        res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('400 Bad Request');
    }

    const filePath = path.resolve(PUBLIC_DIR, decoded.slice('/static/'.length));

    // Защита от path traversal: файл обязан лежать внутри public/.
    if (filePath !== PUBLIC_DIR && !filePath.startsWith(PUBLIC_DIR + path.sep)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('403 Forbidden');
    }

    fs.stat(filePath, (err, stat) => {
        if (err || !stat.isFile()) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            return res.end('404 Not Found');
        }

        const etag = `"${crypto.createHash('md5').update(`${filePath}:${stat.size}:${stat.mtimeMs}`).digest('hex').slice(0, 16)}"`;
        res.setHeader('ETag', etag);
        res.setHeader('Last-Modified', stat.mtime.toUTCString());
        res.setHeader('Cache-Control', 'max-age=60');

        const ifNoneMatch = req.headers['if-none-match'];
        const ifModifiedSince = req.headers['if-modified-since'];
        if (ifNoneMatch === etag ||
            (ifModifiedSince && new Date(ifModifiedSince) >= new Date(stat.mtime))) {
            res.writeHead(304);
            return res.end();
        }

        res.writeHead(200, {
            'Content-Type': MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
            'Content-Length': stat.size
        });
        fs.createReadStream(filePath).pipe(res);
    });
});

// 5. Маршруты.
const dataItems = [
    { id: 1, value: 'alpha' },
    { id: 2, value: 'beta' }
];
let nextDataId = 3;

function ensureStreamFile() {
    fs.mkdirSync(TMP_DIR, { recursive: true });
    if (!fs.existsSync(STREAM_FILE) || fs.statSync(STREAM_FILE).size < 5 * 1024 * 1024) {
        const fd = fs.openSync(STREAM_FILE, 'w');
        const chunk = Buffer.alloc(64 * 1024, 'S');
        for (let i = 0; i < 80; i += 1) fs.writeSync(fd, chunk); // 5 МБ
        fs.closeSync(fd);
    }
    return STREAM_FILE;
}

use(async (req, res, next) => {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

    if (req.method === 'GET' && url.pathname === '/') {
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end(`=== HTTP-сервер работает! ===\nГруппа: ${GROUP}\n`);
    }

    if (req.method === 'GET' && url.pathname === '/metrics') {
        return sendJson(res, 200, {
            group: GROUP,
            total: metrics.total,
            byMethod: metrics.byMethod,
            byStatus: metrics.byStatus,
            uptime: Math.round((Date.now() - metrics.startedAt) / 1000)
        });
    }

    if (req.method === 'GET' && url.pathname === '/stream') {
        const file = ensureStreamFile();
        const stat = fs.statSync(file);
        res.writeHead(200, {
            'Content-Type': 'application/octet-stream',
            'Content-Length': stat.size,
            'Content-Disposition': 'attachment; filename="big-file.bin"'
        });
        let sent = 0;
        const stream = fs.createReadStream(file);
        stream.on('data', (chunk) => { sent += chunk.length; });
        stream.on('end', () => console.log(`[STREAM] Передано ${sent} байт`));
        stream.pipe(res);
        return;
    }

    if (url.pathname === '/api/data') {
        if (req.method === 'GET') {
            return sendJson(res, 200, dataItems);
        }
        if (req.method === 'POST') {
            const buffer = await readBody(req);
            const { value } = parseBody(buffer, req.headers['content-type']);
            const item = { id: nextDataId++, ...value };
            dataItems.push(item);
            cache.clear(); // инвалидация кэша при изменении данных
            return sendJson(res, 201, item);
        }
    }

    next();
});

// 6. 404 для всего остального.
use((req, res) => {
    sendHtml(res, 404, '<h1>404 Not Found</h1>');
});

// ---------- HTTP / HTTPS ----------

function findOpenSSL() {
    const check = (command) => {
        const result = spawnSync(command, ['version'], { encoding: 'utf8' });
        return !result.error && result.status === 0;
    };
    return ['openssl',
        'C:\\Program Files\\Git\\usr\\bin\\openssl.exe',
        'C:\\Program Files\\Git\\mingw64\\bin\\openssl.exe'
    ].find(check) || null;
}

function ensureCertificate() {
    const keyPath = path.join(CERT_DIR, 'key.pem');
    const certPath = path.join(CERT_DIR, 'cert.pem');
    if (fs.existsSync(keyPath) && fs.existsSync(certPath)) {
        return { key: fs.readFileSync(keyPath), cert: fs.readFileSync(certPath) };
    }

    const openssl = findOpenSSL();
    if (!openssl) throw new Error('openssl не найден - HTTPS пропущен');

    fs.mkdirSync(CERT_DIR, { recursive: true });
    const result = spawnSync(openssl, [
        'req', '-x509', '-newkey', 'rsa:2048', '-nodes',
        '-keyout', keyPath, '-out', certPath,
        '-days', '365', '-subj', '/CN=localhost'
    ], { encoding: 'utf8' });
    if (result.status !== 0) throw new Error(`openssl завершился с ошибкой: ${result.stderr}`);

    return { key: fs.readFileSync(keyPath), cert: fs.readFileSync(certPath) };
}

const httpServer = http.createServer((req, res) => run(req, res));

httpServer.on('error', (err) => {
    console.error(`[ERROR] HTTP-сервер: ${err.message}`);
});

// Некорректные запросы на уровне протокола.
httpServer.on('clientError', (err, socket) => {
    if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
});

httpServer.listen(HTTP_PORT, () => {
    console.log(`[INFO] HTTP-сервер запущен на порту ${HTTP_PORT}`);
});

let httpsServer = null;
try {
    const credentials = ensureCertificate();
    httpsServer = https.createServer(credentials, (req, res) => run(req, res));
    httpsServer.on('error', (err) => console.error(`[ERROR] HTTPS-сервер: ${err.message}`));
    httpsServer.listen(HTTPS_PORT, () => {
        console.log(`[INFO] HTTPS-сервер запущен на порту ${HTTPS_PORT}`);
    });
} catch (err) {
    console.log(`[WARN] HTTPS недоступен: ${err.message}`);
}

console.log(`[INFO] Группа: ${GROUP}`);

// ---------- Корректное завершение ----------

let shuttingDown = false;
function shutdown(reason) {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[INFO] Получен ${reason}, корректное завершение...`);
    httpServer.close();
    if (httpsServer) httpsServer.close();
    setTimeout(() => {
        console.log('[INFO] Сервер остановлен корректно');
        process.exit(0);
    }, 150);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

// Демонстрационный запуск с автоостановкой (удобно для скриншотов на Windows).
const exitAfterIndex = process.argv.indexOf('--exit-after');
if (exitAfterIndex >= 0) {
    const ms = Number(process.argv[exitAfterIndex + 1]) || 5000;
    setTimeout(() => shutdown('SIGINT (демо)'), ms);
}
