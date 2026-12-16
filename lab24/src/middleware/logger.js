// Логирование запросов.
module.exports = async (ctx, next) => {
    const started = Date.now();
    await next();
    const ms = Date.now() - started;
    console.log(`[${new Date().toISOString().slice(0, 19).replace('T', ' ')}] ${ctx.method} ${ctx.url} -> ${ctx.status} (${ms}ms)`);
};
