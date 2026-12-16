// Лабораторная работа № 15, задание 5 (экспертный уровень).
// Полноценное REST API студентов: генерация 50 записей по номеру группы,
// пагинация (limit/offset), сортировка (sort), поиск (search), CRUD и валидация.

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
    parseGroup,
    parseId,
    parseIntegerQuery,
    parseSort
} = require('./lab15-utils');

const PORT = Number(process.env.PORT) || 3000;

/* ------------------------------------------------------------------ */
/* Генерация тестовых данных                                          */
/* ------------------------------------------------------------------ */

// Детерминированный генератор случайных чисел: данные воспроизводимы
// от запуска к запуску.
function mulberry32(seed) {
    return function random() {
        seed |= 0;
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const MALE_FIRST_NAMES = ['Александр', 'Алексей', 'Дмитрий', 'Иван', 'Михаил', 'Никита', 'Павел', 'Сергей'];
const FEMALE_FIRST_NAMES = ['Анна', 'Анастасия', 'Екатерина', 'Мария', 'Наталья', 'Ольга', 'Софья', 'Татьяна'];
const MALE_LAST_NAMES = ['Иванов', 'Петров', 'Смирнов', 'Кузнецов', 'Попов', 'Соколов', 'Лебедев', 'Козлов'];
const FEMALE_LAST_NAMES = ['Иванова', 'Петрова', 'Смирнова', 'Кузнецова', 'Попова', 'Соколова', 'Лебедева', 'Козлова'];

// GROUP может быть коротким номером («478») без кода и года набора.
// Для генерации данных в этом случае используем шаблон из методички.
const baseGroup = parseGroup(GROUP) || { code: 'ББМО', number: 1, year: 2023 };

const GROUP_COUNT = 4;
const GROUP_YEAR = String(baseGroup.year % 100).padStart(2, '0');
const GROUPS = Array.from(
    { length: GROUP_COUNT },
    (_, index) => `${baseGroup.code}-${String(index + 1).padStart(2, '0')}-${GROUP_YEAR}`
);

const pick = (array, random) => array[Math.floor(random() * array.length)];

// 50 студентов: реалистичные имя и фамилия, разные группы, курс 1-4.
function generateStudents(count = 50) {
    const random = mulberry32(15); // seed = номер лабораторной работы
    const students = [];

    for (let index = 0; index < count; index++) {
        const isFemale = random() < 0.5;
        const firstName = pick(isFemale ? FEMALE_FIRST_NAMES : MALE_FIRST_NAMES, random);
        const lastName = pick(isFemale ? FEMALE_LAST_NAMES : MALE_LAST_NAMES, random);

        students.push({
            id: index + 1,
            name: `${lastName} ${firstName}`,
            group: GROUPS[index % GROUPS.length],
            course: (index % 4) + 1
        });
    }

    return students;
}

/* ------------------------------------------------------------------ */
/* Сервер                                                              */
/* ------------------------------------------------------------------ */

const app = new Koa();
const router = new Router();

const students = createStore(
    generateStudents(50),
    { notFoundMessage: (id) => `Студент с id=${id} не найден` }
);

const SORTABLE_FIELDS = ['id', 'name', 'group', 'course'];

// GET / — краткая справка по API
router.get('/', (ctx) => {
    ctx.body = {
        lab: 'Лабораторная работа № 15, задание 5',
        group: GROUP,
        endpoints: {
            'GET /students': 'limit, offset, sort, search, group',
            'GET /students/:id': 'один студент',
            'POST /students': 'создание',
            'PUT /students/:id': 'обновление',
            'DELETE /students/:id': 'удаление'
        },
        examples: [
            '/students?limit=5&offset=10',
            '/students?sort=-name',
            '/students?search=Ан&sort=name&limit=10'
        ]
    };
});

// GET /students — пагинация, сортировка, поиск и фильтр по группе
router.get('/students', (ctx) => {
    const limit = parseIntegerQuery(ctx.query.limit, {
        name: 'limit',
        defaultValue: 10,
        min: 1,
        max: 100
    });
    const offset = parseIntegerQuery(ctx.query.offset, {
        name: 'offset',
        defaultValue: 0,
        min: 0
    });
    const { field, direction } = parseSort(ctx.query.sort, SORTABLE_FIELDS);

    const { search, group } = ctx.query;
    if (Array.isArray(search)) throw new HttpError(400, 'Параметр "search" должен быть указан один раз');
    if (Array.isArray(group)) throw new HttpError(400, 'Параметр "group" должен быть указан один раз');

    const searchText = search === undefined ? '' : String(search).trim().toLowerCase();
    const groupText = group === undefined ? '' : String(group).trim().toLowerCase();

    let list = students.list();

    // Поиск по части имени без учёта регистра
    if (searchText) {
        list = list.filter((student) => student.name.toLowerCase().includes(searchText));
    }

    // Дополнительный фильтр по группе
    if (groupText) {
        list = list.filter((student) => student.group.toLowerCase() === groupText);
    }

    list.sort((left, right) => {
        const a = left[field];
        const b = right[field];
        const result = typeof a === 'string'
            ? a.localeCompare(b, 'ru', { sensitivity: 'base' })
            : a - b;

        // При равенстве сохраняем стабильный порядок по id
        return result !== 0 ? result * direction : left.id - right.id;
    });

    const total = list.length;
    const items = list.slice(offset, offset + limit);

    ctx.body = {
        total,
        limit,
        offset,
        count: items.length,
        items
    };
});

// GET /students/:id
router.get('/students/:id', (ctx) => {
    ctx.body = students.find(parseId(ctx.params.id));
});

// POST /students
router.post('/students', (ctx) => {
    const data = validateStudent(ctx.request.body);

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

// PUT /students/:id
router.put('/students/:id', (ctx) => {
    const id = parseId(ctx.params.id);
    students.find(id);

    const changes = validateStudent(ctx.request.body, { partial: true });
    ctx.body = students.update(id, changes);
});

// DELETE /students/:id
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
    console.log(`Сервер задания 5 запущен: http://localhost:${PORT}/students (${students.size} студентов)`);
});
