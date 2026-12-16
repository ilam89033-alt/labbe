// Пользователи в памяти. Пароли хранятся в виде bcrypt-хэшей.

const bcrypt = require('bcryptjs');

const users = [];
let nextUserId = 1;

function addUser({ name, email, password, role = 'reader' }) {
    const user = {
        id: nextUserId,
        name,
        email,
        passwordHash: bcrypt.hashSync(password, 10),
        role,
        createdAt: new Date().toISOString()
    };
    nextUserId += 1;
    users.push(user);
    return user;
}

// Демонстрационные пользователи (пароли указаны в README).
function seedUsers() {
    addUser({ name: 'Администратор', email: 'admin@library.ru', password: 'admin12345', role: 'admin' });
    addUser({ name: 'Читатель', email: 'reader@library.ru', password: 'reader12345', role: 'reader' });
}

seedUsers();

function findByEmail(email) {
    const normalized = String(email).trim().toLowerCase();
    return users.find((user) => user.email.toLowerCase() === normalized);
}

function findById(id) {
    return users.find((user) => user.id === id);
}

function createUser({ name, email, password }) {
    return addUser({ name, email, password, role: 'reader' });
}

function publicUser(user) {
    const { passwordHash, ...safe } = user; // eslint-disable-line no-unused-vars
    return safe;
}

function listUsers() {
    return users.map(publicUser);
}

function deleteUser(id) {
    const index = users.findIndex((user) => user.id === id);
    if (index === -1) return false;
    users.splice(index, 1);
    return true;
}

module.exports = {
    findByEmail,
    findById,
    createUser,
    publicUser,
    listUsers,
    deleteUser
};
