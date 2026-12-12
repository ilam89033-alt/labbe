// Контроллеры студентов.
const service = require('../services/studentService');

module.exports = {
    async list(ctx) {
        ctx.body = await service.list(ctx.query);
    },

    async get(ctx) {
        ctx.body = await service.get(ctx.params.id);
    },

    async create(ctx) {
        ctx.status = 201;
        ctx.body = await service.create(ctx.request.body || {});
    },

    async update(ctx) {
        ctx.body = await service.update(ctx.params.id, ctx.request.body || {});
    },

    async remove(ctx) {
        ctx.body = await service.remove(ctx.params.id);
    },

    async search(ctx) {
        ctx.body = await service.search(ctx.query.q);
    },

    async stats(ctx) {
        ctx.body = await service.stats();
    },

    async batch(ctx) {
        const body = ctx.request.body;
        const items = Array.isArray(body) ? body : (body && body.students) || [];
        ctx.status = 201;
        ctx.body = await service.batch(items);
    }
};
