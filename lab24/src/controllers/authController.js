// Контроллеры аутентификации.
const authService = require('../services/authService');

module.exports = {
    async register(ctx) {
        ctx.status = 201;
        ctx.body = await authService.register(ctx.request.body);
    },

    async login(ctx) {
        const { email, password } = ctx.request.body;
        ctx.body = await authService.login(email, password);
    },

    async refresh(ctx) {
        ctx.body = await authService.refresh(ctx.request.body.refreshToken);
    },

    async logout(ctx) {
        ctx.body = { data: await authService.logout(ctx.request.body.refreshToken) };
    }
};
