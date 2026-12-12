// Логирование HTTP-запросов.
module.exports = async (ctx, next) => {
    const started = Date.now();
    await next();
    console.log(`[HTTP] ${ctx.method} ${ctx.url} -> ${ctx.status} (${Date.now() - started}ms)`);
};
