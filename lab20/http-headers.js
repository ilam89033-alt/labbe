#!/usr/bin/env node
// Задание 2: работа с HTTP-заголовками - чтение входящих и установка исходящих.

const http = require('http');
const { GROUP, GROUP_HEADER, log, sendHtml, sendJson } = require('./utils');

const PORT = Number(process.env.PORT) || 3000;

const server = http.createServer((req, res) => {
    res.on('finish', () => log(req, res.statusCode));

    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const isGet = req.method === 'GET' || req.method === 'HEAD';

    // Общие заголовки ответа.
    res.setHeader('X-Powered-By', 'Node.js');
    res.setHeader('X-Group', GROUP_HEADER);
    res.setHeader('Cache-Control', 'no-cache');

    if (isGet && url.pathname === '/headers') {
        // Все ключи req.headers уже в нижнем регистре.
        sendJson(res, 200, {
            headers: req.headers,
            method: req.method,
            url: req.url,
            httpVersion: req.httpVersion
        });
        return;
    }

    if (isGet && url.pathname === '/headers/set') {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('X-Custom-Header', 'custom-value');

        console.log(`getHeader('X-Group') = ${res.getHeader('X-Group')}`);
        console.log(`hasHeader('X-Custom-Header') = ${res.hasHeader('X-Custom-Header')}`);

        // removeHeader работает только до отправки ответа.
        res.removeHeader('X-Custom-Header');
        console.log(`hasHeader('X-Custom-Header') после removeHeader = ${res.hasHeader('X-Custom-Header')}`);

        res.end('<h1>Заголовки установлены</h1><p>Проверьте ответ через curl -I</p>');
        return;
    }

    if (isGet && url.pathname === '/headers/check') {
        // Сначала выставляем Content-Type, чтобы hasHeader вернул true.
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        sendJson(res, 200, {
            hasContentType: res.hasHeader('Content-Type'),
            hasXGroup: res.hasHeader('X-Group'),
            hasUnknown: res.hasHeader('X-Unknown')
        });
        return;
    }

    sendHtml(res, 404, '<h1>404 Not Found</h1>');
});

server.listen(PORT, () => {
    console.log(`Сервер заголовков запущен на порту ${PORT}`);
});
