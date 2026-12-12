// Генерация OpenAPI-спецификации из JSDoc-комментариев.
const path = require('path');
const swaggerJsdoc = require('swagger-jsdoc');

const options = {
    definition: {
        openapi: '3.0.3',
        info: {
            title: 'Users REST API',
            version: '1.0.0',
            description: 'REST API для работы с пользователями: Koa.js + MongoDB (лабораторная работа №24).'
        },
        servers: [{ url: 'http://localhost:3000' }],
        components: {
            securitySchemes: {
                bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }
            }
        }
    },
    apis: [path.join(__dirname, '..', 'routes', '*.js').replace(/\\/g, '/')]
};

const spec = swaggerJsdoc(options);

module.exports = { spec };
