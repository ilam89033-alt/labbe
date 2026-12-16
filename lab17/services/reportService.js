// Генерация отчётов в разных форматах.

const fs = require('fs');
const path = require('path');
const { CliError } = require('../utils/errors');

const ALLOWED_TYPES = ['html', 'pdf', 'json', 'csv'];

function validateType(type) {
    if (!ALLOWED_TYPES.includes(type)) {
        throw new CliError(`недопустимый тип отчёта "${type}".`, {
            details: `Допустимые значения: ${ALLOWED_TYPES.join(', ')}`
        });
    }
    return type;
}

function buildReportContent(type, { title = 'Отчёт по лабораторной работе №17', group = 'ББМО-01-23' } = {}) {
    validateType(type);

    const rows = [
        ['Группа', group],
        ['Лабораторная работа', '№17'],
        ['Заголовок', title],
        ['Дата', new Date().toISOString().slice(0, 10)]
    ];

    switch (type) {
        case 'html':
            return `<!DOCTYPE html>\n<html lang="ru">\n<head><meta charset="utf-8"><title>${title}</title></head>\n<body>\n  <h1>${title}</h1>\n  <ul>\n${rows.map(([key, value]) => `    <li><b>${key}:</b> ${value}</li>`).join('\n')}\n  </ul>\n</body>\n</html>\n`;
        case 'json':
            return JSON.stringify({ title, group, lab: 17, rows: Object.fromEntries(rows) }, null, 2) + '\n';
        case 'csv':
            return 'field,value\n' + rows.map(([key, value]) => `"${key}","${value}"`).join('\n') + '\n';
        case 'pdf':
            return `%PDF-1.4 (упрощённый демонстрационный PDF)\n${title}\n${rows.map(([key, value]) => `${key}: ${value}`).join('\n')}\n%%EOF\n`;
        default:
            return '';
    }
}

function generateReport({ type = 'html', output, force = false, dryRun = false, title } = {}) {
    validateType(type);

    const target = path.resolve(output || `./output.${type}`);

    if (!dryRun && fs.existsSync(target) && !force) {
        throw new CliError(`файл уже существует: ${target}`, {
            details: 'Используйте --force, чтобы перезаписать файл.'
        });
    }

    const content = buildReportContent(type, { title });

    if (!dryRun) {
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, content, 'utf8');
    }

    return { type, file: target, content, written: !dryRun };
}

module.exports = { ALLOWED_TYPES, validateType, buildReportContent, generateReport };
