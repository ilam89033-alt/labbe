// Задания 2, 4, 5: REST API для работы с книгами.
// Все маршруты защищены JWT (middleware authenticate подключён в server.js).

const express = require('express');
const multer = require('multer');

const { CACHE_TTL_MS } = require('../config');
const { HttpError } = require('../errors');
const { validate, bookCreateSchema, bookUpdateSchema, reviewSchema } = require('../validation');
const store = require('../data/store');
const { parseCsv, toCsv } = require('../utils');
const { cache } = require('../middleware/cache');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Кэширование GET-ответов на 5 минут (задание 5).
const cacheMiddleware = cache(CACHE_TTL_MS);
router.use(cacheMiddleware);

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 1024 * 1024 } // 1 МБ
});

function invalidateCache() {
    cacheMiddleware.invalidate();
}

function parseId(value) {
    const id = Number(value);
    if (!Number.isInteger(id) || id < 1) {
        throw new HttpError(400, 'ID должен быть положительным целым числом');
    }
    return id;
}

function parsePositiveInt(value, name, defaultValue, max) {
    if (value === undefined) return defaultValue;
    const number = Number(value);
    if (!Number.isInteger(number) || number < 1 || number > max) {
        throw new HttpError(400, `Параметр ${name} должен быть целым числом от 1 до ${max}`);
    }
    return number;
}

// ---------- Специальные маршруты (должны идти раньше /:id) ----------

// Задание 2: поиск книг по автору.
router.get('/search', (req, res) => {
    const { author } = req.query;
    if (!author) {
        throw new HttpError(400, 'Параметр author обязателен: /api/books/search?author=Толстой');
    }

    const value = String(author).toLowerCase();
    const result = store.listBooks().filter((book) => book.author.toLowerCase().includes(value));
    res.json(result);
});

// Задание 4: статистика по книгам.
router.get('/stats', (req, res) => {
    res.json(store.getStats());
});

// Задание 5: экспорт книг в CSV или JSON.
router.get('/export', (req, res) => {
    const format = String(req.query.format || 'json').toLowerCase();
    if (!['json', 'csv'].includes(format)) {
        throw new HttpError(400, "Параметр format должен быть 'json' или 'csv'");
    }

    const books = store.listBooks();

    if (format === 'json') {
        res.set('Content-Disposition', 'attachment; filename="books.json"');
        return res.json(books);
    }

    const header = ['id', 'title', 'author', 'year', 'genre', 'isbn', 'totalCopies', 'availableCopies'];
    const rows = [header, ...books.map((book) => header.map((field) => book[field]))];

    res.set('Content-Type', 'text/csv; charset=utf-8');
    res.set('Content-Disposition', 'attachment; filename="books.csv"');
    return res.send('\uFEFF' + toCsv(rows));
});

// Задание 5: импорт книг из CSV-файла (поле формы "file").
router.post('/import', upload.single('file'), (req, res) => {
    if (!req.file) {
        throw new HttpError(400, 'Файл не загружен: ожидается CSV в поле "file"');
    }

    const text = req.file.buffer.toString('utf8').replace(/^\uFEFF/, '');
    const rows = parseCsv(text);
    if (rows.length < 2) {
        throw new HttpError(400, 'CSV-файл пуст или не содержит строк с данными');
    }

    const header = rows[0].map((cell) => cell.trim().toLowerCase());
    for (const required of ['title', 'author', 'year']) {
        if (!header.includes(required)) {
            throw new HttpError(400, `В CSV отсутствует обязательная колонка "${required}"`);
        }
    }
    const column = (name) => header.indexOf(name);
    const cell = (row, name) => {
        const index = column(name);
        return index >= 0 ? row[index] : undefined;
    };

    let imported = 0;
    let skipped = 0;
    const errors = [];

    for (let i = 1; i < rows.length; i += 1) {
        const raw = {
            title: cell(rows[i], 'title'),
            author: cell(rows[i], 'author'),
            year: cell(rows[i], 'year')
        };
        const genre = cell(rows[i], 'genre');
        const totalCopies = cell(rows[i], 'totalCopies');
        if (genre) raw.genre = genre;
        if (totalCopies) raw.totalCopies = totalCopies;

        try {
            const data = validate(bookCreateSchema, raw);
            if (store.findDuplicate(data.title, data.author)) {
                skipped += 1;
                errors.push(`Строка ${i + 1}: книга "${data.title}" уже существует`);
                continue;
            }
            store.addBook(data);
            imported += 1;
        } catch (err) {
            skipped += 1;
            errors.push(`Строка ${i + 1}: ${err.details ? err.details.join('; ') : err.message}`);
        }
    }

    if (imported > 0) invalidateCache();

    res.status(imported > 0 ? 201 : 400).json({
        message: `Импортировано книг: ${imported}, пропущено: ${skipped}`,
        imported,
        skipped,
        errors
    });
});

// Задание 5: рекомендации книг на основе жанра.
router.get('/recommendations', (req, res) => {
    const limit = parsePositiveInt(req.query.limit, 'limit', 5, 50);
    const requestedGenre = req.query.genre ? String(req.query.genre) : null;
    const books = store.listBooks();

    if (requestedGenre) {
        const matches = books.filter((book) => book.genre.toLowerCase() === requestedGenre.toLowerCase());
        if (!matches.length) {
            throw new HttpError(404, `Книги жанра "${requestedGenre}" не найдены`);
        }
        const sorted = matches.sort((a, b) =>
            store.averageRating(b) - store.averageRating(a) || b.year - a.year
        );
        res.set('X-Recommendation-Genre', encodeURIComponent(requestedGenre));
        return res.json(sorted.slice(0, limit));
    }

    const stats = store.getStats();
    const [topGenre] = Object.entries(stats.byGenre).sort((a, b) => b[1] - a[1])[0];
    const matches = books.filter((book) => book.genre === topGenre && book.availableCopies > 0);

    res.set('X-Recommendation-Genre', encodeURIComponent(topGenre));
    return res.json(matches.slice(0, limit));
});

// Задание 5: список доступных книг.
router.get('/available', (req, res) => {
    res.json(store.listBooks().filter((book) => book.availableCopies > 0));
});

// ---------- CRUD ----------

// Задание 4: список книг с фильтрацией, пагинацией, сортировкой и поиском.
// Без параметров page/limit возвращается простой JSON-массив (задание 2).
router.get('/', (req, res) => {
    const filtered = store.filterBooks(req.query);
    const hasPagination = req.query.page !== undefined || req.query.limit !== undefined;

    if (!hasPagination) {
        return res.json(filtered);
    }

    const page = parsePositiveInt(req.query.page, 'page', 1, 1_000_000);
    const limit = parsePositiveInt(req.query.limit, 'limit', 10, 100);
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const start = (page - 1) * limit;

    return res.json({
        data: filtered.slice(start, start + limit),
        pagination: { page, limit, total, totalPages }
    });
});

// Задание 5: добавление книги доступно только администратору.
router.post('/', requireAdmin, (req, res) => {
    const data = validate(bookCreateSchema, req.body);

    if (store.findDuplicate(data.title, data.author)) {
        throw new HttpError(409, 'Книга с таким названием и автором уже существует');
    }

    const book = store.addBook(data);
    invalidateCache();
    res.status(201).json(book);
});

// Задание 2: получение книги по ID (вместе с отзывами читателей).
router.get('/:id', (req, res) => {
    const id = parseId(req.params.id);
    const book = store.findBook(id);
    if (!book) throw new HttpError(404, 'Книга не найдена');
    res.json(book);
});

// Задание 2: обновление книги.
router.put('/:id', (req, res) => {
    const id = parseId(req.params.id);
    const book = store.findBook(id);
    if (!book) throw new HttpError(404, 'Книга не найдена');

    const data = validate(bookUpdateSchema, req.body);
    const title = data.title ?? book.title;
    const author = data.author ?? book.author;

    if (store.findDuplicate(title, author, id)) {
        throw new HttpError(409, 'Книга с таким названием и автором уже существует');
    }

    const updated = store.updateBook(id, data);
    invalidateCache();
    res.json(updated);
});

// Задание 5: удаление книги доступно только администратору.
router.delete('/:id', requireAdmin, (req, res) => {
    const id = parseId(req.params.id);
    if (!store.deleteBook(id)) {
        throw new HttpError(404, 'Книга не найдена');
    }
    invalidateCache();
    res.json({ message: 'Книга успешно удалена', id });
});

// Задание 5: добавление отзыва к книге.
router.post('/:id/reviews', (req, res) => {
    const id = parseId(req.params.id);
    if (!store.findBook(id)) throw new HttpError(404, 'Книга не найдена');

    const data = validate(reviewSchema, req.body);
    const review = store.addReview(id, {
        user: req.user.name,
        rating: data.rating,
        comment: data.comment
    });

    invalidateCache();
    res.status(201).json(review);
});

module.exports = router;
