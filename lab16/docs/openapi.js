// OpenAPI-спецификация для Swagger UI (/api-docs).

const errorResponse = (description) => ({
    description,
    content: {
        'application/json': {
            schema: { $ref: '#/components/schemas/Error' }
        }
    }
});

const bookRef = { $ref: '#/components/schemas/Book' };

const openapiSpec = {
    openapi: '3.0.3',
    info: {
        title: 'Библиотека API — лабораторная работа №16',
        version: '1.0.0',
        description: 'REST API управления библиотекой на Express.js: книги, отзывы, JWT-аутентификация, ' +
            'фильтрация, пагинация, сортировка, экспорт/импорт CSV, кэширование и статистика.'
    },
    servers: [{ url: 'http://localhost:3000', description: 'Локальный сервер' }],
    tags: [
        { name: 'Auth', description: 'Регистрация и вход' },
        { name: 'Books', description: 'Операции с книгами' },
        { name: 'Admin', description: 'Только для администраторов' }
    ],
    components: {
        securitySchemes: {
            bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }
        },
        schemas: {
            Book: {
                type: 'object',
                properties: {
                    id: { type: 'integer', example: 1 },
                    title: { type: 'string', example: 'Война и мир' },
                    author: { type: 'string', example: 'Лев Толстой' },
                    year: { type: 'integer', example: 1869 },
                    genre: { type: 'string', example: 'роман' },
                    isbn: { type: 'string', example: '978-5-123-45678-9' },
                    totalCopies: { type: 'integer', example: 3 },
                    availableCopies: { type: 'integer', example: 2 },
                    reviews: {
                        type: 'array',
                        items: { $ref: '#/components/schemas/Review' }
                    },
                    createdAt: { type: 'string', format: 'date-time' }
                }
            },
            Review: {
                type: 'object',
                properties: {
                    id: { type: 'integer', example: 10 },
                    user: { type: 'string', example: 'Читатель' },
                    rating: { type: 'integer', minimum: 1, maximum: 5, example: 5 },
                    comment: { type: 'string', example: 'Отличная книга!' },
                    createdAt: { type: 'string', format: 'date-time' }
                }
            },
            BookInput: {
                type: 'object',
                required: ['title', 'author', 'year'],
                properties: {
                    title: { type: 'string', example: 'Мастер и Маргарита' },
                    author: { type: 'string', example: 'Михаил Булгаков' },
                    year: { type: 'integer', example: 1967 },
                    genre: { type: 'string', example: 'роман' },
                    totalCopies: { type: 'integer', minimum: 1, example: 2 }
                }
            },
            BookUpdate: {
                type: 'object',
                description: 'Любой набор обновляемых полей',
                properties: {
                    title: { type: 'string' },
                    author: { type: 'string' },
                    year: { type: 'integer' },
                    genre: { type: 'string' },
                    totalCopies: { type: 'integer', minimum: 1 }
                }
            },
            PaginatedBooks: {
                type: 'object',
                properties: {
                    data: { type: 'array', items: bookRef },
                    pagination: {
                        type: 'object',
                        properties: {
                            page: { type: 'integer', example: 1 },
                            limit: { type: 'integer', example: 10 },
                            total: { type: 'integer', example: 100 },
                            totalPages: { type: 'integer', example: 10 }
                        }
                    }
                }
            },
            Error: {
                type: 'object',
                properties: {
                    error: { type: 'string', example: 'Книга не найдена' },
                    status: { type: 'integer', example: 404 }
                }
            },
            User: {
                type: 'object',
                properties: {
                    id: { type: 'integer', example: 1 },
                    name: { type: 'string', example: 'Администратор' },
                    email: { type: 'string', example: 'admin@library.ru' },
                    role: { type: 'string', enum: ['admin', 'reader'] }
                }
            },
            RegisterInput: {
                type: 'object',
                required: ['email', 'password', 'name'],
                properties: {
                    email: { type: 'string', example: 'student@example.com' },
                    password: { type: 'string', minLength: 6, example: 'secret123' },
                    name: { type: 'string', example: 'Иван Иванов' }
                }
            },
            LoginInput: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                    email: { type: 'string', example: 'admin@library.ru' },
                    password: { type: 'string', example: 'admin12345' }
                }
            },
            AuthResponse: {
                type: 'object',
                properties: {
                    message: { type: 'string' },
                    token: { type: 'string' },
                    tokenType: { type: 'string', example: 'Bearer' },
                    expiresIn: { type: 'string', example: '1h' },
                    user: { $ref: '#/components/schemas/User' }
                }
            }
        },
        parameters: {
            id: {
                name: 'id', in: 'path', required: true,
                schema: { type: 'integer', minimum: 1 }, description: 'ID книги'
            }
        }
    },
    security: [{ bearerAuth: [] }],
    paths: {
        '/auth/register': {
            post: {
                tags: ['Auth'], summary: 'Регистрация пользователя', security: [],
                requestBody: {
                    required: true,
                    content: { 'application/json': { schema: { $ref: '#/components/schemas/RegisterInput' } } }
                },
                responses: {
                    201: { description: 'Пользователь зарегистрирован' },
                    400: errorResponse('Ошибка валидации'),
                    409: errorResponse('Email уже занят')
                }
            }
        },
        '/auth/login': {
            post: {
                tags: ['Auth'], summary: 'Вход и получение JWT', security: [],
                requestBody: {
                    required: true,
                    content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginInput' } } }
                },
                responses: {
                    200: {
                        description: 'Токен выдан',
                        content: { 'application/json': { schema: { $ref: '#/components/schemas/AuthResponse' } } }
                    },
                    401: errorResponse('Неверный email или пароль')
                }
            }
        },
        '/api/books': {
            get: {
                tags: ['Books'],
                summary: 'Список книг с фильтрацией, поиском, сортировкой и пагинацией',
                description: 'Без параметров page/limit возвращается JSON-массив. С параметрами пагинации — ' +
                    'объект { data, pagination }.',
                parameters: [
                    { name: 'author', in: 'query', schema: { type: 'string' }, example: 'Толстой' },
                    { name: 'year', in: 'query', schema: { type: 'integer' }, example: 1869 },
                    { name: 'yearFrom', in: 'query', schema: { type: 'integer' }, example: 1800 },
                    { name: 'yearTo', in: 'query', schema: { type: 'integer' }, example: 1900 },
                    { name: 'search', in: 'query', schema: { type: 'string' }, example: 'война' },
                    { name: 'sort', in: 'query', schema: { type: 'string' }, example: '-year' },
                    { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 }, example: 2 },
                    { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100 }, example: 10 }
                ],
                responses: {
                    200: {
                        description: 'Список книг',
                        content: {
                            'application/json': {
                                schema: {
                                    oneOf: [
                                        { type: 'array', items: bookRef },
                                        { $ref: '#/components/schemas/PaginatedBooks' }
                                    ]
                                }
                            }
                        }
                    },
                    401: errorResponse('Требуется JWT')
                }
            },
            post: {
                tags: ['Books'], summary: 'Добавить книгу (только администратор)',
                requestBody: {
                    required: true,
                    content: { 'application/json': { schema: { $ref: '#/components/schemas/BookInput' } } }
                },
                responses: {
                    201: {
                        description: 'Книга создана',
                        content: { 'application/json': { schema: bookRef } }
                    },
                    400: errorResponse('Ошибка валидации'),
                    403: errorResponse('Нужны права администратора'),
                    409: errorResponse('Дубликат книги')
                }
            }
        },
        '/api/books/{id}': {
            get: {
                tags: ['Books'], summary: 'Книга по ID (с отзывами)',
                parameters: [{ $ref: '#/components/parameters/id' }],
                responses: {
                    200: { description: 'Книга', content: { 'application/json': { schema: bookRef } } },
                    404: errorResponse('Книга не найдена')
                }
            },
            put: {
                tags: ['Books'], summary: 'Обновить книгу',
                parameters: [{ $ref: '#/components/parameters/id' }],
                requestBody: {
                    required: true,
                    content: { 'application/json': { schema: { $ref: '#/components/schemas/BookUpdate' } } }
                },
                responses: {
                    200: { description: 'Обновлённая книга', content: { 'application/json': { schema: bookRef } } },
                    400: errorResponse('Ошибка валидации'),
                    404: errorResponse('Книга не найдена'),
                    409: errorResponse('Дубликат книги')
                }
            },
            delete: {
                tags: ['Books'], summary: 'Удалить книгу (только администратор)',
                parameters: [{ $ref: '#/components/parameters/id' }],
                responses: {
                    200: { description: 'Книга удалена' },
                    403: errorResponse('Нужны права администратора'),
                    404: errorResponse('Книга не найдена')
                }
            }
        },
        '/api/books/{id}/reviews': {
            post: {
                tags: ['Books'], summary: 'Добавить отзыв к книге',
                parameters: [{ $ref: '#/components/parameters/id' }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['rating'],
                                properties: {
                                    rating: { type: 'integer', minimum: 1, maximum: 5 },
                                    comment: { type: 'string', maxLength: 1000 }
                                }
                            }
                        }
                    }
                },
                responses: {
                    201: { description: 'Отзыв создан' },
                    404: errorResponse('Книга не найдена')
                }
            }
        },
        '/api/books/search': {
            get: {
                tags: ['Books'], summary: 'Поиск книг по автору',
                parameters: [{ name: 'author', in: 'query', required: true, schema: { type: 'string' } }],
                responses: {
                    200: { description: 'Найденные книги', content: { 'application/json': { schema: { type: 'array', items: bookRef } } } },
                    400: errorResponse('Параметр author обязателен')
                }
            }
        },
        '/api/books/stats': {
            get: {
                tags: ['Books'], summary: 'Статистика по книгам',
                responses: { 200: { description: 'Количество книг, авторы, жанры, годы' } }
            }
        },
        '/api/books/export': {
            get: {
                tags: ['Books'], summary: 'Экспорт всех книг в CSV или JSON',
                parameters: [
                    { name: 'format', in: 'query', schema: { type: 'string', enum: ['json', 'csv'], default: 'json' } }
                ],
                responses: { 200: { description: 'Файл с данными' } }
            }
        },
        '/api/books/import': {
            post: {
                tags: ['Books'], summary: 'Импорт книг из CSV-файла',
                requestBody: {
                    required: true,
                    content: {
                        'multipart/form-data': {
                            schema: {
                                type: 'object',
                                required: ['file'],
                                properties: { file: { type: 'string', format: 'binary' } }
                            }
                        }
                    }
                },
                responses: {
                    201: { description: 'Книги импортированы' },
                    400: errorResponse('Файл не загружен или CSV некорректен')
                }
            }
        },
        '/api/books/recommendations': {
            get: {
                tags: ['Books'], summary: 'Рекомендации книг по жанру',
                parameters: [
                    { name: 'genre', in: 'query', schema: { type: 'string' }, example: 'фантастика' },
                    { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 50 }, example: 5 }
                ],
                responses: {
                    200: { description: 'Рекомендованные книги' },
                    404: errorResponse('Жанр не найден')
                }
            }
        },
        '/api/books/available': {
            get: {
                tags: ['Books'], summary: 'Доступные книги (есть в наличии)',
                responses: { 200: { description: 'Книги с availableCopies > 0' } }
            }
        },
        '/api/admin/users': {
            get: {
                tags: ['Admin'], summary: 'Список пользователей (только администратор)',
                responses: {
                    200: { description: 'Пользователи' },
                    403: errorResponse('Нужны права администратора')
                }
            }
        }
    }
};

module.exports = openapiSpec;
