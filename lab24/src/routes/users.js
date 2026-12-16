// Маршруты пользователей.
const Router = require('@koa/router');
const Joi = require('joi');
const controller = require('../controllers/userController');
const { validate } = require('../middleware/validation');
const { authMiddleware, optionalAuth, requireOwnerOrAdmin } = require('../middleware/auth');
const { userCreateSchema, userUpdateSchema, userQuerySchema } = require('../models/user');

const router = new Router({ prefix: '/api/users' });

const searchSchema = Joi.object({
    q: Joi.string().trim().min(1).max(100).required().messages({ 'any.required': 'поле обязательно', 'string.empty': 'поле не может быть пустым' })
});

/**
 * @openapi
 * /api/users/stats:
 *   get:
 *     summary: Статистика пользователей (агрегация MongoDB)
 *     tags: [Users]
 *     responses:
 *       200: { description: OK }
 */
router.get('/stats', optionalAuth, controller.stats);

/**
 * @openapi
 * /api/users/search:
 *   get:
 *     summary: Поиск по имени и email (текстовый индекс)
 *     tags: [Users]
 *     parameters:
 *       - in: query
 *         name: q
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: OK }
 */
router.get('/search', optionalAuth, validate(searchSchema, 'query'), controller.search);

/**
 * @openapi
 * /api/users/export:
 *   get:
 *     summary: Экспорт пользователей в CSV
 *     tags: [Users]
 *     responses:
 *       200: { description: CSV-файл }
 */
router.get('/export', optionalAuth, controller.exportCsv);

/**
 * @openapi
 * /api/users:
 *   get:
 *     summary: Список пользователей с пагинацией, фильтрами и сортировкой
 *     tags: [Users]
 *     parameters:
 *       - { in: query, name: page, schema: { type: integer, default: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, default: 10, maximum: 100 } }
 *       - { in: query, name: sort, schema: { type: string, enum: [name, -name, age, -age, course, -course, created_at, -created_at] } }
 *       - { in: query, name: group_name, schema: { type: string, example: ББМО-01-23 } }
 *       - { in: query, name: course, schema: { type: integer } }
 *       - { in: query, name: age_min, schema: { type: integer } }
 *       - { in: query, name: age_max, schema: { type: integer } }
 *       - { in: query, name: search, schema: { type: string } }
 *     responses:
 *       200: { description: OK }
 *   post:
 *     summary: Создание пользователя
 *     tags: [Users]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email, group_name, age]
 *             properties:
 *               name: { type: string, minLength: 2 }
 *               email: { type: string, format: email }
 *               group_name: { type: string, example: ББМО-01-23 }
 *               age: { type: integer, minimum: 16, maximum: 100 }
 *               course: { type: integer, minimum: 1, maximum: 4 }
 *               password: { type: string, minLength: 6 }
 *     responses:
 *       201: { description: Создано }
 *       400: { description: Ошибка валидации }
 *       401: { description: Нет токена }
 *       409: { description: Email уже существует }
 */
router.get('/', optionalAuth, validate(userQuerySchema, 'query'), controller.list);
router.post('/', authMiddleware, validate(userCreateSchema), controller.create);

/**
 * @openapi
 * /api/users/{id}:
 *   get:
 *     summary: Один пользователь по id
 *     tags: [Users]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: OK }
 *       404: { description: Не найден }
 *   put:
 *     summary: Обновление пользователя (владелец или админ)
 *     tags: [Users]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: OK }
 *       403: { description: Недостаточно прав }
 *   delete:
 *     summary: Удаление пользователя (soft delete; владелец или админ)
 *     tags: [Users]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: OK }
 *       404: { description: Не найден }
 */
router.get('/:id', optionalAuth, controller.get);
router.put('/:id', authMiddleware, requireOwnerOrAdmin, validate(userUpdateSchema), controller.update);
router.delete('/:id', authMiddleware, requireOwnerOrAdmin, controller.remove);

module.exports = router;
