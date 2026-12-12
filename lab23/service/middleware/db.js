// Внедрение подключения к MongoDB в ctx.
const { getDb } = require('../config/db');

module.exports = async (ctx, next) => {
    ctx.db = getDb();
    await next();
};
