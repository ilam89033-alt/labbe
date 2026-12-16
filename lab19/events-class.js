#!/usr/bin/env node
// Задание 3: наследование от EventEmitter - DatabaseConnection.

const EventEmitter = require('events');
const { GROUP, section, subsection } = require('./utils');

class DatabaseConnection extends EventEmitter {
    constructor(database = 'students-db') {
        super();
        this.database = database;
        this.connected = false;
    }

    connect() {
        this.connected = true;
        this.emit('connect', { database: this.database });
        return this;
    }

    query(sql) {
        if (!this.connected) {
            this.emit('error', new Error('Нет соединения с базой данных'));
            return null;
        }
        const rows = /^\s*select/i.test(sql) ? 50 : 1;
        const result = { sql, rows };
        this.emit('query', result);
        return result;
    }

    close() {
        this.connected = false;
        this.emit('close');
    }

    error(err) {
        this.emit('error', err);
    }
}

section(`DatabaseConnection (группа ${GROUP})`);

const db = new DatabaseConnection();

// Подписка на все события с логированием.
db.on('connect', ({ database }) => {
    console.log(`[EVENT] Подключение к БД: ${database}...`);
    console.log('[EVENT] Соединение установлено');
});

db.on('query', ({ sql, rows }) => {
    console.log(`[EVENT] Выполнение запроса: ${sql}`);
    console.log(`[EVENT] Результат: ${rows} ${rows === 1 ? 'запись добавлена' : 'записей'}`);
});

db.on('close', () => {
    console.log('[EVENT] Закрытие соединения');
    console.log('[EVENT] Соединение закрыто');
});

db.on('error', (err) => {
    console.log(`[EVENT] Ошибка: ${err.message}`);
});

// Последовательность операций.
db.connect();
db.query('SELECT * FROM students');
db.query('INSERT INTO students');
db.close();

subsection('Демонстрация ошибки');

// У error есть специальный статус: без слушателя Node.js выбрасывает исключение.
const unsafe = new EventEmitter();
try {
    unsafe.emit('error', new Error('Connection timeout'));
} catch (err) {
    console.log(`[EVENT] Ошибка: ${err.message}`);
    console.log('(без слушателя error - процесс упал бы с исключением)');
}

// Корректная обработка: слушатель error зарегистрирован.
const safe = new EventEmitter();
safe.on('error', (err) => console.log(`[EVENT] Ошибка обработана: ${err.message}`));
safe.emit('error', new Error('Connection timeout'));
