#!/usr/bin/env node
// Задание 3: pipe() и pipeline() - разница в обработке ошибок и очистке ресурсов.

const fs = require('fs');
const path = require('path');
const { Transform } = require('stream');
const { pipeline } = require('stream/promises');
const { GROUP, STUDENT } = require('./utils');

const INPUT = path.join(__dirname, 'input.txt');
const OUTPUT_PIPE = path.join(__dirname, 'output-pipe.txt');
const OUTPUT_PIPE_ERROR = path.join(__dirname, 'output-pipe-error.txt');
const OUTPUT_PIPELINE = path.join(__dirname, 'output-pipeline.txt');
const OUTPUT_PIPELINE_ERROR = path.join(__dirname, 'output-pipeline-error.txt');
const OUTPUT_CHAIN = path.join(__dirname, 'output-chain.txt');
const MISSING = path.join(__dirname, 'missing.txt');

// Готовим исходный файл для демонстраций.
if (!fs.existsSync(INPUT)) {
    const lines = [];
    for (let i = 1; i <= 12; i += 1) {
        lines.push(`${i}. ${GROUP} | ${STUDENT} | Лабораторная работа №21 | Потоки в Node.js`);
    }
    fs.writeFileSync(INPUT, lines.join('\n') + '\n', 'utf8');
}

const fileSize = (file) => (fs.existsSync(file) ? fs.statSync(file).size : 0);

function pipeCopy(source, destination) {
    return new Promise((resolve, reject) => {
        const readable = fs.createReadStream(source);
        const writable = fs.createWriteStream(destination);
        readable.on('error', reject);
        writable.on('error', reject);
        writable.on('finish', resolve);
        readable.pipe(writable);
    });
}

function pipeWithError() {
    return new Promise((resolve) => {
        const readable = fs.createReadStream(MISSING);
        const writable = fs.createWriteStream(OUTPUT_PIPE_ERROR);

        readable.on('error', (err) => {
            console.log(`✗ Ошибка: ${err.message}`);
            setTimeout(() => {
                // pipe() не закрывает целевой поток, если упал источник.
                console.log(`⚠ Внимание: pipe() не закрыл целевой поток! (writableEnded = ${writable.writableEnded})`);
                console.log('⚠ Возможна утечка памяти.');
                writable.destroy();
                resolve();
            }, 50);
        });

        readable.pipe(writable);
    });
}

async function pipelineCopy(source, destination, label) {
    console.log(`Чтение: ${path.basename(source)}`);
    console.log(`Запись: ${path.basename(destination)}`);
    try {
        await pipeline(fs.createReadStream(source), fs.createWriteStream(destination));
        console.log('✓ Копирование завершено');
        console.log(`Размер: ${fileSize(destination)} байт`);
    } catch (err) {
        console.log(`✗ Ошибка: ${err.message}`);
        console.log('✓ Все потоки автоматически закрыты');
        console.log('✓ Утечек нет');
    }
}

class UpperCaseTransform extends Transform {
    _transform(chunk, encoding, callback) {
        callback(null, chunk.toString('utf8').toUpperCase());
    }
}

class ReverseTransform extends Transform {
    _transform(chunk, encoding, callback) {
        const reversed = chunk
            .toString('utf8')
            .split('\n')
            .map((line) => [...line].reverse().join(''))
            .join('\n');
        callback(null, reversed);
    }
}

(async () => {
    console.log('=== Демонстрация pipe() ===');
    console.log('Чтение: input.txt');
    console.log('Запись: output-pipe.txt');
    await pipeCopy(INPUT, OUTPUT_PIPE);
    console.log('✓ Копирование завершено');
    console.log(`Размер: ${fileSize(OUTPUT_PIPE)} байт`);

    console.log('');
    console.log('=== Демонстрация pipe() с ошибкой ===');
    await pipeWithError();

    console.log('');
    console.log('=== Демонстрация pipeline() ===');
    await pipelineCopy(INPUT, OUTPUT_PIPELINE);

    console.log('');
    console.log('=== Демонстрация pipeline() с ошибкой ===');
    await pipelineCopy(MISSING, OUTPUT_PIPELINE_ERROR);

    console.log('');
    console.log('=== Цепочка потоков ===');
    console.log('input.txt → uppercase → reverse → output-chain.txt');
    await pipeline(
        fs.createReadStream(INPUT),
        new UpperCaseTransform(),
        new ReverseTransform(),
        fs.createWriteStream(OUTPUT_CHAIN)
    );
    console.log('✓ Обработка завершена');

    console.log('');
    console.log('Сравнение содержимого (1-я строка):');
    console.log(`input.txt:        ${fs.readFileSync(INPUT, 'utf8').split('\n')[0]}`);
    console.log(`output-chain.txt: ${fs.readFileSync(OUTPUT_CHAIN, 'utf8').split('\n')[0]}`);
})();
