// Внедрение подключения к MongoDB в ctx.db.
const { getDb } = require('../db');

module.exports = async (ctx, next) => {
    ctx.db = getDb();
    await next();
};
