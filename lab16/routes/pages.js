// Задание 1: HTML-страницы сервера.

const express = require('express');
const { GROUP, STUDENT, CONTACTS } = require('../config');

const router = express.Router();

function layout(title, content) {
    return `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${title}</title>
    <style>
        :root { color-scheme: light; }
        * { box-sizing: border-box; }
        body {
            margin: 0;
            font-family: "Segoe UI", Arial, sans-serif;
            background: linear-gradient(135deg, #eef4ff, #f8f5ff);
            color: #1f2937;
            min-height: 100vh;
        }
        main {
            max-width: 860px;
            margin: 40px auto;
            padding: 32px 36px;
            background: #ffffff;
            border-radius: 16px;
            box-shadow: 0 12px 40px rgba(30, 64, 175, 0.12);
        }
        h1 { margin-top: 0; color: #1d4ed8; font-size: 28px; }
        h2 { color: #3730a3; font-size: 20px; margin-bottom: 8px; }
        .badge {
            display: inline-block;
            padding: 4px 12px;
            border-radius: 999px;
            background: #dbeafe;
            color: #1e40af;
            font-size: 14px;
            font-weight: 600;
        }
        .muted { color: #6b7280; }
        .card {
            margin: 18px 0;
            padding: 18px 20px;
            border: 1px solid #e5e7eb;
            border-radius: 12px;
            background: #fafafa;
        }
        ul.routes { padding-left: 20px; line-height: 1.9; }
        ul.routes code { background: #eef2ff; padding: 2px 7px; border-radius: 6px; color: #4338ca; }
        a { color: #1d4ed8; }
        footer { margin-top: 28px; font-size: 13px; color: #9ca3af; }
    </style>
</head>
<body>
<main>
${content}
<footer>Лабораторная работа №16 · Express.js · ${GROUP}</footer>
</main>
</body>
</html>`;
}

router.get('/', (req, res) => {
    const now = new Date().toLocaleString('ru-RU', { dateStyle: 'full', timeStyle: 'medium' });

    res.send(layout('Лабораторная работа №16', `
        <h1>Лабораторная работа №16</h1>
        <p><span class="badge">Группа: ${GROUP}</span></p>
        <div class="card">
            <h2>Текущая дата и время</h2>
            <p>${now}</p>
        </div>
        <div class="card">
            <h2>Добро пожаловать!</h2>
            <p>Это сервер, созданный с использованием фреймворка <strong>Express.js</strong>.
            Он реализует HTML-страницы, REST API для работы с книгами, middleware
            логирования, сжатия, ограничения скорости и обработки ошибок.</p>
        </div>
        <div class="card">
            <h2>Доступные маршруты</h2>
            <ul class="routes">
                <li><code>GET /</code> — главная страница</li>
                <li><code>GET /about</code> — информация о разработчике</li>
                <li><code>GET /contacts</code> — контактная информация</li>
                <li><code>GET /api-docs</code> — интерактивная документация Swagger</li>
                <li><code>GET /api/books</code> — список книг (требуется JWT)</li>
                <li><code>GET /api/books/search?author=Толстой</code> — поиск по автору</li>
                <li><code>GET /api/books/stats</code> — статистика по книгам</li>
                <li><code>POST /auth/register</code> — регистрация пользователя</li>
                <li><code>POST /auth/login</code> — вход и получение JWT</li>
                <li><code>GET /error</code> и <code>GET /async-error</code> — проверка обработчика ошибок</li>
            </ul>
        </div>
        <p class="muted">Пример работы: откройте <a href="/about">/about</a> или <a href="/contacts">/contacts</a>.</p>
    `));
});

router.get('/about', (req, res) => {
    res.send(layout('О разработчике', `
        <h1>О разработчике</h1>
        <div class="card">
            <h2>Студент</h2>
            <p><strong>${STUDENT}</strong></p>
            <p>Группа: <strong>${GROUP}</strong></p>
            <p class="muted">Лабораторная работа №16: исследование методов создания простого
            сервера с использованием фреймворка Express.js.</p>
        </div>
        <div class="card">
            <h2>Проект</h2>
            <p>Репозиторий: <a href="${CONTACTS.github}" target="_blank" rel="noopener">${CONTACTS.github}</a></p>
        </div>
    `));
});

router.get('/contacts', (req, res) => {
    res.send(layout('Контакты', `
        <h1>Контактная информация</h1>
        <div class="card">
            <h2>Связаться с разработчиком</h2>
            <p>Email: <a href="mailto:${CONTACTS.email}">${CONTACTS.email}</a></p>
            <p>GitHub: <a href="${CONTACTS.github}" target="_blank" rel="noopener">${CONTACTS.github}</a></p>
        </div>
        <p class="muted">Студент: ${STUDENT}, группа ${GROUP}.</p>
    `));
});

module.exports = router;
