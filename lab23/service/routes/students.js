// Маршруты API студентов.
const Router = require('@koa/router');
const controller = require('../controllers/studentController');

const router = new Router({ prefix: '/api/students' });

router.get('/stats', controller.stats);
router.get('/search', controller.search);
router.get('/', controller.list);
router.post('/batch', controller.batch);
router.get('/:id', controller.get);
router.post('/', controller.create);
router.put('/:id', controller.update);
router.delete('/:id', controller.remove);

module.exports = router;
