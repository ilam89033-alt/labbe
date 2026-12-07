// Лабораторная работа № 14, задание 3.
// Рекурсивный анализ директории, статистика по файлам и отчёт report_13.json.
// Для варианта 13 анализируются только файлы .js, .json, .txt, .md.

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');

const {
    VARIANT,
    Lab14Error,
    wrapError,
    displayPath,
    formatBytes,
    formatDateTime,
    walkDirectory
} = require('./lab14-utils');

// Дополнительное условие вариантов 11–15
const ALLOWED_EXTENSIONS = new Set(['.js', '.json', '.txt', '.md']);

// Путь к директории берётся из аргументов командной строки,
// если аргумент не указан — анализируется текущая директория.
const targetArgument = process.argv[2] || '.';
const TARGET_ROOT = path.resolve(process.cwd(), targetArgument);
const REPORT_NAME = `report_${VARIANT}.json`;
const REPORT_PATH = path.join(process.cwd(), REPORT_NAME);

// Склонение слова "файл" для аккуратного вывода
function filesWord(count) {
    const lastTwo = count % 100;
    const lastOne = count % 10;
    if (lastOne === 1 && lastTwo !== 11) return 'файл';
    if ([2, 3, 4].includes(lastOne) && ![12, 13, 14].includes(lastTwo)) return 'файла';
    return 'файлов';
}

// Проверяет, что переданный путь существует и является директорией
async function validateTargetDirectory(target) {
    let stats;
    try {
        stats = await fsp.stat(target);
    } catch (err) {
        throw wrapError(err, 'проверка директории', displayPath(target));
    }

    if (!stats.isDirectory()) {
        throw new Lab14Error(
            `Путь не является директорией: ${displayPath(target)}`,
            { operation: 'проверка директории', target: displayPath(target), code: 'ENOTDIR' }
        );
    }
}

// Группирует файлы по расширениям
function groupByExtension(files) {
    const groups = new Map();

    for (const file of files) {
        const extension = file.extension || '(без расширения)';
        if (!groups.has(extension)) {
            groups.set(extension, { extension, count: 0, size: 0 });
        }
        const group = groups.get(extension);
        group.count += 1;
        group.size += file.size;
    }

    return [...groups.values()].sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count;
        return a.extension.localeCompare(b.extension);
    });
}

// Формирует объект отчёта
function buildReport(root, scan, files, extensions) {
    const totalSize = files.reduce((sum, file) => sum + file.size, 0);

    const toReportEntry = (file) => ({
        name: file.name,
        path: `./${displayPath(file.path)}`,
        sizeBytes: file.size,
        sizeFormatted: formatBytes(file.size)
    });

    const displayRoot = displayPath(root);

    return {
        variant: VARIANT,
        generatedAt: formatDateTime(new Date()),
        directory: displayRoot === '.' ? '.' : `./${displayRoot}`,
        filter: {
            allowedExtensions: [...ALLOWED_EXTENSIONS]
        },
        total: {
            files: files.length,
            directories: scan.directories.length,
            sizeBytes: totalSize,
            sizeKB: +(totalSize / 1024).toFixed(2),
            sizeMB: +(totalSize / (1024 * 1024)).toFixed(2),
            sizeFormatted: formatBytes(totalSize)
        },
        extensions: extensions.map((item) => ({
            extension: item.extension,
            count: item.count,
            sizeBytes: item.size,
            sizeKB: +(item.size / 1024).toFixed(2),
            sizeFormatted: formatBytes(item.size)
        })),
        top5Largest: [...files]
            .sort((a, b) => b.size - a.size)
            .slice(0, 5)
            .map(toReportEntry),
        top5Smallest: [...files]
            .sort((a, b) => a.size - b.size)
            .slice(0, 5)
            .map(toReportEntry),
        scanErrors: scan.errors.map((error) => ({
            path: `./${displayPath(error.path)}`,
            code: error.code,
            message: error.message
        }))
    };
}

// Выводит статистику в консоль
function printStatistics(report) {
    console.log(`📊 Анализ директории: ${report.directory}`);
    console.log('');
    console.log(`📁 Общее количество папок: ${report.total.directories}`);
    console.log(`📄 Общее количество файлов: ${report.total.files} ${filesWord(report.total.files)}`);
    console.log(`💾 Общий размер: ${formatBytes(report.total.sizeBytes)} (${report.total.sizeBytes} байт)`);
    console.log('');
    console.log('📂 Расширения файлов:');

    if (report.extensions.length === 0) {
        console.log('  Нет файлов с разрешёнными расширениями.');
    } else {
        for (const item of report.extensions) {
            console.log(`  ${item.extension}: ${item.count} ${filesWord(item.count)} (${formatBytes(item.sizeBytes)})`);
        }
    }

    console.log('');
    console.log('🏆 Топ-5 самых больших файлов:');
    report.top5Largest.forEach((file, index) => {
        console.log(`  ${index + 1}. ${file.name} (${formatBytes(file.sizeBytes)}) — ${file.path}`);
    });

    console.log('');
    console.log('📉 Топ-5 самых маленьких файлов:');
    report.top5Smallest.forEach((file, index) => {
        console.log(`  ${index + 1}. ${file.name} (${formatBytes(file.sizeBytes)}) — ${file.path}`);
    });
}

// Сохраняет отчёт в JSON-файл
async function saveReport(report) {
    try {
        await fsp.writeFile(REPORT_PATH, JSON.stringify(report, null, 2) + '\n', 'utf8');
    } catch (err) {
        throw wrapError(err, 'запись отчёта', REPORT_NAME);
    }
}

async function main() {
    console.log('=== ЗАДАНИЕ 3: поиск и фильтрация файлов ===');
    await validateTargetDirectory(TARGET_ROOT);

    // Рекурсивный обход с фильтром только по разрешённым расширениям
    const scan = await walkDirectory(TARGET_ROOT, {
        filterFile: (fullPath) => ALLOWED_EXTENSIONS.has(path.extname(fullPath).toLowerCase())
    });

    // Сам отчёт не должен попадать в собственную статистику при повторном запуске
    const files = scan.files.filter((file) => path.resolve(file.path) !== path.resolve(REPORT_PATH));
    const extensions = groupByExtension(files);
    const report = buildReport(TARGET_ROOT, scan, files, extensions);

    printStatistics(report);

    if (report.scanErrors.length > 0) {
        console.log('');
        console.log(`⚠️ Не удалось прочитать объектов: ${report.scanErrors.length}`);
        for (const error of report.scanErrors) {
            console.log(`  - ${error.path}: ${error.code}`);
        }
    }

    await saveReport(report);
    console.log('');
    console.log(`📄 Отчет сохранен: ${REPORT_NAME}`);
}

main().catch((err) => {
    console.error('❌ Ошибка задания 3:', err.message);
    if (err.operation) console.error(`   Операция: ${err.operation}`);
    if (err.code) console.error(`   Код: ${err.code}`);
    process.exitCode = 1;
});
