// Хранилище книг в памяти + генерация 100 тестовых книг на основе номера группы.
// Данные детерминированы: одинаковый номер группы даёт одинаковый набор книг.

const { SEED_GROUP } = require('../config');
const { HttpError } = require('../errors');

const SEED_COUNT = 100;

// ---------- Детерминированный генератор случайных чисел ----------

function hashString(text) {
    let hash = 2166136261;
    for (let i = 0; i < text.length; i += 1) {
        hash ^= text.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
}

function mulberry32(seed) {
    let state = seed;
    return function random() {
        state |= 0;
        state = (state + 0x6D2B79F5) | 0;
        let t = Math.imul(state ^ (state >>> 15), 1 | state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// ---------- Справочники для генерации ----------

const CLASSIC_BOOKS = [
    { title: 'Война и мир', author: 'Лев Толстой', year: 1869, genre: 'роман' },
    { title: 'Преступление и наказание', author: 'Фёдор Достоевский', year: 1866, genre: 'роман' },
    { title: 'Мастер и Маргарита', author: 'Михаил Булгаков', year: 1967, genre: 'роман' },
    { title: 'Евгений Онегин', author: 'Александр Пушкин', year: 1833, genre: 'поэзия' },
    { title: 'Отцы и дети', author: 'Иван Тургенев', year: 1862, genre: 'роман' },
    { title: 'Обломов', author: 'Иван Гончаров', year: 1859, genre: 'роман' },
    { title: 'Тихий Дон', author: 'Михаил Шолохов', year: 1928, genre: 'роман' },
    { title: 'Собачье сердце', author: 'Михаил Булгаков', year: 1925, genre: 'фантастика' },
    { title: 'Дюна', author: 'Фрэнк Герберт', year: 1965, genre: 'фантастика' },
    { title: '1984', author: 'Джордж Оруэлл', year: 1949, genre: 'фантастика' }
];

const TITLE_PREFIXES = [
    'Тайна', 'Хроники', 'Песнь', 'Ветер', 'Тень', 'Сердце', 'Дорога',
    'Сказание', 'Голос', 'Пламя', 'Сад', 'Дом', 'Город', 'Море', 'Звезда',
    'Письма', 'Ключ', 'Остров', 'Легенда', 'Время'
];

const TITLE_SUFFIXES = [
    'старого дома', 'северного ветра', 'утраченных надежд', 'тихой реки',
    'последнего лета', 'чужой планеты', 'белого города', 'забытых книг',
    'красной луны', 'степных дорог', 'маленького театра', 'подземного сада',
    'далёких звёзд', 'осеннего света', 'молчаливого леса', 'железного моста',
    'тёплого снега', 'двух миров', 'нового дня', 'вечной зимы'
];

const FIRST_NAMES = [
    'Александр', 'Мария', 'Иван', 'Елена', 'Дмитрий', 'Анна', 'Сергей',
    'Ольга', 'Михаил', 'Наталья', 'Павел', 'Ирина', 'Кирилл', 'Татьяна',
    'Андрей', 'Светлана', 'Николай', 'Ксения', 'Артём', 'Полина'
];

const LAST_NAMES = [
    'Волков', 'Соколова', 'Морозов', 'Лебедева', 'Орлов', 'Кузнецова',
    'Зайцев', 'Павлова', 'Медведев', 'Никитина', 'Смирнов', 'Ветрова',
    'Крылов', 'Романова', 'Белов', 'Громова', 'Тихонов', 'Соловьёва',
    'Егоров', 'Мельникова'
];

const GENRES = [
    'роман', 'фантастика', 'детектив', 'исторический роман', 'поэзия',
    'приключения', 'научная фантастика', 'фэнтези', 'биография', 'философия'
];

const REVIEW_USERS = ['Читатель', 'Анна', 'Игорь', 'Марина', 'Олег', 'Дарья'];

const REVIEW_COMMENTS = [
    'Отличная книга, не мог оторваться.',
    'Интересный сюжет, рекомендую.',
    'Немного затянуто, но в целом хорошо.',
    'Одна из лучших книг в этом жанре.',
    'Буду перечитывать.',
    'Неожиданная развязка.'
];

// ---------- Состояние хранилища ----------

const books = [];
let nextBookId = 1;
let nextReviewId = 1;

function makeIsbn(randomInt, used) {
    for (;;) {
        const base = `9785${String(randomInt(0, 999)).padStart(3, '0')}${String(randomInt(0, 99999)).padStart(5, '0')}`;
        let sum = 0;
        for (let i = 0; i < 12; i += 1) {
            sum += Number(base[i]) * (i % 2 === 0 ? 1 : 3);
        }
        const checkDigit = (10 - (sum % 10)) % 10;
        const isbn = `978-5-${base.slice(4, 7)}-${base.slice(7, 12)}-${checkDigit}`;
        if (!used.has(isbn)) {
            used.add(isbn);
            return isbn;
        }
    }
}

function makeBook({ title, author, year, genre, isbn, totalCopies, availableCopies }) {
    const book = {
        id: nextBookId,
        title,
        author,
        year,
        genre,
        isbn,
        totalCopies,
        availableCopies,
        reviews: [],
        createdAt: new Date().toISOString()
    };
    nextBookId += 1;
    return book;
}

function seedBooks() {
    const random = mulberry32(hashString(SEED_GROUP));
    const int = (min, max) => min + Math.floor(random() * (max - min + 1));
    const pick = (arr) => arr[Math.floor(random() * arr.length)];

    const usedIsbns = new Set();
    const usedTitles = new Set();

    const addBookToSeed = (raw) => {
        const totalCopies = int(1, 5);
        books.push(makeBook({
            ...raw,
            isbn: makeIsbn(int, usedIsbns),
            totalCopies,
            availableCopies: int(0, totalCopies)
        }));
    };

    for (const classic of CLASSIC_BOOKS) {
        usedTitles.add(classic.title);
        addBookToSeed(classic);
    }

    while (books.length < SEED_COUNT) {
        const baseTitle = `${pick(TITLE_PREFIXES)} ${pick(TITLE_SUFFIXES)}`;
        let title = baseTitle;
        let copyNumber = 2;
        while (usedTitles.has(title)) {
            title = `${baseTitle} ${copyNumber}`;
            copyNumber += 1;
        }
        usedTitles.add(title);

        addBookToSeed({
            title,
            author: `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`,
            year: int(1850, 2025),
            genre: pick(GENRES)
        });
    }

    // Несколько отзывов читателей, чтобы GET /api/books/:id был нагляднее.
    for (const book of books) {
        if (book.id % 7 === 0) {
            const reviewCount = int(1, 3);
            for (let i = 0; i < reviewCount; i += 1) {
                book.reviews.push({
                    id: nextReviewId,
                    user: pick(REVIEW_USERS),
                    rating: int(3, 5),
                    comment: pick(REVIEW_COMMENTS),
                    createdAt: new Date().toISOString()
                });
                nextReviewId += 1;
            }
        }
    }
}

seedBooks();

// ---------- CRUD ----------

function listBooks() {
    return books;
}

function findBook(id) {
    return books.find((book) => book.id === id);
}

function findDuplicate(title, author, excludeId = null) {
    const normalize = (value) => String(value).trim().toLowerCase();
    return books.find((book) =>
        book.id !== excludeId &&
        normalize(book.title) === normalize(title) &&
        normalize(book.author) === normalize(author)
    );
}

function addBook(data) {
    const usedIsbns = new Set(books.map((book) => book.isbn));
    const randomInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
    const totalCopies = data.totalCopies ?? 1;

    const book = makeBook({
        title: data.title,
        author: data.author,
        year: data.year,
        genre: data.genre || 'не указан',
        isbn: makeIsbn(randomInt, usedIsbns),
        totalCopies,
        availableCopies: totalCopies
    });

    books.push(book);
    return book;
}

function updateBook(id, patch) {
    const book = findBook(id);
    if (!book) return null;

    const borrowed = book.totalCopies - book.availableCopies;
    Object.assign(book, patch);

    if (patch.totalCopies !== undefined) {
        book.availableCopies = Math.max(0, patch.totalCopies - borrowed);
    }

    return book;
}

function deleteBook(id) {
    const index = books.findIndex((book) => book.id === id);
    if (index === -1) return false;
    books.splice(index, 1);
    return true;
}

function addReview(bookId, { user, rating, comment }) {
    const book = findBook(bookId);
    if (!book) return null;

    const review = {
        id: nextReviewId,
        user,
        rating,
        comment: comment || '',
        createdAt: new Date().toISOString()
    };
    nextReviewId += 1;
    book.reviews.push(review);
    return review;
}

function averageRating(book) {
    if (!book.reviews.length) return 0;
    return book.reviews.reduce((sum, review) => sum + review.rating, 0) / book.reviews.length;
}

// ---------- Фильтрация, сортировка, статистика ----------

const SORT_FIELDS = ['title', 'author', 'year', 'genre'];

function filterBooks(query) {
    let result = books.slice();
    const { author, year, yearFrom, yearTo, search, sort } = query;

    if (author) {
        const value = String(author).toLowerCase();
        result = result.filter((book) => book.author.toLowerCase().includes(value));
    }

    if (year !== undefined) {
        const value = Number(year);
        if (!Number.isInteger(value)) throw new HttpError(400, 'Параметр year должен быть целым числом');
        result = result.filter((book) => book.year === value);
    }

    if (yearFrom !== undefined || yearTo !== undefined) {
        const from = yearFrom !== undefined ? Number(yearFrom) : -Infinity;
        const to = yearTo !== undefined ? Number(yearTo) : Infinity;
        if (Number.isNaN(from) || Number.isNaN(to)) {
            throw new HttpError(400, 'Параметры yearFrom и yearTo должны быть числами');
        }
        result = result.filter((book) => book.year >= from && book.year <= to);
    }

    if (search) {
        const value = String(search).toLowerCase();
        result = result.filter((book) =>
            book.title.toLowerCase().includes(value) || book.author.toLowerCase().includes(value)
        );
    }

    if (sort) {
        const raw = String(sort);
        const descending = raw.startsWith('-');
        const field = descending ? raw.slice(1) : raw;

        if (!SORT_FIELDS.includes(field)) {
            throw new HttpError(400, `Недопустимое поле сортировки: ${field}. Доступно: ${SORT_FIELDS.join(', ')}`);
        }

        result.sort((a, b) => {
            const comparison = field === 'year'
                ? a.year - b.year
                : String(a[field]).localeCompare(String(b[field]), 'ru');
            return descending ? -comparison : comparison;
        });
    }

    return result;
}

function getStats() {
    const byAuthor = {};
    const byGenre = {};
    let oldestYear = null;
    let newestYear = null;

    for (const book of books) {
        byAuthor[book.author] = (byAuthor[book.author] || 0) + 1;
        byGenre[book.genre] = (byGenre[book.genre] || 0) + 1;
        oldestYear = oldestYear === null ? book.year : Math.min(oldestYear, book.year);
        newestYear = newestYear === null ? book.year : Math.max(newestYear, book.year);
    }

    return {
        total: books.length,
        byAuthor,
        byGenre,
        oldestYear,
        newestYear,
        availableBooks: books.filter((book) => book.availableCopies > 0).length
    };
}

module.exports = {
    listBooks,
    findBook,
    findDuplicate,
    addBook,
    updateBook,
    deleteBook,
    addReview,
    averageRating,
    filterBooks,
    getStats
};
