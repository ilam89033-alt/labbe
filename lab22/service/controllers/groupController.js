// Контроллеры групп.
const service = require('../services/groupService');
const cache = require('../cache');

module.exports = {
    async list(ctx) {
        ctx.body = await service.listGroups();
    },

    async create(ctx) {
        const group = await service.createGroup(ctx.request.body || {});
        cache.invalidate();
        ctx.status = 201;
        ctx.body = group;
    },

    async students(ctx) {
        ctx.body = await service.studentsByGroup(Number(ctx.params.id));
    }
};
