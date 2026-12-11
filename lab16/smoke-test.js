// Проверка работающего сервера: node lab16/smoke-test.js
// Сервер должен быть запущен: npm run lab16

const BASE = process.env.BASE_URL || 'http://localhost:3000';

let passed = 0;
let failed = 0;

function check(name, condition, details = '') {
    if (condition) {
        passed += 1;
        console.log(`PASS  ${name}`);
    } else {
        failed += 1;
        console.log(`FAIL  ${name}${details ? ` — ${details}` : ''}`);
    }
}

async function request(path, options = {}) {
    const response = await fetch(BASE + path, options);
    const type = response.headers.get('content-type') || '';
    const body = type.includes('application/json') ? await response.json() : await response.text();
    return { response, body, headers: response.headers };
}

(async () => {
    try {
        // ---------- Задание 1 ----------
        let r = await request('/');
        check('GET / — HTML-страница', r.response.status === 200 &&
            r.body.includes('Лабораторная работа №16') && r.body.includes('ББМО-01-23'));

        r = await request('/about');
        check('GET /about', r.response.status === 200 && r.body.includes('Матусевич'));

        r = await request('/contacts');
        check('GET /contacts', r.response.status === 200 && r.body.includes('ilam89033@gmail.com'));

        // ---------- Задание 3: rate limit ----------
        check('Заголовки rate limit', r.headers.get('x-ratelimit-limit') === '100');

        // ---------- Задание 5: аутентификация ----------
        r = await request('/api/books');
        check('GET /api/books без токена → 401', r.response.status === 401);

        r = await request('/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: 'admin@library.ru', password: 'admin12345' })
        });
        check('POST /auth/login (admin) → токен', r.response.status === 200 && typeof r.body.token === 'string');
        const adminAuth = { Authorization: `Bearer ${r.body.token}` };

        r = await request('/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: 'reader@library.ru', password: 'reader12345' })
        });
        check('POST /auth/login (reader)', r.response.status === 200 && r.body.user.role === 'reader');
        const readerAuth = { Authorization: `Bearer ${r.body.token}` };

        r = await request('/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: 'admin@library.ru', password: 'wrong' })
        });
        check('Неверный пароль → 401', r.response.status === 401);

        // ---------- Задания 2 и 5 ----------
        r = await request('/api/books', { headers: adminAuth });
        check('GET /api/books → 100 книг', r.response.status === 200 && Array.isArray(r.body) && r.body.length === 100);
        check('У книг есть ISBN и наличие', r.body.every((book) => book.isbn && typeof book.availableCopies === 'number'));

        r = await request('/api/books/search?author=' + encodeURIComponent('Толстой'), { headers: adminAuth });
        check('GET /api/books/search?author=Толстой', r.response.status === 200 &&
            r.body.length >= 1 && r.body.every((book) => book.author.includes('Толстой')));

        r = await request('/api/books/1', { headers: adminAuth });
        check('GET /api/books/1', r.response.status === 200 && r.body.id === 1 && Array.isArray(r.body.reviews));

        r = await request('/api/books/999999', { headers: adminAuth });
        check('GET /api/books/999999 → 404', r.response.status === 404 && r.body.status === 404);

        // ---------- Задание 4: фильтры, сортировка, пагинация ----------
        r = await request('/api/books?sort=-year', { headers: adminAuth });
        check('Сортировка -year', r.response.status === 200 && r.body.length === 100 &&
            r.body[0].year >= r.body[r.body.length - 1].year);

        r = await request('/api/books?yearFrom=1900&yearTo=1950', { headers: adminAuth });
        check('Фильтр по диапазону лет', r.response.status === 200 &&
            r.body.every((book) => book.year >= 1900 && book.year <= 1950));

        r = await request('/api/books?search=' + encodeURIComponent('война'), { headers: adminAuth });
        check('Поиск по названию/автору', r.response.status === 200 && r.body.length >= 1);

        r = await request('/api/books?page=2&limit=5', { headers: adminAuth });
        check('Пагинация page=2&limit=5', r.response.status === 200 && r.body.data.length === 5 &&
            r.body.pagination.page === 2 && r.body.pagination.total === 100);

        r = await request('/api/books/stats', { headers: adminAuth });
        check('GET /api/books/stats', r.response.status === 200 && r.body.total === 100 &&
            r.body.byAuthor && r.body.byGenre);

        r = await request('/api/books/available', { headers: adminAuth });
        check('GET /api/books/available', r.response.status === 200 &&
            r.body.every((book) => book.availableCopies > 0));

        r = await request('/api/books/recommendations?genre=' + encodeURIComponent('фантастика'), { headers: adminAuth });
        check('GET /api/books/recommendations', r.response.status === 200 &&
            r.body.length >= 1 && r.body.every((book) => book.genre === 'фантастика'));

        r = await request('/api/books/export?format=csv', { headers: adminAuth });
        check('GET /api/books/export?format=csv', r.response.status === 200 &&
            (r.headers.get('content-type') || '').includes('text/csv') && r.body.startsWith('id,title'));

        // ---------- Кэширование ----------
        const cacheUrl = '/api/books?search=' + encodeURIComponent('кэш-тест');
        r = await request(cacheUrl, { headers: adminAuth });
        const firstCache = r.headers.get('x-cache');
        r = await request(cacheUrl, { headers: adminAuth });
        check('Кэш GET-ответов (MISS → HIT)', firstCache === 'MISS' && r.headers.get('x-cache') === 'HIT');

        // ---------- CRUD ----------
        r = await request('/api/books', {
            method: 'POST',
            headers: { ...adminAuth, 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: 'Тестовая книга', author: 'Тестовый Автор', year: 2020, genre: 'роман' })
        });
        check('POST /api/books (admin) → 201', r.response.status === 201 && r.body.id > 0);
        const createdId = r.body.id;

        r = await request('/api/books', {
            method: 'POST',
            headers: { ...adminAuth, 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: 'Тестовая книга', author: 'Тестовый Автор', year: 2020 })
        });
        check('Дубликат книги → 409', r.response.status === 409);

        r = await request('/api/books', {
            method: 'POST',
            headers: { ...adminAuth, 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: '', author: '', year: 3000 })
        });
        check('Невалидные данные → 400', r.response.status === 400 && Array.isArray(r.body.details));

        r = await request(`/api/books/${createdId}`, {
            method: 'PUT',
            headers: { ...adminAuth, 'Content-Type': 'application/json' },
            body: JSON.stringify({ year: 2021 })
        });
        check('PUT /api/books/:id', r.response.status === 200 && r.body.year === 2021);

        r = await request('/api/books', {
            method: 'POST',
            headers: { ...readerAuth, 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: 'Книга читателя', author: 'Читатель', year: 2022 })
        });
        check('POST /api/books (reader) → 403', r.response.status === 403);

        r = await request(`/api/books/${createdId}/reviews`, {
            method: 'POST',
            headers: { ...readerAuth, 'Content-Type': 'application/json' },
            body: JSON.stringify({ rating: 5, comment: 'Отличная книга' })
        });
        check('POST /api/books/:id/reviews', r.response.status === 201 && r.body.rating === 5);

        r = await request(`/api/books/${createdId}`, { method: 'DELETE', headers: readerAuth });
        check('DELETE (reader) → 403', r.response.status === 403);

        r = await request(`/api/books/${createdId}`, { method: 'DELETE', headers: adminAuth });
        check('DELETE /api/books/:id (admin)', r.response.status === 200);

        // ---------- Админ-маршруты ----------
        r = await request('/api/admin/users', { headers: adminAuth });
        check('GET /api/admin/users (admin)', r.response.status === 200 && r.body.users.length >= 2);

        r = await request('/api/admin/users', { headers: readerAuth });
        check('GET /api/admin/users (reader) → 403', r.response.status === 403);

        // ---------- Регистрация ----------
        const uniqueEmail = `student_${Date.now()}@example.com`;
        r = await request('/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: uniqueEmail, password: 'secret123', name: 'Новый студент' })
        });
        check('POST /auth/register', r.response.status === 201 && r.body.user.email === uniqueEmail);

        // ---------- Импорт CSV ----------
        const csv = 'title,author,year,genre\nИмпортированная книга,Иван Импортёров,1999,роман\n';
        const form = new FormData();
        form.append('file', new Blob([csv], { type: 'text/csv' }), 'books.csv');
        r = await request('/api/books/import', { method: 'POST', headers: adminAuth, body: form });
        check('POST /api/books/import (CSV)', r.response.status === 201 && r.body.imported === 1);

        // ---------- Обработка ошибок ----------
        r = await request('/error');
        check('GET /error → 500 JSON', r.response.status === 500 && r.body.status === 500);

        r = await request('/async-error');
        check('GET /async-error → 500 JSON', r.response.status === 500 && r.body.status === 500);

        r = await request('/no-such-route');
        check('Неизвестный маршрут → 404', r.response.status === 404);
    } catch (err) {
        failed += 1;
        console.error('FAIL  Тест упал с исключением:', err);
    }

    console.log(`\nИтого: ${passed} успешно, ${failed} с ошибками`);
    process.exitCode = failed ? 1 : 0;
})();
