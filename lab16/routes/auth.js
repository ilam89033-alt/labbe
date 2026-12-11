// Задание 5: регистрация и вход (JWT).

const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const { JWT_SECRET, JWT_EXPIRES_IN } = require('../config');
const { HttpError } = require('../errors');
const { validate, registerSchema, loginSchema } = require('../validation');
const { findByEmail, createUser, publicUser } = require('../data/users');
const { asyncHandler } = require('../utils');

const router = express.Router();

router.post('/register', asyncHandler(async (req, res) => {
    const data = validate(registerSchema, req.body);

    if (findByEmail(data.email)) {
        throw new HttpError(409, 'Пользователь с таким email уже зарегистрирован');
    }

    const user = createUser(data);

    res.status(201).json({
        message: 'Пользователь успешно зарегистрирован',
        user: publicUser(user)
    });
}));

router.post('/login', asyncHandler(async (req, res) => {
    const data = validate(loginSchema, req.body);
    const user = findByEmail(data.email);

    if (!user || !(await bcrypt.compare(data.password, user.passwordHash))) {
        throw new HttpError(401, 'Неверный email или пароль');
    }

    const token = jwt.sign(
        { sub: user.id, email: user.email, name: user.name, role: user.role },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN }
    );

    res.json({
        message: 'Вход выполнен успешно',
        token,
        tokenType: 'Bearer',
        expiresIn: JWT_EXPIRES_IN,
        user: publicUser(user)
    });
}));

module.exports = router;
