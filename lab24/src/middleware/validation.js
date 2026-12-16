// Валидация входных данных через Joi.
const { ValidationError } = require('../errors');

function validate(schema, property = 'body') {
    return async (ctx, next) => {
        const source = property === 'query' ? ctx.query : ctx.request.body;
        const { error, value } = schema.validate(source || {}, {
            abortEarly: false,
            stripUnknown: true
        });
        if (error) {
            const details = error.details.map((d) => ({
                field: d.path.join('.'),
                message: d.message
            }));
            throw new ValidationError(details);
        }
        if (property === 'query') ctx.validatedQuery = value;
        else ctx.request.body = value;
        await next();
    };
}

module.exports = { validate };
