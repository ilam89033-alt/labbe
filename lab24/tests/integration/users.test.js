// Интеграционные тесты API через supertest и mongodb-memory-server.
const request = require('supertest');
const bcrypt = require('bcryptjs');
const { startMongo } = require('../helpers/mongo');

const { createApp } = require('../../src/app');
const dbModule = require('../../src/db');

let mongod;
let server;
let adminToken;

beforeAll(async () => {
    mongod = await startMongo('integration');
    const app = await createApp({ uri: mongod.getUri(), dbName: 'lab24_integration' });
    server = app.callback();

    const db = dbModule.getDb();
    const users = db.collection('users');
    await users.createIndexes([
        { key: { email: 1 }, unique: true },
        { key: { group_name: 1 } },
        { key: { name: 'text', email: 'text' } }
    ]);
    await users.insertOne({
        name: 'Администратор',
        email: 'admin@example.com',
        group_name: 'ББМО-01-23',
        age: 30,
        course: 4,
        role: 'admin',
        password_hash: await bcrypt.hash('admin12345', 10),
        created_at: new Date(),
        updated_at: new Date(),
        deleted_at: null
    });
    const login = await request(server).post('/api/auth/login')
        .send({ email: 'admin@example.com', password: 'admin12345' });
    adminToken = login.body.accessToken;
});

afterAll(async () => {
    await dbModule.close();
    if (mongod) await mongod.stop();
});

const validUser = (overrides = {}) => ({
    name: 'Иван Петров',
    email: `ivan${Date.now()}${Math.random()}@example.com`,
    group_name: 'ББМО-01-23',
    age: 20,
    course: 2,
    ...overrides
});

test('заголовок X-Group присутствует во всех ответах', async () => {
    const res = await request(server).get('/api/users');
    expect(res.status).toBe(200);
    expect(decodeURIComponent(res.headers['x-group'])).toBe('ББМО-01-23');
});

test('GET /api/users возвращает data и pagination', async () => {
    const res = await request(server).get('/api/users?limit=5');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.pagination).toMatchObject({ limit: 5, page: 1 });
});

test('POST /api/users без токена -> 401', async () => {
    const res = await request(server).post('/api/users').send(validUser());
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Unauthorized');
});

test('создание пользователя и получение по id', async () => {
    const payload = validUser();
    const created = await request(server).post('/api/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload);
    expect(created.status).toBe(201);
    expect(created.body.data.email).toBe(payload.email);

    const fetched = await request(server).get(`/api/users/${created.body.data._id}`);
    expect(fetched.status).toBe(200);
    expect(fetched.body.data.name).toBe(payload.name);
    expect(fetched.body.data.password_hash).toBeUndefined();
});

test('ошибка валидации -> 400 с details', async () => {
    const res = await request(server).post('/api/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'П', email: 'invalid', group_name: 'БМО-01-23', age: 10 });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation failed');
    const fields = res.body.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'email', 'group_name', 'age']));
});

test('дубликат email -> 409', async () => {
    const payload = validUser();
    await request(server).post('/api/users').set('Authorization', `Bearer ${adminToken}`).send(payload);
    const res = await request(server).post('/api/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...payload, name: 'Другой' });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('Email already exists');
});

test('несуществующий пользователь -> 404', async () => {
    const res = await request(server).get('/api/users/000000000000000000000000');
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('User not found');
});

test('пагинация, фильтрация и сортировка', async () => {
    const group = 'ББМО-02-23';
    for (let i = 0; i < 5; i += 1) {
        await request(server).post('/api/users').set('Authorization', `Bearer ${adminToken}`)
            .send(validUser({ group_name: group, age: 18 + i }));
    }
    const res = await request(server)
        .get(`/api/users?group_name=${encodeURIComponent(group)}&age_min=19&age_max=21&sort=age&limit=2&page=1`);
    expect(res.status).toBe(200);
    expect(res.body.pagination.total).toBe(3);
    expect(res.body.pagination.pages).toBe(2);
    expect(res.body.data[0].age).toBeLessThanOrEqual(res.body.data[1].age);
});

test('некорректные query-параметры -> 400', async () => {
    const res = await request(server).get('/api/users?page=0&limit=1000&sort=unknown');
    expect(res.status).toBe(400);
    const fields = res.body.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['page', 'limit', 'sort']));
});

test('поиск, статистика и экспорт CSV', async () => {
    const search = await request(server).get('/api/users/search?q=' + encodeURIComponent('Иван'));
    expect(search.status).toBe(200);
    expect(search.body.found).toBeGreaterThan(0);

    const stats = await request(server).get('/api/users/stats');
    expect(stats.status).toBe(200);
    expect(stats.body.data.total).toBeGreaterThan(0);
    expect(Object.keys(stats.body.data.byGroup).length).toBeGreaterThan(0);

    const csv = await request(server).get('/api/users/export');
    expect(csv.status).toBe(200);
    expect(csv.headers['content-type']).toMatch(/text\/csv/);
    expect(csv.text.split('\n')[0]).toBe('_id,name,email,group_name,age,course,role,created_at');
});

test('админ-маршрут: 403 для обычного пользователя, 200 для админа', async () => {
    const reg = await request(server).post('/api/auth/register').send({
        name: 'Обычный', email: `plain${Date.now()}@example.com`, password: 'secret123',
        group_name: 'ББМО-01-23', age: 19, course: 1
    });
    expect(reg.status).toBe(201);

    const forbidden = await request(server).get('/api/admin/users')
        .set('Authorization', `Bearer ${reg.body.accessToken}`);
    expect(forbidden.status).toBe(403);

    const allowed = await request(server).get('/api/admin/users')
        .set('Authorization', `Bearer ${adminToken}`);
    expect(allowed.status).toBe(200);
});

test('health, ready и metrics', async () => {
    const health = await request(server).get('/health');
    expect(health.status).toBe(200);
    expect(health.body).toMatchObject({ status: 'ok', db: 'connected' });

    const ready = await request(server).get('/ready');
    expect(ready.status).toBe(200);

    const metrics = await request(server).get('/metrics');
    expect(metrics.status).toBe(200);
    expect(metrics.text).toContain('http_requests_total');
});
