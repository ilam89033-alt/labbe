// Лабораторная работа № 14, задание 5 (вариант 13).
// Тестовая структура, копирование через потоки/чанки и инкрементальная синхронизация.

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const { Readable } = require('stream');
const { pipeline } = require('stream/promises');
const { performance } = require('perf_hooks');

const {
    VARIANT,
    wrapError,
    pathExists,
    ensureDir,
    formatBytes,
    formatDateTime,
    walkDirectory
} = require('./lab14-utils');

const SOURCE_NAME = `source_${VARIANT}`;
const BACKUP_NAME = `backup_${VARIANT}`;
const REPORT_NAME = `sync_report_${VARIANT}.txt`;

const SOURCE_ROOT = path.join(process.cwd(), SOURCE_NAME);
const BACKUP_ROOT = path.join(process.cwd(), BACKUP_NAME);
const MANIFEST_PATH = path.join(SOURCE_ROOT, 'manifest.json');
const REPORT_PATH = path.join(process.cwd(), REPORT_NAME);

const KB = 1024;
const LARGE_FILE = 1024 * KB; // 1 МБ
const CHUNK_SIZE = 512 * KB; // 512 КБ
const MTIME_TOLERANCE = 2; // допуск сравнения времени изменения, мс

const STREAM_EXTENSIONS = new Set(['.txt', '.js', '.json']);
const TEXT_EXTENSIONS = new Set([
    '.txt', '.js', '.json', '.md', '.css', '.html', '.csv', '.log', '.svg', '.ini'
]);

// 20 файлов в корне: [относительный путь, размер в КБ]
const ROOT_FILES = [
    ['notes.txt', 4],
    ['large_notes.txt', 1030], // больше 1 МБ — копирование чанками
    ['script.js', 8],
    ['utils.js', 12],
    ['config.json', 2],
    ['package.json', 1],
    ['readme.md', 5],
    ['documentation.md', 10],
    ['styles.css', 6],
    ['index.html', 4],
    ['data.csv', 16],
    ['debug.log', 24],
    ['archive.bin', 64],
    ['photo.jpg', 32],
    ['large_photo.jpg', 1040], // больше 1 МБ — копирование чанками
    ['picture.png', 48],
    ['animation.gif', 20],
    ['icon.svg', 3],
    ['settings.ini', 2],
    ['license.txt', 1]
];

// 3 подпапки с файлами
const SUBFOLDER_FILES = [
    ['subfolder_1/report.txt', 2],
    ['subfolder_1/app.js', 4],
    ['subfolder_1/cover.jpg', 16],
    ['subfolder_2/users.json', 3],
    ['subfolder_2/guide.md', 1],
    ['subfolder_2/logo.png', 8],
    ['subfolder_3/stream.js', 5],
    ['subfolder_3/notes.txt', 4],
    ['subfolder_3/blob.bin', 32]
];

const ALL_FILES = [...ROOT_FILES, ...SUBFOLDER_FILES];

function pathFrom(root, relativePath) {
    return path.join(root, ...relativePath.split('/'));
}

function relativeTo(root, absolutePath) {
    return path.relative(root, absolutePath).split(path.sep).join('/');
}

function copyMethod(file) {
    if (file.size > LARGE_FILE) return 'chunked';
    if (STREAM_EXTENSIONS.has(file.extension)) return 'stream';
    return 'copy';
}

function methodLabel(method) {
    if (method === 'chunked') return `чанками по ${CHUNK_SIZE / KB} КБ`;
    if (method === 'stream') return 'через поток';
    return 'обычное копирование';
}

// Генерирует тестовый файл нужного размера через поток
async function generateFile(filePath, size) {
    const extension = path.extname(filePath).toLowerCase();

    async function* chunks() {
        let written = 0;
        let line = 1;

        while (written < size) {
            let chunk;

            if (TEXT_EXTENSIONS.has(extension)) {
                const text = extension === '.json'
                    ? `  "property_${line}": "значение ${line}",\n`
                    : `Строка ${line}: тестовые данные для ЛР № 14.\n`;
                chunk = Buffer.from(text, 'utf8');
            } else {
                chunk = Buffer.alloc(Math.min(64 * KB, size - written), line % 256);
            }

            if (written + chunk.length > size) {
                chunk = chunk.subarray(0, size - written);
            }

            written += chunk.length;
            line += 1;
            yield chunk;
        }
    }

    try {
        await pipeline(Readable.from(chunks()), fs.createWriteStream(filePath));
    } catch (err) {
        throw wrapError(err, 'генерация файла', filePath);
    }
}

// Создаёт отсутствующие файлы и manifest.json
async function prepareSource() {
    await ensureDir(SOURCE_ROOT);

    for (const [relativePath, sizeKB] of ALL_FILES) {
        const fullPath = pathFrom(SOURCE_ROOT, relativePath);
        await ensureDir(path.dirname(fullPath));

        if (await pathExists(fullPath)) continue;

        await generateFile(fullPath, sizeKB * KB);
        console.log(`📄 Создан: ${relativePath} (${formatBytes(sizeKB * KB)})`);
    }

    const scan = await walkDirectory(SOURCE_ROOT, {
        filterFile: (fullPath) => path.basename(fullPath) !== 'manifest.json'
    });

    const files = scan.files.map((file) => {
        const method = copyMethod(file);
        return {
            path: relativeTo(SOURCE_ROOT, file.path),
            sizeBytes: file.size,
            copyMethod: method,
            chunks: method === 'chunked' ? Math.ceil(file.size / CHUNK_SIZE) : 0
        };
    }).sort((a, b) => a.path.localeCompare(b.path, 'ru'));

    const totalSize = files.reduce((sum, file) => sum + file.sizeBytes, 0);
    const manifest = {
        variant: VARIANT,
        totalFiles: files.length,
        totalSizeBytes: totalSize,
        totalSizeFormatted: formatBytes(totalSize),
        files
    };
    const content = JSON.stringify(manifest, null, 2) + '\n';

    // Не перезаписываем manifest без изменений, иначе сломается инкрементальность
    const oldContent = (await pathExists(MANIFEST_PATH))
        ? await fsp.readFile(MANIFEST_PATH, 'utf8')
        : null;

    if (oldContent !== content) {
        await fsp.writeFile(MANIFEST_PATH, content, 'utf8');
    }

    return manifest;
}

// Возвращает Map: относительный путь -> сведения о файле
async function fileMap(root, allowMissing = false) {
    if (allowMissing && !(await pathExists(root))) return new Map();

    const scan = await walkDirectory(root);
    const map = new Map();

    for (const file of scan.files) {
        const relativePath = relativeTo(root, file.path);
        map.set(relativePath, {
            relativePath,
            absolutePath: file.path,
            size: file.size,
            mtimeMs: file.mtimeMs,
            extension: file.extension
        });
    }

    return map;
}

// Сравнивает source и backup по размеру и времени изменения
async function compareDirectories() {
    const source = await fileMap(SOURCE_ROOT);
    const backup = await fileMap(BACKUP_ROOT, true);

    const same = [];
    const changed = [];
    const added = [];
    const removed = [];

    for (const [relativePath, sourceFile] of source) {
        const backupFile = backup.get(relativePath);
        if (!backupFile) {
            added.push(sourceFile);
            continue;
        }

        const reasons = [];
        if (sourceFile.size !== backupFile.size) reasons.push('размер');
        if (Math.abs(sourceFile.mtimeMs - backupFile.mtimeMs) > MTIME_TOLERANCE) {
            reasons.push('время изменения');
        }

        if (reasons.length) changed.push({ ...sourceFile, reasons });
        else same.push(sourceFile);
    }

    for (const [relativePath, backupFile] of backup) {
        if (!source.has(relativePath)) removed.push(backupFile);
    }

    return { source, backup, same, changed, added, removed };
}

// Копирование файла > 1 МБ блоками по 512 КБ
async function copyInChunks(sourcePath, destinationPath) {
    const sourceHandle = await fsp.open(sourcePath, 'r');
    let destinationHandle = null;

    try {
        destinationHandle = await fsp.open(destinationPath, 'w');
        const buffer = Buffer.alloc(CHUNK_SIZE);
        let position = 0;
        let chunks = 0;

        while (true) {
            const { bytesRead } = await sourceHandle.read(buffer, 0, CHUNK_SIZE, position);
            if (bytesRead === 0) break;

            await destinationHandle.write(buffer, 0, bytesRead, position);
            position += bytesRead;
            chunks += 1;
        }

        return chunks;
    } finally {
        if (destinationHandle) await destinationHandle.close();
        await sourceHandle.close();
    }
}

async function copyFile(sourcePath, destinationPath, method) {
    const stats = await fsp.stat(sourcePath);

    try {
        let chunks = 0;

        if (method === 'chunked') {
            chunks = await copyInChunks(sourcePath, destinationPath);
        } else if (method === 'stream') {
            await pipeline(
                fs.createReadStream(sourcePath),
                fs.createWriteStream(destinationPath)
            );
        } else {
            await fsp.copyFile(sourcePath, destinationPath);
        }

        // Сохраняем mtime источника для повторного инкрементального запуска
        await fsp.utimes(destinationPath, stats.atime, stats.mtime);
        return { size: stats.size, chunks };
    } catch (err) {
        await fsp.rm(destinationPath, { force: true }).catch(() => {});
        throw wrapError(err, 'копирование файла', sourcePath);
    }
}

// Копирует только новые и изменённые файлы
async function copyChanged(comparison) {
    const plan = [
        ...comparison.added.map((file) => ({ ...file, reason: 'новый' })),
        ...comparison.changed.map((file) => ({ ...file, reason: 'изменён' }))
    ];

    const stats = {
        added: comparison.added.length,
        changed: comparison.changed.length,
        skipped: comparison.same.length,
        stream: 0,
        chunked: 0,
        copy: 0,
        bytes: 0,
        elapsed: 0
    };

    if (plan.length === 0) {
        console.log('ℹ️ Новых или изменённых файлов нет — копирование не требуется.');
        return stats;
    }

    const startedAt = performance.now();

    for (let index = 0; index < plan.length; index++) {
        const file = plan[index];
        const destination = pathFrom(BACKUP_ROOT, file.relativePath);
        const method = copyMethod(file);

        await ensureDir(path.dirname(destination));
        const result = await copyFile(file.absolutePath, destination, method);

        stats.bytes += result.size;
        if (method === 'stream') stats.stream += 1;
        else if (method === 'chunked') stats.chunked += 1;
        else stats.copy += 1;

        const percent = Math.round(((index + 1) / plan.length) * 100);
        const chunks = method === 'chunked' ? `, чанков: ${result.chunks}` : '';
        console.log(
            `⏳ Прогресс копирования: ${index + 1}/${plan.length} (${percent}%) — ` +
            `${file.relativePath} [${file.reason}; ${methodLabel(method)}${chunks}]`
        );
    }

    stats.elapsed = (performance.now() - startedAt) / 1000;
    return stats;
}

function addFileList(lines, title, files, extra = () => '') {
    lines.push(`${title}: ${files.length}`);
    if (files.length === 0) {
        lines.push('  —');
        return;
    }
    for (const file of files) {
        lines.push(`  - ${file.relativePath} (${file.size} Б)${extra(file)}`);
    }
}

async function saveReport(before, after, stats) {
    const lines = [
        '🔄 ОТЧЁТ О СИНХРОНИЗАЦИИ ДИРЕКТОРИЙ',
        '='.repeat(55),
        `Вариант: ${VARIANT}`,
        `Дата: ${formatDateTime(new Date())}`,
        `Источник: ${SOURCE_NAME}`,
        `Резервная копия: ${BACKUP_NAME}`,
        'Дополнительное условие: инкрементальное копирование',
        '',
        '📋 Сравнение до копирования:',
        `  Совпадают: ${before.same.length}`,
        `  Изменены: ${before.changed.length}`,
        `  Добавлены: ${before.added.length}`,
        `  Удалены: ${before.removed.length}`,
        '',
        '📋 Инкрементальное копирование:',
        `  Новых: ${stats.added}`,
        `  Изменённых: ${stats.changed}`,
        `  Пропущено: ${stats.skipped}`,
        `  Потоков: ${stats.stream}, чанков: ${stats.chunked}, обычных: ${stats.copy}`,
        `  Размер: ${formatBytes(stats.bytes)} (${stats.bytes} байт)`,
        `  Время: ${stats.elapsed.toFixed(2)} сек.`,
        '',
        '📋 Сравнение после копирования:',
        `  Совпадают: ${after.same.length}`,
        `  Изменены: ${after.changed.length}`,
        `  Добавлены: ${after.added.length}`,
        `  Удалены: ${after.removed.length}`,
        ''
    ];

    addFileList(lines, 'Изменённые файлы до копирования', before.changed,
        (file) => ` — причины: ${file.reasons.join(', ')}`);
    lines.push('');
    addFileList(lines, 'Добавленные файлы до копирования', before.added);
    lines.push('');
    addFileList(lines, 'Удалённые файлы (только в backup)', before.removed);

    try {
        await fsp.writeFile(REPORT_PATH, lines.join('\n') + '\n', 'utf8');
    } catch (err) {
        throw wrapError(err, 'запись отчёта', REPORT_NAME);
    }
}

function printSummary(manifest, comparison) {
    const files = [...comparison.source.values()];
    const totalSize = files.reduce((sum, file) => sum + file.size, 0);

    console.log(`📂 Источник: ${SOURCE_NAME} → ${BACKUP_NAME}`);
    console.log(`📋 Файлов: ${files.length}, размер: ${formatBytes(totalSize)}`);
    console.log(`📄 В manifest.json: ${manifest.totalFiles} файлов`);

    const byExtension = new Map();
    for (const file of files) {
        const extension = file.extension || '(без расширения)';
        if (!byExtension.has(extension)) byExtension.set(extension, { count: 0, size: 0 });
        const item = byExtension.get(extension);
        item.count += 1;
        item.size += file.size;
    }

    for (const [extension, item] of [...byExtension].sort((a, b) => b[1].count - a[1].count)) {
        console.log(`├── ${extension}: ${item.count} (${formatBytes(item.size)})`);
    }

    const chunked = files.filter((file) => copyMethod(file) === 'chunked');
    const stream = files.filter((file) => copyMethod(file) === 'stream');
    const regular = files.filter((file) => copyMethod(file) === 'copy');
    const sum = (items) => items.reduce((total, file) => total + file.size, 0);

    console.log(`🔀 Чанками: ${chunked.length} (${formatBytes(sum(chunked))})`);
    console.log(`🌊 Потоками: ${stream.length} (${formatBytes(sum(stream))})`);
    console.log(`📄 Обычно: ${regular.length} (${formatBytes(sum(regular))})`);
}

function printComparison(title, comparison) {
    console.log(title);
    console.log(`  - Совпадают: ${comparison.same.length}`);
    console.log(`  - Изменены: ${comparison.changed.length}`);
    console.log(`  - Добавлены: ${comparison.added.length}`);
    console.log(`  - Удалены: ${comparison.removed.length}`);
}

async function main() {
    console.log('=== ЗАДАНИЕ 5: копирование и синхронизация ===');

    const manifest = await prepareSource();
    await ensureDir(BACKUP_ROOT);

    const before = await compareDirectories();
    printSummary(manifest, before);
    console.log('');
    printComparison('🔄 Сравнение до копирования:', before);

    console.log('');
    console.log('⏳ Инкрементальное копирование...');
    const stats = await copyChanged(before);

    const after = await compareDirectories();

    console.log('');
    console.log('✅ Копирование завершено!');
    console.log('📊 Статистика:');
    console.log(`  - Новых: ${stats.added}`);
    console.log(`  - Изменённых: ${stats.changed}`);
    console.log(`  - Пропущено: ${stats.skipped}`);
    console.log(`  - Потоков/чанков/обычных: ${stats.stream}/${stats.chunked}/${stats.copy}`);
    console.log(`  - Скопировано: ${formatBytes(stats.bytes)} (${stats.bytes} байт)`);
    console.log(`  - Время: ${stats.elapsed.toFixed(2)} сек.`);

    console.log('');
    printComparison('🔄 Сравнение после копирования:', after);

    await saveReport(before, after, stats);
    console.log('');
    console.log(`📄 Отчет сохранен: ${REPORT_NAME}`);
}

main().catch((err) => {
    console.error('❌ Ошибка задания 5:', err.message);
    if (err.operation) console.error(`   Операция: ${err.operation}`);
    if (err.code) console.error(`   Код: ${err.code}`);
    process.exitCode = 1;
});
