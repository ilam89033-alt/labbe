// Общие константы и вспомогательные функции для лабораторной работы № 14.
// Все операции с файловой системой выполняются только через fs.promises,
// а все пути собираются с помощью модуля path.

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');

// Данные студента и номер варианта
const VARIANT = 13;
const STUDENT = 'Матусевич Илья Михайлович';
const GROUP = '478';

// Единый класс ошибки, чтобы во всех заданиях были понятные сообщения
class Lab14Error extends Error {
    constructor(message, { operation, target, code, cause } = {}) {
        super(message);
        this.name = this.constructor.name;
        this.operation = operation;
        this.target = target;
        this.code = code;
        if (cause) this.cause = cause;
    }
}

// Преобразует системную ошибку Node.js в понятную ошибку лабораторной работы
function wrapError(err, operation, target) {
    if (err instanceof Lab14Error) return err;

    const options = { operation, target, code: err.code, cause: err };
    const name = target ? `"${target}"` : 'путь';

    switch (err.code) {
        case 'ENOENT':
            return new Lab14Error(`Файл или директория не найдены: ${name}`, options);
        case 'EACCES':
        case 'EPERM':
            return new Lab14Error(`Нет прав доступа: ${name}`, options);
        case 'EEXIST':
            return new Lab14Error(`Объект уже существует: ${name}`, options);
        case 'ENOSPC':
            return new Lab14Error(`На диске недостаточно места для: ${name}`, options);
        case 'EISDIR':
            return new Lab14Error(`${name} является директорией, а не файлом`, options);
        case 'ENOTDIR':
            return new Lab14Error(`Один из компонентов пути не является директорией: ${name}`, options);
        case 'EINVAL':
            return new Lab14Error(`Некорректный аргумент при операции "${operation}": ${name}`, options);
        default:
            return new Lab14Error(`Ошибка файловой системы (${operation}): ${err.message}`, options);
    }
}

// Проверяет существование пути без синхронных вызовов fs
async function pathExists(target) {
    try {
        await fsp.access(target);
        return true;
    } catch (err) {
        if (err.code === 'ENOENT') return false;
        throw wrapError(err, 'проверка доступа', target);
    }
}

// Создаёт директорию рекурсивно (если она уже есть — ничего не делает)
async function ensureDir(dirPath) {
    try {
        await fsp.mkdir(dirPath, { recursive: true });
    } catch (err) {
        throw wrapError(err, 'создание директории', dirPath);
    }
}

// Возвращает путь относительно текущей рабочей директории (для вывода)
function displayPath(target) {
    const relative = path.relative(process.cwd(), target);
    return (relative === '' ? '.' : relative).split(path.sep).join('/');
}

// Красивый вывод размера в байтах / КБ / МБ
function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} Б`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} МБ`;
}

// Формат даты и времени в локальном часовом поясе: ГГГГ-ММ-ДД ЧЧ:ММ:СС
function formatDateTime(date) {
    const pad = (value) => String(value).padStart(2, '0');
    return [
        date.getFullYear(),
        pad(date.getMonth() + 1),
        pad(date.getDate())
    ].join('-') + ' ' + [
        pad(date.getHours()),
        pad(date.getMinutes()),
        pad(date.getSeconds())
    ].join(':');
}

// Считает непустые строки в тексте (используется в задании 1)
function countNonEmptyLines(text) {
    return text
        .split(/\r?\n/)
        .filter((line) => line.trim() !== '')
        .length;
}

// Рекурсивно обходит директорию и возвращает файлы, папки и ошибки чтения.
// Символические ссылки намеренно не обходятся, чтобы избежать циклов.
async function walkDirectory(root, options = {}) {
    const {
        filterFile = () => true,
        skipDirectories = new Set()
    } = options;

    const result = { root, files: [], directories: [], errors: [] };

    async function visit(currentDir) {
        let entries;
        try {
            entries = await fsp.readdir(currentDir, { withFileTypes: true });
        } catch (err) {
            // Отдельные папки могут быть недоступны — фиксируем и продолжаем обход
            if (['ENOENT', 'EACCES', 'EPERM'].includes(err.code)) {
                result.errors.push({
                    path: currentDir,
                    code: err.code,
                    message: err.message
                });
                return;
            }
            throw wrapError(err, 'чтение директории', currentDir);
        }

        entries.sort((a, b) => a.name.localeCompare(b.name, 'ru'));

        for (const entry of entries) {
            const fullPath = path.join(currentDir, entry.name);

            if (entry.isSymbolicLink()) continue;

            if (entry.isDirectory()) {
                if (skipDirectories.has(entry.name)) continue;
                result.directories.push(fullPath);
                await visit(fullPath);
                continue;
            }

            if (!entry.isFile() || !filterFile(fullPath, entry.name)) continue;

            try {
                const stats = await fsp.stat(fullPath);
                result.files.push({
                    path: fullPath,
                    name: entry.name,
                    extension: path.extname(entry.name).toLowerCase(),
                    size: stats.size,
                    mtime: stats.mtime,
                    mtimeMs: stats.mtimeMs
                });
            } catch (err) {
                if (['ENOENT', 'EACCES', 'EPERM'].includes(err.code)) {
                    result.errors.push({
                        path: fullPath,
                        code: err.code,
                        message: err.message
                    });
                } else {
                    throw wrapError(err, 'получение статистики', fullPath);
                }
            }
        }
    }

    await visit(root);
    return result;
}

module.exports = {
    VARIANT,
    STUDENT,
    GROUP,
    Lab14Error,
    wrapError,
    pathExists,
    ensureDir,
    displayPath,
    formatBytes,
    formatDateTime,
    countNonEmptyLines,
    walkDirectory
};
