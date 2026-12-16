// Задание 5: административные маршруты (/api/admin, только для роли admin).

const express = require('express');
const { HttpError } = require('../errors');
const { listUsers, deleteUser, findById } = require('../data/users');

const router = express.Router();

router.get('/users', (req, res) => {
    res.json({ total: listUsers().length, users: listUsers() });
});

router.delete('/users/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
        throw new HttpError(400, 'ID пользователя должен быть положительным целым числом');
    }
    if (id === req.user.sub) {
        throw new HttpError(400, 'Нельзя удалить собственный аккаунт');
    }

    const user = findById(id);
    if (!user) throw new HttpError(404, 'Пользователь не найден');

    deleteUser(id);
    res.json({ message: 'Пользователь удалён', id });
});

module.exports = router;
