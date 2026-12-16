// Контроллеры студентов: тонкий слой между HTTP и сервисом.
const service = require('../services/studentService');
const cache = require('../cache');

module.exports = {
    async list(ctx) {
        ctx.body = await service.listStudents(ctx.query);
    },

    async get(ctx) {
        ctx.body = await service.getStudent(Number(ctx.params.id));
    },

    async create(ctx) {
        const student = await service.createStudent(ctx.request.body || {});
        cache.invalidate();
        ctx.status = 201;
        ctx.body = student;
    },

    async update(ctx) {
        const student = await service.updateStudent(Number(ctx.params.id), ctx.request.body || {});
        cache.invalidate();
        ctx.body = student;
    },

    async remove(ctx) {
        const result = await service.deleteStudent(Number(ctx.params.id));
        cache.invalidate();
        ctx.body = result;
    },

    async stats(ctx) {
        ctx.body = await service.getStats();
    },

    async batch(ctx) {
        const body = ctx.request.body;
        const items = Array.isArray(body) ? body : (body && body.students) || [];
        const result = await service.createBatch(items);
        cache.invalidate();
        ctx.status = 201;
        ctx.body = result;
    }
};
