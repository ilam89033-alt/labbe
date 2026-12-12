#!/usr/bin/env node
// Задание 2: Writable-поток, метод write() и обработка backpressure.

const { Writable } = require('stream');
const { GROUP, STUDENT } = require('./utils');

const parts = [
    `Группа: ${GROUP}`,
    `Студент: ${STUDENT}`,
    'Лабораторная работа: №21',
    'Тема: Потоки в Node.js'
];

let written = 0;

const writable = new Writable({
    highWaterMark: 16, // маленький буфер, чтобы показать backpressure
    write(chunk, encoding, callback) {
        console.log(`[WRITE] ${chunk}`);
        // Имитация задержки обработки.
        setTimeout(() => {
            written += 1;
            callback();
        }, 100);
    }
});

writable.on('drain', () => {
    console.log('[DRAIN] Буфер освобождён, продолжаем запись');
});

writable.on('finish', () => {
    console.log('[FINISH] Все данные записаны');
    console.log(`Всего записано: ${written} чанка`);
});

writable.on('error', (err) => console.error(`[ERROR] ${err.message}`));

async function main() {
    console.log('=== Демонстрация Writable-потока ===');
    for (const part of parts) {
        const ok = writable.write(part);
        console.log(`write() вернул: ${ok}${ok ? '' : ' ← буфер переполнен!'}`);
        if (!ok) {
            console.log('[WAIT] Ждём событие drain...');
            await new Promise((resolve) => writable.once('drain', resolve));
        }
    }
    writable.end();
}

main();
