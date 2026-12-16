// Лабораторная работа № 15, задание 2 (средний уровень).
// REST API для управления пользователями: GET, POST, PUT, DELETE.
// Ошибки: 404 для несуществующего пользователя, 400 для невалидных данных.

const Koa = require('koa');
const Router = require('@koa/router');

const {
    GROUP,
    jsonBody,
    errorMiddleware,
    createStore,
    validateUser,
    parseId
} = require('./lab15-utils');

const PORT = Number(process.env.PORT) || 3000;

const app = new Koa();
const router = new Router({ prefix: '/api' });

// Хранилище пользователей в памяти (данные живут, пока запущен сервер)
const users = createStore(
    [{ id: 1, name: 'Иванов Иван', group: GROUP }],
    { notFoundMessage: (id) => `Пользователь с id=${id} не найден` }
);

// GET /api/users — список всех пользователей
router.get('/users', (ctx) => {
    ctx.body = users.list();
});

// GET /api/users/:id — один пользователь
router.get('/users/:id', (ctx) => {
    ctx.body = users.find(parseId(ctx.params.id));
});

// POST /api/users — создание пользователя
router.post('/users', (ctx) => {
    const user = users.create(validateUser(ctx.request.body));
    ctx.status = 201;
    ctx.body = user;
});

// PUT /api/users/:id — полное обновление пользователя
router.put('/users/:id', (ctx) => {
    const id = parseId(ctx.params.id);
    users.find(id); // сначала проверяем существование, чтобы вернуть 404

    const data = validateUser(ctx.request.body);
    ctx.body = users.update(id, data);
});

// DELETE /api/users/:id — удаление пользователя
router.delete('/users/:id', (ctx) => {
    const removed = users.remove(parseId(ctx.params.id));
    ctx.body = {
        message: `Пользователь с id=${removed.id} удалён`,
        user: removed
    };
});

// Порядок важен: обработчик ошибок стоит первым и ловит всё ниже.
app.use(errorMiddleware());
app.use(jsonBody());
app.use(router.routes());
app.use(router.allowedMethods());

app.listen(PORT, () => {
    console.log(`Сервер задания 2 (REST API пользователей) запущен: http://localhost:${PORT}/api/users`);
});
