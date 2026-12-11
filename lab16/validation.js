// Joi-схемы и единая функция валидации входных данных.

const Joi = require('joi');
const { badRequest } = require('./errors');

const CURRENT_YEAR = new Date().getFullYear();

// Валидирует данные по схеме и возвращает очищенное значение.
// При ошибке бросает HttpError(400) со списком сообщений.
function validate(schema, data) {
    const { error, value } = schema.validate(data, {
        abortEarly: false,
        stripUnknown: true,
        convert: true
    });

    if (error) {
        throw badRequest(
            'Ошибка валидации данных',
            error.details.map((detail) => detail.message)
        );
    }

    return value;
}

const title = Joi.string().trim().min(1).max(200).required()
    .messages({ 'string.empty': 'Название книги не может быть пустым', 'any.required': 'Поле title обязательно' });
const author = Joi.string().trim().min(1).max(150).required()
    .messages({ 'string.empty': 'Автор не может быть пустым', 'any.required': 'Поле author обязательно' });
const year = Joi.number().integer().min(1000).max(CURRENT_YEAR).required()
    .messages({ 'number.base': 'Год издания должен быть числом', 'number.min': 'Год издания должен быть не меньше 1000', 'number.max': `Год издания не может быть больше ${CURRENT_YEAR}` });
const genre = Joi.string().trim().max(100);
const totalCopies = Joi.number().integer().min(1).max(1000);

const bookCreateSchema = Joi.object({
    title,
    author,
    year,
    genre: genre.default('не указан'),
    totalCopies: totalCopies.default(1)
});

const bookUpdateSchema = Joi.object({
    title: title.optional(),
    author: author.optional(),
    year: year.optional(),
    genre,
    totalCopies
}).min(1).messages({ 'object.min': 'Нужно передать хотя бы одно поле для обновления' });

const reviewSchema = Joi.object({
    rating: Joi.number().integer().min(1).max(5).required()
        .messages({ 'number.min': 'Оценка должна быть от 1 до 5', 'number.max': 'Оценка должна быть от 1 до 5' }),
    comment: Joi.string().trim().max(1000).allow('', null)
});

const registerSchema = Joi.object({
    email: Joi.string().email().max(150).required(),
    password: Joi.string().min(6).max(72).required()
        .messages({ 'string.min': 'Пароль должен содержать минимум 6 символов' }),
    name: Joi.string().trim().min(1).max(100).required()
});

const loginSchema = Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().required()
});

module.exports = {
    validate,
    bookCreateSchema,
    bookUpdateSchema,
    reviewSchema,
    registerSchema,
    loginSchema
};
