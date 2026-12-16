// Единый класс HTTP-ошибки: статус-код + понятное сообщение.

class HttpError extends Error {
    constructor(status, message, details) {
        super(message);
        this.name = 'HttpError';
        this.status = status;
        if (details) this.details = details;
    }
}

const badRequest = (message, details) => new HttpError(400, message, details);
const unauthorized = (message = 'Требуется авторизация') => new HttpError(401, message);
const forbidden = (message = 'Доступ запрещён') => new HttpError(403, message);
const notFound = (message = 'Ресурс не найден') => new HttpError(404, message);
const conflict = (message) => new HttpError(409, message);

module.exports = {
    HttpError,
    badRequest,
    unauthorized,
    forbidden,
    notFound,
    conflict
};
