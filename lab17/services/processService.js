// Обработка набора файлов: размеры и отсутствующие файлы.

const fs = require('fs');
const path = require('path');
const { CliError } = require('../utils/errors');

function processFiles(files) {
    if (!Array.isArray(files) || files.length === 0) {
        throw new CliError('не указаны файлы для обработки (--files).');
    }

    const results = [];
    const missing = [];

    for (const file of files) {
        const full = path.resolve(file);
        if (fs.existsSync(full) && fs.statSync(full).isFile()) {
            results.push({ file, size: fs.statSync(full).size, status: 'ok' });
        } else {
            missing.push(file);
        }
    }

    return {
        total: files.length,
        processed: results.length,
        skipped: missing.length,
        results,
        missing
    };
}

module.exports = { processFiles };
