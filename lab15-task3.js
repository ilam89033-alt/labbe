// Лабораторная работа № 15, задание 3 (продвинутый уровень).
// Middleware для логирования запросов, обработки ошибок и авторизации.
// Дополнительно: маршрут /protected (только с Authorization) и /error (проверка обработчика).

const Koa = require('koa');
const Router = require('@koa/router');

const {
    GROUP,
    jsonBody,
    errorMiddleware,
    loggerMiddleware,
    authMiddleware,
    createStore
} = require('./lab15-utils');

const PORT = Number(process.env.PORT) || 3000;

const app = new Koa();
const router = new Router();

// Небольшое хранилище, чтобы показать логирование и на обычном API
const users = createStore(
    [
        { id: 1, name: 'Иванов Иван', group: GROUP },
        { id: 2, name: 'Сидоров Сидор', group: GROUP }
    ],
    { notFoundMessage: (id) => `Пользователь с id=${id} не найден` }
);

// GET / — описание доступных маршрутов
router.get('/', (ctx) => {
    ctx.body = {
        lab: 'Лабораторная работа № 15',
        group: GROUP,
        routes: [
            'GET /',
            'GET /api/users',
            'GET /protected (нужен заголовок Authorization)',
            'GET /error (намеренное исключение)'
        ]
    };
});

// GET /api/users — обычный маршрут, запрос к нему попадёт в лог
router.get('/api/users', (ctx) => {
    ctx.body = users.list();
});

// GET /protected — доступен только при наличии заголовка Authorization
router.get('/protected', (ctx) => {
    ctx.body = {
        message: 'Доступ к защищённому маршруту разрешён',
        authorization: ctx.state.authorization
    };
});

// GET /error — намеренно выбрасывает исключение
router.get('/error', () => {
    throw new Error('Тестовое исключение для проверки middleware обработки ошибок');
});

// 1. Обработчик ошибок (самый внешний middleware)
app.use(errorMiddleware());

// 2. Логирование каждого запроса
app.use(loggerMiddleware());

// 3. Разбор JSON-тела
app.use(jsonBody());

// 4. Авторизация защищённых маршрутов
app.use(authMiddleware('/protected'));

// 5. Маршруты
app.use(router.routes());
app.use(router.allowedMethods());

app.listen(PORT, () => {
    console.log(`Сервер задания 3 запущен: http://localhost:${PORT}`);
});
