// E2E-тесты аутентификации и авторизации.
const request = require('supertest');
const { startMongo } = require('../helpers/mongo');

const { createApp } = require('../../src/app');
const dbModule = require('../../src/db');

let mongod;
let server;
const account = {
    name: 'Иван',
    email: 'ivan@example.com',
    password: 'secret123',
    group_name: 'ББМО-01-23',
    age: 20,
    course: 2
};

beforeAll(async () => {
    mongod = await startMongo('e2e');
    const app = await createApp({ uri: mongod.getUri(), dbName: 'lab24_e2e' });
    server = app.callback();
    const db = dbModule.getDb();
    await db.collection('users').createIndexes([
        { key: { email: 1 }, unique: true },
        { key: { name: 'text', email: 'text' } }
    ]);
});

afterAll(async () => {
    await dbModule.close();
    if (mongod) await mongod.stop();
});

test('регистрация возвращает токены и не отдаёт пароль', async () => {
    const res = await request(server).post('/api/auth/register').send(account);
    expect(res.status).toBe(201);
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.refreshToken).toBeTruthy();
    expect(res.body.expiresIn).toBe(900);
    expect(res.body.data.email).toBe(account.email);
    expect(JSON.stringify(res.body)).not.toContain('password_hash');
});

test('повторная регистрация с тем же email -> 409', async () => {
    const res = await request(server).post('/api/auth/register').send(account);
    expect(res.status).toBe(409);
});

test('вход с неверным паролем -> 401 без деталей', async () => {
    const res = await request(server).post('/api/auth/login')
        .send({ email: account.email, password: 'wrong' });
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Invalid credentials');
});

test('вход, защищённый запрос, обновление и выход', async () => {
    const login = await request(server).post('/api/auth/login')
        .send({ email: account.email, password: account.password });
    expect(login.status).toBe(200);
    const { accessToken, refreshToken, expiresIn } = login.body;
    expect(expiresIn).toBe(900);

    // Защищённый маршрут с токеном.
    const created = await request(server).post('/api/users')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Петр', email: 'petr@example.com', group_name: 'ББМО-01-23', age: 21 });
    expect(created.status).toBe(201);

    // Без токена.
    const unauthorized = await request(server).post('/api/users')
        .send({ name: 'Петр', email: 'petr2@example.com', group_name: 'ББМО-01-23', age: 21 });
    expect(unauthorized.status).toBe(401);

    // Обновление токена.
    const refreshed = await request(server).post('/api/auth/refresh').send({ refreshToken });
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.accessToken).toBeTruthy();

    // Старый refresh-токен отозван ротацией.
    const reused = await request(server).post('/api/auth/refresh').send({ refreshToken });
    expect(reused.status).toBe(401);

    // Выход отзывает новый refresh-токен.
    const logout = await request(server).post('/api/auth/logout')
        .send({ refreshToken: refreshed.body.refreshToken });
    expect(logout.status).toBe(200);
    const afterLogout = await request(server).post('/api/auth/refresh')
        .send({ refreshToken: refreshed.body.refreshToken });
    expect(afterLogout.status).toBe(401);
});

test('битый токен -> 401', async () => {
    const res = await request(server).post('/api/users')
        .set('Authorization', 'Bearer broken.token.value')
        .send({ name: 'Петр', email: 'p@example.com', group_name: 'ББМО-01-23', age: 21 });
    expect(res.status).toBe(401);
});
