// Лабораторная работа № 14, задание 4.
// Потоковая обработка большого файла data_13.txt:
// генерация 100 000 строк, подсчёт статистики и фильтрация чисел > 500.

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const readline = require('readline');
const { once } = require('events');
const { Readable } = require('stream');
const { pipeline } = require('stream/promises');
const { performance } = require('perf_hooks');

const {
    VARIANT,
    wrapError,
    pathExists,
    formatBytes
} = require('./lab14-utils');

const TOTAL_LINES = 100_000;
const CHUNK_SIZE = 64 * 1024; // буфер чтения 64 КБ, как требует задание
const FILTER_THRESHOLD = 500; // вариант 13: оставить строки с числом > 500

const INPUT_NAME = `data_${VARIANT}.txt`;
const PROCESSED_NAME = `processed_${VARIANT}.txt`;
const FILTERED_NAME = `filtered_${VARIANT}.txt`;

const INPUT_PATH = path.join(process.cwd(), INPUT_NAME);
const PROCESSED_PATH = path.join(process.cwd(), PROCESSED_NAME);
const FILTERED_PATH = path.join(process.cwd(), FILTERED_NAME);

// Асинхронный генератор строк для создания исходного файла.
// Благодаря генератору файл создаётся потоком, без хранения всех строк в памяти.
async function* generateLines(total) {
    for (let lineNumber = 1; lineNumber <= total; lineNumber++) {
        const value = Math.floor(Math.random() * 1000) + 1; // число от 1 до 1000
        yield `${lineNumber}, ${value}, Вариант ${VARIANT}\n`;
    }
}

// Создаёт файл data_13.txt, если его ещё нет
async function ensureInputFile() {
    if (await pathExists(INPUT_PATH)) {
        const stats = await fsp.stat(INPUT_PATH);
        console.log(`ℹ️ Файл уже существует: ${INPUT_NAME} (${formatBytes(stats.size)})`);
        return stats;
    }

    console.log(`⏳ Генерация ${INPUT_NAME}: ${TOTAL_LINES.toLocaleString('ru-RU')} строк...`);
    const startedAt = performance.now();

    try {
        await pipeline(
            Readable.from(generateLines(TOTAL_LINES)),
            fs.createWriteStream(INPUT_PATH, { encoding: 'utf8' })
        );
    } catch (err) {
        throw wrapError(err, 'генерация файла', INPUT_NAME);
    }

    const elapsed = (performance.now() - startedAt) / 1000;
    const stats = await fsp.stat(INPUT_PATH);
    console.log(`✅ Файл создан: ${INPUT_NAME} (${formatBytes(stats.size)}) за ${elapsed.toFixed(2)} сек.`);
    return stats;
}

// Записывает порцию текста в поток с учётом обратного давления
function writeChunk(stream, text) {
    return new Promise((resolve, reject) => {
        const onError = (err) => {
            stream.off('error', onError);
            reject(err);
        };

        stream.once('error', onError);
        stream.write(text, 'utf8', (err) => {
            stream.off('error', onError);
            if (err) reject(err);
            else resolve();
        });
    });
}

// Обрабатывает исходный файл через поток и readline
async function processInputFile(inputStats) {
    const input = fs.createReadStream(INPUT_PATH, {
        encoding: 'utf8',
        highWaterMark: CHUNK_SIZE
    });

    const lines = readline.createInterface({
        input,
        crlfDelay: Infinity
    });

    const filteredStream = fs.createWriteStream(FILTERED_PATH, { encoding: 'utf8' });

    let lineCount = 0;
    let validCount = 0;
    let invalidLines = 0;
    let sum = 0;
    let min = Infinity;
    let max = -Infinity;
    let greaterThanThreshold = 0;
    let filteredBuffer = [];
    let lastProgress = 0;
    let nextProgress = 10;

    const startedAt = performance.now();

    try {
        for await (const line of lines) {
            lineCount += 1;

            // Формат строки: "номер, число, Вариант 13"
            const parts = line.split(',');
            const value = Number(parts[1]);

            if (parts.length < 2 || !Number.isFinite(value)) {
                invalidLines += 1;
                continue;
            }

            validCount += 1;
            sum += value;
            if (value < min) min = value;
            if (value > max) max = value;

            // Дополнительное условие варианта 13: строки с числом > 500
            if (value > FILTER_THRESHOLD) {
                greaterThanThreshold += 1;
                filteredBuffer.push(line);

                // Пишем на диск крупными порциями, не накапливая весь файл
                if (filteredBuffer.length >= 1000) {
                    await writeChunk(filteredStream, filteredBuffer.join('\n') + '\n');
                    filteredBuffer = [];
                }
            }

            // Прогресс по прочитанным байтам, каждые 10 %.
            // 100 % показываем только после обработки последней строки.
            const percent = Math.min(99, Math.floor((input.bytesRead / inputStats.size) * 100));
            if (percent >= nextProgress) {
                while (nextProgress <= percent && nextProgress <= 100) {
                    console.log(
                        `⏳ Прогресс: ${nextProgress}% ` +
                        `(${lineCount.toLocaleString('ru-RU')} строк обработано)`
                    );
                    lastProgress = nextProgress;
                    nextProgress += 10;
                }
            }
        }

        if (filteredBuffer.length > 0) {
            await writeChunk(filteredStream, filteredBuffer.join('\n') + '\n');
        }

        if (lastProgress < 100) {
            console.log(
                `⏳ Прогресс: 100% ` +
                `(${lineCount.toLocaleString('ru-RU')} строк обработано)`
            );
        }

        const finishPromise = once(filteredStream, 'finish');
        filteredStream.end();
        await finishPromise;
    } catch (err) {
        filteredStream.destroy();
        lines.close();
        input.destroy();
        throw wrapError(err, 'потоковая обработка файла', INPUT_NAME);
    }

    const elapsed = (performance.now() - startedAt) / 1000;
    const average = validCount > 0 ? sum / validCount : 0;

    return {
        lineCount,
        validCount,
        invalidLines,
        sum,
        average,
        min: Number.isFinite(min) ? min : 0,
        max: Number.isFinite(max) ? max : 0,
        greaterThanThreshold,
        elapsed
    };
}

// Сохраняет результаты обработки в processed_13.txt
async function saveProcessedResults(inputStats, results) {
    const content = [
        `📊 Результаты обработки файла ${INPUT_NAME}`,
        `Размер файла: ${formatBytes(inputStats.size)} (${inputStats.size} байт)`,
        '',
        `Всего строк: ${results.lineCount.toLocaleString('ru-RU')}`,
        `Сумма чисел: ${results.sum.toLocaleString('ru-RU')}`,
        `Среднее значение: ${results.average.toFixed(2)}`,
        `Максимальное число: ${results.max}`,
        `Минимальное число: ${results.min}`,
        `Некорректных строк: ${results.invalidLines}`,
        '',
        `Дополнительное условие варианта ${VARIANT}:`,
        `  - Строк с числом больше ${FILTER_THRESHOLD}: ${results.greaterThanThreshold.toLocaleString('ru-RU')}`,
        `  - Эти строки записаны в файл ${FILTERED_NAME}`,
        '',
        `⏱ Время обработки: ${results.elapsed.toFixed(2)} сек.`
    ].join('\n') + '\n';

    try {
        await fsp.writeFile(PROCESSED_PATH, content, 'utf8');
    } catch (err) {
        throw wrapError(err, 'запись результатов', PROCESSED_NAME);
    }
}

// Выводит итоговую статистику в консоль
function printResults(inputStats, results) {
    console.log('');
    console.log('✅ Обработка завершена!');
    console.log('📊 Результаты:');
    console.log(`  - Всего строк: ${results.lineCount.toLocaleString('ru-RU')}`);
    console.log(`  - Сумма чисел: ${results.sum.toLocaleString('ru-RU')}`);
    console.log(`  - Среднее значение: ${results.average.toFixed(2)}`);
    console.log(`  - Максимальное число: ${results.max}`);
    console.log(`  - Минимальное число: ${results.min}`);
    console.log(`  - Некорректных строк: ${results.invalidLines}`);
    console.log(`  - Чисел больше ${FILTER_THRESHOLD}: ${results.greaterThanThreshold.toLocaleString('ru-RU')}`);
    console.log(`  - Размер исходного файла: ${formatBytes(inputStats.size)} (${inputStats.size} байт)`);
    console.log('');
    console.log(`📄 Результаты сохранены в: ${PROCESSED_NAME}`);
    console.log(`📄 Отфильтрованные строки сохранены в: ${FILTERED_NAME}`);
    console.log(`⏱ Время выполнения: ${results.elapsed.toFixed(2)} сек.`);
}

async function main() {
    console.log('=== ЗАДАНИЕ 4: потоковая обработка данных ===');
    console.log(`📊 Обработка файла: ${INPUT_NAME}`);

    const inputStats = await ensureInputFile();
    console.log(`Размер файла: ${formatBytes(inputStats.size)}`);

    const results = await processInputFile(inputStats);
    await saveProcessedResults(inputStats, results);
    printResults(inputStats, results);
}

main().catch((err) => {
    console.error('❌ Ошибка задания 4:', err.message);
    if (err.operation) console.error(`   Операция: ${err.operation}`);
    if (err.code) console.error(`   Код: ${err.code}`);
    process.exitCode = 1;
});
