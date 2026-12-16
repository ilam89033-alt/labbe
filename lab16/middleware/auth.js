// Проверка JWT-токена и ролей пользователя.

const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../config');
const { HttpError } = require('../errors');

// Требует заголовок Authorization: Bearer <token>.
function authenticate(req, res, next) {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');

    if (scheme !== 'Bearer' || !token) {
        return next(new HttpError(401, 'Требуется авторизация: передайте Bearer-токен в заголовке Authorization'));
    }

    try {
        req.user = jwt.verify(token, JWT_SECRET);
        return next();
    } catch (err) {
        const message = err.name === 'TokenExpiredError'
            ? 'Срок действия токена истёк'
            : 'Недействительный токен';
        return next(new HttpError(401, message));
    }
}

// Разрешает доступ только администраторам.
function requireAdmin(req, res, next) {
    if (!req.user || req.user.role !== 'admin') {
        return next(new HttpError(403, 'Доступ запрещён: требуются права администратора'));
    }
    return next();
}

module.exports = { authenticate, requireAdmin };
