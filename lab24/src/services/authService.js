// Аутентификация: регистрация, вход, обновление и отзыв токенов.
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/user');
const { getDb } = require('../db');
const config = require('../config');
const { UnauthorizedError, ConflictError } = require('../errors');
const metrics = require('../metrics');
const mail = require('./mailService');

const log = (message) => console.log(`[SERVICE] ${message}`);
const ACCESS_EXPIRES_IN = 900; // 15 минут в секундах

function tokensCollection() {
    return getDb().collection('refresh_tokens');
}

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

async function issueTokens(user) {
    const payload = { userId: String(user._id), email: user.email, role: user.role };
    const accessToken = jwt.sign(payload, config.jwt.secret, {
        expiresIn: config.jwt.accessTtl, algorithm: 'HS256'
    });
    const refreshToken = jwt.sign(
        { ...payload, type: 'refresh', jti: crypto.randomUUID() },
        config.jwt.refreshSecret,
        { expiresIn: config.jwt.refreshTtl, algorithm: 'HS256' }
    );
    await tokensCollection().insertOne({
        token_hash: hashToken(refreshToken),
        userId: String(user._id),
        created_at: new Date(),
        expires_at: new Date(Date.now() + 7 * 24 * 3600 * 1000)
    });
    return { accessToken, refreshToken, expiresIn: ACCESS_EXPIRES_IN };
}

async function register(data) {
    log(`Регистрация пользователя: ${data.email}`);
    const existing = await User.findByEmail(data.email);
    if (existing) throw new ConflictError('Email already exists');

    const { password, ...payload } = data;
    delete payload.role; // роль при регистрации всегда user
    const password_hash = await bcrypt.hash(password, 10);
    log('Хэширование пароля (bcrypt, 10 раундов)');
    const user = await User.create({ ...payload, role: 'user' }, { password_hash });
    mail.send(user.email, 'Регистрация', 'Аккаунт создан');
    const tokens = await issueTokens(user);
    return { data: { userId: String(user._id), email: user.email, role: user.role }, ...tokens };
}

async function login(email, password) {
    log(`Попытка входа: ${email}`);
    const user = await User.findByEmail(email, { withPassword: true });
    const valid = user && user.password_hash
        ? await bcrypt.compare(password, user.password_hash)
        : false;
    if (!valid) {
        metrics.recordAuthFailure();
        log('Неудачная попытка входа');
        throw new UnauthorizedError('Invalid credentials');
    }
    log('Успешный вход, выдача JWT');
    return issueTokens(user);
}

async function refresh(refreshToken) {
    let payload;
    try {
        payload = jwt.verify(refreshToken, config.jwt.refreshSecret);
    } catch (err) {
        throw new UnauthorizedError('Invalid refresh token');
    }
    if (payload.type !== 'refresh') throw new UnauthorizedError('Invalid refresh token');

    const stored = await tokensCollection().findOne({ token_hash: hashToken(refreshToken) });
    if (!stored) throw new UnauthorizedError('Refresh token revoked');

    // Ротация: старый refresh-токен отзывается.
    await tokensCollection().deleteOne({ _id: stored._id });
    const user = await User.findById(payload.userId);
    return issueTokens(user);
}

async function logout(refreshToken) {
    if (!refreshToken) return { revoked: false };
    const result = await tokensCollection().deleteOne({ token_hash: hashToken(refreshToken) });
    return { revoked: result.deletedCount > 0 };
}

module.exports = { register, login, refresh, logout, issueTokens };
