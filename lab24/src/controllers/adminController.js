// Контроллер администратора.
const userService = require('../services/userService');

module.exports = {
    async list(ctx) {
        const result = await userService.listUsers({ ...ctx.query, limit: Math.min(Number(ctx.query.limit) || 50, 100) });
        ctx.body = { data: result.data, pagination: result.pagination };
    }
};
