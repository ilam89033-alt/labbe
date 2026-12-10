// Лабораторная работа № 15, задание 1 (базовый уровень).
// Простой HTTP-сервер на Koa.js: при запросе к корню отдаётся HTML-страница
// с информацией о лабораторной работе, группе, текущей дате и приветствием.

const Koa = require('koa');
const { GROUP, escapeHtml } = require('./lab15-utils');

const PORT = Number(process.env.PORT) || 3000;

const app = new Koa();

// HTML-страница задания 1
function renderPage(now) {
    const date = now.toLocaleDateString('ru-RU');
    const time = now.toLocaleTimeString('ru-RU');

    return `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Лабораторная работа №15</title>
    <style>
        * { box-sizing: border-box; }
        body {
            margin: 0;
            min-height: 100vh;
            display: grid;
            place-items: center;
            padding: 24px;
            font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
            background: linear-gradient(135deg, #eef3ff 0%, #f8fafc 100%);
            color: #1e293b;
        }
        .card {
            width: min(640px, 100%);
            padding: 40px;
            background: #ffffff;
            border-radius: 20px;
            box-shadow: 0 18px 50px rgba(30, 64, 175, 0.12);
            border-top: 6px solid #2563eb;
        }
        h1 { margin: 0 0 18px; font-size: 28px; color: #1d4ed8; }
        .row {
            display: flex;
            gap: 12px;
            padding: 12px 0;
            border-bottom: 1px solid #e2e8f0;
            font-size: 17px;
        }
        .row:last-of-type { border-bottom: none; }
        .label { min-width: 190px; color: #64748b; }
        .value { font-weight: 600; }
        .greeting {
            margin-top: 24px;
            padding: 18px 20px;
            background: #eff6ff;
            border-radius: 12px;
            font-size: 17px;
            line-height: 1.5;
        }
        .badge {
            display: inline-block;
            margin-bottom: 14px;
            padding: 4px 12px;
            border-radius: 999px;
            background: #dbeafe;
            color: #1d4ed8;
            font-size: 13px;
            font-weight: 600;
            letter-spacing: 0.04em;
            text-transform: uppercase;
        }
    </style>
</head>
<body>
    <main class="card">
        <span class="badge">Koa.js · Задание 1</span>
        <h1>Лабораторная работа №15</h1>
        <div class="row">
            <span class="label">Группа:</span>
            <span class="value">${escapeHtml(GROUP)}</span>
        </div>
        <div class="row">
            <span class="label">Текущая дата:</span>
            <span class="value">${escapeHtml(date)}</span>
        </div>
        <div class="row">
            <span class="label">Текущее время:</span>
            <span class="value">${escapeHtml(time)}</span>
        </div>
        <p class="greeting">
            Добро пожаловать! Этот сервер создан на фреймворке Koa.js
            в рамках лабораторной работы №15.
        </p>
    </main>
</body>
</html>`;
}

app.use(async (ctx) => {
    if (ctx.path !== '/') {
        ctx.status = 404;
        ctx.type = 'html';
        ctx.body = `<!DOCTYPE html>
<html lang="ru"><head><meta charset="utf-8"><title>404</title></head>
<body style="font-family: sans-serif; padding: 40px">
    <h1>404 — страница не найдена</h1>
    <p><a href="/">Вернуться на главную страницу</a></p>
</body></html>`;
        return;
    }

    ctx.type = 'html';
    ctx.body = renderPage(new Date());
});

app.listen(PORT, () => {
    console.log(`Сервер задания 1 запущен: http://localhost:${PORT}`);
});
