// Контроллеры пользователей: HTTP-слой поверх сервисов.
const userService = require('../services/userService');

module.exports = {
    async list(ctx) {
        const result = await userService.listUsers(ctx.validatedQuery || ctx.query);
        ctx.body = { data: result.data, pagination: result.pagination };
    },

    async get(ctx) {
        ctx.body = { data: await userService.getUser(ctx.params.id) };
    },

    async create(ctx) {
        const data = { ...ctx.request.body };
        if (!ctx.user || ctx.user.role !== 'admin') delete data.role;
        const user = await userService.createUser(data);
        ctx.status = 201;
        ctx.body = { data: user };
    },

    async update(ctx) {
        const data = { ...ctx.request.body };
        if (!ctx.user || ctx.user.role !== 'admin') delete data.role;
        const user = await userService.updateUser(ctx.params.id, data, ctx.user);
        ctx.body = { data: user };
    },

    async remove(ctx) {
        const hard = ctx.query.hard === 'true' && ctx.user && ctx.user.role === 'admin';
        const result = await userService.deleteUser(ctx.params.id, { hard });
        ctx.body = { data: result };
    },

    async search(ctx) {
        const result = await userService.searchUsers(ctx.validatedQuery.q);
        ctx.body = result;
    },

    async stats(ctx) {
        ctx.body = { data: await userService.getStats() };
    },

    async exportCsv(ctx) {
        const csv = await userService.exportCsv();
        ctx.type = 'text/csv; charset=utf-8';
        ctx.set('Content-Disposition', 'attachment; filename="users.csv"');
        ctx.body = csv;
    }
};
