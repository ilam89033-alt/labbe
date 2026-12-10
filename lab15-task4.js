// Лабораторная работа № 15, задание 4 (сложный уровень).
// API для управления студентами: фильтрация по query-параметру group,
// получение по ID и полный набор CRUD-операций.

const Koa = require('koa');
const Router = require('@koa/router');

const {
    GROUP,
    HttpError,
    jsonBody,
    errorMiddleware,
    createStore,
    validateStudent,
    courseFromGroup,
    parseId
} = require('./lab15-utils');

const PORT = Number(process.env.PORT) || 3000;

const app = new Koa();
const router = new Router();

// Студенты в памяти: id, имя, группа, курс
const students = createStore(
    [
        { id: 1, name: 'Анна Смирнова', group: GROUP, course: 3 },
        { id: 2, name: 'Пётр Кузнецов', group: 'ББМО-02-23', course: 2 },
        { id: 3, name: 'Ольга Иванова', group: GROUP, course: 1 }
    ],
    { notFoundMessage: (id) => `Студент с id=${id} не найден` }
);

// GET /students?group=ББМО-01-23 — список всех студентов или фильтр по группе
router.get('/students', (ctx) => {
    const { group } = ctx.query;
    let list = students.list();

    if (group !== undefined) {
        if (Array.isArray(group) || String(group).trim() === '') {
            throw new HttpError(400, 'Параметр "group" должен быть непустой строкой');
        }

        const needle = String(group).trim().toLowerCase();
        list = list.filter((student) => student.group.toLowerCase() === needle);
    }

    ctx.body = list;
});

// GET /students/:id — конкретный студент
router.get('/students/:id', (ctx) => {
    ctx.body = students.find(parseId(ctx.params.id));
});

// POST /students — добавление студента
router.post('/students', (ctx) => {
    const data = validateStudent(ctx.request.body);

    // Если курс не передан, вычисляем его по номеру группы
    if (data.course === undefined) {
        const course = courseFromGroup(data.group);
        if (course === null) {
            throw new HttpError(400, 'Не удалось определить курс по номеру группы: укажите поле "course"');
        }
        data.course = course;
    }

    const student = students.create(data);
    ctx.status = 201;
    ctx.body = student;
});

// PUT /students/:id — обновление переданных полей
router.put('/students/:id', (ctx) => {
    const id = parseId(ctx.params.id);
    students.find(id); // 404, если студента нет

    const changes = validateStudent(ctx.request.body, { partial: true });
    ctx.body = students.update(id, changes);
});

// DELETE /students/:id — удаление студента
router.delete('/students/:id', (ctx) => {
    const removed = students.remove(parseId(ctx.params.id));
    ctx.body = {
        message: `Студент с id=${removed.id} удалён`,
        student: removed
    };
});

app.use(errorMiddleware());
app.use(jsonBody());
app.use(router.routes());
app.use(router.allowedMethods());

app.listen(PORT, () => {
    console.log(`Сервер задания 4 запущен: http://localhost:${PORT}/students`);
});
