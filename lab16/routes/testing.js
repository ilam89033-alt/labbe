// Задание 3: маршруты для проверки централизованного обработчика ошибок.

const express = require('express');
const { asyncHandler } = require('../utils');

const router = express.Router();

router.get('/error', (req, res) => {
    throw new Error('Тестовая синхронная ошибка');
});

router.get('/async-error', asyncHandler(async (req, res) => {
    await Promise.resolve();
    throw new Error('Тестовая асинхронная ошибка');
}));

module.exports = router;
