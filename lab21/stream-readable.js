#!/usr/bin/env node
// Задание 1: Readable-поток и чтение в flowing-режиме (событие data).

const { Readable } = require('stream');
const { GROUP, STUDENT } = require('./utils');

const parts = [
    `Группа: ${GROUP}`,
    `Студент: ${STUDENT}`,
    'Лабораторная работа: №21',
    'Тема: Потоки в Node.js'
];

let index = 0;

const readable = new Readable({
    read() {
        if (index < parts.length) {
            this.push(parts[index]);
            index += 1;
        } else {
            this.push(null); // конец потока
        }
    }
});

console.log('=== Демонстрация Readable-потока ===');

let chunks = 0;
let bytes = 0;

readable.on('data', (chunk) => {
    chunks += 1;
    bytes += Buffer.byteLength(chunk);
    console.log(`[CHUNK ${chunks}] ${chunk}`);
});

readable.on('end', () => {
    console.log('[END] Поток завершён');
    console.log(`Всего получено чанков: ${chunks}`);
    console.log(`Общий размер данных: ${bytes} байт`);
});

readable.on('error', (err) => {
    console.error(`[ERROR] ${err.message}`);
});
