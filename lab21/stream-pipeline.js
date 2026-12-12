#!/usr/bin/env node
// Задание 5: полноценный конвейер обработки данных:
// Readable → Validate → Enrich → Filter → Format → Writable (CSV)
// с backpressure, мониторингом, обработкой ошибок и отменой по таймауту.

const fs = require('fs');
const path = require('path');
const { once } = require('events');
const { Readable, Transform, Writable } = require('stream');
const { pipeline } = require('stream/promises');
const { GROUP, timestamp } = require('./utils');

const TOTAL = 10000;
const BATCH = 100;
const CSV_FILE = path.join(__dirname, 'students.csv');
const TIMEOUT_CSV_FILE = path.join(__dirname, 'students-timeout.csv');
const ERRORS_FILE = path.join(__dirname, 'errors.log');

const FIRST_NAMES = ['Иван', 'Мария', 'Пётр', 'Анна', 'Сергей', 'Ольга', 'Дмитрий', 'Елена', 'Алексей', 'Татьяна'];
const LAST_NAMES = ['Иванов', 'Петрова', 'Сидоров', 'Кузнецова', 'Смирнов', 'Попова', 'Волков', 'Соколова', 'Морозов', 'Новикова'];

// Простой генератор псевдослучайных чисел с seed (LCG).
function createRandom(seed) {
    let state = seed >>> 0;
    return () => {
        state = (state * 1664525 + 1013904223) >>> 0;
        return state / 0x100000000;
    };
}

// Генератор студентов со своим экземпляром ГПСЧ (одинаковые данные при каждом запуске).
function createStudentGenerator() {
    const rnd = createRandom(Number(GROUP));
    const int = (min, max) => min + Math.floor(rnd() * (max - min + 1));
    const choose = (list) => list[int(0, list.length - 1)];

    return (id) => {
        const marks = [int(2, 5), int(2, 5), int(2, 5)];
        const student = {
            id,
            name: `${choose(FIRST_NAMES)} ${choose(LAST_NAMES)}`,
            group: GROUP,
            course: int(1, 4),
            grade: int(2, 5),
            marks
        };
        if (id % 769 === 0) student.name = ''; // порция «битых» данных для валидатора
        return student;
    };
}

// ---------- Источник данных ----------
class StudentSource extends Readable {
    constructor(total, batchSize) {
        super({ objectMode: true, highWaterMark: batchSize });
        this.total = total;
        this.batchSize = batchSize;
        this.generated = 0;
        this.makeStudent = createStudentGenerator();
    }

    _read() {
        for (let i = 0; i < this.batchSize && this.generated < this.total; i += 1) {
            this.generated += 1;
            this.push(this.makeStudent(this.generated));
        }
        if (this.generated >= this.total) this.push(null);
    }
}

// ---------- Валидация ----------
function progressBar(percent) {
    const filled = Math.round(percent / 10);
    return '█'.repeat(filled) + '░'.repeat(10 - filled);
}

class ValidateTransform extends Transform {
    constructor(total, { progress = true } = {}) {
        super({ objectMode: true });
        this.total = total;
        this.progress = progress;
        this.seen = 0;
        this.valid = 0;
        this.errors = 0;
        this.errorLines = [];
        this.lastPercent = 0;
        this.startedAt = Date.now();
    }

    _transform(student, encoding, callback) {
        this.seen += 1;
        this.reportProgress();

        const problems = [];
        if (!student.name) problems.push('отсутствует name');
        if (!student.group) problems.push('отсутствует group');
        if (!Number.isInteger(student.course) || student.course < 1) problems.push('некорректный course');
        if (typeof student.grade !== 'number' || student.grade < 2 || student.grade > 5) problems.push('некорректный grade');

        if (problems.length > 0) {
            this.errors += 1;
            this.errorLines.push(`[${timestamp()}] [${GROUP}] Ошибка валидации: id=${student.id}, ${problems.join(', ')}`);
            callback();
            return;
        }
        this.valid += 1;
        callback(null, student);
    }

    reportProgress() {
        if (!this.progress) return;
        const percent = Math.floor((this.seen / this.total) * 100);
        if (percent >= this.lastPercent + 10) {
            this.lastPercent = Math.floor(percent / 10) * 10;
            const seconds = Math.max((Date.now() - this.startedAt) / 1000, 0.001);
            console.log(`[PROGRESS] ${progressBar(this.lastPercent)} ${this.lastPercent}% | ${this.seen}/${this.total} | ${Math.round(this.seen / seconds)} записей/сек`);
        }
    }
}

// ---------- Обогащение ----------
class EnrichTransform extends Transform {
    constructor() {
        super({ objectMode: true });
        this.enriched = 0;
    }

    _transform(student, encoding, callback) {
        const { marks, ...rest } = student;
        const average = marks.reduce((sum, mark) => sum + mark, 0) / marks.length;
        this.enriched += 1;
        callback(null, { ...rest, averageGrade: Number(average.toFixed(1)) });
    }
}

// ---------- Фильтрация ----------
class FilterTransform extends Transform {
    constructor(predicate) {
        super({ objectMode: true });
        this.predicate = predicate;
        this.kept = 0;
        this.removed = 0;
    }

    _transform(item, encoding, callback) {
        if (this.predicate(item)) {
            this.kept += 1;
            callback(null, item);
        } else {
            this.removed += 1;
            callback();
        }
    }
}

// ---------- Форматирование в CSV ----------
class FormatTransform extends Transform {
    constructor() {
        super({ writableObjectMode: true });
        this.headerSent = false;
    }

    _transform(student, encoding, callback) {
        const header = this.headerSent ? '' : 'id,name,group,course,grade,averageGrade\n';
        this.headerSent = true;
        callback(null, header + `${student.id},${student.name},${student.group},${student.course},${student.grade},${student.averageGrade}\n`);
    }
}

// ---------- Приёмник: запись CSV в файл ----------
class CsvWriter extends Writable {
    constructor(file, { slow = false } = {}) {
        super({ highWaterMark: 32 });
        this.fd = fs.openSync(file, 'w');
        this.written = 0;
        this.slow = slow;
        this.pauses = 0;
        this.resumes = 0;
        this.on('drain', () => {
            this.resumes += 1;
            if (this.resumes <= 3) console.log('[DRAIN] Продолжаем запись');
        });
    }

    _write(chunk, encoding, callback) {
        if (this.writableLength > this.writableHighWaterMark) {
            this.pauses += 1;
            if (this.pauses <= 3) {
                console.log(`[BACKPRESSURE] Writable переполнен на ${this.written + 1}-й записи`);
            }
        }
        fs.write(this.fd, chunk, (err) => {
            if (err) {
                callback(err);
                return;
            }
            this.written += 1;
            if (this.slow && this.written % 10 === 0) {
                setTimeout(callback, 5);
            } else {
                callback();
            }
        });
    }

    _destroy(err, callback) {
        if (this.fd === null) {
            callback(err);
            return;
        }
        fs.close(this.fd, () => {
            this.fd = null;
            callback(err);
        });
    }
}

// ---------- Запуск конвейера ----------
async function runPipeline({ csvFile, timeoutMs = null, slow = false, showProgress = true } = {}) {
    const source = new StudentSource(TOTAL, BATCH);
    const validate = new ValidateTransform(TOTAL, { progress: showProgress });
    const enrich = new EnrichTransform();
    const filter = new FilterTransform((student) => student.grade > 3);
    const format = new FormatTransform();
    const writer = new CsvWriter(csvFile, { slow });

    const streams = [source, validate, enrich, filter, format, writer];
    for (const stream of streams) {
        stream.on('error', (err) => {
            if (err.name !== 'AbortError') console.error(`[ERROR] ${err.message}`);
        });
    }

    const controller = timeoutMs ? new AbortController() : null;
    const timer = timeoutMs ? setTimeout(() => controller.abort(), timeoutMs) : null;
    const startedAt = Date.now();

    let aborted = false;
    try {
        if (controller) {
            await pipeline(source, validate, enrich, filter, format, writer, { signal: controller.signal });
        } else {
            await pipeline(source, validate, enrich, filter, format, writer);
        }
    } catch (err) {
        if (err.name === 'AbortError' || err.code === 'ABORT_ERR') {
            aborted = true;
        } else {
            console.error(`[ERROR] Конвейер остановлен: ${err.message}`);
            validate.errorLines.push(`[${timestamp()}] [${GROUP}] Ошибка конвейера: ${err.message}`);
        }
    } finally {
        if (timer) clearTimeout(timer);
    }

    return {
        aborted,
        seconds: (Date.now() - startedAt) / 1000,
        generated: TOTAL,
        valid: validate.valid,
        errors: validate.errors,
        errorLines: validate.errorLines,
        enriched: enrich.enriched,
        kept: filter.kept,
        removed: filter.removed,
        written: writer.written
    };
}

// ---------- Демонстрация backpressure ----------
async function demoBackpressure() {
    console.log('');
    console.log('=== Демонстрация backpressure ===');
    const slow = new Writable({
        objectMode: true,
        highWaterMark: 8,
        write(item, encoding, callback) {
            setTimeout(callback, 2);
        }
    });
    slow.on('drain', () => console.log('[DRAIN] Продолжаем запись'));

    let paused = false;
    for (let i = 1; i <= 40; i += 1) {
        const ok = slow.write({ i });
        if (!ok) {
            if (!paused) {
                paused = true;
                console.log(`[BACKPRESSURE] Writable переполнен на ${i}-й записи`);
                console.log('[BACKPRESSURE] Пауза, ждём drain');
            }
            await once(slow, 'drain');
            paused = false;
        }
    }
    slow.end();
    await once(slow, 'finish');
}

// ---------- Отмена по таймауту ----------
async function runTimeoutDemo() {
    console.log('');
    console.log('=== Отмена по таймауту ===');
    console.log('Запуск с таймаутом 1 сек...');
    const result = await runPipeline({
        csvFile: TIMEOUT_CSV_FILE,
        timeoutMs: 1000,
        slow: true,
        showProgress: false
    });
    if (result.aborted) {
        console.log('✗ Таймаут! Обработка отменена');
        console.log('✓ Все потоки корректно закрыты');
        console.log('✓ Ресурсы освобождены');
    } else {
        console.log('Конвейер успел завершиться до таймаута');
    }
    fs.rmSync(TIMEOUT_CSV_FILE, { force: true });
}

// ---------- Сравнение с async iterator ----------
async function runAsyncIteratorDemo() {
    console.log('');
    console.log('=== Сравнение с async iterator ===');
    const source = new StudentSource(TOTAL, BATCH);
    const validate = new ValidateTransform(TOTAL, { progress: false });
    const enrich = new EnrichTransform();
    const filter = new FilterTransform((student) => student.grade > 3);

    const startedAt = Date.now();
    let count = 0;
    for await (const student of source.pipe(validate).pipe(enrich).pipe(filter)) {
        count += 1;
    }
    const seconds = (Date.now() - startedAt) / 1000;
    console.log(`[ASYNC] Обработано: ${count} записей за ${seconds.toFixed(2)} сек`);
    console.log(`Скорость: ${Math.round(count / Math.max(seconds, 0.001))} записей/сек`);
}

(async () => {
    console.log(`=== Конвейер обработки данных (группа ${GROUP}) ===`);
    console.log(`Источник: ${TOTAL} студентов`);
    console.log('Фильтр: оценка > 3');
    console.log('');

    const result = await runPipeline({ csvFile: CSV_FILE });

    console.log('');
    console.log('=== Результаты ===');
    console.log(`Всего сгенерировано:       ${result.generated}`);
    console.log(`Прошло валидацию:          ${result.valid}`);
    console.log(`Обогащено:                 ${result.enriched}`);
    console.log(`Удалено фильтром:          ${result.removed}`);
    console.log(`Записано в CSV:            ${result.written}`);
    console.log(`Ошибок:                    ${result.errors}`);
    console.log(`Время выполнения:          ${result.seconds.toFixed(2)} сек`);
    console.log(`Средняя скорость:          ${Math.round(result.written / Math.max(result.seconds, 0.001))} записей/сек`);
    console.log(`Файл: students.csv (${(fs.statSync(CSV_FILE).size / 1024).toFixed(1)} КБ)`);

    fs.writeFileSync(ERRORS_FILE, result.errorLines.join('\n') + (result.errorLines.length ? '\n' : ''), 'utf8');

    await demoBackpressure();
    await runTimeoutDemo();
    await runAsyncIteratorDemo();

    console.log('');
    console.log('=== Содержимое students.csv (первые строки) ===');
    console.log(fs.readFileSync(CSV_FILE, 'utf8').trim().split('\n').slice(0, 4).join('\n'));
    console.log('...');

    console.log('');
    console.log('=== Содержимое errors.log ===');
    const errorLines = fs.readFileSync(ERRORS_FILE, 'utf8').trim().split('\n');
    console.log(errorLines.slice(0, 5).join('\n'));
    if (errorLines.length > 5) console.log(`... (всего ${errorLines.length} строк)`);
})();
