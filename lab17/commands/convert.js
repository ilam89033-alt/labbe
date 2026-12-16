// Задание 2: команда convert с опциями.

const fs = require('fs');
const path = require('path');
const { CliError } = require('../utils/errors');
const { out, success } = require('../utils/output');

const FORMATS = ['json', 'csv', 'txt'];

function register(program) {
    program
        .command('convert <input>')
        .description('конвертировать файл')
        .option('-t, --to <format>', 'целевой формат (json, csv, txt)', 'json')
        .option('-o, --output <path>', 'путь для сохранения')
        .option('-f, --force', 'перезаписать существующий файл')
        .action((input, options) => {
            const source = path.resolve(input);
            if (!fs.existsSync(source)) throw new CliError(`файл не найден: ${input}`);
            if (!FORMATS.includes(options.to)) {
                throw new CliError(`неподдерживаемый формат "${options.to}".`, {
                    details: `Допустимые значения: ${FORMATS.join(', ')}`
                });
            }

            const lines = fs.readFileSync(source, 'utf8').split(/\r?\n/).filter(Boolean);

            let converted;
            if (options.to === 'json') converted = JSON.stringify({ source: input, lines }, null, 2) + '\n';
            else if (options.to === 'csv') converted = lines.map((line, index) => `${index + 1},"${line.replace(/"/g, '""')}"`).join('\n') + '\n';
            else converted = lines.join('\n') + '\n';

            const target = path.resolve(options.output || `${path.basename(input)}.${options.to}`);
            if (fs.existsSync(target) && !options.force) {
                throw new CliError(`файл уже существует: ${target}`, {
                    details: 'Используйте --force, чтобы перезаписать файл.'
                });
            }

            fs.writeFileSync(target, converted, 'utf8');
            success(`Файл сконвертирован: ${target}`);
            out(`Результат: ${target}`);
        });
}

module.exports = { register };
