// Маршруты аутентификации.
const Router = require('@koa/router');
const Joi = require('joi');
const controller = require('../controllers/authController');
const { validate } = require('../middleware/validation');
const { userCreateSchema } = require('../models/user');

const router = new Router({ prefix: '/api/auth' });

const registerSchema = userCreateSchema.keys({
    password: Joi.string().min(6).max(72).required()
        .messages({ 'any.required': 'поле обязательно', 'string.min': 'минимум {#limit} символов' })
});

const loginSchema = Joi.object({
    email: Joi.string().email().required().messages({ 'string.email': 'неверный формат', 'any.required': 'поле обязательно' }),
    password: Joi.string().required().messages({ 'any.required': 'поле обязательно' })
});

const refreshSchema = Joi.object({
    refreshToken: Joi.string().required().messages({ 'any.required': 'поле обязательно' })
});

/**
 * @openapi
 * /api/auth/register:
 *   post:
 *     summary: Регистрация пользователя
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email, password, group_name, age]
 *             properties:
 *               name: { type: string }
 *               email: { type: string, format: email }
 *               password: { type: string, minLength: 6 }
 *               group_name: { type: string, example: ББМО-01-23 }
 *               age: { type: integer, minimum: 16, maximum: 100 }
 *               course: { type: integer, minimum: 1, maximum: 4 }
 *     responses:
 *       201: { description: Пользователь создан, выданы токены }
 *       400: { description: Ошибка валидации }
 *       409: { description: Email уже существует }
 */
router.post('/register', validate(registerSchema), controller.register);

/**
 * @openapi
 * /api/auth/login:
 *   post:
 *     summary: Вход и получение JWT
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email: { type: string, format: email }
 *               password: { type: string }
 *     responses:
 *       200: { description: accessToken, refreshToken, expiresIn }
 *       401: { description: Неверные данные }
 */
router.post('/login', validate(loginSchema), controller.login);

/**
 * @openapi
 * /api/auth/refresh:
 *   post:
 *     summary: Обновление access-токена по refresh-токену
 *     tags: [Auth]
 *     responses:
 *       200: { description: Новая пара токенов }
 *       401: { description: Недействительный refresh-токен }
 */
router.post('/refresh', validate(refreshSchema), controller.refresh);

/**
 * @openapi
 * /api/auth/logout:
 *   post:
 *     summary: Отзыв refresh-токена
 *     tags: [Auth]
 *     responses:
 *       200: { description: OK }
 */
router.post('/logout', controller.logout);

module.exports = router;
