// Административные маршруты.
const Router = require('@koa/router');
const controller = require('../controllers/adminController');
const { authMiddleware, requireRole } = require('../middleware/auth');

const router = new Router({ prefix: '/api/admin' });

/**
 * @openapi
 * /api/admin/users:
 *   get:
 *     summary: Все пользователи (только администратор)
 *     tags: [Admin]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: OK }
 *       401: { description: Нет токена }
 *       403: { description: Недостаточно прав }
 */
router.get('/users', authMiddleware, requireRole('admin'), controller.list);

module.exports = router;
