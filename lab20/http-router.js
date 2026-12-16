#!/usr/bin/env node
// Задание 4: маршрутизация на основе request.url и request.method.
// Параметры пути, query-параметры и REST API без фреймворков.

const http = require('http');
const { GROUP, log, sendJson, readBody, parseBody } = require('./utils');

const PORT = Number(process.env.PORT) || 3000;

// "База данных" студентов группы.
const students = [
    { id: 1, name: 'Иван', group: GROUP },
    { id: 2, name: 'Мария', group: GROUP }
];
let nextId = 3;

const routes = [];

// Регистрирует маршрут: шаблон вида /users/:id превращается в регулярное выражение.
function route(method, pattern, handler) {
    const keys = [];
    const source = pattern.replace(/:[^/]+/g, (match) => {
        keys.push(match.slice(1));
        return '([^/]+)';
    });
    routes.push({ method, pattern, regex: new RegExp(`^${source}$`), keys, handler });
}

function parseId(value) {
    const id = Number(value);
    return Number.isInteger(id) && id > 0 ? id : null;
}

// ---------- REST API студентов ----------

route('GET', '/api/students', (req, res, params, query) => {
    const list = query.group ? students.filter((student) => student.group === query.group) : students;
    sendJson(res, 200, list);
});

route('GET', '/api/students/:id', (req, res, params) => {
    const student = students.find((item) => item.id === parseId(params.id));
    if (!student) return sendJson(res, 404, { error: 'Студент не найден', id: params.id });
    sendJson(res, 200, student);
});

route('POST', '/api/students', async (req, res) => {
    const buffer = await readBody(req);
    const { value } = parseBody(buffer, req.headers['content-type']);
    if (!value || !value.name) return sendJson(res, 400, { error: 'Поле name обязательно' });
    const student = { id: nextId++, name: value.name, group: value.group || GROUP };
    students.push(student);
    sendJson(res, 201, student);
});

route('PUT', '/api/students/:id', async (req, res, params) => {
    const student = students.find((item) => item.id === parseId(params.id));
    if (!student) return sendJson(res, 404, { error: 'Студент не найден', id: params.id });
    const buffer = await readBody(req);
    const { value } = parseBody(buffer, req.headers['content-type']);
    Object.assign(student, value);
    sendJson(res, 200, student);
});

route('DELETE', '/api/students/:id', (req, res, params) => {
    const index = students.findIndex((item) => item.id === parseId(params.id));
    if (index === -1) return sendJson(res, 404, { error: 'Студент не найден', id: params.id });
    const [removed] = students.splice(index, 1);
    sendJson(res, 200, { deleted: true, id: removed.id });
});

// ---------- Параметры пути и query ----------

route('GET', '/users/:id', (req, res, params) => {
    sendJson(res, 200, { route: '/users/:id', id: params.id });
});

route('GET', '/users/:userId/posts/:postId', (req, res, params) => {
    sendJson(res, 200, { route: '/users/:userId/posts/:postId', ...params });
});

route('GET', '/search', (req, res, params, query) => {
    const q = query.q || '';
    const limit = Number(query.limit) || 10; // значения по умолчанию
    sendJson(res, 200, { q, limit, results: [`результат по запросу "${q}"`] });
});

// ---------- Диспетчер ----------

const server = http.createServer(async (req, res) => {
    res.on('finish', () => log(req, res.statusCode));

    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    let pathname;
    try {
        pathname = decodeURIComponent(url.pathname);
    } catch (err) {
        return sendJson(res, 400, { error: 'Некорректный URL' });
    }
    const query = Object.fromEntries(url.searchParams);
    const method = req.method === 'HEAD' ? 'GET' : req.method;

    const matchedByPath = routes.filter((item) => item.regex.test(pathname));
    const match = matchedByPath.find((item) => item.method === method);

    if (!match) {
        if (matchedByPath.length > 0) {
            // Путь существует, но метод не поддерживается.
            res.setHeader('Allow', matchedByPath.map((item) => item.method).join(', '));
            return sendJson(res, 405, {
                error: 'Method Not Allowed',
                allowed: matchedByPath.map((item) => item.method)
            });
        }
        return sendJson(res, 404, { error: 'Not Found', path: pathname });
    }

    const values = pathname.match(match.regex).slice(1);
    const params = Object.fromEntries(match.keys.map((key, index) => [key, values[index]]));

    try {
        await match.handler(req, res, params, query);
    } catch (err) {
        sendJson(res, err.status || 500, { error: err.message });
    }
});

server.listen(PORT, () => {
    console.log(`Сервер маршрутизации запущен на порту ${PORT}`);
});
