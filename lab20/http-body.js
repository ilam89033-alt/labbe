#!/usr/bin/env node
// Задание 3: чтение тела запроса - POST-данные, Content-Type и ограничение размера.

const http = require('http');
const { GROUP, GROUP_HEADER, log, sendJson, readBody, parseBody } = require('./utils');

const PORT = Number(process.env.PORT) || 3000;
const MAX_BODY = 1024 * 1024; // 1 МБ

const server = http.createServer(async (req, res) => {
    res.on('finish', () => log(req, res.statusCode));

    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

    try {
        // Эхо любого тела: для JSON добавляется номер группы.
        if (req.method === 'POST' && url.pathname === '/echo') {
            const buffer = await readBody(req, MAX_BODY);
            console.log(`[BODY] POST /echo: ${buffer.length} байт, Content-Type: ${req.headers['content-type'] || 'не указан'}`);
            const parsed = parseBody(buffer, req.headers['content-type']);

            if (parsed.type === 'json' && parsed.value && typeof parsed.value === 'object' && !Array.isArray(parsed.value)) {
                sendJson(res, 200, { ...parsed.value, group: GROUP });
            } else if (parsed.type === 'json') {
                sendJson(res, 200, parsed.value);
            } else if (parsed.type === 'text') {
                res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Group': GROUP_HEADER });
                res.end(parsed.value);
            } else {
                sendJson(res, 200, {
                    contentType: req.headers['content-type'],
                    size: buffer.length,
                    group: GROUP
                });
            }
            return;
        }

        // Разбор form-data в объект.
        if (req.method === 'POST' && url.pathname === '/form') {
            const buffer = await readBody(req, MAX_BODY);
            console.log(`[BODY] POST /form: ${buffer.length} байт`);
            const parsed = parseBody(buffer, req.headers['content-type'] || 'application/x-www-form-urlencoded');
            sendJson(res, 200, parsed.value);
            return;
        }

        sendJson(res, 404, { error: 'Not Found', path: url.pathname });
    } catch (err) {
        if (err.code === 'LIMIT_EXCEEDED') {
            console.log(`[BODY] POST ${url.pathname}: тело превысило лимит 1 МБ -> 413`);
            sendJson(res, 413, { error: 'Payload Too Large', limit: '1 MB' });
            return;
        }
        sendJson(res, err.status || 400, { error: err.message });
    }
});

server.listen(PORT, () => {
    console.log(`Сервер для работы с телом запроса запущен на порту ${PORT}`);
});
