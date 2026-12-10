// Общие константы и вспомогательные функции для лабораторной работы № 15.
// Все серверы построены на Koa.js, поэтому middleware возвращают async-функции (ctx, next).

const GROUP = '478';

// Ошибка с HTTP-статусом. Её перехватывает middleware обработки ошибок
// и отдаёт клиенту JSON-ответ с нужным кодом.
class HttpError extends Error {
    constructor(status, message, details) {
        super(message);
        this.name = 'HttpError';
        this.status = status;
        if (details) this.details = details;
    }
}

const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isNonEmptyString = (value) => typeof value === 'string' && value.trim() !== '';

// Читает JSON-тело запроса и кладёт результат в ctx.request.body.
// Некорректный JSON превращается в ошибку 400, а не в падение сервера.
function jsonBody() {
    return async (ctx, next) => {
        if (!['POST', 'PUT', 'PATCH'].includes(ctx.method)) return next();

        const chunks = [];
        for await (const chunk of ctx.req) chunks.push(chunk);

        if (chunks.length === 0) {
            ctx.request.body = {};
            return next();
        }

        const raw = Buffer.concat(chunks).toString('utf8');
        try {
            ctx.request.body = JSON.parse(raw);
        } catch {
            throw new HttpError(400, 'Некорректный JSON в теле запроса');
        }

        return next();
    };
}

// Единый обработчик ошибок: любое исключение превращается в JSON-ответ.
function errorMiddleware() {
    return async (ctx, next) => {
        try {
            await next();

            // Маршрут не найден и ответ ещё не сформирован.
            if (ctx.status === 404 && (ctx.body === undefined || ctx.body === null)) {
                ctx.status = 404;
                ctx.body = {
                    error: `Маршрут не найден: ${ctx.method} ${ctx.path}`,
                    status: '404'
                };
            }
        } catch (err) {
            const status = Number.isInteger(err.status) ? err.status : 500;

            ctx.status = status;
            ctx.body = {
                error: status === 500 ? 'Внутренняя ошибка сервера' : err.message,
                status: String(status)
            };
            if (err.details) ctx.body.details = err.details;

            if (status >= 500) {
                console.error(`[${formatDateTime()}] Ошибка ${status}:`, err.message);
            }
        }
    };
}

// Логирование запросов: время начала, метод, путь и длительность обработки.
function loggerMiddleware() {
    return async (ctx, next) => {
        const startedAt = new Date();
        const startedNs = process.hrtime.bigint();

        try {
            await next();
        } finally {
            const durationMs = Number(process.hrtime.bigint() - startedNs) / 1e6;
            console.log(
                `[${formatDateTime(startedAt)}] ${ctx.method} ${ctx.path} - ${durationMs.toFixed(0)}ms`
            );
        }
    };
}

// Авторизация защищённых маршрутов по заголовку Authorization.
function authMiddleware(protectedPrefix = '/protected') {
    return async (ctx, next) => {
        if (!ctx.path.startsWith(protectedPrefix)) return next();

        const authorization = ctx.get('Authorization');
        if (!authorization) {
            throw new HttpError(401, 'Требуется заголовок Authorization');
        }

        ctx.state.authorization = authorization;
        return next();
    };
}

// Формат даты и времени в локальном часовом поясе: ГГГГ-ММ-ДД ЧЧ:ММ:СС
function formatDateTime(date = new Date()) {
    const pad = (value) => String(value).padStart(2, '0');
    return [
        date.getFullYear(),
        pad(date.getMonth() + 1),
        pad(date.getDate())
    ].join('-') + ' ' + [
        pad(date.getHours()),
        pad(date.getMinutes()),
        pad(date.getSeconds())
    ].join(':');
}

// Экранирование текста перед вставкой в HTML-страницу.
function escapeHtml(value) {
    return String(value)
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');
}

// Разбор ID из параметра URL.
function parseId(value) {
    const id = Number(value);
    if (!Number.isInteger(id) || id <= 0) {
        throw new HttpError(400, 'ID должен быть положительным целым числом');
    }
    return id;
}

// Валидация пользователя для REST API задания 2.
function validateUser(payload) {
    if (!isPlainObject(payload)) {
        throw new HttpError(400, 'Тело запроса должно быть JSON-объектом');
    }

    const errors = [];
    if (!isNonEmptyString(payload.name)) errors.push('Поле "name" обязательно и должно быть непустой строкой');
    if (!isNonEmptyString(payload.group)) errors.push('Поле "group" обязательно и должно быть непустой строкой');

    if (errors.length) throw new HttpError(400, 'Некорректные данные пользователя', errors);

    return {
        name: payload.name.trim(),
        group: payload.group.trim()
    };
}

// Разбор номера группы вида "ББМО-01-23": код, номер и год набора.
function parseGroup(group) {
    const match = /^([А-ЯЁA-Z]+)-(\d{1,3})-(\d{2})$/i.exec(String(group).trim());
    if (!match) return null;

    return {
        code: match[1].toUpperCase(),
        number: Number(match[2]),
        year: 2000 + Number(match[3])
    };
}

// Курс, вычисленный по номеру группы и текущему учебному году.
function courseFromGroup(group, now = new Date()) {
    const info = parseGroup(group);
    if (!info) return null;

    const academicYear = now.getMonth() >= 8 ? now.getFullYear() + 1 : now.getFullYear();
    const course = academicYear - info.year;
    return Math.min(4, Math.max(1, course));
}

// Валидация студента. При partial=true проверяются только переданные поля
// (используется для PUT-обновления).
function validateStudent(payload, { partial = false } = {}) {
    if (!isPlainObject(payload)) {
        throw new HttpError(400, 'Тело запроса должно быть JSON-объектом');
    }

    const errors = [];
    const data = {};

    if (!partial || payload.name !== undefined) {
        if (!isNonEmptyString(payload.name)) errors.push('Поле "name" обязательно и должно быть непустой строкой');
        else data.name = payload.name.trim();
    }

    if (!partial || payload.group !== undefined) {
        if (!isNonEmptyString(payload.group)) errors.push('Поле "group" обязательно и должно быть непустой строкой');
        else data.group = payload.group.trim();
    }

    if (payload.course !== undefined) {
        const course = Number(payload.course);
        if (!Number.isInteger(course) || course < 1 || course > 4) {
            errors.push('Поле "course" должно быть целым числом от 1 до 4');
        } else {
            data.course = course;
        }
    }

    if (errors.length) throw new HttpError(400, 'Некорректные данные студента', errors);

    if (partial && Object.keys(data).length === 0) {
        throw new HttpError(400, 'Не передано ни одного поля для обновления');
    }

    return data;
}

// Простое хранилище в памяти с автоинкрементным ID.
function createStore(seed = [], { notFoundMessage = (id) => `Запись с id=${id} не найдена` } = {}) {
    const items = seed.map((item) => ({ ...item }));
    let nextId = items.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1;

    return {
        list() {
            return items.map((item) => ({ ...item }));
        },
        find(id) {
            const item = items.find((entry) => entry.id === id);
            if (!item) throw new HttpError(404, notFoundMessage(id));
            return { ...item };
        },
        create(data) {
            const item = { ...data, id: nextId++ };
            items.push(item);
            return { ...item };
        },
        update(id, changes) {
            const index = items.findIndex((entry) => entry.id === id);
            if (index === -1) throw new HttpError(404, notFoundMessage(id));

            items[index] = { ...items[index], ...changes };
            return { ...items[index] };
        },
        remove(id) {
            const index = items.findIndex((entry) => entry.id === id);
            if (index === -1) throw new HttpError(404, notFoundMessage(id));

            const [removed] = items.splice(index, 1);
            return { ...removed };
        },
        get size() {
            return items.length;
        }
    };
}

// Разбор целочисленного query-параметра с проверкой диапазона.
function parseIntegerQuery(value, { name, defaultValue, min = 0, max = Number.MAX_SAFE_INTEGER }) {
    if (value === undefined) return defaultValue;
    if (Array.isArray(value)) throw new HttpError(400, `Параметр "${name}" должен быть указан один раз`);
    if (String(value).trim() === '') throw new HttpError(400, `Параметр "${name}" не должен быть пустым`);

    const number = Number(value);
    if (!Number.isInteger(number) || number < min || number > max) {
        throw new HttpError(400, `Параметр "${name}" должен быть целым числом от ${min} до ${max}`);
    }
    return number;
}

// Разбор параметра сортировки: "name" (по возрастанию) или "-name" (по убыванию).
function parseSort(value, allowedFields, defaultField = 'id') {
    if (value === undefined) return { field: defaultField, direction: 1 };
    if (Array.isArray(value)) throw new HttpError(400, 'Параметр "sort" должен быть указан один раз');

    const raw = String(value).trim();
    const direction = raw.startsWith('-') ? -1 : 1;
    const field = direction === -1 ? raw.slice(1) : raw;

    if (!allowedFields.includes(field)) {
        throw new HttpError(
            400,
            `Параметр "sort" должен быть одним из полей: ${allowedFields.join(', ')} (можно с префиксом "-")`
        );
    }

    return { field, direction };
}

module.exports = {
    GROUP,
    HttpError,
    jsonBody,
    errorMiddleware,
    loggerMiddleware,
    authMiddleware,
    formatDateTime,
    escapeHtml,
    parseId,
    validateUser,
    parseGroup,
    courseFromGroup,
    validateStudent,
    createStore,
    parseIntegerQuery,
    parseSort
};
