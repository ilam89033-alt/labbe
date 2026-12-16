// Заголовок X-Group для всех ответов.
// HTTP-заголовки допускают только ASCII, поэтому кириллическое имя группы
// передаётся в percent-encoding: X-Group: %D0%91%D0%91%D0%9C%D0%9E-01-23
// (это "ББМО-01-23"; клиент декодирует через decodeURIComponent).
const config = require('../config');

const headerValue = /^[\x20-\x7e]*$/.test(config.group)
    ? config.group
    : encodeURIComponent(config.group);

module.exports = async (ctx, next) => {
    ctx.set('X-Group', headerValue);
    await next();
};
