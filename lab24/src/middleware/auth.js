// Проверка JWT и авторизация по ролям.
const jwt = require('jsonwebtoken');
const config = require('../config');
const { UnauthorizedError, ForbiddenError } = require('../errors');
const metrics = require('../metrics');

async function authMiddleware(ctx, next) {
    const header = ctx.get('Authorization');
    if (!header || !header.startsWith('Bearer ')) {
        metrics.recordAuthFailure();
        throw new UnauthorizedError('Unauthorized');
    }
    try {
        ctx.user = jwt.verify(header.slice(7), config.jwt.secret);
    } catch (err) {
        metrics.recordAuthFailure();
        if (err.name === 'TokenExpiredError') {
            throw new UnauthorizedError('Token expired, refresh required');
        }
        throw new UnauthorizedError('Invalid token');
    }
    await next();
}

// Публичный маршрут: пользователь опционален, но если токен есть - разбираем.
async function optionalAuth(ctx, next) {
    const header = ctx.get('Authorization');
    if (header && header.startsWith('Bearer ')) {
        try {
            ctx.user = jwt.verify(header.slice(7), config.jwt.secret);
        } catch (err) {
            ctx.user = null;
        }
    }
    await next();
}

function requireRole(...roles) {
    return async (ctx, next) => {
        if (!ctx.user || !roles.includes(ctx.user.role)) {
            throw new ForbiddenError(`Forbidden: ${roles.join(' or ')} role required`);
        }
        await next();
    };
}

// Удалять может администратор или сам владелец записи.
async function requireOwnerOrAdmin(ctx, next) {
    if (!ctx.user) throw new UnauthorizedError('Unauthorized');
    const isOwner = String(ctx.user.userId) === String(ctx.params.id);
    if (ctx.user.role !== 'admin' && !isOwner) {
        throw new ForbiddenError('Forbidden: admin role or owner required');
    }
    await next();
}

module.exports = { authMiddleware, optionalAuth, requireRole, requireOwnerOrAdmin };
