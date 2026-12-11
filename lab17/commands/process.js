// Задание 4: форматированный вывод - спиннер, прогресс-бар, разделение потоков.

const ora = require('ora');
const cliProgress = require('cli-progress');
const { processFiles } = require('../services/processService');
const { CliError } = require('../utils/errors');
const { out, warn } = require('../utils/output');

function register(program) {
    program
        .command('process')
        .description('обработать файлы и вывести результат в JSON')
        .option('--files <files...>', 'список файлов для обработки')
        .option('--delay <ms>', 'задержка между файлами для наглядности', '0')
        .action(async (options) => {
            const files = options.files || [];
            if (!files.length) throw new CliError('не указаны файлы (--files).');

            const delay = Number(options.delay) || 0;
            const interactive = Boolean(process.stdout.isTTY && process.stderr.isTTY);

            const spinner = interactive ? ora({ text: 'Обработка файлов…', stream: process.stderr }).start() : null;
            const bar = interactive && files.length > 1
                ? new cliProgress.SingleBar({ clearOnComplete: true, hideCursor: true, stream: process.stderr }, cliProgress.Presets.shades_classic)
                : null;
            if (bar) bar.start(files.length, 0);

            const results = [];
            const missing = [];

            for (let index = 0; index < files.length; index += 1) {
                const file = files[index];
                const part = processFiles([file]);
                if (part.missing.length) missing.push(file);
                else results.push(part.results[0]);

                if (bar) bar.update(index + 1);
                if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
            }

            if (bar) bar.stop();
            if (spinner) spinner.succeed(`Обработка завершена: ${results.length} из ${files.length} файлов`);

            const result = {
                total: files.length,
                processed: results.length,
                skipped: missing.length,
                results,
                missing
            };

            // stdout: только данные.
            out(JSON.stringify(result, null, 2));

            // stderr: предупреждения и ошибки.
            for (const file of missing) warn(`Файл ${file} не найден`);
            if (missing.length) {
                warn(`Пропущено ${missing.length} файл(ов)`);
                process.exitCode = 1;
            }
        });
}

module.exports = { register };
