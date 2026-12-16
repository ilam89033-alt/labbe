#!/usr/bin/env node
// Задание 1: простой HTTP-сервер на чистом модуле http.

const http = require('http');
const { GROUP, STUDENT, log, sendHtml, page } = require('./utils');

const PORT = Number(process.env.PORT) || 3000;

const routes = {
    '/': () => page('Лабораторная работа №20', `
        <p>Группа: ${GROUP}</p>
        <p>Метод: GET</p>
        <p>URL: /</p>`),
    '/about': () => page('О студенте', `
        <p>Группа: ${GROUP}</p>
        <p>Студент: ${STUDENT}</p>`)
};

const server = http.createServer((req, res) => {
    res.on('finish', () => log(req, res.statusCode));

    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const handler = routes[url.pathname];

    if (req.method === 'GET' && handler) {
        sendHtml(res, 200, handler());
    } else {
        sendHtml(res, 404, page('404 Not Found', `<p>Путь ${url.pathname} не найден</p>`));
    }
});

server.listen(PORT, () => {
    console.log(`Сервер запущен на порту ${PORT}`);
});
